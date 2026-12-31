import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Images,
  Move,
  Sparkles,
  Layers,
  SlidersHorizontal,
  Type,
  Smile,
  PictureInPicture2,
  Music,
  Crop,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Undo2,
  Redo2,
  Download,
  ChevronLeft,
  X,
  Wand2,
} from 'lucide-react';
import { MonitorCanvas } from './components/MonitorCanvas';
import { Timeline } from './components/Timeline';
import { ToolPanel } from './components/ToolPanel';
import { ExportModal } from './components/ExportModal';
import { CropModal } from './components/CropModal';
import { ProjectsHome } from './components/ProjectsHome';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { useWakeLock } from './hooks/useWakeLock';
import {
  DEFAULT_ADJUSTMENTS,
  createDemoProject,
  createEmptyProject,
  distributeDuration,
  pickRandomMotion,
  randomizeClipsMotion,
} from './lib/presets';
import type { StickerPreset } from './lib/effectsStickers';
import { getMaxClipDuration, getTimelineOffsets, getTotalDuration, type LoadedMediaMap } from './lib/renderer';
import { extractAudioFromPipVideo, extractAudioFromVideoClip } from './lib/audioTools';
import { applyVoiceEffectToArrayBuffer } from './lib/audioEffects';
import {
  getAllAudioClips,
  getAudioClipTimelineDuration,
  getAudioLayerCount,
  getNextStartOffsetOnLayer,
  getProjectTotalDuration,
  setProjectAudioClips,
} from './lib/audioLayers';
import { removePhotoBackgroundAI } from './lib/backgroundRemover';
import {
  cloneProjectAsCopy,
  deleteExportedFileById,
  deleteProjectById,
  extractAudioPeaks,
  getMediaBlob,
  loadExportedFiles,
  loadProjectsList,
  rehydrateProjectMedia,
  saveMediaBlob,
  saveProjectsList,
  upsertProjectMeta,
} from './lib/storage';
import { formatTimecode, uid } from './lib/time';
import type {
  AiBgSettings,
  AudioTrack,
  CropRect,
  DistributionMode,
  EditorTool,
  ExportedFileRecord,
  MediaClip,
  PipOverlay,
  ProjectState,
  StickerOverlay,
  VoiceEffectId,
  TextOverlay,
  TrackStates,
} from './types/editor';

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|svg)$/i.test(file.name);
}

function isVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) return true;
  return /\.(mp4|mov|webm|m4v|mkv|avi|3gp|ogv)$/i.test(file.name);
}

function isAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true;
  return /\.(mp3|wav|m4a|aac|ogg|flac|opus|wma|aiff?)$/i.test(file.name);
}

const TOOL_ITEMS: { id: EditorTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'auto', label: 'Auto', icon: Clock },
  { id: 'media', label: 'Media', icon: Images },
  { id: 'motion', label: 'Clip', icon: Move },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'cutout', label: 'Cutout', icon: Wand2 },
  { id: 'effects', label: 'Effects', icon: Sparkles },
  { id: 'pip', label: 'PiP', icon: PictureInPicture2 },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'transitions', label: 'Trans', icon: Layers },
  { id: 'filters', label: 'Filters', icon: SlidersHorizontal },
  { id: 'stickers', label: 'Stickers', icon: Smile },
  { id: 'canvas', label: 'Ratio', icon: Crop },
];

const DEFAULT_TRACK_STATES: TrackStates = {
  videoMuted: false,
  videoHidden: false,
  audioMuted: false,
  textHidden: false,
  stickerHidden: false,
  pipHidden: false,
};

export default function App() {
  const [view, setView] = useState<'editor' | 'home'>('editor');
  const [projectsList, setProjectsList] = useState<ProjectState[]>([]);
  const [exportsList, setExportsList] = useState<ExportedFileRecord[]>(() => loadExportedFiles());
  const [project, setProject] = useState<ProjectState>(() => createDemoProject());
  const [historyPast, setHistoryPast] = useState<ProjectState[]>([]);
  const [historyFuture, setHistoryFuture] = useState<ProjectState[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [activeTool, setActiveTool] = useState<EditorTool>('auto');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [cropClip, setCropClip] = useState<MediaClip | null>(null);
  const [extractingAudio, setExtractingAudio] = useState(false);
  const [processingVoice, setProcessingVoice] = useState(false);
  const [aiBgStatus, setAiBgStatus] = useState<string | null>(null);

  const [selectedClipId, setSelectedClipId] = useState<string | null>(() => project.clips[0]?.id || null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [selectedPipId, setSelectedPipId] = useState<string | null>(null);
  const [selectedAudioId, setSelectedAudioId] = useState<string | null>(null);
  const [activeAudioLayer, setActiveAudioLayer] = useState<number>(0);

  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);

  const insertFileInputRef = useRef<HTMLInputElement | null>(null);
  const insertAtIndexRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  const [mediaVersion, setMediaVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Keep mobile screen awake so app never closes/sleeps mid-edit or mid-export
  useWakeLock(true);

  const mediaRef = useRef<LoadedMediaMap>({ images: new Map(), videos: new Map() });
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const playStartWallRef = useRef(0);
  const playStartOffsetRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // Rehydrate multi-project library
  useEffect(() => {
    let active = true;
    (async () => {
      const savedList = loadProjectsList();
      if (savedList.length > 0) {
        const latest = await rehydrateProjectMedia(savedList[0]);
        if (active) {
          setProjectsList(savedList);
          setProject(latest);
          setSelectedClipId(latest.clips[0]?.id || null);
        }
      } else {
        const demo = createDemoProject();
        const initialList = upsertProjectMeta(demo);
        if (active) {
          setProjectsList(initialList);
          setProject(demo);
          setSelectedClipId(demo.clips[0]?.id || null);
        }
      }
      if (active) setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist active project on edits
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      const updatedList = upsertProjectMeta(project);
      setProjectsList(updatedList);
    }, 250);
    return () => clearTimeout(timer);
  }, [project, hydrated]);

  // Android hardware / gesture back button (Capacitor APK + Cordova + browser/PWA popstate)
  // Closes open sheets/modals first; otherwise stops playback, saves project immediately,
  // and returns to Projects Home instead of minimizing the app.
  const backActionRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    backActionRef.current = () => {
      if (exportOpen) {
        setExportOpen(false);
        return true;
      }
      if (cropClip) {
        setCropClip(null);
        return true;
      }
      if (mobileSheetOpen) {
        setMobileSheetOpen(false);
        return true;
      }
      if (view === 'editor') {
        setIsPlaying(false);
        for (const vid of mediaRef.current.videos.values()) {
          try {
            vid.pause();
          } catch {
            // ignore
          }
        }
        for (const el of audioElsRef.current.values()) {
          try {
            el.pause();
          } catch {
            // ignore
          }
        }
        const updatedList = upsertProjectMeta(project);
        setProjectsList(updatedList);
        showToast('Project saved');
        setView('home');
        return true;
      }
      return false;
    };
  }, [view, project, exportOpen, cropClip, mobileSheetOpen, showToast]);

  // Also save immediately whenever Android backgrounds/minimizes the app
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && hydrated) {
        upsertProjectMeta(project);
      }
    };
    const onPageHide = () => {
      if (hydrated) {
        upsertProjectMeta(project);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [project, hydrated]);

  // Ensure a base 'home' history state plus an 'editor' state on top so hardware/gesture
  // Back in Android WebView & Chrome stays inside the app and goes to Main Menu.
  useEffect(() => {
    if (view === 'editor') {
      if (!window.history.state) {
        window.history.replaceState({ view: 'home' }, '');
        window.history.pushState({ view: 'editor' }, '');
      } else if (window.history.state.view !== 'editor') {
        window.history.pushState({ view: 'editor' }, '');
      }
    }
  }, [view]);

  useEffect(() => {
    const onPopState = () => {
      const handled = backActionRef.current();
      // If a modal/sheet was closed while still in editor, keep an editor guard entry
      // so the next Back press goes to Main Menu instead of minimizing.
      if (handled && view === 'editor' && (exportOpen || cropClip || mobileSheetOpen)) {
        window.history.pushState({ view: 'editor' }, '');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [view, exportOpen, cropClip, mobileSheetOpen]);

  useEffect(() => {
    const onDocBack = (e: Event) => {
      if (backActionRef.current()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('backbutton', onDocBack, false);

    let capRemove: (() => void) | null = null;
    try {
      const capApp = (
        window as unknown as {
          Capacitor?: {
            Plugins?: {
              App?: {
                addListener?: (
                  event: string,
                  cb: () => void
                ) => Promise<{ remove: () => void }> | { remove: () => void };
                exitApp?: () => void;
              };
            };
          };
        }
      ).Capacitor?.Plugins?.App;

      if (capApp && typeof capApp.addListener === 'function') {
        const handleOrPromise = capApp.addListener('backButton', () => {
          const handled = backActionRef.current();
          if (!handled && typeof capApp.exitApp === 'function') {
            capApp.exitApp();
          }
        });
        if (handleOrPromise && typeof (handleOrPromise as Promise<{ remove: () => void }>).then === 'function') {
          (handleOrPromise as Promise<{ remove: () => void }>)
            .then((h) => {
              capRemove = () => {
                try {
                  h.remove();
                } catch {
                  // ignore
                }
              };
            })
            .catch(() => {});
        } else if (handleOrPromise && typeof (handleOrPromise as { remove: () => void }).remove === 'function') {
          capRemove = () => {
            try {
              (handleOrPromise as { remove: () => void }).remove();
            } catch {
              // ignore
            }
          };
        }
      }
    } catch {
      // ignore on web
    }

    return () => {
      document.removeEventListener('backbutton', onDocBack, false);
      if (capRemove) capRemove();
    };
  }, []);

  // Preload image/video elements (main clips + PiP overlays)
  useEffect(() => {
    const { images, videos } = mediaRef.current;
    const pipsList = project.pips || [];
    const activeIds = new Set([
      ...project.clips.map((c) => c.id),
      ...pipsList.map((p) => p.id),
    ]);

    for (const key of Array.from(images.keys())) {
      if (!activeIds.has(key)) images.delete(key);
    }
    for (const key of Array.from(videos.keys())) {
      if (!activeIds.has(key)) {
        const v = videos.get(key);
        v?.pause();
        videos.delete(key);
      }
    }

    const ensureLoaded = (item: { id: string; kind: 'image' | 'video'; src: string; muted?: boolean; volume?: number }) => {
      if (!item.src) return;
      if (item.kind === 'image') {
        const existing = images.get(item.id);
        if (!existing || existing.dataset.src !== item.src) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.dataset.src = item.src;
          img.onload = () => setMediaVersion((v) => v + 1);
          img.src = item.src;
          images.set(item.id, img);
        }
      } else {
        const existing = videos.get(item.id);
        if (!existing || existing.dataset.src !== item.src) {
          const vid = document.createElement('video');
          vid.crossOrigin = 'anonymous';
          vid.dataset.src = item.src;
          vid.muted = Boolean(item.muted);
          vid.volume = Math.max(0, Math.min(1, item.volume ?? 1));
          vid.playsInline = true;
          vid.preload = 'auto';
          vid.onloadeddata = () => setMediaVersion((v) => v + 1);
          vid.onseeked = () => {
            const pending = vid.dataset.pendingSeek;
            if (pending !== undefined) {
              const target = Number(pending);
              delete vid.dataset.pendingSeek;
              if (Number.isFinite(target) && Math.abs(vid.currentTime - target) > 0.08) {
                try {
                  vid.currentTime = Math.max(0, target);
                } catch {
                  // ignore
                }
                return;
              }
            }
            setMediaVersion((v) => v + 1);
          };
          vid.src = item.src;
          videos.set(item.id, vid);
        }
      }
    };

    for (const clip of project.clips) ensureLoaded(clip);
    for (const pip of pipsList) ensureLoaded(pip);
  }, [project.clips, project.pips]);

  const allAudioClips = useMemo(() => getAllAudioClips(project), [project]);

  // Sync HTMLAudioElement pool for every audio clip across all layers
  useEffect(() => {
    const map = audioElsRef.current;
    const trackStates = project.trackStates || DEFAULT_TRACK_STATES;
    const activeIds = new Set(allAudioClips.map((c) => c.id));

    for (const [id, el] of map.entries()) {
      if (!activeIds.has(id)) {
        try {
          el.pause();
          el.src = '';
        } catch {
          // ignore
        }
        map.delete(id);
      }
    }

    for (const clip of allAudioClips) {
      if (!clip.src) continue;
      let el = map.get(clip.id);
      if (!el) {
        el = new Audio();
        el.preload = 'auto';
        map.set(clip.id, el);
      }
      if (el.dataset.src !== clip.src) {
        el.dataset.src = clip.src;
        el.src = clip.src;
      }
      el.loop = Boolean(clip.loop);
      el.muted = Boolean(clip.muted || trackStates.audioMuted);
      el.playbackRate = Math.max(0.25, Math.min(4, clip.playbackRate ?? 1));
    }
  }, [allAudioClips, project.trackStates]);

  const totalDuration = useMemo(() => getProjectTotalDuration(project), [project]);

  const applyUpdate = useCallback(
    (updater: (prev: ProjectState) => ProjectState, recordHistory = true) => {
      setProject((prev) => {
        const next = updater(prev);
        if (next !== prev && recordHistory) {
          setHistoryPast((h) => [...h.slice(-29), prev]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleToggleTrackState = useCallback(
    (key: keyof TrackStates) => {
      applyUpdate((prev) => {
        const cur = prev.trackStates || DEFAULT_TRACK_STATES;
        return {
          ...prev,
          trackStates: { ...cur, [key]: !cur[key] },
        };
      });
    },
    [applyUpdate]
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((f) => [project, ...f.slice(0, 29)]);
      setProject(previous);
      showToast('Undid last change');
      return past.slice(0, -1);
    });
  }, [project, showToast]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((p) => [...p.slice(-29), project]);
      setProject(next);
      showToast('Redid change');
      return future.slice(1);
    });
  }, [project, showToast]);

  // Synchronize live video audio + video frames + background music with exact volume, mute, speed, and fades
  const syncMediaToTime = useCallback(
    (t: number, playing: boolean) => {
      const trackStates = project.trackStates || DEFAULT_TRACK_STATES;
      const slots = getTimelineOffsets(project.clips);
      const activeSlot = slots.find((s) => t >= s.start && t < s.end);

      const clipIds = new Set(project.clips.map((c) => c.id));
      const pipMap = new Map((project.pips || []).map((p) => [p.id, p]));

      for (const [id, vid] of mediaRef.current.videos.entries()) {
        if (clipIds.has(id)) {
          if (activeSlot && activeSlot.clip.id === id) {
            const clip = activeSlot.clip;
            const speed = Math.max(0.25, Math.min(4, clip.playbackRate || 1));
            const desired = Math.max(0, (clip.trimStart || 0) + (t - activeSlot.start) * speed);
            const seekThreshold = playing ? 0.35 : 0.08;
            if (Math.abs(vid.currentTime - desired) > seekThreshold) {
              if (vid.seeking) {
                vid.dataset.pendingSeek = String(desired);
              } else {
                delete vid.dataset.pendingSeek;
                try {
                  vid.currentTime = desired;
                } catch {
                  // ignore
                }
              }
            }
            vid.playbackRate = speed;
            const clipVol = Math.max(0, Math.min(1, clip.volume ?? 1));
            const isMuted = Boolean(clip.muted || trackStates.videoMuted || trackStates.videoHidden || clipVol === 0);
            vid.muted = isMuted;
            vid.volume = clipVol;

            if (playing && vid.paused) {
              vid.play().catch(() => {
                vid.muted = true;
                vid.play().catch(() => {});
              });
            }
            if (!playing && !vid.paused) vid.pause();
          } else {
            if (!vid.paused) vid.pause();
            vid.muted = true;
          }
        } else if (pipMap.has(id)) {
          const pip = pipMap.get(id)!;
          const visible = !trackStates.pipHidden && t >= pip.startTime && t < pip.endTime;
          if (visible) {
            const desired = Math.max(0, (pip.trimStart || 0) + (t - pip.startTime));
            const seekThreshold = playing ? 0.35 : 0.08;
            if (Math.abs(vid.currentTime - desired) > seekThreshold) {
              if (vid.seeking) {
                vid.dataset.pendingSeek = String(desired);
              } else {
                delete vid.dataset.pendingSeek;
                try {
                  vid.currentTime = desired;
                } catch {
                  // ignore
                }
              }
            }
            const pipVol = Math.max(0, Math.min(1, pip.volume ?? 1));
            const pipMuted = Boolean(pip.muted || trackStates.videoMuted || pipVol === 0);
            vid.muted = pipMuted;
            vid.volume = pipVol;
            if (playing && vid.paused) {
              vid.play().catch(() => {
                vid.muted = true;
                vid.play().catch(() => {});
              });
            }
            if (!playing && !vid.paused) vid.pause();
          } else {
            if (!vid.paused) vid.pause();
            vid.muted = true;
          }
        }
      }

      for (const audio of allAudioClips) {
        const el = audioElsRef.current.get(audio.id);
        if (!el) continue;
        const audioOffset = Math.max(0, audio.startOffset || 0);
        const clipTimelineDur = audio.loop
          ? Math.max(0.1, totalDuration - audioOffset)
          : getAudioClipTimelineDuration(audio);
        const clipEnd = audioOffset + clipTimelineDur;
        const isActive =
          Boolean(audio.src) &&
          !audio.muted &&
          !trackStates.audioMuted &&
          t >= audioOffset &&
          t < clipEnd;

        if (isActive) {
          const localAudioT = t - audioOffset;
          const availDur = Math.max(0.1, clipTimelineDur);
          let vol = Math.max(0, Math.min(1, audio.volume));
          if (audio.fadeIn > 0.05 && localAudioT < audio.fadeIn) {
            vol *= Math.max(0, localAudioT / audio.fadeIn);
          }
          if (audio.fadeOut > 0.05 && availDur - localAudioT < audio.fadeOut) {
            vol *= Math.max(0, (availDur - localAudioT) / audio.fadeOut);
          }
          const aSpeed = Math.max(0.25, Math.min(4, audio.playbackRate ?? 1));
          el.muted = false;
          el.volume = Math.max(0, Math.min(1, vol));
          el.playbackRate = aSpeed;
          if (playing) {
            const scaledT = localAudioT * aSpeed;
            const targetAudioTime = audio.loop && el.duration ? scaledT % el.duration : scaledT;
            if (Math.abs(el.currentTime - targetAudioTime) > 0.4) {
              try {
                el.currentTime = Math.max(0, targetAudioTime);
              } catch {
                // ignore
              }
            }
            if (el.paused) el.play().catch(() => {});
          } else if (!el.paused) {
            el.pause();
          }
        } else if (!el.paused) {
          el.pause();
        }
      }
    },
    [project.clips, project.pips, allAudioClips, project.trackStates, totalDuration]
  );

  const handleBackToHome = useCallback(() => {
    setIsPlaying(false);
    setMobileSheetOpen(false);
    setExportOpen(false);
    syncMediaToTime(currentTimeRef.current, false);
    const updatedList = upsertProjectMeta(project);
    setProjectsList(updatedList);
    setView('home');
  }, [project, syncMediaToTime]);

  const handleOpenProject = useCallback(async (target: ProjectState) => {
    const hydratedTarget = await rehydrateProjectMedia(target);
    setProject(hydratedTarget);
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelectedClipId(hydratedTarget.clips[0]?.id || null);
    setSelectedTextId(null);
    setSelectedStickerId(null);
    setSelectedPipId(null);
    setSelectedAudioId(null);
    setActiveAudioLayer(0);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
    const hasAudio = getAllAudioClips(hydratedTarget).length > 0;
    setActiveTool(
      hydratedTarget.clips.length === 0 ? (hasAudio ? 'audio' : 'media') : 'auto'
    );
    setView('editor');
    window.history.pushState({ view: 'editor' }, '');
  }, []);

  const handleCreateNewProject = useCallback(() => {
    const count = projectsList.length + 1;
    const blank = createEmptyProject(uid('proj'), `Project ${count}`);
    const nextList = upsertProjectMeta(blank);
    setProjectsList(nextList);
    setProject(blank);
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelectedClipId(null);
    setSelectedTextId(null);
    setSelectedStickerId(null);
    setSelectedPipId(null);
    setSelectedAudioId(null);
    setActiveAudioLayer(0);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
    setActiveTool('media');
    setMobileSheetOpen(true);
    setView('editor');
    window.history.pushState({ view: 'editor' }, '');
    showToast('New project created — add photos, videos, or audio');
  }, [projectsList.length, showToast]);

  const handleCreateDemoProject = useCallback(() => {
    const demo = createDemoProject(uid('proj'), `Demo Reel ${projectsList.length + 1}`);
    const nextList = upsertProjectMeta(demo);
    setProjectsList(nextList);
    setProject(demo);
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelectedClipId(demo.clips[0]?.id || null);
    setSelectedTextId(null);
    setSelectedStickerId(null);
    setSelectedPipId(null);
    setSelectedAudioId(null);
    setActiveAudioLayer(0);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
    setActiveTool('auto');
    setView('editor');
    window.history.pushState({ view: 'editor' }, '');
    showToast('Loaded demo slideshow');
  }, [projectsList.length, showToast]);

  const handleRenameProject = useCallback(
    (projectId: string, newName: string) => {
      const next = projectsList.map((p) =>
        p.id === projectId ? { ...p, name: newName, updatedAt: Date.now() } : p
      );
      saveProjectsList(next);
      setProjectsList(next);
      if (project.id === projectId) {
        setProject((prev) => ({ ...prev, name: newName, updatedAt: Date.now() }));
      }
      showToast('Project renamed');
    },
    [projectsList, project.id, showToast]
  );

  const handleCopyProject = useCallback(
    (source: ProjectState) => {
      const copy = cloneProjectAsCopy(source);
      const nextList = upsertProjectMeta(copy);
      setProjectsList(nextList);
      showToast(`Created "${copy.name}"`);
    },
    [showToast]
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const remaining = await deleteProjectById(projectId);
      setProjectsList(remaining);
      if (project.id === projectId) {
        if (remaining.length > 0) {
          const nextActive = await rehydrateProjectMedia(remaining[0]);
          setProject(nextActive);
          setSelectedClipId(nextActive.clips[0]?.id || null);
        } else {
          const blank = createEmptyProject(uid('proj'), 'Project 1');
          const list = upsertProjectMeta(blank);
          setProjectsList(list);
          setProject(blank);
          setSelectedClipId(null);
        }
      }
      showToast('Project deleted');
    },
    [project.id, showToast]
  );

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, time));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      playStartOffsetRef.current = clamped;
      playStartWallRef.current = performance.now();
      syncMediaToTime(clamped, isPlaying);
    },
    [totalDuration, isPlaying, syncMediaToTime]
  );

  const handleTogglePlay = useCallback(() => {
    if (totalDuration <= 0.05) return;
    setIsPlaying((prev) => {
      if (!prev) {
        const startT = currentTimeRef.current >= totalDuration - 0.05 ? 0 : currentTimeRef.current;
        currentTimeRef.current = startT;
        setCurrentTime(startT);
        playStartOffsetRef.current = startT;
        playStartWallRef.current = performance.now();
        syncMediaToTime(startT, true);
        return true;
      }
      syncMediaToTime(currentTimeRef.current, false);
      return false;
    });
  }, [totalDuration, syncMediaToTime]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const step = () => {
      const elapsed = (performance.now() - playStartWallRef.current) / 1000;
      const nextT = playStartOffsetRef.current + elapsed;
      if (nextT >= totalDuration) {
        currentTimeRef.current = totalDuration;
        setCurrentTime(totalDuration);
        setIsPlaying(false);
        syncMediaToTime(totalDuration, false);
        return;
      }
      currentTimeRef.current = nextT;
      setCurrentTime(nextT);
      syncMediaToTime(nextT, true);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, totalDuration, syncMediaToTime]);

  useEffect(() => {
    if (exportOpen && isPlaying) {
      setIsPlaying(false);
      syncMediaToTime(currentTimeRef.current, false);
    }
  }, [exportOpen, isPlaying, syncMediaToTime]);

  const handleApplyAutoDuration = useCallback(
    (seconds: number, mode: DistributionMode) => {
      const clamped = Math.max(3, seconds);
      applyUpdate((prev) => ({
        ...prev,
        autoConfig: { ...prev.autoConfig, targetDuration: clamped, distribution: mode },
        clips: distributeDuration(prev.clips, clamped, mode),
      }));
      if (currentTimeRef.current > clamped) {
        currentTimeRef.current = 0;
        setCurrentTime(0);
      }
    },
    [applyUpdate]
  );

  const handleRandomizeAllMotion = useCallback(() => {
    applyUpdate((prev) => ({
      ...prev,
      clips: randomizeClipsMotion(prev.clips),
    }));
    showToast('Shuffled Pan & Zoom styles across all slides');
  }, [applyUpdate, showToast]);

  const handleUploadMedia = useCallback(
    async (files: FileList | File[], insertAtIndex?: number | null) => {
      const list = Array.from(files);
      const newClips: MediaClip[] = [];

      let lastMotion = project.clips[project.clips.length - 1]?.motion;

      for (const file of list) {
        const isVideo = isVideoFile(file);
        const isImage = isImageFile(file);
        if (!isVideo && !isImage) continue;

        const key = uid('media');
        await saveMediaBlob(key, file);
        const url = URL.createObjectURL(file);

        let dur = 5;
        let sourceDuration: number | undefined;
        if (isVideo) {
          sourceDuration = await new Promise<number>((resolve) => {
            const tmp = document.createElement('video');
            tmp.preload = 'metadata';
            tmp.onloadedmetadata = () => resolve(Number.isFinite(tmp.duration) ? tmp.duration : 5);
            tmp.onerror = () => resolve(5);
            tmp.src = url;
          });
          dur = Math.max(1, Number(sourceDuration.toFixed(2)));
        }

        // Do NOT apply Pan & Zoom automatically to video clips unless user picks one
        const motion = isVideo
          ? 'none'
          : project.autoConfig.autoRandomizeOnAdd
            ? pickRandomMotion(lastMotion)
            : 'zoom-in';
        if (!isVideo) lastMotion = motion;

        newClips.push({
          id: uid('clip'),
          name: file.name.replace(/\.[^/.]+$/, ''),
          kind: isVideo ? 'video' : 'image',
          src: url,
          mediaKey: key,
          duration: dur,
          sourceDuration,
          trimStart: 0,
          motion,
          motionIntensity: project.autoConfig.defaultIntensity,
          transitionOut: 'crossfade',
          transitionDuration: 0.7,
          fitMode: 'cover',
          flipX: false,
          rotation: 0,
          playbackRate: 1,
          volume: 1,
          muted: false,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
        });
      }

      if (newClips.length === 0) return;

      applyUpdate((prev) => {
        let merged: MediaClip[];
        if (typeof insertAtIndex === 'number' && insertAtIndex >= 0 && insertAtIndex <= prev.clips.length) {
          merged = [...prev.clips];
          merged.splice(insertAtIndex, 0, ...newClips);
        } else {
          merged = [...prev.clips, ...newClips];
        }
        const fitted =
          merged.some((c) => c.kind === 'video') || typeof insertAtIndex === 'number'
            ? merged
            : distributeDuration(
                merged,
                prev.autoConfig.targetDuration,
                prev.autoConfig.distribution
              );
        return {
          ...prev,
          clips: fitted,
          autoConfig: {
            ...prev.autoConfig,
            targetDuration: Math.max(3, getTotalDuration(fitted)),
          },
        };
      });

      setSelectedClipId(newClips[0].id);
      showToast(
        typeof insertAtIndex === 'number'
          ? `Inserted ${newClips.length} ${newClips.length === 1 ? 'clip' : 'clips'} between`
          : `Added ${newClips.length} ${newClips.length === 1 ? 'file' : 'files'}`
      );
    },
    [project.clips, project.autoConfig, applyUpdate, showToast]
  );

  const handleInsertMediaAt = useCallback((insertIndex: number) => {
    insertAtIndexRef.current = insertIndex;
    insertFileInputRef.current?.click();
  }, []);

  const handleUploadPip = useCallback(
    async (file: File) => {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isVideo && !isImage) return;

      const key = uid('pipm');
      await saveMediaBlob(key, file);
      const url = URL.createObjectURL(file);

      let dur = 5;
      if (isVideo) {
        dur = await new Promise<number>((resolve) => {
          const tmp = document.createElement('video');
          tmp.preload = 'metadata';
          tmp.onloadedmetadata = () => resolve(Number.isFinite(tmp.duration) ? tmp.duration : 5);
          tmp.onerror = () => resolve(5);
          tmp.src = url;
        });
      }

      const start = Number(Math.max(0, Math.min(totalDuration - 0.5, currentTimeRef.current)).toFixed(1));
      const end = Number(Math.min(totalDuration, start + Math.max(1, Math.min(dur, 10))).toFixed(1));

      const item: PipOverlay = {
        id: uid('pip'),
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'image',
        src: url,
        mediaKey: key,
        startTime: start,
        endTime: Math.max(start + 0.5, end),
        trimStart: 0,
        x: 50,
        y: 32,
        size: 38,
        opacity: 1,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: '#FFFFFF',
        rotation: 0,
        flipX: false,
        muted: false,
        volume: 1,
      };

      applyUpdate((prev) => ({
        ...prev,
        pips: [...(prev.pips || []), item],
      }));
      setSelectedPipId(item.id);
      setSelectedClipId(null);
      setSelectedTextId(null);
      setSelectedStickerId(null);
      setActiveTool('pip');
      showToast(`Added PiP "${item.name}"`);
    },
    [totalDuration, applyUpdate, showToast]
  );

  const handleTrimClipLeft = useCallback((clipId: string, newTrimStart: number, newDuration: number) => {
    setProject((prev) => {
      const clips = prev.clips.map((c) => {
        if (c.id !== clipId) return c;
        if (c.kind !== 'video') {
          return { ...c, trimStart: 0, duration: Math.max(0.4, newDuration) };
        }
        const speed = Math.max(0.25, Math.min(4, c.playbackRate || 1));
        const safeTrim = Math.max(0, newTrimStart);
        if (c.sourceDuration && Number.isFinite(c.sourceDuration) && c.sourceDuration > 0) {
          const maxTrim = Math.max(0, c.sourceDuration - 0.4 * speed);
          const clampedTrim = Math.min(maxTrim, safeTrim);
          const maxDur = Math.max(0.4, (c.sourceDuration - clampedTrim) / speed);
          return {
            ...c,
            trimStart: Number(clampedTrim.toFixed(2)),
            duration: Number(Math.max(0.4, Math.min(maxDur, newDuration)).toFixed(2)),
          };
        }
        return { ...c, trimStart: Number(safeTrim.toFixed(2)), duration: Math.max(0.4, newDuration) };
      });
      return {
        ...prev,
        clips,
        autoConfig: { ...prev.autoConfig, targetDuration: Math.max(3, getTotalDuration(clips)) },
      };
    });
  }, []);

  const handleUploadAudioFiles = useCallback(
    async (files: FileList | File[], targetLayer?: number) => {
      const audioFiles = Array.from(files).filter((f) => isAudioFile(f));
      if (audioFiles.length === 0) return;

      const safeLayer = Math.max(0, targetLayer ?? activeAudioLayer);
      const decodedTracks: Omit<AudioTrack, 'startOffset' | 'trackIndex'>[] = [];

      for (const file of audioFiles) {
        try {
          const key = uid('audio');
          await saveMediaBlob(key, file);
          const url = URL.createObjectURL(file);
          const { peaks, duration } = await extractAudioPeaks(file, 96);
          decodedTracks.push({
            id: uid('trk'),
            name: file.name.replace(/\.[^/.]+$/, ''),
            src: url,
            mediaKey: key,
            duration: Math.max(0.5, Number.isFinite(duration) ? duration : 60),
            volume: 0.9,
            playbackRate: 1,
            fadeIn: 0.25,
            fadeOut: 0.4,
            loop: false,
            muted: false,
            peaks,
          });
        } catch {
          showToast(`Could not load "${file.name}"`);
        }
      }

      if (decodedTracks.length === 0) return;

      let lastAddedId = decodedTracks[decodedTracks.length - 1].id;
      applyUpdate((prev) => {
        const existing = getAllAudioClips(prev);
        const working = [...existing];
        for (const item of decodedTracks) {
          const nextStart = getNextStartOffsetOnLayer(working, safeLayer);
          working.push({
            ...item,
            trackIndex: safeLayer,
            startOffset: nextStart,
          });
          lastAddedId = item.id;
        }
        return setProjectAudioClips(prev, working, safeLayer + 1);
      });

      setSelectedAudioId(lastAddedId);
      setSelectedClipId(null);
      setSelectedTextId(null);
      setSelectedStickerId(null);
      setSelectedPipId(null);
      setActiveAudioLayer(safeLayer);
      showToast(
        decodedTracks.length === 1
          ? `Added audio to Layer A${safeLayer + 1}`
          : `Added ${decodedTracks.length} audio files side-by-side on Layer A${safeLayer + 1}`
      );
    },
    [activeAudioLayer, applyUpdate, showToast]
  );

  const handleAddAudioLayer = useCallback(() => {
    const currentCount = getAudioLayerCount(project);
    const newLayerIdx = currentCount;
    applyUpdate((prev) => setProjectAudioClips(prev, getAllAudioClips(prev), currentCount + 1));
    setActiveAudioLayer(newLayerIdx);
    setActiveTool('audio');
    setMobileSheetOpen(true);
    showToast(`Created Audio Layer A${newLayerIdx + 1}`);
  }, [project, applyUpdate, showToast]);

  const handleDroppedFiles = useCallback(
    async (files: FileList | File[]) => {
      dragDepthRef.current = 0;
      setIsDraggingFiles(false);
      const list = Array.from(files);
      const mediaFiles = list.filter((f) => isImageFile(f) || isVideoFile(f));
      const audioFiles = list.filter((f) => isAudioFile(f));

      if (mediaFiles.length === 0 && audioFiles.length === 0) {
        showToast('Drop photo, video, or audio files');
        return;
      }

      if (mediaFiles.length > 0) {
        await handleUploadMedia(mediaFiles);
      }
      if (audioFiles.length > 0) {
        await handleUploadAudioFiles(audioFiles, activeAudioLayer);
      }
    },
    [handleUploadMedia, handleUploadAudioFiles, activeAudioLayer, showToast]
  );

  const handleExtractAudio = useCallback(
    async (clip: MediaClip) => {
      if (clip.kind !== 'video') return;
      setExtractingAudio(true);
      try {
        const { blob, duration, peaks } = await extractAudioFromVideoClip(clip);
        const key = uid('audio');
        await saveMediaBlob(key, blob);
        const url = URL.createObjectURL(blob);
        const newId = uid('trk');
        const targetLayer = activeAudioLayer;

        applyUpdate((prev) => {
          const existing = getAllAudioClips(prev);
          const startOffset = getNextStartOffsetOnLayer(existing, targetLayer);
          const newTrack: AudioTrack = {
            id: newId,
            name: `${clip.name} Audio`,
            src: url,
            mediaKey: key,
            duration,
            volume: clip.volume ?? 1,
            playbackRate: clip.playbackRate || 1,
            startOffset,
            trackIndex: targetLayer,
            fadeIn: 0,
            fadeOut: 0,
            loop: false,
            muted: false,
            peaks,
          };
          return {
            ...setProjectAudioClips(prev, [...existing, newTrack], targetLayer + 1),
            clips: prev.clips.map((c) => (c.id === clip.id ? { ...c, muted: true } : c)),
          };
        });
        setSelectedAudioId(newId);
        setSelectedClipId(null);
        setSelectedTextId(null);
        setSelectedStickerId(null);
        setSelectedPipId(null);
        setActiveTool('audio');
        showToast(`Audio extracted to Layer A${targetLayer + 1} (video muted)`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not extract audio');
      } finally {
        setExtractingAudio(false);
      }
    },
    [activeAudioLayer, applyUpdate, showToast]
  );

  const handleExtractAudioFromPip = useCallback(
    async (pip: PipOverlay) => {
      if (pip.kind !== 'video') return;
      setExtractingAudio(true);
      try {
        const { blob, duration, peaks } = await extractAudioFromPipVideo(pip);
        const key = uid('audio');
        await saveMediaBlob(key, blob);
        const url = URL.createObjectURL(blob);
        const newId = uid('trk');
        const targetLayer = activeAudioLayer;

        applyUpdate((prev) => {
          const existing = getAllAudioClips(prev);
          const newTrack: AudioTrack = {
            id: newId,
            name: `${pip.name} Audio`,
            src: url,
            mediaKey: key,
            duration,
            volume: pip.volume ?? 1,
            playbackRate: 1,
            startOffset: Math.max(0, pip.startTime || 0),
            trackIndex: targetLayer,
            fadeIn: 0,
            fadeOut: 0,
            loop: false,
            muted: false,
            peaks,
          };
          return {
            ...setProjectAudioClips(prev, [...existing, newTrack], targetLayer + 1),
            pips: (prev.pips || []).map((p) => (p.id === pip.id ? { ...p, muted: true } : p)),
          };
        });
        setSelectedAudioId(newId);
        setSelectedClipId(null);
        setSelectedTextId(null);
        setSelectedStickerId(null);
        setSelectedPipId(null);
        setActiveTool('audio');
        showToast(`PiP audio extracted to Layer A${targetLayer + 1} (PiP muted)`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not extract PiP audio');
      } finally {
        setExtractingAudio(false);
      }
    },
    [activeAudioLayer, applyUpdate, showToast]
  );

  const handleApplyVoiceEffect = useCallback(
    async (effect: VoiceEffectId, intensity = 80, customPitch?: number) => {
      const currentAudio =
        allAudioClips.find((c) => c.id === selectedAudioId) || allAudioClips[0] || null;
      if (!currentAudio) return;
      setProcessingVoice(true);
      try {
        // Always read from untouched original backup so switching presets stays crisp
        const sourceKey = currentAudio.originalMediaKey || currentAudio.mediaKey;
        const sourceSrc = currentAudio.originalSrc || currentAudio.src;
        let arr: ArrayBuffer | null = null;
        if (sourceKey) {
          const origBlob = await getMediaBlob(sourceKey);
          if (origBlob) arr = await origBlob.arrayBuffer();
        }
        if (!arr && sourceSrc) {
          const resp = await fetch(sourceSrc);
          if (resp.ok) arr = await resp.arrayBuffer();
        }
        if (!arr) {
          throw new Error('Could not read audio source data.');
        }

        const isCleanReset =
          effect === 'none' && (customPitch === undefined || Math.abs(customPitch) < 0.05);

        if (isCleanReset) {
          const origKey = currentAudio.originalMediaKey || currentAudio.mediaKey;
          const origUrl = currentAudio.originalSrc || currentAudio.src;
          const restored = await applyVoiceEffectToArrayBuffer(arr, 'none', 0, 0);
          applyUpdate((prev) => {
            const next = getAllAudioClips(prev).map((c) =>
              c.id === currentAudio.id
                ? {
                    ...c,
                    src: origUrl,
                    mediaKey: origKey,
                    originalMediaKey: undefined,
                    originalSrc: undefined,
                    voiceEffect: 'none' as VoiceEffectId,
                    voiceIntensity: 80,
                    voicePitch: 0,
                    duration: restored.duration,
                    peaks: restored.peaks,
                  }
                : c
            );
            return setProjectAudioClips(prev, next);
          });
          showToast('Voice reset to Original');
          return;
        }

        const { blob, duration, peaks } = await applyVoiceEffectToArrayBuffer(
          arr,
          effect,
          intensity,
          customPitch
        );
        const newKey = uid('audio_fx');
        await saveMediaBlob(newKey, blob);
        const newUrl = URL.createObjectURL(blob);

        applyUpdate((prev) => {
          const next = getAllAudioClips(prev).map((c) =>
            c.id === currentAudio.id
              ? {
                  ...c,
                  originalMediaKey: c.originalMediaKey || c.mediaKey,
                  originalSrc: c.originalSrc || c.src,
                  mediaKey: newKey,
                  src: newUrl,
                  duration,
                  peaks,
                  voiceEffect: effect,
                  voiceIntensity: intensity,
                  voicePitch: customPitch,
                }
              : c
          );
          return setProjectAudioClips(prev, next);
        });
        showToast(`Voice effect "${effect}" applied`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not apply voice effect');
      } finally {
        setProcessingVoice(false);
      }
    },
    [allAudioClips, selectedAudioId, applyUpdate, showToast]
  );

  const handleApplyCrop = useCallback(
    (crop: CropRect) => {
      if (!cropClip) return;
      applyUpdate((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === cropClip.id ? { ...c, crop } : c)),
      }));
      showToast('Crop applied');
    },
    [cropClip, applyUpdate, showToast]
  );

  const handleResizeClip = useCallback((clipId: string, newDuration: number) => {
    setProject((prev) => {
      const clips = prev.clips.map((c) => {
        if (c.id !== clipId) return c;
        const maxDur = getMaxClipDuration(c);
        const clamped =
          maxDur !== null
            ? Math.max(0.4, Math.min(maxDur, newDuration))
            : Math.max(0.4, newDuration);
        return { ...c, duration: Number(clamped.toFixed(2)) };
      });
      const newTotal = getTotalDuration(clips);
      return {
        ...prev,
        clips,
        autoConfig: { ...prev.autoConfig, targetDuration: Math.max(3, newTotal) },
      };
    });
  }, []);

  const handleMoveClip = useCallback(
    (index: number, direction: -1 | 1) => {
      const target = index + direction;
      applyUpdate((prev) => {
        if (target < 0 || target >= prev.clips.length) return prev;
        const copy = [...prev.clips];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...prev, clips: copy };
      });
    },
    [applyUpdate]
  );

  const handleReorderClip = useCallback(
    (fromIndex: number, toIndex: number) => {
      applyUpdate((prev) => {
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.clips.length || toIndex >= prev.clips.length) {
          return prev;
        }
        const copy = [...prev.clips];
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(toIndex, 0, moved);
        return { ...prev, clips: copy };
      });
    },
    [applyUpdate]
  );

  const handleUpdateTextTime = useCallback((id: string, startTime: number, endTime: number) => {
    setProject((prev) => ({
      ...prev,
      texts: prev.texts.map((t) => (t.id === id ? { ...t, startTime, endTime } : t)),
    }));
  }, []);

  const handleUpdateStickerTime = useCallback((id: string, startTime: number, endTime: number) => {
    setProject((prev) => ({
      ...prev,
      stickers: (prev.stickers || []).map((s) => (s.id === id ? { ...s, startTime, endTime } : s)),
    }));
  }, []);

  const handleUpdatePipTime = useCallback((id: string, startTime: number, endTime: number) => {
    setProject((prev) => ({
      ...prev,
      pips: (prev.pips || []).map((p) => (p.id === id ? { ...p, startTime, endTime } : p)),
    }));
  }, []);

  const handleUpdateAudioPosition = useCallback(
    (audioId: string, startOffset: number, trackIndex?: number) => {
      setProject((prev) => {
        const nextLayer = trackIndex !== undefined ? Math.max(0, trackIndex) : undefined;
        const next = getAllAudioClips(prev).map((c) => {
          if (c.id !== audioId) return c;
          return {
            ...c,
            startOffset: Math.max(0, startOffset),
            trackIndex: nextLayer !== undefined ? nextLayer : c.trackIndex,
          };
        });
        return setProjectAudioClips(prev, next, nextLayer !== undefined ? nextLayer + 1 : undefined);
      });
      if (trackIndex !== undefined) {
        setActiveAudioLayer(Math.max(0, trackIndex));
      }
    },
    []
  );

  const handleMoveClipToPip = useCallback(
    (clipId: string, startTime: number) => {
      const clip = project.clips.find((c) => c.id === clipId);
      if (!clip) return;
      const safeStart = Number(Math.max(0, startTime).toFixed(2));
      const newPip: PipOverlay = {
        id: uid('pip'),
        name: clip.name,
        kind: clip.kind,
        src: clip.src,
        mediaKey: clip.mediaKey,
        originalMediaKey: clip.originalMediaKey,
        originalSrc: clip.originalSrc,
        startTime: safeStart,
        endTime: Number((safeStart + Math.max(0.5, clip.duration)).toFixed(2)),
        trimStart: clip.trimStart || 0,
        x: 50,
        y: 50,
        size: 46,
        opacity: 1,
        borderRadius: 4,
        borderWidth: 0,
        borderColor: '#FFFFFF',
        rotation: clip.rotation || 0,
        flipX: Boolean(clip.flipX),
        muted: Boolean(clip.muted),
        volume: Math.max(0, Math.min(1, clip.volume ?? 1)),
        chromaKey: clip.chromaKey,
        aiBgRemove: clip.aiBgRemove,
      };
      applyUpdate((prev) => ({
        ...prev,
        clips: prev.clips.filter((c) => c.id !== clipId),
        pips: [...(prev.pips || []), newPip],
      }));
      setSelectedClipId(null);
      setSelectedTextId(null);
      setSelectedStickerId(null);
      setSelectedAudioId(null);
      setSelectedPipId(newPip.id);
      setActiveTool('pip');
      showToast(`Moved "${clip.name}" to PiP layer`);
    },
    [project.clips, applyUpdate, showToast]
  );

  const handleMoveClipTransform = useCallback((id: string, offsetX: number, offsetY: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === id ? { ...c, offsetX, offsetY } : c)),
    }));
  }, []);

  const handleResizeClipScale = useCallback((id: string, scale: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === id ? { ...c, scale } : c)),
    }));
  }, []);

  const handleResetClipTransform = useCallback(
    (id: string) => {
      applyUpdate((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === id ? { ...c, offsetX: 0, offsetY: 0, scale: 1 } : c)),
      }));
      showToast('Clip centered');
    },
    [applyUpdate, showToast]
  );

  const handleRunAiBgRemove = useCallback(
    async (target: { type: 'clip' | 'pip'; id: string }, settings: AiBgSettings) => {
      const item =
        target.type === 'pip'
          ? (project.pips || []).find((p) => p.id === target.id)
          : project.clips.find((c) => c.id === target.id);
      if (!item || item.kind !== 'image') return;

      const sourceUrl = item.originalSrc || item.src;
      if (!sourceUrl) return;

      setAiBgStatus('Starting AI...');
      try {
        const { blob, usedFallback } = await removePhotoBackgroundAI(
          sourceUrl,
          settings,
          (msg) => setAiBgStatus(msg)
        );
        const cutoutKey = uid('cutout');
        await saveMediaBlob(cutoutKey, blob);
        const cutoutUrl = URL.createObjectURL(blob);

        applyUpdate((prev) => {
          const patch = {
            src: cutoutUrl,
            mediaKey: cutoutKey,
            originalMediaKey: item.originalMediaKey || item.mediaKey,
            originalSrc: item.originalSrc || item.src,
            aiBgRemove: { ...settings, enabled: true, appliedToStill: true },
          };
          if (target.type === 'pip') {
            return {
              ...prev,
              pips: (prev.pips || []).map((p) => (p.id === target.id ? { ...p, ...patch } : p)),
            };
          }
          return {
            ...prev,
            clips: prev.clips.map((c) => (c.id === target.id ? { ...c, ...patch } : c)),
          };
        });
        showToast(
          usedFallback
            ? 'Background removed (offline edge mode)'
            : 'Background removed with AI'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Background removal failed');
      } finally {
        setAiBgStatus(null);
      }
    },
    [project.clips, project.pips, applyUpdate, showToast]
  );

  const handleRestoreOriginalBg = useCallback(
    (target: { type: 'clip' | 'pip'; id: string }) => {
      applyUpdate((prev) => {
        if (target.type === 'pip') {
          return {
            ...prev,
            pips: (prev.pips || []).map((p) => {
              if (p.id !== target.id || !p.originalSrc) return p;
              return {
                ...p,
                src: p.originalSrc,
                mediaKey: p.originalMediaKey,
                originalMediaKey: undefined,
                originalSrc: undefined,
                aiBgRemove: p.aiBgRemove
                  ? { ...p.aiBgRemove, enabled: false, appliedToStill: false }
                  : undefined,
              };
            }),
          };
        }
        return {
          ...prev,
          clips: prev.clips.map((c) => {
            if (c.id !== target.id || !c.originalSrc) return c;
            return {
              ...c,
              src: c.originalSrc,
              mediaKey: c.originalMediaKey,
              originalMediaKey: undefined,
              originalSrc: undefined,
              aiBgRemove: c.aiBgRemove
                ? { ...c.aiBgRemove, enabled: false, appliedToStill: false }
                : undefined,
            };
          }),
        };
      });
      showToast('Original photo restored');
    },
    [applyUpdate, showToast]
  );

  const handleSplitAtPlayhead = useCallback(() => {
    const t = currentTimeRef.current;
    const slots = getTimelineOffsets(project.clips);
    const active = slots.find((s) => t > s.start + 0.25 && t < s.end - 0.25);
    if (!active) {
      showToast('Move yellow seek bar inside a clip to split');
      return;
    }
    const leftDur = Number((t - active.start).toFixed(2));
    const rightDur = Number((active.end - t).toFixed(2));
    const leftClip: MediaClip = { ...active.clip, duration: leftDur };
    const speed = active.clip.kind === 'video' ? Math.max(0.25, Math.min(4, active.clip.playbackRate || 1)) : 1;
    const rightClip: MediaClip = {
      ...active.clip,
      id: uid('clip'),
      trimStart: active.clip.kind === 'video' ? Number(((active.clip.trimStart || 0) + leftDur * speed).toFixed(2)) : 0,
      duration: rightDur,
      motion: active.clip.kind === 'video' ? active.clip.motion : pickRandomMotion(active.clip.motion),
    };
    applyUpdate((prev) => {
      const copy = [...prev.clips];
      copy.splice(active.index, 1, leftClip, rightClip);
      return { ...prev, clips: copy };
    });
    setSelectedClipId(rightClip.id);
    showToast('Split clip at playhead');
  }, [project.clips, applyUpdate, showToast]);

  const handleDuplicateClip = useCallback(() => {
    if (!selectedClipId) return;
    const idx = project.clips.findIndex((c) => c.id === selectedClipId);
    if (idx < 0) return;
    const orig = project.clips[idx];
    const dup: MediaClip = {
      ...orig,
      id: uid('clip'),
      motion: orig.kind === 'video' ? orig.motion : pickRandomMotion(orig.motion),
    };
    applyUpdate((prev) => {
      const copy = [...prev.clips];
      copy.splice(idx + 1, 0, dup);
      return { ...prev, clips: copy };
    });
    setSelectedClipId(dup.id);
    showToast('Duplicated clip');
  }, [selectedClipId, project.clips, applyUpdate, showToast]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedAudioId) {
      applyUpdate((prev) => {
        const next = getAllAudioClips(prev).filter((c) => c.id !== selectedAudioId);
        return setProjectAudioClips(prev, next);
      });
      setSelectedAudioId(null);
      return;
    }
    if (selectedPipId) {
      applyUpdate((prev) => ({
        ...prev,
        pips: (prev.pips || []).filter((p) => p.id !== selectedPipId),
      }));
      setSelectedPipId(null);
      return;
    }
    if (selectedStickerId) {
      applyUpdate((prev) => ({
        ...prev,
        stickers: (prev.stickers || []).filter((s) => s.id !== selectedStickerId),
      }));
      setSelectedStickerId(null);
      return;
    }
    if (selectedTextId) {
      applyUpdate((prev) => ({
        ...prev,
        texts: prev.texts.filter((t) => t.id !== selectedTextId),
      }));
      setSelectedTextId(null);
      return;
    }
    if (selectedClipId) {
      applyUpdate((prev) => ({
        ...prev,
        clips: prev.clips.filter((c) => c.id !== selectedClipId),
      }));
      setSelectedClipId(null);
    }
  }, [selectedAudioId, selectedClipId, selectedTextId, selectedStickerId, selectedPipId, applyUpdate]);

  const handleAddText = useCallback(() => {
    const start = Number(Math.max(0, Math.min(totalDuration - 1, currentTimeRef.current)).toFixed(1));
    const end = Number(Math.min(totalDuration, start + Math.min(4, totalDuration)).toFixed(1));
    const item: TextOverlay = {
      id: uid('txt'),
      text: 'NEW TITLE',
      startTime: start,
      endTime: Math.max(start + 1, end),
      x: 50,
      y: 78,
      fontSize: 56,
      color: '#FFFFFF',
      bgColor: '#000000',
      bgOpacity: 0.45,
      fontWeight: 700,
      align: 'center',
      animation: 'slide-up',
      shadow: true,
    };
    applyUpdate((prev) => ({ ...prev, texts: [...prev.texts, item] }));
    setSelectedTextId(item.id);
    setSelectedClipId(null);
    setSelectedStickerId(null);
    setSelectedPipId(null);
    setActiveTool('text');
  }, [totalDuration, applyUpdate]);

  const handleAddSticker = useCallback(
    (preset: StickerPreset) => {
      const start = Number(Math.max(0, Math.min(totalDuration - 0.5, currentTimeRef.current)).toFixed(1));
      const end = Number(Math.min(totalDuration, start + Math.min(4, totalDuration)).toFixed(1));
      const item: StickerOverlay = {
        id: uid('stk'),
        presetId: preset.id,
        label: preset.label,
        kind: preset.kind,
        content: preset.content,
        bgColor: preset.bgColor,
        textColor: preset.textColor,
        startTime: start,
        endTime: Math.max(start + 0.8, end),
        x: 50,
        y: 42,
        size: preset.kind === 'badge' ? 18 : 20,
        rotation: 0,
        opacity: 1,
        animation: 'pop',
      };
      applyUpdate((prev) => ({
        ...prev,
        stickers: [...(prev.stickers || []), item],
      }));
      setSelectedStickerId(item.id);
      setSelectedClipId(null);
      setSelectedTextId(null);
      setSelectedPipId(null);
      setActiveTool('stickers');
      showToast(`Added sticker "${preset.label}"`);
    },
    [totalDuration, applyUpdate, showToast]
  );

  const handleSelectLayer = useCallback(
    (layer: { type: 'clip' | 'text' | 'sticker' | 'pip'; id: string }) => {
      if (layer.type === 'text') {
        setSelectedTextId(layer.id);
        setSelectedClipId(null);
        setSelectedStickerId(null);
        setSelectedPipId(null);
        setActiveTool('text');
      } else if (layer.type === 'sticker') {
        setSelectedStickerId(layer.id);
        setSelectedClipId(null);
        setSelectedTextId(null);
        setSelectedPipId(null);
        setActiveTool('stickers');
      } else if (layer.type === 'pip') {
        setSelectedPipId(layer.id);
        setSelectedClipId(null);
        setSelectedTextId(null);
        setSelectedStickerId(null);
        setActiveTool('pip');
      } else {
        setSelectedClipId(layer.id);
        setSelectedTextId(null);
        setSelectedStickerId(null);
        setSelectedPipId(null);
      }
    },
    []
  );

  const handleMoveText = useCallback((id: string, x: number, y: number) => {
    setProject((prev) => ({
      ...prev,
      texts: prev.texts.map((t) => (t.id === id ? { ...t, x, y } : t)),
    }));
  }, []);

  const handleResizeText = useCallback((id: string, fontSize: number) => {
    setProject((prev) => ({
      ...prev,
      texts: prev.texts.map((t) => (t.id === id ? { ...t, fontSize } : t)),
    }));
  }, []);

  const handleMoveSticker = useCallback((id: string, x: number, y: number) => {
    setProject((prev) => ({
      ...prev,
      stickers: (prev.stickers || []).map((s) => (s.id === id ? { ...s, x, y } : s)),
    }));
  }, []);

  const handleResizeSticker = useCallback((id: string, size: number) => {
    setProject((prev) => ({
      ...prev,
      stickers: (prev.stickers || []).map((s) => (s.id === id ? { ...s, size } : s)),
    }));
  }, []);

  const handleMovePip = useCallback((id: string, x: number, y: number) => {
    setProject((prev) => ({
      ...prev,
      pips: (prev.pips || []).map((p) => (p.id === id ? { ...p, x, y } : p)),
    }));
  }, []);

  const handleResizePip = useCallback((id: string, size: number) => {
    setProject((prev) => ({
      ...prev,
      pips: (prev.pips || []).map((p) => (p.id === id ? { ...p, size } : p)),
    }));
  }, []);

  const handleOpenCropActive = useCallback(() => {
    const slots = getTimelineOffsets(project.clips);
    const active =
      slots.find((s) => currentTimeRef.current >= s.start && currentTimeRef.current < s.end)?.clip ||
      project.clips.find((c) => c.id === selectedClipId) ||
      project.clips[0];
    if (active) setCropClip(active);
  }, [project.clips, selectedClipId]);

  const handleResetDemo = useCallback(() => {
    const demo = createDemoProject(project.id, project.name || 'R.H.N Reels Pro');
    applyUpdate(() => demo);
    setSelectedClipId(demo.clips[0]?.id || null);
    setSelectedTextId(null);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
    showToast('Loaded demo photos');
  }, [project.id, project.name, applyUpdate, showToast]);

  useEffect(() => {
    if (view !== 'editor') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTimeRef.current - 0.5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTimeRef.current + 0.5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, handleTogglePlay, handleUndo, handleRedo, handleSplitAtPlayhead, handleSeek]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  const selectedText = useMemo(
    () => project.texts.find((t) => t.id === selectedTextId) || null,
    [project.texts, selectedTextId]
  );

  const selectedSticker = useMemo(
    () => (project.stickers || []).find((s) => s.id === selectedStickerId) || null,
    [project.stickers, selectedStickerId]
  );

  const selectedPip = useMemo(
    () => (project.pips || []).find((p) => p.id === selectedPipId) || null,
    [project.pips, selectedPipId]
  );

  const openTool = (tool: EditorTool) => {
    setActiveTool(tool);
    setMobileSheetOpen(true);
  };

  if (view === 'home') {
    return (
      <>
        <ProjectsHome
          projects={projectsList}
          exports={exportsList}
          activeProjectId={project.id}
          onOpenProject={(p) => void handleOpenProject(p)}
          onCreateProject={handleCreateNewProject}
          onCreateDemoProject={handleCreateDemoProject}
          onRenameProject={handleRenameProject}
          onCopyProject={handleCopyProject}
          onDeleteProject={(id) => void handleDeleteProject(id)}
          onDeleteExport={(id) => {
            void deleteExportedFileById(id).then((remaining) => {
              setExportsList(remaining);
              showToast('Removed exported file');
            });
          }}
        />
        {toast && (
          <div className="pointer-events-none fixed top-[74px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#191C24] border border-white/14 shadow-xl text-xs font-medium text-white whitespace-nowrap">
            {toast}
          </div>
        )}
        <OfflineIndicator />
      </>
    );
  }

  const handleRootDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleRootDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleRootDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDraggingFiles(false);
  };

  const handleRootDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void handleDroppedFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      className="relative h-dvh w-full flex flex-col bg-[#090A0D] text-[#F4F5F7] overflow-hidden"
      onDragEnter={handleRootDragEnter}
      onDragOver={handleRootDragOver}
      onDragLeave={handleRootDragLeave}
      onDrop={handleRootDrop}
    >
      {isDraggingFiles && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-6">
          <div className="max-w-sm w-full rounded-2xl border-2 border-dashed border-amber-400 bg-[#12141A]/95 px-6 py-8 text-center shadow-2xl">
            <div className="text-base font-bold text-white">Drop files to add</div>
            <p className="text-xs text-white/65 mt-1.5">
              Photos, videos, or multiple audio files (audio goes to Layer A{activeAudioLayer + 1})
            </p>
          </div>
        </div>
      )}
      {/* Safe, Thumb-Friendly Studio Top Bar */}
      <header className="relative z-30 shrink-0 header-safe pb-2 lg:h-14 lg:pb-0 border-b border-white/8 bg-[#0E1016] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={handleBackToHome}
            aria-label="Back to Projects"
            title="Projects Menu"
            className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center text-white/90 hover:text-white hover:bg-white/10 active:bg-white/15 shrink-0 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={handleBackToHome}
            className="min-w-0 text-left pr-2 py-2 cursor-pointer"
          >
            <span className="block text-sm sm:text-base font-bold tracking-tight text-white truncate max-w-[155px] sm:max-w-[240px] leading-tight">
              {project.name || 'R.H.N Reels Pro 11'}
            </span>
            <span className="block text-[9px] sm:text-[10px] text-amber-400/85 font-medium truncate max-w-[165px] sm:max-w-[260px] leading-tight">
              R.H.N Reels Pro 11 by rohaanrhn@gmail.com
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10 active:bg-white/15 disabled:opacity-30 transition-colors cursor-pointer shrink-0"
          >
            <Undo2 className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10 active:bg-white/15 disabled:opacity-30 transition-colors cursor-pointer shrink-0"
          >
            <Redo2 className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#191C24] border border-white/8 ml-1">
            {(['9:16', '16:9'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => applyUpdate((prev) => ({ ...prev, aspectRatio: ratio }))}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  project.aspectRatio === ratio
                    ? 'bg-white/15 text-white'
                    : 'text-white/50 hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <div className="hidden sm:block">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-[#090A0D] text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm cursor-pointer ml-0.5"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Export</span>
            <span className="hidden sm:inline">4K</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <aside className="hidden lg:flex w-[68px] shrink-0 bg-[#0D0F14] border-r border-white/8 flex-col items-center py-2.5 gap-1 overflow-y-auto studio-scroll">
          {TOOL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTool === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTool(item.id)}
                className={`w-14 py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'text-white/55 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </aside>

        <aside className="hidden lg:block w-[310px] shrink-0 bg-[#12141A] border-r border-white/8 p-4 overflow-y-auto studio-scroll">
          <ToolPanel
            activeTool={activeTool}
            project={project}
            selectedClip={selectedClip}
            selectedText={selectedText}
            selectedSticker={selectedSticker}
            selectedPip={selectedPip}
            selectedAudioId={selectedAudioId}
            activeAudioLayer={activeAudioLayer}
            currentTime={currentTime}
            onUpdateProject={(u) => applyUpdate(u)}
            onApplyAutoDuration={handleApplyAutoDuration}
            onRandomizeAllMotion={handleRandomizeAllMotion}
            onUploadMedia={(f) => void handleUploadMedia(f)}
            onUploadPip={(f) => void handleUploadPip(f)}
            onUploadAudioFiles={(f, layer) => void handleUploadAudioFiles(f, layer)}
            onMoveClip={handleMoveClip}
            onSelectClip={(id) => {
              setSelectedClipId(id);
              if (id) {
                setSelectedTextId(null);
                setSelectedStickerId(null);
                setSelectedPipId(null);
                setSelectedAudioId(null);
              }
            }}
            onSelectText={(id) => {
              setSelectedTextId(id);
              if (id) {
                setSelectedClipId(null);
                setSelectedStickerId(null);
                setSelectedPipId(null);
                setSelectedAudioId(null);
              }
            }}
            onSelectSticker={(id) => {
              setSelectedStickerId(id);
              if (id) {
                setSelectedClipId(null);
                setSelectedTextId(null);
                setSelectedPipId(null);
                setSelectedAudioId(null);
              }
            }}
            onSelectPip={(id) => {
              setSelectedPipId(id);
              if (id) {
                setSelectedClipId(null);
                setSelectedTextId(null);
                setSelectedStickerId(null);
                setSelectedAudioId(null);
              }
            }}
            onSelectAudio={(id) => {
              setSelectedAudioId(id);
              if (id) {
                setSelectedClipId(null);
                setSelectedTextId(null);
                setSelectedStickerId(null);
                setSelectedPipId(null);
              }
            }}
            onSelectAudioLayer={setActiveAudioLayer}
            onAddAudioLayer={handleAddAudioLayer}
            onAddText={handleAddText}
            onAddSticker={handleAddSticker}
            onResetDemo={handleResetDemo}
            onOpenCrop={(c) => setCropClip(c)}
            onExtractAudio={(c) => void handleExtractAudio(c)}
            onExtractPipAudio={(p) => void handleExtractAudioFromPip(p)}
            extractingAudio={extractingAudio}
            onApplyVoiceEffect={(fx, intensity, pitch) =>
              void handleApplyVoiceEffect(fx, intensity, pitch)
            }
            processingVoice={processingVoice}
            onRunAiBgRemove={(target, settings) => void handleRunAiBgRemove(target, settings)}
            onRestoreOriginalBg={handleRestoreOriginalBg}
            aiBgStatus={aiBgStatus}
            onOpenCutout={() => setActiveTool('cutout')}
          />
        </aside>

        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          <MonitorCanvas
            project={project}
            mediaRef={mediaRef}
            currentTimeRef={currentTimeRef}
            currentTime={currentTime}
            isPlaying={isPlaying}
            mediaVersion={mediaVersion}
            selectedClipId={selectedClipId}
            selectedTextId={selectedTextId}
            selectedStickerId={selectedStickerId}
            selectedPipId={selectedPipId}
            onSelectLayer={handleSelectLayer}
            onMoveClip={handleMoveClipTransform}
            onResizeClip={handleResizeClipScale}
            onResetClipTransform={handleResetClipTransform}
            onMoveText={handleMoveText}
            onResizeText={handleResizeText}
            onMoveSticker={handleMoveSticker}
            onResizeSticker={handleResizeSticker}
            onMovePip={handleMovePip}
            onResizePip={handleResizePip}
            onDeleteSelected={handleDeleteSelected}
            onOpenCropActive={handleOpenCropActive}
            onTogglePlay={handleTogglePlay}
            onFilesDropped={(f) => void handleDroppedFiles(f)}
          />

          <div className="h-12 shrink-0 px-3 sm:px-5 bg-[#0D0F14] border-t border-white/8 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-white/75 min-w-0">
              <span className="text-white font-medium">{formatTimecode(currentTime)}</span>
              <span className="text-white/30">/</span>
              <span className="text-white/50">{formatTimecode(totalDuration)}</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <button
                onClick={() => handleSeek(0)}
                aria-label="Jump to start"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/8 transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="h-10 w-10 rounded-full bg-white text-[#090A0D] hover:bg-amber-400 flex items-center justify-center transition-colors shadow"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>
              <button
                onClick={() => handleSeek(totalDuration)}
                aria-label="Jump to end"
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/8 transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={handleRandomizeAllMotion}
              title="Randomize Pan & Zoom on all slides"
              className="min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-amber-400 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Shuffle Motion</span>
            </button>
          </div>
        </main>
      </div>

      {/* Multi-Track Timeline */}
      <Timeline
        project={project}
        currentTime={currentTime}
        isPlaying={isPlaying}
        selectedClipId={selectedClipId}
        selectedTextId={selectedTextId}
        selectedStickerId={selectedStickerId}
        selectedPipId={selectedPipId}
        selectedAudioId={selectedAudioId}
        onSeek={handleSeek}
        onSelectClip={setSelectedClipId}
        onSelectText={setSelectedTextId}
        onSelectSticker={setSelectedStickerId}
        onSelectPip={setSelectedPipId}
        onSelectAudio={setSelectedAudioId}
        onResizeClip={handleResizeClip}
        onTrimClipLeft={handleTrimClipLeft}
        onInsertMediaAt={handleInsertMediaAt}
        onMoveClip={handleMoveClip}
        onReorderClip={handleReorderClip}
        onMoveClipToPip={handleMoveClipToPip}
        onUpdateTextTime={handleUpdateTextTime}
        onUpdateStickerTime={handleUpdateStickerTime}
        onUpdatePipTime={handleUpdatePipTime}
        onUpdateAudioPosition={handleUpdateAudioPosition}
        onToggleTrackState={handleToggleTrackState}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onDuplicateClip={handleDuplicateClip}
        onDeleteSelected={handleDeleteSelected}
        onOpenAddMedia={() => openTool('media')}
        onOpenTransitions={() => openTool('transitions')}
        onOpenAudioLayer={(layerIdx) => {
          setActiveAudioLayer(layerIdx);
          openTool('audio');
        }}
        onAddAudioLayer={handleAddAudioLayer}
      />

      {/* Mobile Bottom Thumb Toolbar */}
      <nav className="lg:hidden shrink-0 bg-[#0D0F14] border-t border-white/8 pb-safe">
        <div className="flex items-center overflow-x-auto no-scrollbar px-1 py-1 gap-0.5">
          {TOOL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTool === item.id && mobileSheetOpen;
            return (
              <button
                key={item.id}
                onClick={() => openTool(item.id)}
                className={`min-w-[58px] min-h-[48px] flex-1 px-1.5 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-amber-400 bg-amber-500/12' : 'text-white/65 active:bg-white/8'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Slide-Up Bottom Sheet Tool Drawer */}
      {mobileSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end bg-black/55 backdrop-blur-[2px]">
          <div className="flex-1" onClick={() => setMobileSheetOpen(false)} />
          <div className="max-h-[68dvh] rounded-t-3xl bg-[#12141A] border-t border-white/12 shadow-2xl flex flex-col animate-sheet-up pb-safe">
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-white/8 shrink-0">
              <div className="w-10" />
              <div className="w-10 h-1 rounded-full bg-white/25" />
              <button
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close tool panel"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg flex items-center justify-center text-white/65 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto studio-scroll">
              <ToolPanel
                activeTool={activeTool}
                project={project}
                selectedClip={selectedClip}
                selectedText={selectedText}
                selectedSticker={selectedSticker}
                selectedPip={selectedPip}
                selectedAudioId={selectedAudioId}
                activeAudioLayer={activeAudioLayer}
                currentTime={currentTime}
                onUpdateProject={(u) => applyUpdate(u)}
                onApplyAutoDuration={handleApplyAutoDuration}
                onRandomizeAllMotion={handleRandomizeAllMotion}
                onUploadMedia={(f) => void handleUploadMedia(f)}
                onUploadPip={(f) => void handleUploadPip(f)}
                onUploadAudioFiles={(f, layer) => void handleUploadAudioFiles(f, layer)}
                onMoveClip={handleMoveClip}
                onSelectClip={(id) => {
                  setSelectedClipId(id);
                  if (id) {
                    setSelectedTextId(null);
                    setSelectedStickerId(null);
                    setSelectedPipId(null);
                    setSelectedAudioId(null);
                  }
                }}
                onSelectText={(id) => {
                  setSelectedTextId(id);
                  if (id) {
                    setSelectedClipId(null);
                    setSelectedStickerId(null);
                    setSelectedPipId(null);
                    setSelectedAudioId(null);
                  }
                }}
                onSelectSticker={(id) => {
                  setSelectedStickerId(id);
                  if (id) {
                    setSelectedClipId(null);
                    setSelectedTextId(null);
                    setSelectedPipId(null);
                    setSelectedAudioId(null);
                  }
                }}
                onSelectPip={(id) => {
                  setSelectedPipId(id);
                  if (id) {
                    setSelectedClipId(null);
                    setSelectedTextId(null);
                    setSelectedStickerId(null);
                    setSelectedAudioId(null);
                  }
                }}
                onSelectAudio={(id) => {
                  setSelectedAudioId(id);
                  if (id) {
                    setSelectedClipId(null);
                    setSelectedTextId(null);
                    setSelectedStickerId(null);
                    setSelectedPipId(null);
                  }
                }}
                onSelectAudioLayer={setActiveAudioLayer}
                onAddAudioLayer={handleAddAudioLayer}
                onAddText={handleAddText}
                onAddSticker={handleAddSticker}
                onResetDemo={handleResetDemo}
                onOpenCrop={(c) => {
                  setMobileSheetOpen(false);
                  setCropClip(c);
                }}
                onExtractAudio={(c) => void handleExtractAudio(c)}
                onExtractPipAudio={(p) => void handleExtractAudioFromPip(p)}
                extractingAudio={extractingAudio}
                onApplyVoiceEffect={(fx, intensity, pitch) =>
                  void handleApplyVoiceEffect(fx, intensity, pitch)
                }
                processingVoice={processingVoice}
                onRunAiBgRemove={(target, settings) => void handleRunAiBgRemove(target, settings)}
                onRestoreOriginalBg={handleRestoreOriginalBg}
                aiBgStatus={aiBgStatus}
                onOpenCutout={() => setActiveTool('cutout')}
              />
            </div>
          </div>
        </div>
      )}

      {/* Hidden file picker for inserting photo/video directly BETWEEN two clips */}
      <input
        ref={insertFileInputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleUploadMedia(e.target.files, insertAtIndexRef.current);
            insertAtIndexRef.current = null;
            e.target.value = '';
          }
        }}
      />

      {/* Crop Photo/Video Modal */}
      <CropModal
        clip={cropClip}
        onClose={() => setCropClip(null)}
        onApply={handleApplyCrop}
      />

      {/* Video & Audio-Only Export Modal */}
      <ExportModal
        open={exportOpen}
        project={project}
        onClose={() => setExportOpen(false)}
        onExportSaved={() => setExportsList(loadExportedFiles())}
      />

      {toast && (
        <div className="pointer-events-none fixed top-[76px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#191C24] border border-white/14 shadow-xl text-xs font-medium text-white whitespace-nowrap">
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
