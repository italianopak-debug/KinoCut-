import React, { useEffect, useState } from 'react';
import {
  Shuffle,
  Upload,
  Trash2,
  ChevronUp,
  ChevronDown,
  RotateCw,
  FlipHorizontal2,
  Plus,
  Volume2,
  VolumeX,
  RefreshCw,
  Crop,
  AudioLines,
  Download,
  Wand2,
  RotateCcw,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  DEFAULT_ADJUSTMENTS,
  DURATION_PRESETS,
  FILTER_PRESETS,
  MOTION_STYLES,
  TRANSITION_OPTIONS,
  getOutputDimensions,
} from '../lib/presets';
import {
  COLORABLE_EFFECTS,
  EFFECT_COLOR_SWATCHES,
  STICKER_CATEGORIES,
  STICKER_PRESETS,
  VIDEO_EFFECTS,
  type StickerPreset,
} from '../lib/effectsStickers';
import {
  CHROMA_COLOR_PRESETS,
  DEFAULT_AI_BG,
  DEFAULT_CHROMA_KEY,
} from '../lib/backgroundRemover';
import { VOICE_EFFECTS } from '../lib/audioEffects';
import {
  getAllAudioClips,
  getAudioClipTimelineDuration,
  getAudioLayerCount,
  setProjectAudioClips,
} from '../lib/audioLayers';
import { getMaxClipDuration, getTotalDuration } from '../lib/renderer';
import { formatMMSS, formatShortDuration, parseMMSS } from '../lib/time';
import type {
  AiBgSettings,
  AspectRatioId,
  ChromaKeySettings,
  ColorAdjustments,
  DistributionMode,
  EditorTool,
  MediaClip,
  MotionEasing,
  MotionStyleId,
  PipOverlay,
  ProjectState,
  StickerAnimation,
  StickerCategory,
  StickerOverlay,
  TextOverlay,
  TransitionType,
  VideoEffectId,
  VoiceEffectId,
} from '../types/editor';

interface ToolPanelProps {
  activeTool: EditorTool;
  project: ProjectState;
  selectedClip: MediaClip | null;
  selectedText: TextOverlay | null;
  selectedSticker: StickerOverlay | null;
  selectedPip: PipOverlay | null;
  selectedAudioId: string | null;
  activeAudioLayer: number;
  currentTime: number;
  onUpdateProject: (updater: (prev: ProjectState) => ProjectState) => void;
  onApplyAutoDuration: (seconds: number, mode: DistributionMode) => void;
  onRandomizeAllMotion: () => void;
  onUploadMedia: (files: FileList | File[]) => void;
  onUploadPip: (file: File) => void;
  onUploadAudioFiles: (files: FileList | File[], targetLayer: number) => void;
  onMoveClip: (index: number, direction: -1 | 1) => void;
  onSelectClip: (id: string | null) => void;
  onSelectText: (id: string | null) => void;
  onSelectSticker: (id: string | null) => void;
  onSelectPip: (id: string | null) => void;
  onSelectAudio: (id: string | null) => void;
  onSelectAudioLayer: (layer: number) => void;
  onAddAudioLayer: () => void;
  onAddText: () => void;
  onAddSticker: (preset: StickerPreset) => void;
  onResetDemo: () => void;
  onOpenCrop: (clip: MediaClip) => void;
  onExtractAudio: (clip: MediaClip) => void;
  onExtractPipAudio: (pip: PipOverlay) => void;
  extractingAudio?: boolean;
  onApplyVoiceEffect: (effect: VoiceEffectId, intensity?: number, customPitch?: number) => void;
  processingVoice?: boolean;
  onRunAiBgRemove: (target: { type: 'clip' | 'pip'; id: string }, settings: AiBgSettings) => void;
  onRestoreOriginalBg: (target: { type: 'clip' | 'pip'; id: string }) => void;
  aiBgStatus?: string | null;
  onOpenCutout?: () => void;
}

const TEXT_COLORS = ['#FFFFFF', '#FBBF24', '#F87171', '#38BDF8', '#4ADE80', '#090A0D'];
const BG_COLORS = ['#090A0D', '#18181B', '#0F172A', '#1E1B18', '#F4F4F5'];
const SPEED_PRESETS = [0.5, 1, 1.5, 2, 3];

function SocialIconBadge({ id, bgColor, size = 28 }: { id: string; bgColor?: string; size?: number }) {
  const style: React.CSSProperties =
    id === 'instagram'
      ? { background: 'linear-gradient(45deg, #FEDA75, #FA7E1E, #D62976, #962FBF, #4F5BD5)' }
      : { backgroundColor: bgColor || '#1877F2' };

  return (
    <span
      style={{ ...style, width: size, height: size }}
      className="rounded-lg inline-flex items-center justify-center shrink-0 shadow-sm"
    >
      <svg viewBox="0 0 24 24" style={{ width: size * 0.62, height: size * 0.62 }} fill="none">
        {id === 'youtube' && <path d="M9 7l8 5-8 5V7z" fill="#FFFFFF" />}
        {id === 'instagram' && (
          <>
            <rect x="4" y="4" width="16" height="16" rx="4.5" stroke="#FFFFFF" strokeWidth="2.2" />
            <circle cx="12" cy="12" r="3.6" stroke="#FFFFFF" strokeWidth="2.2" />
            <circle cx="16.8" cy="7.2" r="1.2" fill="#FFFFFF" />
          </>
        )}
        {id === 'tiktok' && (
          <>
            <path d="M13 5v10a3.5 3.5 0 1 1-3.5-3.5M13 5c.6 2.3 2.4 3.8 5 3.8" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" transform="translate(-0.7,-0.5)" />
            <path d="M13 5v10a3.5 3.5 0 1 1-3.5-3.5M13 5c.6 2.3 2.4 3.8 5 3.8" stroke="#FE2C55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0.7,0.5)" />
            <path d="M13 5v10a3.5 3.5 0 1 1-3.5-3.5M13 5c.6 2.3 2.4 3.8 5 3.8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {id === 'facebook' && (
          <text x="12" y="18.5" textAnchor="middle" fill="#FFFFFF" fontSize="19" fontWeight="900" fontFamily="sans-serif">
            f
          </text>
        )}
        {id === 'whatsapp' && (
          <>
            <path d="M12 4a7.5 7.5 0 0 0-6.5 11.2L4.5 20l4.9-1.2A7.5 7.5 0 1 0 12 4z" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
            <path d="M9.4 9.2c-.3 2.2 1.2 4.3 3.4 4.8l1.6 1" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {id === 'x' && (
          <path d="M6 6l12 12M18 6L6 18" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        )}
        {id === 'snapchat' && (
          <path d="M12 4.5c3.2 0 4.8 1.9 4.5 5.4l2.2 1.7c-.3 1.4-1.4 2.1-2.6 2.5-.5.2-.9.9-1.7 1.3-.9.4-1.5 0-2.4 0s-1.5.4-2.4 0c-.8-.4-1.2-1.1-1.7-1.3-1.2-.4-2.3-1.1-2.6-2.5l2.2-1.7C7.2 6.4 8.8 4.5 12 4.5z" fill="#FFFFFF" stroke="#090A0D" strokeWidth="1.5" strokeLinejoin="round" />
        )}
        {id === 'telegram' && (
          <path d="M20 5L4 11.2l5.6 2.3L11.5 19l3-3.1 3.7 2.8L20 5z" fill="#FFFFFF" />
        )}
        {id === 'linkedin' && (
          <text x="12" y="17" textAnchor="middle" fill="#FFFFFF" fontSize="14.5" fontWeight="900" fontFamily="sans-serif">
            in
          </text>
        )}
        {id === 'pinterest' && (
          <text x="12" y="18" textAnchor="middle" fill="#FFFFFF" fontSize="17.5" fontWeight="900" fontFamily="Georgia, serif">
            P
          </text>
        )}
        {id === 'share' && (
          <>
            <path d="M8 12l8-5M8 12l8 5" stroke="#090A0D" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="7" cy="12" r="2.3" fill="#090A0D" />
            <circle cx="17" cy="6.5" r="2.3" fill="#090A0D" />
            <circle cx="17" cy="17.5" r="2.3" fill="#090A0D" />
          </>
        )}
        {id === 'bell' && (
          <>
            <path d="M12 4.5a5 5 0 0 0-5 5v3.5L5.2 15.8h13.6L17 13V9.5a5 5 0 0 0-5-5z" fill="#FFFFFF" />
            <circle cx="12" cy="18.2" r="2" fill="#FFFFFF" />
          </>
        )}
        {id === 'threads' && (
          <>
            <path d="M18.2 10.8a6.8 6.8 0 1 0-2.4 6.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.7" stroke="#FFFFFF" strokeWidth="2" />
          </>
        )}
        {id === 'spotify' && (
          <>
            <path d="M6.5 9.2c3.8-1.1 7.6-.8 11 .7" stroke="#090A0D" strokeWidth="2" strokeLinecap="round" />
            <path d="M7.5 12.6c3.1-.8 6.2-.6 9 .6" stroke="#090A0D" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M8.8 15.8c2.3-.5 4.5-.3 6.6.5" stroke="#090A0D" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {id === 'discord' && (
          <>
            <rect x="5" y="7" width="14" height="10" rx="3.5" fill="#FFFFFF" />
            <circle cx="9.6" cy="12" r="1.5" fill={bgColor || '#5865F2'} />
            <circle cx="14.4" cy="12" r="1.5" fill={bgColor || '#5865F2'} />
          </>
        )}
        {id === 'twitch' && (
          <>
            <path d="M6 5h13v9.5l-4 4h-3l-2.5 2.5V18.5H6V5z" fill="#FFFFFF" />
            <rect x="10.5" y="8.5" width="1.8" height="4.2" fill={bgColor || '#9146FF'} />
            <rect x="14.4" y="8.5" width="1.8" height="4.2" fill={bgColor || '#9146FF'} />
          </>
        )}
      </svg>
    </span>
  );
}

export const ToolPanel: React.FC<ToolPanelProps> = ({
  activeTool,
  project,
  selectedClip,
  selectedText,
  selectedSticker,
  selectedPip,
  selectedAudioId,
  activeAudioLayer,
  onUpdateProject,
  onApplyAutoDuration,
  onRandomizeAllMotion,
  onUploadMedia,
  onUploadPip,
  onUploadAudioFiles,
  onMoveClip,
  onSelectClip,
  onSelectText,
  onSelectSticker,
  onSelectPip,
  onSelectAudio,
  onSelectAudioLayer,
  onAddAudioLayer,
  onAddText,
  onAddSticker,
  onResetDemo,
  onOpenCrop,
  onExtractAudio,
  onExtractPipAudio,
  extractingAudio,
  onApplyVoiceEffect,
  processingVoice,
  onRunAiBgRemove,
  onRestoreOriginalBg,
  aiBgStatus,
  onOpenCutout,
}) => {
  const allAudioClips = getAllAudioClips(project);
  const selectedAudio =
    allAudioClips.find((c) => c.id === selectedAudioId) || allAudioClips[0] || null;
  const audioLayerCount = getAudioLayerCount(project);

  const [durationInput, setDurationInput] = useState(formatMMSS(project.autoConfig.targetDuration));
  const [stickerCat, setStickerCat] = useState<StickerCategory>('social');
  const [effectScope, setEffectScope] = useState<'clip' | 'all'>('all');
  const [voiceIntensityDraft, setVoiceIntensityDraft] = useState<number>(selectedAudio?.voiceIntensity ?? 80);
  const [voicePitchDraft, setVoicePitchDraft] = useState<number>(selectedAudio?.voicePitch ?? 0);
  const totalSec = getTotalDuration(project.clips);
  const clipCount = project.clips.length;
  const avgSlide = clipCount > 0 ? totalSec / clipCount : 0;

  useEffect(() => {
    setVoiceIntensityDraft(selectedAudio?.voiceIntensity ?? 80);
    setVoicePitchDraft(selectedAudio?.voicePitch ?? 0);
  }, [selectedAudio?.id, selectedAudio?.voiceEffect, selectedAudio?.voiceIntensity, selectedAudio?.voicePitch]);

  useEffect(() => {
    setDurationInput(formatMMSS(project.autoConfig.targetDuration));
  }, [project.autoConfig.targetDuration]);

  const updateSelectedClip = (patch: Partial<MediaClip>) => {
    if (!selectedClip) return;
    onUpdateProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)),
    }));
  };

  const updateSelectedAdj = (patch: Partial<ColorAdjustments>) => {
    if (!selectedClip) return;
    onUpdateProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === selectedClip.id ? { ...c, adjustments: { ...c.adjustments, ...patch } } : c
      ),
    }));
  };

  const updateSelectedText = (patch: Partial<TextOverlay>) => {
    if (!selectedText) return;
    onUpdateProject((prev) => ({
      ...prev,
      texts: prev.texts.map((t) => (t.id === selectedText.id ? { ...t, ...patch } : t)),
    }));
  };

  const commitCustomDuration = () => {
    const parsed = parseMMSS(durationInput);
    if (parsed !== null) {
      const clamped = Math.max(3, Math.round(parsed));
      onApplyAutoDuration(clamped, project.autoConfig.distribution);
      setDurationInput(formatMMSS(clamped));
    } else {
      setDurationInput(formatMMSS(project.autoConfig.targetDuration));
    }
  };

  if (activeTool === 'auto') {
    const target = project.autoConfig.targetDuration;
    return (
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-white">Auto-Duration Slideshow</h3>
          <p className="text-xs text-white/50 mt-1 leading-relaxed">
            Set any duration from 3 seconds to unlimited (e.g. 45m, 2h, or 1:30:00). All {clipCount} clips auto-fit with random Pan &amp; Zoom motion.
          </p>
        </div>

        {/* Summary Readout */}
        <div className="flex items-baseline justify-between py-2.5 border-y border-white/8 text-xs">
          <div>
            <span className="text-white/45">Total Length</span>
            <div className="text-lg font-semibold text-white font-mono-tabular mt-0.5">
              {formatMMSS(totalSec)}
            </div>
          </div>
          <div className="text-right">
            <span className="text-white/45">Avg Per Photo</span>
            <div className="text-lg font-semibold text-amber-400 font-mono-tabular mt-0.5">
              {formatShortDuration(avgSlide)}
            </div>
          </div>
        </div>

        {/* Quick Presets: 3s up to 10m */}
        <div>
          <span className="block text-xs font-medium text-white/75 mb-2">Duration Presets</span>
          <div className="grid grid-cols-4 gap-1.5">
            {DURATION_PRESETS.map((preset) => {
              const active = Math.abs(target - preset.seconds) < 0.5;
              return (
                <button
                  key={preset.label}
                  onClick={() => onApplyAutoDuration(preset.seconds, project.autoConfig.distribution)}
                  className={`min-h-[38px] rounded-lg text-xs font-mono-tabular font-medium border transition-colors ${
                    active
                      ? 'bg-amber-500 border-amber-500 text-[#090A0D]'
                      : 'bg-[#191C24] border-white/8 text-white/80 hover:border-white/25'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom exact duration slider + unlimited HH:MM:SS / 2h input */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="custom-duration-input" className="text-xs font-medium text-white/75">
              Custom (3s – Unlimited)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="custom-duration-input"
                type="text"
                placeholder="e.g. 2h, 45m"
                value={durationInput}
                onChange={(e) => setDurationInput(e.target.value)}
                onBlur={commitCustomDuration}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitCustomDuration();
                }}
                className="w-22 px-2 py-1 rounded-md bg-[#191C24] border border-white/15 text-xs text-white font-mono-tabular text-center focus:outline-none focus:border-amber-400"
              />
              <button
                onClick={commitCustomDuration}
                className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/16 text-xs text-white font-medium"
              >
                Set
              </button>
            </div>
          </div>

          <input
            type="range"
            min={3}
            max={3600}
            step={1}
            value={Math.min(3600, Math.max(3, Math.round(target)))}
            onChange={(e) => onApplyAutoDuration(Number(e.target.value), project.autoConfig.distribution)}
            className="w-full studio-slider"
          />
          <div className="flex justify-between text-[10px] text-white/35 font-mono-tabular">
            <span>3s</span>
            <span>15m</span>
            <span>30m</span>
            <span>1h+ (type)</span>
          </div>
        </div>

        {/* Distribution Mode */}
        <div>
          <span className="block text-xs font-medium text-white/75 mb-2">Timeline Pacing</span>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#191C24] border border-white/8">
            {([
              { id: 'equal', label: 'Equal Split' },
              { id: 'dynamic', label: 'Dynamic Rhythm' },
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => onApplyAutoDuration(target, m.id)}
                className={`py-2 rounded-md text-xs font-medium transition-colors ${
                  project.autoConfig.distribution === m.id
                    ? 'bg-amber-500 text-[#090A0D]'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Random Pan & Zoom Control */}
        <div className="pt-4 border-t border-white/8 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Auto Random Pan &amp; Zoom</span>
            <label className="flex items-center gap-2 text-xs text-white/65 cursor-pointer">
              <input
                type="checkbox"
                checked={project.autoConfig.autoRandomizeOnAdd}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    autoConfig: { ...prev.autoConfig, autoRandomizeOnAdd: e.target.checked },
                  }))
                }
                className="accent-amber-500 w-3.5 h-3.5"
              />
              <span>On add</span>
            </label>
          </div>

          <button
            onClick={onRandomizeAllMotion}
            className="w-full min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-400 text-[#090A0D] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Shuffle className="w-4 h-4" />
            Shuffle Pan &amp; Zoom Styles
          </button>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-white/65">Motion Intensity</span>
              <span className="font-mono-tabular text-white/85">{project.autoConfig.defaultIntensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={project.autoConfig.defaultIntensity}
              onChange={(e) => {
                const v = Number(e.target.value);
                onUpdateProject((prev) => ({
                  ...prev,
                  autoConfig: { ...prev.autoConfig, defaultIntensity: v },
                  clips: prev.clips.map((c) => ({ ...c, motionIntensity: v })),
                }));
              }}
              className="w-full studio-slider"
            />
          </div>

          <div>
            <span className="block text-xs text-white/65 mb-1.5">Motion Curve</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#191C24] border border-white/8">
              {([
                { id: 'ease-in-out', label: 'Smooth' },
                { id: 'drift', label: 'Drift' },
                { id: 'linear', label: 'Linear' },
              ] as { id: MotionEasing; label: string }[]).map((e) => (
                <button
                  key={e.id}
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      autoConfig: { ...prev.autoConfig, motionEasing: e.id },
                    }))
                  }
                  className={`py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                    project.autoConfig.motionEasing === e.id
                      ? 'bg-white/15 text-white'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTool === 'media') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Media Library</h3>
          <p className="text-xs text-white/50 mt-0.5">
            Import multiple photos or videos. Saved locally on your device.
          </p>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 min-h-[86px] rounded-xl border border-dashed border-amber-400/50 bg-amber-500/8 hover:bg-amber-500/14 cursor-pointer transition-colors text-center px-3 py-4">
          <Upload className="w-5 h-5 text-amber-400" />
          <span className="text-xs font-semibold text-white">Add Photos or Videos</span>
          <span className="text-[11px] text-white/50">JPG, PNG, WebP, MP4, WebM</span>
          <input
            type="file"
            multiple
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadMedia(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </label>

        <label className="flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-dashed border-emerald-400/40 bg-emerald-500/8 hover:bg-emerald-500/15 cursor-pointer transition-colors px-3 py-2 text-xs font-medium text-emerald-300">
          <Upload className="w-4 h-4 shrink-0" />
          <span>Or Add Audio File(s) Only (Layer A{Math.max(0, activeAudioLayer) + 1})</span>
          <input
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadAudioFiles(e.target.files, Math.max(0, activeAudioLayer));
                e.target.value = '';
              }
            }}
          />
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-white/55">
            <span>Timeline Clips ({project.clips.length})</span>
            <button
              onClick={onResetDemo}
              className="text-amber-400/90 hover:text-amber-300 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Demo Pack</span>
            </button>
          </div>

          {project.clips.length === 0 ? (
            <p className="text-xs text-white/40 py-6 text-center">No photos or videos added yet.</p>
          ) : (
            <div className="space-y-1.5">
              {project.clips.map((clip, idx) => {
                const active = selectedClip?.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    onClick={() => onSelectClip(clip.id)}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-500/12 border-amber-500/60'
                        : 'bg-[#191C24] border-white/6 hover:border-white/18'
                    }`}
                  >
                    <div className="w-11 h-8 rounded overflow-hidden bg-black shrink-0">
                      {clip.kind === 'image' && clip.src ? (
                        <img
                          src={clip.src}
                          alt={clip.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[9px] text-white/50">
                          VID
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-white truncate">{clip.name}</div>
                      <div className="text-[10px] text-white/45 font-mono-tabular">
                        {formatShortDuration(clip.duration)} · {clip.kind}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveClip(idx, -1);
                        }}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="p-1 rounded text-white/50 hover:text-white disabled:opacity-25"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveClip(idx, 1);
                        }}
                        disabled={idx === project.clips.length - 1}
                        aria-label="Move down"
                        className="p-1 rounded text-white/50 hover:text-white disabled:opacity-25"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateProject((prev) => ({
                            ...prev,
                            clips: prev.clips.filter((c) => c.id !== clip.id),
                          }));
                        }}
                        aria-label="Remove clip"
                        className="p-1 rounded text-white/45 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTool === 'motion') {
    if (!selectedClip) {
      return (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-white">Pan &amp; Zoom Motion</h3>
          <p className="text-xs text-white/50">Select any clip on the timeline to customize its movement, crop fit, or speed.</p>
          <button
            onClick={onRandomizeAllMotion}
            className="w-full min-h-[42px] rounded-xl bg-amber-500 text-[#090A0D] text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Shuffle className="w-4 h-4" />
            Randomize All Slides
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white truncate">{selectedClip.name}</h3>
            <p className="text-[11px] text-white/45 font-mono-tabular">
              Clip Duration: {selectedClip.duration.toFixed(1)}s
            </p>
          </div>
          <button
            onClick={onRandomizeAllMotion}
            className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs text-amber-400 font-medium flex items-center gap-1 shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle Photos</span>
          </button>
        </div>

        {/* One-tap Remove Pan & Zoom button for any video or image clip */}
        <button
          type="button"
          onClick={() =>
            updateSelectedClip({
              motion: 'none',
              motionIntensity: 0,
              offsetX: 0,
              offsetY: 0,
              scale: 1,
            })
          }
          className={`w-full min-h-[40px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            selectedClip.motion === 'none' &&
            (selectedClip.scale ?? 1) === 1 &&
            (selectedClip.offsetX ?? 0) === 0 &&
            (selectedClip.offsetY ?? 0) === 0
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
              : 'bg-red-500/12 hover:bg-red-500/22 border-red-400/45 text-red-200'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>
            {selectedClip.motion === 'none' &&
            (selectedClip.scale ?? 1) === 1 &&
            (selectedClip.offsetX ?? 0) === 0 &&
            (selectedClip.offsetY ?? 0) === 0
              ? 'Pan & Zoom Off (Clean Original)'
              : 'Remove Pan & Zoom'}
          </span>
        </button>

        {/* Clip Duration Fine-tune */}
        {(() => {
          const maxDur = getMaxClipDuration(selectedClip);
          const sliderMax = maxDur !== null ? maxDur : Math.max(120, Math.ceil(selectedClip.duration * 1.5));
          return (
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-white/70">
                  Clip Duration
                  {maxDur !== null && (
                    <span className="text-[10px] text-white/40 ml-1.5">
                      (Max {formatShortDuration(maxDur)})
                    </span>
                  )}
                </span>
                <span className="font-mono-tabular text-white">{formatShortDuration(selectedClip.duration)}</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={sliderMax}
                step={0.1}
                value={Math.min(sliderMax, selectedClip.duration)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  const safe = maxDur !== null ? Math.min(maxDur, val) : val;
                  updateSelectedClip({ duration: Number(safe.toFixed(2)) });
                }}
                className="w-full studio-slider"
              />
            </div>
          );
        })()}

        {/* Ken Burns Motion Grid */}
        <div>
          <span className="block text-xs font-medium text-white/75 mb-2">Ken Burns Style</span>
          <div className="grid grid-cols-2 gap-1.5">
            {MOTION_STYLES.map((style) => {
              const active = selectedClip.motion === style.id;
              return (
                <button
                  key={style.id}
                  onClick={() => updateSelectedClip({ motion: style.id as MotionStyleId })}
                  className={`px-2.5 py-2 rounded-lg text-left border transition-colors ${
                    active
                      ? 'bg-amber-500/15 border-amber-500/70 text-white'
                      : 'bg-[#191C24] border-white/8 text-white/70 hover:border-white/22'
                  }`}
                >
                  <div className="text-xs font-medium truncate">{style.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Intensity */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-white/70">Zoom / Pan Strength</span>
            <span className="font-mono-tabular text-white">{selectedClip.motionIntensity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={selectedClip.motionIntensity}
            onChange={(e) => updateSelectedClip({ motionIntensity: Number(e.target.value) })}
            className="w-full studio-slider"
          />
        </div>

        {/* Framing & Transform */}
        <div className="pt-3 border-t border-white/8 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#191C24] border border-white/8">
            <button
              onClick={() => updateSelectedClip({ fitMode: 'cover' })}
              className={`py-1.5 rounded-md text-xs font-medium ${
                selectedClip.fitMode === 'cover' ? 'bg-amber-500 text-[#090A0D]' : 'text-white/65'
              }`}
            >
              Cover Fill
            </button>
            <button
              onClick={() => updateSelectedClip({ fitMode: 'contain-blur' })}
              className={`py-1.5 rounded-md text-xs font-medium ${
                selectedClip.fitMode === 'contain-blur' ? 'bg-amber-500 text-[#090A0D]' : 'text-white/65'
              }`}
            >
              Fit + Blur BG
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenCrop(selectedClip)}
              className="min-h-[40px] rounded-lg border bg-amber-500/12 border-amber-500/40 hover:bg-amber-500/20 text-xs font-medium text-amber-300 flex items-center justify-center gap-1"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Crop</span>
            </button>
            <button
              type="button"
              onClick={() => updateSelectedClip({ flipX: !selectedClip.flipX })}
              className={`min-h-[40px] rounded-lg border text-xs font-medium flex items-center justify-center gap-1 ${
                selectedClip.flipX
                  ? 'bg-white/15 border-white/30 text-white'
                  : 'bg-[#191C24] border-white/8 text-white/70 hover:text-white'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={() =>
                updateSelectedClip({
                  rotation: (((selectedClip.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                })
              }
              className="min-h-[40px] rounded-lg border bg-[#191C24] border-white/8 text-xs font-medium text-white/75 hover:text-white flex items-center justify-center gap-1"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{selectedClip.rotation}°</span>
            </button>
          </div>

          {/* Free Screen Position & Zoom (also draggable directly on screen!) */}
          <div className="pt-3 border-t border-white/8 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/75">Free Move &amp; Zoom</span>
              {((selectedClip.offsetX ?? 0) !== 0 ||
                (selectedClip.offsetY ?? 0) !== 0 ||
                (selectedClip.scale ?? 1) !== 1) && (
                <button
                  type="button"
                  onClick={() => updateSelectedClip({ offsetX: 0, offsetY: 0, scale: 1 })}
                  className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-white/60 mb-1">
                <span>Zoom Scale</span>
                <span className="font-mono-tabular">{Math.round((selectedClip.scale ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={3}
                step={0.05}
                value={selectedClip.scale ?? 1}
                onChange={(e) => updateSelectedClip({ scale: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
            {onOpenCutout && (
              <button
                type="button"
                onClick={onOpenCutout}
                className="w-full min-h-[40px] rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/40 text-teal-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                <span>Chroma Key &amp; AI BG Remover</span>
              </button>
            )}
          </div>

          {selectedClip.kind === 'video' && (
            <div className="pt-3 border-t border-white/8 space-y-4">
              {/* Video Speed Control */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-white/75 font-medium">Video Speed</span>
                  <span className="font-mono-tabular text-amber-400">
                    {(selectedClip.playbackRate || 1).toFixed(2).replace(/\.00$/, '')}×
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {SPEED_PRESETS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => updateSelectedClip({ playbackRate: spd })}
                      className={`py-1.5 rounded-md text-[11px] font-mono-tabular border transition-colors ${
                        Math.abs((selectedClip.playbackRate || 1) - spd) < 0.02
                          ? 'bg-amber-500 border-amber-500 text-[#090A0D] font-semibold'
                          : 'bg-[#191C24] border-white/8 text-white/70 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={4}
                  step={0.05}
                  value={selectedClip.playbackRate || 1}
                  onChange={(e) => updateSelectedClip({ playbackRate: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>

              {/* Video Volume & Silent Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/75 font-medium">Video Volume</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono-tabular text-white">
                      {selectedClip.muted ? 'Silent' : `${Math.round((selectedClip.volume ?? 1) * 100)}%`}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSelectedClip({ muted: !selectedClip.muted })}
                      className={`px-2 py-1 rounded-md border text-[11px] flex items-center gap-1 ${
                        selectedClip.muted
                          ? 'bg-red-500/20 border-red-400/50 text-red-300'
                          : 'bg-[#191C24] border-white/10 text-white/75 hover:text-white'
                      }`}
                    >
                      {selectedClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{selectedClip.muted ? 'Muted' : 'Mute'}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={selectedClip.muted ? 0 : (selectedClip.volume ?? 1)}
                  onChange={(e) =>
                    updateSelectedClip({ volume: Number(e.target.value), muted: Number(e.target.value) === 0 })
                  }
                  className="w-full studio-slider"
                />
              </div>

              {/* Extract Audio from Video */}
              <button
                type="button"
                disabled={extractingAudio}
                onClick={() => onExtractAudio(selectedClip)}
                className="w-full min-h-[42px] rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                <AudioLines className="w-4 h-4" />
                <span>{extractingAudio ? 'Extracting Audio…' : 'Extract Audio to Track'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTool === 'cutout') {
    const targetType: 'pip' | 'clip' = selectedPip ? 'pip' : 'clip';
    const targetItem = selectedPip || selectedClip || project.clips[0] || null;

    if (!targetItem) {
      return (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Chroma &amp; AI BG Remover</h3>
          <p className="text-xs text-white/50">
            Add a photo, video, or PiP layer first to remove green screen or AI background.
          </p>
        </div>
      );
    }

    const chroma: ChromaKeySettings = targetItem.chromaKey || { ...DEFAULT_CHROMA_KEY };
    const aiBg: AiBgSettings = targetItem.aiBgRemove || { ...DEFAULT_AI_BG };
    const hasOriginalBackup = Boolean(targetItem.originalMediaKey || targetItem.originalSrc);

    const patchTarget = (patch: { chromaKey?: ChromaKeySettings; aiBgRemove?: AiBgSettings }) => {
      if (targetType === 'pip') {
        onUpdateProject((prev) => ({
          ...prev,
          pips: (prev.pips || []).map((p) => (p.id === targetItem.id ? { ...p, ...patch } : p)),
        }));
      } else {
        onUpdateProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.id === targetItem.id ? { ...c, ...patch } : c)),
        }));
      }
    };

    const setChroma = (partial: Partial<ChromaKeySettings>) => {
      patchTarget({ chromaKey: { ...chroma, ...partial } });
    };

    const setAiBg = (partial: Partial<AiBgSettings>) => {
      patchTarget({ aiBgRemove: { ...aiBg, ...partial } });
    };

    const busy = Boolean(aiBgStatus);

    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Chroma &amp; AI Cutout</h3>
          <p className="text-xs text-white/50 mt-0.5 truncate">
            Active {targetType === 'pip' ? 'PiP' : 'Clip'}: <span className="text-white/85">{targetItem.name}</span>
          </p>
        </div>

        {/* 1. AI Background Remover Card */}
        <div className="p-3 rounded-xl bg-[#191C24] border border-teal-400/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-teal-300" />
              <span className="text-xs font-semibold text-white">AI Background Remover</span>
            </div>
            {targetItem.kind === 'video' && (
              <button
                type="button"
                onClick={() => setAiBg({ enabled: !aiBg.enabled })}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  aiBg.enabled
                    ? 'bg-teal-500 text-[#090A0D]'
                    : 'bg-white/10 text-white/75 hover:text-white'
                }`}
              >
                {aiBg.enabled ? 'ON' : 'OFF'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0F1117] border border-white/8">
            <button
              type="button"
              onClick={() => setAiBg({ mode: 'person' })}
              className={`py-1.5 rounded-md text-[11px] font-medium ${
                aiBg.mode === 'person' ? 'bg-teal-500 text-[#090A0D]' : 'text-white/65'
              }`}
            >
              Person / Selfie
            </button>
            <button
              type="button"
              onClick={() => setAiBg({ mode: 'subject' })}
              className={`py-1.5 rounded-md text-[11px] font-medium ${
                aiBg.mode === 'subject' ? 'bg-teal-500 text-[#090A0D]' : 'text-white/65'
              }`}
            >
              Auto Subject
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="flex justify-between text-[11px] text-white/65 mb-1">
                <span>Edge Threshold</span>
                <span className="font-mono-tabular">{aiBg.threshold}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                value={aiBg.threshold}
                onChange={(e) => setAiBg({ threshold: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-white/65 mb-1">
                <span>Softness</span>
                <span className="font-mono-tabular">{aiBg.softness}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={aiBg.softness}
                onChange={(e) => setAiBg({ softness: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
          </div>

          {targetItem.kind === 'image' ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onRunAiBgRemove({ type: targetType, id: targetItem.id }, aiBg)}
                className="w-full min-h-[42px] rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-[#090A0D] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                <span>{busy ? aiBgStatus : hasOriginalBackup ? 'Re-Run AI Cutout' : 'Remove Background (AI)'}</span>
              </button>
              {hasOriginalBackup && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRestoreOriginalBg({ type: targetType, id: targetItem.id })}
                  className="w-full min-h-[36px] rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs text-white/80 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Original Photo</span>
                </button>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-white/45 leading-relaxed">
              Live AI video cutout runs directly on your device. Works best on clear people/subjects.
            </p>
          )}
        </div>

        {/* 2. Chroma Key (Green Screen / Color Screen Remover) Card */}
        <div className="p-3 rounded-xl bg-[#191C24] border border-emerald-400/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Chroma Key (Green Screen)</span>
            <button
              type="button"
              onClick={() => setChroma({ enabled: !chroma.enabled })}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                chroma.enabled
                  ? 'bg-emerald-500 text-[#090A0D]'
                  : 'bg-white/10 text-white/75 hover:text-white'
              }`}
            >
              {chroma.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] text-white/65">Screen Color to Remove</span>
              <input
                type="color"
                value={chroma.color}
                onChange={(e) => setChroma({ color: e.target.value, enabled: true })}
                aria-label="Pick custom chroma color"
                className="w-7 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
              />
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {CHROMA_COLOR_PRESETS.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => setChroma({ color: sw.hex, enabled: true })}
                  title={sw.label}
                  style={{ backgroundColor: sw.hex }}
                  className={`h-7 rounded-md border-2 transition-transform ${
                    chroma.color.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-amber-400 scale-105'
                      : 'border-white/20'
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-white/70 mb-1">
              <span>Similarity / Strength</span>
              <span className="font-mono-tabular text-emerald-300">{chroma.similarity}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              value={chroma.similarity}
              onChange={(e) => setChroma({ similarity: Number(e.target.value), enabled: true })}
              className="w-full studio-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-white/70 mb-1">
              <span>Edge Smoothness</span>
              <span className="font-mono-tabular text-white">{chroma.smoothness}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={chroma.smoothness}
              onChange={(e) => setChroma({ smoothness: Number(e.target.value), enabled: true })}
              className="w-full studio-slider"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-white/70 mb-1">
              <span>Spill Reduction (Edge Color Clean)</span>
              <span className="font-mono-tabular text-white">{chroma.spillReduction}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={chroma.spillReduction}
              onChange={(e) => setChroma({ spillReduction: Number(e.target.value), enabled: true })}
              className="w-full studio-slider"
            />
          </div>
        </div>

        <p className="text-[11px] text-white/40 leading-relaxed">
          Tip: Add a green-screen video or photo in <strong>PiP</strong> over your background video, then turn on Chroma Key or AI Cutout for a clean overlay.
        </p>
      </div>
    );
  }

  if (activeTool === 'effects') {
    const activeClip = selectedClip || project.clips[0] || null;
    const isWhole = effectScope === 'all' || !activeClip;
    const currentEffect: VideoEffectId = isWhole
      ? (project.globalEffect || 'none')
      : ((activeClip?.effect && activeClip.effect !== 'none'
          ? activeClip.effect
          : project.globalEffect) || 'none');
    const currentIntensity = isWhole
      ? (project.globalEffectIntensity ?? 75)
      : (activeClip?.effect && activeClip.effect !== 'none'
          ? (activeClip.effectIntensity ?? 75)
          : (project.globalEffectIntensity ?? 75));
    const currentColor = isWhole
      ? (project.globalEffectColor || '#FFFFFF')
      : ((activeClip?.effect && activeClip.effect !== 'none'
          ? activeClip.effectColor
          : project.globalEffectColor) || '#FFFFFF');

    const applyEffect = (effect: VideoEffectId) => {
      if (isWhole) {
        onUpdateProject((prev) => ({
          ...prev,
          globalEffect: effect,
          globalEffectIntensity: prev.globalEffectIntensity ?? 75,
          globalEffectColor: prev.globalEffectColor || '#FFFFFF',
          clips: prev.clips.map((c) => ({
            ...c,
            effect,
            effectIntensity: prev.globalEffectIntensity ?? 75,
            effectColor: prev.globalEffectColor || '#FFFFFF',
          })),
        }));
      } else if (activeClip) {
        onUpdateProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) =>
            c.id === activeClip.id
              ? {
                  ...c,
                  effect,
                  effectIntensity: c.effectIntensity ?? 75,
                  effectColor: c.effectColor || prev.globalEffectColor || '#FFFFFF',
                }
              : c
          ),
        }));
      }
    };

    const setIntensity = (val: number) => {
      if (isWhole) {
        onUpdateProject((prev) => ({
          ...prev,
          globalEffectIntensity: val,
          clips: prev.clips.map((c) => ({ ...c, effectIntensity: val })),
        }));
      } else if (activeClip) {
        onUpdateProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) =>
            c.id === activeClip.id ? { ...c, effectIntensity: val } : c
          ),
        }));
      }
    };

    const setEffectColor = (hex: string) => {
      if (isWhole) {
        onUpdateProject((prev) => ({
          ...prev,
          globalEffectColor: hex,
          clips: prev.clips.map((c) => ({ ...c, effectColor: hex })),
        }));
      } else if (activeClip) {
        onUpdateProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) =>
            c.id === activeClip.id ? { ...c, effectColor: hex } : c
          ),
        }));
      }
    };

    const applyToWholeTimeline = () => {
      onUpdateProject((prev) => ({
        ...prev,
        globalEffect: currentEffect,
        globalEffectIntensity: currentIntensity,
        globalEffectColor: currentColor,
        clips: prev.clips.map((c) => ({
          ...c,
          effect: currentEffect,
          effectIntensity: currentIntensity,
          effectColor: currentColor,
        })),
      }));
      setEffectScope('all');
    };

    const supportsColor = COLORABLE_EFFECTS.has(currentEffect);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Video Effects</h3>
            <p className="text-xs text-white/50 mt-0.5">
              {isWhole
                ? 'Applying across entire timeline'
                : `Only on "${activeClip?.name || 'clip'}"`}
            </p>
          </div>
          {currentEffect !== 'none' && (
            <button
              type="button"
              onClick={() => applyEffect('none')}
              className="text-xs text-amber-400 hover:text-amber-300"
            >
              Clear
            </button>
          )}
        </div>

        {/* Scope Switch: Whole Timeline vs Selected Clip */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#191C24] border border-white/8">
          <button
            type="button"
            onClick={() => setEffectScope('all')}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
              isWhole ? 'bg-amber-500 text-[#090A0D]' : 'text-white/65 hover:text-white'
            }`}
          >
            Whole Timeline
          </button>
          <button
            type="button"
            disabled={!activeClip}
            onClick={() => setEffectScope('clip')}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
              !isWhole ? 'bg-amber-500 text-[#090A0D]' : 'text-white/65 hover:text-white'
            }`}
          >
            This Clip Only
          </button>
        </div>

        {/* Intensity Slider (Light ↔ Strong) right at top whenever effect is active */}
        {currentEffect !== 'none' && (
          <div className="p-3 rounded-xl bg-[#191C24] border border-white/10 space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-white/80 font-medium">Strength (Light ↔ Strong)</span>
                <span className="font-mono-tabular text-amber-400">{currentIntensity}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={currentIntensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>

            {/* Color Picker for Snow Fall, Bokeh, Glow, Sun Leak, Neon, Flash */}
            {supportsColor && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-white/75 font-medium">Effect Color</span>
                  <input
                    type="color"
                    value={currentColor}
                    onChange={(e) => setEffectColor(e.target.value)}
                    aria-label="Custom effect color"
                    className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {EFFECT_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setEffectColor(sw.hex)}
                      title={sw.label}
                      aria-label={`Set effect color ${sw.label}`}
                      style={{ backgroundColor: sw.hex }}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        currentColor.toLowerCase() === sw.hex.toLowerCase()
                          ? 'border-amber-400 scale-110'
                          : 'border-white/25'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={applyToWholeTimeline}
              className="w-full min-h-[38px] rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 text-xs font-semibold transition-colors"
            >
              Apply to Whole Timeline (All Clips)
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {VIDEO_EFFECTS.map((fx) => {
            const active = currentEffect === fx.id;
            return (
              <button
                key={fx.id}
                type="button"
                onClick={() => applyEffect(fx.id)}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/75 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/80 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        active && COLORABLE_EFFECTS.has(fx.id) ? currentColor : fx.accent,
                    }}
                  />
                  <span className="text-xs font-semibold truncate">{fx.label}</span>
                </div>
                <div className="text-[10px] text-white/45 truncate mt-1">{fx.description}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeTool === 'stickers') {
    const stickersList = project.stickers || [];
    const filteredPresets = STICKER_PRESETS.filter((p) => p.category === stickerCat);

    const updateSelectedSticker = (patch: Partial<StickerOverlay>) => {
      if (!selectedSticker) return;
      onUpdateProject((prev) => ({
        ...prev,
        stickers: (prev.stickers || []).map((s) =>
          s.id === selectedSticker.id ? { ...s, ...patch } : s
        ),
      }));
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Stickers &amp; Badges</h3>
          <p className="text-xs text-white/50 mt-0.5">
            Tap any sticker to add. Drag directly on preview to move or resize.
          </p>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {STICKER_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setStickerCat(cat.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                stickerCat === cat.id
                  ? 'bg-fuchsia-500 text-white'
                  : 'bg-[#191C24] text-white/65 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Sticker Picker Grid */}
        <div className="grid grid-cols-3 gap-2">
          {filteredPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onAddSticker(preset)}
              className="min-h-[58px] p-2 rounded-xl bg-[#191C24] hover:bg-white/12 border border-white/8 hover:border-fuchsia-400/60 flex flex-col items-center justify-center gap-1 transition-colors"
            >
              {preset.kind === 'social' ? (
                <SocialIconBadge id={preset.content} bgColor={preset.bgColor} size={30} />
              ) : preset.kind === 'badge' ? (
                <span
                  style={{ backgroundColor: preset.bgColor, color: preset.textColor }}
                  className="px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide max-w-full truncate"
                >
                  {preset.content}
                </span>
              ) : (
                <span className="text-2xl leading-none">{preset.content}</span>
              )}
              <span className="text-[10px] text-white/55 truncate max-w-full">{preset.label}</span>
            </button>
          ))}
        </div>

        {/* Active Stickers List */}
        {stickersList.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-white/8">
            <span className="block text-[11px] font-medium text-white/55">Added Stickers</span>
            {stickersList.map((st) => (
              <div
                key={st.id}
                onClick={() => onSelectSticker(st.id)}
                className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer ${
                  selectedSticker?.id === st.id
                    ? 'bg-fuchsia-500/18 border-fuchsia-400/70 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/75'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  {st.kind === 'social' ? (
                    <SocialIconBadge id={st.content} bgColor={st.bgColor} size={22} />
                  ) : (
                    <span className="text-sm">{st.kind === 'emoji' ? st.content : '🏷️'}</span>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{st.label}</div>
                    <div className="text-[10px] font-mono-tabular text-white/45">
                      {formatMMSS(st.startTime)} – {formatMMSS(st.endTime)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateProject((prev) => ({
                      ...prev,
                      stickers: (prev.stickers || []).filter((x) => x.id !== st.id),
                    }));
                  }}
                  aria-label="Delete sticker"
                  className="p-1 text-white/45 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Selected Sticker Controls */}
        {selectedSticker && (
          <div className="space-y-3 pt-2 border-t border-white/8">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-white/55 mb-1">Start (s)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={Number(selectedSticker.startTime.toFixed(1))}
                  onChange={(e) =>
                    updateSelectedSticker({ startTime: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#191C24] border border-white/12 text-xs text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] text-white/55 mb-1">End (s)</label>
                <input
                  type="number"
                  min={0.2}
                  step={0.1}
                  value={Number(selectedSticker.endTime.toFixed(1))}
                  onChange={(e) =>
                    updateSelectedSticker({
                      endTime: Math.max(selectedSticker.startTime + 0.2, Number(e.target.value)),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#191C24] border border-white/12 text-xs text-white font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Size</span>
                <span className="font-mono-tabular text-white">{Math.round(selectedSticker.size)}%</span>
              </div>
              <input
                type="range"
                min={8}
                max={55}
                value={selectedSticker.size}
                onChange={(e) => updateSelectedSticker({ size: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Rotation</span>
                <span className="font-mono-tabular text-white">{Math.round(selectedSticker.rotation)}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={selectedSticker.rotation}
                onChange={(e) => updateSelectedSticker({ rotation: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Opacity</span>
                <span className="font-mono-tabular text-white">
                  {Math.round((selectedSticker.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={selectedSticker.opacity ?? 1}
                onChange={(e) => updateSelectedSticker({ opacity: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <span className="block text-xs text-white/70 mb-1.5">Animation</span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'pop', label: 'Pop' },
                  { id: 'bounce', label: 'Bounce' },
                  { id: 'float', label: 'Float' },
                  { id: 'pulse', label: 'Pulse' },
                  { id: 'spin', label: 'Spin' },
                  { id: 'none', label: 'None' },
                ] as { id: StickerAnimation; label: string }[]).map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => updateSelectedSticker({ animation: anim.id })}
                    className={`py-1.5 rounded-lg border text-xs font-medium ${
                      selectedSticker.animation === anim.id
                        ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                        : 'bg-[#191C24] border-white/8 text-white/65'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTool === 'pip') {
    const pipsList = project.pips || [];
    const updateSelectedPip = (patch: Partial<PipOverlay>) => {
      if (!selectedPip) return;
      onUpdateProject((prev) => ({
        ...prev,
        pips: (prev.pips || []).map((p) => (p.id === selectedPip.id ? { ...p, ...patch } : p)),
      }));
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Picture in Picture (PiP)</h3>
          <p className="text-xs text-white/50 mt-0.5">
            Add a photo or video overlay on top of your main video. Drag directly on screen to place or resize.
          </p>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 min-h-[84px] rounded-xl border border-dashed border-cyan-400/50 bg-cyan-500/8 hover:bg-cyan-500/15 cursor-pointer transition-colors px-3 py-4 text-center">
          <Upload className="w-5 h-5 text-cyan-300" />
          <span className="text-xs font-semibold text-white">Add PiP Photo or Video</span>
          <span className="text-[11px] text-white/50">Logo, reaction clip, watermark, overlay</span>
          <input
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                onUploadPip(f);
                e.target.value = '';
              }
            }}
          />
        </label>

        {pipsList.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <span className="block text-[11px] font-medium text-white/55">PiP Layers</span>
            {pipsList.map((p) => (
              <div
                key={p.id}
                onClick={() => onSelectPip(p.id)}
                className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer ${
                  selectedPip?.id === p.id
                    ? 'bg-cyan-500/18 border-cyan-400/70 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/75'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{p.name}</div>
                  <div className="text-[10px] font-mono-tabular text-white/45">
                    {formatMMSS(p.startTime)} – {formatMMSS(p.endTime)} · {p.kind}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateProject((prev) => ({
                      ...prev,
                      pips: (prev.pips || []).filter((x) => x.id !== p.id),
                    }));
                  }}
                  aria-label="Delete PiP layer"
                  className="p-1 text-white/45 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {selectedPip && (
          <div className="space-y-3 pt-2 border-t border-white/8">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-white/55 mb-1">Start (s)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={Number(selectedPip.startTime.toFixed(1))}
                  onChange={(e) =>
                    updateSelectedPip({ startTime: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#191C24] border border-white/12 text-xs text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] text-white/55 mb-1">End (s)</label>
                <input
                  type="number"
                  min={0.2}
                  step={0.1}
                  value={Number(selectedPip.endTime.toFixed(1))}
                  onChange={(e) =>
                    updateSelectedPip({
                      endTime: Math.max(selectedPip.startTime + 0.2, Number(e.target.value)),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#191C24] border border-white/12 text-xs text-white font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Size</span>
                <span className="font-mono-tabular text-white">{Math.round(selectedPip.size)}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={92}
                value={selectedPip.size}
                onChange={(e) => updateSelectedPip({ size: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Opacity</span>
                <span className="font-mono-tabular text-white">
                  {Math.round((selectedPip.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={selectedPip.opacity ?? 1}
                onChange={(e) => updateSelectedPip({ opacity: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-white/65 mb-1">
                  <span>Corners</span>
                  <span className="font-mono-tabular">{Math.round(selectedPip.borderRadius)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={selectedPip.borderRadius}
                  onChange={(e) => updateSelectedPip({ borderRadius: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-white/65 mb-1">
                  <span>Border</span>
                  <span className="font-mono-tabular">{selectedPip.borderWidth}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={selectedPip.borderWidth}
                  onChange={(e) => updateSelectedPip({ borderWidth: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSelectedPip({ flipX: !selectedPip.flipX })}
                className={`min-h-[38px] rounded-lg border text-xs font-medium flex items-center justify-center gap-1 ${
                  selectedPip.flipX
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#191C24] border-white/10 text-white/75'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                Flip
              </button>
              <button
                type="button"
                onClick={() => updateSelectedPip({ rotation: (selectedPip.rotation + 15) % 360 })}
                className="min-h-[38px] rounded-lg border bg-[#191C24] border-white/10 text-xs font-medium text-white/75 flex items-center justify-center gap-1"
              >
                <RotateCw className="w-3.5 h-3.5" />
                {selectedPip.rotation}°
              </button>
            </div>

            {selectedPip.kind === 'video' && (
              <div className="space-y-2.5 pt-2 border-t border-white/8">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-white/80">PiP Video Audio</span>
                  <button
                    type="button"
                    onClick={() => updateSelectedPip({ muted: !selectedPip.muted })}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                      selectedPip.muted
                        ? 'bg-red-500/18 border-red-400/60 text-red-300'
                        : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                    }`}
                  >
                    {selectedPip.muted ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>Muted</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Sound On</span>
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-white/65 mb-1">
                    <span>Volume</span>
                    <span className="font-mono-tabular text-white">
                      {selectedPip.muted ? '0%' : `${Math.round((selectedPip.volume ?? 1) * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={selectedPip.muted ? 0 : (selectedPip.volume ?? 1)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      updateSelectedPip({ volume: v, muted: v === 0 });
                    }}
                    className="w-full studio-slider"
                  />
                </div>

                <button
                  type="button"
                  disabled={extractingAudio}
                  onClick={() => onExtractPipAudio(selectedPip)}
                  className="w-full min-h-[40px] rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-300 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                >
                  <AudioLines className="w-4 h-4" />
                  <span>{extractingAudio ? 'Extracting Audio...' : 'Extract Audio from PiP Video'}</span>
                </button>
              </div>
            )}

            {onOpenCutout && (
              <button
                type="button"
                onClick={onOpenCutout}
                className="w-full min-h-[42px] rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/45 text-teal-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                <span>Chroma Key &amp; AI BG Remover</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (activeTool === 'transitions') {
    const activeClip = selectedClip || project.clips[0] || null;
    if (!activeClip) {
      return <p className="text-xs text-white/45">Add clips to configure slide transitions.</p>;
    }

    const applyToAll = () => {
      onUpdateProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c, idx) =>
          idx === prev.clips.length - 1
            ? c
            : {
                ...c,
                transitionOut: activeClip.transitionOut,
                transitionDuration: activeClip.transitionDuration,
              }
        ),
      }));
    };

    return (
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-white">Slide Transitions</h3>
          <p className="text-xs text-white/50 mt-0.5">
            Outgoing transition after <span className="text-white/80">{activeClip.name}</span>.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {TRANSITION_OPTIONS.map((opt) => {
            const active = activeClip.transitionOut === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    clips: prev.clips.map((c) =>
                      c.id === activeClip.id ? { ...c, transitionOut: opt.id as TransitionType } : c
                    ),
                  }))
                }
                className={`min-h-[42px] px-3 rounded-lg border text-xs font-medium text-left transition-colors ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/70 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/70 hover:border-white/22'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-white/70">Transition Duration</span>
            <span className="font-mono-tabular text-white">{activeClip.transitionDuration.toFixed(1)}s</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={1.5}
            step={0.1}
            value={activeClip.transitionDuration}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                clips: prev.clips.map((c) =>
                  c.id === activeClip.id
                    ? { ...c, transitionDuration: Number(e.target.value) }
                    : c
                ),
              }))
            }
            className="w-full studio-slider"
          />
        </div>

        <button
          onClick={applyToAll}
          className="w-full min-h-[40px] rounded-xl bg-white/10 hover:bg-white/16 text-xs font-medium text-white transition-colors"
        >
          Apply to All Slides
        </button>
      </div>
    );
  }

  if (activeTool === 'filters') {
    const activeClip = selectedClip || project.clips[0] || null;
    if (!activeClip) {
      return <p className="text-xs text-white/45">Add clips to apply filters and color grading.</p>;
    }
    const adj = activeClip.adjustments;

    const applyFilterAll = () => {
      onUpdateProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => ({ ...c, adjustments: { ...adj } })),
      }));
    };

    const sliders: { key: keyof ColorAdjustments; label: string; min: number; max: number }[] = [
      { key: 'brightness', label: 'Brightness', min: -50, max: 50 },
      { key: 'contrast', label: 'Contrast', min: -50, max: 50 },
      { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
      { key: 'warmth', label: 'Warmth', min: -50, max: 50 },
      { key: 'blur', label: 'Soft Blur', min: 0, max: 12 },
      { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
    ];

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Filters &amp; Color</h3>
          <button
            onClick={() => updateSelectedAdj({ ...DEFAULT_ADJUSTMENTS })}
            className="text-xs text-amber-400 hover:text-amber-300"
          >
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {FILTER_PRESETS.map((preset) => {
            const active = adj.filter === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => updateSelectedAdj({ filter: preset.id })}
                className={`p-2 rounded-lg border flex items-center gap-2 text-left transition-colors ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/70 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/75 hover:border-white/22'
                }`}
              >
                <div className="w-7 h-7 rounded overflow-hidden relative shrink-0 bg-black">
                  {activeClip.src && activeClip.kind === 'image' && (
                    <img
                      src={activeClip.src}
                      alt=""
                      className="w-full h-full object-cover"
                      style={{ filter: preset.cssFilter || undefined }}
                    />
                  )}
                </div>
                <span className="text-xs font-medium truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-3 pt-2 border-t border-white/8">
          {sliders.map((s) => (
            <div key={s.key}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">{s.label}</span>
                <span className="font-mono-tabular text-white/85">{adj[s.key] as number}</span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={adj[s.key] as number}
                onChange={(e) => updateSelectedAdj({ [s.key]: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
          ))}
        </div>

        <button
          onClick={applyFilterAll}
          className="w-full min-h-[40px] rounded-xl bg-white/10 hover:bg-white/16 text-xs font-medium text-white transition-colors"
        >
          Apply Look to All Clips
        </button>
      </div>
    );
  }

  if (activeTool === 'text') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Text &amp; Titles</h3>
          <button
            onClick={onAddText}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#090A0D] text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Text</span>
          </button>
        </div>

        {project.texts.length > 0 && (
          <div className="space-y-1">
            {project.texts.map((t) => (
              <div
                key={t.id}
                onClick={() => onSelectText(t.id)}
                className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer ${
                  selectedText?.id === t.id
                    ? 'bg-sky-500/15 border-sky-400/70 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/75'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{t.text || 'Untitled'}</div>
                  <div className="text-[10px] font-mono-tabular text-white/45">
                    {formatMMSS(t.startTime)} – {formatMMSS(t.endTime)}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateProject((prev) => ({
                      ...prev,
                      texts: prev.texts.filter((x) => x.id !== t.id),
                    }));
                  }}
                  aria-label="Delete text overlay"
                  className="p-1 text-white/45 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {selectedText ? (
          <div className="space-y-3.5 pt-3 border-t border-white/8">
            <div>
              <label className="block text-xs text-white/70 mb-1">Caption Text</label>
              <textarea
                rows={2}
                value={selectedText.text}
                onChange={(e) => updateSelectedText({ text: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#191C24] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-white/55 mb-1">Start (s)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={Number(selectedText.startTime.toFixed(1))}
                  onChange={(e) => updateSelectedText({ startTime: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#191C24] border border-white/12 text-xs text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] text-white/55 mb-1">End (s)</label>
                <input
                  type="number"
                  min={0.2}
                  step={0.1}
                  value={Number(selectedText.endTime.toFixed(1))}
                  onChange={(e) =>
                    updateSelectedText({
                      endTime: Math.max(selectedText.startTime + 0.2, Number(e.target.value)),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#191C24] border border-white/12 text-xs text-white font-mono-tabular"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-[11px] text-white/60 mb-1">
                  <span>Pos X</span>
                  <span className="font-mono-tabular">{Math.round(selectedText.x)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedText.x}
                  onChange={(e) => updateSelectedText({ x: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-white/60 mb-1">
                  <span>Pos Y</span>
                  <span className="font-mono-tabular">{Math.round(selectedText.y)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedText.y}
                  onChange={(e) => updateSelectedText({ y: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Font Size</span>
                <span className="font-mono-tabular text-white">{selectedText.fontSize}px</span>
              </div>
              <input
                type="range"
                min={28}
                max={120}
                value={selectedText.fontSize}
                onChange={(e) => updateSelectedText({ fontSize: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <span className="block text-xs text-white/70 mb-1.5">Color</span>
              <div className="flex items-center gap-2">
                {TEXT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => updateSelectedText({ color: hex })}
                    style={{ backgroundColor: hex }}
                    aria-label={`Set text color ${hex}`}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      selectedText.color === hex
                        ? 'border-amber-400 scale-110'
                        : 'border-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Backdrop Box</span>
                <span className="font-mono-tabular text-white">
                  {Math.round(selectedText.bgOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={selectedText.bgOpacity}
                onChange={(e) => updateSelectedText({ bgOpacity: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div>
              <span className="block text-xs text-white/70 mb-1.5">Animation</span>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'none', label: 'None' },
                  { id: 'fade', label: 'Fade' },
                  { id: 'slide-up', label: 'Slide Up' },
                  { id: 'zoom-pop', label: 'Zoom Pop' },
                ] as const).map((anim) => (
                  <button
                    key={anim.id}
                    onClick={() => updateSelectedText({ animation: anim.id })}
                    className={`py-1.5 rounded-lg border text-xs font-medium ${
                      selectedText.animation === anim.id
                        ? 'bg-amber-500/15 border-amber-500/70 text-white'
                        : 'bg-[#191C24] border-white/8 text-white/65'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-white/40 pt-2">Select a title above or click Add Text.</p>
        )}
      </div>
    );
  }

  if (activeTool === 'audio') {
    const audio = selectedAudio;
    const videoClips = project.clips.filter((c) => c.kind === 'video');
    const extractSource = selectedClip?.kind === 'video' ? selectedClip : videoClips[0] || null;
    const safeTargetLayer = Math.max(0, Math.min(audioLayerCount - 1, activeAudioLayer));

    const updateSelectedAudio = (patch: Partial<NonNullable<typeof audio>>) => {
      if (!audio) return;
      onUpdateProject((prev) => {
        const list = getAllAudioClips(prev);
        const next = list.map((c) => (c.id === audio.id ? { ...c, ...patch } : c));
        return setProjectAudioClips(prev, next);
      });
    };

    const removeAudioClip = (id: string) => {
      onUpdateProject((prev) => {
        const next = getAllAudioClips(prev).filter((c) => c.id !== id);
        return setProjectAudioClips(prev, next);
      });
      if (selectedAudioId === id) {
        onSelectAudio(null);
      }
    };

    const handleDownloadTrack = () => {
      if (!audio?.src) return;
      const a = document.createElement('a');
      a.href = audio.src;
      a.download = `${audio.name || 'extracted-audio'}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Audio &amp; Music Layers</h3>
          <p className="text-xs text-white/50 mt-0.5">
            Select multiple audio files at once to place them side-by-side, or add new audio layers.
          </p>
        </div>

        {/* Audio Layer Picker + New Layer Button */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-white/60">
            <span>Target Layer for Import</span>
            <button
              type="button"
              onClick={onAddAudioLayer}
              className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              New Layer
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: audioLayerCount }).map((_, idx) => {
              const count = allAudioClips.filter((c) => (c.trackIndex ?? 0) === idx).length;
              const isActive = safeTargetLayer === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectAudioLayer(idx)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    isActive
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#191C24] border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  <span>A{idx + 1}</span>
                  <span className="text-[10px] opacity-70 font-mono-tabular">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 min-h-[82px] rounded-xl border border-dashed border-emerald-400/45 bg-emerald-500/8 hover:bg-emerald-500/14 cursor-pointer transition-colors px-3 py-4 text-center">
          <Upload className="w-5 h-5 text-emerald-400" />
          <span className="text-xs font-semibold text-white">
            Add Audio File(s) to Layer A{safeTargetLayer + 1}
          </span>
          <span className="text-[11px] text-white/50">
            Select 1 or many files · MP3, WAV, M4A, OGG
          </span>
          <input
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadAudioFiles(e.target.files, safeTargetLayer);
                e.target.value = '';
              }
            }}
          />
        </label>

        {extractSource && (
          <button
            type="button"
            disabled={extractingAudio}
            onClick={() => onExtractAudio(extractSource)}
            className="w-full min-h-[42px] rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-medium text-emerald-300 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <AudioLines className="w-4 h-4" />
            <span className="truncate px-2">
              {extractingAudio ? 'Extracting…' : `Extract from "${extractSource.name}"`}
            </span>
          </button>
        )}

        {/* Audio Clips List across all layers */}
        {allAudioClips.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-white/55">
              <span>Timeline Audio Clips ({allAudioClips.length})</span>
              <span className="text-white/40">Tap to edit</span>
            </div>
            <div className="max-h-44 overflow-y-auto studio-scroll space-y-1 pr-0.5">
              {(() => {
                const sorted = allAudioClips
                  .slice()
                  .sort((a, b) => (a.trackIndex ?? 0) - (b.trackIndex ?? 0) || (a.startOffset || 0) - (b.startOffset || 0));

                const swapWithNeighbor = (clipId: string, layerIdx: number, dir: -1 | 1) => {
                  const layerItems = sorted.filter((c) => (c.trackIndex ?? 0) === layerIdx);
                  const idx = layerItems.findIndex((c) => c.id === clipId);
                  const targetIdx = idx + dir;
                  if (idx < 0 || targetIdx < 0 || targetIdx >= layerItems.length) return;

                  const reordered = [...layerItems];
                  const [moved] = reordered.splice(idx, 1);
                  reordered.splice(targetIdx, 0, moved);

                  // Re-pack clips side-by-side in their new order starting at earliest offset on this layer
                  let cursor = Math.min(...layerItems.map((c) => Math.max(0, c.startOffset || 0)));
                  const newOffsets = new Map<string, number>();
                  for (const item of reordered) {
                    newOffsets.set(item.id, Number(cursor.toFixed(2)));
                    cursor += getAudioClipTimelineDuration(item);
                  }
                  onUpdateProject((prev) => {
                    const next = getAllAudioClips(prev).map((c) =>
                      newOffsets.has(c.id) ? { ...c, startOffset: newOffsets.get(c.id)! } : c
                    );
                    return setProjectAudioClips(prev, next);
                  });
                };

                return sorted.map((clip) => {
                  const isSel = audio?.id === clip.id;
                  const layerIdx = clip.trackIndex ?? 0;
                  const layerItems = sorted.filter((c) => (c.trackIndex ?? 0) === layerIdx);
                  const layerPos = layerItems.findIndex((c) => c.id === clip.id);
                  return (
                    <div
                      key={clip.id}
                      onClick={() => {
                        onSelectAudio(clip.id);
                        onSelectAudioLayer(layerIdx);
                      }}
                      className={`px-2 py-2 rounded-lg border flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-emerald-500/18 border-emerald-400/75 text-white'
                          : 'bg-[#191C24] border-white/8 text-white/75 hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono-tabular shrink-0">
                          A{layerIdx + 1}#{layerPos + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{clip.name}</div>
                          <div className="text-[10px] font-mono-tabular text-white/45">
                            @{formatShortDuration(clip.startOffset || 0)} · {formatMMSS(getAudioClipTimelineDuration(clip))}
                            {clip.muted ? ' · Silent' : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {layerItems.length > 1 && (
                          <>
                            <button
                              type="button"
                              disabled={layerPos === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                swapWithNeighbor(clip.id, layerIdx, -1);
                              }}
                              aria-label="Move audio earlier"
                              title="Move earlier"
                              className="p-1 rounded text-white/50 hover:text-emerald-300 disabled:opacity-25"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={layerPos === layerItems.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                swapWithNeighbor(clip.id, layerIdx, 1);
                              }}
                              aria-label="Move audio later"
                              title="Move later"
                              className="p-1 rounded text-white/50 hover:text-emerald-300 disabled:opacity-25"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeAudioClip(clip.id);
                          }}
                          aria-label={`Remove ${clip.name}`}
                          className="p-1 rounded text-white/45 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}

        {!audio && (
          <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-400/25 text-[11px] text-violet-200/85 leading-relaxed">
            Upload audio (single or multiple files) or drag files straight onto the editor to unlock <strong>14 Voice Changer &amp; Audio FX</strong> (Chipmunk, Deep, Monster, Robot, Alien, Echo, Reverb, Bass Boost &amp; Pitch).
          </div>
        )}

        {audio && (
          <div className="space-y-4 pt-3 border-t border-white/8">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-white truncate">{audio.name}</div>
                <div className="text-[11px] font-mono-tabular text-white/45">
                  Layer A{(audio.trackIndex ?? 0) + 1} · Length: {formatMMSS(audio.duration)}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={handleDownloadTrack}
                  title="Download audio file"
                  aria-label="Download audio"
                  className="p-2 rounded-lg bg-[#191C24] border border-white/8 text-white/75 hover:text-emerald-300"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => updateSelectedAudio({ muted: !audio.muted })}
                  aria-label="Toggle mute"
                  className="p-2 rounded-lg bg-[#191C24] border border-white/8 text-white/75 hover:text-white"
                >
                  {audio.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                </button>
                <button
                  onClick={() => removeAudioClip(audio.id)}
                  aria-label="Remove music"
                  className="p-2 rounded-lg bg-[#191C24] border border-white/8 text-white/55 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Start Time & Move to Layer */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-white/60 mb-1">Start Time (s)</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={Number((audio.startOffset || 0).toFixed(2))}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    updateSelectedAudio({ startOffset: val });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#191C24] border border-white/10 text-xs font-mono-tabular text-white focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-[11px] text-white/60 mb-1">Audio Layer</label>
                <select
                  value={audio.trackIndex ?? 0}
                  onChange={(e) => {
                    const nextLayer = Math.max(0, Number(e.target.value) || 0);
                    updateSelectedAudio({ trackIndex: nextLayer });
                    onSelectAudioLayer(nextLayer);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#191C24] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-400"
                >
                  {Array.from({ length: audioLayerCount }).map((_, idx) => (
                    <option key={idx} value={idx} className="bg-[#191C24] text-white">
                      Layer A{idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Audio Volume (0% - 200%) */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-white/70">Volume</span>
                <span className="font-mono-tabular text-white">
                  {audio.muted ? 'Silent' : `${Math.round(audio.volume * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={audio.muted ? 0 : audio.volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateSelectedAudio({ volume: v, muted: v === 0 });
                }}
                className="w-full studio-slider"
              />
            </div>

            {/* Audio Speed (0.25x - 4x) */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-white/70">Audio Speed</span>
                <span className="font-mono-tabular text-emerald-400">
                  {(audio.playbackRate ?? 1).toFixed(2).replace(/\.00$/, '')}×
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {SPEED_PRESETS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => updateSelectedAudio({ playbackRate: spd })}
                    className={`py-1.5 rounded-md text-[11px] font-mono-tabular border transition-colors ${
                      Math.abs((audio.playbackRate ?? 1) - spd) < 0.02
                        ? 'bg-emerald-500 border-emerald-500 text-[#090A0D] font-semibold'
                        : 'bg-[#191C24] border-white/8 text-white/70 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={0.25}
                max={4}
                step={0.05}
                value={audio.playbackRate ?? 1}
                onChange={(e) => updateSelectedAudio({ playbackRate: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-[11px] text-white/60 mb-1">
                  <span>Fade In</span>
                  <span className="font-mono-tabular">{audio.fadeIn.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.2}
                  value={audio.fadeIn}
                  onChange={(e) => updateSelectedAudio({ fadeIn: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-white/60 mb-1">
                  <span>Fade Out</span>
                  <span className="font-mono-tabular">{audio.fadeOut.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.2}
                  value={audio.fadeOut}
                  onChange={(e) => updateSelectedAudio({ fadeOut: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-white/75 cursor-pointer py-1">
              <span>Loop audio to match video duration</span>
              <input
                type="checkbox"
                checked={audio.loop}
                onChange={(e) => updateSelectedAudio({ loop: e.target.checked })}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            {/* Voice Changer & Audio Effects */}
            <div className="space-y-3 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-white">Voice Changer &amp; Audio FX</h4>
                  <p className="text-[10px] text-white/45 mt-0.5">
                    {processingVoice
                      ? 'Applying effect...'
                      : 'Tap any voice preset (non-destructive, sync-safe)'}
                  </p>
                </div>
                {(audio.voiceEffect && audio.voiceEffect !== 'none') && (
                  <button
                    type="button"
                    disabled={processingVoice}
                    onClick={() => onApplyVoiceEffect('none', 0, 0)}
                    className="text-[11px] text-amber-400 hover:text-amber-300 disabled:opacity-50"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {VOICE_EFFECTS.map((fx) => {
                  const active = (audio.voiceEffect || 'none') === fx.id;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      disabled={processingVoice}
                      onClick={() => {
                        setVoicePitchDraft(fx.defaultPitch);
                        onApplyVoiceEffect(fx.id, voiceIntensityDraft, fx.id === 'none' ? 0 : undefined);
                      }}
                      className={`p-2 rounded-xl border text-left transition-colors disabled:opacity-50 ${
                        active
                          ? 'bg-violet-500/20 border-violet-400/80 text-white'
                          : 'bg-[#191C24] border-white/8 text-white/80 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: fx.accent }}
                        />
                        <span className="text-xs font-semibold truncate">{fx.label}</span>
                      </div>
                      <div className="text-[10px] text-white/45 truncate mt-0.5">
                        {fx.description}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Effect Strength & Manual Pitch Fine-Tune */}
              <div className="p-3 rounded-xl bg-[#191C24] border border-white/8 space-y-2.5">
                <div>
                  <div className="flex justify-between text-[11px] text-white/70 mb-1">
                    <span>Effect Strength</span>
                    <span className="font-mono-tabular text-violet-300">{voiceIntensityDraft}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    step={5}
                    value={voiceIntensityDraft}
                    onChange={(e) => setVoiceIntensityDraft(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-white/70 mb-1">
                    <span>Pitch Shift (Voice Tone)</span>
                    <span className="font-mono-tabular text-amber-300">
                      {voicePitchDraft > 0 ? `+${voicePitchDraft}` : voicePitchDraft} st
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={voicePitchDraft}
                    onChange={(e) => setVoicePitchDraft(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                  <div className="flex justify-between text-[9px] text-white/35 mt-0.5">
                    <span>Deep (-12)</span>
                    <span>Normal (0)</span>
                    <span>High (+12)</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={processingVoice}
                  onClick={() =>
                    onApplyVoiceEffect(
                      audio.voiceEffect || 'none',
                      voiceIntensityDraft,
                      voicePitchDraft
                    )
                  }
                  className="w-full min-h-[38px] rounded-lg bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/50 text-violet-200 text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  {processingVoice ? 'Processing Voice...' : 'Apply Strength & Pitch'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Canvas & Aspect Ratio panel
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-white">Canvas &amp; Ratio</h3>
        <p className="text-xs text-white/50 mt-0.5">
          Switch seamlessly between 9:16 Reels, 16:9 YouTube, 1:1, or 4:5 with 4K output.
        </p>
      </div>

      <div>
        <label className="block text-xs text-white/70 mb-1.5">Project Name</label>
        <input
          type="text"
          value={project.name}
          onChange={(e) => onUpdateProject((prev) => ({ ...prev, name: e.target.value }))}
          className="w-full px-3 py-2 rounded-lg bg-[#191C24] border border-white/12 text-xs text-white focus:outline-none focus:border-amber-400"
        />
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-white/75">Aspect Ratio</span>
        <div className="grid grid-cols-2 gap-2">
          {ASPECT_RATIOS.map((ar) => {
            const active = project.aspectRatio === ar.id;
            const dims4k = getOutputDimensions(ar.id, '4k');
            return (
              <button
                key={ar.id}
                onClick={() => onUpdateProject((prev) => ({ ...prev, aspectRatio: ar.id as AspectRatioId }))}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/70 text-white'
                    : 'bg-[#191C24] border-white/8 text-white/75 hover:border-white/22'
                }`}
              >
                <div className="text-sm font-semibold font-mono-tabular">{ar.label}</div>
                <div className="text-[11px] text-white/50 truncate mt-0.5">{ar.platform}</div>
                <div className="text-[10px] font-mono-tabular text-amber-400/90 mt-1">
                  4K: {dims4k.width}×{dims4k.height}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-white/75 mb-2">Background Color</span>
        <div className="flex items-center gap-2.5">
          {BG_COLORS.map((hex) => (
            <button
              key={hex}
              onClick={() => onUpdateProject((prev) => ({ ...prev, bgColor: hex }))}
              style={{ backgroundColor: hex }}
              aria-label={`Set background ${hex}`}
              className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                project.bgColor === hex ? 'border-amber-400 scale-110' : 'border-white/20'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
