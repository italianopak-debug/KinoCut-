import type { AudioTrack, ProjectState } from '../types/editor';

/** Returns normalized list of all audio clips across all layers (backward compatible with legacy single project.audio) */
export function getAllAudioClips(project: ProjectState): AudioTrack[] {
  if (Array.isArray(project.audioClips) && project.audioClips.length > 0) {
    return project.audioClips.map((clip) => ({
      ...clip,
      trackIndex: Math.max(0, clip.trackIndex ?? 0),
    }));
  }
  if (project.audio) {
    return [{ ...project.audio, trackIndex: Math.max(0, project.audio.trackIndex ?? 0) }];
  }
  return [];
}

/** Returns total number of visible audio layers (minimum 1) */
export function getAudioLayerCount(project: ProjectState): number {
  const clips = getAllAudioClips(project);
  const maxIdx = clips.reduce((acc, c) => Math.max(acc, c.trackIndex ?? 0), 0);
  return Math.max(1, project.audioLayerCount ?? 1, maxIdx + 1);
}

/** Computes effective playback duration on timeline respecting audio speed */
export function getAudioClipTimelineDuration(clip: AudioTrack): number {
  const rate = Math.max(0.25, Math.min(4, clip.playbackRate ?? 1));
  return Math.max(0.2, (clip.duration || 0) / rate);
}

/** Returns start offset directly after the last audio clip on a given layer */
export function getNextStartOffsetOnLayer(clips: AudioTrack[], trackIndex: number): number {
  let maxEnd = 0;
  for (const c of clips) {
    if ((c.trackIndex ?? 0) !== trackIndex) continue;
    const end = Math.max(0, c.startOffset || 0) + getAudioClipTimelineDuration(c);
    if (end > maxEnd) maxEnd = end;
  }
  return Number(maxEnd.toFixed(2));
}

/** Updates project.audioClips while keeping legacy project.audio synced */
export function setProjectAudioClips(
  prev: ProjectState,
  nextClips: AudioTrack[],
  minLayerCount?: number
): ProjectState {
  const maxIdx = nextClips.reduce((acc, c) => Math.max(acc, c.trackIndex ?? 0), 0);
  const nextCount = Math.max(
    1,
    minLayerCount ?? prev.audioLayerCount ?? 1,
    nextClips.length > 0 ? maxIdx + 1 : minLayerCount ?? prev.audioLayerCount ?? 1
  );
  return {
    ...prev,
    audioClips: nextClips,
    audioLayerCount: nextCount,
    audio: nextClips[0] || null,
  };
}

/** Computes total timeline duration across ALL layers (clips, audio clips, PiPs, texts, stickers) */
export function getProjectTotalDuration(project: ProjectState): number {
  const clipsEnd = project.clips.reduce((sum, c) => sum + Math.max(0.1, c.duration), 0);
  let maxEnd = clipsEnd;

  const audioClips = getAllAudioClips(project);
  for (const a of audioClips) {
    const start = Math.max(0, a.startOffset || 0);
    const clipEnd = start + getAudioClipTimelineDuration(a);
    // Extend timeline to non-looped audio end, or if audio extends past empty/earlier clips
    if (!a.loop || clipsEnd === 0 || start >= maxEnd) {
      if (clipEnd > maxEnd) maxEnd = clipEnd;
    }
  }

  for (const p of project.pips || []) {
    if (Number.isFinite(p.endTime) && p.endTime > maxEnd) maxEnd = p.endTime;
  }
  for (const t of project.texts || []) {
    if (Number.isFinite(t.endTime) && t.endTime > maxEnd) maxEnd = t.endTime;
  }
  for (const s of project.stickers || []) {
    if (Number.isFinite(s.endTime) && s.endTime > maxEnd) maxEnd = s.endTime;
  }

  return Math.max(0, maxEnd);
}
