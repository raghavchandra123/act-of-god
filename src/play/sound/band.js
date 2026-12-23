import { any, pick, hz } from './synth.js';
import { piano } from './shared.js';

const I = [0, 4, 7], ii = [2, 5, 9], iii = [4, 7, 11], IV = [5, 9, 12], V = [7, 11, 14], vi = [9, 12, 16], V7 = [7, 11, 17], SCALE = [0, 2, 4, 5, 7, 9, 11];
const FORMS = [[I, V, vi, iii, IV, I, ii, V], [I, I, IV, IV, V7, V7, I, V], [vi, IV, I, V, vi, IV, V7, I], [I, vi, ii, V, iii, vi, ii, V7], [IV, V, iii, vi, ii, V, I, I]], BEATS = [[1, 1, 1], [2, 1], [3], [1, 2], [1.5, 0.5, 1]];

export function compose() {
  const phrase = form => { let at = Math.round(any(2, 6)); const shapes = [pick(BEATS), pick(BEATS)]; return form.map((chord, i) => { const last = i % 4 === 3, beats = last ? [3] : shapes[i % 2]; let beat = 0; const tune = beats.map((len, j) => { at = Math.min(11, Math.max(0, at + pick(i % 2 ? [-2, -1, -1, 1] : [2, 1, 1, -1]))); let note = SCALE[at % 7] + 12 * Math.floor(at / 7); if (!j) note = chord.flatMap(c => [c % 12, c % 12 + 12]).sort((a, b) => Math.abs(a - note) - Math.abs(b - note))[0]; const out = [beat, len, note]; beat += len; return out; }); return { chord, tune }; }); };
  const a = phrase(pick(FORMS)), b = phrase(pick(FORMS)), end = [{ chord: I, tune: [[0, 3, 12]] }]; return { key: Math.round(any(-4, 4)), beat: any(0.4, 0.52), bars: [...a, ...a, ...b, ...a, ...b, ...a, ...end] };
}

const bow = (k, to, t, m, g, len, bend, wide = 0.06) => { for (const d of [-wide, wide]) k.tone(to, t, { f: hz(m + d), gain: g * 0.6, attack: 0.07, decay: len, type: 'sawtooth', bend }); };
export const STYLE = {
  strings(k, to, t, { chord, tune }, { key, beat }, bend) { bow(k, to, t, 36 + key + chord[0] % 12, 0.17, beat * 3.4, bend); for (const b of [1, 2]) for (const n of chord) k.tone(to, t + b * beat, { f: hz(60 + key + n), gain: 0.03, attack: 0.03, decay: beat * 1.1, type: 'sawtooth', bend }); for (const [b, len, n] of tune) bow(k, to, t + b * beat, 72 + key + n, 0.06, beat * len * 1.5, bend); },
  swing(k, to, t, { chord, tune }, { key, beat }, bend) { [chord[0], chord[1], chord[2]].forEach((n, i) => k.tone(to, t + i * beat, { f: hz(36 + key + n % 12), gain: 0.24, attack: 0.012, decay: beat * 1.6, type: 'triangle', bend })); for (const b of [1, 1.67, 2.67]) k.hiss(to, t + b * beat, { type: 'highpass', f: 5200, gain: 0.03, attack: 0.012, decay: 0.09 }); for (const [b, len, n] of tune) for (const [r, a, d] of [[1, 0.13, 1.1], [4, 0.035, 0.3]]) k.tone(to, t + b * beat, { f: hz(72 + key + n) * r, gain: a, attack: 0.004, decay: d + len * beat, bend }); for (const n of chord.slice(1)) k.tone(to, t + 1.67 * beat, { f: hz(60 + key + n), gain: 0.05, attack: 0.004, decay: 0.7, bend }); },
  piano(k, to, t, { chord, tune }, { key, beat }, bend, drunk = 0) { const off = () => (Math.random() < drunk * 0.22 ? pick([-1, 1]) : 0); piano(k, to, t, 41 + key + chord[0] % 12 + off(), 0.34, 1.1, bend); for (const b of [1, 2]) for (const n of chord) piano(k, to, t + b * beat + any(0, 0.02), 60 + key + n + off(), 0.09, 0.4, bend); for (const [b, len, n] of tune) piano(k, to, t + b * beat + any(0, 0.015 + drunk * 0.06), 72 + key + n + off(), 0.26, 0.4 + len * beat * 0.6, bend); },
  cello(k, to, t, { tune }, { key, beat }, bend, drunk = 0) { for (const [b, len, n] of tune) bow(k, to, t + b * beat, 48 + key + n + any(-0.2, 0.2) * drunk * 2, 0.16, beat * len * 1.7, bend, 0.035); },
  violin(k, to, t, { tune }, { key, beat }, bend, drunk = 0) { for (const [b, len, n] of tune) bow(k, to, t + b * beat, 72 + key + n + any(-0.3, 0.3) * drunk * 2, 0.09, beat * len * 1.7, bend, 0.045); }
};
