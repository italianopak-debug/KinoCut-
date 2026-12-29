import React, { useEffect, useState } from 'react';
import { X, RotateCcw, Check } from 'lucide-react';
import type { CropRect, MediaClip } from '../types/editor';

interface CropModalProps {
  clip: MediaClip | null;
  onClose: () => void;
  onApply: (crop: CropRect) => void;
}

const DEFAULT_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };

export const CropModal: React.FC<CropModalProps> = ({ clip, onClose, onApply }) => {
  const [crop, setCrop] = useState<CropRect>(DEFAULT_CROP);
  const [naturalAspect, setNaturalAspect] = useState(16 / 9);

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

  const setLeft = (val: number) => {
    const x = Math.max(0, Math.min(crop.x + crop.width - 0.12, val));
    setCrop({ ...crop, x, width: crop.x + crop.width - x });
  };

  const setRight = (val: number) => {
    const right = Math.max(crop.x + 0.12, Math.min(1, val));
    setCrop({ ...crop, width: right - crop.x });
  };

  const setTop = (val: number) => {
    const y = Math.max(0, Math.min(crop.y + crop.height - 0.12, val));
    setCrop({ ...crop, y, height: crop.y + crop.height - y });
  };

  const setBottom = (val: number) => {
    const bottom = Math.max(crop.y + 0.12, Math.min(1, val));
    setCrop({ ...crop, height: bottom - crop.y });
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
      x: Number(((1 - width) / 2).toFixed(3)),
      y: Number(((1 - height) / 2).toFixed(3)),
      width: Number(width.toFixed(3)),
      height: Number(height.toFixed(3)),
    });
  };

  const rightFrac = crop.x + crop.width;
  const bottomFrac = crop.y + crop.height;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#12141A] border border-white/12 shadow-2xl overflow-hidden animate-sheet-up pb-safe">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
          <div>
            <h2 className="text-base font-semibold text-white">Crop {clip.kind === 'video' ? 'Video' : 'Photo'}</h2>
            <p className="text-xs text-white/45 truncate max-w-[240px]">{clip.name}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close crop tool"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg flex items-center justify-center text-white/65 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[82dvh] overflow-y-auto studio-scroll">
          {/* Interactive Crop Frame Preview */}
          <div className="relative w-full h-56 sm:h-64 rounded-xl bg-black border border-white/10 overflow-hidden flex items-center justify-center">
            <div className="relative max-w-full max-h-full" style={{ aspectRatio: naturalAspect }}>
              {clip.kind === 'image' ? (
                <img
                  src={clip.src}
                  alt={clip.name}
                  className="max-h-56 sm:max-h-64 w-auto h-auto block select-none"
                />
              ) : (
                <video
                  src={clip.src}
                  muted
                  playsInline
                  className="max-h-56 sm:max-h-64 w-auto h-auto block select-none"
                />
              )}

              {/* Darkened outer mask outside crop rectangle */}
              <div
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.width * 100}%`,
                  height: `${crop.height * 100}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.65)',
                }}
                className="absolute border-2 border-amber-400 pointer-events-none"
              >
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35">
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

          {/* Edge Sliders for effortless touch cropping on Android */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="flex justify-between text-white/65 mb-1">
                <span>Left</span>
                <span className="font-mono-tabular">{Math.round(crop.x * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.01}
                value={crop.x}
                onChange={(e) => setLeft(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-white/65 mb-1">
                <span>Right</span>
                <span className="font-mono-tabular">{Math.round((1 - rightFrac) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.01}
                value={rightFrac}
                onChange={(e) => setRight(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-white/65 mb-1">
                <span>Top</span>
                <span className="font-mono-tabular">{Math.round(crop.y * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.01}
                value={crop.y}
                onChange={(e) => setTop(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-white/65 mb-1">
                <span>Bottom</span>
                <span className="font-mono-tabular">{Math.round((1 - bottomFrac) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.01}
                value={bottomFrac}
                onChange={(e) => setBottom(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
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
