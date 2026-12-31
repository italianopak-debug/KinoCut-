import { buildCanvasFilterString, getMotionSpec } from './presets';
import {
  drawStickerOverlay,
  drawVideoEffectOverlay,
  getEffectCameraTransform,
} from './effectsStickers';
import {
  processSourceWithChromaKey,
  processVideoFrameWithAI,
} from './backgroundRemover';
import { getAllAudioClips } from './audioLayers';
import type {
  MediaClip,
  MotionEasing,
  PipOverlay,
  ProjectState,
  StickerOverlay,
  TextOverlay,
} from '../types/editor';

export interface LoadedMediaMap {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export interface LayerHitBox {
  type: 'clip' | 'text' | 'sticker' | 'pip';
  id: string;
  x: number; // fraction 0..1 of canvas width
  y: number; // fraction 0..1 of canvas height
  w: number; // fraction 0..1
  h: number; // fraction 0..1
}

export function getTimelineOffsets(
  clips: MediaClip[]
): { start: number; end: number; clip: MediaClip; index: number }[] {
  let cursor = 0;
  return clips.map((clip, index) => {
    const start = cursor;
    const dur = Math.max(0.1, clip.duration);
    cursor += dur;
    return { start, end: cursor, clip, index };
  });
}

export function getTotalDuration(clips: MediaClip[]): number {
  return clips.reduce((sum, c) => sum + Math.max(0.1, c.duration), 0);
}

/**
 * Returns the maximum playable duration (in seconds) for a video clip given its
 * sourceDuration, trimStart, and playbackRate. Returns null for photos or videos
 * whose sourceDuration is unknown.
 */
export function getMaxClipDuration(clip: MediaClip): number | null {
  if (clip.kind !== 'video') return null;
  if (!clip.sourceDuration || !Number.isFinite(clip.sourceDuration) || clip.sourceDuration <= 0) {
    return null;
  }
  const speed = Math.max(0.25, Math.min(4, clip.playbackRate || 1));
  const trimStart = Math.max(0, clip.trimStart || 0);
  const remaining = Math.max(0.4, clip.sourceDuration - trimStart);
  return Number((remaining / speed).toFixed(2));
}

function applyEasing(t: number, mode: MotionEasing): number {
  const x = Math.max(0, Math.min(1, t));
  switch (mode) {
    case 'linear':
      return x;
    case 'drift':
      return 0.5 - 0.5 * Math.cos(Math.PI * Math.pow(x, 0.92));
    case 'ease-in-out':
    default:
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }
}

function getSourceDimensions(el: HTMLImageElement | HTMLVideoElement): { sw: number; sh: number } {
  if (el instanceof HTMLImageElement) {
    return { sw: el.naturalWidth || 1, sh: el.naturalHeight || 1 };
  }
  return { sw: el.videoWidth || 1, sh: el.videoHeight || 1 };
}

function isMediaReady(el: HTMLImageElement | HTMLVideoElement | undefined): boolean {
  if (!el) return false;
  if (el instanceof HTMLImageElement) {
    return el.complete && el.naturalWidth > 0;
  }
  return el.readyState >= 2 && el.videoWidth > 0;
}

function drawSingleClip(
  ctx: CanvasRenderingContext2D,
  clip: MediaClip,
  media: LoadedMediaMap,
  progress: number,
  cw: number,
  ch: number,
  easing: MotionEasing,
  offsetX = 0,
  offsetY = 0,
  extraScale = 1,
  alpha = 1,
  videoFrameCache?: Map<string, HTMLCanvasElement>
): { x: number; y: number; w: number; h: number } | null {
  const el = clip.kind === 'video' ? media.videos.get(clip.id) : media.images.get(clip.id);
  const ready = isMediaReady(el);
  const cachedCanvas = clip.kind === 'video' ? videoFrameCache?.get(clip.id) : undefined;
  if (!ready && !cachedCanvas) return null;

  const rawSource: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement = ready ? el! : cachedCanvas!;
  const raw =
    rawSource instanceof HTMLCanvasElement
      ? { sw: rawSource.width || 1, sh: rawSource.height || 1 }
      : getSourceDimensions(rawSource);

  // Apply non-destructive crop rectangle on source media coordinates
  const crop = clip.crop;
  const cx = crop ? Math.max(0, Math.min(0.9, crop.x)) : 0;
  const cy = crop ? Math.max(0, Math.min(0.9, crop.y)) : 0;
  const cwf = crop ? Math.max(0.1, Math.min(1 - cx, crop.width)) : 1;
  const chf = crop ? Math.max(0.1, Math.min(1 - cy, crop.height)) : 1;

  const sx = cx * raw.sw;
  const sy = cy * raw.sh;
  const sw = cwf * raw.sw;
  const sh = chf * raw.sh;

  // Determine effective drawable source after Chroma Key or live AI video cutout
  let drawSource: CanvasImageSource = rawSource;
  let drawSx = sx;
  let drawSy = sy;
  let drawSw = sw;
  let drawSh = sh;
  const hasTransparency = Boolean(
    clip.chromaKey?.enabled || clip.aiBgRemove?.enabled
  );

  if (clip.chromaKey?.enabled && !(rawSource instanceof HTMLCanvasElement)) {
    const keyed = processSourceWithChromaKey(
      rawSource,
      sx,
      sy,
      sw,
      sh,
      clip.chromaKey,
      cw > 1200 ? 960 : 600
    );
    if (keyed) {
      drawSource = keyed;
      drawSx = 0;
      drawSy = 0;
      drawSw = keyed.width;
      drawSh = keyed.height;
    }
  } else if (clip.kind === 'video' && clip.aiBgRemove?.enabled && rawSource instanceof HTMLVideoElement) {
    const masked = processVideoFrameWithAI(clip.id, rawSource, clip.aiBgRemove, cw > 1200 ? 512 : 360);
    if (masked) {
      drawSource = masked;
      drawSx = Math.round(cx * masked.width);
      drawSy = Math.round(cy * masked.height);
      drawSw = Math.max(2, Math.round(cwf * masked.width));
      drawSh = Math.max(2, Math.round(chf * masked.height));
    }
  }

  const rotated90 = clip.rotation === 90 || clip.rotation === 270;
  const effW = rotated90 ? sh : sw;
  const effH = rotated90 ? sw : sh;

  const spec = getMotionSpec(clip.motion);
  const intensity = Math.max(0, Math.min(1, clip.motionIntensity / 100));
  const eased = applyEasing(progress, easing);

  const userScale = Math.max(0.2, Math.min(3, clip.scale ?? 1));
  const userOffsetX = ((clip.offsetX ?? 0) / 100) * cw;
  const userOffsetY = ((clip.offsetY ?? 0) / 100) * ch;

  const targetScaleFrom = 1 + (spec.scaleFrom - 1) * intensity;
  const targetScaleTo = 1 + (spec.scaleTo - 1) * intensity;
  const kbScale = (targetScaleFrom + (targetScaleTo - targetScaleFrom) * eased) * extraScale * userScale;

  const maxTravelScale = Math.max(1, targetScaleFrom, targetScaleTo);
  const panUnitX = (maxTravelScale - 1) * cw * 0.44;
  const panUnitY = (maxTravelScale - 1) * ch * 0.44;

  const kbX = (spec.xFrom + (spec.xTo - spec.xFrom) * eased) * panUnitX * Math.max(0.5, intensity);
  const kbY = (spec.yFrom + (spec.yTo - spec.yFrom) * eased) * panUnitY * Math.max(0.5, intensity);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(offsetX, offsetY);

  ctx.beginPath();
  ctx.rect(0, 0, cw, ch);
  ctx.clip();

  const filterStr = buildCanvasFilterString(clip.adjustments);

  if (clip.fitMode === 'contain-blur' && !hasTransparency) {
    ctx.save();
    const bgScale = Math.max(cw / effW, ch / effH) * 1.16;
    ctx.filter = `blur(${Math.max(16, Math.round(Math.min(cw, ch) * 0.032))}px) brightness(0.62) saturate(1.1)`;
    ctx.translate(cw / 2, ch / 2);
    if (clip.rotation) ctx.rotate((clip.rotation * Math.PI) / 180);
    if (clip.flipX) ctx.scale(-1, 1);
    ctx.drawImage(rawSource, sx, sy, sw, sh, (-sw * bgScale) / 2, (-sh * bgScale) / 2, sw * bgScale, sh * bgScale);
    ctx.restore();
  }

  ctx.save();
  ctx.filter = filterStr;
  const centerX = cw / 2 + kbX + userOffsetX;
  const centerY = ch / 2 + kbY + userOffsetY;
  ctx.translate(centerX, centerY);
  if (clip.rotation) ctx.rotate((clip.rotation * Math.PI) / 180);
  if (clip.flipX) ctx.scale(-1, 1);

  const fitRatio =
    clip.fitMode === 'cover'
      ? Math.max(cw / effW, ch / effH)
      : Math.min(cw / effW, ch / effH);

  const safetyZoom = clip.fitMode === 'cover' && clip.motion !== 'none' ? 1.03 : 1;
  const drawScale = fitRatio * kbScale * safetyZoom;
  const outW = sw * drawScale;
  const outH = sh * drawScale;

  try {
    ctx.drawImage(
      drawSource,
      drawSx,
      drawSy,
      drawSw,
      drawSh,
      -outW / 2,
      -outH / 2,
      outW,
      outH
    );
    // Keep a last-good-frame snapshot during export so any brief decoder stall never turns black
    if (
      videoFrameCache &&
      clip.kind === 'video' &&
      ready &&
      rawSource instanceof HTMLVideoElement &&
      !rawSource.seeking &&
      rawSource.videoWidth > 0 &&
      rawSource.videoHeight > 0
    ) {
      let cacheCanvas = videoFrameCache.get(clip.id);
      const maxEdge = cw > 1200 ? 1280 : 960;
      const scaleCache = Math.min(1, maxEdge / Math.max(rawSource.videoWidth, rawSource.videoHeight));
      const tw = Math.max(2, Math.round(rawSource.videoWidth * scaleCache));
      const th = Math.max(2, Math.round(rawSource.videoHeight * scaleCache));
      if (!cacheCanvas) {
        cacheCanvas = document.createElement('canvas');
        videoFrameCache.set(clip.id, cacheCanvas);
      }
      if (cacheCanvas.width !== tw || cacheCanvas.height !== th) {
        cacheCanvas.width = tw;
        cacheCanvas.height = th;
      }
      const cctx = cacheCanvas.getContext('2d');
      cctx?.drawImage(rawSource, 0, 0, tw, th);
    }
  } catch {
    if (cachedCanvas) {
      try {
        ctx.drawImage(
          cachedCanvas,
          cx * cachedCanvas.width,
          cy * cachedCanvas.height,
          cwf * cachedCanvas.width,
          chf * cachedCanvas.height,
          -outW / 2,
          -outH / 2,
          outW,
          outH
        );
      } catch {
        // ignore
      }
    }
  }
  ctx.restore();

  if (clip.adjustments.vignette > 0 && !hasTransparency) {
    const vStrength = (clip.adjustments.vignette / 100) * 0.72;
    const grad = ctx.createRadialGradient(
      cw / 2,
      ch / 2,
      Math.min(cw, ch) * 0.34,
      cw / 2,
      ch / 2,
      Math.hypot(cw, ch) * 0.56
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${vStrength.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
  }

  ctx.restore();

  const visW = Math.min(cw * 0.96, rotated90 ? outH : outW);
  const visH = Math.min(ch * 0.96, rotated90 ? outW : outH);
  return {
    x: centerX - visW / 2,
    y: centerY - visH / 2,
    w: visW,
    h: visH,
  };
}

function measureAndDrawTextOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: TextOverlay,
  time: number,
  cw: number,
  ch: number
): { x: number; y: number; w: number; h: number } | null {
  if (time < overlay.startTime || time > overlay.endTime) return null;
  const dur = Math.max(0.2, overlay.endTime - overlay.startTime);
  const localT = time - overlay.startTime;
  const fadeWindow = Math.min(0.45, dur * 0.25);

  let alpha = 1;
  let offsetY = 0;
  let scale = 1;

  if (overlay.animation === 'fade') {
    if (localT < fadeWindow) alpha = localT / fadeWindow;
    else if (dur - localT < fadeWindow) alpha = (dur - localT) / fadeWindow;
  } else if (overlay.animation === 'slide-up') {
    if (localT < fadeWindow) {
      const p = 1 - Math.pow(1 - localT / fadeWindow, 3);
      alpha = p;
      offsetY = (1 - p) * ch * 0.045;
    } else if (dur - localT < fadeWindow) {
      alpha = (dur - localT) / fadeWindow;
    }
  } else if (overlay.animation === 'zoom-pop') {
    if (localT < fadeWindow) {
      const p = 1 - Math.pow(1 - localT / fadeWindow, 3);
      alpha = p;
      scale = 0.72 + 0.28 * p;
    } else if (dur - localT < fadeWindow) {
      alpha = (dur - localT) / fadeWindow;
    }
  }

  const fontPx = Math.max(14, (overlay.fontSize / 1080) * Math.min(cw, ch) * 1.15);
  const x = (overlay.x / 100) * cw;
  const y = (overlay.y / 100) * ch + offsetY;
  const maxWidth = cw * 0.86;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.font = `${overlay.fontWeight} ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = overlay.align;
  ctx.textBaseline = 'middle';

  const rawLines = overlay.text.split('\n');
  const lines: string[] = [];
  for (const rawLine of rawLines) {
    const words = rawLine.split(' ');
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }

  const lineHeight = fontPx * 1.24;
  const totalHeight = Math.max(lineHeight, lines.length * lineHeight);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), fontPx * 1.5);
  const padX = fontPx * 0.45;
  const padY = fontPx * 0.26;
  const boxW = widest + padX * 2;
  const boxH = totalHeight + padY * 2;
  let bx = -boxW / 2;
  if (overlay.align === 'left') bx = -padX;
  if (overlay.align === 'right') bx = -boxW + padX;

  if (overlay.bgOpacity > 0) {
    ctx.save();
    ctx.globalAlpha *= overlay.bgOpacity;
    ctx.fillStyle = overlay.bgColor || '#000000';
    const r = Math.min(18, fontPx * 0.25);
    ctx.beginPath();
    ctx.roundRect(bx, -boxH / 2, boxW, boxH, r);
    ctx.fill();
    ctx.restore();
  }

  if (overlay.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = fontPx * 0.22;
    ctx.shadowOffsetY = Math.max(2, fontPx * 0.06);
  }

  ctx.fillStyle = overlay.color || '#FFFFFF';
  lines.forEach((line, idx) => {
    const ly = -totalHeight / 2 + lineHeight * (idx + 0.5);
    ctx.fillText(line, 0, ly);
  });

  ctx.restore();

  return {
    x: x + bx * scale,
    y: y - (boxH / 2) * scale,
    w: boxW * scale,
    h: boxH * scale,
  };
}

function drawPipOverlay(
  ctx: CanvasRenderingContext2D,
  pip: PipOverlay,
  media: LoadedMediaMap,
  time: number,
  cw: number,
  ch: number
): { x: number; y: number; w: number; h: number } | null {
  if (time < pip.startTime || time > pip.endTime) return null;
  const el = pip.kind === 'video' ? media.videos.get(pip.id) : media.images.get(pip.id);
  if (!isMediaReady(el)) return null;
  const rawSource = el!;
  const raw = getSourceDimensions(rawSource);
  const aspect = raw.sw / Math.max(1, raw.sh);

  let drawSource: CanvasImageSource = rawSource;
  const hasTransparency = Boolean(
    pip.chromaKey?.enabled || pip.aiBgRemove?.enabled
  );

  if (pip.chromaKey?.enabled) {
    const keyed = processSourceWithChromaKey(
      rawSource,
      0,
      0,
      raw.sw,
      raw.sh,
      pip.chromaKey,
      cw > 1200 ? 720 : 480
    );
    if (keyed) drawSource = keyed;
  } else if (pip.kind === 'video' && pip.aiBgRemove?.enabled && rawSource instanceof HTMLVideoElement) {
    const masked = processVideoFrameWithAI(pip.id, rawSource, pip.aiBgRemove, cw > 1200 ? 480 : 320);
    if (masked) drawSource = masked;
  }

  const baseW = Math.max(40, (pip.size / 100) * Math.min(cw, ch));
  const boxW = aspect >= 1 ? baseW : baseW * aspect;
  const boxH = aspect >= 1 ? baseW / aspect : baseW;

  const cx = (pip.x / 100) * cw;
  const cy = (pip.y / 100) * ch;
  const radius = (Math.max(0, Math.min(50, pip.borderRadius)) / 100) * Math.min(boxW, boxH);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, pip.opacity ?? 1));
  ctx.translate(cx, cy);
  if (pip.rotation) ctx.rotate((pip.rotation * Math.PI) / 180);
  if (pip.flipX) ctx.scale(-1, 1);

  if (!hasTransparency) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = Math.min(cw, ch) * 0.025;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, radius);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  if (!hasTransparency && radius > 0) {
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, radius);
    ctx.clip();
  }
  ctx.drawImage(drawSource, -boxW / 2, -boxH / 2, boxW, boxH);
  ctx.restore();

  if (pip.borderWidth > 0 && !hasTransparency) {
    ctx.strokeStyle = pip.borderColor || '#FFFFFF';
    ctx.lineWidth = (pip.borderWidth / 480) * Math.min(cw, ch) * 1.4;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, radius);
    ctx.stroke();
  }

  ctx.restore();

  return {
    x: cx - boxW / 2,
    y: cy - boxH / 2,
    w: boxW,
    h: boxH,
  };
}

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  project: ProjectState,
  media: LoadedMediaMap,
  time: number,
  cw: number,
  ch: number,
  outHitBoxes?: LayerHitBox[],
  videoFrameCache?: Map<string, HTMLCanvasElement>
) {
  ctx.save();
  ctx.fillStyle = project.bgColor || '#090A0D';
  ctx.fillRect(0, 0, cw, ch);

  const trackStates = project.trackStates || {
    videoMuted: false,
    videoHidden: false,
    audioMuted: false,
    textHidden: false,
    stickerHidden: false,
    pipHidden: false,
  };

  const t = Math.max(0, time);
  const slots = getTimelineOffsets(project.clips);
  const clipsEnd = slots.length > 0 ? slots[slots.length - 1].end : 0;
  const activeSlot =
    slots.length > 0 && t <= clipsEnd
      ? slots.find((s) => t >= s.start && t < s.end) || slots[slots.length - 1]
      : null;

  const hasAudio = getAllAudioClips(project).length > 0;
  const hasAnyVisualOverlay =
    Boolean(project.pips && project.pips.length > 0) ||
    Boolean(project.stickers && project.stickers.length > 0) ||
    project.texts.length > 0;

  if (!activeSlot && !hasAnyVisualOverlay) {
    ctx.fillStyle = hasAudio ? 'rgba(52,211,153,0.85)' : 'rgba(255,255,255,0.45)';
    ctx.font = `600 ${Math.round(Math.min(cw, ch) * 0.036)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (hasAudio) {
      const m = Math.floor(t / 60);
      const s = Math.floor(t % 60);
      const ts = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      ctx.fillText('Audio Track · ' + ts, cw / 2, ch / 2 - Math.round(Math.min(cw, ch) * 0.025));
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.font = `500 ${Math.round(Math.min(cw, ch) * 0.024)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText('Add photos or videos anytime', cw / 2, ch / 2 + Math.round(Math.min(cw, ch) * 0.03));
    } else {
      ctx.fillText('Add photos, videos, or audio to begin', cw / 2, ch / 2);
    }
    ctx.restore();
    return;
  }

  const clipHasOwnEffect = Boolean(activeSlot?.clip.effect && activeSlot.clip.effect !== 'none');
  const clipEffect = clipHasOwnEffect ? activeSlot!.clip.effect : project.globalEffect;
  const clipEffectIntensity = clipHasOwnEffect
    ? (activeSlot!.clip.effectIntensity ?? 75)
    : (project.globalEffectIntensity ?? 75);
  const clipEffectColor = clipHasOwnEffect
    ? (activeSlot!.clip.effectColor || project.globalEffectColor)
    : project.globalEffectColor;

  const fxTransform = getEffectCameraTransform(clipEffect, clipEffectIntensity, t);

  if (activeSlot && !trackStates.videoHidden) {
    const localTime = t - activeSlot.start;
    const clipDur = Math.max(0.1, activeSlot.clip.duration);
    const progress = Math.max(0, Math.min(1, localTime / clipDur));
    const easing = project.autoConfig.motionEasing;

    const nextSlot = activeSlot.index < slots.length - 1 ? slots[activeSlot.index + 1] : null;
    const transType = activeSlot.clip.transitionOut;
    const maxTrans = Math.min(
      activeSlot.clip.transitionDuration,
      clipDur * 0.48,
      nextSlot ? nextSlot.clip.duration * 0.48 : 0
    );

    const inTransition = Boolean(
      nextSlot && transType !== 'none' && maxTrans > 0.05 && localTime >= clipDur - maxTrans
    );

    const fxDX = fxTransform.dx * cw;
    const fxDY = fxTransform.dy * ch;
    const fxScale = fxTransform.scale;

    if (!inTransition || !nextSlot) {
      const box = drawSingleClip(
        ctx,
        activeSlot.clip,
        media,
        progress,
        cw,
        ch,
        easing,
        fxDX,
        fxDY,
        fxScale,
        1,
        videoFrameCache
      );
      if (box && outHitBoxes) {
        outHitBoxes.push({
          type: 'clip',
          id: activeSlot.clip.id,
          x: box.x / cw,
          y: box.y / ch,
          w: box.w / cw,
          h: box.h / ch,
        });
      }
    } else {
      const tp = Math.max(0, Math.min(1, (localTime - (clipDur - maxTrans)) / maxTrans));
      const smoothTp = 0.5 - 0.5 * Math.cos(Math.PI * tp);

      switch (transType) {
        case 'crossfade':
          drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, fxDX, fxDY, fxScale, 1, videoFrameCache);
          drawSingleClip(ctx, nextSlot.clip, media, 0, cw, ch, easing, fxDX, fxDY, fxScale, smoothTp, videoFrameCache);
          break;
        case 'fade-black':
          if (tp < 0.5) {
            drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, fxDX, fxDY, fxScale, 1 - tp * 2, videoFrameCache);
          } else {
            drawSingleClip(ctx, nextSlot.clip, media, 0, cw, ch, easing, fxDX, fxDY, fxScale, (tp - 0.5) * 2, videoFrameCache);
          }
          break;
        case 'flash-white':
          if (tp < 0.5) {
            drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, fxDX, fxDY, fxScale, 1, videoFrameCache);
            ctx.fillStyle = `rgba(255,255,255,${(tp * 2).toFixed(3)})`;
            ctx.fillRect(0, 0, cw, ch);
          } else {
            drawSingleClip(ctx, nextSlot.clip, media, 0, cw, ch, easing, fxDX, fxDY, fxScale, 1, videoFrameCache);
            ctx.fillStyle = `rgba(255,255,255,${((1 - tp) * 2).toFixed(3)})`;
            ctx.fillRect(0, 0, cw, ch);
          }
          break;
        case 'slide-left':
          drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, -smoothTp * cw + fxDX, fxDY, fxScale, 1, videoFrameCache);
          drawSingleClip(ctx, nextSlot.clip, media, 0, cw, ch, easing, (1 - smoothTp) * cw + fxDX, fxDY, fxScale, 1, videoFrameCache);
          break;
        case 'slide-right':
          drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, smoothTp * cw + fxDX, fxDY, fxScale, 1, videoFrameCache);
          drawSingleClip(ctx, nextSlot.clip, media, 0, cw, ch, easing, -(1 - smoothTp) * cw + fxDX, fxDY, fxScale, 1, videoFrameCache);
          break;
        case 'zoom-in':
          drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, fxDX, fxDY, (1 + smoothTp * 0.35) * fxScale, 1 - smoothTp, videoFrameCache);
          drawSingleClip(ctx, nextSlot.clip, media, 0, cw, ch, easing, fxDX, fxDY, (0.85 + smoothTp * 0.15) * fxScale, smoothTp, videoFrameCache);
          break;
        default:
          drawSingleClip(ctx, activeSlot.clip, media, progress, cw, ch, easing, fxDX, fxDY, fxScale, 1, videoFrameCache);
          break;
      }
    }

    // Apply video effect overlay on top of video layer (supports color + intensity!)
    drawVideoEffectOverlay(ctx, clipEffect, clipEffectIntensity, t, cw, ch, clipEffectColor);
  } else if (project.globalEffect && project.globalEffect !== 'none') {
    drawVideoEffectOverlay(ctx, clipEffect, clipEffectIntensity, t, cw, ch, clipEffectColor);
  }

  // Draw Picture-in-Picture (PiP) Layer
  if (!trackStates.pipHidden && project.pips && project.pips.length > 0) {
    for (const pip of project.pips) {
      const box = drawPipOverlay(ctx, pip, media, t, cw, ch);
      if (box && outHitBoxes) {
        outHitBoxes.push({
          type: 'pip',
          id: pip.id,
          x: box.x / cw,
          y: box.y / ch,
          w: box.w / cw,
          h: box.h / ch,
        });
      }
    }
  }

  // Draw Stickers Layer
  if (!trackStates.stickerHidden && project.stickers && project.stickers.length > 0) {
    for (const sticker of project.stickers as StickerOverlay[]) {
      const box = drawStickerOverlay(ctx, sticker, t, cw, ch);
      if (box && outHitBoxes) {
        outHitBoxes.push({
          type: 'sticker',
          id: sticker.id,
          x: box.x / cw,
          y: box.y / ch,
          w: box.w / cw,
          h: box.h / ch,
        });
      }
    }
  }

  // Draw Text Layer
  if (!trackStates.textHidden) {
    for (const overlay of project.texts) {
      const box = measureAndDrawTextOverlay(ctx, overlay, t, cw, ch);
      if (box && outHitBoxes) {
        outHitBoxes.push({
          type: 'text',
          id: overlay.id,
          x: box.x / cw,
          y: box.y / ch,
          w: box.w / cw,
          h: box.h / ch,
        });
      }
    }
  }

  ctx.restore();
}
