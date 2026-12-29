import { any } from './synth.js';
import { mass, main, parts, second, shaft, person, pitch } from './shared.js';

// The first contact is with the hanging load. The support rattles separately
// as the weight swings back and takes the slack out of the line.
const fittings = new Set(['support', 'light', 'switch', 'cable', 'aim', 'valve', 'sway', 'brake', 'latch']);

export function swingsInto(k, to, t, e, g) {
  const load = parts(e.thing).find(p => !fittings.has(p.role))?.material ?? main(e.thing);
  const rig = shaft(e.thing, 'support');
  const trim = second(e.thing);
  const weight = mass(e);
  k.sample(to, t, 'whoosh', 0.35 * g, { rate: any(0.88, 1.06), seconds: 0.22 });
  k.hit(to, t + 0.067, load, 0.73 * g, weight);
  k.thud(to, t + 0.084, 0.47 * g, weight);
  person.oof(k, to, t + 0.09, e, 0.91 * g);

  if (load === 'food') {
    k.sample(to, t + 0.081, 'splash', 0.28 * g, { seconds: 0.14, rate: 0.67, cutoff: 1500 });
    k.hit(to, t + 0.39, 'steel', 0.3 * g, 1.6);
  } else if (load === 'fabric') {
    k.sample(to, t + 0.07, 'canvas', 0.4 * g, { offset: 0.264, rate: 0.84, seconds: 0.42 });
  } else if (trim === 'crystal' || trim === 'glass') {
    k.sample(to, t + 0.135, 'scatter', 0.23 * g, { rate: 1.18, seconds: 0.48 });
  }
  if (rig === 'rope') {
    k.sample(to, t + 0.19, 'creak', 0.32 * g, { offset: 0.26, seconds: 0.44, rate: any(0.79, 0.92) });
  } else if (rig || trim === 'steel') {
    k.sample(to, t + 0.22, 'chain', 0.25 * g, { offset: 0.12, seconds: 0.59, rate: any(0.94, 1.09) });
  }
  k.thud(to, t + 0.56, 0.42 * g);
}

export function raises(k, to, t, e, g) {
  // Leave a distinct pause between lifting the weapon and the actual strike.
  k.sample(to, t, 'inhale', 0.35 * g, { seconds: 0.43, offset: 0.075, rate: 1.07 });
  k.sample(to, t + 0.04, 'cloth', 0.4 * g, { offset: 0.18, seconds: 0.36 });
  if (e.armed === 'blade') {
    k.sample(to, t + 0.2, 'steel', 0.32 * g, { rate: 1.34, seconds: 0.39, attack: 0.026 });
  } else {
    k.sample(to, t + 0.19, 'whoosh', 0.44 * g, { rate: 0.76, seconds: 0.38, bend: 1.21 });
  }
}

export function takesWeapon(k, to, t, e, g) {
  if (e.armed === 'blade') {
    k.sample(to, t, 'scrape', 0.41 * g, { rate: 1.21, seconds: 0.25, bend: 1.13 });
    k.sample(to, t + 0.166, 'steel', 0.32 * g, { rate: any(1.33, 1.47) });
    return;
  }
  const material = e.part === 'bottles' ? 'glass' : main(e.thing);
  k.sample(to, t, 'cloth', 0.31 * g, { offset: 0.23, seconds: 0.26 });
  k.hit(to, t + 0.095, material, 0.61 * g, 1.5);
  if (material === 'glass') k.hit(to, t + 0.203, material, 0.36 * g, 0.7);
}

export function stabs(k, to, t, e, g) {
  k.sample(to, t, 'whoosh', 0.5 * g, { rate: 1.53, seconds: 0.13 });
  k.sample(to, t + 0.063, 'canvas', 0.43 * g, { offset: 0.978, rate: 1.31, seconds: 0.17 });
  k.thud(to, t + 0.082, 0.51 * g, 7);
  k.sample(to, t + 0.19, 'cloth', 0.23 * g, { offset: 0.26, seconds: 0.22, rate: 0.76 });
}

export function clubs(k, to, t, e, g) {
  k.sample(to, t, 'whoosh', 0.39 * g, { rate: 1.06, seconds: 0.17 });
  k.hit(to, t + 0.098, e.part ? 'glass' : main(e.thing), 0.78 * g, 2);
  k.sample(to, t + 0.11, 'knock', 0.51 * g, { offset: 0.313, rate: 0.73, cutoff: 1700, seconds: 0.18 });
  person.oof(k, to, t + 0.121, { who: e.with }, 0.95 * g);
  k.thud(to, t + 0.58, 0.62 * g);
}

export function comesBack(k, to, t, e, g) {
  k.sample(to, t, 'ratchet', 0.42 * g, { rate: 1.16, bend: 0.54, seconds: 0.81 });
  k.sample(to, t + 0.46, 'creak', 0.24 * g, { offset: 0.32, seconds: 0.5 });
  k.thud(to, t + 0.69, 0.5 * g, 95);
  k.hit(to, t + 0.7, 'steel', 0.56 * g, 42);
  k.sample(to, t + 0.79, 'cable', 0.46 * g, { rate: 0.78 });
  k.hit(to, t + 1.13, 'steel', 0.17 * g, 4);
}

export const iced = e => !!e.thing && [e.thing.set, e.cause, e.cause?.cause].some(x => x?.kind === 'frosted' && x.thing === e.thing);
export const lullFor = e => (e.kind === 'raises' ? 0.56 : e.kind === 'banging' && iced(e) ? 1.25 : 0);

export function iceCloses(k, to, t, g) {
  // Trim to different fissures in the same recording, then let the final
  // low fracture ring out. The person caught beneath has a separate cue.
  k.sample(to, t, 'ice', 0.42 * g, { rate: 1.42, offset: 0.097, seconds: 0.23 });
  k.sample(to, t + 0.139, 'ice', 0.39 * g, { rate: 1.12, offset: 0.215, seconds: 0.29 });
  k.sample(to, t + 0.39, 'split', 0.36 * g, { rate: 1.22, cutoff: 6100, seconds: 0.36 });
  k.sample(to, t + 0.5, 'ice', 0.88 * g, { rate: any(0.68, 0.77) });
}

export function iceGrips(k, to, t, e, g) {
  person.yelp(k, to, t + 0.18, e, 0.88 * g);
  k.sample(to, t + 0.39, 'inhale', 0.33 * g, { rate: 1.27, seconds: 0.34, cutoff: 1350 });
  k.sample(to, t + 0.56, 'bubble', 0.25 * g, { rate: 0.73, seconds: 0.71, cutoff: 1100 });
}

export function iceKnocks(k, to, t, e, g) {
  // An uneven second flurry against the underside of the ice. Filter the
  // knocks and the voice, but leave the cracks on top of the sheet clear.
  // The three recorded taps peak at 25, 155 and 330 milliseconds.
  for (const [delay, level, offset] of [[0, 0.76, 0], [0.255, 0.68, 0.135], [0.632, 0.68, 0.31], [0.801, 0.65, 0], [1.019, 0.46, 0.135]]) {
    k.sample(to, t + delay, 'knock', level * g, { offset, rate: any(0.66, 0.82), seconds: 0.13, cutoff: 1100 });
  }
  const rate = (pitch(e.who) / 155) ** 0.35;
  k.sample(to, t + 0.292, 'grunt', 0.43 * g, { rate, offset: 0.052, cutoff: 780, bend: 0.94 });
  k.sample(to, t + 0.625, 'ice', 0.23 * g, { offset: 0.102, seconds: 0.24, rate: 0.93 });
  k.sample(to, t + 1.021, 'bubble', 0.25 * g, { seconds: 0.52, rate: 0.77, cutoff: 940 });
}

export function iceGives(k, to, t, g) {
  k.sample(to, t, 'ice', 0.52 * g, { rate: 1.25, seconds: 0.35 });
  k.sample(to, t + 0.194, 'split', 0.42 * g, { rate: 0.82, seconds: 0.53 });
  k.sample(to, t + 0.274, 'ice', 0.79 * g, { rate: 0.81 });
  k.splash(to, t + 0.393, 0.78 * g, false, 1.4);
}

export function iceFrees(k, to, t, e, g) {
  k.splash(to, t, 0.68 * g);
  person.gasp(k, to, t + 0.18, e, 1.1 * g);
  k.sample(to, t + 0.37, 'ice', 0.27 * g, { offset: 0.18, rate: 1.38 });
  k.sample(to, t + 0.58, 'exhale', 0.22 * g, { rate: 0.92, seconds: 0.47 });
}

export function flungOff(k, to, t, e, g) {
  k.sample(to, t, 'steps', 0.42 * g, { rate: 1.33, bend: 1.35, seconds: 0.4 });
  k.sample(to, t + 0.054, 'skid', 0.7 * g, { offset: 1.042, rate: 0.91, bend: 1.28, seconds: 0.49, attack: 0.021 });
  person.yelp(k, to, t + 0.322, e, 1.03 * g);
  k.sample(to, t + 0.413, 'whoosh', 0.29 * g, { rate: 0.81, seconds: 0.34 });
  k.thud(to, t + 0.712, 0.77 * g);
  k.sample(to, t + 0.725, 'cloth', 0.31 * g, { offset: 0.22, rate: 0.94 });
}

export const fallsOut = (k, to, t, e, g) => {
  const secs = Math.max(0.4, (e.who?.plunge?.secs ?? 1) - (e.kind === 'slips_out' ? 0.24 : 0));
  // Keep the voice recognisable on long drops. The longer edit sustains the
  // vowel, so spacing out the last breath needs only a small change in pitch.
  const name = secs > 1.3 ? 'longCry' : 'fallCry';
  const duration = k.sampler.get(name)?.duration ?? secs;
  const voice = (pitch(e.who) / 156) ** 0.32 * any(0.96, 1.04);
  const rate = Math.min(voice, duration / secs);
  k.sample(to, t, name, 0.29 * g, { rate, seconds: secs, bend: 0.87, attack: 0.009 });
  k.whoosh(to, t + 0.1, 0.4 * g, 900, 300, secs);
};

export function slipsOut(k, to, t, e, g) {
  const falling = !!e.who?.plunge;
  if (falling) k.sample(to, t, 'creak', 0.41 * g, { offset: 0.34, rate: 1.07, seconds: 0.25 });
  else k.hit(to, t, 'steel', 0.38 * g, 0.6);
  k.sample(to, t + 0.043, 'canvas', 0.41 * g, { offset: 0.207, rate: 0.93, seconds: 0.35 });
  if (falling) return fallsOut(k, to, t + 0.24, e, g);
  person.scream(k, to, t + 0.14, e, g);
}
