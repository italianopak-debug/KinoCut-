import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Scissors,
  Copy,
  Trash2,
  ZoomIn,
  ZoomOut,
  Plus,
  ChevronLeft,
  ChevronRight,
  Music,
  Type,
  Smile,
  PictureInPicture2,
  Maximize2,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  SkipBack,
  SkipForward,
  LocateFixed,
  ChevronsUpDown,
} from 'lucide-react';
import { getMotionSpec } from '../lib/presets';
import { getAllAudioClips, getAudioClipTimelineDuration, getAudioLayerCount, getProjectTotalDuration } from '../lib/audioLayers';
import { getMaxClipDuration, getTimelineOffsets } from '../lib/renderer';
import { formatMMSS, formatShortDuration } from '../lib/time';
import type { MediaClip, ProjectState, TrackStates } from '../types/editor';

interface TimelineProps {
  project: ProjectState;
  currentTime: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  selectedTextId: string | null;
  selectedStickerId: string | null;
  selectedPipId: string | null;
  selectedAudioId: string | null;
  onSeek: (time: number) => void;
  onSelectClip: (id: string | null) => void;
  onSelectText: (id: string | null) => void;
  onSelectSticker: (id: string | null) => void;
  onSelectPip: (id: string | null) => void;
  onSelectAudio: (id: string | null) => void;
  onResizeClip: (clipId: string, newDuration: number) => void;
  onTrimClipLeft: (clipId: string, newTrimStart: number, newDuration: number) => void;
  onInsertMediaAt: (insertIndex: number) => void;
  onMoveClip: (index: number, direction: -1 | 1) => void;
  onReorderClip: (fromIndex: number, toIndex: number) => void;
  onMoveClipToPip: (clipId: string, startTime: number) => void;
  onUpdateTextTime: (id: string, startTime: number, endTime: number) => void;
  onUpdateStickerTime: (id: string, startTime: number, endTime: number) => void;
  onUpdatePipTime: (id: string, startTime: number, endTime: number) => void;
  onUpdateAudioPosition: (audioId: string, startOffset: number, trackIndex?: number) => void;
  onToggleTrackState: (key: keyof TrackStates) => void;
  onSplitAtPlayhead: () => void;
  onDuplicateClip: () => void;
  onDeleteSelected: () => void;
  onOpenAddMedia: () => void;
  onOpenTransitions: () => void;
  onOpenAudioLayer: (layerIndex: number) => void;
  onAddAudioLayer: () => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  project,
  currentTime,
  isPlaying,
  selectedClipId,
  selectedTextId,
  selectedStickerId,
  selectedPipId,
  selectedAudioId,
  onSeek,
  onSelectClip,
  onSelectText,
  onSelectSticker,
  onSelectPip,
  onSelectAudio,
  onResizeClip,
  onTrimClipLeft,
  onInsertMediaAt,
  onMoveClip,
  onReorderClip,
  onMoveClipToPip,
  onUpdateTextTime,
  onUpdateStickerTime,
  onUpdatePipTime,
  onUpdateAudioPosition,
  onToggleTrackState,
  onSplitAtPlayhead,
  onDuplicateClip,
  onDeleteSelected,
  onOpenAddMedia,
  onOpenTransitions,
  onOpenAudioLayer,
  onAddAudioLayer,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const pipTrackRef = useRef<HTMLDivElement | null>(null);
  const audioRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const newAudioLayerBtnRef = useRef<HTMLButtonElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Custom resizable timeline height (user can drag taller or shorter anytime!)
  const [extraHeight, setExtraHeight] = useState<number>(0); // 0 = compact, up to 240px taller
  const isExpanded = extraHeight >= 90;

  // Live visual state while dragging a video/photo clip to reorder or drop onto PiP layer
  const [dragClipInfo, setDragClipInfo] = useState<{
    fromIndex: number;
    dropIndex: number;
    dropX: number;
    dropToPip?: boolean;
    dropPipTime?: number;
  } | null>(null);

  // Live highlight target layer while dragging an audio clip up/down across audio layers
  const [dragAudioTargetLayer, setDragAudioTargetLayer] = useState<number | null>(null);

  // Live visual feedback pill while trimming a clip from left or right edge
  const [trimFeedback, setTrimFeedback] = useState<{
    clipId: string;
    edge: 'left' | 'right';
    duration: number;
    delta: number;
    trimStart: number;
    hitLimit: boolean;
  } | null>(null);

  // Two-finger pinch-to-zoom state
  const pinchRef = useRef<{
    initialDist: number;
    initialZoom: number;
    anchorTime: number;
    anchorOffsetX: number;
  } | null>(null);

  const trackStates: TrackStates = project.trackStates || {
    videoMuted: false,
    videoHidden: false,
    audioMuted: false,
    textHidden: false,
    stickerHidden: false,
    pipHidden: false,
  };

  const stickers = project.stickers || [];
  const pips = project.pips || [];
  const audioClips = useMemo(() => getAllAudioClips(project), [project]);
  const audioLayerCount = useMemo(() => getAudioLayerCount(project), [project]);
  const slots = useMemo(() => getTimelineOffsets(project.clips), [project.clips]);
  const totalDuration = Math.max(3, getProjectTotalDuration(project));

  const basePxPerSec = useMemo(() => {
    const targetTrackPx = Math.min(2800, Math.max(900, project.clips.length * 140));
    if (totalDuration <= 10) return 96;
    if (totalDuration <= 30) return 44;
    if (totalDuration <= 90) return 22;
    return targetTrackPx / totalDuration;
  }, [totalDuration, project.clips.length]);

  const maxTrackPx = 24000;
  const pxPerSec = Math.min(basePxPerSec * zoom, maxTrackPx / Math.max(1, totalDuration));
  const contentWidth = Math.max(640, Math.ceil(totalDuration * pxPerSec) + 140);

  // Track row heights scale smoothly when user drags timeline taller!
  const videoRowH = 54 + Math.round(extraHeight * 0.28);
  const overlayRowH = 24 + Math.round(extraHeight * 0.08);
  const audioRowH = 30 + Math.round(extraHeight * 0.1);

  const scrollToTime = useCallback(
    (targetSec: number, center = false) => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      const viewW = scroller.clientWidth;
      const x = targetSec * pxPerSec;
      const nextScroll = center
        ? Math.max(0, x - viewW * 0.4)
        : x > scroller.scrollLeft + viewW - 60 || x < scroller.scrollLeft + 24
          ? Math.max(0, x - viewW * 0.3)
          : scroller.scrollLeft;
      scroller.scrollTo({ left: nextScroll, behavior: isPlaying ? 'auto' : 'smooth' });
    },
    [pxPerSec, isPlaying]
  );

  // Auto-follow yellow seek bar during playback
  useEffect(() => {
    if (!isPlaying || isScrubbing) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    const playheadX = currentTime * pxPerSec;
    const leftEdge = scroller.scrollLeft;
    const rightEdge = leftEdge + scroller.clientWidth;
    if (playheadX > rightEdge - 72 || playheadX < leftEdge + 24) {
      scroller.scrollLeft = Math.max(0, playheadX - scroller.clientWidth * 0.25);
    }
  }, [currentTime, isPlaying, isScrubbing, pxPerSec]);

  const tickStep = useMemo(() => {
    const minPxBetweenTicks = 82;
    const rawStep = minPxBetweenTicks / Math.max(0.0001, pxPerSec);
    const candidates = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];
    return candidates.find((c) => c >= rawStep) || Math.ceil(rawStep / 3600) * 3600;
  }, [pxPerSec]);

  const ticks = useMemo(() => {
    const list: number[] = [];
    for (let t = 0; t <= totalDuration + tickStep * 0.5; t += tickStep) {
      list.push(Number(t.toFixed(2)));
    }
    return list;
  }, [totalDuration, tickStep]);

  const pointerToTime = (clientX: number): number => {
    const track = trackAreaRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left);
    return Math.max(0, Math.min(totalDuration, x / pxPerSec));
  };

  const beginScrub = (e: React.PointerEvent) => {
    if (pinchRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    onSeek(pointerToTime(e.clientX));
  };

  const moveScrub = (e: React.PointerEvent) => {
    if (!isScrubbing || pinchRef.current) return;
    e.preventDefault();
    onSeek(pointerToTime(e.clientX));
  };

  const endScrub = (e: React.PointerEvent) => {
    if (isScrubbing) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setIsScrubbing(false);
    }
  };

  // Vertical resize handle for custom open/compact timeline height
  const startVerticalResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startExtra = extraHeight;
    const onMove = (ev: PointerEvent) => {
      const deltaUp = startY - ev.clientY;
      setExtraHeight(Math.max(0, Math.min(220, Math.round(startExtra + deltaUp))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Real two-finger pinch-to-zoom like CapCut
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && scrollRef.current) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2;
      const rect = scrollRef.current.getBoundingClientRect();
      const offsetX = midX - rect.left;
      const anchorTime = (scrollRef.current.scrollLeft + offsetX) / Math.max(0.001, pxPerSec);
      pinchRef.current = {
        initialDist: Math.max(10, dist),
        initialZoom: zoom,
        anchorTime,
        anchorOffsetX: offsetX,
      };
      setIsScrubbing(false);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current && scrollRef.current) {
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const scale = dist / pinchRef.current.initialDist;
      const nextZoom = Math.max(0.3, Math.min(8, Number((pinchRef.current.initialZoom * scale).toFixed(2))));
      const nextPxPerSec = Math.min(basePxPerSec * nextZoom, maxTrackPx / Math.max(1, totalDuration));
      setZoom(nextZoom);
      scrollRef.current.scrollLeft = Math.max(
        0,
        pinchRef.current.anchorTime * nextPxPerSec - pinchRef.current.anchorOffsetX
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current = null;
    }
  };

  const handleJumpStart = () => {
    onSeek(0);
    scrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  };

  const handleJumpEnd = () => {
    onSeek(totalDuration);
    scrollToTime(totalDuration, true);
  };

  const handleJumpToSelected = () => {
    let targetTime: number | null = null;
    if (selectedPipId) {
      const p = pips.find((x) => x.id === selectedPipId);
      if (p) targetTime = p.startTime;
    } else if (selectedStickerId) {
      const s = stickers.find((x) => x.id === selectedStickerId);
      if (s) targetTime = s.startTime;
    } else if (selectedTextId) {
      const t = project.texts.find((x) => x.id === selectedTextId);
      if (t) targetTime = t.startTime;
    } else if (selectedAudioId) {
      const a = audioClips.find((x) => x.id === selectedAudioId);
      if (a) targetTime = a.startOffset || 0;
    } else if (selectedClipId) {
      const slot = slots.find((s) => s.clip.id === selectedClipId);
      if (slot) targetTime = slot.start;
    }
    if (targetTime !== null) {
      onSeek(targetTime);
      scrollToTime(targetTime, true);
    }
  };

  // FilmoraGo-style RIGHT edge trim (clamped strictly to video sourceDuration!)
  const startRightTrim = (e: React.PointerEvent, clip: MediaClip) => {
    e.stopPropagation();
    e.preventDefault();
    const targetEl = e.currentTarget as HTMLElement;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const startX = e.clientX;
    const initialDur = clip.duration;
    const maxDur = getMaxClipDuration(clip);

    setTrimFeedback({
      clipId: clip.id,
      edge: 'right',
      duration: initialDur,
      delta: 0,
      trimStart: clip.trimStart || 0,
      hitLimit: false,
    });

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const rawDur = initialDur + dx / Math.max(0.001, pxPerSec);
      let nextDur = Math.max(0.4, rawDur);
      let hitLimit = false;
      if (rawDur <= 0.4) {
        hitLimit = true;
      }
      if (maxDur !== null && nextDur >= maxDur) {
        nextDur = maxDur;
        hitLimit = true;
      }
      nextDur = Number(nextDur.toFixed(2));
      onResizeClip(clip.id, nextDur);
      setTrimFeedback({
        clipId: clip.id,
        edge: 'right',
        duration: nextDur,
        delta: Number((nextDur - initialDur).toFixed(2)),
        trimStart: clip.trimStart || 0,
        hitLimit,
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setTrimFeedback(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // FilmoraGo-style LEFT edge trim (respects playbackRate & never exceeds video source start/end!)
  const startLeftTrim = (e: React.PointerEvent, clip: MediaClip) => {
    e.stopPropagation();
    e.preventDefault();
    const targetEl = e.currentTarget as HTMLElement;
    try {
      targetEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const startX = e.clientX;
    const isVideo = clip.kind === 'video';
    const initialTrimStart = clip.trimStart || 0;
    const initialDur = clip.duration;
    const speed = isVideo ? Math.max(0.25, Math.min(4, clip.playbackRate || 1)) : 1;
    const sourceDur = clip.sourceDuration;

    setTrimFeedback({
      clipId: clip.id,
      edge: 'left',
      duration: initialDur,
      delta: 0,
      trimStart: initialTrimStart,
      hitLimit: false,
    });

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const deltaSec = dx / Math.max(0.001, pxPerSec);
      if (isVideo) {
        const effSource =
          sourceDur && Number.isFinite(sourceDur) && sourceDur > 0
            ? sourceDur
            : initialTrimStart + initialDur * speed;
        const maxTrim = Math.max(0, effSource - 0.4 * speed);
        const rawTrim = initialTrimStart + deltaSec * speed;
        const clampedTrim = Math.max(0, Math.min(maxTrim, rawTrim));
        const hitLimit = rawTrim <= 0 || rawTrim >= maxTrim;
        const actualShiftTimeline = (clampedTrim - initialTrimStart) / speed;
        const maxRemainingDur = Math.max(0.4, (effSource - clampedTrim) / speed);
        const nextDur = Math.max(
          0.4,
          Math.min(maxRemainingDur, Number((initialDur - actualShiftTimeline).toFixed(2)))
        );
        const safeTrim = Number(clampedTrim.toFixed(2));
        onTrimClipLeft(clip.id, safeTrim, Number(nextDur.toFixed(2)));
        setTrimFeedback({
          clipId: clip.id,
          edge: 'left',
          duration: Number(nextDur.toFixed(2)),
          delta: Number((nextDur - initialDur).toFixed(2)),
          trimStart: safeTrim,
          hitLimit,
        });
      } else {
        // For images, dragging left edge right shortens duration, dragging left extends it
        const rawDur = initialDur - deltaSec;
        const nextDur = Math.max(0.4, Number(rawDur.toFixed(2)));
        onTrimClipLeft(clip.id, 0, nextDur);
        setTrimFeedback({
          clipId: clip.id,
          edge: 'left',
          duration: nextDur,
          delta: Number((nextDur - initialDur).toFixed(2)),
          trimStart: 0,
          hitLimit: rawDur <= 0.4,
        });
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setTrimFeedback(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Drag any photo/video clip horizontally to reorder OR vertically down onto PiP layer
  const startClipReorderDrag = (e: React.PointerEvent, fromIndex: number, clipId: string) => {
    // Let buttons/trim handles handle their own events
    if ((e.target as HTMLElement).closest('[data-trim-handle="true"]')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let currentDrop = fromIndex;
    let dropToPip = false;
    let dropPipTime = 0;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging && Math.abs(dx) < 8 && Math.abs(dy) < 10) return;
      dragging = true;

      const track = trackAreaRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const pointerX = ev.clientX - rect.left;
      const pointerTime = Math.max(0, pointerX / Math.max(0.001, pxPerSec));

      // Check if pointer is hovering over the PiP layer directly below
      const pipRect = pipTrackRef.current?.getBoundingClientRect();
      if (pipRect && ev.clientY >= pipRect.top - 8 && ev.clientY <= pipRect.bottom + 10) {
        dropToPip = true;
        dropPipTime = Number(pointerTime.toFixed(2));
        setDragClipInfo({ fromIndex, dropIndex: fromIndex, dropX: pointerX, dropToPip: true, dropPipTime });
        return;
      }

      dropToPip = false;
      let targetIdx = slots.length;
      let dropX = totalDuration * pxPerSec;
      for (let i = 0; i < slots.length; i++) {
        const mid = (slots[i].start + slots[i].end) / 2;
        if (pointerTime < mid) {
          targetIdx = i;
          dropX = slots[i].start * pxPerSec;
          break;
        }
      }
      currentDrop = targetIdx;
      setDragClipInfo({ fromIndex, dropIndex: targetIdx, dropX, dropToPip: false });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (dragging) {
        if (dropToPip) {
          onMoveClipToPip(clipId, dropPipTime);
        } else {
          const insertTo = currentDrop > fromIndex ? currentDrop - 1 : currentDrop;
          if (insertTo !== fromIndex && insertTo >= 0 && insertTo < slots.length) {
            onReorderClip(fromIndex, insertTo);
          }
        }
      } else {
        onSelectClip(clipId);
        onSelectText(null);
        onSelectSticker(null);
        onSelectPip(null);
        onSelectAudio(null);
      }
      setDragClipInfo(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Drag any overlay layer bar (PiP, Text, Sticker) horizontally to move or resize start/end
  const startOverlayBarDrag = (
    e: React.PointerEvent,
    mode: 'move' | 'trim-left' | 'trim-right',
    initialStart: number,
    initialEnd: number,
    onSelect: () => void,
    onUpdate: (startTime: number, endTime: number) => void
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const dur = Math.max(0.2, initialEnd - initialStart);
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (mode === 'move' && !moved && Math.abs(dx) < 5) return;
      moved = true;
      const dt = dx / Math.max(0.001, pxPerSec);
      if (mode === 'move') {
        const ns = Math.max(0, Math.min(totalDuration - 0.2, initialStart + dt));
        onUpdate(Number(ns.toFixed(2)), Number((ns + dur).toFixed(2)));
      } else if (mode === 'trim-left') {
        const ns = Math.max(0, Math.min(initialEnd - 0.2, initialStart + dt));
        onUpdate(Number(ns.toFixed(2)), initialEnd);
      } else {
        const ne = Math.max(initialStart + 0.2, Math.min(totalDuration + 10, initialEnd + dt));
        onUpdate(initialStart, Number(ne.toFixed(2)));
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!moved || mode === 'move') {
        onSelect();
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Drag any audio clip horizontally (change time/order) AND vertically (move to another audio layer or new layer)
  const startAudioDrag = (
    e: React.PointerEvent,
    audioId: string,
    layerIndex: number,
    initialOffset: number
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let targetLayer = layerIndex;
    let latestOffset = initialOffset;

    onSelectAudio(audioId);
    onSelectClip(null);
    onSelectText(null);
    onSelectSticker(null);
    onSelectPip(null);

    const resolveAudioLayer = (clientY: number): number => {
      for (let i = 0; i < audioLayerCount; i++) {
        const row = audioRowRefs.current[i];
        if (!row) continue;
        const r = row.getBoundingClientRect();
        if (clientY >= r.top - 4 && clientY <= r.bottom + 4) {
          return i;
        }
      }
      const addBtnRect = newAudioLayerBtnRef.current?.getBoundingClientRect();
      if (addBtnRect && clientY >= addBtnRect.top - 4) {
        return audioLayerCount; // Drop onto new audio layer below
      }
      const firstRect = audioRowRefs.current[0]?.getBoundingClientRect();
      if (firstRect && clientY < firstRect.top) return 0;
      return layerIndex;
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.abs(dx) < 6 && Math.abs(dy) < 8) return;
      moved = true;

      latestOffset = Number(Math.max(0, initialOffset + dx / Math.max(0.001, pxPerSec)).toFixed(2));
      targetLayer = resolveAudioLayer(ev.clientY);
      setDragAudioTargetLayer(targetLayer);

      // Update live when staying within existing layers; create new layer cleanly on drop
      if (targetLayer < audioLayerCount) {
        onUpdateAudioPosition(audioId, latestOffset, targetLayer);
      } else {
        onUpdateAudioPosition(audioId, latestOffset);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragAudioTargetLayer(null);
      if (moved) {
        if (targetLayer !== layerIndex || targetLayer >= audioLayerCount) {
          onUpdateAudioPosition(audioId, latestOffset, targetLayer);
        }
      } else {
        onSelectAudio(audioId);
        onOpenAudioLayer(layerIndex);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const selectedClipIndex = project.clips.findIndex((c) => c.id === selectedClipId);
  const hasAnySelection = Boolean(
    selectedClipId || selectedTextId || selectedStickerId || selectedPipId || selectedAudioId
  );

  return (
    <div className="shrink-0 bg-[#101218] border-t border-white/10 flex flex-col select-none">
      {/* Vertical Resize Handle Bar (Drag up/down to make timeline spacious or compact) */}
      <div
        onPointerDown={startVerticalResize}
        title="Drag up or down to resize timeline height"
        className="h-3 w-full flex items-center justify-center cursor-ns-resize touch-none hover:bg-white/5 active:bg-amber-500/15 transition-colors"
      >
        <div className="w-12 h-1 rounded-full bg-white/25" />
      </div>

      {/* Compact Timeline Action Bar */}
      <div
        className={`px-2 sm:px-3 border-b border-white/8 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar transition-all ${
          isExpanded ? 'h-12' : 'h-10'
        }`}
      >
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={handleJumpStart}
            title="Jump to timeline start"
            aria-label="Jump to start"
            className={`${isExpanded ? 'h-9 w-9' : 'h-8 w-8'} rounded-md text-white/75 hover:text-amber-300 hover:bg-white/8 flex items-center justify-center shrink-0 transition-colors`}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleJumpToSelected}
            disabled={!hasAnySelection}
            title="Jump to selected clip/layer"
            aria-label="Jump to selected clip"
            className={`${isExpanded ? 'h-9 px-2.5' : 'h-8 px-2'} rounded-md text-[11px] font-medium text-amber-300 hover:bg-amber-500/12 disabled:opacity-30 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Find</span>
          </button>
          <button
            type="button"
            onClick={handleJumpEnd}
            title="Jump to timeline end"
            aria-label="Jump to end"
            className={`${isExpanded ? 'h-9 w-9' : 'h-8 w-8'} rounded-md text-white/75 hover:text-amber-300 hover:bg-white/8 flex items-center justify-center shrink-0 transition-colors`}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-5 bg-white/10 mx-1 shrink-0" />

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip at playhead (S)"
            className={`${isExpanded ? 'h-9 px-2.5' : 'h-8 px-2'} rounded-md text-xs font-medium text-white/80 hover:text-white hover:bg-white/8 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span className={isExpanded ? 'inline' : 'hidden sm:inline'}>Split</span>
          </button>
          <button
            type="button"
            onClick={onDuplicateClip}
            disabled={!selectedClipId}
            title="Duplicate selected clip"
            className={`${isExpanded ? 'h-9 px-2.5' : 'h-8 px-2'} rounded-md text-xs font-medium text-white/80 hover:text-white hover:bg-white/8 disabled:opacity-35 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors`}
          >
            <Copy className="w-3.5 h-3.5" />
            <span className={isExpanded ? 'inline' : 'hidden sm:inline'}>Copy</span>
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={!hasAnySelection}
            title="Delete selected item"
            className={`${isExpanded ? 'h-9 px-2.5' : 'h-8 px-2'} rounded-md text-xs font-medium text-white/80 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-35 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className={isExpanded ? 'inline' : 'hidden sm:inline'}>Del</span>
          </button>

          {selectedClipIndex >= 0 && (
            <div className="flex items-center gap-0.5 ml-0.5 pl-1 border-l border-white/10">
              <button
                type="button"
                onClick={() => onMoveClip(selectedClipIndex, -1)}
                disabled={selectedClipIndex === 0}
                aria-label="Move clip earlier"
                className="h-7 w-7 rounded flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onMoveClip(selectedClipIndex, 1)}
                disabled={selectedClipIndex === project.clips.length - 1}
                aria-label="Move clip later"
                className="h-7 w-7 rounded flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden md:inline text-[11px] text-white/45 font-mono-tabular mr-2">
            {project.clips.length} clips · {formatMMSS(totalDuration)}
          </span>
          <button
            type="button"
            onClick={() => setExtraHeight((h) => (h >= 90 ? 0 : 140))}
            title={isExpanded ? 'Compact timeline' : 'Expand timeline'}
            aria-label="Toggle timeline size"
            className={`h-7 px-2 rounded text-[11px] flex items-center gap-1 whitespace-nowrap ${
              isExpanded
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-white/65 hover:text-white hover:bg-white/10'
            }`}
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isExpanded ? 'Compact' : 'Size'}</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out timeline"
            className="h-7 w-7 rounded flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Fit timeline"
            className="h-7 px-1.5 rounded text-[11px] text-white/65 hover:text-white hover:bg-white/10 flex items-center gap-1 whitespace-nowrap"
          >
            <Maximize2 className="w-3 h-3" />
            <span>{Math.round(zoom * 100)}%</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(8, Number((z + 0.35).toFixed(2))))}
            aria-label="Zoom in timeline"
            className="h-7 w-7 rounded flex items-center justify-center text-white/65 hover:text-white hover:bg-white/10"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Tracks Area */}
      <div className="flex min-h-0">
        {/* Track Header Column with Mute / Disable Toggles */}
        <div className="w-12 sm:w-14 shrink-0 bg-[#0D0F14] border-r border-white/8 flex flex-col pt-9 pb-2 z-10">
          {/* Video Track Controls */}
          <div style={{ height: videoRowH }} className="px-1 flex flex-col items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => onToggleTrackState('videoMuted')}
              title={trackStates.videoMuted ? 'Unmute video track sound' : 'Mute video track sound'}
              aria-label="Toggle video track audio"
              className={`w-full h-5 rounded flex items-center justify-center transition-colors ${
                trackStates.videoMuted
                  ? 'bg-red-500/20 text-red-400'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              {trackStates.videoMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onToggleTrackState('videoHidden')}
              title={trackStates.videoHidden ? 'Enable video track' : 'Disable video track'}
              aria-label="Toggle video track visibility"
              className={`w-full h-5 rounded flex items-center justify-center transition-colors ${
                trackStates.videoHidden
                  ? 'bg-red-500/20 text-red-400'
                  : 'text-white/55 hover:text-white hover:bg-white/10'
              }`}
            >
              {trackStates.videoHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* PiP Track Toggle */}
          <div style={{ height: overlayRowH }} className="mt-1 px-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => onToggleTrackState('pipHidden')}
              title={trackStates.pipHidden ? 'Show PiP overlays' : 'Hide PiP overlays'}
              aria-label="Toggle PiP track"
              className={`w-full h-5 rounded flex items-center justify-center transition-colors ${
                trackStates.pipHidden
                  ? 'bg-red-500/20 text-red-400'
                  : 'text-cyan-300/85 hover:text-cyan-200 hover:bg-white/10'
              }`}
            >
              {trackStates.pipHidden ? <EyeOff className="w-3 h-3" /> : <PictureInPicture2 className="w-3 h-3" />}
            </button>
          </div>

          {/* Text Track Toggle */}
          <div style={{ height: overlayRowH }} className="mt-1 px-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => onToggleTrackState('textHidden')}
              title={trackStates.textHidden ? 'Show text overlays' : 'Hide text overlays'}
              aria-label="Toggle text track"
              className={`w-full h-5 rounded flex items-center justify-center transition-colors ${
                trackStates.textHidden
                  ? 'bg-red-500/20 text-red-400'
                  : 'text-sky-300/80 hover:text-sky-200 hover:bg-white/10'
              }`}
            >
              {trackStates.textHidden ? <EyeOff className="w-3 h-3" /> : <Type className="w-3 h-3" />}
            </button>
          </div>

          {/* Stickers Track Toggle */}
          <div style={{ height: overlayRowH }} className="mt-1 px-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => onToggleTrackState('stickerHidden')}
              title={trackStates.stickerHidden ? 'Show stickers' : 'Hide stickers'}
              aria-label="Toggle sticker track"
              className={`w-full h-5 rounded flex items-center justify-center transition-colors ${
                trackStates.stickerHidden
                  ? 'bg-red-500/20 text-red-400'
                  : 'text-fuchsia-300/80 hover:text-fuchsia-200 hover:bg-white/10'
              }`}
            >
              {trackStates.stickerHidden ? <EyeOff className="w-3 h-3" /> : <Smile className="w-3 h-3" />}
            </button>
          </div>

          {/* Audio Layer Headers (A1, A2, ...) + New Layer button */}
          {Array.from({ length: audioLayerCount }).map((_, layerIdx) => (
            <div
              key={layerIdx}
              style={{ height: audioRowH }}
              className="mt-1 px-1 flex items-center justify-center"
            >
              <button
                type="button"
                onClick={() => (layerIdx === 0 ? onToggleTrackState('audioMuted') : onOpenAudioLayer(layerIdx))}
                title={
                  layerIdx === 0
                    ? trackStates.audioMuted
                      ? 'Unmute all audio layers'
                      : 'Mute all audio layers'
                    : `Select Audio Layer A${layerIdx + 1}`
                }
                aria-label={layerIdx === 0 ? 'Toggle audio track mute' : `Audio Layer A${layerIdx + 1}`}
                className={`w-full h-6 rounded flex items-center justify-center gap-0.5 text-[9px] font-mono-tabular font-semibold transition-colors ${
                  trackStates.audioMuted
                    ? 'bg-red-500/20 text-red-400'
                    : 'text-emerald-400/90 hover:text-emerald-300 hover:bg-white/10'
                }`}
              >
                {layerIdx === 0 ? (
                  trackStates.audioMuted ? <VolumeX className="w-3 h-3" /> : <Music className="w-3 h-3" />
                ) : null}
                <span>A{layerIdx + 1}</span>
              </button>
            </div>
          ))}
          <div className="mt-1 px-1 flex items-center justify-center">
            <button
              type="button"
              onClick={onAddAudioLayer}
              title="Add a new audio layer"
              aria-label="Add new audio layer"
              className="w-full h-5 rounded border border-dashed border-emerald-400/40 text-emerald-400/85 hover:text-emerald-300 hover:border-emerald-300 hover:bg-emerald-500/10 flex items-center justify-center gap-0.5 text-[9px] font-medium transition-colors"
            >
              <Plus className="w-2.5 h-2.5" />
              <span>A+</span>
            </button>
          </div>
        </div>

        {/* Horizontally Scrollable + Pinch-Zoomable Track Canvas */}
        <div
          ref={scrollRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="flex-1 overflow-x-auto overflow-y-hidden studio-scroll"
        >
          <div ref={trackAreaRef} style={{ width: contentWidth }} className="relative pb-2">
            {/* Time Ruler */}
            <div
              onPointerDown={beginScrub}
              onPointerMove={moveScrub}
              onPointerUp={endScrub}
              onPointerCancel={endScrub}
              className="relative h-9 border-b border-white/10 cursor-ew-resize touch-none bg-white/[0.02]"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: t * pxPerSec }}
                  className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                >
                  <span className="text-[10px] font-mono-tabular text-white/50 pl-1 pt-1.5 leading-none">
                    {t < 60 && tickStep < 1 ? `${t.toFixed(1)}s` : formatMMSS(t)}
                  </span>
                  <div className="w-px h-2 bg-white/25" />
                </div>
              ))}
            </div>

            {/* Video / Photo Clip Track with Left+Right FilmoraGo Trim Handles & Insert-Between (+) */}
            <div
              style={{ height: videoRowH }}
              className={`relative mt-0.5 flex items-center transition-opacity ${
                trackStates.videoHidden ? 'opacity-35 grayscale' : 'opacity-100'
              }`}
            >
              {slots.map(({ clip, start, index }) => {
                const w = Math.max(36, clip.duration * pxPerSec);
                const left = start * pxPerSec;
                const isSelected = clip.id === selectedClipId;
                const isBeingDragged = dragClipInfo?.fromIndex === index;
                const isTrimming = trimFeedback?.clipId === clip.id;
                const motionSpec = getMotionSpec(clip.motion);
                const clipMuted = clip.muted || trackStates.videoMuted;

                return (
                  <div
                    key={clip.id}
                    style={{ left, width: w }}
                    onPointerDown={(e) => startClipReorderDrag(e, index, clip.id)}
                    title="Tap to select, drag horizontally to move clip anywhere"
                    className={`absolute top-1 bottom-1 rounded-md cursor-grab active:cursor-grabbing touch-pan-y ${
                      isTrimming ? 'transition-none z-20' : 'transition-all'
                    } ${
                      isBeingDragged
                        ? 'opacity-50 ring-2 ring-amber-300 z-20 scale-[0.98]'
                        : isTrimming
                          ? trimFeedback?.hitLimit
                            ? 'ring-2 ring-red-400 shadow-[0_0_12px_rgba(248,113,113,0.45)]'
                            : 'ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                          : isSelected
                            ? 'ring-2 ring-amber-400 z-10'
                            : 'ring-1 ring-white/12 hover:ring-white/30'
                    }`}
                  >
                    <div className="absolute inset-0 rounded-md overflow-hidden pointer-events-none">
                      {clip.kind === 'image' && clip.src ? (
                        <div
                          className="absolute inset-0 bg-cover bg-center"
                          style={{ backgroundImage: `url("${clip.src}")` }}
                        />
                      ) : (
                        <div className="absolute inset-0 bg-[#232734]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
                    </div>

                    {/* Live floating size/duration pill while trimming left or right edge */}
                    {isTrimming && trimFeedback && (
                      <div
                        className={`pointer-events-none absolute -top-7 z-40 px-2 py-0.5 rounded-md text-[10px] font-bold font-mono-tabular whitespace-nowrap shadow-lg border ${
                          trimFeedback.edge === 'left' ? 'left-0' : 'right-0'
                        } ${
                          trimFeedback.hitLimit
                            ? 'bg-red-500 text-white border-red-300'
                            : 'bg-amber-400 text-[#090A0D] border-amber-200'
                        }`}
                      >
                        {trimFeedback.hitLimit && trimFeedback.duration > 0.41 ? 'MAX · ' : ''}
                        {formatShortDuration(trimFeedback.duration)}
                        {trimFeedback.delta !== 0 && (
                          <span className="ml-1 opacity-85">
                            ({trimFeedback.delta > 0 ? '+' : ''}
                            {trimFeedback.delta.toFixed(1)}s)
                          </span>
                        )}
                      </div>
                    )}

                    <div className="relative h-full px-3 py-1 flex flex-col justify-between pointer-events-none">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-medium text-white/95 truncate drop-shadow">
                          {clip.name}
                        </span>
                        {clip.kind === 'video' && (
                          <span className="text-[9px] font-mono-tabular text-white/80 shrink-0">
                            {clipMuted ? 'M' : `${Math.round((clip.volume ?? 1) * 100)}%`}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[9px] font-mono-tabular text-white/80">
                        <span className={`truncate ${isTrimming ? 'text-amber-200 font-bold' : ''}`}>
                          {formatShortDuration(clip.duration)}
                          {clip.playbackRate !== 1 && clip.kind === 'video' ? ` · ${clip.playbackRate}x` : ''}
                          {clip.chromaKey?.enabled ? ' · CHROMA' : ''}
                        </span>
                        {w > 98 && (
                          <span className="truncate text-amber-300/95">{motionSpec.shortLabel}</span>
                        )}
                      </div>
                    </div>

                    {/* FilmoraGo-style LEFT trim handle */}
                    {isSelected && (
                      <div
                        data-trim-handle="true"
                        onPointerDown={(e) => startLeftTrim(e, clip)}
                        title="Trim from left"
                        className={`absolute top-0 left-0 bottom-0 w-4 rounded-l-md cursor-ew-resize touch-none flex items-center justify-center shadow ${
                          isTrimming && trimFeedback?.edge === 'left'
                            ? trimFeedback.hitLimit
                              ? 'bg-red-400'
                              : 'bg-amber-300'
                            : 'bg-amber-400/95'
                        }`}
                      >
                        <div className="w-[2.5px] h-5 rounded-full bg-[#090A0D]/80" />
                      </div>
                    )}

                    {/* FilmoraGo-style RIGHT trim handle */}
                    <div
                      data-trim-handle="true"
                      onPointerDown={(e) => startRightTrim(e, clip)}
                      title="Trim from right"
                      className={`absolute top-0 right-0 bottom-0 w-4 rounded-r-md cursor-ew-resize touch-none flex items-center justify-center ${
                        isTrimming && trimFeedback?.edge === 'right'
                          ? trimFeedback.hitLimit
                            ? 'bg-red-400 shadow'
                            : 'bg-amber-300 shadow'
                          : isSelected
                            ? 'bg-amber-400/95 shadow'
                            : 'bg-white/0 hover:bg-white/30'
                      }`}
                    >
                      {isSelected && <div className="w-[2.5px] h-5 rounded-full bg-[#090A0D]/80" />}
                    </div>
                  </div>
                );
              })}

              {/* Glowing insertion bar when dragging a clip to a new spot */}
              {dragClipInfo && !dragClipInfo.dropToPip && (
                <div
                  style={{ left: dragClipInfo.dropX - 2 }}
                  className="absolute top-0 bottom-0 w-[4px] rounded-full bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.95)] z-30 pointer-events-none"
                />
              )}

              {/* Between-Clips Seam Controls: (+) Insert Photo/Video + Transition Diamond */}
              {slots.map(({ clip, end, index }) => {
                if (index >= slots.length - 1) return null;
                const seamLeft = end * pxPerSec;
                const active = clip.transitionOut !== 'none';
                return (
                  <div
                    key={`seam-${clip.id}`}
                    style={{ left: seamLeft - 11 }}
                    className="absolute top-0 bottom-0 w-[22px] flex flex-col items-center justify-between py-0.5 z-20 pointer-events-none"
                  >
                    {/* Insert Photo/Video right BETWEEN these two clips! */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInsertMediaAt(index + 1);
                      }}
                      title="Insert photo or video here"
                      aria-label="Insert clip between"
                      className="pointer-events-auto w-5 h-5 rounded-full bg-amber-500 hover:bg-amber-400 text-[#090A0D] border border-[#090A0D] shadow-md flex items-center justify-center transition-transform hover:scale-110"
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                    </button>

                    {/* Transition diamond marker */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectClip(clip.id);
                        onOpenTransitions();
                      }}
                      title={`Edit transition (${clip.transitionOut})`}
                      className={`pointer-events-auto w-[15px] h-[15px] rounded-[3px] rotate-45 border flex items-center justify-center transition-transform hover:scale-110 ${
                        active
                          ? 'bg-[#191C24] border-amber-400/90'
                          : 'bg-[#12141A] border-white/25'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          active ? 'bg-amber-400' : 'bg-white/40'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}

              <button
                onClick={onOpenAddMedia}
                style={{ left: totalDuration * pxPerSec + 10 }}
                aria-label="Add photos or videos"
                className="absolute top-2 bottom-2 w-10 rounded-md border border-dashed border-white/25 hover:border-amber-400/70 bg-white/5 hover:bg-amber-500/10 flex items-center justify-center text-white/60 hover:text-amber-300 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Picture-in-Picture (PiP) Overlay Track (also accepts clips dragged down from main layer!) */}
            <div
              ref={pipTrackRef}
              style={{ height: overlayRowH }}
              className={`relative mt-1 rounded-sm transition-all ${
                dragClipInfo?.dropToPip
                  ? 'bg-cyan-500/25 ring-2 ring-cyan-400'
                  : 'bg-white/[0.02]'
              } ${trackStates.pipHidden ? 'opacity-35' : 'opacity-100'}`}
            >
              {dragClipInfo?.dropToPip ? (
                <div className="h-full px-2 flex items-center text-[10px] font-semibold text-cyan-200 pointer-events-none">
                  Drop here to move clip to PiP layer @{formatShortDuration(dragClipInfo.dropPipTime || 0)}
                </div>
              ) : pips.length === 0 ? (
                <div className="h-full px-2 flex items-center text-[10px] text-white/25">
                  PiP layers (drag clip down here)
                </div>
              ) : (
                pips.map((p) => {
                  const left = p.startTime * pxPerSec;
                  const w = Math.max(30, (p.endTime - p.startTime) * pxPerSec);
                  const selected = p.id === selectedPipId;
                  const selectThis = () => {
                    onSelectPip(p.id);
                    onSelectClip(null);
                    onSelectText(null);
                    onSelectSticker(null);
                    onSelectAudio(null);
                  };
                  return (
                    <div
                      key={p.id}
                      onPointerDown={(e) =>
                        startOverlayBarDrag(e, 'move', p.startTime, p.endTime, selectThis, (s, en) =>
                          onUpdatePipTime(p.id, s, en)
                        )
                      }
                      style={{ left, width: w }}
                      title="Drag to move PiP anywhere on timeline"
                      className={`absolute top-0.5 bottom-0.5 rounded px-2 flex items-center text-[10px] font-medium truncate cursor-grab active:cursor-grabbing touch-none transition-colors ${
                        selected
                          ? 'bg-cyan-500/45 ring-1 ring-cyan-300 text-white z-10'
                          : 'bg-cyan-500/18 ring-1 ring-cyan-400/30 text-cyan-100 hover:bg-cyan-500/30'
                      }`}
                    >
                      <span className="truncate pointer-events-none">PiP · {p.name}</span>
                      {selected && (
                        <>
                          <div
                            onPointerDown={(e) =>
                              startOverlayBarDrag(e, 'trim-left', p.startTime, p.endTime, selectThis, (s, en) =>
                                onUpdatePipTime(p.id, s, en)
                              )
                            }
                            className="absolute left-0 top-0 bottom-0 w-2 bg-cyan-300 rounded-l cursor-ew-resize"
                          />
                          <div
                            onPointerDown={(e) =>
                              startOverlayBarDrag(e, 'trim-right', p.startTime, p.endTime, selectThis, (s, en) =>
                                onUpdatePipTime(p.id, s, en)
                              )
                            }
                            className="absolute right-0 top-0 bottom-0 w-2 bg-cyan-300 rounded-r cursor-ew-resize"
                          />
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Text Overlay Track */}
            <div
              style={{ height: overlayRowH }}
              className={`relative mt-1 bg-white/[0.02] rounded-sm transition-opacity ${
                trackStates.textHidden ? 'opacity-35' : 'opacity-100'
              }`}
            >
              {project.texts.length === 0 ? (
                <div className="h-full px-2 flex items-center text-[10px] text-white/25">
                  Text overlays
                </div>
              ) : (
                project.texts.map((txt) => {
                  const left = txt.startTime * pxPerSec;
                  const w = Math.max(30, (txt.endTime - txt.startTime) * pxPerSec);
                  const selected = txt.id === selectedTextId;
                  const selectThis = () => {
                    onSelectText(txt.id);
                    onSelectClip(null);
                    onSelectSticker(null);
                    onSelectPip(null);
                    onSelectAudio(null);
                  };
                  return (
                    <div
                      key={txt.id}
                      onPointerDown={(e) =>
                        startOverlayBarDrag(e, 'move', txt.startTime, txt.endTime, selectThis, (s, en) =>
                          onUpdateTextTime(txt.id, s, en)
                        )
                      }
                      style={{ left, width: w }}
                      title="Drag to move text anywhere on timeline"
                      className={`absolute top-0.5 bottom-0.5 rounded px-2 flex items-center text-[10px] font-medium truncate cursor-grab active:cursor-grabbing touch-none transition-colors ${
                        selected
                          ? 'bg-sky-500/40 ring-1 ring-sky-300 text-white z-10'
                          : 'bg-sky-500/18 ring-1 ring-sky-400/30 text-sky-100 hover:bg-sky-500/28'
                      }`}
                    >
                      <span className="truncate pointer-events-none">{txt.text}</span>
                      {selected && (
                        <>
                          <div
                            onPointerDown={(e) =>
                              startOverlayBarDrag(e, 'trim-left', txt.startTime, txt.endTime, selectThis, (s, en) =>
                                onUpdateTextTime(txt.id, s, en)
                              )
                            }
                            className="absolute left-0 top-0 bottom-0 w-2 bg-sky-300 rounded-l cursor-ew-resize"
                          />
                          <div
                            onPointerDown={(e) =>
                              startOverlayBarDrag(e, 'trim-right', txt.startTime, txt.endTime, selectThis, (s, en) =>
                                onUpdateTextTime(txt.id, s, en)
                              )
                            }
                            className="absolute right-0 top-0 bottom-0 w-2 bg-sky-300 rounded-r cursor-ew-resize"
                          />
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Stickers Track */}
            <div
              style={{ height: overlayRowH }}
              className={`relative mt-1 bg-white/[0.02] rounded-sm transition-opacity ${
                trackStates.stickerHidden ? 'opacity-35' : 'opacity-100'
              }`}
            >
              {stickers.length === 0 ? (
                <div className="h-full px-2 flex items-center text-[10px] text-white/25">
                  Stickers
                </div>
              ) : (
                stickers.map((st) => {
                  const left = st.startTime * pxPerSec;
                  const w = Math.max(30, (st.endTime - st.startTime) * pxPerSec);
                  const selected = st.id === selectedStickerId;
                  const selectThis = () => {
                    onSelectSticker(st.id);
                    onSelectClip(null);
                    onSelectText(null);
                    onSelectPip(null);
                    onSelectAudio(null);
                  };
                  return (
                    <div
                      key={st.id}
                      onPointerDown={(e) =>
                        startOverlayBarDrag(e, 'move', st.startTime, st.endTime, selectThis, (s, en) =>
                          onUpdateStickerTime(st.id, s, en)
                        )
                      }
                      style={{ left, width: w }}
                      title="Drag to move sticker anywhere on timeline"
                      className={`absolute top-0.5 bottom-0.5 rounded px-2 flex items-center text-[10px] font-medium truncate cursor-grab active:cursor-grabbing touch-none transition-colors ${
                        selected
                          ? 'bg-fuchsia-500/45 ring-1 ring-fuchsia-300 text-white z-10'
                          : 'bg-fuchsia-500/18 ring-1 ring-fuchsia-400/30 text-fuchsia-100 hover:bg-fuchsia-500/28'
                      }`}
                    >
                      <span className="truncate pointer-events-none">
                        {st.kind === 'emoji' ? `${st.content} ${st.label}` : st.label}
                      </span>
                      {selected && (
                        <>
                          <div
                            onPointerDown={(e) =>
                              startOverlayBarDrag(e, 'trim-left', st.startTime, st.endTime, selectThis, (s, en) =>
                                onUpdateStickerTime(st.id, s, en)
                              )
                            }
                            className="absolute left-0 top-0 bottom-0 w-2 bg-fuchsia-300 rounded-l cursor-ew-resize"
                          />
                          <div
                            onPointerDown={(e) =>
                              startOverlayBarDrag(e, 'trim-right', st.startTime, st.endTime, selectThis, (s, en) =>
                                onUpdateStickerTime(st.id, s, en)
                              )
                            }
                            className="absolute right-0 top-0 bottom-0 w-2 bg-fuchsia-300 rounded-r cursor-ew-resize"
                          />
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Multi-Layer Audio Waveform Tracks (drag left/right to reorder, up/down across layers!) */}
            {Array.from({ length: audioLayerCount }).map((_, layerIdx) => {
              const layerClips = audioClips.filter((c) => (c.trackIndex ?? 0) === layerIdx);
              const isDropTarget = dragAudioTargetLayer === layerIdx;
              return (
                <div
                  key={layerIdx}
                  ref={(el) => {
                    audioRowRefs.current[layerIdx] = el;
                  }}
                  style={{ height: audioRowH }}
                  onClick={() => onOpenAudioLayer(layerIdx)}
                  className={`relative mt-1 rounded-sm overflow-hidden cursor-pointer transition-all ${
                    isDropTarget
                      ? 'bg-emerald-500/20 ring-2 ring-emerald-400'
                      : 'bg-white/[0.02] hover:bg-white/[0.04]'
                  }`}
                >
                  {layerClips.length === 0 ? (
                    <div className="h-full px-2 flex items-center text-[10px] text-white/30 hover:text-white/55 gap-1.5">
                      <Plus className="w-3 h-3" />
                      <span>
                        {isDropTarget
                          ? `Drop audio onto Layer A${layerIdx + 1}`
                          : layerIdx === 0
                            ? 'Add audio file(s) or drop here'
                            : `Add audio to layer A${layerIdx + 1}`}
                      </span>
                    </div>
                  ) : (
                    layerClips.map((clip) => {
                      const offset = Math.max(0, clip.startOffset || 0);
                      const dur = clip.loop
                        ? Math.max(0.5, totalDuration - offset)
                        : getAudioClipTimelineDuration(clip);
                      const clipPx = Math.max(38, dur * pxPerSec);
                      const isSel = clip.id === selectedAudioId;
                      const barCount = Math.min(140, Math.max(12, Math.floor(clipPx / 6)));
                      const peaks = clip.peaks && clip.peaks.length > 0 ? clip.peaks : [0.4];
                      return (
                        <div
                          key={clip.id}
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => startAudioDrag(e, clip.id, layerIdx, offset)}
                          style={{
                            left: offset * pxPerSec,
                            width: clipPx,
                          }}
                          title="Drag left/right to reorder or up/down to move to another audio layer"
                          className={`absolute top-0 bottom-0 rounded border flex items-center overflow-hidden cursor-grab active:cursor-grabbing touch-none transition-colors ${
                            clip.muted || trackStates.audioMuted
                              ? 'bg-white/5 border-white/15 opacity-45'
                              : isSel
                                ? 'bg-emerald-500/30 border-emerald-300 ring-1 ring-emerald-300/70 z-10'
                                : 'bg-emerald-500/14 border-emerald-400/35 hover:bg-emerald-500/22'
                          }`}
                        >
                          <div className="absolute inset-0 flex items-center justify-between gap-px px-1 opacity-70 pointer-events-none">
                            {Array.from({ length: barCount }).map((_, i) => {
                              const peak = peaks[i % peaks.length] ?? 0.4;
                              return (
                                <div
                                  key={i}
                                  className="w-[2px] rounded-full bg-emerald-400/80 shrink-0"
                                  style={{ height: `${Math.round(18 + peak * 72)}%` }}
                                />
                              );
                            })}
                          </div>
                          <span className="relative z-10 px-2 text-[10px] font-medium text-emerald-100 truncate drop-shadow pointer-events-none">
                            {clip.name}
                            {offset > 0.1 ? ` @${formatShortDuration(offset)}` : ''}
                            {(clip.playbackRate ?? 1) !== 1 ? ` · ${clip.playbackRate}x` : ''}
                            {clip.muted || trackStates.audioMuted ? ' (Silent)' : ''}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
            <button
              ref={newAudioLayerBtnRef}
              type="button"
              onClick={onAddAudioLayer}
              className={`mt-1 h-5 px-2.5 rounded-sm border border-dashed text-[10px] flex items-center gap-1 transition-all ${
                dragAudioTargetLayer !== null && dragAudioTargetLayer >= audioLayerCount
                  ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-300'
                  : 'border-emerald-400/30 hover:border-emerald-300 bg-emerald-500/[0.04] hover:bg-emerald-500/10 text-emerald-300/85 hover:text-emerald-200'
              }`}
            >
              <Plus className="w-3 h-3" />
              <span>
                {dragAudioTargetLayer !== null && dragAudioTargetLayer >= audioLayerCount
                  ? `Drop to create Layer A${audioLayerCount + 1}`
                  : 'Add Audio Layer'}
              </span>
            </button>

            {/* Big, Easy-to-Touch Yellow Seek Bar / Playhead */}
            <div
              onPointerDown={beginScrub}
              onPointerMove={moveScrub}
              onPointerUp={endScrub}
              onPointerCancel={endScrub}
              style={{ left: currentTime * pxPerSec - 20 }}
              title="Drag to seek"
              className="absolute top-0 bottom-0 z-30 w-[40px] flex justify-center cursor-ew-resize touch-none"
            >
              <div className="w-[2.5px] h-full bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.7)] pointer-events-none" />
              <div className="absolute top-0.5 w-7 h-7 rounded-full bg-amber-400 border-2 border-[#090A0D] shadow-lg flex items-center justify-center gap-[2px] pointer-events-none">
                <div className="w-[2px] h-3 rounded-full bg-[#090A0D]/70" />
                <div className="w-[2px] h-3 rounded-full bg-[#090A0D]/70" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
