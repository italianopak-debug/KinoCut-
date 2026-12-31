export type AspectRatioId = '9:16' | '16:9' | '1:1' | '4:5';

export type ResolutionTier = '720p' | '1080p' | '2k' | '4k';

export type MotionStyleId =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'pan-up'
  | 'pan-down'
  | 'zoom-in-left'
  | 'zoom-in-right'
  | 'zoom-out-up'
  | 'zoom-out-down';

export type MotionEasing = 'ease-in-out' | 'linear' | 'drift';

export type TransitionType =
  | 'none'
  | 'crossfade'
  | 'fade-black'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-in'
  | 'flash-white';

export type FilterPresetId =
  | 'original'
  | 'cinema-warm'
  | 'moody-teal'
  | 'noir-bw'
  | 'golden-hour'
  | 'vintage-film'
  | 'crisp-vivid'
  | 'soft-matte';

export type VideoEffectId =
  | 'none'
  | 'vhs-retro'
  | 'glitch-rgb'
  | 'film-grain'
  | 'dream-glow'
  | 'flash-strobe'
  | 'camera-shake'
  | 'heartbeat-zoom'
  | 'sun-leak'
  | 'snow-fall'
  | 'snow-bokeh'
  | 'cinema-bars'
  | 'neon-frame'
  | 'vignette-pulse'
  | 'sepia-flicker'
  | 'chromatic-split'
  | 'rain-drops'
  | 'heart-rain'
  | 'star-sparkle'
  | 'fire-sparks'
  | 'light-rays'
  | 'speed-lines'
  | 'mist-fog'
  | 'focus-blur'
  | 'polaroid-frame'
  | 'rgb-wave'
  | 'confetti-party'
  | 'cherry-blossom'
  | 'aurora-glow'
  | 'lightning-flash'
  | 'laser-beams'
  | 'matrix-rain'
  | 'prism-flare'
  | 'bubble-float'
  | 'film-frame'
  | 'neon-pulse';

export type VoiceEffectId =
  | 'none'
  | 'chipmunk'
  | 'baby'
  | 'deep'
  | 'monster'
  | 'robot'
  | 'alien'
  | 'echo'
  | 'reverb'
  | 'stadium'
  | 'radio'
  | 'bass-boost'
  | 'studio'
  | 'underwater';

export type StickerAnimation = 'none' | 'pop' | 'bounce' | 'float' | 'pulse' | 'spin' | 'fade';

export type StickerCategory =
  | 'social'
  | 'badges'
  | 'emojis'
  | 'hearts'
  | 'creator'
  | 'blessings'
  | 'arrows'
  | 'frames';

export interface StickerOverlay {
  id: string;
  presetId: string;
  label: string;
  kind: 'emoji' | 'badge' | 'symbol' | 'social';
  content: string; // emoji char, badge text, symbol key, or social icon id
  bgColor?: string;
  textColor?: string;
  startTime: number;
  endTime: number;
  x: number; // 0..100 (% of width)
  y: number; // 0..100 (% of height)
  size: number; // relative to min(cw, ch) * 100 (e.g. 16 = 16%)
  rotation: number; // degrees -180..180
  opacity: number; // 0..1
  animation: StickerAnimation;
}

export type FitMode = 'cover' | 'contain-blur';

export type DistributionMode = 'equal' | 'dynamic';

export type TextAnimation = 'none' | 'fade' | 'slide-up' | 'zoom-pop';

export interface CropRect {
  x: number; // 0..1 left fraction
  y: number; // 0..1 top fraction
  width: number; // 0.1..1 width fraction
  height: number; // 0.1..1 height fraction
}

export interface ColorAdjustments {
  filter: FilterPresetId;
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -100 to 100
  warmth: number; // -50 to 50
  blur: number; // 0 to 12
  vignette: number; // 0 to 100
}

export interface ChromaKeySettings {
  enabled: boolean;
  color: string; // hex e.g. '#00FF00', '#0000FF', '#000000', '#FFFFFF'
  similarity: number; // 0..100 (default 42)
  smoothness: number; // 0..100 (default 18)
  spillReduction: number; // 0..100 (default 38)
}

export interface AiBgSettings {
  enabled: boolean;
  mode: 'person' | 'subject';
  threshold: number; // 0..100 (default 50)
  softness: number; // 0..100 (default 25)
  appliedToStill?: boolean; // true once photo was baked to transparent cutout PNG
}

export interface MediaClip {
  id: string;
  name: string;
  kind: 'image' | 'video';
  src: string; // runtime URL or bundled asset path
  mediaKey?: string; // IndexedDB key for user-uploaded files
  originalMediaKey?: string; // original photo blob before AI cutout
  originalSrc?: string; // original photo src before AI cutout
  duration: number; // seconds on timeline
  sourceDuration?: number; // original video duration if video
  trimStart: number; // seconds offset into video
  motion: MotionStyleId;
  motionIntensity: number; // 0 to 100 (default 65)
  transitionOut: TransitionType;
  transitionDuration: number; // 0.2 to 1.5s
  fitMode: FitMode;
  flipX: boolean;
  rotation: 0 | 90 | 180 | 270;
  playbackRate: number; // 0.25 to 4.0 (video)
  volume?: number; // 0..2 (video audio, default 1)
  muted?: boolean; // silent video clip
  crop?: CropRect; // normalized non-destructive source crop
  offsetX?: number; // free screen X offset (% of canvas width)
  offsetY?: number; // free screen Y offset (% of canvas height)
  scale?: number; // free scale multiplier (0.2..3, default 1)
  chromaKey?: ChromaKeySettings; // green screen / color key remover
  aiBgRemove?: AiBgSettings; // AI background remover
  effect?: VideoEffectId; // per-clip visual effect
  effectIntensity?: number; // 0..100 (default 70)
  effectColor?: string; // custom color for snow/neon/glow effects
  adjustments: ColorAdjustments;
}

export interface PipOverlay {
  id: string;
  name: string;
  kind: 'image' | 'video';
  src: string;
  mediaKey?: string;
  originalMediaKey?: string;
  originalSrc?: string;
  startTime: number;
  endTime: number;
  trimStart: number;
  x: number; // 0..100 (% of width)
  y: number; // 0..100 (% of height)
  size: number; // % of min(cw, ch) (15..90)
  opacity: number; // 0..1
  borderRadius: number; // 0..50 (%)
  borderWidth: number; // 0..10
  borderColor: string;
  rotation: number; // -180..180
  flipX: boolean;
  muted?: boolean;
  volume?: number; // 0..1
  chromaKey?: ChromaKeySettings;
  aiBgRemove?: AiBgSettings;
}

export interface TextOverlay {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  x: number; // 0..100 (% of width)
  y: number; // 0..100 (% of height)
  fontSize: number; // relative to 1080 height (e.g. 64)
  color: string;
  bgColor: string;
  bgOpacity: number; // 0..1
  fontWeight: 500 | 600 | 700;
  align: 'left' | 'center' | 'right';
  animation: TextAnimation;
  shadow: boolean;
}

export interface AudioTrack {
  id: string;
  name: string;
  src: string;
  mediaKey?: string;
  originalMediaKey?: string; // original audio blob before voice changer
  originalSrc?: string; // original audio src before voice changer
  startOffset?: number; // seconds offset on timeline (default 0)
  duration: number;
  volume: number; // 0..2
  playbackRate?: number; // 0.25 to 4.0 (default 1)
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  loop: boolean;
  muted: boolean;
  voiceEffect?: VoiceEffectId;
  voiceIntensity?: number; // 0..100 (default 80)
  voicePitch?: number; // -12..12 semitones manual override
  trackIndex?: number; // 0 = Layer 1, 1 = Layer 2, etc.
  peaks: number[]; // normalized 0..1 waveform bars
}

export interface AutoSlideshowConfig {
  targetDuration: number; // 3 seconds to unlimited
  distribution: DistributionMode;
  autoRandomizeOnAdd: boolean;
  motionEasing: MotionEasing;
  defaultIntensity: number; // 0..100
}

export interface ExportSettings {
  mode: 'video' | 'audio';
  resolution: ResolutionTier;
  fps: 24 | 30 | 60;
  format: 'auto' | 'mp4' | 'webm';
  bitrateMbps?: number; // undefined = Auto recommended bitrate
}

export interface TrackStates {
  videoMuted: boolean; // silent all video clips
  videoHidden: boolean; // hide/disable video track rendering
  audioMuted: boolean; // silent audio track
  textHidden: boolean; // hide/disable text overlays
  stickerHidden?: boolean; // hide/disable sticker overlays
  pipHidden?: boolean; // hide/disable PiP overlays
}

export interface ProjectState {
  id: string;
  name: string;
  aspectRatio: AspectRatioId;
  clips: MediaClip[];
  texts: TextOverlay[];
  stickers?: StickerOverlay[];
  pips?: PipOverlay[];
  audio: AudioTrack | null;
  audioClips?: AudioTrack[];
  audioLayerCount?: number;
  autoConfig: AutoSlideshowConfig;
  trackStates?: TrackStates;
  globalEffect?: VideoEffectId;
  globalEffectIntensity?: number;
  globalEffectColor?: string;
  bgColor: string;
  updatedAt: number;
}

export type EditorTool =
  | 'auto'
  | 'media'
  | 'motion'
  | 'cutout'
  | 'effects'
  | 'transitions'
  | 'filters'
  | 'text'
  | 'stickers'
  | 'pip'
  | 'audio'
  | 'canvas';

export interface ExportedFileRecord {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  kind: 'video' | 'audio';
  extension: string;
  mimeType: string;
  sizeBytes: number;
  duration: number;
  width?: number;
  height?: number;
  createdAt: number;
  blobKey: string; // empty string if blob exceeded quota and only metadata/native save exists
  savedLocation?: string;
}
