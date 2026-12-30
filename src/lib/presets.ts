import type {
  AspectRatioId,
  ColorAdjustments,
  DistributionMode,
  FilterPresetId,
  MediaClip,
  MotionStyleId,
  ProjectState,
  ResolutionTier,
  TransitionType,
} from '../types/editor';

export interface AspectRatioSpec {
  id: AspectRatioId;
  label: string;
  platform: string;
  width: number;
  height: number;
}

export const ASPECT_RATIOS: AspectRatioSpec[] = [
  { id: '9:16', label: '9:16', platform: 'Reels / Shorts / TikTok', width: 9, height: 16 },
  { id: '16:9', label: '16:9', platform: 'YouTube / Widescreen', width: 16, height: 9 },
  { id: '1:1', label: '1:1', platform: 'Square Post', width: 1, height: 1 },
  { id: '4:5', label: '4:5', platform: 'Instagram Feed', width: 4, height: 5 },
];

export function getOutputDimensions(
  aspectRatio: AspectRatioId,
  resolution: ResolutionTier
): { width: number; height: number } {
  // Base long edge sizes for crisp standard video frames
  const longEdgeMap: Record<ResolutionTier, number> = {
    '720p': 1280,
    '1080p': 1920,
    '2k': 2560,
    '4k': 3840,
  };
  const longEdge = longEdgeMap[resolution];

  switch (aspectRatio) {
    case '16:9':
      return { width: longEdge, height: Math.round((longEdge * 9) / 16 / 2) * 2 };
    case '9:16':
      return { width: Math.round((longEdge * 9) / 16 / 2) * 2, height: longEdge };
    case '1:1': {
      const side = resolution === '4k' ? 2160 : resolution === '2k' ? 1440 : resolution === '1080p' ? 1080 : 720;
      return { width: side, height: side };
    }
    case '4:5': {
      const h = resolution === '4k' ? 2160 : resolution === '2k' ? 1600 : resolution === '1080p' ? 1350 : 900;
      return { width: Math.round((h * 4) / 5 / 2) * 2, height: h };
    }
  }
}

export const RESOLUTION_OPTIONS: { id: ResolutionTier; label: string; tag: string }[] = [
  { id: '720p', label: '720p HD', tag: 'Fast share' },
  { id: '1080p', label: '1080p Full HD', tag: 'Recommended' },
  { id: '2k', label: '2K QHD', tag: 'High detail' },
  { id: '4k', label: '4K Ultra HD', tag: 'Maximum quality' },
];

export const DURATION_PRESETS: { label: string; seconds: number }[] = [
  { label: '3s', seconds: 3 },
  { label: '15s', seconds: 15 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '10m', seconds: 600 },
  { label: '30m', seconds: 1800 },
  { label: '1h', seconds: 3600 },
];

export interface MotionStyleSpec {
  id: MotionStyleId;
  label: string;
  shortLabel: string;
  description: string;
  scaleFrom: number;
  scaleTo: number;
  xFrom: number; // fraction of extra travel (-1..1)
  xTo: number;
  yFrom: number;
  yTo: number;
}

export const MOTION_STYLES: MotionStyleSpec[] = [
  {
    id: 'none',
    label: 'Static (None)',
    shortLabel: 'Static',
    description: 'No camera movement',
    scaleFrom: 1,
    scaleTo: 1,
    xFrom: 0,
    xTo: 0,
    yFrom: 0,
    yTo: 0,
  },
  {
    id: 'zoom-in',
    label: 'Slow Zoom In',
    shortLabel: 'Zoom In',
    description: 'Pushes smoothly toward center',
    scaleFrom: 1.0,
    scaleTo: 1.22,
    xFrom: 0,
    xTo: 0,
    yFrom: 0,
    yTo: 0,
  },
  {
    id: 'zoom-out',
    label: 'Slow Zoom Out',
    shortLabel: 'Zoom Out',
    description: 'Pulls back to reveal frame',
    scaleFrom: 1.22,
    scaleTo: 1.0,
    xFrom: 0,
    xTo: 0,
    yFrom: 0,
    yTo: 0,
  },
  {
    id: 'pan-left',
    label: 'Pan Left',
    shortLabel: 'Pan L',
    description: 'Smooth horizontal drift left',
    scaleFrom: 1.18,
    scaleTo: 1.18,
    xFrom: 0.75,
    xTo: -0.75,
    yFrom: 0,
    yTo: 0,
  },
  {
    id: 'pan-right',
    label: 'Pan Right',
    shortLabel: 'Pan R',
    description: 'Smooth horizontal drift right',
    scaleFrom: 1.18,
    scaleTo: 1.18,
    xFrom: -0.75,
    xTo: 0.75,
    yFrom: 0,
    yTo: 0,
  },
  {
    id: 'pan-up',
    label: 'Tilt Up',
    shortLabel: 'Tilt Up',
    description: 'Vertical sweep bottom to top',
    scaleFrom: 1.18,
    scaleTo: 1.18,
    xFrom: 0,
    xTo: 0,
    yFrom: 0.75,
    yTo: -0.75,
  },
  {
    id: 'pan-down',
    label: 'Tilt Down',
    shortLabel: 'Tilt Dn',
    description: 'Vertical sweep top to bottom',
    scaleFrom: 1.18,
    scaleTo: 1.18,
    xFrom: 0,
    xTo: 0,
    yFrom: -0.75,
    yTo: 0.75,
  },
  {
    id: 'zoom-in-left',
    label: 'Zoom In + Left',
    shortLabel: 'In + L',
    description: 'Diagonal push top-left',
    scaleFrom: 1.05,
    scaleTo: 1.24,
    xFrom: 0.4,
    xTo: -0.55,
    yFrom: 0.25,
    yTo: -0.25,
  },
  {
    id: 'zoom-in-right',
    label: 'Zoom In + Right',
    shortLabel: 'In + R',
    description: 'Diagonal push bottom-right',
    scaleFrom: 1.05,
    scaleTo: 1.24,
    xFrom: -0.45,
    xTo: 0.55,
    yFrom: -0.2,
    yTo: 0.28,
  },
  {
    id: 'zoom-out-up',
    label: 'Zoom Out + Up',
    shortLabel: 'Out + Up',
    description: 'Pull back lifting skyward',
    scaleFrom: 1.24,
    scaleTo: 1.04,
    xFrom: 0.15,
    xTo: -0.15,
    yFrom: 0.45,
    yTo: -0.4,
  },
  {
    id: 'zoom-out-down',
    label: 'Zoom Out + Down',
    shortLabel: 'Out + Dn',
    description: 'Pull back descending smoothly',
    scaleFrom: 1.24,
    scaleTo: 1.04,
    xFrom: -0.18,
    xTo: 0.18,
    yFrom: -0.42,
    yTo: 0.42,
  },
];

export const DYNAMIC_MOTION_IDS: MotionStyleId[] = MOTION_STYLES.filter(
  (m) => m.id !== 'none'
).map((m) => m.id);

export function getMotionSpec(id: MotionStyleId): MotionStyleSpec {
  return MOTION_STYLES.find((m) => m.id === id) || MOTION_STYLES[1];
}

export function pickRandomMotion(exclude?: MotionStyleId): MotionStyleId {
  const pool = exclude
    ? DYNAMIC_MOTION_IDS.filter((m) => m !== exclude)
    : DYNAMIC_MOTION_IDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Assigns randomly shuffled Pan & Zoom styles across image clips (never auto-applies to videos) */
export function randomizeClipsMotion(clips: MediaClip[]): MediaClip[] {
  let prev: MotionStyleId | undefined;
  let bag: MotionStyleId[] = [];
  return clips.map((clip) => {
    if (clip.kind === 'video') {
      return clip;
    }
    if (bag.length === 0) {
      bag = [...DYNAMIC_MOTION_IDS];
      // Fisher-Yates shuffle
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    let idx = bag.findIndex((m) => m !== prev);
    if (idx === -1) idx = 0;
    const chosen = bag.splice(idx, 1)[0];
    prev = chosen;
    return { ...clip, motion: chosen };
  });
}

/** Distributes exact target total duration across image clips while NEVER cutting video clip durations */
export function distributeDuration(
  clips: MediaClip[],
  targetSeconds: number,
  mode: DistributionMode
): MediaClip[] {
  if (clips.length === 0) return clips;
  const clampedTotal = Math.max(3, targetSeconds);

  // Separate video clips from photo clips so videos keep their real duration untouched
  const imageIndices: number[] = [];
  let videoTotal = 0;
  clips.forEach((clip, i) => {
    if (clip.kind === 'video') {
      videoTotal += Math.max(0.1, clip.duration);
    } else {
      imageIndices.push(i);
    }
  });

  // All clips are videos -> preserve their durations without stretching or cutting
  if (imageIndices.length === 0) return clips;

  const hasVideos = videoTotal > 0;
  const availableForImages = hasVideos
    ? Math.max(imageIndices.length * 1.5, clampedTotal - videoTotal)
    : clampedTotal;

  const count = imageIndices.length;
  const next = clips.map((c) => ({ ...c }));

  if (mode === 'equal') {
    const base = availableForImages / count;
    let allocated = 0;
    imageIndices.forEach((clipIdx, pos) => {
      if (pos === count - 1) {
        next[clipIdx].duration = Math.max(0.2, Number((availableForImages - allocated).toFixed(2)));
      } else {
        const d = Math.max(0.2, Number(base.toFixed(2)));
        allocated += d;
        next[clipIdx].duration = d;
      }
    });
    return next;
  }

  // Dynamic cinematic rhythm: alternating gentle weights normalized to exact available total
  const pattern = [1.18, 0.85, 1.05, 0.92, 1.25, 0.78];
  const weights = imageIndices.map((_, i) => pattern[i % pattern.length]);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  let allocated = 0;
  imageIndices.forEach((clipIdx, pos) => {
    if (pos === count - 1) {
      next[clipIdx].duration = Math.max(0.2, Number((availableForImages - allocated).toFixed(2)));
    } else {
      const d = Math.max(0.2, Number(((weights[pos] / weightSum) * availableForImages).toFixed(2)));
      allocated += d;
      next[clipIdx].duration = d;
    }
  });
  return next;
}

export const TRANSITION_OPTIONS: { id: TransitionType; label: string }[] = [
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'fade-black', label: 'Fade Black' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'zoom-in', label: 'Zoom Wipe' },
  { id: 'flash-white', label: 'Flash White' },
  { id: 'none', label: 'Cut (None)' },
];

export interface FilterPresetSpec {
  id: FilterPresetId;
  label: string;
  cssFilter: string;
  previewTint: string;
}

export const FILTER_PRESETS: FilterPresetSpec[] = [
  { id: 'original', label: 'Original', cssFilter: '', previewTint: 'transparent' },
  {
    id: 'cinema-warm',
    label: 'Cinema Warm',
    cssFilter: 'contrast(1.1) saturate(1.14) sepia(0.16) brightness(0.98)',
    previewTint: 'rgba(245, 158, 11, 0.16)',
  },
  {
    id: 'moody-teal',
    label: 'Moody Teal',
    cssFilter: 'contrast(1.16) saturate(0.86) hue-rotate(-10deg) brightness(0.95)',
    previewTint: 'rgba(14, 116, 144, 0.18)',
  },
  {
    id: 'noir-bw',
    label: 'Noir B&W',
    cssFilter: 'grayscale(1) contrast(1.26) brightness(0.98)',
    previewTint: 'rgba(24, 24, 27, 0.25)',
  },
  {
    id: 'golden-hour',
    label: 'Golden Hour',
    cssFilter: 'brightness(1.06) contrast(1.05) saturate(1.28) sepia(0.22)',
    previewTint: 'rgba(251, 191, 36, 0.2)',
  },
  {
    id: 'vintage-film',
    label: 'Vintage Film',
    cssFilter: 'contrast(0.96) saturate(0.82) sepia(0.3) brightness(1.02)',
    previewTint: 'rgba(180, 130, 80, 0.2)',
  },
  {
    id: 'crisp-vivid',
    label: 'Crisp Vivid',
    cssFilter: 'contrast(1.18) saturate(1.38) brightness(1.02)',
    previewTint: 'rgba(59, 130, 246, 0.08)',
  },
  {
    id: 'soft-matte',
    label: 'Soft Matte',
    cssFilter: 'contrast(0.88) brightness(1.08) saturate(0.9)',
    previewTint: 'rgba(255, 255, 255, 0.08)',
  },
];

export const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
  filter: 'original',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  blur: 0,
  vignette: 18,
};

export function buildCanvasFilterString(adj: ColorAdjustments): string {
  const preset = FILTER_PRESETS.find((f) => f.id === adj.filter);
  const parts: string[] = [];
  if (preset && preset.cssFilter) parts.push(preset.cssFilter);
  if (adj.brightness !== 0) parts.push(`brightness(${(1 + adj.brightness / 100).toFixed(2)})`);
  if (adj.contrast !== 0) parts.push(`contrast(${(1 + adj.contrast / 100).toFixed(2)})`);
  if (adj.saturation !== 0) parts.push(`saturate(${(1 + adj.saturation / 100).toFixed(2)})`);
  if (adj.warmth > 0) parts.push(`sepia(${(adj.warmth / 100 * 0.65).toFixed(2)})`);
  if (adj.warmth < 0) parts.push(`hue-rotate(${(adj.warmth * 0.35).toFixed(1)}deg)`);
  if (adj.blur > 0) parts.push(`blur(${adj.blur.toFixed(1)}px)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export const DEMO_PHOTOS = [
  {
    name: 'Alpine Sunrise',
    src: '/src/assets/images/slide_mountain_sunrise_1798518650515.jpg',
  },
  {
    name: 'Coastal Highway',
    src: '/src/assets/images/slide_coastal_highway_1798518650949.jpg',
  },
  {
    name: 'Rainy Alley Night',
    src: '/src/assets/images/slide_tokyo_rain_night_1798518651213.jpg',
  },
  {
    name: 'Golden Sand Dunes',
    src: '/src/assets/images/slide_desert_dunes_1798518651490.jpg',
  },
  {
    name: 'Morning Coffee',
    src: '/src/assets/images/slide_coffee_studio_1798518651714.jpg',
  },
  {
    name: 'Forest Waterfall',
    src: '/src/assets/images/slide_forest_waterfall_1798518651620.jpg',
  },
];

export function createDemoProject(customId = 'project-default', customName = 'Wanderlust Reel'): ProjectState {
  const initialClips: MediaClip[] = DEMO_PHOTOS.map((photo, idx) => ({
    id: `${customId}-demo-${idx + 1}`,
    name: photo.name,
    kind: 'image',
    src: photo.src,
    duration: 5,
    trimStart: 0,
    motion: DYNAMIC_MOTION_IDS[idx % DYNAMIC_MOTION_IDS.length],
    motionIntensity: 68,
    transitionOut: idx === DEMO_PHOTOS.length - 1 ? 'none' : 'crossfade',
    transitionDuration: 0.7,
    fitMode: 'cover',
    flipX: false,
    rotation: 0,
    playbackRate: 1,
    adjustments: { ...DEFAULT_ADJUSTMENTS, filter: idx === 2 ? 'cinema-warm' : 'original' },
  }));

  const randomized = randomizeClipsMotion(initialClips);
  const distributed = distributeDuration(randomized, 30, 'equal');

  return {
    id: customId,
    name: customName,
    aspectRatio: '9:16',
    clips: distributed,
    texts: [
      {
        id: `${customId}-title-intro`,
        text: 'CHASING GOLDEN HOURS',
        startTime: 0.4,
        endTime: 4.8,
        x: 50,
        y: 78,
        fontSize: 54,
        color: '#FFFFFF',
        bgColor: '#000000',
        bgOpacity: 0,
        fontWeight: 700,
        align: 'center',
        animation: 'slide-up',
        shadow: true,
      },
    ],
    audio: null,
    autoConfig: {
      targetDuration: 30,
      distribution: 'equal',
      autoRandomizeOnAdd: true,
      motionEasing: 'ease-in-out',
      defaultIntensity: 68,
    },
    bgColor: '#090A0D',
    updatedAt: Date.now(),
  };
}

export function createEmptyProject(id: string, name: string): ProjectState {
  return {
    id,
    name,
    aspectRatio: '9:16',
    clips: [],
    texts: [],
    audio: null,
    autoConfig: {
      targetDuration: 30,
      distribution: 'equal',
      autoRandomizeOnAdd: true,
      motionEasing: 'ease-in-out',
      defaultIntensity: 68,
    },
    bgColor: '#090A0D',
    updatedAt: Date.now(),
  };
}
