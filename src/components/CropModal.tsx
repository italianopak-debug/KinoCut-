import React, { useEffect, useRef, useState } from 'react';
import { X, RotateCcw, Check } from 'lucide-react';
import type { CropRect, MediaClip } from '../types/editor';

interface CropModalProps {
  clip: MediaClip | null;
  onClose: () => void;
  onApply: (crop: CropRect) => void;
}

type DragMode = 'move' | 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r';

const DEFAULT_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };
const MIN_SIZE = 0.12;

export const CropModal: React.FC<CropModalProps> = ({ clip, onClose, onApply }) => {
  const [crop, setCrop] = useState<CropRect>(DEFAULT_CROP);
  const [naturalAspect, setNaturalAspect] = useState(16 / 9);
  const mediaBoxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);

  useEffect(() => {
    if (!clip) return;
    setCrop(clip.crop || DEFAULT_CROP);
    if (clip.kind === 'image' && clip.src) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalHeight > 0) setNaturalAspect(img.naturalWidth / img.naturalHeight);
      };
      img.src = clip.src;
    } else if (clip.kind === 'video' && clip.src) {
      const v = document.createElement('video');
      v.onloadedmetadata = () => {
        if (v.videoHeight > 0) setNaturalAspect(v.videoWidth / v.videoHeight);
      };
      v.src = clip.src;
    }
  }, [clip]);

  if (!clip) return null;

  const beginDrag = (e: React.PointerEvent, mode: DragMode) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const onDragMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const box = mediaBoxRef.current;
    if (!drag || !box) return;
    e.preventDefault();

    const rect = box.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / Math.max(1, rect.width);
    const dy = (e.clientY - drag.startY) / Math.max(1, rect.height);
    const s = drag.startCrop;
    let x = s.x;
    let y = s.y;
    let w = s.width;
    let h = s.height;

    const right = s.x + s.width;
    const bottom = s.y + s.height;

    switch (drag.mode) {
      case 'move':
        x = Math.max(0, Math.min(1 - w, s.x + dx));
        y = Math.max(0, Math.min(1 - h, s.y + dy));
        break;
      case 'tl':
        x = Math.max(0, Math.min(right - MIN_SIZE, s.x + dx));
        y = Math.max(0, Math.min(bottom - MIN_SIZE, s.y + dy));
        w = right - x;
        h = bottom - y;
        break;
      case 'tr':
        w = Math.max(MIN_SIZE, Math.min(1 - s.x, s.width + dx));
        y = Math.max(0, Math.min(bottom - MIN_SIZE, s.y + dy));
        h = bottom - y;
        break;
      case 'bl':
        x = Math.max(0, Math.min(right - MIN_SIZE, s.x + dx));
        w = right - x;
        h = Math.max(MIN_SIZE, Math.min(1 - s.y, s.height + dy));
        break;
      case 'br':
        w = Math.max(MIN_SIZE, Math.min(1 - s.x, s.width + dx));
        h = Math.max(MIN_SIZE, Math.min(1 - s.y, s.height + dy));
        break;
      case 'l':
        x = Math.max(0, Math.min(right - MIN_SIZE, s.x + dx));
        w = right - x;
        break;
      case 'r':
        w = Math.max(MIN_SIZE, Math.min(1 - s.x, s.width + dx));
        break;
      case 't':
        y = Math.max(0, Math.min(bottom - MIN_SIZE, s.y + dy));
        h = bottom - y;
        break;
      case 'b':
        h = Math.max(MIN_SIZE, Math.min(1 - s.y, s.height + dy));
        break;
    }

    setCrop({
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      width: Number(w.toFixed(4)),
      height: Number(h.toFixed(4)),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const applyPresetRatio = (targetAspect: number | null) => {
    if (!targetAspect) {
      setCrop(DEFAULT_CROP);
      return;
    }
    const ratio = targetAspect / naturalAspect;
    let width = 1;
    let height = 1;
    if (ratio < 1) {
      width = ratio;
      height = 1;
    } else {
      width = 1;
      height = 1 / ratio;
    }
    setCrop({
      x: Number(((1 - width) / 2).toFixed(4)),
      y: Number(((1 - height) / 2).toFixed(4)),
      width: Number(width.toFixed(4)),
      height: Number(height.toFixed(4)),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/90 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#12141A] border border-white/12 shadow-2xl overflow-hidden animate-sheet-up pb-safe">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
          <div>
            <h2 className="text-base font-semibold text-white">
              Crop {clip.kind === 'video' ? 'Video' : 'Photo'}
            </h2>
            <p className="text-xs text-white/50">Drag corners or edges directly on screen</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close crop tool"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg flex items-center justify-center text-white/65 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Interactive Direct-Touch Crop Canvas */}
          <div className="relative w-full h-[50dvh] sm:h-[360px] rounded-xl bg-black border border-white/10 overflow-hidden flex items-center justify-center p-4 touch-none select-none">
            <div
              ref={mediaBoxRef}
              style={{ aspectRatio: naturalAspect }}
              className="relative max-w-full max-h-full"
            >
              {clip.kind === 'image' ? (
                <img
                  src={clip.src}
                  alt={clip.name}
                  draggable={false}
                  className="max-h-[calc(50dvh-2rem)] sm:max-h-[328px] w-auto h-auto block select-none pointer-events-none"
                />
              ) : (
                <video
                  src={clip.src}
                  muted
                  playsInline
                  className="max-h-[calc(50dvh-2rem)] sm:max-h-[328px] w-auto h-auto block select-none pointer-events-none"
                />
              )}

              {/* Direct draggable crop frame */}
              <div
                onPointerDown={(e) => beginDrag(e, 'move')}
                onPointerMove={onDragMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.width * 100}%`,
                  height: `${crop.height * 100}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.68)',
                }}
                className="absolute border-2 border-amber-400 cursor-move touch-none"
              >
                {/* Rule-of-thirds grid */}
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-40 pointer-events-none">
                  <div className="border-r border-b border-white" />
                  <div className="border-r border-b border-white" />
                  <div className="border-b border-white" />
                  <div className="border-r border-b border-white" />
                  <div className="border-r border-b border-white" />
                  <div className="border-b border-white" />
                  <div className="border-r border-white" />
                  <div className="border-r border-white" />
                  <div />
                </div>

                {/* Edge Drag Handles (big touch targets) */}
                <div
                  onPointerDown={(e) => beginDrag(e, 't')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -top-3 left-4 right-4 h-6 cursor-ns-resize flex items-center justify-center touch-none"
                >
                  <div className="w-10 h-1.5 rounded-full bg-amber-400 shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginDrag(e, 'b')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -bottom-3 left-4 right-4 h-6 cursor-ns-resize flex items-center justify-center touch-none"
                >
                  <div className="w-10 h-1.5 rounded-full bg-amber-400 shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginDrag(e, 'l')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -left-3 top-4 bottom-4 w-6 cursor-ew-resize flex items-center justify-center touch-none"
                >
                  <div className="h-10 w-1.5 rounded-full bg-amber-400 shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginDrag(e, 'r')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -right-3 top-4 bottom-4 w-6 cursor-ew-resize flex items-center justify-center touch-none"
                >
                  <div className="h-10 w-1.5 rounded-full bg-amber-400 shadow" />
                </div>

                {/* 4 Big Corner Handles */}
                <div
                  onPointerDown={(e) => beginDrag(e, 'tl')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -top-4 -left-4 w-8 h-8 flex items-center justify-center cursor-nwse-resize touch-none"
                >
                  <div className="w-4 h-4 rounded-sm bg-amber-400 border-2 border-[#090A0D] shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginDrag(e, 'tr')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -top-4 -right-4 w-8 h-8 flex items-center justify-center cursor-nesw-resize touch-none"
                >
                  <div className="w-4 h-4 rounded-sm bg-amber-400 border-2 border-[#090A0D] shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginDrag(e, 'bl')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -bottom-4 -left-4 w-8 h-8 flex items-center justify-center cursor-nesw-resize touch-none"
                >
                  <div className="w-4 h-4 rounded-sm bg-amber-400 border-2 border-[#090A0D] shadow" />
                </div>
                <div
                  onPointerDown={(e) => beginDrag(e, 'br')}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -bottom-4 -right-4 w-8 h-8 flex items-center justify-center cursor-nwse-resize touch-none"
                >
                  <div className="w-4 h-4 rounded-sm bg-amber-400 border-2 border-[#090A0D] shadow" />
                </div>
              </div>
            </div>
          </div>

          {/* Preset Aspect Buttons */}
          <div className="grid grid-cols-5 gap-1.5">
            {[
              { label: 'Free', ratio: null },
              { label: '9:16', ratio: 9 / 16 },
              { label: '16:9', ratio: 16 / 9 },
              { label: '1:1', ratio: 1 },
              { label: '4:5', ratio: 4 / 5 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPresetRatio(p.ratio)}
                className="min-h-[38px] rounded-lg bg-[#191C24] hover:bg-white/12 border border-white/10 text-xs font-mono-tabular text-white/85"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setCrop(DEFAULT_CROP)}
              className="min-h-[46px] rounded-xl bg-white/8 hover:bg-white/14 text-sm font-medium text-white flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(crop);
                onClose();
              }}
              className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-sm font-semibold text-[#090A0D] flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Apply Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
