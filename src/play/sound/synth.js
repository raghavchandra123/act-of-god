export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), any = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], hz = m => 440 * 2 ** ((m - 69) / 12);

export const HARD = {
  steel: { f: 610, r: [1, 1.52, 2.76, 3.91, 5.42, 8.1], a: [0.15, 0.13, 0.15, 0.11, 0.08, 0.05], d: 0.6, knock: [3000, 0.8, 0.6, 0.014], thump: 0.25 },
  brass: { f: 430, r: [1, 2.01, 3.03, 4.2, 5.45], a: [0.13, 0.11, 0.08, 0.05, 0.03], d: 2.1, beat: 2.6, knock: [1700, 0.8, 0.3, 0.012], thump: 0.15 },
  stone: { f: 190, r: [1, 1.47, 2.09], a: [0.5, 0.34, 0.18], d: 0.08, knock: [1100, 0.5, 1, 0.055], thump: 0.6 },
  wood: { f: 265, r: [1, 2.42, 3.9, 5.6], a: [0.8, 0.5, 0.26, 0.12], d: 0.13, knock: [820, 1.4, 0.7, 0.016], thump: 0.35 },
  glass: { f: 2500, r: [1, 1.61, 2.34, 3.05], a: [0.34, 0.28, 0.18, 0.1], d: 0.2, knock: [6500, 0.7, 0.7, 0.01], thump: 0 },
  crystal: { f: 1850, r: [1, 2.32, 4.25], a: [0.13, 0.09, 0.04], d: 1.4, beat: 5, knock: [7000, 0.8, 0.2, 0.006], thump: 0 },
  ceramic: { f: 1060, r: [1, 1.83, 2.7, 3.6], a: [0.6, 0.42, 0.3, 0.14], d: 0.075, knock: [2400, 1, 0.7, 0.012], thump: 0.2 },
  plastic: { f: 540, r: [1, 1.9, 2.7], a: [0.7, 0.3, 0.12], d: 0.055, knock: [1500, 1.6, 0.5, 0.014], thump: 0.15 },
  rubber: { f: 92, r: [1, 1.6, 2.4], a: [0.9, 0.4, 0.16], d: 0.2, knock: [420, 0.8, 0.5, 0.03], thump: 0.3 }
};
export const SOFT = {
  fabric: [[420, 0.6, 0.8, 0.09], [3600, 0.5, 0.1, 0.16]], leather: [[520, 1.2, 0.9, 0.07], [1500, 2, 0.16, 0.1]], fur: [[300, 0.6, 0.8, 0.1]], rope: [[700, 1.2, 0.7, 0.05], [2400, 1, 0.12, 0.09]], paper: [[3300, 0.7, 0.4, 0.09], [5200, 0.8, 0.3, 0.2]], plant: [[4200, 0.6, 0.3, 0.22], [900, 1, 0.3, 0.05]],
  food: [[330, 1.6, 0.9, 0.1], [900, 2.5, 0.3, 0.13]], wax: [[640, 1.4, 0.8, 0.03]], snow: [[340, 0.6, 1.2, 0.2], [1800, 0.5, 0.12, 0.26]], flesh: [[260, 0.9, 1.1, 0.09]]
};
const VOWEL = { a: [[820, 1], [1250, 0.65], [2800, 0.3]], e: [[520, 1], [1850, 0.5], [2600, 0.3]], o: [[460, 1], [880, 0.6], [2600, 0.12]], i: [[320, 1], [2250, 0.45], [3050, 0.3]], u: [[330, 1], [780, 0.4], [2300, 0.08]] };
const SHARD = { glass: [2500, 7600, 0.03, 0.17, 0.62], crystal: [1500, 5200, 0.25, 0.95, 1], ceramic: [650, 2100, 0.018, 0.05, 0.42], ice: [1500, 4300, 0.012, 0.035, 0.5] };

export class Synth {
  constructor(ctx) { this.ctx = ctx; this.live = 0; this.tails = new Set(); const n = ctx.sampleRate * 2, d = (this.noise = ctx.createBuffer(1, n, ctx.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }

  // All layers of a one-shot share the same short fade when a case ends.
  // UI sounds and continuous sources have their own lifetimes.
  transient() {
    const input = this.ctx.createGain();
    input.tail = { gain: input.gain, sources: new Set() };
    return input;
  }
  clearTails() {
    const t = this.ctx.currentTime;
    for (const tail of this.tails) {
      tail.gain.setTargetAtTime(0, t, 0.004);
      for (const src of tail.sources) src.stop(t + 0.025);
      this.live -= tail.sources.size; tail.sources.clear();
    }
    this.tails.clear();
  }
  run(src, to, at, end, offset, parts) {
    const { tail } = to;
    if (tail) { this.tails.add(tail); tail.sources.add(src); }
    this.live++; to.users = (to.users ?? 0) + 1;
    src.onended = () => {
      if (!tail || tail.sources.delete(src)) this.live--;
      if (tail && !tail.sources.size) this.tails.delete(tail);
      for (const p of parts) p.disconnect();
      if (--to.users === 0) to.spent?.();
    };
    if (offset === null) src.start(at); else src.start(at, offset);
    src.stop(end); return src;
  }
  shape(gain, at, attack, decay) { const g = this.ctx.createGain(); g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(Math.max(gain, 0.0002), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay); return g; }
  hiss(to, at, { f = 1000, q = 0.7, type = 'bandpass', gain = 0.3, attack = 0.002, decay = 0.2, end = null }) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = this.shape(gain, at, attack, decay), top = c.sampleRate * 0.45; s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(Math.min(f, top), at); if (end) b.frequency.exponentialRampToValueAtTime(Math.min(end, top), at + attack + decay); s.connect(b).connect(g).connect(to); return this.run(s, to, at, at + attack + decay + 0.03, any(0, 1.9), [s, b, g]); }
  tone(to, at, { f = 440, end = null, gain = 0.2, attack = 0.002, decay = 0.4, type = 'sine', bend = null }) { if (f > 15000) return null; const c = this.ctx, o = c.createOscillator(), g = this.shape(gain, at, attack, decay); o.type = type; o.frequency.setValueAtTime(f, at); if (end) o.frequency.exponentialRampToValueAtTime(end, at + attack + decay); bend?.connect(o.detune); o.connect(g).connect(to); return this.run(o, to, at, at + attack + decay + 0.03, null, [o, g]); }

  hit(to, at, material, g = 0.6, mass = 12, strike = 1) {
    if (material === 'ice') return this.iceCrack(to, at, g * 0.7, 1); if (material === 'wire') return this.pluck(to, at, 190 * clamp((mass / 12) ** -0.1, 0.6, 1.5), g);
    const p = clamp((mass / 12) ** -0.09, 0.6, 1.4) * any(0.97, 1.03), h = HARD[material]; if (!h) { for (const [f, q, a, d] of SOFT[material] ?? SOFT.fabric) this.hiss(to, at, { f: f * p, q, gain: a * g * 1.8, decay: d * 1.3 }); this.tone(to, at, { f: 105 * p, end: 48, gain: 0.55 * g, decay: 0.09 }); return; }
    const [kf, kq, ka, kd] = h.knock, bright = 0.45 + 0.55 * strike;
    this.hiss(to, at, { f: kf * p * bright, q: kq, gain: ka * g * bright, attack: 0.001 + 0.003 * (1 - strike), decay: kd * 3 }); if (h.thump) this.tone(to, at, { f: 150 * p, end: 55, gain: h.thump * g, decay: 0.11 });
    h.r.forEach((r, i) => {
      const f = h.f * p * r * any(0.985, 1.015), d = h.d * 2.4 * bright / r ** 0.55;
      const gain = h.a[i] * g / (1 + (r - 1) * (1 - strike));
      this.tone(to, at, { f, gain, attack: 0.001, decay: d });
      if (h.beat && i < 2) this.tone(to, at, { f: f + h.beat * (i + 1), gain: gain * 0.6, attack: 0.001, decay: d * 0.9 });
    });
  }
  pluck(to, at, f, g = 0.6, decay = 0.8) { this.hiss(to, at, { type: 'highpass', f: 3800, gain: 0.3 * g, decay: 0.03 }); for (let h = 1; h < 8; h++) this.tone(to, at, { f: f * h * (1 + h * h * 0.0006) * 1.06, end: f * h * 0.97, gain: 0.34 * g / h ** 0.7, decay: decay / h ** 0.6 }); }
  iceCrack(to, at, g = 0.6, size = 1) { for (let i = 0; i < 2 + size; i++) { const t = at + (i ? any(0.02, 0.16) * size ** 0.5 : 0), k = any(0.7, 1.25); this.tone(to, t, { f: 6800 * k, end: 480 * k, gain: 0.75 * g / (1 + i * 0.5), attack: 0.001, decay: any(0.05, 0.1) * size ** 0.4 }); this.hiss(to, t, { f: 2600 * k, q: 0.6, gain: 0.5 * g, decay: 0.025 }); } if (size > 1) this.tone(to, at, { f: 150, end: 52, gain: 0.5 * g, decay: 0.3 }); }

  shatter(to, at, material = 'glass', size = 1, g = 0.7) {
    const [lo, hi, d0, d1, span] = SHARD[material] ?? SHARD.glass, n = Math.round(9 + size * 9);
    if (material === 'glass') { this.hiss(to, at, { type: 'highpass', f: 4200, gain: 0.8 * g, decay: 0.12 + 0.08 * size }); this.hiss(to, at, { f: 1900, q: 0.8, gain: 0.35 * g, decay: 0.05 }); }
    else if (material === 'crystal') this.hiss(to, at, { type: 'highpass', f: 5200, gain: 0.4 * g, decay: 0.07 });
    else if (material === 'ceramic') { this.hit(to, at, 'ceramic', g * 1.1, 8 * size); this.hiss(to, at, { f: 1500, q: 0.7, gain: 0.7 * g, decay: 0.09 }); }
    else { this.iceCrack(to, at, g, 1 + Math.round(size)); this.hiss(to, at, { f: 3100, q: 0.5, gain: 0.4 * g, attack: 0.01, decay: 0.3 * size }); }
    for (let i = 0; i < n; i++) { const t = at + 0.01 + Math.random() ** 2 * span * size ** 0.6, f = any(lo ** 0.5, hi ** 0.5) ** 2, k = 1 - (t - at) / (span * 3); this.tone(to, t, { f, end: material === 'ice' ? f * 0.45 : null, gain: any(0.1, 0.24) * g * k, attack: 0.001, decay: any(d0, d1) * 2.2 }); if (material === 'ceramic' && i % 2) this.hiss(to, t, { f: f * 1.3, q: 2, gain: 0.25 * g * k, decay: 0.02 }); }
  }
  splinter(to, at, g = 0.6, mass = 12) { this.hit(to, at, 'wood', g, mass); for (let i = 0; i < 9; i++) this.hiss(to, at + Math.random() ** 1.6 * 0.2, { f: any(600, 2300), q: 2.4, gain: any(0.2, 0.6) * g, attack: 0.001, decay: any(0.012, 0.035) }); }
  rip(to, at, g = 0.5, len = 0.28) { for (let i = 0; i < 14; i++) this.hiss(to, at + i / 14 * len + any(0, 0.012), { f: 1500 + i * 190, q: 1.6, gain: any(0.2, 0.5) * g, attack: 0.001, decay: 0.022 }); }
  creak(to, at, g = 0.4, f = 170, n = 11) { let t = at; for (let i = 0; i < n; i++) { this.hiss(to, t, { f: f * 5 * (1 + i * 0.03), q: 9, gain: 1.6 * g, attack: 0.001, decay: 0.045 }); this.tone(to, t, { f: f * (1 + i * 0.05), gain: 0.16 * g, decay: 0.035, type: 'sawtooth' }); t += 0.062 - i * 0.0024 + any(0, 0.014); } }
  scrape(to, at, material, g = 0.4, len = 0.7) { const f = { wood: 520, stone: 780, steel: 2300, brass: 1700 }[material] ?? 420; this.hiss(to, at, { f, end: f * 1.35, q: 2, gain: 0.7 * g, attack: len * 0.3, decay: len * 0.9 }); for (let i = 0; i < 7; i++) this.hiss(to, at + any(0, len), { f: f * any(0.8, 1.7), q: 4, gain: 0.6 * g, decay: 0.03 }); }
  whoosh(to, at, g = 0.4, from = 300, end = 1200, len = 0.4) { this.hiss(to, at, { f: from, end, q: 0.9, gain: g, attack: len * 0.35, decay: len * 0.8 }); }
  thud(to, at, g = 0.7, mass = 75) { const p = clamp((mass / 75) ** -0.12, 0.6, 1.5); this.tone(to, at, { f: 118 * p, end: 42 * p, gain: 0.6 * g, attack: 0.003, decay: 0.17 }); this.hiss(to, at, { f: 330, q: 0.6, gain: 1.3 * g, decay: 0.12 }); this.hiss(to, at + 0.02, { f: 2600, q: 0.5, gain: 0.09 * g, attack: 0.02, decay: 0.16 }); }
  boom(to, at, power = 1) { this.hiss(to, at, { type: 'lowpass', f: 1500, end: 70, gain: 0.95 * power, attack: 0.004, decay: 1.3 }); this.tone(to, at, { f: 82, end: 25, gain: 0.5 * power, attack: 0.004, decay: 1 }); this.hiss(to, at, { f: 950, end: 210, q: 0.5, gain: 1.2 * power, attack: 0.015, decay: 1.1 }); this.hiss(to, at, { f: 2200, q: 0.5, gain: 0.5 * power, decay: 0.12 }); for (let i = 0; i < 8; i++) this.hiss(to, at + any(0.12, 0.9), { f: any(250, 900), q: 1.5, gain: 0.16 * power, decay: 0.09 }); }

  drops(to, at, n, span, g = 0.5, lo = 420, hi = 1500) { for (let i = 0; i < n; i++) { const f = any(lo, hi); this.tone(to, at + Math.random() * span, { f, end: f * any(1.6, 2.3), gain: any(0.12, 0.3) * g, attack: 0.004, decay: any(0.05, 0.1) }); } }
  splash(to, at, g = 0.6, thick = false, size = 1) { if (thick) { this.hiss(to, at, { type: 'lowpass', f: 620, gain: 0.7 * g, attack: 0.02, decay: 0.24 }); return this.drops(to, at + 0.05, 7, 0.7, g * 1.8, 130, 330); } this.tone(to, at, { f: 210, end: 520, gain: 0.35 * g, attack: 0.01, decay: 0.09 }); this.hiss(to, at, { f: 750, end: 2100, q: 0.5, gain: 0.55 * g, attack: 0.03, decay: 0.3 + 0.35 * size }); this.hiss(to, at + 0.05, { f: 480, end: 850, q: 1.1, gain: 0.5 * g, attack: 0.16, decay: 0.5 + 0.5 * size }); this.drops(to, at + 0.06, Math.round(12 + 12 * size), 0.5 + 0.6 * size, g, 300, 1200); }
  zap(to, at, g = 0.6, len = 0.45) { const c = this.ctx, o = c.createOscillator(), h = c.createBiquadFilter(), a = c.createGain(), end = at + len; o.type = 'sawtooth'; o.frequency.value = 100; h.type = 'highpass'; h.frequency.value = 1500; a.gain.value = 0; a.gain.setValueAtTime(0, at); for (let t = at; t < end;) { const on = any(0.02, 0.07); a.gain.setValueAtTime(any(0.6, 1.2) * g, t); a.gain.setValueAtTime(0.04 * g, Math.min(t + on, end)); t += on + any(0.01, 0.05); } a.gain.setValueAtTime(0, end); o.connect(h).connect(a).connect(to); this.run(o, to, at, end + 0.02, null, [o, h, a]); for (let i = 0; i < 5 + len * 9; i++) this.hiss(to, at + Math.random() ** 1.5 * len, { type: 'highpass', f: 5200, gain: any(0.4, 1) * g, attack: 0.0005, decay: 0.016 }); }
  crackle(to, at, n, span, g = 0.5) { for (let i = 0; i < n; i++) this.hiss(to, at + Math.random() * span, { f: any(700, 2400), q: 1.2, gain: any(0.15, 0.8) * g, attack: 0.0005, decay: any(0.008, 0.03) }); }
  flare(to, at, g = 0.6) { this.hiss(to, at, { type: 'lowpass', f: 380, end: 1000, q: 1.2, gain: 1.2 * g, attack: 0.09, decay: 0.8 }); this.tone(to, at + 0.03, { f: 70, end: 46, gain: 0.5 * g, attack: 0.05, decay: 0.3 }); this.crackle(to, at + 0.15, 9, 0.7, g); }
  steam(to, at, g = 0.5, len = 0.9, f = 4200) { this.hiss(to, at, { type: 'highpass', f, end: f * 0.7, gain: 0.55 * g, attack: 0.03, decay: len }); this.hiss(to, at, { f: f * 0.5, q: 0.6, gain: 0.25 * g, attack: 0.03, decay: len * 0.7 }); }
  spin(to, at, g = 0.5, from = 40, end = 120, len = 1) { this.tone(to, at, { f: from, end, gain: 0.28 * g, attack: len * 0.35, decay: len * 0.8, type: 'sawtooth' }); this.tone(to, at, { f: from * 3.02, end: end * 3.02, gain: 0.12 * g, attack: len * 0.35, decay: len * 0.8, type: 'square' }); this.hiss(to, at, { f: from * 14, end: end * 14, q: 1.5, gain: 0.25 * g, attack: len * 0.35, decay: len * 0.8 }); }
  bell(to, at, f, g = 0.5, decay = 1.4) { for (const [r, a] of [[1, 0.4], [2, 0.25], [2.4, 0.2], [3, 0.16], [4.5, 0.08]]) this.tone(to, at, { f: f * r, gain: a * g, attack: 0.001, decay: decay / r ** 0.5 }); this.hiss(to, at, { f: f * 4, q: 1, gain: 0.12 * g, decay: 0.012 }); }

  voice(to, at, { pitch = 140, path = [1, 1.1, 0.8], len = 0.4, vowel = 'a', g = 0.5, air = 0.1, rough = 0, attack = 0.04 }) {
    const c = this.ctx, o = c.createOscillator(), a = c.createGain(), end = at + len, parts = [o, a]; o.type = 'sawtooth'; path.forEach((k, i) => { const f = pitch * k, t = at + len * i / (path.length - 1); if (i) o.frequency.linearRampToValueAtTime(f, t); else o.frequency.setValueAtTime(f, t); });
    a.gain.value = 0; a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g, at + attack); if (rough) for (let t = at + attack; t < end - 0.03; t += 0.021) a.gain.linearRampToValueAtTime(g * any(1 - rough, 1), t); else a.gain.setValueAtTime(g, Math.max(at + attack, end - len * 0.45)); a.gain.linearRampToValueAtTime(0, end);
    for (const [f, k] of VOWEL[vowel]) { const b = c.createBiquadFilter(), m = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = f / 130; m.gain.value = k * 1.4; o.connect(b).connect(m).connect(a); parts.push(b, m); } a.connect(to); this.run(o, to, at, end + 0.02, null, parts); if (air) this.hiss(to, at, { f: VOWEL[vowel][1][0] * 1.4, q: 0.8, gain: air * g, attack: attack, decay: len });
  }
  under(to, f) { const b = this.ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.5; b.connect(to); b.tail = to.tail; to.users = (to.users ?? 0) + 1; b.spent = () => { b.disconnect(); if (--to.users === 0) to.spent?.(); }; return b; }
  breath(to, at, g = 0.4, inward = true, len = 0.35) { this.hiss(to, at, { f: inward ? 1100 : 1700, end: inward ? 2300 : 800, q: 1.3, gain: g, attack: len * 0.4, decay: len * 0.8 }); }
}
