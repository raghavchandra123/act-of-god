import { any, pick } from './synth.js';
import { pitch, mass, main, shaft } from './shared.js';

const whine = (k, to, t, g, from, end, len) => { const f = from * any(0.88, 1.12); k.tone(to, t, { f, end: end * any(0.85, 1.1), gain: 0.2 * g, attack: 0.012, decay: len }); k.hiss(to, t, { f: f * 1.1, end: end * 1.1, q: 10, gain: 0.9 * g, attack: 0.01, decay: len * 0.75 }); };
const crumbs = (k, to, t, n, span, lo, hi, g) => { for (let i = 0; i < n; i++) k.hiss(to, t + Math.random() ** 1.5 * span, { f: any(lo, hi), q: 3, gain: any(0.15, 0.5) * g, attack: 0.001, decay: any(0.008, 0.02) }); };
export const WALL = {
  plaster: (k, to, t, g) => { k.hiss(to, t, { f: 780, q: 0.6, gain: 1.5 * g, attack: 0.001, decay: 0.05 }); k.tone(to, t, { f: 170, end: 80, gain: 0.45 * g, decay: 0.05 }); crumbs(k, to, t + 0.05, 20, 0.6, 1300, 3000, 2.6 * g); },
  stone: (k, to, t, g) => { k.hit(to, t, 'stone', 0.9 * g, 8); whine(k, to, t + 0.02, g, 3500, 1250, 0.5); crumbs(k, to, t + 0.08, 4, 0.3, 2200, 4200, 0.4 * g); },
  metal: (k, to, t, g) => { k.hit(to, t, 'steel', 0.7 * g, 5); whine(k, to, t + 0.02, 0.8 * g, 4300, 2300, 0.38); },
  wood: (k, to, t, g) => { k.hit(to, t, 'wood', 1.1 * g, 45); k.tone(to, t, { f: 140, end: 95, gain: 0.35 * g, decay: 0.1 }); crumbs(k, to, t + 0.015, 6, 0.12, 700, 2100, 0.9 * g); for (const [d, a] of [[0.17, 0.3], [0.26, 0.2], [0.31, 0.12]]) k.hit(to, t + d * any(0.9, 1.1), 'wood', a * g, 0.4); },
  snow: (k, to, t, g) => { k.hit(to, t, 'snow', 1.1 * g, 20); k.hiss(to, t + 0.03, { f: 2600, end: 1500, q: 0.5, gain: 0.9 * g, attack: 0.06, decay: 0.42 }); },
  cloth: (k, to, t, g) => { k.hit(to, t, 'fabric', 1.2 * g, 10); k.tone(to, t, { f: 130, end: 70, gain: 0.3 * g, decay: 0.06 }); k.hiss(to, t + 0.04, { f: 620, end: 300, q: 0.7, gain: 0.8 * g, attack: 0.05, decay: 0.2 }); },
  ice: (k, to, t, g) => { k.iceCrack(to, t, 0.7 * g, 1); crumbs(k, to, t + 0.06, 6, 0.35, 3000, 5600, 0.5 * g); }, glass: (k, to, t, g) => k.shatter(to, t, 'glass', 0.25, 0.7 * g)
};

const note = (k, to, t, f, g, len) => { k.tone(to, t, { f, gain: 0.5 * g, attack: 0.006, decay: len }); k.tone(to, t, { f: f * 2.004, gain: 0.2 * g, attack: 0.004, decay: len * 0.55 }); k.tone(to, t, { f: f * 3.99, gain: 0.07 * g, attack: 0.002, decay: len * 0.2 }); };
const climb = (k, to, t, g, low, steps, gap, len) => { const f = low * 2 ** (pick([0, 2, 4]) / 12), late = any(0.96, 1.06); steps.forEach((s, i) => note(k, to, t + 0.16 + i * gap * late, f * 2 ** (s / 12), g * (0.8 + 0.2 * i), len)); };
const hum = (k, to, t, e, g, path, len, more) => k.voice(to, t, { pitch: pitch(e.who) * any(1.24, 1.32), path, len, vowel: 'u', g: 0.42 * g, attack: 0.05, ...more });
export const LURED = {
  curious: (k, to, t, e, g) => { hum(k, to, t, e, g, [1, 0.95, any(1.42, 1.55)], 0.26); climb(k, to, t, g, 523, [0, 7], 0.13, 0.3); },
  wary: (k, to, t, e, g) => { hum(k, to, t, e, g, [1.05, 0.92, any(1.12, 1.2)], 0.42, { vowel: 'o', air: 0.2 }); climb(k, to, t, 0.95 * g, 440, [0, 1], 0.25, 0.38); },
  afraid: (k, to, t, e, g) => { k.breath(to, Math.max(0, t - 0.05), 1.9 * g, true, 0.3); hum(k, to, t + 0.14, e, 0.6 * g, [1.3, 1.45, 1.32, any(1.7, 1.85)], 0.2, { vowel: 'i', rough: 0.4, air: 0.3 }); climb(k, to, t, 0.75 * g, 740, [0, 3, 6, 9], 0.062, 0.09); }
};
export const alarmed = (k, to, t, e, g) => { for (const [d, f, a, len] of [[0.05, 196, 0.8, 0.45], [0.36, 130.8, 1, 1.1]]) { k.tone(to, t + d, { f, gain: 0.5 * a * g, attack: 0.012, decay: len, type: 'triangle' }); k.tone(to, t + d, { f: f * 3.005, gain: 0.24 * a * g, attack: 0.02, decay: len * 0.8 }); k.tone(to, t + d, { f: f * 4.98, gain: 0.08 * a * g, attack: 0.03, decay: len * 0.6 }); } k.hiss(to, t + 0.36, { f: 2100, end: 700, q: 1.4, gain: 0.22 * g, attack: 0.12, decay: 0.7 }); };
export const held = (k, to, t, e, g) => { const on = e.by?.thing; let d = 0; for (let i = 0; i < 9; i++) { const f = 168 * 0.955 ** i; k.hiss(to, t + d, { f: f * 6, q: 9, gain: 1.5 * g, attack: 0.001, decay: 0.05 }); k.tone(to, t + d, { f, gain: 0.2 * g, decay: 0.05, type: 'sawtooth' }); d += 0.05 * 1.2 ** i * any(0.93, 1.07); } k.hit(to, t + d, on ? main(on) : shaft(e.thing, 'support') ?? main(e.thing), 0.6 * g, 3 * mass(e)); k.tone(to, t + d, { f: 98, end: 74, gain: 0.4 * g, attack: 0.004, decay: 0.16 }); };
export const missedBy = (k, to, t, e, g) => { k.hiss(to, t, { type: 'lowpass', f: 480, end: 170, gain: 1.1 * g, attack: 0.17, decay: 0.1 }); for (const [d, f, a] of [[0.25, 172, 1], [0.44, 146, 0.45]]) { k.tone(to, t + d, { f, end: f * 0.5, gain: 0.9 * a * g, attack: 0.007, decay: 0.24 }); k.hiss(to, t + d, { type: 'lowpass', f: 400, end: 180, gain: 1.7 * a * g, attack: 0.005, decay: 0.15 }); } if (e.who) k.breath(to, t + 0.72, 0.16 * g, false, 0.6); };
