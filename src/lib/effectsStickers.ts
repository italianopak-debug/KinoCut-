import type { StickerCategory, StickerOverlay, VideoEffectId } from '../types/editor';

export interface VideoEffectPreset {
  id: VideoEffectId;
  label: string;
  description: string;
  accent: string;
}

export const EFFECT_COLOR_SWATCHES = [
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Red', hex: '#EF4444' },
  { label: 'Yellow', hex: '#FACC15' },
  { label: 'Pink', hex: '#EC4899' },
  { label: 'Orange', hex: '#FB923C' },
  { label: 'Cyan', hex: '#22D3EE' },
  { label: 'Green', hex: '#4ADE80' },
  { label: 'Purple', hex: '#A855F7' },
];

export const COLORABLE_EFFECTS = new Set<VideoEffectId>([
  'snow-fall',
  'snow-bokeh',
  'dream-glow',
  'sun-leak',
  'neon-frame',
  'flash-strobe',
  'rain-drops',
  'heart-rain',
  'star-sparkle',
  'fire-sparks',
  'light-rays',
  'rgb-wave',
  'aurora-glow',
  'lightning-flash',
  'laser-beams',
  'matrix-rain',
  'prism-flare',
  'bubble-float',
  'neon-pulse',
]);

export const VIDEO_EFFECTS: VideoEffectPreset[] = [
  { id: 'none', label: 'None', description: 'Clean original frame', accent: '#64748B' },
  { id: 'snow-fall', label: 'Snow Fall', description: 'Falling white, red or yellow snow', accent: '#FACC15' },
  { id: 'snow-bokeh', label: 'Color Bokeh', description: 'Glowing floating snow particles', accent: '#93C5FD' },
  { id: 'rain-drops', label: 'Rain Drops', description: 'Cinematic falling rain streaks', accent: '#38BDF8' },
  { id: 'heart-rain', label: 'Heart Rain', description: 'Romantic floating glowing hearts', accent: '#F43F5E' },
  { id: 'cherry-blossom', label: 'Sakura Petals', description: 'Drifting pink blossom petals', accent: '#F472B6' },
  { id: 'confetti-party', label: 'Confetti', description: 'Tumbling celebration ribbons', accent: '#FB7185' },
  { id: 'star-sparkle', label: 'Star Sparkle', description: 'Twinkling diamond star glints', accent: '#FDE047' },
  { id: 'fire-sparks', label: 'Fire Sparks', description: 'Rising glowing embers & sparks', accent: '#FB923C' },
  { id: 'bubble-float', label: 'Bubbles', description: 'Rising glowing soap bubbles', accent: '#67E8F9' },
  { id: 'aurora-glow', label: 'Aurora Lights', description: 'Flowing northern lights wave', accent: '#34D399' },
  { id: 'laser-beams', label: 'DJ Lasers', description: 'Moving concert beam lights', accent: '#E879F9' },
  { id: 'lightning-flash', label: 'Lightning', description: 'Electric storm bolt & flash', accent: '#7DD3FC' },
  { id: 'matrix-rain', label: 'Digital Rain', description: 'Glowing cyber code streaks', accent: '#22C55E' },
  { id: 'prism-flare', label: 'Lens Flare', description: 'Cinematic prism flare orbs', accent: '#FCD34D' },
  { id: 'light-rays', label: 'Light Rays', description: 'Diagonal sunbeam god rays', accent: '#FCD34D' },
  { id: 'speed-lines', label: 'Speed Lines', description: 'Anime radial action lines', accent: '#E2E8F0' },
  { id: 'mist-fog', label: 'Mist Fog', description: 'Drifting soft atmospheric fog', accent: '#CBD5E1' },
  { id: 'focus-blur', label: 'Focus Blur', description: 'Soft dreamy vignette lens edge', accent: '#818CF8' },
  { id: 'polaroid-frame', label: 'Polaroid', description: 'Classic white photo print border', accent: '#F8FAFC' },
  { id: 'film-frame', label: 'Film Strip', description: '35mm cinema sprocket frame', accent: '#F59E0B' },
  { id: 'neon-pulse', label: 'Neon Pulse', description: 'Beat-pulsing corner glow', accent: '#A855F7' },
  { id: 'rgb-wave', label: 'RGB Wave', description: 'Flowing prism wave shimmer', accent: '#A855F7' },
  { id: 'vhs-retro', label: 'VHS Retro', description: 'Scanlines, tint & tape drift', accent: '#F43F5E' },
  { id: 'glitch-rgb', label: 'Glitch RGB', description: 'Digital slice & channel shift', accent: '#06B6D4' },
  { id: 'film-grain', label: 'Film Grain', description: 'Classic 35mm cinema noise', accent: '#D97706' },
  { id: 'dream-glow', label: 'Dream Glow', description: 'Soft warm bloom halo', accent: '#FBBF24' },
  { id: 'sun-leak', label: 'Sun Leak', description: 'Moving golden light leak', accent: '#FB923C' },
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
  kind: 'emoji' | 'badge' | 'symbol' | 'social';
  content: string;
  bgColor?: string;
  textColor?: string;
}

export const STICKER_CATEGORIES: { id: StickerCategory; label: string }[] = [
  { id: 'social', label: 'Social' },
  { id: 'badges', label: 'Badges' },
  { id: 'emojis', label: 'Emojis' },
  { id: 'hearts', label: 'Vibe' },
  { id: 'creator', label: 'Creator' },
  { id: 'blessings', label: 'Blessings' },
  { id: 'arrows', label: 'Arrows' },
  { id: 'frames', label: 'Tags' },
];

export const STICKER_PRESETS: StickerPreset[] = [
  // Social Media Vector Icons
  { id: 's-youtube', label: 'YouTube', category: 'social', kind: 'social', content: 'youtube', bgColor: '#FF0000', textColor: '#FFFFFF' },
  { id: 's-instagram', label: 'Instagram', category: 'social', kind: 'social', content: 'instagram', bgColor: '#E1306C', textColor: '#FFFFFF' },
  { id: 's-tiktok', label: 'TikTok', category: 'social', kind: 'social', content: 'tiktok', bgColor: '#000000', textColor: '#FFFFFF' },
  { id: 's-facebook', label: 'Facebook', category: 'social', kind: 'social', content: 'facebook', bgColor: '#1877F2', textColor: '#FFFFFF' },
  { id: 's-whatsapp', label: 'WhatsApp', category: 'social', kind: 'social', content: 'whatsapp', bgColor: '#25D366', textColor: '#FFFFFF' },
  { id: 's-x', label: 'X / Twitter', category: 'social', kind: 'social', content: 'x', bgColor: '#111827', textColor: '#FFFFFF' },
  { id: 's-snapchat', label: 'Snapchat', category: 'social', kind: 'social', content: 'snapchat', bgColor: '#FFFC00', textColor: '#000000' },
  { id: 's-telegram', label: 'Telegram', category: 'social', kind: 'social', content: 'telegram', bgColor: '#229ED9', textColor: '#FFFFFF' },
  { id: 's-linkedin', label: 'LinkedIn', category: 'social', kind: 'social', content: 'linkedin', bgColor: '#0A66C2', textColor: '#FFFFFF' },
  { id: 's-pinterest', label: 'Pinterest', category: 'social', kind: 'social', content: 'pinterest', bgColor: '#E60023', textColor: '#FFFFFF' },
  { id: 's-threads', label: 'Threads', category: 'social', kind: 'social', content: 'threads', bgColor: '#111111', textColor: '#FFFFFF' },
  { id: 's-spotify', label: 'Spotify', category: 'social', kind: 'social', content: 'spotify', bgColor: '#1DB954', textColor: '#090A0D' },
  { id: 's-discord', label: 'Discord', category: 'social', kind: 'social', content: 'discord', bgColor: '#5865F2', textColor: '#FFFFFF' },
  { id: 's-twitch', label: 'Twitch', category: 'social', kind: 'social', content: 'twitch', bgColor: '#9146FF', textColor: '#FFFFFF' },
  { id: 's-share', label: 'Share', category: 'social', kind: 'social', content: 'share', bgColor: '#F59E0B', textColor: '#090A0D' },
  { id: 's-bell', label: 'Subscribe', category: 'social', kind: 'social', content: 'bell', bgColor: '#EF4444', textColor: '#FFFFFF' },

  // Badges (Reels / Promo / Social)
  { id: 'b-new', label: 'NEW', category: 'badges', kind: 'badge', content: 'NEW', bgColor: '#EF4444', textColor: '#FFFFFF' },
  { id: 'b-hot', label: 'HOT', category: 'badges', kind: 'badge', content: 'HOT', bgColor: '#F97316', textColor: '#FFFFFF' },
  { id: 'b-sale', label: 'SALE', category: 'badges', kind: 'badge', content: 'SALE', bgColor: '#EAB308', textColor: '#090A0D' },
  { id: 'b-live', label: 'LIVE', category: 'badges', kind: 'badge', content: '● LIVE', bgColor: '#DC2626', textColor: '#FFFFFF' },
  { id: 'b-follow', label: 'FOLLOW', category: 'badges', kind: 'badge', content: '+ FOLLOW', bgColor: '#2563EB', textColor: '#FFFFFF' },
  { id: 'b-sub', label: 'SUBSCRIBE', category: 'badges', kind: 'badge', content: 'SUBSCRIBE', bgColor: '#EF4444', textColor: '#FFFFFF' },
  { id: 'b-like', label: 'LIKE', category: 'badges', kind: 'badge', content: 'LIKE ♥', bgColor: '#EC4899', textColor: '#FFFFFF' },
  { id: 'b-share-b', label: 'SHARE', category: 'badges', kind: 'badge', content: 'SHARE ↗', bgColor: '#0EA5E9', textColor: '#FFFFFF' },
  { id: 'b-comment', label: 'COMMENT', category: 'badges', kind: 'badge', content: 'COMMENT', bgColor: '#6366F1', textColor: '#FFFFFF' },
  { id: 'b-swipe', label: 'SWIPE UP', category: 'badges', kind: 'badge', content: '▲ SWIPE UP', bgColor: '#10B981', textColor: '#052E16' },
  { id: 'b-4k', label: '4K HD', category: 'badges', kind: 'badge', content: '4K UHD', bgColor: '#111827', textColor: '#FBBF24' },
  { id: 'b-top', label: 'TOP 1', category: 'badges', kind: 'badge', content: '★ TOP', bgColor: '#7C3AED', textColor: '#FFFFFF' },
  { id: 'b-watch', label: 'WATCH', category: 'badges', kind: 'badge', content: 'WATCH NOW', bgColor: '#10B981', textColor: '#052E16' },
  { id: 'b-off50', label: '50% OFF', category: 'badges', kind: 'badge', content: '50% OFF', bgColor: '#E11D48', textColor: '#FFFFFF' },
  { id: 'b-limited', label: 'LIMITED', category: 'badges', kind: 'badge', content: 'LIMITED', bgColor: '#D97706', textColor: '#FFFFFF' },
  { id: 'b-free', label: 'FREE', category: 'badges', kind: 'badge', content: 'FREE ★', bgColor: '#22C55E', textColor: '#052E16' },
  { id: 'b-order', label: 'ORDER NOW', category: 'badges', kind: 'badge', content: 'ORDER NOW', bgColor: '#F59E0B', textColor: '#090A0D' },
  { id: 'b-flash', label: 'FLASH SALE', category: 'badges', kind: 'badge', content: '⚡ FLASH SALE', bgColor: '#DC2626', textColor: '#FFFFFF' },
  { id: 'b-soon', label: 'COMING SOON', category: 'badges', kind: 'badge', content: 'COMING SOON', bgColor: '#3B82F6', textColor: '#FFFFFF' },
  { id: 'b-best', label: 'BESTSELLER', category: 'badges', kind: 'badge', content: 'BESTSELLER', bgColor: '#FBBF24', textColor: '#090A0D' },
  { id: 'b-new-reel', label: 'NEW REEL', category: 'badges', kind: 'badge', content: 'NEW REEL', bgColor: '#DB2777', textColor: '#FFFFFF' },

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
  { id: 'e-mindblown', label: 'Mind Blown', category: 'emojis', kind: 'emoji', content: '🤯' },
  { id: 'e-celebrate', label: 'Celebrate', category: 'emojis', kind: 'emoji', content: '🥳' },
  { id: 'e-cry', label: 'Emotional', category: 'emojis', kind: 'emoji', content: '😭' },
  { id: 'e-pray', label: 'Thanks', category: 'emojis', kind: 'emoji', content: '🙏' },
  { id: 'e-eyes', label: 'Look', category: 'emojis', kind: 'emoji', content: '👀' },
  { id: 'e-salute', label: 'Respect', category: 'emojis', kind: 'emoji', content: '🫡' },
  { id: 'e-heart-hands', label: 'Love Hands', category: 'emojis', kind: 'emoji', content: '🫶' },
  { id: 'e-muscle', label: 'Power', category: 'emojis', kind: 'emoji', content: '💪' },
  { id: 'e-trophy', label: 'Winner', category: 'emojis', kind: 'emoji', content: '🏆' },
  { id: 'e-boom', label: 'Boom', category: 'emojis', kind: 'emoji', content: '💥' },
  { id: 'e-handshake', label: 'Deal', category: 'emojis', kind: 'emoji', content: '🤝' },
  { id: 'e-money', label: 'Rich', category: 'emojis', kind: 'emoji', content: '🤑' },

  // Vibe / Hearts / Sparkles
  { id: 'h-red', label: 'Heart', category: 'hearts', kind: 'emoji', content: '❤️' },
  { id: 'h-sparkle-heart', label: 'Sparkle Heart', category: 'hearts', kind: 'emoji', content: '💖' },
  { id: 'h-sparkles', label: 'Sparkles', category: 'hearts', kind: 'emoji', content: '✨' },
  { id: 'h-star', label: 'Star', category: 'hearts', kind: 'emoji', content: '⭐' },
  { id: 'h-bolt', label: 'Bolt', category: 'hearts', kind: 'emoji', content: '⚡' },
  { id: 'h-butter', label: 'Butterfly', category: 'hearts', kind: 'emoji', content: '🦋' },
  { id: 'h-rose', label: 'Rose', category: 'hearts', kind: 'emoji', content: '🌹' },
  { id: 'h-diamond', label: 'Diamond', category: 'hearts', kind: 'emoji', content: '💎' },
  { id: 'h-dizzy', label: 'Glow Star', category: 'hearts', kind: 'emoji', content: '💫' },
  { id: 'h-moon', label: 'Crescent', category: 'hearts', kind: 'emoji', content: '🌙' },
  { id: 'h-rainbow', label: 'Rainbow', category: 'hearts', kind: 'emoji', content: '🌈' },
  { id: 'h-cherry', label: 'Blossom', category: 'hearts', kind: 'emoji', content: '🌸' },
  { id: 'h-white-heart', label: 'White Heart', category: 'hearts', kind: 'emoji', content: '🤍' },
  { id: 'h-purple-heart', label: 'Purple Heart', category: 'hearts', kind: 'emoji', content: '💜' },

  // Creator & Shop Gear
  { id: 'c-mic', label: 'Mic', category: 'creator', kind: 'emoji', content: '🎤' },
  { id: 'c-headphones', label: 'Headphones', category: 'creator', kind: 'emoji', content: '🎧' },
  { id: 'c-studio-mic', label: 'Podcast', category: 'creator', kind: 'emoji', content: '🎙️' },
  { id: 'c-cam', label: 'Photo Cam', category: 'creator', kind: 'emoji', content: '📷' },
  { id: 'c-video', label: 'Video Cam', category: 'creator', kind: 'emoji', content: '🎥' },
  { id: 'c-cut', label: 'Edit', category: 'creator', kind: 'emoji', content: '✂️' },
  { id: 'c-chart', label: 'Growth', category: 'creator', kind: 'emoji', content: '📈' },
  { id: 'c-bag', label: 'Money', category: 'creator', kind: 'emoji', content: '💰' },
  { id: 'c-cart', label: 'Shop', category: 'creator', kind: 'emoji', content: '🛒' },
  { id: 'c-gift', label: 'Giveaway', category: 'creator', kind: 'emoji', content: '🎁' },
  { id: 'c-clock', label: 'Timer', category: 'creator', kind: 'emoji', content: '⏰' },
  { id: 'c-link', label: 'Link', category: 'creator', kind: 'emoji', content: '🔗' },

  // Blessings & Wishes
  { id: 'bl-mashallah', label: 'MASHALLAH', category: 'blessings', kind: 'badge', content: 'MASHALLAH ✨', bgColor: '#065F46', textColor: '#FDE68A' },
  { id: 'bl-alhamd', label: 'ALHAMDULILLAH', category: 'blessings', kind: 'badge', content: 'ALHAMDULILLAH', bgColor: '#047857', textColor: '#FFFFFF' },
  { id: 'bl-bismillah', label: 'BISMILLAH', category: 'blessings', kind: 'badge', content: 'BISMILLAH', bgColor: '#1E3A8A', textColor: '#FCD34D' },
  { id: 'bl-subhan', label: 'SUBHANALLAH', category: 'blessings', kind: 'badge', content: 'SUBHANALLAH', bgColor: '#4C1D95', textColor: '#FDE68A' },
  { id: 'bl-jummah', label: 'JUMMAH', category: 'blessings', kind: 'badge', content: 'JUMMAH MUBARAK', bgColor: '#0F766E', textColor: '#FEF08A' },
  { id: 'bl-eid', label: 'EID MUBARAK', category: 'blessings', kind: 'badge', content: 'EID MUBARAK', bgColor: '#B45309', textColor: '#FEF9C3' },
  { id: 'bl-star-cres', label: 'Crescent', category: 'blessings', kind: 'emoji', content: '☪️' },
  { id: 'bl-mosque', label: 'Mosque', category: 'blessings', kind: 'emoji', content: '🕌' },
  { id: 'bl-beads', label: 'Tasbih', category: 'blessings', kind: 'emoji', content: '📿' },
  { id: 'bl-dua', label: 'Dua', category: 'blessings', kind: 'emoji', content: '🤲' },
  { id: 'bl-hbd', label: 'BDAY', category: 'blessings', kind: 'badge', content: 'HAPPY BIRTHDAY', bgColor: '#DB2777', textColor: '#FFFFFF' },
  { id: 'bl-congrats', label: 'CONGRATS', category: 'blessings', kind: 'badge', content: 'CONGRATS!', bgColor: '#F59E0B', textColor: '#090A0D' },

  // Arrows & Callouts
  { id: 'a-right', label: 'Right', category: 'arrows', kind: 'emoji', content: '➡️' },
  { id: 'a-left', label: 'Left', category: 'arrows', kind: 'emoji', content: '⬅️' },
  { id: 'a-up', label: 'Up', category: 'arrows', kind: 'emoji', content: '⬆️' },
  { id: 'a-down', label: 'Down', category: 'arrows', kind: 'emoji', content: '⬇️' },
  { id: 'a-point', label: 'Point Right', category: 'arrows', kind: 'emoji', content: '👉' },
  { id: 'a-point-down', label: 'Point Down', category: 'arrows', kind: 'emoji', content: '👇' },
  { id: 'a-check', label: 'Verified', category: 'arrows', kind: 'emoji', content: '✅' },
  { id: 'a-bell', label: 'Bell', category: 'arrows', kind: 'emoji', content: '🔔' },
  { id: 'a-thumbs-up', label: 'Thumbs Up', category: 'arrows', kind: 'emoji', content: '👍' },
  { id: 'a-pin', label: 'Location', category: 'arrows', kind: 'emoji', content: '📍' },
  { id: 'a-alert', label: 'Warning', category: 'arrows', kind: 'emoji', content: '⚠️' },
  { id: 'a-bulb', label: 'Idea / Tip', category: 'arrows', kind: 'emoji', content: '💡' },

  // Tags / Captions
  { id: 't-reels', label: 'REELS', category: 'frames', kind: 'badge', content: 'REELS PRO', bgColor: '#F59E0B', textColor: '#090A0D' },
  { id: 't-vlog', label: 'VLOG', category: 'frames', kind: 'badge', content: 'VLOG', bgColor: '#FFFFFF', textColor: '#090A0D' },
  { id: 't-viral', label: 'VIRAL', category: 'frames', kind: 'badge', content: '⚡ VIRAL', bgColor: '#8B5CF6', textColor: '#FFFFFF' },
  { id: 't-link', label: 'LINK BIO', category: 'frames', kind: 'badge', content: 'LINK IN BIO', bgColor: '#0EA5E9', textColor: '#FFFFFF' },
  { id: 't-rec', label: 'REC', category: 'frames', kind: 'badge', content: '● REC', bgColor: '#000000', textColor: '#EF4444' },
  { id: 't-boom', label: 'BOOM', category: 'frames', kind: 'badge', content: 'BOOM!', bgColor: '#FACC15', textColor: '#991B1B' },
  { id: 't-trending', label: 'TRENDING', category: 'frames', kind: 'badge', content: '#TRENDING', bgColor: '#EC4899', textColor: '#FFFFFF' },
  { id: 't-part2', label: 'PART 2', category: 'frames', kind: 'badge', content: 'PART 2', bgColor: '#14B8A6', textColor: '#042F2E' },
  { id: 't-must', label: 'MUST WATCH', category: 'frames', kind: 'badge', content: 'MUST WATCH', bgColor: '#F97316', textColor: '#FFFFFF' },
  { id: 't-dm', label: 'DM ORDER', category: 'frames', kind: 'badge', content: 'DM TO ORDER', bgColor: '#22C55E', textColor: '#052E16' },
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

function hexToRgb(hex: string | undefined, fallback = { r: 255, g: 255, b: 255 }) {
  if (!hex) return fallback;
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? fallback : { r, g, b };
  }
  if (clean.length !== 6) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return Number.isNaN(r) ? fallback : { r, g, b };
}

/** Draws video overlay effects directly on the compositor canvas */
export function drawVideoEffectOverlay(
  ctx: CanvasRenderingContext2D,
  effect: VideoEffectId | undefined,
  intensityPct: number,
  time: number,
  cw: number,
  ch: number,
  colorHex?: string
) {
  if (!effect || effect === 'none' || intensityPct <= 0) return;
  const k = Math.max(0, Math.min(1, intensityPct / 100));
  const rgb = hexToRgb(colorHex, { r: 255, g: 255, b: 255 });
  const rgba = (a: number) => `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;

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
      const gColor = colorHex ? rgb : { r: 255, g: 230, b: 175 };
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(cw / 2, ch * 0.42, 0, cw / 2, ch / 2, Math.max(cw, ch) * 0.65);
      g.addColorStop(0, `rgba(${gColor.r}, ${gColor.g}, ${gColor.b}, ${(0.38 * k).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(${gColor.r}, ${gColor.g}, ${gColor.b}, ${(0.14 * k).toFixed(3)})`);
      g.addColorStop(1, `rgba(${gColor.r}, ${gColor.g}, ${gColor.b}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'sun-leak': {
      const sColor = colorHex ? rgb : { r: 255, g: 145, b: 40 };
      ctx.globalCompositeOperation = 'screen';
      const lx = cw * (0.18 + 0.64 * (0.5 + 0.5 * Math.sin(time * 0.65)));
      const ly = ch * (0.2 + 0.25 * Math.cos(time * 0.45));
      const r = Math.max(cw, ch) * 0.72;
      const leak = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      leak.addColorStop(0, `rgba(${sColor.r}, ${sColor.g}, ${sColor.b}, ${(0.55 * k).toFixed(3)})`);
      leak.addColorStop(0.42, `rgba(${sColor.r}, ${sColor.g}, ${sColor.b}, ${(0.22 * k).toFixed(3)})`);
      leak.addColorStop(1, `rgba(${sColor.r}, ${sColor.g}, ${sColor.b}, 0)`);
      ctx.fillStyle = leak;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'snow-fall': {
      // Crisp falling snow flakes (supports White, Red, Yellow, Pink, Cyan, etc.)
      const count = Math.round(28 + 68 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 19.3);
        const speed = 0.14 + hash01(i * 7.1) * 0.24;
        const swayAmp = 0.015 + hash01(i * 13.7) * 0.032;
        const px = ((seedX + Math.sin(time * (1.2 + hash01(i) * 1.4) + i) * swayAmp) % 1 + 1) % 1 * cw;
        const py = ((hash01(i * 5.3) + time * speed) % 1.12 - 0.06) * ch;
        const radius = (0.003 + hash01(i * 3.9) * 0.0085) * Math.min(cw, ch) * (0.75 + 0.45 * k);
        const alpha = (0.38 + 0.58 * hash01(i * 2.9)) * (0.45 + 0.55 * k);

        // Soft glowing flake halo
        const glow = ctx.createRadialGradient(px, py, 0, px, py, radius * 2.4);
        glow.addColorStop(0, rgba(alpha));
        glow.addColorStop(0.4, rgba(alpha * 0.72));
        glow.addColorStop(1, rgba(0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, radius * 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Crisp core snowflake dot
        ctx.fillStyle = rgba(Math.min(1, alpha * 1.1));
        ctx.beginPath();
        ctx.arc(px, py, radius * 0.78, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'snow-bokeh': {
      const count = Math.round(18 + 26 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 11.7);
        const speed = 0.08 + hash01(i * 3.1) * 0.14;
        const px = (((seedX + Math.sin(time * 0.8 + i) * 0.04) % 1) + 1) % 1 * cw;
        const py = ((hash01(i * 5.9) + time * speed) % 1.08 - 0.04) * ch;
        const radius = (0.01 + hash01(i * 7.3) * 0.026) * Math.min(cw, ch) * (0.65 + 0.5 * k);
        const alpha = (0.28 + 0.52 * hash01(i * 2.3)) * k;

        const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
        g.addColorStop(0, rgba(alpha));
        g.addColorStop(0.55, rgba(alpha * 0.48));
        g.addColorStop(1, rgba(0));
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
        ctx.fillStyle = colorHex ? rgba(flash) : `rgba(255, 255, 255, ${flash.toFixed(3)})`;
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
      if (colorHex) {
        ctx.strokeStyle = rgba(0.92 * k);
        ctx.shadowColor = rgba(0.95);
      } else {
        const hue = (time * 55) % 360;
        ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 95%, 65%, ${(0.88 * k).toFixed(3)})`;
        ctx.shadowColor = `hsla(${hue.toFixed(0)}, 95%, 60%, 0.9)`;
      }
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

    case 'rain-drops': {
      const rColor = colorHex ? rgb : { r: 186, g: 230, b: 253 };
      const count = Math.round(45 + 95 * k);
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 17.3);
        const speed = 1.2 + hash01(i * 5.7) * 0.9;
        const px = (((seedX - time * 0.08 * speed) % 1.2) + 1.2) % 1.2 * cw - cw * 0.1;
        const py = ((hash01(i * 3.1) + time * speed) % 1.25 - 0.12) * ch;
        const len = (0.04 + hash01(i * 7.9) * 0.055) * ch * (0.7 + 0.5 * k);
        const alpha = (0.22 + 0.42 * hash01(i * 2.1)) * k;
        ctx.strokeStyle = `rgba(${rColor.r}, ${rColor.g}, ${rColor.b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, (cw / 640) * (0.8 + hash01(i * 11.3) * 1.1));
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - len * 0.14, py + len);
        ctx.stroke();
      }
      break;
    }

    case 'heart-rain': {
      const hColor = colorHex ? rgb : { r: 244, g: 63, b: 94 };
      const count = Math.round(14 + 28 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 13.7);
        const speed = 0.14 + hash01(i * 4.9) * 0.18;
        const sway = Math.sin(time * (1.5 + hash01(i) * 1.2) + i) * 0.03;
        const px = (((seedX + sway) % 1) + 1) % 1 * cw;
        const py = ((1.12 - ((hash01(i * 6.3) + time * speed) % 1.24)) ) * ch;
        const sz = (0.016 + hash01(i * 8.1) * 0.022) * Math.min(cw, ch) * (0.75 + 0.4 * k);
        const alpha = (0.4 + 0.52 * hash01(i * 2.7)) * k;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(time * 2 + i) * 0.25);
        ctx.fillStyle = `rgba(${hColor.r}, ${hColor.g}, ${hColor.b}, ${alpha.toFixed(3)})`;
        ctx.shadowColor = `rgba(${hColor.r}, ${hColor.g}, ${hColor.b}, ${(alpha * 0.7).toFixed(3)})`;
        ctx.shadowBlur = sz * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, sz * 0.35);
        ctx.bezierCurveTo(sz * 0.9, -sz * 0.25, sz * 0.55, -sz * 0.95, 0, -sz * 0.32);
        ctx.bezierCurveTo(-sz * 0.55, -sz * 0.95, -sz * 0.9, -sz * 0.25, 0, sz * 0.35);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'star-sparkle': {
      const sColor = colorHex ? rgb : { r: 254, g: 240, b: 138 };
      const count = Math.round(14 + 26 * k);
      for (let i = 0; i < count; i++) {
        const px = hash01(i * 21.1) * cw;
        const py = hash01(i * 15.7) * ch;
        const phase = (time * (1.8 + hash01(i * 3.3) * 2.2) + hash01(i * 9.7) * Math.PI * 2);
        const twinkle = Math.pow(Math.max(0, Math.sin(phase)), 3);
        if (twinkle < 0.06) continue;
        const r = (0.01 + hash01(i * 4.1) * 0.024) * Math.min(cw, ch) * twinkle * (0.7 + 0.5 * k);
        const alpha = twinkle * (0.55 + 0.45 * k);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = `rgba(${sColor.r}, ${sColor.g}, ${sColor.b}, ${alpha.toFixed(3)})`;
        ctx.shadowColor = `rgba(${sColor.r}, ${sColor.g}, ${sColor.b}, ${(alpha * 0.9).toFixed(3)})`;
        ctx.shadowBlur = r * 1.1;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
        ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
        ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
        ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'fire-sparks': {
      const fColor = colorHex ? rgb : { r: 251, g: 146, b: 60 };
      ctx.globalCompositeOperation = 'screen';
      const count = Math.round(28 + 60 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 23.1);
        const speed = 0.25 + hash01(i * 7.7) * 0.45;
        const sway = Math.sin(time * (2.5 + hash01(i) * 3) + i) * 0.035;
        const life = (hash01(i * 4.3) + time * speed) % 1;
        const px = (((seedX + sway) % 1) + 1) % 1 * cw;
        const py = (1.05 - life * 1.05) * ch;
        const r = (0.0025 + hash01(i * 6.7) * 0.0065) * Math.min(cw, ch) * (1 - life * 0.45);
        const alpha = (1 - life) * (0.55 + 0.45 * k);
        const g = ctx.createRadialGradient(px, py, 0, px, py, r * 3.2);
        g.addColorStop(0, `rgba(255, 250, 210, ${alpha.toFixed(3)})`);
        g.addColorStop(0.35, `rgba(${fColor.r}, ${fColor.g}, ${fColor.b}, ${(alpha * 0.85).toFixed(3)})`);
        g.addColorStop(1, `rgba(${fColor.r}, ${fColor.g}, ${fColor.b}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle bottom warm ember glow
      const bGrad = ctx.createLinearGradient(0, ch * 0.65, 0, ch);
      bGrad.addColorStop(0, `rgba(${fColor.r}, ${fColor.g}, ${fColor.b}, 0)`);
      bGrad.addColorStop(1, `rgba(${fColor.r}, ${fColor.g}, ${fColor.b}, ${(0.24 * k).toFixed(3)})`);
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, ch * 0.65, cw, ch * 0.35);
      break;
    }

    case 'light-rays': {
      const lColor = colorHex ? rgb : { r: 254, g: 243, b: 199 };
      ctx.globalCompositeOperation = 'screen';
      const rayCount = 5;
      for (let i = 0; i < rayCount; i++) {
        const baseX = cw * (0.12 + i * 0.22 + Math.sin(time * 0.5 + i * 1.4) * 0.05);
        const w = cw * (0.09 + 0.06 * Math.sin(time * 0.8 + i));
        const alpha = (0.09 + 0.08 * (0.5 + 0.5 * Math.sin(time * 1.1 + i * 1.9))) * k;
        const grad = ctx.createLinearGradient(baseX, 0, baseX + cw * 0.35, ch);
        grad.addColorStop(0, `rgba(${lColor.r}, ${lColor.g}, ${lColor.b}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(${lColor.r}, ${lColor.g}, ${lColor.b}, ${(alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${lColor.r}, ${lColor.g}, ${lColor.b}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX - w * 0.5, 0);
        ctx.lineTo(baseX + w * 0.5, 0);
        ctx.lineTo(baseX + cw * 0.38 + w * 1.4, ch);
        ctx.lineTo(baseX + cw * 0.38 - w * 0.4, ch);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'speed-lines': {
      const cx = cw / 2;
      const cy = ch / 2;
      const maxR = Math.hypot(cx, cy) * 1.05;
      const count = Math.round(28 + 30 * k);
      const frame = Math.floor(time * 16);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + hash01(frame + i * 3.1) * 0.14;
        const innerR = maxR * (0.44 + hash01(frame * 2 + i * 5.7) * 0.24);
        const halfSpread = 0.004 + hash01(frame + i * 7.3) * 0.012;
        const alpha = (0.3 + 0.5 * hash01(frame + i * 11.1)) * k;
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
        ctx.lineTo(cx + Math.cos(angle - halfSpread) * maxR, cy + Math.sin(angle - halfSpread) * maxR);
        ctx.lineTo(cx + Math.cos(angle + halfSpread) * maxR, cy + Math.sin(angle + halfSpread) * maxR);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'mist-fog': {
      const puffs = 6;
      for (let i = 0; i < puffs; i++) {
        const drift = ((time * (0.04 + hash01(i) * 0.03) + hash01(i * 4.7)) % 1.6) - 0.3;
        const px = drift * cw;
        const py = ch * (0.68 + (i % 3) * 0.12);
        const rx = cw * (0.36 + hash01(i * 2.9) * 0.2);
        const g = ctx.createRadialGradient(px, py, 0, px, py, rx);
        g.addColorStop(0, `rgba(226, 232, 240, ${(0.24 * k).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(226, 232, 240, ${(0.1 * k).toFixed(3)})`);
        g.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rx, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'focus-blur': {
      // Soft dreamy radial edge halo that draws eyes to the center
      const v = ctx.createRadialGradient(
        cw / 2,
        ch / 2,
        Math.min(cw, ch) * 0.26,
        cw / 2,
        ch / 2,
        Math.hypot(cw, ch) * 0.56
      );
      v.addColorStop(0, 'rgba(255,255,255,0)');
      v.addColorStop(0.65, `rgba(15, 23, 42, ${(0.28 * k).toFixed(3)})`);
      v.addColorStop(1, `rgba(9, 10, 13, ${(0.78 * k).toFixed(3)})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, cw, ch);

      const borderGlow = Math.max(4, Math.min(cw, ch) * 0.015 * k);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.12 * k).toFixed(3)})`;
      ctx.lineWidth = borderGlow;
      ctx.beginPath();
      ctx.ellipse(cw / 2, ch / 2, cw * 0.38, ch * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'polaroid-frame': {
      const side = Math.min(cw, ch) * 0.048 * (0.65 + 0.35 * k);
      const bottom = Math.min(cw, ch) * 0.14 * (0.65 + 0.35 * k);
      ctx.fillStyle = `rgba(248, 250, 252, ${(0.96 * Math.min(1, k + 0.15)).toFixed(3)})`;
      // Top
      ctx.fillRect(0, 0, cw, side);
      // Left & Right
      ctx.fillRect(0, side, side, ch - side);
      ctx.fillRect(cw - side, side, side, ch - side);
      // Bottom thick Polaroid chin
      ctx.fillRect(0, ch - bottom, cw, bottom);
      // Inner subtle photo border
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.lineWidth = Math.max(1, cw / 500);
      ctx.strokeRect(side, side, cw - side * 2, ch - side - bottom);
      break;
    }

    case 'rgb-wave': {
      ctx.globalCompositeOperation = 'screen';
      const shift = (time * 0.25) % 1;
      const g = ctx.createLinearGradient(
        Math.sin(time * 0.7) * cw * 0.3,
        0,
        cw,
        ch
      );
      if (colorHex) {
        g.addColorStop(0, rgba(0.28 * k));
        g.addColorStop(0.5, `rgba(255, 255, 255, ${(0.08 * k).toFixed(3)})`);
        g.addColorStop(1, rgba(0.32 * k));
      } else {
        const h1 = (shift * 360) % 360;
        const h2 = (h1 + 120) % 360;
        const h3 = (h1 + 240) % 360;
        g.addColorStop(0, `hsla(${h1.toFixed(0)}, 92%, 60%, ${(0.22 * k).toFixed(3)})`);
        g.addColorStop(0.5, `hsla(${h2.toFixed(0)}, 92%, 60%, ${(0.18 * k).toFixed(3)})`);
        g.addColorStop(1, `hsla(${h3.toFixed(0)}, 92%, 60%, ${(0.22 * k).toFixed(3)})`);
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      break;
    }

    case 'confetti-party': {
      const palette = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#EC4899', '#A855F7', '#FB923C'];
      const count = Math.round(34 + 66 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 15.1);
        const speed = 0.22 + hash01(i * 8.3) * 0.28;
        const sway = Math.sin(time * (2.1 + hash01(i) * 2) + i) * 0.04;
        const px = (((seedX + sway) % 1) + 1) % 1 * cw;
        const py = ((hash01(i * 4.1) + time * speed) % 1.16 - 0.08) * ch;
        const w = (0.008 + hash01(i * 6.1) * 0.014) * Math.min(cw, ch);
        const h = w * (0.45 + 0.35 * Math.abs(Math.sin(time * 5 + i)));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(time * (2 + hash01(i * 9.3) * 4) + i);
        ctx.globalAlpha = 0.72 + 0.26 * k;
        ctx.fillStyle = palette[i % palette.length];
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      }
      break;
    }

    case 'cherry-blossom': {
      const count = Math.round(18 + 34 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 12.9);
        const speed = 0.14 + hash01(i * 5.3) * 0.18;
        const px = (((seedX + time * 0.06 + Math.sin(time * 1.4 + i) * 0.03) % 1.15) + 1.15) % 1.15 * cw - cw * 0.08;
        const py = ((hash01(i * 7.7) + time * speed) % 1.16 - 0.08) * ch;
        const sz = (0.012 + hash01(i * 3.5) * 0.016) * Math.min(cw, ch) * (0.75 + 0.4 * k);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(time * (1.2 + hash01(i) * 1.5) + i);
        ctx.fillStyle = i % 2 === 0 ? `rgba(249, 168, 212, ${(0.78 * k + 0.15).toFixed(3)})` : `rgba(244, 114, 182, ${(0.72 * k + 0.12).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, sz, sz * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'aurora-glow': {
      ctx.globalCompositeOperation = 'screen';
      const bands = 3;
      for (let i = 0; i < bands; i++) {
        const baseY = ch * (0.18 + i * 0.16);
        const amp = ch * 0.06;
        const g = ctx.createLinearGradient(0, baseY - ch * 0.18, cw, baseY + ch * 0.22);
        if (colorHex) {
          g.addColorStop(0, rgba(0));
          g.addColorStop(0.5, rgba(0.28 * k));
          g.addColorStop(1, rgba(0));
        } else {
          const hues = [158, 195, 280];
          const h = (hues[i % 3] + time * 18) % 360;
          g.addColorStop(0, `hsla(${h.toFixed(0)}, 90%, 58%, 0)`);
          g.addColorStop(0.5, `hsla(${h.toFixed(0)}, 90%, 60%, ${(0.26 * k).toFixed(3)})`);
          g.addColorStop(1, `hsla(${h.toFixed(0)}, 90%, 58%, 0)`);
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, ch * 0.65);
        for (let x = 0; x <= cw; x += Math.max(18, cw / 18)) {
          const y = baseY + Math.sin(x * 0.008 + time * (0.9 + i * 0.35) + i * 2) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(cw, ch * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'lightning-flash': {
      const lCol = colorHex ? rgb : { r: 186, g: 230, b: 253 };
      const strikeSlot = Math.floor(time * 1.6);
      const localPhase = (time * 1.6) % 1;
      const strike = hash01(strikeSlot * 7.3) > 0.45 && localPhase < 0.28;
      if (strike) {
        const fade = (1 - localPhase / 0.28) * k;
        ctx.fillStyle = `rgba(${lCol.r}, ${lCol.g}, ${lCol.b}, ${(0.28 * fade).toFixed(3)})`;
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, fade * 1.2).toFixed(3)})`;
        ctx.shadowColor = `rgba(${lCol.r}, ${lCol.g}, ${lCol.b}, 0.95)`;
        ctx.shadowBlur = Math.max(10, cw * 0.025);
        ctx.lineWidth = Math.max(2, cw * 0.006);
        let bx = cw * (0.2 + hash01(strikeSlot * 3.1) * 0.6);
        let by = 0;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        for (let seg = 1; seg <= 9; seg++) {
          bx += (hash01(strikeSlot * 11 + seg * 2.7) - 0.5) * cw * 0.14;
          by = (seg / 9) * ch * 0.85;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      break;
    }

    case 'laser-beams': {
      ctx.globalCompositeOperation = 'screen';
      const count = 4;
      for (let i = 0; i < count; i++) {
        const originX = cw * (0.15 + (i / (count - 1)) * 0.7);
        const angle = Math.sin(time * (1.2 + i * 0.28) + i * 1.7) * 0.65;
        const spread = cw * 0.075 * (0.6 + 0.5 * k);
        const endX = originX + Math.tan(angle) * ch;
        const g = ctx.createLinearGradient(originX, 0, endX, ch);
        if (colorHex) {
          g.addColorStop(0, rgba(0.46 * k));
          g.addColorStop(1, rgba(0));
        } else {
          const hue = (i * 85 + time * 42) % 360;
          g.addColorStop(0, `hsla(${hue.toFixed(0)}, 95%, 65%, ${(0.46 * k).toFixed(3)})`);
          g.addColorStop(1, `hsla(${hue.toFixed(0)}, 95%, 65%, 0)`);
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(originX - 4, 0);
        ctx.lineTo(originX + 4, 0);
        ctx.lineTo(endX + spread, ch);
        ctx.lineTo(endX - spread, ch);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'matrix-rain': {
      const mCol = colorHex ? rgb : { r: 34, g: 197, b: 94 };
      const cols = Math.max(12, Math.min(34, Math.round(cw / 28)));
      const fontSize = Math.max(11, Math.round(cw / cols));
      ctx.font = `700 ${fontSize}px monospace`;
      ctx.textAlign = 'center';
      const chars = '01アイウエオカキクケコRHN91';
      for (let i = 0; i < cols; i++) {
        const speed = 0.25 + hash01(i * 4.7) * 0.55;
        const headY = ((hash01(i * 9.3) + time * speed) % 1.35 - 0.18) * ch;
        const x = (i + 0.5) * (cw / cols);
        for (let t = 0; t < 8; t++) {
          const cy = headY - t * fontSize * 1.15;
          if (cy < -fontSize || cy > ch + fontSize) continue;
          const alpha = (1 - t / 8) * (0.45 + 0.5 * k);
          const chIdx = Math.floor(hash01(Math.floor(time * 8) + i * 13 + t) * chars.length);
          ctx.fillStyle = t === 0
            ? `rgba(255, 255, 255, ${Math.min(1, alpha * 1.1).toFixed(3)})`
            : `rgba(${mCol.r}, ${mCol.g}, ${mCol.b}, ${alpha.toFixed(3)})`;
          ctx.fillText(chars[chIdx], x, cy);
        }
      }
      break;
    }

    case 'prism-flare': {
      const fCol = colorHex ? rgb : { r: 253, g: 224, b: 71 };
      ctx.globalCompositeOperation = 'screen';
      const cx = cw * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(time * 0.55)));
      const cy = ch * (0.25 + 0.5 * (0.5 + 0.5 * Math.cos(time * 0.4)));
      const mainR = Math.min(cw, ch) * 0.34;
      const gMain = ctx.createRadialGradient(cx, cy, 0, cx, cy, mainR);
      gMain.addColorStop(0, `rgba(255, 255, 255, ${(0.55 * k).toFixed(3)})`);
      gMain.addColorStop(0.25, `rgba(${fCol.r}, ${fCol.g}, ${fCol.b}, ${(0.34 * k).toFixed(3)})`);
      gMain.addColorStop(1, `rgba(${fCol.r}, ${fCol.g}, ${fCol.b}, 0)`);
      ctx.fillStyle = gMain;
      ctx.beginPath();
      ctx.arc(cx, cy, mainR, 0, Math.PI * 2);
      ctx.fill();
      // Opposite axis bokeh orbs
      for (let i = 1; i <= 4; i++) {
        const t = i * 0.36;
        const ox = cx + (cw / 2 - cx) * t * 1.45;
        const oy = cy + (ch / 2 - cy) * t * 1.45;
        const or = Math.min(cw, ch) * (0.025 + hash01(i * 3.3) * 0.055);
        const og = ctx.createRadialGradient(ox, oy, 0, ox, oy, or);
        og.addColorStop(0, `rgba(${fCol.r}, ${fCol.g}, ${fCol.b}, ${(0.22 * k).toFixed(3)})`);
        og.addColorStop(1, `rgba(${fCol.r}, ${fCol.g}, ${fCol.b}, 0)`);
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(ox, oy, or, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'bubble-float': {
      const bCol = colorHex ? rgb : { r: 165, g: 243, b: 252 };
      const count = Math.round(14 + 26 * k);
      for (let i = 0; i < count; i++) {
        const seedX = hash01(i * 19.7);
        const speed = 0.1 + hash01(i * 4.3) * 0.16;
        const sway = Math.sin(time * (1.2 + hash01(i) * 1.2) + i) * 0.03;
        const px = (((seedX + sway) % 1) + 1) % 1 * cw;
        const py = (1.1 - ((hash01(i * 6.9) + time * speed) % 1.2)) * ch;
        const r = (0.015 + hash01(i * 7.1) * 0.035) * Math.min(cw, ch) * (0.7 + 0.4 * k);
        ctx.strokeStyle = `rgba(${bCol.r}, ${bCol.g}, ${bCol.b}, ${(0.55 * k + 0.15).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, r * 0.08);
        ctx.fillStyle = `rgba(${bCol.r}, ${bCol.g}, ${bCol.b}, ${(0.1 * k).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glossy specular dot
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.65 * k).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px - r * 0.34, py - r * 0.34, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'film-frame': {
      const stripW = Math.min(cw, ch) * (0.07 + 0.035 * k);
      ctx.fillStyle = 'rgba(10, 10, 12, 0.94)';
      ctx.fillRect(0, 0, stripW, ch);
      ctx.fillRect(cw - stripW, 0, stripW, ch);
      const holeW = stripW * 0.48;
      const holeH = holeW * 1.25;
      const gap = holeH * 1.65;
      const scroll = (time * 36) % gap;
      ctx.fillStyle = 'rgba(245, 245, 244, 0.85)';
      for (let y = -gap + scroll; y < ch + gap; y += gap) {
        ctx.beginPath();
        ctx.roundRect((stripW - holeW) / 2, y, holeW, holeH, holeW * 0.18);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(cw - stripW + (stripW - holeW) / 2, y, holeW, holeH, holeW * 0.18);
        ctx.fill();
      }
      break;
    }

    case 'neon-pulse': {
      ctx.globalCompositeOperation = 'screen';
      const beat = 0.55 + 0.45 * Math.sin(time * 4.2);
      const strength = beat * 0.55 * k;
      const corners: [number, number, number][] = [
        [0, 0, colorHex ? -1 : 310],
        [cw, 0, colorHex ? -1 : 190],
        [0, ch, colorHex ? -1 : 265],
        [cw, ch, colorHex ? -1 : 45],
      ];
      const rad = Math.max(cw, ch) * 0.56;
      for (const [cx, cy, hue] of corners) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        if (hue < 0) {
          g.addColorStop(0, rgba(strength));
          g.addColorStop(1, rgba(0));
        } else {
          const h = (hue + time * 40) % 360;
          g.addColorStop(0, `hsla(${h.toFixed(0)}, 95%, 62%, ${strength.toFixed(3)})`);
          g.addColorStop(1, `hsla(${h.toFixed(0)}, 95%, 62%, 0)`);
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cw, ch);
      }
      break;
    }

    default:
      break;
  }
  ctx.restore();
}

/** Draws crisp vector social media icons directly on Canvas for live preview & video export */
function drawSocialIcon(
  ctx: CanvasRenderingContext2D,
  iconId: string,
  size: number,
  bgColor?: string
) {
  const r = size / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = size * 0.16;
  ctx.shadowOffsetY = size * 0.06;

  // Rounded badge background
  const radius = iconId === 'youtube' ? size * 0.26 : size * 0.28;
  if (iconId === 'instagram') {
    const igGrad = ctx.createLinearGradient(-r, r, r, -r);
    igGrad.addColorStop(0, '#FEDA75');
    igGrad.addColorStop(0.3, '#FA7E1E');
    igGrad.addColorStop(0.6, '#D62976');
    igGrad.addColorStop(0.85, '#962FBF');
    igGrad.addColorStop(1, '#4F5BD5');
    ctx.fillStyle = igGrad;
  } else {
    ctx.fillStyle = bgColor || '#1877F2';
  }
  ctx.beginPath();
  ctx.roundRect(-r, -r, size, size, radius);
  ctx.fill();

  ctx.shadowColor = 'transparent';

  switch (iconId) {
    case 'youtube': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-size * 0.14, -size * 0.2);
      ctx.lineTo(size * 0.22, 0);
      ctx.lineTo(-size * 0.14, size * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'instagram': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, size * 0.075);
      ctx.beginPath();
      ctx.roundRect(-size * 0.28, -size * 0.28, size * 0.56, size * 0.56, size * 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.135, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(size * 0.165, -size * 0.165, size * 0.042, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'tiktok': {
      const drawNote = (ox: number, oy: number, color: string) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = Math.max(2, size * 0.09);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(size * 0.04, -size * 0.24);
        ctx.lineTo(size * 0.04, size * 0.12);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-size * 0.09, size * 0.14, size * 0.125, -Math.PI * 0.35, Math.PI * 1.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(size * 0.04, -size * 0.24);
        ctx.quadraticCurveTo(size * 0.09, -size * 0.08, size * 0.23, -size * 0.08);
        ctx.stroke();
        ctx.restore();
      };
      drawNote(-size * 0.032, -size * 0.02, '#25F4EE');
      drawNote(size * 0.032, size * 0.02, '#FE2C55');
      drawNote(0, 0, '#FFFFFF');
      break;
    }

    case 'facebook': {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${size * 0.72}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('f', size * 0.03, size * 0.07);
      break;
    }

    case 'whatsapp': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, size * 0.075);
      ctx.beginPath();
      ctx.arc(0, -size * 0.02, size * 0.255, Math.PI * 0.76, Math.PI * 2.52);
      ctx.lineTo(-size * 0.24, size * 0.25);
      ctx.closePath();
      ctx.stroke();
      // Phone handset curve inside
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, size * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-size * 0.09, -size * 0.11);
      ctx.quadraticCurveTo(-size * 0.11, size * 0.08, size * 0.09, size * 0.1);
      ctx.stroke();
      break;
    }

    case 'x': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, size * 0.085);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-size * 0.22, -size * 0.22);
      ctx.lineTo(size * 0.22, size * 0.22);
      ctx.moveTo(size * 0.22, -size * 0.22);
      ctx.lineTo(-size * 0.22, size * 0.22);
      ctx.stroke();
      break;
    }

    case 'snapchat': {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = Math.max(2, size * 0.055);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.28);
      ctx.quadraticCurveTo(size * 0.22, -size * 0.26, size * 0.18, -size * 0.02);
      ctx.lineTo(size * 0.28, size * 0.07);
      ctx.quadraticCurveTo(size * 0.24, size * 0.18, size * 0.14, size * 0.24);
      ctx.quadraticCurveTo(0, size * 0.22, -size * 0.14, size * 0.24);
      ctx.quadraticCurveTo(-size * 0.24, size * 0.18, -size * 0.28, size * 0.07);
      ctx.lineTo(-size * 0.18, -size * 0.02);
      ctx.quadraticCurveTo(-size * 0.22, -size * 0.26, 0, -size * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'telegram': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(size * 0.27, -size * 0.2);
      ctx.lineTo(-size * 0.28, -size * 0.01);
      ctx.lineTo(-size * 0.07, size * 0.08);
      ctx.lineTo(-size * 0.01, size * 0.26);
      ctx.lineTo(size * 0.1, size * 0.14);
      ctx.lineTo(size * 0.2, size * 0.22);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'linkedin': {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${size * 0.56}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('in', 0, size * 0.03);
      break;
    }

    case 'pinterest': {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${size * 0.66}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', 0, size * 0.04);
      break;
    }

    case 'share': {
      ctx.strokeStyle = '#090A0D';
      ctx.fillStyle = '#090A0D';
      ctx.lineWidth = Math.max(2, size * 0.068);
      ctx.beginPath();
      ctx.moveTo(-size * 0.16, 0);
      ctx.lineTo(size * 0.14, -size * 0.18);
      ctx.moveTo(-size * 0.16, 0);
      ctx.lineTo(size * 0.14, size * 0.18);
      ctx.stroke();
      for (const [nx, ny] of [
        [-size * 0.16, 0],
        [size * 0.14, -size * 0.18],
        [size * 0.14, size * 0.18],
      ]) {
        ctx.beginPath();
        ctx.arc(nx, ny, size * 0.085, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'bell': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.25);
      ctx.quadraticCurveTo(size * 0.2, -size * 0.22, size * 0.2, size * 0.04);
      ctx.lineTo(size * 0.26, size * 0.16);
      ctx.lineTo(-size * 0.26, size * 0.16);
      ctx.lineTo(-size * 0.2, size * 0.04);
      ctx.quadraticCurveTo(-size * 0.2, -size * 0.22, 0, -size * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, size * 0.22, size * 0.075, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'threads': {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, size * 0.075);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.25, 0.25, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, size * 0.02, size * 0.11, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'spotify': {
      ctx.strokeStyle = '#090A0D';
      ctx.lineWidth = Math.max(2, size * 0.072);
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const yOff = -size * 0.12 + i * size * 0.12;
        const w = size * (0.28 - i * 0.045);
        ctx.beginPath();
        ctx.moveTo(-w, yOff + size * 0.04);
        ctx.quadraticCurveTo(0, yOff - size * 0.06, w, yOff + size * 0.04);
        ctx.stroke();
      }
      break;
    }

    case 'discord': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-size * 0.28, -size * 0.2, size * 0.56, size * 0.38, size * 0.14);
      ctx.fill();
      ctx.fillStyle = bgColor || '#5865F2';
      ctx.beginPath();
      ctx.arc(-size * 0.1, -size * 0.01, size * 0.06, 0, Math.PI * 2);
      ctx.arc(size * 0.1, -size * 0.01, size * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'twitch': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-size * 0.24, -size * 0.24);
      ctx.lineTo(size * 0.26, -size * 0.24);
      ctx.lineTo(size * 0.26, size * 0.12);
      ctx.lineTo(size * 0.08, size * 0.12);
      ctx.lineTo(-size * 0.06, size * 0.26);
      ctx.lineTo(-size * 0.06, size * 0.12);
      ctx.lineTo(-size * 0.24, size * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bgColor || '#9146FF';
      ctx.fillRect(-size * 0.06, -size * 0.12, size * 0.065, size * 0.16);
      ctx.fillRect(size * 0.09, -size * 0.12, size * 0.065, size * 0.16);
      break;
    }

    default: {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${size * 0.42}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(iconId.slice(0, 2).toUpperCase(), 0, 0);
      break;
    }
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

  if (sticker.kind === 'social') {
    drawSocialIcon(ctx, sticker.content, baseSize, sticker.bgColor);
    boxW = baseSize;
    boxH = baseSize;
  } else if (sticker.kind === 'badge') {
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
