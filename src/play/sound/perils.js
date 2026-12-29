import { any } from './synth.js';
import { mass, main, parts, second, shaft, person, pitch } from './shared.js';

const HOLDS = new Set(['support', 'light', 'switch', 'cable', 'aim', 'valve', 'sway', 'brake', 'latch']), bulk = t => parts(t).find(p => !HOLDS.has(p.role))?.material ?? main(t), ring = m => ['crystal', 'glass', 'steel'].includes(m);
export const swingsInto = (k, to, t, e, g) => { const m = bulk(e.thing), more = e.thing && second(e.thing); k.whoosh(to, t, 0.7 * g, 240, 620, 0.12); k.creak(to, t, 0.45 * g, shaft(e.thing, 'support') === 'rope' ? 190 : 420, 3); k.hit(to, t + 0.1, m, 0.9 * g, mass(e)); if (m === 'food') { k.hiss(to, t + 0.1, { f: 1500, end: 700, q: 0.8, gain: 1.5 * g, attack: 0.001, decay: 0.07 }); k.hit(to, t + 0.42, 'steel', 0.4 * g, 3); } k.thud(to, t + 0.1, 0.8 * g, mass(e)); if (m === 'fabric') k.hiss(to, t + 0.11, { f: 3400, end: 2100, q: 0.6, gain: 0.9 * g, attack: 0.01, decay: 0.34 }); person.oof(k, to, t + 0.14, e, 0.9 * g); if (ring(more) && m !== 'food') for (let i = 0; i < 7; i++) k.hit(to, t + 0.14 + Math.random() * 0.5, more, any(0.1, 0.28) * g, 0.2); k.thud(to, t + 0.58, 0.6 * g); };

export const raises = (k, to, t, e, g) => {
  const blade = e.armed === 'blade', f = blade ? 920 : 154; k.breath(to, t, 0.45 * g, true, 0.36); k.hiss(to, t + 0.06, { f: blade ? 2300 : 420, end: blade ? 5200 : 950, q: 1.4, gain: 0.4 * g, attack: 0.36, decay: 0.12 });
  for (const [r, a] of blade ? [[1, 0.28], [2.76, 0.13], [5.4, 0.04]] : [[1, 0.5], [2.01, 0.42], [3.02, 0.26], [5, 0.1]]) k.tone(to, t, { f: f * r, end: f * r * 1.5, gain: a * g, attack: 0.44, decay: 0.12 });
};
export const takesWeapon = (k, to, t, e, g) => {
  if (e.armed === 'blade') { k.hiss(to, t, { f: 2500, end: 5400, q: 5, gain: 1.1 * g, attack: 0.17, decay: 0.09 }); for (const [f, a, d] of [[1240, 0.2, 0.8], [2150, 0.12, 0.6], [3480, 0.08, 0.45], [5030, 0.05, 0.3]]) k.tone(to, t + 0.16, { f, gain: a * g, attack: 0.012, decay: d }); return; }
  const m = e.part === 'bottles' ? 'glass' : main(e.thing); k.scrape(to, t, 'wood', 0.6 * g, 0.14); if (m === 'glass') k.tone(to, t + 0.16, { f: 940, end: 900, gain: 0.4 * g, attack: 0.001, decay: 0.1 }); k.hit(to, t + 0.16, m, 0.7 * g, 1.5); k.hit(to, t + 0.24, m, 0.35 * g, 1.2); k.hit(to, t + 0.3, 'fabric', 0.6 * g, 2);
};
export const stabs = (k, to, t, e, g) => { k.whoosh(to, t, 1.1 * g, 1100, 3200, 0.1); k.rip(to, t + 0.08, 1.8 * g, 0.09); k.hit(to, t + 0.09, 'flesh', 0.8 * g, 3); k.hiss(to, t + 0.12, { f: 900, end: 420, q: 3, gain: 1.3 * g, attack: 0.02, decay: 0.16 }); };
export const clubs = (k, to, t, e, g) => { k.whoosh(to, t, 0.7 * g, 280, 900, 0.12); k.hit(to, t + 0.1, e.part ? 'glass' : main(e.thing), 0.9 * g, 2); k.hit(to, t + 0.1, 'wood', 0.6 * g, 5); person.oof(k, to, t + 0.14, { who: e.with }, 0.9 * g); k.thud(to, t + 0.62, 0.8 * g); };
export const comesBack = (k, to, t, e, g) => { k.spin(to, t, 0.5 * g, 78, 30, 0.8); k.hit(to, t + 0.7, 'steel', 0.6 * g, 60); k.thud(to, t + 0.7, 0.5 * g, 70); for (const [d, a] of [[1.05, 0.5], [1.42, 0.32], [1.72, 0.18]]) { k.creak(to, t + d - 0.16, 0.4 * a * g, 260, 3); k.hit(to, t + d, 'steel', 0.6 * a * g, 6); } };

export const iced = e => !!e.thing && [e.thing.set, e.cause, e.cause?.cause].some(x => x?.kind === 'frosted' && x.thing === e.thing);
export const lullFor = e => (e.kind === 'raises' ? 0.56 : e.kind === 'banging' && iced(e) ? 1.25 : 0);
export const iceCloses = (k, to, t, g) => { for (let i = 0; i < 16; i++) k.hiss(to, t + 0.62 * (i / 16) ** 0.8 + any(0, 0.02), { f: 2300 + i * 320, q: 5, gain: any(1.2, 2) * g, attack: 0.001, decay: 0.03 }); for (const [d, f] of [[0.12, 3400], [0.33, 2700], [0.5, 3900]]) k.tone(to, t + d, { f, end: f * 0.22, gain: 0.32 * g, attack: 0.001, decay: 0.12 }); k.tone(to, t, { f: 330, end: 540, gain: 0.34 * g, attack: 0.5, decay: 0.2 }); k.iceCrack(to, t + 0.68, 1.1 * g, 1); };
export const iceGrips = (k, to, t, e, g) => { person.yelp(k, to, t + 0.3, e, 0.9 * g); k.breath(to, t + 0.6, 0.7 * g, true, 0.3); k.hit(to, t + 0.72, 'ice', 0.6 * g, 60); };
export const iceKnocks = (k, to, t, e, g) => { for (const [d, a] of [[0, 1], [0.3, 0.9], [0.6, 1], [0.77, 0.7], [0.93, 0.85]]) { k.thud(to, t + d, 0.7 * a * g, 45); k.tone(to, t + d, { f: 1250, end: 380, gain: 0.5 * a * g, decay: 0.13 }); k.tone(to, t + d, { f: 640, end: 560, gain: 0.28 * a * g, decay: 0.24 }); } k.voice(to, t + 0.38, { pitch: pitch(e.who) * 1.5, path: [1, 1.22, 0.9], len: 0.36, vowel: 'u', g: 0.34 * g }); k.drops(to, t + 1.02, 7, 0.5, 0.7 * g, 150, 420); };
export const iceGives = (k, to, t, g) => { for (const [d, a] of [[0, 0.8], [0.24, 0.6], [0.38, 0.9]]) k.iceCrack(to, t + d, a * g, 1); k.splash(to, t + 0.44, 0.8 * g, false, 1.4); };
export const iceFrees = (k, to, t, e, g) => { k.splash(to, t, 0.7 * g, false, 1); k.breath(to, t + 0.14, 0.9 * g, true, 0.5); for (const d of [0.2, 0.34, 0.6]) k.hit(to, t + d, 'ice', 0.25 * g, 2); };

export const flungOff = (k, to, t, e, g) => { k.hiss(to, t, { f: 1500, end: 2700, q: 9, gain: 3 * g, attack: 0.05, decay: 0.3 }); k.tone(to, t, { f: 1480, end: 2650, gain: 0.16 * g, attack: 0.05, decay: 0.28, type: 'sawtooth' }); let d = 0; for (let i = 0; i < 6; i++) { k.hit(to, t + d, 'rubber', 0.6 * g, 40); d += 0.085 - i * 0.008; } person.yelp(k, to, t + 0.3, e, g); k.thud(to, t + 0.72, g); k.hit(to, t + 0.74, 'fabric', 0.5 * g, 20); };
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
export const slipsOut = (k, to, t, e, g) => { if (e.who?.plunge) { k.creak(to, t, 0.7 * g, 480, 4); k.hit(to, t + 0.05, 'fabric', 0.6 * g, 10); return fallsOut(k, to, t + 0.24, e, g); } k.hit(to, t, 'steel', 0.35 * g, 0.6); k.hit(to, t + 0.05, 'fabric', 0.8 * g, 10); person.scream(k, to, t + 0.14, e, g); };
