import React, { useEffect, useRef, useState } from 'react';
import { Upload, Trash2, MoveDiagonal2, Crop, RotateCcw } from 'lucide-react';
import {
  getTimelineOffsets,
  renderProjectFrame,
  type LayerHitBox,
  type LoadedMediaMap,
} from '../lib/renderer';
import { ASPECT_RATIOS } from '../lib/presets';
import type { ProjectState } from '../types/editor';

interface MonitorCanvasProps {
  project: ProjectState;
  mediaRef: React.MutableRefObject<LoadedMediaMap>;
  currentTimeRef: React.MutableRefObject<number>;
  currentTime: number;
  isPlaying: boolean;
  mediaVersion: number;
  selectedClipId: string | null;
  selectedTextId: string | null;
  selectedStickerId: string | null;
  selectedPipId: string | null;
  onSelectLayer: (layer: { type: 'clip' | 'text' | 'sticker' | 'pip'; id: string }) => void;
  onMoveClip: (id: string, offsetX: number, offsetY: number) => void;
  onResizeClip: (id: string, scale: number) => void;
  onResetClipTransform: (id: string) => void;
  onMoveText: (id: string, x: number, y: number) => void;
  onResizeText: (id: string, fontSize: number) => void;
  onMoveSticker: (id: string, x: number, y: number) => void;
  onResizeSticker: (id: string, size: number) => void;
  onMovePip: (id: string, x: number, y: number) => void;
  onResizePip: (id: string, size: number) => void;
  onDeleteSelected: () => void;
  onOpenCropActive: () => void;
  onTogglePlay: () => void;
  onFilesDropped: (files: FileList) => void;
}

export const MonitorCanvas: React.FC<MonitorCanvasProps> = ({
  project,
  mediaRef,
  currentTimeRef,
  currentTime,
  isPlaying,
  mediaVersion,
  selectedClipId,
  selectedTextId,
  selectedStickerId,
  selectedPipId,
  onSelectLayer,
  onMoveClip,
  onResizeClip,
  onResetClipTransform,
  onMoveText,
  onResizeText,
  onMoveSticker,
  onResizeSticker,
  onMovePip,
  onResizePip,
  onDeleteSelected,
  onOpenCropActive,
  onTogglePlay,
  onFilesDropped,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitBoxesRef = useRef<LayerHitBox[]>([]);
  const previewVideoCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 320, h: 568 });

  useEffect(() => {
    const cache = previewVideoCacheRef.current;
    return () => {
      cache.clear();
    };
  }, []);
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedBox, setSelectedBox] = useState<LayerHitBox | null>(null);

  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    type: 'clip' | 'text' | 'sticker' | 'pip';
    id: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    startSize: number;
  } | null>(null);

  const spec = ASPECT_RATIOS.find((a) => a.id === project.aspectRatio) || ASPECT_RATIOS[0];

  // Fit monitor precisely inside available container while preserving exact aspect ratio
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const padX = 24;
      const padY = 14;
      const availW = Math.max(120, rect.width - padX);
      const availH = Math.max(120, rect.height - padY);
      const ratio = spec.width / spec.height;
      let w = availW;
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      setBoxSize({ w: Math.round(w), h: Math.round(h) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [spec.width, spec.height]);

  // Draw on state changes when paused/scrubbing and collect hitboxes for direct tap/drag
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(2, Math.round(boxSize.w * dpr));
    const targetH = Math.max(2, Math.round(boxSize.h * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const boxes: LayerHitBox[] = [];
    renderProjectFrame(
      ctx,
      project,
      mediaRef.current,
      currentTime,
      targetW,
      targetH,
      boxes,
      previewVideoCacheRef.current
    );
    hitBoxesRef.current = boxes;

    if (!isPlaying) {
      if (selectedTextId) {
        setSelectedBox(boxes.find((b) => b.type === 'text' && b.id === selectedTextId) || null);
      } else if (selectedStickerId) {
        setSelectedBox(boxes.find((b) => b.type === 'sticker' && b.id === selectedStickerId) || null);
      } else if (selectedPipId) {
        setSelectedBox(boxes.find((b) => b.type === 'pip' && b.id === selectedPipId) || null);
      } else if (selectedClipId) {
        setSelectedBox(boxes.find((b) => b.type === 'clip' && b.id === selectedClipId) || null);
      } else {
        setSelectedBox(null);
      }
    } else {
      setSelectedBox(null);
    }
  }, [
    project,
    currentTime,
    boxSize.w,
    boxSize.h,
    mediaVersion,
    mediaRef,
    isPlaying,
    selectedClipId,
    selectedTextId,
    selectedStickerId,
    selectedPipId,
  ]);

  // Smooth 60fps render loop while playing
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const boxes: LayerHitBox[] = [];
          renderProjectFrame(
            ctx,
            project,
            mediaRef.current,
            currentTimeRef.current,
            canvas.width,
            canvas.height,
            boxes,
            previewVideoCacheRef.current
          );
          hitBoxesRef.current = boxes;
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, project, mediaRef, currentTimeRef]);

  const startLayerDrag = (
    e: React.PointerEvent,
    type: 'clip' | 'text' | 'sticker' | 'pip',
    id: string,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    if (type === 'clip') {
      const c = project.clips.find((x) => x.id === id);
      if (!c) return;
      dragStateRef.current = {
        mode,
        type,
        id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: c.offsetX ?? 0,
        startY: c.offsetY ?? 0,
        startSize: c.scale ?? 1,
      };
    } else if (type === 'text') {
      const t = project.texts.find((x) => x.id === id);
      if (!t) return;
      dragStateRef.current = {
        mode,
        type,
        id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: t.x,
        startY: t.y,
        startSize: t.fontSize,
      };
    } else if (type === 'sticker') {
      const s = (project.stickers || []).find((x) => x.id === id);
      if (!s) return;
      dragStateRef.current = {
        mode,
        type,
        id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: s.x,
        startY: s.y,
        startSize: s.size,
      };
    } else {
      const p = (project.pips || []).find((x) => x.id === id);
      if (!p) return;
      dragStateRef.current = {
        mode,
        type,
        id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: p.x,
        startY: p.y,
        startSize: p.size,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const frame = frameRef.current;
    if (!drag || !frame) return;
    e.preventDefault();
    const rect = frame.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startClientX) / Math.max(1, rect.width)) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / Math.max(1, rect.height)) * 100;

    if (drag.mode === 'move') {
      if (drag.type === 'clip') {
        const nx = Math.max(-95, Math.min(95, drag.startX + dxPct));
        const ny = Math.max(-95, Math.min(95, drag.startY + dyPct));
        onMoveClip(drag.id, Number(nx.toFixed(1)), Number(ny.toFixed(1)));
      } else {
        const nx = Math.max(-5, Math.min(105, drag.startX + dxPct));
        const ny = Math.max(-5, Math.min(105, drag.startY + dyPct));
        if (drag.type === 'text') {
          onMoveText(drag.id, Number(nx.toFixed(1)), Number(ny.toFixed(1)));
        } else if (drag.type === 'sticker') {
          onMoveSticker(drag.id, Number(nx.toFixed(1)), Number(ny.toFixed(1)));
        } else {
          onMovePip(drag.id, Number(nx.toFixed(1)), Number(ny.toFixed(1)));
        }
      }
    } else {
      const delta = ((e.clientX - drag.startClientX) + (e.clientY - drag.startClientY)) / 2;
      if (drag.type === 'clip') {
        const nextScale = Math.max(0.25, Math.min(3, Number((drag.startSize + delta * 0.006).toFixed(2))));
        onResizeClip(drag.id, nextScale);
      } else if (drag.type === 'text') {
        const nextFont = Math.max(20, Math.min(140, Math.round(drag.startSize + delta * 0.45)));
        onResizeText(drag.id, nextFont);
      } else if (drag.type === 'sticker') {
        const nextSize = Math.max(8, Math.min(65, Number((drag.startSize + delta * 0.16).toFixed(1))));
        onResizeSticker(drag.id, nextSize);
      } else {
        const nextSize = Math.max(12, Math.min(100, Number((drag.startSize + delta * 0.25).toFixed(1))));
        onResizePip(drag.id, nextSize);
      }
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  // Direct on-screen tap hit testing (Text > Sticker > PiP > Active Video/Photo Clip)
  const handleFramePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const fy = (e.clientY - rect.top) / Math.max(1, rect.height);

    // Search top-most overlay layers first (excluding main clip so overlays always win taps!)
    const pad = 0.035;
    const boxes = hitBoxesRef.current;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (b.type === 'clip') continue;
      if (fx >= b.x - pad && fx <= b.x + b.w + pad && fy >= b.y - pad && fy <= b.y + b.h + pad) {
        onSelectLayer({ type: b.type, id: b.id });
        startLayerDrag(e, b.type, b.id, 'move');
        return;
      }
    }

    // No overlay hit — select active photo/video clip and allow dragging it anywhere right away!
    const slots = getTimelineOffsets(project.clips);
    const activeSlot = slots.find((s) => currentTimeRef.current >= s.start && currentTimeRef.current < s.end) || slots[0];
    if (activeSlot) {
      onSelectLayer({ type: 'clip', id: activeSlot.clip.id });
      startLayerDrag(e, 'clip', activeSlot.clip.id, 'move');
    }
  };

  const handleFrameDoubleClick = () => {
    onTogglePlay();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(e.dataTransfer.files);
    }
  };

  return (
    <div
      ref={containerRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#090A0D] overflow-hidden select-none"
    >
      <div
        ref={frameRef}
        onPointerDown={handleFramePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleFrameDoubleClick}
        style={{ width: boxSize.w, height: boxSize.h }}
        className="relative rounded-md overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/10 touch-none cursor-pointer"
      >
        <canvas ref={canvasRef} className="w-full h-full block bg-[#090A0D]" />

        {/* On-Screen Direct Selection Box for Clips, PiP, Text & Stickers */}
        {!isPlaying && selectedBox && (
          <div
            onPointerDown={(e) => startLayerDrag(e, selectedBox.type, selectedBox.id, 'move')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              left: `${Math.max(1, Math.min(92, selectedBox.x * 100))}%`,
              top: `${Math.max(1, Math.min(92, selectedBox.y * 100))}%`,
              width: `${Math.max(8, Math.min(98, selectedBox.w * 100))}%`,
              height: `${Math.max(6, Math.min(98, selectedBox.h * 100))}%`,
            }}
            className={`absolute rounded-md cursor-move touch-none z-20 ${
              selectedBox.type === 'clip'
                ? 'border border-dashed border-amber-400/75'
                : 'border-2 border-amber-400 shadow-[0_0_0_1px_rgba(0,0,0,0.65)]'
            }`}
          >
            {/* Quick Delete Button (for overlays only so users don't accidentally delete main clip while dragging) */}
            {selectedBox.type !== 'clip' && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSelected();
                }}
                aria-label="Delete selected layer"
                className="absolute -top-3.5 -right-3.5 w-7 h-7 rounded-full bg-red-500 hover:bg-red-400 text-white border border-black shadow-md flex items-center justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Quick Corner Resize Handle (bottom-right) */}
            <div
              onPointerDown={(e) => startLayerDrag(e, selectedBox.type, selectedBox.id, 'resize')}
              title="Drag to resize"
              className={`absolute w-7 h-7 rounded-full bg-amber-400 text-[#090A0D] border-2 border-[#090A0D] shadow-md flex items-center justify-center cursor-nwse-resize touch-none ${
                selectedBox.type === 'clip' ? 'bottom-1.5 right-1.5' : '-bottom-3.5 -right-3.5'
              }`}
            >
              <MoveDiagonal2 className="w-3.5 h-3.5" />
            </div>
          </div>
        )}

        {/* Quick Clip Reset Position + On-Screen Crop Buttons */}
        {!isPlaying && project.clips.length > 0 && (!selectedBox || selectedBox.type === 'clip') && (
          <div className="absolute bottom-2 left-2 flex items-center gap-1.5 z-30">
            {selectedClipId &&
              (() => {
                const c = project.clips.find((x) => x.id === selectedClipId);
                const isMoved = c && ((c.offsetX ?? 0) !== 0 || (c.offsetY ?? 0) !== 0 || (c.scale ?? 1) !== 1);
                if (!isMoved) return null;
                return (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onResetClipTransform(c.id);
                    }}
                    title="Reset photo/video position & zoom"
                    className="px-2.5 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 backdrop-blur-sm border border-amber-400/50 text-[11px] font-medium text-amber-300 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Center</span>
                  </button>
                );
              })()}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenCropActive();
              }}
              title="Crop on screen"
              className="px-2.5 py-1.5 rounded-lg bg-black/65 hover:bg-black/85 backdrop-blur-sm border border-white/15 text-[11px] font-medium text-white/90 flex items-center gap-1.5"
            >
              <Crop className="w-3.5 h-3.5 text-amber-400" />
              <span>Crop</span>
            </button>
          </div>
        )}
      </div>

      {isDragOver && (
        <div className="pointer-events-none absolute inset-4 rounded-xl border-2 border-dashed border-amber-400 bg-amber-500/10 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-amber-200">
          <Upload className="w-8 h-8" />
          <p className="text-sm font-medium">Drop photos or videos to add to slideshow</p>
        </div>
      )}
    </div>
  );
};
