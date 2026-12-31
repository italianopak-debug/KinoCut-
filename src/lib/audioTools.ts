import { getTimelineOffsets } from './renderer';
import { getAllAudioClips, getAudioClipTimelineDuration, getProjectTotalDuration } from './audioLayers';
import { getMediaBlob } from './storage';
import type { MediaClip, PipOverlay, ProjectState } from '../types/editor';

export function computePeaksFromBuffer(buffer: AudioBuffer, bars = 96): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    let sum = 0;
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    const step = Math.max(1, Math.floor((end - start) / 120));
    let count = 0;
    for (let j = start; j < end; j += step) {
      sum += Math.abs(channel[j]);
      count++;
    }
    peaks.push(count > 0 ? sum / count : 0);
  }
  const max = Math.max(...peaks, 0.01);
  return peaks.map((p) => Math.max(0.12, Math.min(1, p / max)));
}

/** Encodes any AudioBuffer to a standard 16-bit PCM WAV Blob playable on Android, iOS, and desktop */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

async function fetchMediaArrayBuffer(item: {
  mediaKey?: string;
  src?: string;
}): Promise<ArrayBuffer | null> {
  if (item.mediaKey) {
    const blob = await getMediaBlob(item.mediaKey);
    if (blob) return blob.arrayBuffer();
  }
  if (item.src) {
    const resp = await fetch(item.src);
    if (resp.ok) return resp.arrayBuffer();
  }
  return null;
}

async function extractAudioFromSource(item: {
  mediaKey?: string;
  src?: string;
}): Promise<{
  blob: Blob;
  duration: number;
  peaks: number[];
}> {
  const arr = await fetchMediaArrayBuffer(item);
  if (!arr) {
    throw new Error('Could not read video file data.');
  }

  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  try {
    const decoded = await ctx.decodeAudioData(arr);
    const wavBlob = encodeAudioBufferToWav(decoded);
    const peaks = computePeaksFromBuffer(decoded, 96);
    return {
      blob: wavBlob,
      duration: decoded.duration,
      peaks,
    };
  } catch {
    throw new Error('This video has no readable audio track or unsupported codec.');
  } finally {
    await ctx.close().catch(() => {});
  }
}

/** Extracts the real audio track from a video clip into a downloadable WAV Blob */
export async function extractAudioFromVideoClip(clip: MediaClip): Promise<{
  blob: Blob;
  duration: number;
  peaks: number[];
}> {
  return extractAudioFromSource(clip);
}

/** Extracts the real audio track from a PiP video overlay into a downloadable WAV Blob */
export async function extractAudioFromPipVideo(pip: PipOverlay): Promise<{
  blob: Blob;
  duration: number;
  peaks: number[];
}> {
  return extractAudioFromSource(pip);
}

/** Offline-renders the entire project's mixed audio (music track + unmuted video clips) to a crisp WAV file */
export async function renderProjectAudioOnlyWav(
  project: ProjectState,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; duration: number }> {
  const totalTime = Math.max(0.5, getProjectTotalDuration(project));
  const sampleRate = 44100;
  const totalFrames = Math.ceil(totalTime * sampleRate);

  const trackStates = project.trackStates || {
    videoMuted: false,
    videoHidden: false,
    audioMuted: false,
    textHidden: false,
  };

  onProgress?.(0.1);

  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);
  let hasAnyAudio = false;

  // 1. Mix all audio clips across all layers (with startOffset, speed, volume, fade-in/out, and loop)
  const audioClips = getAllAudioClips(project);
  if (!trackStates.audioMuted && audioClips.length > 0) {
    for (const audio of audioClips) {
      if (!audio.src || audio.muted || audio.volume <= 0) continue;
      try {
        let arr: ArrayBuffer | null = null;
        if (audio.mediaKey) {
          const b = await getMediaBlob(audio.mediaKey);
          if (b) arr = await b.arrayBuffer();
        }
        if (!arr && audio.src) {
          const resp = await fetch(audio.src);
          if (resp.ok) arr = await resp.arrayBuffer();
        }
        if (!arr) continue;

        const decoded = await offline.decodeAudioData(arr);
        const audioStartOffset = Math.max(0, audio.startOffset || 0);
        if (audioStartOffset >= totalTime) continue;

        const src = offline.createBufferSource();
        src.buffer = decoded;
        src.loop = Boolean(audio.loop);
        const rate = Math.max(0.25, Math.min(4, audio.playbackRate ?? 1));
        src.playbackRate.value = rate;

        const gain = offline.createGain();
        const vol = Math.max(0, Math.min(2, audio.volume));
        const maxAvail = Math.max(0.05, totalTime - audioStartOffset);
        const clipTimelineDur = audio.loop
          ? maxAvail
          : Math.min(maxAvail, Math.max(0.05, getAudioClipTimelineDuration({ ...audio, duration: decoded.duration })));
        const fadeIn = Math.min(audio.fadeIn || 0, clipTimelineDur * 0.45);
        const fadeOut = Math.min(audio.fadeOut || 0, clipTimelineDur * 0.45);

        if (fadeIn > 0.05) {
          gain.gain.setValueAtTime(0.0001, audioStartOffset);
          gain.gain.linearRampToValueAtTime(vol, audioStartOffset + fadeIn);
        } else {
          gain.gain.setValueAtTime(vol, audioStartOffset);
        }
        if (fadeOut > 0.05) {
          const startFade = Math.max(audioStartOffset + fadeIn, audioStartOffset + clipTimelineDur - fadeOut);
          gain.gain.setValueAtTime(vol, startFade);
          gain.gain.linearRampToValueAtTime(0.0001, audioStartOffset + clipTimelineDur);
        }

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(audioStartOffset);
        if (!audio.loop) {
          try {
            src.stop(audioStartOffset + clipTimelineDur);
          } catch {
            // ignore
          }
        }
        hasAnyAudio = true;
      } catch {
        // skip if unreadable
      }
    }
  }

  onProgress?.(0.4);

  // 2. Mix audio from every unmuted video clip on timeline
  if (!trackStates.videoMuted && !trackStates.videoHidden) {
    const slots = getTimelineOffsets(project.clips);
    for (const slot of slots) {
      const clip = slot.clip;
      if (clip.kind !== 'video') continue;
      if (clip.muted || (clip.volume ?? 1) <= 0) continue;

      try {
        const arr = await fetchMediaArrayBuffer(clip);
        if (!arr) continue;
        const decoded = await offline.decodeAudioData(arr);
        const src = offline.createBufferSource();
        src.buffer = decoded;
        src.playbackRate.value = Math.max(0.25, Math.min(4, clip.playbackRate || 1));

        const gain = offline.createGain();
        gain.gain.value = Math.max(0, Math.min(2, clip.volume ?? 1));
        src.connect(gain);
        gain.connect(offline.destination);

        const safeOffset = Math.max(0, Math.min(decoded.duration - 0.05, clip.trimStart || 0));
        src.start(slot.start, safeOffset, Math.max(0.05, slot.end - slot.start));
        hasAnyAudio = true;
      } catch {
        // video clip might be silent
      }
    }
  }

  // 3. Mix audio from every unmuted PiP video overlay
  if (!trackStates.videoMuted && !trackStates.pipHidden && project.pips && project.pips.length > 0) {
    for (const pip of project.pips) {
      if (pip.kind !== 'video') continue;
      if (pip.muted || (pip.volume ?? 1) <= 0) continue;
      const startAt = Math.max(0, pip.startTime);
      const endAt = Math.min(totalTime, pip.endTime);
      if (endAt - startAt < 0.05) continue;

      try {
        const arr = await fetchMediaArrayBuffer(pip);
        if (!arr) continue;
        const decoded = await offline.decodeAudioData(arr);
        const src = offline.createBufferSource();
        src.buffer = decoded;
        const gain = offline.createGain();
        gain.gain.value = Math.max(0, Math.min(2, pip.volume ?? 1));
        src.connect(gain);
        gain.connect(offline.destination);

        const safeOffset = Math.max(0, Math.min(Math.max(0, decoded.duration - 0.05), pip.trimStart || 0));
        src.start(startAt, safeOffset, Math.max(0.05, endAt - startAt));
        hasAnyAudio = true;
      } catch {
        // PiP video might be silent
      }
    }
  }

  if (!hasAnyAudio) {
    throw new Error('No active audio found to export. Unmute a video clip/PiP or add a music track.');
  }

  onProgress?.(0.7);
  const rendered = await offline.startRendering();
  onProgress?.(0.95);
  const wavBlob = encodeAudioBufferToWav(rendered);
  onProgress?.(1);
  return { blob: wavBlob, duration: totalTime };
}
