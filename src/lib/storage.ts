import type { ExportedFileRecord, ProjectState } from '../types/editor';
import { uid } from './time';

const LEGACY_PROJECT_KEY = 'kinocut_project_v1';
const PROJECTS_STORAGE_KEY = 'kinocut_projects_v2';
const EXPORTS_STORAGE_KEY = 'kinocut_exports_v1';
const MAX_STORED_EXPORT_BYTES = 250 * 1024 * 1024; // 250 MB safety cap for in-browser IndexedDB storage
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

export async function deleteMediaBlob(key: string): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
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

function stripTransientUrls(project: ProjectState): ProjectState {
  return {
    ...project,
    clips: project.clips.map((c) => ({
      ...c,
      src: c.mediaKey ? '' : c.src,
      originalSrc: c.originalMediaKey ? '' : c.originalSrc,
    })),
    audio: project.audio
      ? {
          ...project.audio,
          src: project.audio.mediaKey ? '' : project.audio.src,
          originalSrc: project.audio.originalMediaKey ? '' : project.audio.originalSrc,
        }
      : null,
    audioClips: project.audioClips
      ? project.audioClips.map((a) => ({
          ...a,
          src: a.mediaKey ? '' : a.src,
          originalSrc: a.originalMediaKey ? '' : a.originalSrc,
        }))
      : undefined,
    pips: project.pips
      ? project.pips.map((p) => ({
          ...p,
          src: p.mediaKey ? '' : p.src,
          originalSrc: p.originalMediaKey ? '' : p.originalSrc,
        }))
      : undefined,
  };
}

export function loadProjectsList(): ProjectState[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState[];
      if (Array.isArray(parsed)) {
        return parsed
          .filter((p) => p && typeof p.id === 'string' && Array.isArray(p.clips))
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      }
    }

    // Seamless one-time migration from legacy single-project key
    const legacyRaw = localStorage.getItem(LEGACY_PROJECT_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as ProjectState;
      if (legacy && Array.isArray(legacy.clips)) {
        const list = [legacy];
        saveProjectsList(list);
        return list;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveProjectsList(projects: ProjectState[]): void {
  try {
    const cleaned = projects.map(stripTransientUrls);
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore quota errors
  }
}

export function upsertProjectMeta(project: ProjectState): ProjectState[] {
  const updated: ProjectState = {
    ...project,
    updatedAt: Date.now(),
  };
  const existing = loadProjectsList();
  const idx = existing.findIndex((p) => p.id === updated.id);
  const next =
    idx >= 0
      ? existing.map((p) => (p.id === updated.id ? updated : p))
      : [updated, ...existing];
  next.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  saveProjectsList(next);
  // Keep legacy key synced too for safety
  try {
    localStorage.setItem(LEGACY_PROJECT_KEY, JSON.stringify(stripTransientUrls(updated)));
  } catch {
    // ignore
  }
  return next;
}

export function saveProjectMeta(project: ProjectState): void {
  upsertProjectMeta(project);
}

export function loadProjectMeta(): ProjectState | null {
  const list = loadProjectsList();
  return list[0] || null;
}

/** Collects mediaKeys referenced across all projects except a specific excluded projectId */
function collectReferencedKeys(projects: ProjectState[], excludeProjectId?: string): Set<string> {
  const keys = new Set<string>();
  for (const p of projects) {
    if (excludeProjectId && p.id === excludeProjectId) continue;
    for (const c of p.clips) {
      if (c.mediaKey) keys.add(c.mediaKey);
      if (c.originalMediaKey) keys.add(c.originalMediaKey);
    }
    if (p.pips) {
      for (const pip of p.pips) {
        if (pip.mediaKey) keys.add(pip.mediaKey);
        if (pip.originalMediaKey) keys.add(pip.originalMediaKey);
      }
    }
    if (p.audio?.mediaKey) keys.add(p.audio.mediaKey);
    if (p.audio?.originalMediaKey) keys.add(p.audio.originalMediaKey);
    if (p.audioClips) {
      for (const a of p.audioClips) {
        if (a.mediaKey) keys.add(a.mediaKey);
        if (a.originalMediaKey) keys.add(a.originalMediaKey);
      }
    }
  }
  return keys;
}

export async function deleteProjectById(projectId: string): Promise<ProjectState[]> {
  const all = loadProjectsList();
  const target = all.find((p) => p.id === projectId);
  const remaining = all.filter((p) => p.id !== projectId);
  saveProjectsList(remaining);

  // Only remove IndexedDB blobs that are no longer referenced by any copied project
  if (target) {
    const stillUsed = collectReferencedKeys(remaining);
    const toCheck = new Set<string>();
    for (const c of target.clips) {
      if (c.mediaKey) toCheck.add(c.mediaKey);
      if (c.originalMediaKey) toCheck.add(c.originalMediaKey);
    }
    if (target.pips) {
      for (const pip of target.pips) {
        if (pip.mediaKey) toCheck.add(pip.mediaKey);
        if (pip.originalMediaKey) toCheck.add(pip.originalMediaKey);
      }
    }
    if (target.audio?.mediaKey) toCheck.add(target.audio.mediaKey);
    if (target.audio?.originalMediaKey) toCheck.add(target.audio.originalMediaKey);
    if (target.audioClips) {
      for (const a of target.audioClips) {
        if (a.mediaKey) toCheck.add(a.mediaKey);
        if (a.originalMediaKey) toCheck.add(a.originalMediaKey);
      }
    }

    for (const key of toCheck) {
      if (!stillUsed.has(key)) {
        await deleteMediaBlob(key);
      }
    }
  }
  return remaining;
}

export function cloneProjectAsCopy(source: ProjectState): ProjectState {
  const cleanName = source.name.trim() || 'Untitled Project';
  const copyName = cleanName.endsWith('Copy') ? `${cleanName} 2` : `${cleanName} Copy`;
  return {
    ...source,
    id: uid('proj'),
    name: copyName,
    updatedAt: Date.now(),
    clips: source.clips.map((c) => ({ ...c, id: uid('clip') })),
    texts: source.texts.map((t) => ({ ...t, id: uid('txt') })),
    stickers: (source.stickers || []).map((s) => ({ ...s, id: uid('stk') })),
    pips: (source.pips || []).map((p) => ({ ...p, id: uid('pip') })),
    audio: source.audio ? { ...source.audio, id: uid('trk') } : null,
    audioClips: source.audioClips
      ? source.audioClips.map((a) => ({ ...a, id: uid('trk') }))
      : undefined,
  };
}

/** Rehydrates saved IndexedDB mediaKeys into live object URLs */
export async function rehydrateProjectMedia(project: ProjectState): Promise<ProjectState> {
  const clips = await Promise.all(
    project.clips.map(async (clip) => {
      let src = clip.src;
      let originalSrc = clip.originalSrc;
      if (clip.mediaKey) {
        const blob = await getMediaBlob(clip.mediaKey);
        if (!blob) return null;
        src = URL.createObjectURL(blob);
      }
      if (clip.originalMediaKey) {
        const origBlob = await getMediaBlob(clip.originalMediaKey);
        if (origBlob) originalSrc = URL.createObjectURL(origBlob);
      }
      return { ...clip, src, originalSrc };
    })
  );

  const pips = await Promise.all(
    (project.pips || []).map(async (pip) => {
      let src = pip.src;
      let originalSrc = pip.originalSrc;
      if (pip.mediaKey) {
        const blob = await getMediaBlob(pip.mediaKey);
        if (!blob) return null;
        src = URL.createObjectURL(blob);
      }
      if (pip.originalMediaKey) {
        const origBlob = await getMediaBlob(pip.originalMediaKey);
        if (origBlob) originalSrc = URL.createObjectURL(origBlob);
      }
      return { ...pip, src, originalSrc };
    })
  );

  let audio = project.audio;
  if (audio && audio.mediaKey) {
    const blob = await getMediaBlob(audio.mediaKey);
    if (blob) {
      let originalSrc = audio.originalSrc;
      if (audio.originalMediaKey) {
        const origBlob = await getMediaBlob(audio.originalMediaKey);
        if (origBlob) originalSrc = URL.createObjectURL(origBlob);
      }
      audio = { ...audio, src: URL.createObjectURL(blob), originalSrc };
    } else {
      audio = null;
    }
  }

  let audioClips: ProjectState['audioClips'];
  if (Array.isArray(project.audioClips)) {
    const rehydrated = await Promise.all(
      project.audioClips.map(async (clip) => {
        if (!clip.mediaKey) return clip;
        const blob = await getMediaBlob(clip.mediaKey);
        if (!blob) return null;
        let originalSrc = clip.originalSrc;
        if (clip.originalMediaKey) {
          const origBlob = await getMediaBlob(clip.originalMediaKey);
          if (origBlob) originalSrc = URL.createObjectURL(origBlob);
        }
        return { ...clip, src: URL.createObjectURL(blob), originalSrc };
      })
    );
    audioClips = rehydrated.filter((a): a is NonNullable<typeof a> => a !== null);
    if (!audio && audioClips.length > 0) {
      audio = audioClips[0];
    }
  }

  return {
    ...project,
    clips: clips.filter((c): c is NonNullable<typeof c> => c !== null),
    pips: pips.filter((p): p is NonNullable<typeof p> => p !== null),
    audio,
    audioClips,
  };
}

/** Gets a single preview thumbnail URL for a saved project card */
export async function getProjectThumbnail(project: ProjectState): Promise<string | null> {
  const firstImg = project.clips.find((c) => c.kind === 'image');
  if (!firstImg) return null;
  if (firstImg.mediaKey) {
    const blob = await getMediaBlob(firstImg.mediaKey);
    return blob ? URL.createObjectURL(blob) : null;
  }
  return firstImg.src || null;
}

function readAudioDurationFallback(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(blob);
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      const done = (dur: number) => {
        URL.revokeObjectURL(url);
        resolve(Number.isFinite(dur) && dur > 0 ? dur : 60);
      };
      audio.onloadedmetadata = () => done(audio.duration);
      audio.onerror = () => done(60);
      audio.src = url;
    } catch {
      resolve(60);
    }
  });
}

/** Computes simple normalized waveform peaks from an audio File/Blob */
export async function extractAudioPeaks(blob: Blob, bars = 80): Promise<{ peaks: number[]; duration: number }> {
  try {
    // Skip full in-memory WebAudio decode on extremely large audio files (> 60 MB) to stay fast & crash-free
    if (blob.size > 60 * 1024 * 1024) {
      const dur = await readAudioDurationFallback(blob);
      return {
        peaks: Array.from({ length: bars }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.42))),
        duration: dur,
      };
    }

    const buffer = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    const dur = await readAudioDurationFallback(blob);
    return {
      peaks: Array.from({ length: bars }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.42))),
      duration: dur,
    };
  }
}

export function loadExportedFiles(): ExportedFileRecord[] {
  try {
    const raw = localStorage.getItem(EXPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExportedFileRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string')
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch {
    return [];
  }
}

function saveExportedFilesList(list: ExportedFileRecord[]): void {
  try {
    localStorage.setItem(EXPORTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export async function saveExportedFile(
  meta: Omit<ExportedFileRecord, 'id' | 'blobKey' | 'createdAt'>,
  blob: Blob
): Promise<ExportedFileRecord> {
  const id = uid('exp');
  let blobKey = '';

  if (blob.size <= MAX_STORED_EXPORT_BYTES) {
    const candidateKey = `export_${id}`;
    try {
      const db = await openMediaDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(blob, candidateKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      blobKey = candidateKey;
    } catch {
      blobKey = '';
    }
  }

  const record: ExportedFileRecord = {
    ...meta,
    id,
    blobKey,
    createdAt: Date.now(),
  };
  const next = [record, ...loadExportedFiles()].slice(0, 60);
  saveExportedFilesList(next);
  return record;
}

export function updateExportedFileLocation(id: string, savedLocation: string): ExportedFileRecord[] {
  const next = loadExportedFiles().map((r) => (r.id === id ? { ...r, savedLocation } : r));
  saveExportedFilesList(next);
  return next;
}

export async function getExportedFileBlob(record: ExportedFileRecord): Promise<Blob | null> {
  if (!record.blobKey) return null;
  return getMediaBlob(record.blobKey);
}

export async function deleteExportedFileById(id: string): Promise<ExportedFileRecord[]> {
  const list = loadExportedFiles();
  const target = list.find((r) => r.id === id);
  const remaining = list.filter((r) => r.id !== id);
  saveExportedFilesList(remaining);
  if (target?.blobKey) {
    await deleteMediaBlob(target.blobKey);
  }
  return remaining;
}
