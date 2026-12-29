import { getOutputDimensions } from './presets';
import { getTimelineOffsets, getTotalDuration, renderProjectFrame, type LoadedMediaMap } from './renderer';
import { getMediaBlob } from './storage';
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

function getBitrateForResolution(res: ExportSettings['resolution'], fps: number): number {
  const fpsFactor = fps >= 60 ? 1.35 : 1;
  switch (res) {
    case '4k':
      return Math.round(28_000_000 * fpsFactor);
    case '2k':
      return Math.round(16_000_000 * fpsFactor);
    case '1080p':
      return Math.round(10_000_000 * fpsFactor);
    case '720p':
    default:
      return Math.round(5_500_000 * fpsFactor);
  }
}

async function waitVideoSeek(video: HTMLVideoElement, targetSec: number): Promise<void> {
  if (Math.abs(video.currentTime - targetSec) < 0.04 && video.readyState >= 2) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, 180);
    video.addEventListener('seeked', done, { once: true });
    try {
      video.currentTime = Math.max(0, Math.min(video.duration || targetSec, targetSec));
    } catch {
      done();
    }
  });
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
          const timer = setTimeout(resolve, 2500);
          vid.onloadeddata = () => {
            clearTimeout(timer);
            resolve();
          };
          vid.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          vid.src = item.src;
        });
        videos.set(item.id, vid);
      }
    })
  );

  return { images, videos };
}

export async function exportProjectVideo(
  project: ProjectState,
  settings: ExportSettings,
  signal: AbortSignal,
  onProgress: (info: ExportProgress) => void
): Promise<ExportProgress> {
  const { width, height } = getOutputDimensions(project.aspectRatio, settings.resolution);
  const { mimeType, extension } = chooseMimeType(settings.format);
  const totalTime = Math.max(0.5, getTotalDuration(project.clips));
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
  if (signal.aborted) {
    return { phase: 'cancelled', progress: 0, currentTime: 0, totalTime, width, height, mimeType, extension };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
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

  const videoStream = canvas.captureStream(settings.fps);
  const combinedStream = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));

  // Real audio mix: background music track + unmuted video clips' audio!
  let audioCtx: AudioContext | null = null;
  const scheduledSources: AudioBufferSourceNode[] = [];
  const slots = getTimelineOffsets(project.clips);

  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  try {
    audioCtx = new AC();
    const dest = audioCtx.createMediaStreamDestination();
    let hasAudio = false;
    const baseTime = audioCtx.currentTime + 0.05;

    // 1. Background Audio Track (with speed, volume, fade-in/out, loop)
    const audio = project.audio;
    if (audio && audio.src && !audio.muted && !trackStates.audioMuted && audio.volume > 0) {
      try {
        const resp = await fetch(audio.src);
        const arr = await resp.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arr);
        const src = audioCtx.createBufferSource();
        src.buffer = decoded;
        src.loop = audio.loop;
        src.playbackRate.value = Math.max(0.25, Math.min(4, audio.playbackRate ?? 1));

        const gain = audioCtx.createGain();
        const vol = Math.max(0, Math.min(2, audio.volume));
        const audioStartOffset = Math.max(0, audio.startOffset || 0);
        const startAt = baseTime + audioStartOffset;
        const availDur = Math.max(0.05, totalTime - audioStartOffset);
        const fadeIn = Math.min(audio.fadeIn, availDur * 0.45);
        const fadeOut = Math.min(audio.fadeOut, availDur * 0.45);

        if (fadeIn > 0.05) {
          gain.gain.setValueAtTime(0.0001, startAt);
          gain.gain.linearRampToValueAtTime(vol, startAt + fadeIn);
        } else {
          gain.gain.setValueAtTime(vol, startAt);
        }
        if (fadeOut > 0.05) {
          const startFade = Math.max(startAt + fadeIn, startAt + availDur - fadeOut);
          gain.gain.setValueAtTime(vol, startFade);
          gain.gain.linearRampToValueAtTime(0.0001, startAt + availDur);
        }
        src.connect(gain);
        gain.connect(dest);
        scheduledSources.push(src);
        if (audioStartOffset < totalTime) {
          src.start(startAt);
          hasAudio = true;
        }
      } catch {
        // skip unreadable music track
      }
    }

    // 2. Video Clips Audio (with trim, speed, volume, mute, track mute)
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
          const src = audioCtx.createBufferSource();
          src.buffer = decoded;
          src.playbackRate.value = Math.max(0.25, Math.min(4, clip.playbackRate || 1));

          const gain = audioCtx.createGain();
          gain.gain.value = Math.max(0, Math.min(2, clip.volume ?? 1));
          src.connect(gain);
          gain.connect(dest);

          const safeOffset = Math.max(0, Math.min(decoded.duration - 0.05, clip.trimStart || 0));
          src.start(baseTime + slot.start, safeOffset, Math.max(0.05, slot.end - slot.start));
          scheduledSources.push(src);
          hasAudio = true;
        } catch {
          // video has no audio track
        }
      }
    }

    if (hasAudio) {
      dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    } else {
      await audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  } catch {
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  }

  renderProjectFrame(ctx, project, media, 0, width, height);

  const chunks: Blob[] = [];
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: getBitrateForResolution(settings.resolution, settings.fps),
    });
  } catch {
    recorder = new MediaRecorder(combinedStream);
  }

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);

  const startWall = performance.now();
  const hasVideos = project.clips.some((c) => c.kind === 'video');

  await new Promise<void>((resolve) => {
    const tick = async () => {
      if (signal.aborted) {
        resolve();
        return;
      }

      const elapsed = (performance.now() - startWall) / 1000;
      const t = Math.min(totalTime, elapsed);

      if (hasVideos) {
        const slot = slots.find((s) => t >= s.start && t < s.end) || slots[slots.length - 1];
        if (slot && slot.clip.kind === 'video') {
          const vid = media.videos.get(slot.clip.id);
          if (vid) {
            const desired = slot.clip.trimStart + (t - slot.start) * (slot.clip.playbackRate || 1);
            await waitVideoSeek(vid, desired);
          }
        }
      }
      if (project.pips && project.pips.length > 0) {
        for (const pip of project.pips) {
          if (pip.kind === 'video' && t >= pip.startTime && t < pip.endTime) {
            const pvid = media.videos.get(pip.id);
            if (pvid) {
              await waitVideoSeek(pvid, (pip.trimStart || 0) + (t - pip.startTime));
            }
          }
        }
      }

      renderProjectFrame(ctx, project, media, t, width, height);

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

      if (elapsed >= totalTime) {
        resolve();
        return;
      }

      requestAnimationFrame(() => {
        void tick();
      });
    };

    requestAnimationFrame(() => {
      void tick();
    });
  });

  for (const s of scheduledSources) {
    try {
      s.stop();
    } catch {
      // ignore
    }
  }
  if (audioCtx) {
    audioCtx.close().catch(() => {});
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
    recorder.stop();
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

  const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
  const url = URL.createObjectURL(blob);
  const done: ExportProgress = {
    phase: 'done',
    progress: 1,
    currentTime: totalTime,
    totalTime,
    width,
    height,
    mimeType: recorder.mimeType || mimeType,
    extension,
    blob,
    url,
  };
  onProgress(done);
  return done;
}
