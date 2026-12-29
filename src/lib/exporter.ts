import { getOutputDimensions } from './presets';
import { getTimelineOffsets, getTotalDuration, renderProjectFrame, type LoadedMediaMap } from './renderer';
import type { ExportSettings, ProjectState } from '../types/editor';

export interface ExportProgress {
  phase: 'preparing' | 'rendering' | 'finalizing' | 'done' | 'cancelled' | 'error';
  progress: number; // 0..1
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

  await Promise.all(
    project.clips.map(async (clip) => {
      if (!clip.src) return;
      if (clip.kind === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = clip.src;
        });
        images.set(clip.id, img);
      } else {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.muted = true;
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
          vid.src = clip.src;
        });
        videos.set(clip.id, vid);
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

  onProgress({
    phase: 'preparing',
    progress: 0,
    currentTime: 0,
    totalTime,
    width,
    height,
    mimeType,
    extension,
    message: 'Loading media assets at full resolution...',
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
    return {
      phase: 'cancelled',
      progress: 0,
      currentTime: 0,
      totalTime,
      width,
      height,
      mimeType,
      extension,
    };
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

  // Capture video stream at requested FPS
  const videoStream = canvas.captureStream(settings.fps);
  const combinedStream = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));

  // Optional background audio mixing with real fade in/out & loop
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let gainNode: GainNode | null = null;

  if (project.audio && project.audio.src && !project.audio.muted && project.audio.volume > 0) {
    try {
      const resp = await fetch(project.audio.src);
      const arr = await resp.arrayBuffer();
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AC();
      const decoded = await audioCtx.decodeAudioData(arr);
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.loop = project.audio.loop;

      gainNode = audioCtx.createGain();
      const vol = Math.max(0, Math.min(1, project.audio.volume));
      const now = audioCtx.currentTime;
      const fadeIn = Math.min(project.audio.fadeIn, totalTime * 0.45);
      const fadeOut = Math.min(project.audio.fadeOut, totalTime * 0.45);

      if (fadeIn > 0.05) {
        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.linearRampToValueAtTime(vol, now + fadeIn);
      } else {
        gainNode.gain.setValueAtTime(vol, now);
      }

      if (fadeOut > 0.05) {
        const startFade = Math.max(now + fadeIn, now + totalTime - fadeOut);
        gainNode.gain.setValueAtTime(vol, startFade);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + totalTime);
      }

      audioSource.connect(gainNode);
      gainNode.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    } catch {
      // Proceed silently with video-only if audio decode fails
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    }
  }

  // Render first frame before recorder starts so frame 0 is guaranteed crisp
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
  if (audioSource && audioCtx) {
    try {
      audioSource.start(audioCtx.currentTime);
    } catch {
      // ignore
    }
  }

  const slots = getTimelineOffsets(project.clips);
  const startWall = performance.now();
  const hasVideos = project.clips.some((c) => c.kind === 'video');

  // Drive playback frame loop in real-time wall clock so MediaRecorder timestamps stay 100% accurate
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
            const desired = slot.clip.trimStart + (t - slot.start) * slot.clip.playbackRate;
            await waitVideoSeek(vid, desired);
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

  if (audioSource) {
    try {
      audioSource.stop();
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
