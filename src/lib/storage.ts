import type { ProjectState } from '../types/editor';

const PROJECT_STORAGE_KEY = 'kinocut_project_v1';
const DB_NAME = 'kinocut_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Gracefully continue if storage quota is tight
  }
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openMediaDB();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearMediaBlobs(): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}

export function saveProjectMeta(project: ProjectState): void {
  try {
    // Strip transient blob: URLs before serializing (restored from IndexedDB via mediaKey)
    const clean: ProjectState = {
      ...project,
      updatedAt: Date.now(),
      clips: project.clips.map((c) => ({
        ...c,
        src: c.mediaKey ? '' : c.src,
      })),
      audio: project.audio
        ? {
            ...project.audio,
            src: project.audio.mediaKey ? '' : project.audio.src,
          }
        : null,
    };
    localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore quota errors
  }
}

export function loadProjectMeta(): ProjectState | null {
  try {
    const raw = localStorage.getItem(PROJECT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProjectState;
    if (!parsed || !Array.isArray(parsed.clips)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Rehydrates saved IndexedDB mediaKeys into live object URLs */
export async function rehydrateProjectMedia(project: ProjectState): Promise<ProjectState> {
  const clips = await Promise.all(
    project.clips.map(async (clip) => {
      if (clip.mediaKey) {
        const blob = await getMediaBlob(clip.mediaKey);
        if (blob) {
          return { ...clip, src: URL.createObjectURL(blob) };
        }
        return null;
      }
      return clip;
    })
  );

  let audio = project.audio;
  if (audio && audio.mediaKey) {
    const blob = await getMediaBlob(audio.mediaKey);
    audio = blob ? { ...audio, src: URL.createObjectURL(blob) } : null;
  }

  return {
    ...project,
    clips: clips.filter((c): c is NonNullable<typeof c> => c !== null),
    audio,
  };
}

/** Computes simple normalized waveform peaks from an audio File/Blob */
export async function extractAudioPeaks(blob: Blob, bars = 80): Promise<{ peaks: number[]; duration: number }> {
  try {
    const buffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const channel = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let sum = 0;
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 120))) {
        sum += Math.abs(channel[j]);
      }
      const avg = sum / Math.min(120, Math.max(1, end - start));
      peaks.push(avg);
    }
    const max = Math.max(...peaks, 0.01);
    await ctx.close();
    return {
      peaks: peaks.map((p) => Math.max(0.12, Math.min(1, p / max))),
      duration: decoded.duration,
    };
  } catch {
    return {
      peaks: Array.from({ length: bars }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.42))),
      duration: 60,
    };
  }
}
