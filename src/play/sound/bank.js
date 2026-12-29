import { action, details, hotel, lounge } from './takes.js';

// Prepare the rifle and controls as soon as the menu opens. Offline decoding
// needs no speaker access. Only the first gesture opens the live audio context.
let warm, prepared;
async function download(bank) {
  const response = await fetch(bank.url);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.arrayBuffer();
}
export function preload() {
  if (typeof OfflineAudioContext === 'undefined' || warm) return;
  warm = (async () => {
    const ctx = new OfflineAudioContext(1, 1, 48000);
    const samples = new Map();
    await loadBank(ctx, action, samples);
    return prepared = samples;
  })().catch(() => null); // The live context gets a separate attempt on failure.
}

export function cut(ctx, decoded, [offset, duration], isLoop) {
  const rate = decoded.sampleRate, start = Math.round(offset * rate), count = Math.round(duration * rate);
  const samples = decoded.getChannelData(0).subarray(start, start + count);
  if (samples.length !== count) throw new RangeError('Truncated audio bank');
  const clip = ctx.createBuffer(1, count, rate);
  const dst = clip.getChannelData(0);
  dst.set(samples);
  // Source loops already have a baked-in crossfade. Smooth any remaining
  // sub-millisecond step caused by codec padding or resampling at the seam.
  if (isLoop) {
    const n = Math.min(Math.floor(count / 2), Math.ceil(rate * 0.002));
    const delta = (dst[0] - dst[count - 1]) * 0.5;
    for (let i = 0; i < n; i++) {
      const fix = delta * (1 - i / n) ** 2;
      dst[i] -= fix;
      dst[count - i - 1] += fix;
    }
  }
  return clip;
}

export async function loadBank(ctx, bank, buffers) {
  const raw = await download(bank);
  const decoded = await ctx.decodeAudioData(raw);
  const clips = Object.entries(bank.clips).map(([key, span]) =>
    [key, cut(ctx, decoded, span, bank === hotel || bank === lounge)]);
  for (const [key, clip] of clips) buffers.set(key, clip);
}

export function loadSounds(sound) {
  const {ctx, buffers} = sound;
  const load = async bank => {
    try {
      await loadBank(ctx, bank, buffers);
      if (bank === hotel) sound.life.startWeather();
    } catch (error) {
      // A missing texture must never prevent a contract from starting.
      console.warn('Could not load ' + bank.url.pathname.split('/').pop(), error);
      return false;
    }
    return true;
  };
  // A prepared buffer is valid across contexts, including 44.1 kHz outputs.
  const install = samples => {
    if (!samples) return load(action);
    for (const [key, clip] of samples) buffers.set(key, clip);
    return true;
  };
  sound.actionReady = prepared ? Promise.resolve(install(prepared))
    : warm ? warm.then(install) : load(action);
  return Promise.all([sound.actionReady, load(details), load(hotel), load(lounge)]);
}
