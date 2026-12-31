import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, AlertCircle, Film, Music, Share2, FolderCheck, Download } from 'lucide-react';
import { exportProjectVideo, getRecommendedBitrateMbps, type ExportProgress } from '../lib/exporter';
import { renderProjectAudioOnlyWav } from '../lib/audioTools';
import {
  autoSaveExportedFile,
  buildExportFileName,
  shareExportedFile,
  triggerBrowserDownload,
  type AutoSaveResult,
} from '../lib/saveFile';
import { RESOLUTION_OPTIONS, getOutputDimensions } from '../lib/presets';
import { formatMMSS } from '../lib/time';
import { getAllAudioClips, getProjectTotalDuration } from '../lib/audioLayers';
import { saveExportedFile, updateExportedFileLocation } from '../lib/storage';
import type { ExportSettings, ExportedFileRecord, ProjectState } from '../types/editor';

interface ExportModalProps {
  open: boolean;
  project: ProjectState;
  onClose: () => void;
  onExportSaved?: (record: ExportedFileRecord) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, project, onClose, onExportSaved }) => {
  const [settings, setSettings] = useState<ExportSettings>({
    mode: 'video',
    resolution: '1080p',
    fps: 30,
    format: 'auto',
  });
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [saveInfo, setSaveInfo] = useState<AutoSaveResult | null>(null);
  const [saveProgress, setSaveProgress] = useState<{ pct: number; text: string } | null>(null);
  const [savedFileName, setSavedFileName] = useState<string>('');
  const [actualDuration, setActualDuration] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const autoSavedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      const oldUrl = progress?.url;
      if (oldUrl) {
        window.setTimeout(() => URL.revokeObjectURL(oldUrl), 10000);
      }
      autoSavedUrlRef.current = null;
      setSaveInfo(null);
      setSaveProgress(null);
      setSavedFileName('');
      setActualDuration(null);
      setProgress(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (progress?.phase !== 'done' || !progress.blob || !progress.url) return;
    if (autoSavedUrlRef.current === progress.url) return;
    autoSavedUrlRef.current = progress.url;

    const fileName = buildExportFileName(
      project.name,
      settings.mode,
      project.aspectRatio,
      settings.resolution,
      progress.extension
    );
    setSavedFileName(fileName);

    setSaveProgress({ pct: 0, text: 'Preparing safe chunked save…' });
    const exportBlob = progress.blob;
    const exportKind = settings.mode;
    const exportExt = progress.extension;
    const exportMime = progress.mimeType;
    const exportDuration = progress.totalTime;
    const exportW = progress.width || undefined;
    const exportH = progress.height || undefined;

    // Save to in-app Exported Files library right away
    const recordPromise = saveExportedFile(
      {
        name: fileName,
        projectId: project.id,
        projectName: project.name || 'Untitled Project',
        kind: exportKind,
        extension: exportExt,
        mimeType: exportMime,
        sizeBytes: exportBlob.size,
        duration: exportDuration,
        width: exportW,
        height: exportH,
      },
      exportBlob
    ).then((rec) => {
      onExportSaved?.(rec);
      return rec;
    });

    void autoSaveExportedFile(
      exportBlob,
      progress.url,
      fileName,
      exportKind,
      exportMime,
      (pct, text) => {
        setSaveProgress({ pct, text });
      }
    ).then(async (res) => {
      setSaveProgress(null);
      setSaveInfo(res);
      try {
        const rec = await recordPromise;
        if (res.locationText) {
          updateExportedFileLocation(rec.id, res.locationText);
          onExportSaved?.({ ...rec, savedLocation: res.locationText });
        }
      } catch {
        // ignore
      }
    });
  }, [progress, project.id, project.name, project.aspectRatio, settings.mode, settings.resolution, onExportSaved]);

  if (!open) return null;

  const dims = getOutputDimensions(project.aspectRatio, settings.resolution);
  const totalSec = getProjectTotalDuration(project);
  const autoBitrateMbps = getRecommendedBitrateMbps(settings.resolution, settings.fps, totalSec);
  const effectiveBitrateMbps = settings.bitrateMbps ?? autoBitrateMbps;
  const estFileSizeMB = ((effectiveBitrateMbps + 0.16) * totalSec) / 8;
  const isBusy =
    progress?.phase === 'preparing' ||
    progress?.phase === 'rendering' ||
    progress?.phase === 'finalizing';

  const handleStart = async () => {
    if (progress?.url) {
      const old = progress.url;
      window.setTimeout(() => URL.revokeObjectURL(old), 10000);
    }
    autoSavedUrlRef.current = null;
    setSaveInfo(null);
    setSaveProgress(null);
    setSavedFileName('');
    setActualDuration(null);

    if (settings.mode === 'audio') {
      setProgress({
        phase: 'rendering',
        progress: 0.1,
        currentTime: 0,
        totalTime: totalSec,
        width: 0,
        height: 0,
        mimeType: 'audio/wav',
        extension: 'wav',
        message: 'Mixing audio tracks…',
      });
      try {
        const result = await renderProjectAudioOnlyWav(project, (pct) => {
          setProgress((prev) =>
            prev ? { ...prev, progress: pct, currentTime: totalSec * pct } : prev
          );
        });
        const url = URL.createObjectURL(result.blob);
        setProgress({
          phase: 'done',
          progress: 1,
          currentTime: result.duration,
          totalTime: result.duration,
          width: 0,
          height: 0,
          mimeType: 'audio/wav',
          extension: 'wav',
          blob: result.blob,
          url,
        });
      } catch (err) {
        setProgress({
          phase: 'error',
          progress: 0,
          currentTime: 0,
          totalTime: totalSec,
          width: 0,
          height: 0,
          mimeType: 'audio/wav',
          extension: 'wav',
          message: err instanceof Error ? err.message : 'Audio export failed.',
        });
      }
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    await exportProjectVideo(project, settings, controller.signal, (info) => {
      setProgress(info);
    });
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleSaveToGalleryOrShare = async () => {
    if (!progress?.blob || !savedFileName) return;
    const shared = await shareExportedFile(
      progress.blob,
      savedFileName,
      progress.mimeType,
      saveInfo?.savedUri
    );
    if (!shared && progress.url) {
      triggerBrowserDownload(progress.url, savedFileName);
    }
  };

  const handleDownloadAgain = () => {
    if (!progress?.url || !savedFileName) return;
    triggerBrowserDownload(progress.url, savedFileName);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#12141A] border border-white/10 shadow-2xl overflow-hidden animate-sheet-up pb-safe">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-white">
              Export — R.H.N Reels Pro 11 by rohaanrhn@gmail.com
            </h2>
            <p className="text-xs text-white/50 mt-0.5 font-mono-tabular">
              {settings.mode === 'audio'
                ? `Audio Only · WAV Stereo · ${formatMMSS(totalSec)}`
                : `${project.aspectRatio} · ${dims.width} × ${dims.height} · ${formatMMSS(totalSec)}`}
            </p>
          </div>
          <button
            onClick={isBusy ? handleCancel : onClose}
            aria-label="Close export modal"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/8 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80dvh] overflow-y-auto studio-scroll">
          {!progress || progress.phase === 'cancelled' || progress.phase === 'error' ? (
            <>
              {/* Video vs Audio Only Switch */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#191C24] border border-white/8">
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, mode: 'video' }))}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    settings.mode === 'video'
                      ? 'bg-amber-500 text-[#090A0D]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Film className="w-4 h-4" />
                  <span>Video Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, mode: 'audio' }))}
                  className={`min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    settings.mode === 'audio'
                      ? 'bg-emerald-500 text-[#090A0D]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Music className="w-4 h-4" />
                  <span>Audio Only</span>
                </button>
              </div>

              {progress?.phase === 'error' && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-500/12 border border-red-500/25 text-red-200 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{progress.message || 'Export failed.'}</span>
                </div>
              )}

              {settings.mode === 'video' ? (
                <>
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
                            type="button"
                            onClick={() => setSettings((s) => ({ ...s, resolution: opt.id }))}
                            className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors min-h-[56px] ${
                              active
                                ? 'bg-amber-500/14 border-amber-500/70 text-white'
                                : 'bg-[#191C24] border-white/8 text-white/75 hover:border-white/20'
                            }`}
                          >
                            <div className="text-sm font-semibold">{opt.label}</div>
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
                            type="button"
                            onClick={() => setSettings((s) => ({ ...s, fps }))}
                            className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors font-mono-tabular ${
                              settings.fps === fps
                                ? 'bg-amber-500 text-[#090A0D]'
                                : 'text-white/65 hover:text-white'
                            }`}
                          >
                            {fps}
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
                            type="button"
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

                  {/* Video Bitrate selector + fine slider */}
                  <div className="p-3 rounded-xl bg-[#191C24] border border-white/8 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white/80">Video Bitrate</span>
                      <span className="font-mono-tabular text-amber-400 font-semibold">
                        {settings.bitrateMbps ? `${effectiveBitrateMbps} Mbps` : `Auto (${autoBitrateMbps} Mbps)`}
                        <span className="text-white/40 font-normal ml-1.5">
                          ~{estFileSizeMB >= 1000 ? `${(estFileSizeMB / 1024).toFixed(2)} GB` : `${Math.max(1, Math.round(estFileSizeMB))} MB`}
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {([
                        { label: 'Auto', value: undefined },
                        { label: '2M', value: 2 },
                        { label: '4M', value: 4 },
                        { label: '8M', value: 8 },
                        { label: '12M', value: 12 },
                        { label: '20M', value: 20 },
                      ] as const).map((bp) => {
                        const active =
                          bp.value === undefined
                            ? settings.bitrateMbps === undefined
                            : settings.bitrateMbps === bp.value;
                        return (
                          <button
                            key={bp.label}
                            type="button"
                            onClick={() => setSettings((s) => ({ ...s, bitrateMbps: bp.value }))}
                            className={`py-1.5 rounded-md text-[11px] font-mono-tabular border transition-colors ${
                              active
                                ? 'bg-amber-500 border-amber-500 text-[#090A0D] font-semibold'
                                : 'bg-[#0F1117] border-white/8 text-white/70 hover:text-white'
                            }`}
                          >
                            {bp.label}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={40}
                      step={0.5}
                      value={Math.min(40, Math.max(1, effectiveBitrateMbps))}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, bitrateMbps: Number(e.target.value) }))
                      }
                      className="w-full studio-slider"
                    />
                    <div className="flex justify-between text-[9px] text-white/35 font-mono-tabular">
                      <span>1 Mbps (Small)</span>
                      <span>8–12 Mbps (HD)</span>
                      <span>40 Mbps (Max)</span>
                    </div>
                  </div>

                  <p className="text-xs text-white/45 leading-relaxed">
                    Includes all Pan &amp; Zoom motion, crops, transitions, filters, text, background music, and unmuted video clips&apos; sound at {dims.width}×{dims.height}px.
                  </p>
                </>
              ) : (
                <div className="rounded-xl bg-[#191C24] border border-white/8 p-4 space-y-2">
                  <div className="text-sm font-semibold text-white">Lossless Stereo WAV (44.1 kHz)</div>
                  <p className="text-xs text-white/55 leading-relaxed">
                    Exports your complete mixed soundtrack — combining the music track and all unmuted video clips&apos; sound (with exact speed, volume, fades, and loop settings). Muted tracks are excluded.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleStart}
                disabled={project.clips.length === 0 && getAllAudioClips(project).length === 0}
                className={`w-full min-h-[48px] rounded-xl disabled:opacity-40 font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                  settings.mode === 'audio'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#090A0D]'
                    : 'bg-amber-500 hover:bg-amber-400 text-[#090A0D]'
                }`}
              >
                {settings.mode === 'audio' ? (
                  <>
                    <Music className="w-4 h-4" />
                    Export Audio (WAV)
                  </>
                ) : (
                  <>
                    <Film className="w-4 h-4" />
                    Render {settings.resolution.toUpperCase()} Video
                  </>
                )}
              </button>
            </>
          ) : isBusy ? (
            <div className="py-4 space-y-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-white font-medium">
                  {settings.mode === 'audio'
                    ? 'Mixing & exporting WAV audio…'
                    : progress.phase === 'preparing'
                    ? 'Preparing frames & audio…'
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
                  className={`h-full transition-[width] duration-150 ${
                    settings.mode === 'audio' ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.max(2, Math.round(progress.progress * 100))}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-white/50 font-mono-tabular">
                <span>
                  {formatMMSS(progress.currentTime)} / {formatMMSS(progress.totalTime)}
                </span>
                <span>{progress.extension.toUpperCase()}</span>
              </div>

              {settings.mode === 'video' && progress.totalTime > 300 && (
                <p className="text-[11px] text-amber-300/80 text-center leading-relaxed">
                  Long video render: screen on aur app samne rakhein. Completion ke baad file chunks mein safely save hogi.
                </p>
              )}

              {settings.mode === 'video' && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="w-full min-h-[44px] rounded-lg bg-white/8 hover:bg-white/14 text-white text-sm font-medium transition-colors"
                >
                  Cancel Export
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-400 text-sm font-medium">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  {settings.mode === 'audio'
                    ? 'Audio export complete · WAV'
                    : `Export complete · ${progress.width}×${progress.height} ${progress.extension.toUpperCase()}`}
                </span>
              </div>

              {progress.url && settings.mode === 'video' && !saveProgress && (
                <video
                  src={progress.url}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setActualDuration(d);
                  }}
                  className="w-full max-h-64 rounded-lg bg-black border border-white/10"
                />
              )}

              {progress.url && settings.mode === 'audio' && (
                <audio src={progress.url} controls className="w-full" />
              )}

              <div className="flex items-center gap-2 text-xs text-white/50 font-mono-tabular">
                <span>Size: {progress.blob ? `${(progress.blob.size / (1024 * 1024)).toFixed(2)} MB` : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Duration: {formatMMSS(actualDuration ?? progress.totalTime)}</span>
              </div>

              {settings.mode === 'video' &&
                (progress.message ||
                  (actualDuration !== null &&
                    progress.totalTime > 3 &&
                    actualDuration < progress.totalTime - 2)) && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/12 border border-amber-500/35 text-amber-200 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {progress.message || (
                        <>
                          Video {formatMMSS(actualDuration ?? 0)} ki nikli (expected {formatMMSS(progress.totalTime)}). <strong>720p</strong> ya <strong>WebM</strong> format try karein.
                        </>
                      )}
                    </span>
                  </div>
                )}

              <div
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                  saveInfo?.status === 'failed'
                    ? 'bg-red-500/12 border-red-400/40'
                    : saveInfo?.status === 'needs-manual'
                      ? 'bg-amber-500/12 border-amber-400/40'
                      : 'bg-emerald-500/12 border-emerald-400/35'
                }`}
              >
                {saveInfo?.status === 'failed' ? (
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <FolderCheck
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      saveInfo?.status === 'needs-manual' ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-semibold leading-snug ${
                      saveInfo?.status === 'failed'
                        ? 'text-red-300'
                        : saveInfo?.status === 'needs-manual'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {saveProgress?.text || saveInfo?.locationText || 'Saving safely to your device…'}
                  </div>
                  {saveProgress && (
                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-[width] duration-150"
                        style={{ width: `${Math.max(4, Math.round(saveProgress.pct * 100))}%` }}
                      />
                    </div>
                  )}
                  {saveInfo?.detail && (
                    <div className="text-[11px] text-red-200/80 mt-1 break-words">
                      {saveInfo.detail}
                    </div>
                  )}
                  {savedFileName && (
                    <div className="text-[11px] font-mono-tabular text-white/55 truncate mt-1">
                      {savedFileName}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(saveProgress)}
                  onClick={() => setProgress(null)}
                  className="min-h-[46px] rounded-xl bg-white/8 hover:bg-white/14 disabled:opacity-45 text-white text-sm font-medium transition-colors"
                >
                  Export Again
                </button>
                <button
                  type="button"
                  disabled={Boolean(saveProgress)}
                  onClick={() => void handleSaveToGalleryOrShare()}
                  className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#090A0D] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{settings.mode === 'audio' ? 'Save / Share' : 'Gallery / Share'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadAgain}
                className="w-full py-2 text-xs text-white/55 hover:text-amber-300 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download copy again</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
