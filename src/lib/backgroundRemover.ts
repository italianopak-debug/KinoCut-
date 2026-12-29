import type { ImageSegmenter } from '@mediapipe/tasks-vision';
import type { AiBgSettings, ChromaKeySettings } from '../types/editor';

export const DEFAULT_CHROMA_KEY: ChromaKeySettings = {
  enabled: false,
  color: '#00FF00',
  similarity: 42,
  smoothness: 18,
  spillReduction: 38,
};

export const DEFAULT_AI_BG: AiBgSettings = {
  enabled: false,
  mode: 'person',
  threshold: 50,
  softness: 25,
  appliedToStill: false,
};

export const CHROMA_COLOR_PRESETS: { label: string; hex: string }[] = [
  { label: 'Green', hex: '#00FF00' },
  { label: 'Chroma G', hex: '#00B140' },
  { label: 'Blue', hex: '#0047AB' },
  { label: 'Cyan', hex: '#00D4FF' },
  { label: 'Black', hex: '#000000' },
  { label: 'White', hex: '#FFFFFF' },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#00FF00').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 255, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToYCbCr(r: number, g: number, b: number): [number, number, number] {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return [y, cb, cr];
}

// Reusable scratch canvas for fast real-time Chroma Key & live AI video matting
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function ensureScratchCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!scratchCtx) return null;
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  return { canvas: scratchCanvas, ctx: scratchCtx };
}

/**
 * Applies real-time YCbCr chroma key (green/blue/black/white/custom screen removal)
 * with smooth feather edges and color spill desaturation.
 */
export function processSourceWithChromaKey(
  source: HTMLImageElement | HTMLVideoElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  chroma: ChromaKeySettings,
  maxDim = 640
): HTMLCanvasElement | null {
  if (!chroma.enabled || sw <= 0 || sh <= 0) return null;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(2, Math.round(sw * scale));
  const dh = Math.max(2, Math.round(sh * scale));

  const scratch = ensureScratchCanvas(dw, dh);
  if (!scratch) return null;
  const { canvas, ctx } = scratch;

  ctx.clearRect(0, 0, dw, dh);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, dw, dh);

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, dw, dh);
  } catch {
    // Tainted cross-origin media fallback
    return null;
  }

  const data = imgData.data;
  const [kr, kg, kb] = hexToRgb(chroma.color);
  const [ky, kcb, kcr] = rgbToYCbCr(kr, kg, kb);

  // Determine whether keying a neutral color (black/white/gray) or chromatic color (green/blue)
  const keySaturation = Math.hypot(kcb - 128, kcr - 128);
  const isNeutralKey = keySaturation < 16;

  // Map 0..100 user sliders into calibrated YCbCr thresholds
  const sim = Math.max(0.02, (chroma.similarity / 100) * (isNeutralKey ? 1.0 : 0.72));
  const tol = sim * (isNeutralKey ? 220 : 140);
  const smooth = Math.max(1, (chroma.smoothness / 100) * (isNeutralKey ? 90 : 75));
  const spill = Math.max(0, Math.min(1, (chroma.spillReduction ?? 38) / 100));

  const isGreenKey = !isNeutralKey && kg > kr * 1.15 && kg > kb * 1.15;
  const isBlueKey = !isNeutralKey && kb > kr * 1.15 && kb > kg * 1.1;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;

    const [py, pcb, pcr] = rgbToYCbCr(r, g, b);
    let dist: number;
    if (isNeutralKey) {
      const lumaDiff = Math.abs(py - ky);
      const chromDiff = Math.hypot(pcb - kcb, pcr - kcr) * 0.55;
      dist = lumaDiff + chromDiff;
    } else {
      // Weight chrominance heavily so shadows & highlights on the green screen still key out!
      const chromDiff = Math.hypot(pcb - kcb, pcr - kcr);
      const lumaDiff = Math.abs(py - ky) * 0.14;
      dist = chromDiff + lumaDiff;
    }

    if (dist < tol) {
      data[i + 3] = 0;
    } else if (dist < tol + smooth) {
      const factor = (dist - tol) / smooth;
      data[i + 3] = Math.round(a * factor * factor);
    }

    // Spill reduction: pull excess green/blue reflection off foreground edges
    if (spill > 0 && data[i + 3] > 0) {
      const edgeBoost = dist < tol + smooth * 2.5 ? 1 : 0.45;
      const strength = spill * edgeBoost;
      if (isGreenKey && g > Math.max(r, b)) {
        const avg = (r + b) * 0.5;
        data[i + 1] = Math.round(g - (g - avg) * strength);
      } else if (isBlueKey && b > Math.max(r, g)) {
        const avg = (r + g) * 0.5;
        data[i + 2] = Math.round(b - (b - avg) * strength);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

// ---------- MediaPipe AI Background Segmenter ----------
const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
const PERSON_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const SUBJECT_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/latest/deeplab_v3.tflite';

let cachedImageSegmenters: Partial<Record<'person' | 'subject', ImageSegmenter>> = {};
let loadingSegmenters: Partial<Record<'person' | 'subject', Promise<ImageSegmenter>>> = {};

async function getImageSegmenter(mode: 'person' | 'subject'): Promise<ImageSegmenter> {
  if (cachedImageSegmenters[mode]) return cachedImageSegmenters[mode]!;
  if (loadingSegmenters[mode]) return loadingSegmenters[mode]!;

  const promise = (async () => {
    const { FilesetResolver, ImageSegmenter: ImageSegmenterCtor } = await import(
      '@mediapipe/tasks-vision'
    );
    const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
    const modelAssetPath = mode === 'person' ? PERSON_MODEL_URL : SUBJECT_MODEL_URL;
    const segmenter = await ImageSegmenterCtor.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate: 'GPU',
      },
      runningMode: 'IMAGE',
      outputCategoryMask: mode === 'subject',
      outputConfidenceMasks: mode === 'person',
    }).catch(async () => {
      // Fallback cleanly to CPU delegate if WebGL/GPU delegate is unavailable on device
      return ImageSegmenterCtor.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate: 'CPU' },
        runningMode: 'IMAGE',
        outputCategoryMask: mode === 'subject',
        outputConfidenceMasks: mode === 'person',
      });
    });
    cachedImageSegmenters[mode] = segmenter;
    return segmenter;
  })();

  loadingSegmenters[mode] = promise;
  try {
    return await promise;
  } finally {
    delete loadingSegmenters[mode];
  }
}

/**
 * Fallback edge-connected background remover (used only if AI model cannot be downloaded offline).
 * Samples the 4 image border corners and removes similar contiguous background regions.
 */
function applyBorderFallbackMask(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  threshold: number,
  softness: number
) {
  const samplePoints = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w / 2), 2],
    [Math.floor(w / 2), h - 3],
  ];
  const samples: [number, number, number][] = [];
  for (const [x, y] of samplePoints) {
    const idx = (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
    samples.push([data[idx], data[idx + 1], data[idx + 2]]);
  }

  const maxDist = 26 + (threshold / 100) * 95;
  const feather = 10 + (softness / 100) * 45;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgColor = (idx4: number): number => {
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    let best = 999;
    for (const [sr, sg, sb] of samples) {
      const d = Math.hypot(r - sr, g - sg, b - sb);
      if (d < best) best = d;
    }
    return best;
  };

  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const d = isBgColor(p * 4);
    if (d <= maxDist + feather) {
      visited[p] = 1;
      queue[tail++] = p;
      if (d <= maxDist) {
        data[p * 4 + 3] = 0;
      } else {
        const ratio = (d - maxDist) / feather;
        data[p * 4 + 3] = Math.round(data[p * 4 + 3] * ratio);
      }
    }
  };

  for (let x = 0; x < w; x += 2) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y += 2) {
    push(0, y);
    push(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
}

/**
 * Removes background from any photo/image URL and returns a crisp transparent PNG Blob.
 * Uses MediaPipe AI Image Segmenter (Person or General Subject), with an offline border fallback.
 */
export async function removePhotoBackgroundAI(
  imageSrc: string,
  settings: AiBgSettings,
  onStatus?: (msg: string) => void
): Promise<{ blob: Blob; usedFallback: boolean }> {
  onStatus?.('Loading image...');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load image for AI background removal.'));
    img.src = imageSrc;
  });

  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(2, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(2, Math.round((img.naturalHeight || 1) * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas not available.');

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  let usedFallback = false;

  try {
    onStatus?.(settings.mode === 'person' ? 'Loading AI Person model...' : 'Loading AI Subject model...');
    const segmenter = await getImageSegmenter(settings.mode);
    onStatus?.('Removing background...');

    const result = segmenter.segment(outCanvas);
    const thresh = Math.max(0.1, Math.min(0.9, settings.threshold / 100));
    const soft = Math.max(0.02, (settings.softness / 100) * 0.42);

    if (settings.mode === 'person' && result.confidenceMasks && result.confidenceMasks.length > 0) {
      // selfie_segmenter confidence mask: 0 = background, 1 = foreground person (or inverse depending on model output length)
      const maskIdx = result.confidenceMasks.length > 1 ? 1 : 0;
      const mask = result.confidenceMasks[maskIdx].getAsFloat32Array();
      const mw = result.confidenceMasks[maskIdx].width;
      const mh = result.confidenceMasks[maskIdx].height;

      for (let y = 0; y < h; y++) {
        const my = Math.min(mh - 1, Math.floor((y / h) * mh));
        for (let x = 0; x < w; x++) {
          const mx = Math.min(mw - 1, Math.floor((x / w) * mw));
          const conf = mask[my * mw + mx];
          let alpha = 0;
          if (conf >= thresh + soft) alpha = 1;
          else if (conf > thresh - soft) alpha = (conf - (thresh - soft)) / (soft * 2);
          data[(y * w + x) * 4 + 3] = Math.round(data[(y * w + x) * 4 + 3] * alpha);
        }
      }
      result.close();
    } else if (result.categoryMask) {
      // deeplab_v3 category mask: category 0 = background, >0 = foreground objects/people
      const cat = result.categoryMask.getAsUint8Array();
      const mw = result.categoryMask.width;
      const mh = result.categoryMask.height;

      // Soften category mask edge by averaging a 3x3 neighborhood
      for (let y = 0; y < h; y++) {
        const my = Math.min(mh - 1, Math.floor((y / h) * mh));
        for (let x = 0; x < w; x++) {
          const mx = Math.min(mw - 1, Math.floor((x / w) * mw));
          let fg = 0;
          let count = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = my + dy;
            if (ny < 0 || ny >= mh) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = mx + dx;
              if (nx < 0 || nx >= mw) continue;
              if (cat[ny * mw + nx] > 0) fg++;
              count++;
            }
          }
          const ratio = fg / Math.max(1, count);
          const alpha = ratio >= 0.7 ? 1 : ratio <= 0.15 ? 0 : (ratio - 0.15) / 0.55;
          data[(y * w + x) * 4 + 3] = Math.round(data[(y * w + x) * 4 + 3] * alpha);
        }
      }
      result.close();
    } else {
      usedFallback = true;
      applyBorderFallbackMask(data, w, h, settings.threshold, settings.softness);
    }
  } catch {
    usedFallback = true;
    onStatus?.('Offline fallback: removing edge background...');
    applyBorderFallbackMask(data, w, h, settings.threshold, settings.softness);
  }

  ctx.putImageData(imageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode transparent PNG.'))),
      'image/png'
    );
  });

  return { blob, usedFallback };
}

// ---------- Live AI Background Mask Cache for Video Clips / Video PiPs ----------
interface VideoMaskState {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  lastKey: string;
  busy: boolean;
}

const videoMaskCache = new Map<string, VideoMaskState>();

/**
 * Applies live AI background segmentation onto a video frame with smooth frame caching.
 * Returns a transparent cutout canvas if ready, or triggers an async mask update.
 */
export function processVideoFrameWithAI(
  layerId: string,
  video: HTMLVideoElement,
  settings: AiBgSettings,
  maxDim = 384
): HTMLCanvasElement | null {
  if (!settings.enabled || video.readyState < 2 || !video.videoWidth) return null;

  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const dw = Math.max(2, Math.round(video.videoWidth * scale));
  const dh = Math.max(2, Math.round(video.videoHeight * scale));

  let state = videoMaskCache.get(layerId);
  if (!state) {
    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    state = { canvas, ctx, lastKey: '', busy: false };
    videoMaskCache.set(layerId, state);
  } else if (state.canvas.width !== dw || state.canvas.height !== dh) {
    state.canvas.width = dw;
    state.canvas.height = dh;
    state.lastKey = '';
  }

  // Re-segment at ~12fps buckets so mobile preview stays silky smooth
  const frameKey = `${settings.mode}_${settings.threshold}_${settings.softness}_${Math.floor(video.currentTime * 12)}`;
  if (!state.busy && state.lastKey !== frameKey) {
    state.busy = true;
    state.lastKey = frameKey;

    const currentState = state;
    getImageSegmenter(settings.mode)
      .then((segmenter) => {
        if (video.readyState < 2) return;
        const { canvas, ctx } = currentState;
        ctx.drawImage(video, 0, 0, dw, dh);
        const imgData = ctx.getImageData(0, 0, dw, dh);
        const data = imgData.data;

        const result = segmenter.segment(canvas);
        const thresh = Math.max(0.1, Math.min(0.9, settings.threshold / 100));
        const soft = Math.max(0.02, (settings.softness / 100) * 0.4);

        if (settings.mode === 'person' && result.confidenceMasks && result.confidenceMasks.length > 0) {
          const idx = result.confidenceMasks.length > 1 ? 1 : 0;
          const mask = result.confidenceMasks[idx].getAsFloat32Array();
          const mw = result.confidenceMasks[idx].width;
          const mh = result.confidenceMasks[idx].height;
          for (let y = 0; y < dh; y++) {
            const my = Math.min(mh - 1, Math.floor((y / dh) * mh));
            for (let x = 0; x < dw; x++) {
              const mx = Math.min(mw - 1, Math.floor((x / dw) * mw));
              const conf = mask[my * mw + mx];
              let a = 0;
              if (conf >= thresh + soft) a = 1;
              else if (conf > thresh - soft) a = (conf - (thresh - soft)) / (soft * 2);
              data[(y * dw + x) * 4 + 3] = Math.round(data[(y * dw + x) * 4 + 3] * a);
            }
          }
          result.close();
        } else if (result.categoryMask) {
          const cat = result.categoryMask.getAsUint8Array();
          const mw = result.categoryMask.width;
          const mh = result.categoryMask.height;
          for (let y = 0; y < dh; y++) {
            const my = Math.min(mh - 1, Math.floor((y / dh) * mh));
            for (let x = 0; x < dw; x++) {
              const mx = Math.min(mw - 1, Math.floor((x / dw) * mw));
              data[(y * dw + x) * 4 + 3] = cat[my * mw + mx] > 0 ? 255 : 0;
            }
          }
          result.close();
        }

        ctx.putImageData(imgData, 0, 0);
      })
      .catch(() => {
        // Silently keep raw video frame if offline/unavailable
      })
      .finally(() => {
        currentState.busy = false;
      });
  }

  return state.canvas;
}

export function clearVideoMaskCache(layerId?: string) {
  if (layerId) videoMaskCache.delete(layerId);
  else videoMaskCache.clear();
}
