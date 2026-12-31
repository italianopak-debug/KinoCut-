import { getOutputDimensions } from './presets';
import { getTimelineOffsets, renderProjectFrame, type LoadedMediaMap } from './renderer';
import { getAllAudioClips, getProjectTotalDuration } from './audioLayers';
import { getMediaBlob } from './storage';
import { fixWebmDuration } from './fixWebmDuration';
import { fixMp4Duration } from './fixMp4Duration';
import type { ExportSettings, ProjectState } from '../types/editor';

export interface ExportProgress {
  phase: 'preparing' | 'rendering' | 'finalizing' | 'done' | 'cancelled' | 'error';
  progress: number;
  currentTime: number;
  totalTime: number;
  width: number;
  height: number;
  mimeType: string;
  extension: string;
  blob?: Blob;
  url?: string;
  message?: string;
}

function chooseMimeType(requested: ExportSettings['format']): { mimeType: string; extension: string } {
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D4028,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const ordered =
    requested === 'mp4'
      ? [...mp4Candidates, ...webmCandidates]
      : requested === 'webm'
      ? [...webmCandidates, ...mp4Candidates]
      : [...mp4Candidates, ...webmCandidates];

  if (typeof MediaRecorder !== 'undefined') {
    for (const mime of ordered) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return {
          mimeType: mime,
          extension: mime.startsWith('video/mp4') ? 'mp4' : 'webm',
        };
      }
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export function getRecommendedBitrateMbps(
  res: ExportSettings['resolution'],
  fps: number,
  totalSec: number
): number {
  const bps = getBitrateForResolution(res, fps, totalSec);
  return Math.max(0.5, Number((bps / 1_000_000).toFixed(1)));
}

function getBitrateForResolution(res: ExportSettings['resolution'], fps: number, totalSec: number): number {
  const fpsFactor = fps >= 60 ? 1.2 : 1;
  // Gentler bitrate for long videos (> 2 min / > 10 min) keeps Android WebView encoder
  // stable without dropping video frames or exhausting memory/storage.
  const longFactor =
    totalSec > 600 ? 0.58 : totalSec > 180 ? 0.72 : totalSec > 120 ? 0.85 : 1;
  switch (res) {
    case '4k':
      return Math.round(16_000_000 * fpsFactor * longFactor);
    case '2k':
      return Math.round(11_000_000 * fpsFactor * longFactor);
    case '1080p':
      return Math.round(6_500_000 * fpsFactor * longFactor);
    case '720p':
    default:
      return Math.round(3_600_000 * fpsFactor * longFactor);
  }
}

async function waitVideoSeek(video: HTMLVideoElement, targetSec: number, timeoutMs = 400): Promise<void> {
  const clamped = Math.max(0, Math.min(Number.isFinite(video.duration) ? video.duration : targetSec, targetSec));
  if (Math.abs(video.currentTime - clamped) < 0.05 && video.readyState >= 2) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    video.addEventListener('seeked', done, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      done();
    }
  });
}

function syncVideoForExport(
  video: HTMLVideoElement,
  videoId: string,
  targetSec: number,
  playbackRate: number,
  shouldPlay: boolean,
  lastSeekAt: Map<string, number>
): void {
  const speed = Math.max(0.25, Math.min(4, playbackRate || 1));
  if (Math.abs(video.playbackRate - speed) > 0.01) {
    video.playbackRate = speed;
  }
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Infinity;
  const clamped = Math.max(0, Math.min(dur - 0.02, targetSec));

  if (!shouldPlay) {
    if (!video.paused) video.pause();
    return;
  }

  // Avoid seek-storms on Android hardware decoders: only force a seek when drift is large (> 1.8s)
  // AND at least 2.5s have passed since the previous seek on this video.
  const now = performance.now();
  const prevSeek = lastSeekAt.get(videoId) ?? 0;
  const drift = Math.abs(video.currentTime - clamped);
  if (drift > 1.8 && !video.seeking && now - prevSeek > 2500) {
    lastSeekAt.set(videoId, now);
    try {
      video.currentTime = clamped;
    } catch {
      // ignore seek error on unready element
    }
  }

  if (video.paused && clamped < dur - 0.05) {
    void video.play().catch(() => {});
  }
}

async function ensureImagesLoaded(project: ProjectState): Promise<LoadedMediaMap> {
  const images = new Map<string, HTMLImageElement>();
  const videos = new Map<string, HTMLVideoElement>();

  const items = [
    ...project.clips.map((c) => ({ id: c.id, kind: c.kind, src: c.src })),
    ...(project.pips || []).map((p) => ({ id: p.id, kind: p.kind, src: p.src })),
  ];

  await Promise.all(
    items.map(async (item) => {
      if (!item.src) return;
      if (item.kind === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = item.src;
        });
        images.set(item.id, img);
      } else {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.muted = true;
        vid.volume = 0;
        vid.playsInline = true;
        vid.preload = 'auto';
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 4000);
          const finish = () => {
            clearTimeout(timer);
            resolve();
          };
          vid.onloadeddata = finish;
          vid.oncanplay = finish;
          vid.onerror = finish;
          vid.src = item.src;
        });
        videos.set(item.id, vid);
      }
    })
  );

  return { images, videos };
}

function cleanupExportVideos(media: LoadedMediaMap): void {
  media.videos.forEach((vid) => {
    try {
      vid.pause();
    } catch {
      // ignore
    }
  });
}

interface PreparedAudioItem {
  buffer: AudioBuffer;
  startOffset: number;
  sourceOffset?: number;
  duration?: number;
  volume: number;
  playbackRate: number;
  loop?: boolean;
  fadeIn?: number;
  fadeOut?: number;
}

export async function exportProjectVideo(
  project: ProjectState,
  settings: ExportSettings,
  signal: AbortSignal,
  onProgress: (info: ExportProgress) => void
): Promise<ExportProgress> {
  const { width, height } = getOutputDimensions(project.aspectRatio, settings.resolution);
  const { mimeType, extension } = chooseMimeType(settings.format);
  const totalTime = Math.max(0.5, getProjectTotalDuration(project));
  const trackStates = project.trackStates || {
    videoMuted: false,
    videoHidden: false,
    audioMuted: false,
    textHidden: false,
  };

  onProgress({
    phase: 'preparing',
    progress: 0,
    currentTime: 0,
    totalTime,
    width,
    height,
    mimeType,
    extension,
    message: 'Loading media assets and audio tracks...',
  });

  if (typeof MediaRecorder === 'undefined') {
    const err: ExportProgress = {
      phase: 'error',
      progress: 0,
      currentTime: 0,
      totalTime,
      width,
      height,
      mimeType,
      extension,
      message: 'This browser does not support video recording export. Please use Chrome, Edge, or Android WebView.',
    };
    onProgress(err);
    return err;
  }

  const media = await ensureImagesLoaded(project);
  const slots = getTimelineOffsets(project.clips);

  if (signal.aborted) {
    cleanupExportVideos(media);
    return { phase: 'cancelled', progress: 0, currentTime: 0, totalTime, width, height, mimeType, extension };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    cleanupExportVideos(media);
    const err: ExportProgress = {
      phase: 'error',
      progress: 0,
      currentTime: 0,
      totalTime,
      width,
      height,
      mimeType,
      extension,
      message: 'Could not initialize high-resolution canvas context.',
    };
    onProgress(err);
    return err;
  }

  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  const preparedAudio: PreparedAudioItem[] = [];
  const scheduledSources: AudioBufferSourceNode[] = [];

  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  try {
    audioCtx = new AC();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }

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

          const decoded = await audioCtx.decodeAudioData(arr);
          const audioStartOffset = Math.max(0, audio.startOffset || 0);
          if (audioStartOffset < totalTime) {
            preparedAudio.push({
              buffer: decoded,
              startOffset: audioStartOffset,
              volume: Math.max(0, Math.min(2, audio.volume)),
              playbackRate: Math.max(0.25, Math.min(4, audio.playbackRate ?? 1)),
              loop: audio.loop,
              fadeIn: audio.fadeIn,
              fadeOut: audio.fadeOut,
            });
          }
        } catch {
          // skip unreadable music track
        }
      }
    }

    if (!trackStates.videoMuted && !trackStates.videoHidden) {
      for (const slot of slots) {
        const clip = slot.clip;
        if (clip.kind !== 'video') continue;
        if (clip.muted || (clip.volume ?? 1) <= 0) continue;
        try {
          let arr: ArrayBuffer | null = null;
          if (clip.mediaKey) {
            const b = await getMediaBlob(clip.mediaKey);
            if (b) arr = await b.arrayBuffer();
          }
          if (!arr && clip.src) {
            const r = await fetch(clip.src);
            if (r.ok) arr = await r.arrayBuffer();
          }
          if (!arr) continue;

          const decoded = await audioCtx.decodeAudioData(arr);
          const safeOffset = Math.max(0, Math.min(Math.max(0, decoded.duration - 0.05), clip.trimStart || 0));
          preparedAudio.push({
            buffer: decoded,
            startOffset: slot.start,
            sourceOffset: safeOffset,
            duration: Math.max(0.05, slot.end - slot.start),
            volume: Math.max(0, Math.min(2, clip.volume ?? 1)),
            playbackRate: Math.max(0.25, Math.min(4, clip.playbackRate || 1)),
          });
        } catch {
          // video has no audio track
        }
      }
    }

    // 3. PiP Video Overlays Audio (respecting mute, volume, trim, start/end time)
    if (!trackStates.videoMuted && !trackStates.pipHidden && project.pips && project.pips.length > 0) {
      for (const pip of project.pips) {
        if (pip.kind !== 'video') continue;
        if (pip.muted || (pip.volume ?? 1) <= 0) continue;
        const startAt = Math.max(0, pip.startTime);
        const endAt = Math.min(totalTime, pip.endTime);
        if (endAt - startAt < 0.05) continue;
        try {
          let arr: ArrayBuffer | null = null;
          if (pip.mediaKey) {
            const b = await getMediaBlob(pip.mediaKey);
            if (b) arr = await b.arrayBuffer();
          }
          if (!arr && pip.src) {
            const r = await fetch(pip.src);
            if (r.ok) arr = await r.arrayBuffer();
          }
          if (!arr) continue;

          const decoded = await audioCtx.decodeAudioData(arr);
          const safeOffset = Math.max(0, Math.min(Math.max(0, decoded.duration - 0.05), pip.trimStart || 0));
          preparedAudio.push({
            buffer: decoded,
            startOffset: startAt,
            sourceOffset: safeOffset,
            duration: Math.max(0.05, endAt - startAt),
            volume: Math.max(0, Math.min(2, pip.volume ?? 1)),
            playbackRate: 1,
          });
        } catch {
          // PiP video has no audio track
        }
      }
    }

    if (preparedAudio.length > 0) {
      audioDest = audioCtx.createMediaStreamDestination();
    } else {
      await audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  } catch {
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    audioDest = null;
  }

  if (signal.aborted) {
    if (audioCtx) await audioCtx.close().catch(() => {});
    cleanupExportVideos(media);
    return { phase: 'cancelled', progress: 0, currentTime: 0, totalTime, width, height, mimeType, extension };
  }

  const firstSlot = slots[0];
  if (firstSlot && firstSlot.clip.kind === 'video') {
    const vid = media.videos.get(firstSlot.clip.id);
    if (vid) {
      await waitVideoSeek(vid, firstSlot.clip.trimStart || 0, 800);
    }
  }
  if (project.pips && project.pips.length > 0) {
    for (const pip of project.pips) {
      if (pip.kind === 'video' && pip.startTime <= 0.05) {
        const pvid = media.videos.get(pip.id);
        if (pvid) {
          await waitVideoSeek(pvid, pip.trimStart || 0, 600);
        }
      }
    }
  }

  const videoFrameCache = new Map<string, HTMLCanvasElement>();
  const lastSeekAt = new Map<string, number>();

  renderProjectFrame(ctx, project, media, 0, width, height, undefined, videoFrameCache);

  const videoStream = canvas.captureStream(settings.fps);
  const combinedStream = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));

  if (audioCtx && audioDest) {
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    audioDest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
  }

  const chunks: Blob[] = [];
  let recorderError = '';
  let recorder: MediaRecorder;
  const chosenBps =
    settings.bitrateMbps && Number.isFinite(settings.bitrateMbps)
      ? Math.round(Math.max(0.5, Math.min(50, settings.bitrateMbps)) * 1_000_000)
      : getBitrateForResolution(settings.resolution, settings.fps, totalTime);

  try {
    recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: chosenBps,
    });
  } catch {
    recorder = new MediaRecorder(combinedStream);
  }

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  recorder.onerror = (e) => {
    const maybeErr = (e as Event & { error?: { message?: string } }).error;
    recorderError = maybeErr?.message || 'Video encoder stopped unexpectedly.';
  };

  const stopPromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  if (audioCtx && audioDest) {
    const baseTime = audioCtx.currentTime + 0.05;

    // Silent keep-alive clock prevents WebM/MP4 muxers from truncating early when audio ends/starts late
    try {
      const keepAliveBuf = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
      const keepAliveSrc = audioCtx.createBufferSource();
      keepAliveSrc.buffer = keepAliveBuf;
      keepAliveSrc.loop = true;
      const keepAliveGain = audioCtx.createGain();
      keepAliveGain.gain.value = 0.00001;
      keepAliveSrc.connect(keepAliveGain);
      keepAliveGain.connect(audioDest);
      keepAliveSrc.start(baseTime);
      scheduledSources.push(keepAliveSrc);
    } catch {
      // ignore
    }

    for (const item of preparedAudio) {
      try {
        const src = audioCtx.createBufferSource();
        src.buffer = item.buffer;
        if (item.loop) src.loop = true;
        src.playbackRate.value = item.playbackRate;

        const gain = audioCtx.createGain();
        const startAt = baseTime + item.startOffset;
        const maxAvail = Math.max(0.05, totalTime - item.startOffset);
        const sourceDur = item.duration !== undefined
          ? item.duration
          : item.buffer.duration / Math.max(0.25, Math.min(4, item.playbackRate || 1));
        const availDur = item.loop ? maxAvail : Math.min(maxAvail, Math.max(0.05, sourceDur));
        const fadeIn = Math.min(item.fadeIn || 0, availDur * 0.45);
        const fadeOut = Math.min(item.fadeOut || 0, availDur * 0.45);

        if (fadeIn > 0.05) {
          gain.gain.setValueAtTime(0.0001, startAt);
          gain.gain.linearRampToValueAtTime(item.volume, startAt + fadeIn);
        } else {
          gain.gain.setValueAtTime(item.volume, startAt);
        }
        if (fadeOut > 0.05) {
          const startFade = Math.max(startAt + fadeIn, startAt + availDur - fadeOut);
          gain.gain.setValueAtTime(item.volume, startFade);
          gain.gain.linearRampToValueAtTime(0.0001, startAt + availDur);
        }

        src.connect(gain);
        gain.connect(audioDest);

        if (item.duration !== undefined) {
          src.start(startAt, item.sourceOffset || 0, item.duration);
        } else {
          src.start(startAt, item.sourceOffset || 0);
        }
        scheduledSources.push(src);
      } catch {
        // skip faulty buffer source
      }
    }
  }

  // Emit regular 1s (<= 10 min) or 2s (> 10 min) clusters/fragments so exported
  // videos have frequent seek points and lower peak memory during long renders.
  recorder.start(totalTime <= 600 ? 1000 : 2000);

  const startWall = performance.now();
  const frameIntervalMs = 1000 / Math.max(15, settings.fps);
  let lastProgressUi = 0;
  const earlyStop: { at: number | null } = { at: null };

  try {
    await new Promise<void>((resolve) => {
      const step = () => {
        const elapsed = (performance.now() - startWall) / 1000;
        if (signal.aborted) {
          resolve();
          return;
        }
        if (recorder.state === 'inactive' || recorderError) {
          if (elapsed < totalTime - 1) {
            earlyStop.at = elapsed;
          }
          resolve();
          return;
        }

        const t = Math.min(totalTime, elapsed);

        const activeSlot = slots.find((s) => t >= s.start && t < s.end) || slots[slots.length - 1];
        const nextSlot = activeSlot && activeSlot.index < slots.length - 1 ? slots[activeSlot.index + 1] : null;
        const inTransitionToNext = Boolean(
          activeSlot &&
            nextSlot &&
            activeSlot.clip.transitionOut !== 'none' &&
            t >= activeSlot.end - Math.min(activeSlot.clip.transitionDuration, activeSlot.clip.duration * 0.48)
        );

        media.videos.forEach((vid, id) => {
          if (activeSlot && activeSlot.clip.kind === 'video' && activeSlot.clip.id === id) {
            const desired =
              (activeSlot.clip.trimStart || 0) + (t - activeSlot.start) * (activeSlot.clip.playbackRate || 1);
            syncVideoForExport(vid, id, desired, activeSlot.clip.playbackRate || 1, true, lastSeekAt);
            return;
          }
          if (inTransitionToNext && nextSlot && nextSlot.clip.kind === 'video' && nextSlot.clip.id === id) {
            syncVideoForExport(vid, id, nextSlot.clip.trimStart || 0, nextSlot.clip.playbackRate || 1, false, lastSeekAt);
            return;
          }
          const pip = project.pips?.find((p) => p.id === id && p.kind === 'video');
          if (pip) {
            const activePip = t >= pip.startTime && t < pip.endTime;
            syncVideoForExport(vid, id, (pip.trimStart || 0) + Math.max(0, t - pip.startTime), 1, activePip, lastSeekAt);
            return;
          }
          if (!vid.paused) vid.pause();
        });

        renderProjectFrame(ctx, project, media, t, width, height, undefined, videoFrameCache);

        const now = performance.now();
        const uiInterval = totalTime > 300 ? 250 : 100;
        if (now - lastProgressUi > uiInterval || elapsed >= totalTime) {
          lastProgressUi = now;
          onProgress({
            phase: 'rendering',
            progress: Math.min(0.99, t / totalTime),
            currentTime: t,
            totalTime,
            width,
            height,
            mimeType,
            extension,
          });
        }

        if (elapsed >= totalTime) {
          resolve();
          return;
        }

        const nextTarget = startWall + (Math.floor((now - startWall) / frameIntervalMs) + 1) * frameIntervalMs;
        const delay = Math.max(4, Math.min(frameIntervalMs, nextTarget - performance.now()));
        window.setTimeout(step, delay);
      };

      window.setTimeout(step, 0);
    });

    if (!signal.aborted && !recorderError && recorder.state === 'recording') {
      renderProjectFrame(ctx, project, media, totalTime, width, height, undefined, videoFrameCache);
      await new Promise((r) => window.setTimeout(r, 150));
    }
  } finally {
    cleanupExportVideos(media);
    videoFrameCache.clear();
    lastSeekAt.clear();

    for (const s of scheduledSources) {
      try {
        s.stop();
      } catch {
        // ignore
      }
    }
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }
  }

  onProgress({
    phase: 'finalizing',
    progress: 0.99,
    currentTime: totalTime,
    totalTime,
    width,
    height,
    mimeType,
    extension,
    message: 'Finalizing video file...',
  });

  if (recorder.state !== 'inactive') {
    try {
      recorder.stop();
    } catch {
      // ignore
    }
  }
  await stopPromise;
  combinedStream.getTracks().forEach((t) => t.stop());

  if (signal.aborted) {
    const cancelled: ExportProgress = {
      phase: 'cancelled',
      progress: 0,
      currentTime: 0,
      totalTime,
      width,
      height,
      mimeType,
      extension,
    };
    onProgress(cancelled);
    return cancelled;
  }

  if (recorderError && chunks.length === 0) {
    const failed: ExportProgress = {
      phase: 'error',
      progress: 0,
      currentTime: 0,
      totalTime,
      width,
      height,
      mimeType,
      extension,
      message: `${recorderError} Try 720p or WebM format.`,
    };
    onProgress(failed);
    return failed;
  }

  const finalMime = recorder.mimeType || mimeType;
  const recordedDurationSec = earlyStop.at !== null ? earlyStop.at : totalTime;
  const rawBlob = new Blob(chunks, { type: finalMime });

  // Patch container duration metadata (BOTH WebM & MP4/fMP4) so Android Gallery
  // displays the exact full duration (e.g. 04:00 instead of 00:04).
  let blob = rawBlob;
  if (finalMime.includes('webm') || extension === 'webm') {
    onProgress({
      phase: 'finalizing',
      progress: 0.99,
      currentTime: recordedDurationSec,
      totalTime,
      width,
      height,
      mimeType: finalMime,
      extension,
      message: 'Adding seek index & duration metadata...',
    });
    blob = await fixWebmDuration(rawBlob, recordedDurationSec * 1000);
  } else if (finalMime.includes('mp4') || extension === 'mp4') {
    onProgress({
      phase: 'finalizing',
      progress: 0.99,
      currentTime: recordedDurationSec,
      totalTime,
      width,
      height,
      mimeType: finalMime,
      extension,
      message: 'Adding MP4 seek index & duration metadata...',
    });
    blob = await fixMp4Duration(rawBlob, recordedDurationSec * 1000);
  }

  const url = URL.createObjectURL(blob);
  const done: ExportProgress = {
    phase: 'done',
    progress: 1,
    currentTime: recordedDurationSec,
    totalTime,
    width,
    height,
    mimeType: finalMime,
    extension,
    blob,
    url,
    message:
      earlyStop.at !== null
        ? `Encoder stopped early at ${earlyStop.at.toFixed(1)}s. Try 720p or WebM format.`
        : undefined,
  };
  onProgress(done);
  return done;
}
