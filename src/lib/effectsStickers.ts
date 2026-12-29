import type { StickerCategory, StickerOverlay, VideoEffectId } from '../types/editor';

export interface VideoEffectPreset {
  id: VideoEffectId;
  label: string;
  description: string;
  accent: string;
}

export const VIDEO_EFFECTS: VideoEffectPreset[] = [
  { id: 'none', label: 'None', description: 'Clean original frame', accent: '#64748B' },
  { id: 'vhs-retro', label: 'VHS Retro', description: 'Scanlines, tint & tape drift', accent: '#F43F5E' },
  { id: 'glitch-rgb', label: 'Glitch RGB', description: 'Digital slice & channel shift', accent: '#06B6D4' },
  { id: 'film-grain', label: 'Film Grain', description: 'Classic 35mm cinema noise', accent: '#D97706' },
  { id: 'dream-glow', label: 'Dream Glow', description: 'Soft warm bloom halo', accent: '#FBBF24' },
  { id: 'sun-leak', label: 'Sun Leak', description: 'Moving golden light leak', accent: '#FB923C' },
  { id: 'snow-bokeh', label: 'Snow & Bokeh', description: 'Floating glowing particles', accent: '#93C5FD' },
  { id: 'camera-shake', label: 'Action Shake', description: 'Handheld kinetic energy', accent: '#EF4444' },
  { id: 'heartbeat-zoom', label: 'Beat Pulse', description: 'Rhythmic zoom pulse', accent: '#EC4899' },
  { id: 'flash-strobe', label: 'Flash Beat', description: 'Subtle rhythmic flash pops', accent: '#F8FAFC' },
  { id: 'chromatic-split', label: 'Chromatic', description: 'Prism color edge shift', accent: '#A855F7' },
  { id: 'cinema-bars', label: 'Cinema Bars', description: '2.39:1 widescreen matte', accent: '#94A3B8' },
  { id: 'neon-frame', label: 'Neon Border', description: 'Glowing animated reel frame', accent: '#22D3EE' },
  { id: 'vignette-pulse', label: 'Dark Pulse', description: 'Breathing moody vignette', accent: '#6366F1' },
  { id: 'sepia-flicker', label: 'Old Movie', description: 'Warm flicker & projector dust', accent: '#CA8A04' },
];

export interface StickerPreset {
  id: string;
  label: string;
  category: StickerCategory;
  kind: 'emoji' | 'badge' | 'symbol';
  content: string;
  bgColor?: string;
  textColor?: string;
}

export const STICKER_CATEGORIES: { id: StickerCategory; label: string }[] = [
  { id: 'badges', label: 'Badges' },
  { id: 'emojis', label: 'Emojis' },
  { id: 'hearts', label: 'Vibe' },
  { id: 'arrows', label: 'Arrows' },
  { id: 'frames', label: 'Tags' },
];

export const STICKER_PRESETS: StickerPreset[] = [
  // Badges (Reels / Promo / Social)
  { id: 'b-new', label: 'NEW', category: 'badges', kind: 'badge', content: 'NEW', bgColor: '#EF4444', textColor: '#FFFFFF' },
  { id: 'b-hot', label: 'HOT', category: 'badges', kind: 'badge', content: 'HOT', bgColor: '#F97316', textColor: '#FFFFFF' },
  { id: 'b-sale', label: 'SALE', category: 'badges', kind: 'badge', content: 'SALE', bgColor: '#EAB308', textColor: '#090A0D' },
  { id: 'b-live', label: 'LIVE', category: 'badges', kind: 'badge', content: '● LIVE', bgColor: '#DC2626', textColor: '#FFFFFF' },
  { id: 'b-follow', label: 'FOLLOW', category: 'badges', kind: 'badge', content: '+ FOLLOW', bgColor: '#2563EB', textColor: '#FFFFFF' },
  { id: 'b-sub', label: 'SUBSCRIBE', category: 'badges', kind: 'badge', content: 'SUBSCRIBE', bgColor: '#EF4444', textColor: '#FFFFFF' },
  { id: 'b-like', label: 'LIKE', category: 'badges', kind: 'badge', content: 'LIKE ♥', bgColor: '#EC4899', textColor: '#FFFFFF' },
  { id: 'b-4k', label: '4K HD', category: 'badges', kind: 'badge', content: '4K UHD', bgColor: '#111827', textColor: '#FBBF24' },
  { id: 'b-top', label: 'TOP 1', category: 'badges', kind: 'badge', content: '★ TOP', bgColor: '#7C3AED', textColor: '#FFFFFF' },
  { id: 'b-watch', label: 'WATCH', category: 'badges', kind: 'badge', content: 'WATCH NOW', bgColor: '#10B981', textColor: '#052E16' },

  // Emojis
  { id: 'e-fire', label: 'Fire', category: 'emojis', kind: 'emoji', content: '🔥' },
  { id: 'e-laugh', label: 'Laugh', category: 'emojis', kind: 'emoji', content: '😂' },
  { id: 'e-love', label: 'Love Eyes', category: 'emojis', kind: 'emoji', content: '😍' },
  { id: 'e-cool', label: 'Cool', category: 'emojis', kind: 'emoji', content: '😎' },
  { id: 'e-wow', label: 'Wow', category: 'emojis', kind: 'emoji', content: '🤩' },
  { id: 'e-clap', label: 'Clap', category: 'emojis', kind: 'emoji', content: '👏' },
  { id: 'e-100', label: '100', category: 'emojis', kind: 'emoji', content: '💯' },
  { id: 'e-party', label: 'Party', category: 'emojis', kind: 'emoji', content: '🎉' },
  { id: 'e-crown', label: 'Crown', category: 'emojis', kind: 'emoji', content: '👑' },
  { id: 'e-music', label: 'Music', category: 'emojis', kind: 'emoji', content: '🎵' },
  { id: 'e-rocket', label: 'Rocket', category: 'emojis', kind: 'emoji', content: '🚀' },
  { id: 'e-camera', label: 'Camera', category: 'emojis', kind: 'emoji', content: '🎬' },

  // Vibe / Hearts / Sparkles
  { id: 'h-red', label: 'Heart', category: 'hearts', kind: 'emoji', content: '❤️' },
  { id: 'h-sparkle-heart', label: 'Sparkle Heart', category: 'hearts', kind: 'emoji', content: '💖' },
  { id: 'h-sparkles', label: 'Sparkles', category: 'hearts', kind: 'emoji', content: '✨' },
  { id: 'h-star', label: 'Star', category: 'hearts', kind: 'emoji', content: '⭐' },
  { id: 'h-bolt', label: 'Bolt', category: 'hearts', kind: 'emoji', content: '⚡' },
  { id: 'h-butter', label: 'Butterfly', category: 'hearts', kind: 'emoji', content: '🦋' },
  { id: 'h-rose', label: 'Rose', category: 'hearts', kind: 'emoji', content: '🌹' },
  { id: 'h-diamond', label: 'Diamond', category: 'hearts', kind: 'emoji', content: '💎' },

  // Arrows & Callouts
  { id: 'a-right', label: 'Right', category: 'arrows', kind: 'emoji', content: '➡️' },
  { id: 'a-left', label: 'Left', category: 'arrows', kind: 'emoji', content: '⬅️' },
  { id: 'a-up', label: 'Up', category: 'arrows', kind: 'emoji', content: '⬆️' },
  { id: 'a-down', label: 'Down', category: 'arrows', kind: 'emoji', content: '⬇️' },
  { id: 'a-point', label: 'Point Right', category: 'arrows', kind: 'emoji', content: '👉' },
  { id: 'a-point-down', label: 'Point Down', category: 'arrows', kind: 'emoji', content: '👇' },
  { id: 'a-check', label: 'Verified', category: 'arrows', kind: 'emoji', content: '✅' },
  { id: 'a-bell', label: 'Bell', category: 'arrows', kind: 'emoji', content: '🔔' },

  // Tags / Captions
  { id: 't-reels', label: 'REELS', category: 'frames', kind: 'badge', content: 'REELS PRO', bgColor: '#F59E0B', textColor: '#090A0D' },
  { id: 't-vlog', label: 'VLOG', category: 'frames', kind: 'badge', content: 'VLOG', bgColor: '#FFFFFF', textColor: '#090A0D' },
  { id: 't-viral', label: 'VIRAL', category: 'frames', kind: 'badge', content: '⚡ VIRAL', bgColor: '#8B5CF6', textColor: '#FFFFFF' },
  { id: 't-link', label: 'LINK BIO', category: 'frames', kind: 'badge', content: 'LINK IN BIO', bgColor: '#0EA5E9', textColor: '#FFFFFF' },
  { id: 't-rec', label: 'REC', category: 'frames', kind: 'badge', content: '● REC', bgColor: '#000000', textColor: '#EF4444' },
  { id: 't-boom', label: 'BOOM', category: 'frames', kind: 'badge', content: 'BOOM!', bgColor: '#FACC15', textColor: '#991B1B' },
];

// Deterministic pseudo-random helper so previews & exports stay smooth and flicker naturally
function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Returns optional canvas shake/zoom transform caused by active video effect */
export function getEffectCameraTransform(
  effect: VideoEffectId | undefined,
  intensityPct: number,
  time: number
): { dx: number; dy: number; scale: number } {
  if (!effect || effect === 'none' || intensityPct <= 0) {
    return { dx: 0, dy: 0, scale: 1 };
  }
  const k = Math.max(0, Math.min(1, intensityPct / 100));
  switch (effect) {
    case 'camera-shake': {
      const f = time * 14;
      return {
        dx: (Math.sin(f) * 0.7 + Math.sin(f * 2.3) * 0.3) * 0.018 * k,
        dy: (Math.cos(f * 1.4) * 0.65 + Math.cos(f * 2.7) * 0.35) * 0.016 * k,
        scale: 1 + 0.045 * k,
      };
    }
    case 'heartbeat-zoom': {
      const beat = (time * 1.35) % 1;
      const bump = Math.exp(-Math.pow((beat - 0.14) / 0.09, 2)) + 0.55 * Math.exp(-Math.pow((beat - 0.34) / 0.08, 2));
      return { dx: 0, dy: 0, scale: 1 + bump * 0.09 * k };
    }
    case 'vhs-retro': {
      const frame = Math.floor(time * 12);
      const jitter = hash01(frame) > 0.88 ? (hash01(frame + 3) - 0.5) * 0.016 * k : 0;
      return { dx: jitter, dy: 0, scale: 1 + 0.015 * k };
    }
    default:
      return { dx: 0, dy: 0, scale: 1 };
  }
}

/** Draws video overlay effects directly on the compositor canvas */
export function drawVideoEffectOverlay(
  ctx: CanvasRenderingContext2D,
  effect: VideoEffectId | undefined,
  intensityPct: number,
  time: number,
  cw: number,
  ch: number
) {
  if (!effect || effect === 'none' || intensityPct <= 0) return;
  const k = Math.max(0, Math.min(1, intensityPct / 100));

  ctx.save();
  switch (effect) {
    case 'vhs-retro': {
      // Subtle warm/magenta tint
      ctx.fillStyle = `rgba(255, 60, 120, ${(0.07 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, cw, ch);

      // Horizontal scanlines
      const step = Math.max(3, Math.round(ch / 180));
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.18 * k).toFixed(3)})`;
      for (let y = 0; y < ch; y += step * 2) {
        ctx.fillRect(0, y, cw, step);
      }

      // Rolling VHS tracking bar
      const barY = ((time * 0.22) % 1.2 - 0.1) * ch;
      const barGrad = ctx.createLinearGradient(0, barY - 18, 0, barY + 18);
      barGrad.addColorStop(0, 'rgba(255,255,255,0)');
      barGrad.addColorStop(0.5, `rgba(255,255,255,${(0.24 * k).toFixed(3)})`);
      barGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = barGrad;
      ctx.fillRect(0, barY - 18, cw, 36);

      // Subtle REC / vintage timestamp glow in corner
      const fontSize = Math.max(10, Math.round(Math.min(cw, ch) * 0.03));
      ctx.font = `600 ${fontSize}px monospace`;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.65 * k).toFixed(3)})`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('PLAY ▶', cw * 0.045, ch * 0.04);
      break;
    }

    case 'glitch-rgb': {
      const f = Math.floor(time * 16);
      const active = hash01(f) > 0.45;
      // Chromatic side flashes
      ctx.globalCompositeOperation = 'screen';
      const shift = (active ? 0.018 : 0.005) * cw * k;
      ctx.fillStyle = `rgba(0, 255, 255, ${(0.14 * k).toFixed(3)})`;
      ctx.fillRect(-shift, 0, cw * 0.35, ch);
      ctx.fillStyle = `rgba(255, 0, 80, ${(0.14 * k).toFixed(3)})`;
      ctx.fillRect(cw * 0.65 + shift, 0, cw * 0.35, ch);

      if (active) {
        const slices = 3 + Math.floor(hash01(f + 7) * 4);
        for (let i = 0; i < slices; i++) {
          const sy = hash01(f * 3 + i) * ch;
          const sh = Math.max(4, (0.01 + hash01(f + i * 5) * 0.04) * ch);
          const ox = (hash01(f * 7 + i) - 0.5) * cw * 0.14 * k;
          ctx.fillStyle =
            i % 2 === 0
              ? `rgba(34, 211, 238, ${(0.28 * k).toFixed(3)})`
              : `rgba(244, 63, 94, ${(0.26 * k).toFixed(3)})`;
          ctx.fillRect(ox, sy, cw, sh);
        }
      }
      break;
    }

    case 'film-grain': {
      const f = Math.floor(time * 18);
      const dots = Math.min(260, Math.round(90 + 170 * k));
      for (let i = 0; i < dots; i++) {
        const x = hash01(f * 13 + i * 1.3) * cw;
        const y = hash01(f * 17 + i * 2.1) * ch;
        const bright = hash01(f + i * 3.7) > 0.5;
        const sz = Math.max(1, (1 + hash01(i) * 1.8) * (cw / 480));
        ctx.fillStyle = bright
          ? `rgba(255,255,255,${(0.18 * k).toFixed(3)})`
          : `rgba(0,0,0,${(0.22 * k).toFixed(3)})`;
        ctx.fillRect(x, y, sz, sz);
      }
      break;
    }

    case 'dream-glow': {
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(cw / 2, ch * 0.42, 0, cw / 2, ch / 2, Math.max(cw, ch) * 0.65);
      g.addColorStop(0, `rgba(255, 240, 200, ${(0.34 * k).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(255, 200, 140, ${(0.12 * k).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 180, 120, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'sun-leak': {
      ctx.globalCompositeOperation = 'screen';
      const lx = cw * (0.18 + 0.64 * (0.5 + 0.5 * Math.sin(time * 0.65)));
      const ly = ch * (0.2 + 0.25 * Math.cos(time * 0.45));
      const r = Math.max(cw, ch) * 0.72;
      const leak = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      leak.addColorStop(0, `rgba(255, 150, 40, ${(0.52 * k).toFixed(3)})`);
      leak.addColorStop(0.42, `rgba(255, 80, 40, ${(0.22 * k).toFixed(3)})`);
      leak.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = leak;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'snow-bokeh': {
      const count = 26;
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 11.7);
        const speed = 0.08 + hash01(i * 3.1) * 0.14;
        const px = ((seedX + Math.sin(time * 0.8 + i) * 0.04) % 1) * cw;
        const py = ((hash01(i * 5.9) + time * speed) % 1.08 - 0.04) * ch;
        const radius = (0.008 + hash01(i * 7.3) * 0.022) * Math.min(cw, ch) * (0.6 + 0.5 * k);
        const alpha = (0.25 + 0.5 * hash01(i * 2.3)) * k;

        const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
        g.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(220, 240, 255, ${(alpha * 0.45).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'flash-strobe': {
      const beat = (time * 2) % 1;
      const flash = Math.max(0, 1 - beat * 6) * 0.55 * k;
      if (flash > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flash.toFixed(3)})`;
        ctx.fillRect(0, 0, cw, ch);
      }
      break;
    }

    case 'chromatic-split': {
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createLinearGradient(0, 0, cw, ch);
      grad.addColorStop(0, `rgba(236, 72, 153, ${(0.24 * k).toFixed(3)})`);
      grad.addColorStop(0.5, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(34, 211, 238, ${(0.26 * k).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'cinema-bars': {
      const barH = ch * 0.11 * k;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, cw, barH);
      ctx.fillRect(0, ch - barH, cw, barH);
      break;
    }

    case 'neon-frame': {
      const pad = Math.min(cw, ch) * 0.032;
      const lw = Math.max(2, Math.min(cw, ch) * 0.009 * (0.6 + 0.5 * k));
      const hue = (time * 55) % 360;
      ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 95%, 65%, ${(0.88 * k).toFixed(3)})`;
      ctx.shadowColor = `hsla(${hue.toFixed(0)}, 95%, 60%, 0.9)`;
      ctx.shadowBlur = lw * 4;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.roundRect(pad, pad, cw - pad * 2, ch - pad * 2, Math.min(cw, ch) * 0.04);
      ctx.stroke();
      break;
    }

    case 'vignette-pulse': {
      const pulse = 0.55 + 0.35 * Math.sin(time * 2.8);
      const strength = Math.min(0.92, pulse * k);
      const vGrad = ctx.createRadialGradient(
        cw / 2,
        ch / 2,
        Math.min(cw, ch) * 0.25,
        cw / 2,
        ch / 2,
        Math.hypot(cw, ch) * 0.58
      );
      vGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vGrad.addColorStop(1, `rgba(0,0,0,${strength.toFixed(3)})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'sepia-flicker': {
      const f = Math.floor(time * 12);
      const flick = (hash01(f) - 0.5) * 0.14 * k;
      ctx.fillStyle = `rgba(180, 120, 50, ${(0.22 * k + Math.max(0, flick)).toFixed(3)})`;
      ctx.fillRect(0, 0, cw, ch);
      if (hash01(f * 5) > 0.72) {
        const sx = hash01(f * 9) * cw;
        ctx.fillStyle = `rgba(255, 248, 220, ${(0.26 * k).toFixed(3)})`;
        ctx.fillRect(sx, 0, Math.max(1, cw * 0.0025), ch);
      }
      break;
    }

    default:
      break;
  }
  ctx.restore();
}

/** Draws a single sticker overlay and returns its approximate bounding box in canvas px */
export function drawStickerOverlay(
  ctx: CanvasRenderingContext2D,
  sticker: StickerOverlay,
  time: number,
  cw: number,
  ch: number
): { x: number; y: number; w: number; h: number } | null {
  if (time < sticker.startTime || time > sticker.endTime) return null;

  const dur = Math.max(0.2, sticker.endTime - sticker.startTime);
  const localT = time - sticker.startTime;
  const fadeW = Math.min(0.35, dur * 0.25);

  let alpha = sticker.opacity ?? 1;
  let scale = 1;
  let offsetY = 0;
  let rotDeg = sticker.rotation || 0;

  switch (sticker.animation) {
    case 'fade':
      if (localT < fadeW) alpha *= localT / fadeW;
      else if (dur - localT < fadeW) alpha *= (dur - localT) / fadeW;
      break;
    case 'pop':
      if (localT < 0.3) {
        const p = localT / 0.3;
        scale = p < 0.65 ? (p / 0.65) * 1.18 : 1.18 - ((p - 0.65) / 0.35) * 0.18;
      }
      break;
    case 'bounce':
      offsetY = -Math.abs(Math.sin(localT * 4.5)) * Math.min(cw, ch) * 0.032;
      break;
    case 'float':
      offsetY = Math.sin(localT * 2.4) * Math.min(cw, ch) * 0.024;
      break;
    case 'pulse':
      scale = 1 + Math.sin(localT * 5.2) * 0.09;
      break;
    case 'spin':
      rotDeg += localT * 60;
      break;
    default:
      break;
  }

  const baseSize = Math.max(24, (sticker.size / 100) * Math.min(cw, ch));
  const cx = (sticker.x / 100) * cw;
  const cy = (sticker.y / 100) * ch + offsetY;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  let boxW = baseSize;
  let boxH = baseSize;

  if (sticker.kind === 'badge') {
    const fontPx = Math.max(14, baseSize * 0.42);
    ctx.font = `800 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const textW = ctx.measureText(sticker.content).width;
    const padX = fontPx * 0.72;
    const padY = fontPx * 0.42;
    boxW = textW + padX * 2;
    boxH = fontPx + padY * 2;

    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = fontPx * 0.4;
    ctx.shadowOffsetY = fontPx * 0.12;

    ctx.fillStyle = sticker.bgColor || '#EF4444';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, boxH * 0.34);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = sticker.textColor || '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sticker.content, 0, fontPx * 0.04);
  } else {
    ctx.font = `${baseSize * 0.92}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = baseSize * 0.12;
    ctx.fillText(sticker.content, 0, 0);
    boxW = baseSize * 1.05;
    boxH = baseSize * 1.05;
  }

  ctx.restore();

  return {
    x: cx - (boxW * scale) / 2,
    y: cy - (boxH * scale) / 2,
    w: boxW * scale,
    h: boxH * scale,
  };
}
