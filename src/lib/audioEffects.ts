import { computePeaksFromBuffer, encodeAudioBufferToWav } from './audioTools';
import type { VoiceEffectId } from '../types/editor';

export interface VoiceEffectPreset {
  id: VoiceEffectId;
  label: string;
  description: string;
  category: 'voice' | 'space' | 'tone';
  defaultPitch: number; // semitones
  accent: string;
}

export const VOICE_EFFECTS: VoiceEffectPreset[] = [
  { id: 'none', label: 'Original', description: 'Clean natural sound', category: 'voice', defaultPitch: 0, accent: '#64748B' },
  { id: 'chipmunk', label: 'Chipmunk', description: 'High cute funny voice', category: 'voice', defaultPitch: 7, accent: '#FACC15' },
  { id: 'baby', label: 'Baby Voice', description: 'Soft high bright tone', category: 'voice', defaultPitch: 4.5, accent: '#F472B6' },
  { id: 'deep', label: 'Deep Voice', description: 'Heavy cinematic low tone', category: 'voice', defaultPitch: -4.5, accent: '#60A5FA' },
  { id: 'monster', label: 'Monster', description: 'Dark booming beast voice', category: 'voice', defaultPitch: -8, accent: '#EF4444' },
  { id: 'robot', label: 'Robot', description: 'Metallic sci-fi modulation', category: 'voice', defaultPitch: 0, accent: '#22D3EE' },
  { id: 'alien', label: 'Alien', description: 'Space warble & shimmer', category: 'voice', defaultPitch: 3.5, accent: '#4ADE80' },
  { id: 'echo', label: 'Echo Delay', description: 'Repeating canyon echo', category: 'space', defaultPitch: 0, accent: '#A855F7' },
  { id: 'reverb', label: 'Hall Reverb', description: 'Rich concert hall depth', category: 'space', defaultPitch: 0, accent: '#818CF8' },
  { id: 'stadium', label: 'Stadium', description: 'Big arena crowd space', category: 'space', defaultPitch: 0, accent: '#38BDF8' },
  { id: 'studio', label: 'Studio Crisp', description: 'Clean pro podcast voice', category: 'tone', defaultPitch: 0, accent: '#10B981' },
  { id: 'bass-boost', label: 'Bass Boost', description: 'Deep punchy low-end', category: 'tone', defaultPitch: 0, accent: '#F97316' },
  { id: 'radio', label: 'Old Radio', description: 'Vintage phone speaker', category: 'tone', defaultPitch: 0, accent: '#D97706' },
  { id: 'underwater', label: 'Underwater', description: 'Deep muffled wave tone', category: 'tone', defaultPitch: 0, accent: '#0EA5E9' },
];

/**
 * Duration-preserving granular overlap-add pitch shifter.
 * Keeps audio length identical so video & voice stay in sync.
 */
function pitchShiftChannel(input: Float32Array, sampleRate: number, semitones: number): Float32Array {
  if (Math.abs(semitones) < 0.05) return input;
  const ratio = Math.pow(2, semitones / 12);
  const length = input.length;
  const out = new Float32Array(length);

  // ~55ms grain window gives clean voice shifting with low metallic artifacts
  const grainSize = Math.max(512, Math.min(4096, Math.round(sampleRate * 0.055)));
  const hop = Math.floor(grainSize / 2);
  const win = new Float32Array(grainSize);
  for (let i = 0; i < grainSize; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (grainSize - 1)));
  }

  // Dual overlapping grains reading at `ratio` relative speed inside each window
  let grainStart = 0;
  while (grainStart < length) {
    for (let i = 0; i < grainSize; i++) {
      const dstIdx = grainStart + i;
      if (dstIdx >= length) break;
      const srcPos = grainStart + (i - grainSize / 2) * ratio + grainSize / 2;
      if (srcPos >= 0 && srcPos < length - 1) {
        const i0 = Math.floor(srcPos);
        const frac = srcPos - i0;
        const sample = input[i0] * (1 - frac) + input[i0 + 1] * frac;
        out[dstIdx] += sample * win[i];
      }
    }
    grainStart += hop;
  }

  // Soft clamp peaks
  for (let i = 0; i < length; i++) {
    if (out[i] > 0.99) out[i] = 0.99;
    else if (out[i] < -0.99) out[i] = -0.99;
  }
  return out;
}

function createReverbImpulse(
  ctx: BaseAudioContext,
  durationSec: number,
  decay: number
): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return buf;
}

function createSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const k = Math.max(1, amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

/**
 * Applies a real voice changer / audio effect to raw audio data and returns
 * a standard 16-bit PCM WAV Blob + refreshed waveform peaks.
 */
export async function applyVoiceEffectToArrayBuffer(
  arr: ArrayBuffer,
  effect: VoiceEffectId,
  intensityPct = 80,
  customPitchSemitones?: number
): Promise<{ blob: Blob; duration: number; peaks: number[] }> {
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AC();
  let decoded: AudioBuffer;
  try {
    // Copy buffer so decodeAudioData never detaches caller's buffer unexpectedly
    decoded = await decodeCtx.decodeAudioData(arr.slice(0));
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  const k = Math.max(0, Math.min(1, intensityPct / 100));
  const preset = VOICE_EFFECTS.find((v) => v.id === effect) || VOICE_EFFECTS[0];
  const basePitch =
    customPitchSemitones !== undefined && Number.isFinite(customPitchSemitones)
      ? customPitchSemitones
      : preset.defaultPitch * (0.4 + 0.6 * k);

  // Return clean original WAV if no effect and no custom pitch
  if ((effect === 'none' || k <= 0.01) && Math.abs(basePitch) < 0.05) {
    const blob = encodeAudioBufferToWav(decoded);
    const peaks = computePeaksFromBuffer(decoded, 96);
    return { blob, duration: decoded.duration, peaks };
  }

  const sampleRate = decoded.sampleRate;
  const numChannels = Math.min(2, Math.max(1, decoded.numberOfChannels));
  // Add short tail for echo/reverb effects
  const extraTailSec =
    effect === 'stadium' ? 1.8 : effect === 'reverb' ? 1.5 : effect === 'echo' ? 1.2 : 0.05;
  const outLength = decoded.length + Math.ceil(extraTailSec * sampleRate);

  // Step 1: Apply duration-preserving pitch shift if needed
  const offline = new OfflineAudioContext(numChannels, outLength, sampleRate);
  const shiftedBuffer = offline.createBuffer(numChannels, decoded.length, sampleRate);
  for (let ch = 0; ch < numChannels; ch++) {
    const srcData = decoded.getChannelData(ch);
    const processed =
      Math.abs(basePitch) >= 0.05
        ? pitchShiftChannel(srcData, sampleRate, Math.max(-12, Math.min(12, basePitch)))
        : srcData;
    shiftedBuffer.getChannelData(ch).set(processed);
  }

  // Step 2: Route through Web Audio DSP chain matching the chosen effect
  const source = offline.createBufferSource();
  source.buffer = shiftedBuffer;

  const master = offline.createGain();
  master.gain.value = 0.96;
  master.connect(offline.destination);

  switch (effect) {
    case 'robot': {
      // Metallic ring modulation + vocal clarity bandpass
      const carrier = offline.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.value = 46 + k * 24;
      const modGain = offline.createGain();
      modGain.gain.value = 0;
      const dryGain = offline.createGain();
      dryGain.gain.value = 1 - k * 0.72;
      const wetGain = offline.createGain();
      wetGain.gain.value = k * 0.9;

      const bp = offline.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1350;
      bp.Q.value = 0.9;

      source.connect(dryGain);
      dryGain.connect(master);

      source.connect(modGain);
      carrier.connect(modGain.gain);
      modGain.connect(bp);
      bp.connect(wetGain);
      wetGain.connect(master);
      carrier.start(0);
      break;
    }

    case 'alien': {
      // Dual warble vibrato ring modulation + airy shimmer
      const osc = offline.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 26 + k * 30;
      const lfo = offline.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.5;
      const lfoDepth = offline.createGain();
      lfoDepth.gain.value = 18;
      lfo.connect(lfoDepth);
      lfoDepth.connect(osc.frequency);

      const modGain = offline.createGain();
      modGain.gain.value = 0;
      const dryGain = offline.createGain();
      dryGain.gain.value = 1 - k * 0.55;
      const wetGain = offline.createGain();
      wetGain.gain.value = k * 0.85;

      const delay = offline.createDelay(0.5);
      delay.delayTime.value = 0.14;
      const delayFb = offline.createGain();
      delayFb.gain.value = 0.35 * k;
      delay.connect(delayFb);
      delayFb.connect(delay);

      source.connect(dryGain);
      dryGain.connect(master);

      source.connect(modGain);
      osc.connect(modGain.gain);
      modGain.connect(wetGain);
      wetGain.connect(master);
      wetGain.connect(delay);
      delay.connect(master);

      osc.start(0);
      lfo.start(0);
      break;
    }

    case 'echo': {
      const delay = offline.createDelay(1.5);
      delay.delayTime.value = 0.28 + k * 0.12;
      const fb = offline.createGain();
      fb.gain.value = 0.32 + k * 0.28;
      const wet = offline.createGain();
      wet.gain.value = 0.3 + k * 0.42;
      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;

      source.connect(master);
      source.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(wet);
      wet.connect(master);
      break;
    }

    case 'reverb': {
      const conv = offline.createConvolver();
      conv.buffer = createReverbImpulse(offline, 1.9, 2.5);
      const dry = offline.createGain();
      dry.gain.value = 1 - k * 0.25;
      const wet = offline.createGain();
      wet.gain.value = 0.25 + k * 0.55;

      source.connect(dry);
      dry.connect(master);
      source.connect(conv);
      conv.connect(wet);
      wet.connect(master);
      break;
    }

    case 'stadium': {
      const conv = offline.createConvolver();
      conv.buffer = createReverbImpulse(offline, 2.4, 1.8);
      const delay = offline.createDelay(1.0);
      delay.delayTime.value = 0.22;
      const fb = offline.createGain();
      fb.gain.value = 0.24;
      const wet = offline.createGain();
      wet.gain.value = 0.32 + k * 0.5;
      const highShelf = offline.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 4000;
      highShelf.gain.value = -4;

      source.connect(master);
      source.connect(conv);
      conv.connect(highShelf);
      highShelf.connect(wet);
      wet.connect(master);
      source.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      break;
    }

    case 'radio': {
      const hp = offline.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 420 + k * 200;
      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400 - k * 700;
      const shaper = offline.createWaveShaper();
      shaper.curve = createSaturationCurve(10 + k * 28);
      const boost = offline.createGain();
      boost.gain.value = 1.25;

      source.connect(hp);
      hp.connect(lp);
      lp.connect(shaper);
      shaper.connect(boost);
      boost.connect(master);
      break;
    }

    case 'bass-boost': {
      const low = offline.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 135;
      low.gain.value = 5 + k * 11;
      const comp = offline.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;

      source.connect(low);
      low.connect(comp);
      comp.connect(master);
      break;
    }

    case 'studio': {
      const hp = offline.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 85;
      const presence = offline.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 3200;
      presence.Q.value = 1.1;
      presence.gain.value = 2.5 + k * 4.5;
      const warmth = offline.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 190;
      warmth.gain.value = 1.5 + k * 2.5;
      const comp = offline.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 12;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.008;
      comp.release.value = 0.14;

      source.connect(hp);
      hp.connect(warmth);
      warmth.connect(presence);
      presence.connect(comp);
      comp.connect(master);
      break;
    }

    case 'underwater': {
      const lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950 - k * 560;
      lp.Q.value = 2.4;
      const lfo = offline.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.9;
      const lfoGain = offline.createGain();
      lfoGain.gain.value = 130 * k;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start(0);

      source.connect(lp);
      lp.connect(master);
      break;
    }

    case 'chipmunk':
    case 'baby': {
      const high = offline.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 2400;
      high.gain.value = 2 + k * 4;
      source.connect(high);
      high.connect(master);
      break;
    }

    case 'deep':
    case 'monster': {
      const low = offline.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 160;
      low.gain.value = 3 + k * 7;
      const comp = offline.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 3.5;
      source.connect(low);
      low.connect(comp);
      comp.connect(master);
      break;
    }

    default: {
      source.connect(master);
      break;
    }
  }

  source.start(0);
  const rendered = await offline.startRendering();
  const blob = encodeAudioBufferToWav(rendered);
  const peaks = computePeaksFromBuffer(rendered, 96);
  return { blob, duration: rendered.duration, peaks };
}
