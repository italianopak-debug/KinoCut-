import React, { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { renderProjectFrame, type LoadedMediaMap } from '../lib/renderer';
import { ASPECT_RATIOS } from '../lib/presets';
import type { ProjectState } from '../types/editor';

interface MonitorCanvasProps {
  project: ProjectState;
  mediaRef: React.MutableRefObject<LoadedMediaMap>;
  currentTimeRef: React.MutableRefObject<number>;
  currentTime: number;
  isPlaying: boolean;
  mediaVersion: number;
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
  onTogglePlay,
  onFilesDropped,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 320, h: 568 });
  const [isDragOver, setIsDragOver] = useState(false);

  const spec = ASPECT_RATIOS.find((a) => a.id === project.aspectRatio) || ASPECT_RATIOS[0];

  // Fit monitor precisely inside available container while preserving exact aspect ratio
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const padX = 24;
      const padY = 16;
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

  // Draw on state changes when paused/scrubbing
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
    renderProjectFrame(ctx, project, mediaRef.current, currentTime, targetW, targetH);
  }, [project, currentTime, boxSize.w, boxSize.h, mediaVersion, mediaRef]);

  // Smooth 60fps render loop while playing
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderProjectFrame(
            ctx,
            project,
            mediaRef.current,
            currentTimeRef.current,
            canvas.width,
            canvas.height
          );
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, project, mediaRef, currentTimeRef]);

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
        onClick={onTogglePlay}
        role="button"
        tabIndex={0}
        aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTogglePlay();
          }
        }}
        style={{ width: boxSize.w, height: boxSize.h }}
        className="relative rounded-md overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full block bg-[#090A0D]"
        />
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
