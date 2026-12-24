import { MATERIALS } from '../../sim/materials.js';
import { castFor } from '../../actors/cast.js';
import { any, pick, hz } from './synth.js';

export const mass = e => e.thing?.def.mass ?? 12, parts = t => Object.values(t?.parts ?? {}), main = t => (t ? (t.def.parts.find(p => p.role === 'body') ?? t.def.parts[0]).material : 'stone'), part = e => e.thing?.parts[e.part]?.material ?? main(e.thing), brittle = m => !!MATERIALS[m]?.shards;
export const second = t => parts(t).map(p => p.material).filter(m => m !== main(t)).sort((a, b) => MATERIALS[b].loud - MATERIALS[a].loud)[0], runny = f => ['oil', 'cheese', 'mud', 'cream', 'lather', 'polish', 'beeswax'].includes(f), dusty = f => ['flour', 'powder'].includes(f), pitch = who => { let h = 0; for (const c of who.name) h = (h * 31 + c.charCodeAt(0)) % 997; return (castFor(who).woman ? 205 : 118) * (0.88 + h / 997 * 0.26); };
export const shaft = (t, role) => parts(t).find(p => p.role === role)?.material;

export const NOISE = {
  chime: (k, to, t, g) => { for (const [d, m] of [[0, 67], [0.62, 63]]) k.bell(to, t + d, hz(m), 0.8 * g, 2.6); },
  'crash of keys': (k, to, t, g) => { for (let i = 0; i < 9; i++) piano(k, to, t + any(0, 0.05), 36 + Math.round(any(0, 40)), 0.32 * g, 1.6); k.hit(to, t, 'wood', 0.5 * g, 300); },
  twang: (k, to, t, g) => [65, 98, 147].forEach((f, i) => k.pluck(to, t + i * 0.018, f, 0.7 * g, 1.7)),
  ding: (k, to, t, g) => k.bell(to, t, 2090, 0.8 * g, 1.7),
  ring: (k, to, t, g) => { for (const d of [0, 0.6, 2, 2.6]) for (let i = 0; i < 9; i++) k.bell(to, t + d + i * 0.045, i % 2 ? 1320 : 1060, 0.34 * g, 0.22); },
  clang: (k, to, t, g) => { k.hit(to, t, 'steel', g, 6); k.hit(to, t + 0.17, 'steel', 0.45 * g, 5); k.hit(to, t + 0.27, 'steel', 0.25 * g, 5); },
  clatter: (k, to, t, g) => { for (let i = 0; i < 7; i++) k.hit(to, t + Math.random() ** 1.4 * 0.7, 'steel', any(0.3, 0.75) * g, any(1, 9)); },
  jingle: (k, to, t, g) => { for (let i = 0; i < 16; i++) k.tone(to, t + Math.random() * 0.8, { f: any(3300, 5600), gain: any(0.08, 0.22) * g, decay: 0.24 }); },
  gong: (k, to, t, g) => { for (const [r, a] of [[1, 0.5], [1.48, 0.4], [2.1, 0.35], [2.9, 0.25], [4.3, 0.15]]) k.tone(to, t, { f: 138 * r, gain: a * g, attack: 0.02, decay: 3.4 / r ** 0.6 }); k.hit(to, t, 'steel', 0.3 * g, 60); },
  alarm: (k, to, t, g) => { for (let i = 0; i < 5; i++) k.bell(to, t + i * 0.08, 1480, 0.4 * g, 0.4); }
};
export const piano = (k, to, t, m, g, len = 0.9, bend = null) => { const f = hz(m); for (const [r, a] of [[1, 0.5], [2.003, 0.26], [3.01, 0.13], [4.03, 0.06]]) k.tone(to, t, { f: f * r, gain: a * g, attack: 0.003, decay: len * 2.2 / r ** 0.5, bend }); k.hiss(to, t, { f: Math.min(f * 5, 5000), q: 1, gain: 0.06 * g, decay: 0.02 }); };

export const ANIMAL = {
  horses: (k, to, t, g) => { k.voice(to, t, { pitch: 620, path: [0.8, 1.25, 1.1, 1.2, 0.95, 1, 0.75, 0.8, 0.55], len: 1.15, vowel: 'e', g: 0.6 * g, rough: 0.6 }); for (let i = 0; i < 12; i++) k.hit(to, t + 0.5 + Math.floor(i / 3) * 0.42 + (i % 3) * 0.1, 'wood', 0.4 * g, 40); },
  dog: (k, to, t, g) => { for (const d of [0, 0.32, 0.85]) k.voice(to, t + d, { pitch: 330, path: [0.9, 1.35, 0.7], len: 0.15, vowel: 'a', g: 0.8 * g, rough: 0.5, attack: 0.012, air: 0.3 }); },
  crows: (k, to, t, g) => { for (const d of [0, 0.45, 0.88]) k.voice(to, t + d, { pitch: 460, path: [1, 1.08, 0.82], len: 0.3, vowel: 'a', g: 0.5 * g, rough: 0.9, attack: 0.02, air: 0.6 }); },
  bees: (k, to, t, g) => { for (const f of [212, 226, 241]) k.tone(to, t, { f, end: f * 1.16, gain: 0.16 * g, attack: 0.3, decay: 1.4, type: 'sawtooth' }); },
  eel: (k, to, t, g) => { k.splash(to, t, 0.6 * g); for (let i = 0; i < 5; i++) k.hiss(to, t + 0.3 + i * 0.13, { f: 900, end: 400, q: 2, gain: 0.5 * g, decay: 0.06 }); }
};

export const FRIGHT = {
  dog: (k, to, t, g) => { k.voice(to, t, { pitch: 640, path: [0.8, 1.5, 1.1], len: 0.13, vowel: 'i', g: 0.7 * g, attack: 0.01 }); for (const d of [0.24, 0.45]) k.voice(to, t + d, { pitch: 350, path: [0.9, 1.35, 0.7], len: 0.13, vowel: 'a', g: 0.8 * g, rough: 0.5, attack: 0.012, air: 0.3 }); },
  horses: (k, to, t, g) => { k.voice(to, t, { pitch: 700, path: [0.9, 1.3, 1.1, 1.2, 0.8], len: 0.6, vowel: 'e', g: 0.6 * g, rough: 0.6 }); for (let i = 0; i < 9; i++) k.hit(to, t + 0.3 + i * 0.13 + any(0, 0.03), 'wood', 0.5 * g, 40); },
  crows: (k, to, t, g) => { for (let i = 0; i < 9; i++) k.hiss(to, t + i * 0.085, { f: 750, end: 420, q: 0.8, gain: 0.7 * g * (1 - i * 0.08), attack: 0.02, decay: 0.05 }); for (const d of [0.05, 0.3]) k.voice(to, t + d, { pitch: 520, path: [1, 1.12, 0.8], len: 0.2, vowel: 'a', g: 0.5 * g, rough: 0.9, attack: 0.02, air: 0.6 }); },
  bees: (k, to, t, g) => { for (const f of [240, 262, 281]) k.tone(to, t, { f, end: f * 1.45, gain: 0.18 * g, attack: 0.12, decay: 0.7, type: 'sawtooth' }); },
  eel: (k, to, t, g) => { k.splash(to, t, 0.7 * g); k.hiss(to, t + 0.2, { f: 1000, end: 400, q: 2, gain: 0.5 * g, decay: 0.07 }); }
};

export const person = {
  scream: (k, to, t, e, g) => { const p = pitch(e.who); k.voice(to, t, { pitch: p * 3.1, path: [0.75, any(1.1, 1.3), any(0.95, 1.15), 0.7], len: any(0.5, 0.95), vowel: pick(['a', 'a', 'e']), g: 0.42 * g, rough: 0.35 }); },
  yelp: (k, to, t, e, g) => k.voice(to, t, { pitch: pitch(e.who) * 2.4, path: [0.8, 1.35, 0.9], len: 0.24, vowel: 'a', g: 0.42 * g, attack: 0.015 }),
  gasp: (k, to, t, e, g) => { k.breath(to, t, 0.7 * g, true, 0.26); k.voice(to, t + 0.03, { pitch: pitch(e.who) * 1.9, path: [0.9, 1.3], len: 0.16, vowel: 'o', g: 0.12 * g }); },
  oof: (k, to, t, e, g) => k.voice(to, t, { pitch: pitch(e.who) * 1.15, path: [1.15, 1, 0.75], len: 0.22, vowel: 'u', g: 0.5 * g, attack: 0.012, air: 0.4 }),
  groan: (k, to, t, e, g) => k.voice(to, t, { pitch: pitch(e.who) * 0.95, path: [1, 1.15, 0.9, 0.7], len: 1, vowel: 'o', g: 0.4 * g, rough: 0.3 }),
  cough: (k, to, t, e, g) => { for (const d of [0, 0.24, 0.62]) { k.hiss(to, t + d, { f: 1300, q: 0.8, gain: 0.8 * g, attack: 0.004, decay: 0.1 }); k.voice(to, t + d, { pitch: pitch(e.who) * 1.2, path: [1.2, 0.8], len: 0.11, vowel: 'a', g: 0.3 * g, rough: 0.7, attack: 0.008 }); } },
  row: (k, to, t, e, g) => { let at = t; for (let i = 0; i < 9; i++) { const who = i % 5 < 3 ? e.who : e.with, len = any(0.11, 0.24); k.voice(to, at, { pitch: pitch(who) * any(1.5, 1.9), path: [any(0.9, 1.1), any(1.05, 1.3), any(0.75, 0.95)], len, vowel: pick(['a', 'e', 'o', 'i']), g: 0.34 * g, attack: 0.015, air: 0.25 }); at += len + any(0.02, 0.1); } }
};
const bounce = (k, to, t, m, g, mass, n = 3) => { let d = 0.42, gap = 0.17; for (let i = 0; i < n; i++) { k.hit(to, t + d, m, g * 0.6 ** i, mass); d += gap; gap *= 0.62; } };
export const SLIPS = {
  glass: (k, to, t, g) => { k.shatter(to, t + 0.42, 'crystal', 0.3, 0.7 * g); k.drops(to, t + 0.43, 5, 0.22, 0.6 * g, 380, 900); }, plate: (k, to, t, g) => { k.shatter(to, t + 0.42, 'ceramic', 0.35, 0.9 * g); k.hit(to, t + 0.72, 'ceramic', 0.35 * g, 0.2); }, bauble: (k, to, t, g) => { k.hiss(to, t + 0.42, { f: 5200, q: 0.6, gain: 0.7 * g, decay: 0.03 }); k.shatter(to, t + 0.42, 'glass', 0.05, 0.45 * g); bounce(k, to, t + 0.1, 'brass', 0.25 * g, 0.02, 2); },
  book: (k, to, t, g) => { for (const d of [0.12, 0.2, 0.28]) k.hiss(to, t + d, { f: 3000, q: 1, gain: 0.4 * g, attack: 0.015, decay: 0.04 }); k.hit(to, t + 0.42, 'leather', 1.7 * g, 1); k.hit(to, t + 0.43, 'paper', 1.4 * g, 0.6); }, cloth: (k, to, t, g) => { k.hiss(to, t + 0.15, { f: 1500, end: 900, q: 0.6, gain: 0.5 * g, attack: 0.09, decay: 0.12 }); k.hit(to, t + 0.44, 'fabric', 0.9 * g, 0.1); }, canape: (k, to, t, g) => { k.hit(to, t + 0.42, 'food', 0.9 * g, 0.03); k.hiss(to, t + 0.44, { f: 900, end: 380, q: 3, gain: 0.5 * g, attack: 0.006, decay: 0.05 }); },
  stool: (k, to, t, g) => { k.thud(to, t + 0.36, 0.5 * g, 25); for (const [d, a] of [[0.36, 0.9], [0.49, 0.6], [0.58, 0.4], [0.7, 0.25]]) k.hit(to, t + d, 'wood', a * g, 5); }, bow: (k, to, t, g) => { for (const [d, a] of [[0.42, 0.5], [0.53, 0.32], [0.6, 0.2]]) k.hit(to, t + d, 'wood', a * g, 0.05); k.hiss(to, t + 0.43, { f: 2700, end: 1900, q: 5, gain: 0.3 * g, attack: 0.01, decay: 0.12 }); }, violin: (k, to, t, g) => { k.hit(to, t + 0.42, 'wood', 0.8 * g, 0.9); for (const [i, f] of [196, 293.7, 440, 659.3].entries()) k.pluck(to, t + 0.42 + i * 0.006, f, (0.34 - i * 0.05) * g, 0.8); k.hit(to, t + 0.6, 'wood', 0.35 * g, 0.9); },
  cigar: (k, to, t, g) => k.hit(to, t + 0.42, 'wax', 0.9 * g, 0.2), cigarette: (k, to, t, g) => { k.hit(to, t + 0.42, 'paper', 0.5 * g, 0.02); k.crackle(to, t + 0.44, 4, 0.2, 0.4 * g); }, lighter: (k, to, t, g) => bounce(k, to, t, 'brass', 0.9 * g, 0.05), handset: (k, to, t, g) => { for (const [d, a] of [[0.24, 1], [0.5, 0.6], [0.71, 0.4]]) k.hit(to, t + d, 'plastic', a * g, 0.4); k.pluck(to, t + 0.26, 210, 0.3 * g, 0.3); },
  cue: (k, to, t, g) => { for (const [d, a] of [[0.36, 0.9], [0.5, 0.7], [0.6, 0.5], [0.67, 0.35], [0.72, 0.22]]) k.hit(to, t + d, 'wood', a * g, 0.4); }, can: (k, to, t, g) => { k.hit(to, t + 0.42, 'steel', 0.7 * g, 2); k.splash(to, t + 0.44, 0.7 * g); k.hit(to, t + 0.66, 'steel', 0.3 * g, 2); }, spanner: (k, to, t, g) => bounce(k, to, t, 'steel', 0.9 * g, 0.7, 4), ladle: (k, to, t, g) => { bounce(k, to, t, 'steel', 0.5 * g, 0.12, 5); k.bell(to, t + 0.42, 1480, 0.25 * g, 0.4); }, pistol: (k, to, t, g) => { k.hit(to, t + 0.42, 'steel', 0.8 * g, 1.2); k.hit(to, t + 0.42, 'wood', 0.7 * g, 1); k.hit(to, t + 0.62, 'steel', 0.3 * g, 1.2); },
  pole: (k, to, t, g) => { for (const [d, a] of [[0.38, 0.6], [0.47, 0.5], [0.53, 0.35]]) k.hit(to, t + d, 'steel', a * g, 0.08); k.hit(to, t + 0.44, 'plastic', 0.6 * g, 0.2); }, load: (k, to, t, g) => { k.thud(to, t + 0.36, 0.8 * g, 20); for (let i = 0; i < 5; i++) k.hit(to, t + 0.36 + i * any(0.05, 0.1), pick(['wood', 'fabric', 'steel']), any(0.3, 0.6) * g, 4); },
  razor: (k, to, t, g) => { bounce(k, to, t, 'steel', 0.6 * g, 0.06, 4); k.tone(to, t + 0.42, { f: 4700, gain: 0.07 * g, attack: 0.001, decay: 0.28 }); }, spraycan: (k, to, t, g) => { bounce(k, to, t, 'steel', 0.75 * g, 0.25); for (let i = 0; i < 6; i++) k.hit(to, t + 0.5 + i * 0.07, 'steel', 0.16 * g * 0.8 ** i, 0.02); },
  knife: (k, to, t, g) => { for (const [d, a] of [[0.42, 0.5], [0.53, 0.35], [0.68, 0.25], [0.74, 0.15]]) k.hit(to, t + d, 'steel', a * g, 0.2); for (const d of [0.44, 0.6]) k.hit(to, t + d, 'wood', 0.4 * g, 0.1); k.hiss(to, t + 0.76, { f: 3300, end: 2300, q: 4, gain: 0.3 * g, attack: 0.03, decay: 0.16 }); },
  sword: (k, to, t, g) => { for (const [d, a] of [[0.42, 0.65], [0.63, 0.42], [0.79, 0.28], [0.9, 0.17]]) k.hit(to, t + d, 'steel', a * g, 3); for (const [f, a, d] of [[590, 0.16, 1.5], [1610, 0.1, 1.1], [3120, 0.05, 0.7]]) k.tone(to, t + 0.42, { f, gain: a * g, attack: 0.003, decay: d }); },
  bottle: (k, to, t, g) => { for (const [d, a] of [[0.42, 0.9], [0.62, 0.4]]) { k.tone(to, t + d, { f: 940, end: 900, gain: 0.5 * a * g, attack: 0.001, decay: 0.1 }); k.tone(to, t + d, { f: 178, end: 150, gain: 0.6 * a * g, attack: 0.002, decay: 0.12 }); k.hit(to, t + d, 'glass', 0.45 * a * g, 1.6); } for (let i = 0; i < 7; i++) k.hiss(to, t + 0.78 + i * 0.13, { f: 620, q: 3, gain: 0.5 * g * (1 - i * 0.12), attack: 0.03, decay: 0.07 }); }
}; SLIPS.pole2 = SLIPS.pole;
export const avalanche = (k, to, t, g) => { k.hiss(to, t, { type: 'lowpass', f: 130, end: 420, q: 0.9, gain: 1.7 * g, attack: 1.6, decay: 4.4 }); k.tone(to, t, { f: 44, end: 29, gain: 0.5 * g, attack: 1.2, decay: 4 }); k.hiss(to, t + 0.4, { f: 560, end: 300, q: 0.5, gain: 0.8 * g, attack: 1.5, decay: 3.6 }); k.hiss(to, t + 0.8, { f: 2600, end: 1500, q: 0.4, gain: 0.12 * g, attack: 1.6, decay: 3 }); for (let i = 0; i < 16; i++) k.hiss(to, t + 0.5 + Math.random() * 4, { type: 'lowpass', f: any(140, 380), gain: any(0.3, 0.8) * g, attack: 0.03, decay: any(0.2, 0.5) }); };
export const wires = (k, to, t, g, len) => { k.zap(to, t, g, len); };
export const breaks = (k, to, t, e, g) => { const m = part(e); if (brittle(m)) k.shatter(to, t, m, Math.min(2, 0.5 + mass(e) / 90), g); else if (m === 'wood') k.splinter(to, t, g, mass(e)); else if (['fabric', 'paper', 'fur'].includes(m)) { k.rip(to, t, g); k.hit(to, t, m, g, mass(e)); } else k.hit(to, t, m, g, mass(e)); };
export const pours = (k, to, t, f, g, size = 1) => (dusty(f) ? k.hiss(to, t, { f: 1500, end: 500, q: 0.5, gain: 0.5 * g, attack: 0.06, decay: 0.7 }) : f === 'gas' ? k.steam(to, t, g, 1, 5600) : k.splash(to, t, g, runny(f), size));
export const gone = { gas: 5800, smoke: 2600, steam: 3600, powder: 2200, fumes: 3100 };
