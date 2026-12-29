import { any } from './synth.js';

export const RATE = 22050; const TAU = Math.PI * 2, white = () => Math.random() * 2 - 1;
const low = f => { const k = 1 - Math.exp(-TAU * f / RATE); let y = 0; return x => (y += (x - y) * k); }, high = f => { const l = low(f); return x => x - l(x); };
const ring = (f, width) => { const r = Math.exp(-Math.PI * width / RATE), a = 2 * r * Math.cos(TAU * f / RATE), b = r * r, g = (1 - r) * Math.sqrt(1 + b - 2 * r * Math.cos(2 * TAU * f / RATE)); let y = 0, z = 0; return x => { const v = g * x + a * y - b * z; z = y; y = v; return v; }; };
const drift = (speed, lo = 0, hi = 1) => { let a = Math.random(), b = Math.random(), k = 0; return () => { if ((k += speed / RATE) >= 1) { k -= 1; a = b; b = Math.random(); } const s = k * k * (3 - 2 * k); return lo + (hi - lo) * (a + (b - a) * s); }; };
const burst = (d, at, seconds, f) => { const s = Math.floor(at * RATE), n = Math.min(Math.floor(seconds * RATE), d.length - s); for (let i = 0; i < n; i++) d[s + i] += f(i / RATE, i / n); };
const drop = (d, at, f, g, len = 0.05) => { let p = 0; burst(d, at, len, (t, x) => { p += TAU * f * (1 + x * 1.1) / RATE; return Math.sin(p) * g * Math.min(1, x * 12) * (1 - x) ** 2; }); };
const knock = (d, at, f, g, decay = 0.02, noise = 0.4) => burst(d, at, decay * 6, t => g * Math.exp(-t / decay) * (Math.sin(TAU * f * t) + noise * white()));

const VOWELS = [[730, 1090, 2440], [530, 1840, 2480], [390, 1990, 2550], [570, 840, 2410], [440, 1020, 2240], [300, 870, 2240], [640, 1190, 2390]];
function speak(d, voices, tin = false) {
  const n = d.length; for (let v = 0; v < voices; v++) {
    const base = v % 2 ? any(165, 225) : any(92, 135), size = v % 2 ? 1.14 : 1, amp = any(0.6, 1); let i = Math.floor(any(0, 0.8) * RATE); const soft = low(tin ? 3000 : 1500);
    while (i < n - RATE * 0.5) {
      const syllables = Math.floor(any(3, 12)); for (let s = 0; s < syllables && i < n - RATE * 0.3; s++) {
        const len = Math.floor(any(0.1, 0.23) * RATE), [f1, f2, f3] = VOWELS[Math.floor(Math.random() * VOWELS.length)].map(f => f * size * any(0.95, 1.05)), a = ring(f1, 90), b = ring(f2, 120), c = ring(f3, 170), f0 = base * (1.16 - 0.3 * s / syllables) * any(0.92, 1.1), h = Math.random() < 0.4 ? Math.floor(any(0.02, 0.05) * RATE) : 0; let phase = 1;
        for (let j = 0; j < len && i + j < n; j++) { const x = j / len; phase += f0 * (1 + 0.05 * Math.sin(x * 3)) / RATE; let p = 0; if (phase >= 1) { phase -= 1; p = 26; } const e = p + white() * 0.12, env = Math.min(1, x * 7) * Math.min(1, (1 - x) * 4); d[i + j] += amp * soft((a(e) + 0.7 * b(e) + 0.35 * c(e)) * env + (j < h ? white() * 0.05 : 0)); } i += len;
      } i += Math.floor((Math.random() < 0.3 ? any(1.2, 3) : any(0.25, 0.9)) * RATE);
    }
  } if (tin) { const h = high(420); for (let i = 0; i < n; i++) d[i] = h(d[i]); }
}
const pops = (d, rate, lo, hi, g) => { for (let t = 0; t < d.length / RATE; t -= Math.log(1 - Math.random()) / rate) { const f = any(lo, hi), a = g * (0.12 + Math.random() ** 5), k = any(0.0015, 0.006), b = ring(f, 700); burst(d, t, k * 7, s => a * 7 * b(white()) * Math.exp(-s / k)); } };
const each = (d, f) => { for (let i = 0; i < d.length; i++) d[i] += f(i / RATE, i); };
const horn = (d, at, len, f0, path, rough, g) => { let p = 0; const a = ring(f0 * 2.6, 260), b = ring(f0 * 5.2, 500), r = drift(70, 1 - rough, 1); burst(d, at, len, (t, x) => { const i = x * (path.length - 1), j = Math.floor(i), k = path[j] + ((path[j + 1] ?? path[j]) - path[j]) * (i - j); p = (p + f0 * k / RATE) % 1; const e = (p * 2 - 1) + white() * 0.35; return g * (a(e) + 0.8 * b(e)) * r() * Math.min(1, x * 14) * Math.min(1, (1 - x) * 5); }); };

export const LOOPS = {
  talk: [15, d => speak(d, 3)], crowd: [15, d => speak(d, 11)], telly: [13, d => speak(d, 1, true)],
  air: [7, d => { const l = low(260), h = high(60), s = drift(0.6, 0.8, 1); each(d, () => h(l(white())) * s()); }],
  draught: [9, d => {
    const rush = ring(310, 330), edge = ring(830, 55), hiss = ring(2150, 1100), gust = drift(0.86, 0.18, 1), flutter = drift(7, 0.5, 1);
    each(d, () => { const x = white(), g = gust(); return g * (rush(x) + flutter() * (edge(x) * g * 0.35 + hiss(x) * 0.22)); });
  }],
  fire: [10, d => { const l = low(150), m = low(420), s = drift(5, 0.35, 1); each(d, () => l(white()) * 2.2 * s() + m(white()) * 0.35 * s()); pops(d, 9, 700, 3200, 1); }],
  sizzle: [6, d => { const h = high(2800), s = drift(9, 0.5, 1); each(d, () => h(white()) * 0.16 * s()); pops(d, 120, 2600, 6500, 0.5); }],
  water: [8, d => { const h = high(600), l = low(3200), s = drift(4, 0.7, 1); each(d, () => l(h(white())) * 0.22 * s()); for (let i = 0; i < 260; i++) drop(d, any(0, 7.9), any(380, 1500), any(0.1, 0.4), any(0.025, 0.07)); }],
  bubble: [8, d => { const l = low(500), s = drift(3, 0.4, 1); each(d, () => l(white()) * 0.18 * s()); for (let i = 0; i < 210; i++) drop(d, any(0, 7.9), any(110, 420), any(0.15, 0.5), any(0.05, 0.13)); }],
  hiss: [6, d => { const h = high(3300), s = drift(12, 0.82, 1); each(d, () => h(white()) * s()); }],
  motor: [6, d => { const l = low(900), s = drift(1.5, 0.985, 1.015); let p = 0; each(d, t => { p += 58 * s() / RATE; const x = p % 1; return l((x * 2 - 1) * 0.5 + Math.sin(TAU * p * 2) * 0.3 + white() * 0.22) * (0.82 + 0.18 * Math.sin(TAU * p / 3)); }); }],
  blow: [7, d => { const l = low(1500), h = high(140), b = low(420), s = drift(1.1, 0.74, 1); each(d, t => (h(l(white())) * 0.6 + b(white()) * 0.9) * s() * (0.87 + 0.13 * Math.sin(TAU * 23 * t))); }],
  buzz: [6, d => { const h = high(500), s = drift(8, 0.2, 1); each(d, t => h(Math.sign(Math.sin(TAU * 100 * t)) * 0.5 + (Math.sin(TAU * 100 * t) > 0.93 ? white() * 0.8 : 0)) * s()); pops(d, 7, 3500, 8000, 1); }],
  clock: [12, d => { for (let i = 0; i < 12; i++) knock(d, i + 0.01 + (i % 2 ? 0.012 : 0), i % 2 ? 1650 : 2100, i % 2 ? 0.7 : 0.9, 0.006, 0.7); }],
  bees: [6, d => { const v = [0, 1, 2, 3, 4].map(() => ({ p: 0, f: drift(3, 195, 265), g: drift(1.2, 0.1, 1) })); each(d, () => v.reduce((s, b) => { b.p = (b.p + b.f() / RATE) % 1; return s + (b.p * 2 - 1) * b.g(); }, 0) * 0.3); }],
  gallop: [6, d => { for (let t = 0; t < 5.9; t += 0.46) for (const [o, g] of [[0, 0.7], [0.1, 0.8], [0.2, 1]]) knock(d, t + o, any(130, 190), g, 0.022, 0.7); }],
  bark: [7, d => { for (const t of [0.3, 0.62, 1.4, 3.7, 4, 4.3]) horn(d, t, 0.16, 330, [0.85, 1.3, 0.7], 0.5, 6); }],
  caw: [8, d => { for (const t of [0.2, 0.7, 1.2, 4.1, 4.6]) horn(d, t, 0.32, 450, [1, 1.1, 0.8], 0.85, 6); }],
  skate: [6, d => { for (let t = 0.05; t < 5.6; t += 0.94) { const b = ring(4300, 2200), c = ring(1500, 900); burst(d, t, 0.62, (s, x) => { const w = white(); return (b(w) * 2 + c(w)) * Math.sin(Math.PI * x ** 0.7) ** 2; }); } }],
  snore: [8.4, d => { for (const t of [0.2, 4.4]) { const a = ring(240, 90), b = ring(620, 200), r = drift(40, 0.1, 1); let p = 0; burst(d, t, 1.5, (s, x) => { p = (p + (62 + 14 * x) / RATE) % 1; return (a(p < 0.2 ? 6 : 0) + b(p < 0.2 ? 4 : 0) + b(white()) * 0.3) * r() * Math.sin(Math.PI * x); }); const c = ring(1100, 900); burst(d, t + 2, 1.3, (s, x) => c(white()) * 0.5 * Math.sin(Math.PI * x)); } }],
  drip: [11, d => { for (const t of [0.4, 1.9, 3.1, 5.2, 5.9, 8.3, 9.6]) { drop(d, t, any(900, 1500), any(0.5, 1), 0.06); drop(d, t + 0.09, any(1300, 2100), 0.25, 0.04); } }],
  crackle: [3.6, d => { const h = high(900); each(d, () => h(white()) * 0.02); for (const t of [0.31, 0.92, 1.4]) for (const o of [0, 1.8]) knock(d, t + o, 2600, 0.5, 0.0012, 1); pops(d, 7, 1800, 5000, 0.35); }],
  alarm: [4, d => { for (let t = 0; t < 3.99; t += 1 / 11) for (const [r, a] of [[1, 1], [2.41, 0.6], [3.93, 0.3]]) burst(d, t, 0.3, s => a * Math.sin(TAU * 1310 * r * s) * Math.exp(-s * 11 * r ** 0.4)); }]
};
const PEAKY = new Set(['clock', 'gallop', 'bark', 'caw', 'drip', 'crackle', 'snore', 'skate']);

export function bake(name) {
  const [seconds, fill] = LOOPS[name], n = Math.floor(seconds * RATE), x = Math.floor(RATE * 0.12), raw = new Float32Array(n + x), d = new Float32Array(n); fill(raw); for (let i = 0; i < n; i++) d[i] = i < x ? raw[i] * Math.sqrt(i / x) + raw[n + i] * Math.sqrt(1 - i / x) : raw[i];
  let top = 0, sum = 0; for (const v of d) { top = Math.max(top, Math.abs(v)); sum += v * v; } const k = PEAKY.has(name) ? 0.5 / top : Math.min(0.1 / Math.sqrt(sum / n), 0.95 / top); for (let i = 0; i < n; i++) d[i] *= k; return d;
}
