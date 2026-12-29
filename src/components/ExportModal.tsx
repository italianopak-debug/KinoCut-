import React, { useEffect, useRef, useState } from 'react';
import { Download, X, CheckCircle2, AlertCircle, Film } from 'lucide-react';
import { exportProjectVideo, type ExportProgress } from '../lib/exporter';
import { RESOLUTION_OPTIONS, getOutputDimensions } from '../lib/presets';
import { formatMMSS } from '../lib/time';
import { getTotalDuration } from '../lib/renderer';
import type { ExportSettings, ProjectState } from '../types/editor';

interface ExportModalProps {
  open: boolean;
  project: ProjectState;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, project, onClose }) => {
  const [settings, setSettings] = useState<ExportSettings>({
    resolution: '4k',
    fps: 30,
    format: 'auto',
  });
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      if (progress?.url) {
        URL.revokeObjectURL(progress.url);
      }
      setProgress(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const dims = getOutputDimensions(project.aspectRatio, settings.resolution);
  const totalSec = getTotalDuration(project.clips);
  const isBusy =
    progress?.phase === 'preparing' ||
    progress?.phase === 'rendering' ||
    progress?.phase === 'finalizing';

  const handleStart = async () => {
    if (progress?.url) URL.revokeObjectURL(progress.url);
    const controller = new AbortController();
    abortRef.current = controller;
    await exportProjectVideo(project, settings, controller.signal, (info) => {
      setProgress(info);
    });
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleDownload = () => {
    if (!progress?.url) return;
    const safeName = project.name.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase() || 'kinocut-video';
    const a = document.createElement('a');
    a.href = progress.url;
    a.download = `${safeName}-${project.aspectRatio.replace(':', 'x')}-${settings.resolution}.${progress.extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#12141A] border border-white/10 shadow-2xl overflow-hidden animate-sheet-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div>
            <h2 className="text-base font-semibold text-white">Export Video</h2>
            <p className="text-xs text-white/50 mt-0.5 font-mono-tabular">
              {project.aspectRatio} · {dims.width} × {dims.height} · {formatMMSS(totalSec)}
            </p>
          </div>
          <button
            onClick={isBusy ? handleCancel : onClose}
            aria-label="Close export modal"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/8 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto studio-scroll">
          {!progress || progress.phase === 'cancelled' || progress.phase === 'error' ? (
            <>
              {progress?.phase === 'error' && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-500/12 border border-red-500/25 text-red-200 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{progress.message || 'Export failed. Try lowering resolution to 1080p.'}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-white/75">Resolution</span>
                  <span className="text-xs text-amber-400 font-mono-tabular">
                    {dims.width} × {dims.height}px
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {RESOLUTION_OPTIONS.map((opt) => {
                    const active = settings.resolution === opt.id;
                    const optDims = getOutputDimensions(project.aspectRatio, opt.id);
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setSettings((s) => ({ ...s, resolution: opt.id }))}
                        className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors min-h-[56px] ${
                          active
                            ? 'bg-amber-500/14 border-amber-500/70 text-white'
                            : 'bg-[#191C24] border-white/8 text-white/75 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{opt.label}</span>
                        </div>
                        <div className="text-[11px] text-white/45 mt-0.5 font-mono-tabular">
                          {optDims.width}×{optDims.height} · {opt.tag}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-medium text-white/75 mb-2">Frame Rate</span>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#191C24] border border-white/8">
                    {([24, 30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        onClick={() => setSettings((s) => ({ ...s, fps }))}
                        className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors font-mono-tabular ${
                          settings.fps === fps
                            ? 'bg-amber-500 text-[#090A0D]'
                            : 'text-white/65 hover:text-white'
                        }`}
                      >
                        {fps} fps
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-white/75 mb-2">Format</span>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#191C24] border border-white/8">
                    {([
                      { id: 'auto', label: 'Auto' },
                      { id: 'mp4', label: 'MP4' },
                      { id: 'webm', label: 'WebM' },
                    ] as const).map((fmt) => (
                      <button
                        key={fmt.id}
                        onClick={() => setSettings((s) => ({ ...s, format: fmt.id }))}
                        className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                          settings.format === fmt.id
                            ? 'bg-amber-500 text-[#090A0D]'
                            : 'text-white/65 hover:text-white'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-xs text-white/45 leading-relaxed">
                Video renders directly on your device in real time at {dims.width}×{dims.height}px with all Pan &amp; Zoom motion, transitions, filters, text, and audio mixed in. Keep this tab open until export completes.
              </p>

              <button
                onClick={handleStart}
                disabled={project.clips.length === 0}
                className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#090A0D] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Film className="w-4 h-4" />
                Render {settings.resolution.toUpperCase()} Video
              </button>
            </>
          ) : isBusy ? (
            <div className="py-4 space-y-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-white font-medium">
                  {progress.phase === 'preparing'
                    ? 'Preparing frames…'
                    : progress.phase === 'finalizing'
                    ? 'Finalizing file…'
                    : `Rendering ${settings.resolution.toUpperCase()}…`}
                </span>
                <span className="font-mono-tabular text-amber-400 font-semibold">
                  {Math.round(progress.progress * 100)}%
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-[width] duration-150"
                  style={{ width: `${Math.max(2, Math.round(progress.progress * 100))}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-white/50 font-mono-tabular">
                <span>
                  {formatMMSS(progress.currentTime)} / {formatMMSS(progress.totalTime)}
                </span>
                <span>
                  {progress.width}×{progress.height} · {progress.extension.toUpperCase()}
                </span>
              </div>

              <button
                onClick={handleCancel}
                className="w-full min-h-[44px] rounded-lg bg-white/8 hover:bg-white/14 text-white text-sm font-medium transition-colors"
              >
                Cancel Export
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-400 text-sm font-medium">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  Export complete · {progress.width}×{progress.height} {progress.extension.toUpperCase()}
                </span>
              </div>

              {progress.url && (
                <video
                  src={progress.url}
                  controls
                  playsInline
                  className="w-full max-h-64 rounded-lg bg-black border border-white/10"
                />
              )}

              <div className="flex items-center gap-2 text-xs text-white/50 font-mono-tabular">
                <span>Size: {progress.blob ? `${(progress.blob.size / (1024 * 1024)).toFixed(2)} MB` : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Duration: {formatMMSS(progress.totalTime)}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => setProgress(null)}
                  className="min-h-[46px] rounded-xl bg-white/8 hover:bg-white/14 text-white text-sm font-medium transition-colors"
                >
                  Export Again
                </button>
                <button
                  onClick={handleDownload}
                  className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-[#090A0D] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Save Video
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
