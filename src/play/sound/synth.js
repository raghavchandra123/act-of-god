export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), any = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], hz = m => 440 * 2 ** ((m - 69) / 12);

// A contact is a single take, with a short second contact for resonant objects.
// Smaller objects play faster. Gentle bumps lose the top end and ring less.
export const HARD = {
  steel:   { name: 'steel', rate: 1, seconds: 0.65, edge: 'chain' },
  iron:    { name: 'steel', rate: 0.76, seconds: 0.43, edge: 'chain' },
  brass:   { name: 'brass', rate: 0.9, seconds: 0.56, edge: 'steel' },
  stone:   { name: 'stone', rate: 1, seconds: 0.38 },
  wood:    { name: 'wood', rate: 1, seconds: 0.32 },
  glass:   { name: 'shard', rate: 1.18, seconds: 0.21 },
  crystal: { name: 'shard', rate: 0.94, seconds: 0.4, edge: 'bell' },
  ceramic: { name: 'stone', rate: 1.46, seconds: 0.17, edge: 'shard' },
  plastic: { name: 'tap', rate: 0.88, seconds: 0.13 },
  rubber:  { name: 'thud', rate: 1.35, seconds: 0.17, cutoff: 1700 }
};
export const SOFT = {
  fabric:  { name: 'cloth', rate: 1, seconds: 0.27 },
  leather: { name: 'step', rate: 0.93, seconds: 0.22 },
  fur:     { name: 'cloth', rate: 0.72, seconds: 0.22, cutoff: 1800 },
  rope:    { name: 'cloth', rate: 1.35, seconds: 0.16 },
  paper:   { name: 'paper', rate: 1, seconds: 0.28 },
  plant:   { name: 'paper', rate: 0.78, seconds: 0.33, cutoff: 5200 },
  food:    { name: 'drop', rate: 0.53, seconds: 0.16, cutoff: 1800 },
  wax:     { name: 'tap', rate: 0.66, seconds: 0.09, cutoff: 2300 },
  snow:    { name: 'snow', rate: 1, seconds: 0.39 },
  flesh:   { name: 'thud', rate: 1.1, seconds: 0.23, cutoff: 3200 }
};

const weight = mass => clamp((mass / 12) ** -0.09, 0.62, 1.42) * any(0.95, 1.05);
const sweep = (from, end) => end ? clamp((end / from) ** 0.45, 0.5, 1.7) : 1;

export class Synth {
  constructor(ctx) {
    this.ctx = ctx;
    this.sampler = new Map();
    this.live = 0;
    this.tails = new Set();
  }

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
  run(src, to, at, end, offset, parts, detune) {
    const { tail } = to;
    if (tail) { this.tails.add(tail); tail.sources.add(src); }
    if (!to.users) to.attach?.();
    this.live++; to.users = (to.users ?? 0) + 1;
    src.onended = () => {
      if (!tail || tail.sources.delete(src)) this.live--;
      if (tail && !tail.sources.size) this.tails.delete(tail);
      if (detune) {
        // A shared pitch control can have stopped before its last note.
        try { detune.disconnect(src.detune); } catch (e) { if (e.name !== 'InvalidAccessError') throw e; }
      }
      for (const p of parts) p.disconnect();
      if (--to.users === 0) to.spent?.();
    };
    src.start(at, offset);
    src.stop(end); return src;
  }

  // Offset is in source seconds, length is in playback seconds. A numeric
  // bend is the final rate relative to the start. A linear rate ramp consumes
  // the average of those rates, so even a rising sound fades before EOF.
  sample(to, at, name, gain = 1, { rate = 1, seconds = Infinity, attack = 0.001, offset = 0, cutoff, bend = 1 } = {}) {
    const buffer = this.sampler.get(name);
    if (!buffer || !(gain > 0)) return null;
    const c = this.ctx, start = Math.max(c.currentTime, at);
    const detune = bend?.connect ? bend : null;
    const first = clamp(rate, 0.25, 4), last = clamp(first * (detune || bend == null ? 1 : bend), 0.25, 4);
    offset = Math.max(0, offset);
    const len = Math.min(seconds, (buffer.duration - offset) * 2 / (first + last));
    if (!(len > 0)) return null;

    const end = start + len, src = c.createBufferSource(), amp = c.createGain(), parts = [src, amp];
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(first, start);
    if (first !== last) src.playbackRate.linearRampToValueAtTime(last, end);
    if (detune) detune.connect(src.detune);

    const rise = clamp(attack, 0.0005, len * 0.72), fade = Math.min(0.08, len * 0.26);
    amp.gain.value = 0;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + rise);
    amp.gain.setValueAtTime(gain, end - fade);
    amp.gain.linearRampToValueAtTime(0, end);
    if (cutoff && cutoff < c.sampleRate * 0.48) {
      const low = c.createBiquadFilter();
      low.type = 'lowpass'; low.frequency.value = cutoff; low.Q.value = -3;
      src.connect(low).connect(amp); parts.push(low);
    } else src.connect(amp);
    amp.connect(to);
    return this.run(src, to, start, end, offset, parts, detune);
  }

  // The event scripts describe small incidental layers by brightness, motion
  // and duration. Cut a different piece of foley for a fleck, rustle or gust.
  hiss(to, at, { f = 1000, q = 0.7, type, gain = 0.3, attack = 0.002, decay = 0.2, end }) {
    const seconds = attack + decay, bright = type === 'highpass' || f >= 3100;
    let name;
    if (q >= 7) name = f < 1250 ? 'creak' : 'scrape';
    else if (seconds < 0.085) {
      if (q >= 4 && bright) name = 'ice';
      else if (bright) name = 'key';
      else name = f < 550 ? 'step' : f < 1450 ? 'stone' : 'tap';
    } else if (seconds < 0.23 && attack < 0.02) {
      name = bright ? 'paper' : f < 700 ? 'thud' : 'cloth';
    } else if (bright) name = 'steam';
    else if (seconds > 0.85 || f < 390) name = 'wind';
    else name = end ? 'whoosh' : 'cloth';

    const rate = clamp((f / 1450) ** 0.2, 0.68, 1.38) * any(0.91, 1.08);
    const cutoff = bright ? undefined : Math.max(f, end ?? 0) * (type === 'lowpass' ? 1.5 : 3.5);
    const offset = seconds < 0.085 ? 0 : any(0, 0.035);
    return this.sample(to, at, name, gain * (q >= 4 ? 0.16 : 0.29), { seconds, rate, offset, attack, cutoff, bend: sweep(f, end) });
  }
  tone(to, at, { f = 440, end, gain = 0.2, attack = 0.002, decay = 0.4, type, bend }) {
    const seconds = attack + decay, motion = sweep(f, end);
    let name, rate;
    if (type === 'sawtooth' || type === 'square') {
      name = seconds < 0.12 ? 'creak' : 'buzz'; rate = clamp((f / 210) ** 0.4, 0.56, 1.8);
    } else if (type === 'triangle' && f < 260) {
      // Leave room for the second, lower alarm hit to pitch down.
      name = 'bell'; rate = f / 460;
    } else if (f < 260 && seconds < 0.36) {
      name = 'thud'; rate = clamp(f / 145, 0.6, 1.55);
    } else if (f < 100 || (f < 380 && end && end < 110)) {
      name = 'boom'; rate = clamp(f / 160, 0.55, 1.05);
    } else if (f < 620 && seconds < 0.15) {
      name = 'wood'; rate = clamp(f / 420, 0.66, 1.66);
    } else if (f > 2000 && motion < 0.8) {
      name = seconds < 0.2 ? 'ice' : 'steel'; rate = clamp(f / 2450, 0.8, 1.8);
    } else if (f > 1650 && seconds < 0.32) {
      // A single recorded chip already has the upper partials of a coin.
      if (to.shardAt === at) return null;
      to.shardAt = at;
      name = 'shard'; rate = clamp(f / 3100, 0.65, 1.95);
    } else if (f > 800 && motion > 1.1 && seconds > 0.4) {
      name = 'scrape'; rate = clamp(f / 1700, 0.75, 1.5);
    } else {
      name = 'bell'; rate = clamp(f / 740, 0.28, 2.65);
    }
    return this.sample(to, at, name, gain * 0.56, { rate, seconds, attack, bend: bend ?? motion });
  }

  hit(to, at, material, g = 0.6, mass = 12, strike = 1) {
    if (material === 'ice') return this.iceCrack(to, at, g * 0.7, 1);
    if (material === 'wire') return this.pluck(to, at, 190 * weight(mass), g);
    const hard = HARD[material], take = hard ?? SOFT[material] ?? SOFT.fabric;
    const rate = take.rate * weight(mass), bright = 0.2 + 0.8 * strike;
    const tick = mass < 1 && (material === 'steel' || material === 'brass');
    const cutoff = (take.cutoff ?? 14000) * bright, seconds = (tick ? 0.115 : take.seconds) * (0.5 + 0.5 * strike);
    this.sample(to, at, take.name, (hard ? 0.75 : 0.54) * g, { rate, cutoff, seconds });
    if (take.edge && !tick) this.sample(to, at + 0.006, take.edge, 0.24 * strike * g, {
      rate: rate * 1.14, seconds: seconds * 0.6, cutoff
    });
  }
  pluck(to, at, f, g = 0.6, decay = 0.8) {
    this.sample(to, at, 'cable', 0.58 * g, { rate: clamp(f / 220, 0.44, 2.1), bend: 0.94, seconds: decay });
  }
  iceCrack(to, at, g = 0.6, size = 1) {
    this.sample(to, at, 'ice', 0.84 * g, { rate: any(1.1, 1.3) / (1 + 0.19 * size), seconds: 0.16 + 0.27 * size });
    if (size > 1) this.sample(to, at + any(0.05, 0.14), 'thud', 0.31 * g, { rate: 0.65, cutoff: 850 });
  }
  shatter(to, at, material = 'glass', size = 1, g = 0.7) {
    if (material === 'ice') return this.iceCrack(to, at, g, 1 + size);
    const ceramic = material === 'ceramic', crystal = material === 'crystal';
    const rate = clamp(size ** -0.22, 0.72, 1.55) * any(0.93, 1.06);
    const name = ceramic ? 'ceramic' : crystal ? 'glass2' : pick(['glass1', 'glass2']);
    this.sample(to, at, name, 0.9 * g, { rate, seconds: 0.22 + 0.85 * size });
    this.sample(to, at + 0.045, 'scatter', 0.53 * g, {
      rate: rate * (ceramic ? 0.65 : 1), cutoff: ceramic ? 3600 : undefined, seconds: 0.16 + 0.68 * size
    });
    if (size > 0.18) this.sample(to, at + any(0.18, 0.45) * Math.sqrt(size), 'shard', 0.26 * g, { rate: any(0.85, 1.34) });
  }
  splinter(to, at, g = 0.6, mass = 12) {
    this.hit(to, at, 'wood', g, mass);
    this.sample(to, at + 0.018, 'creak', 0.48 * g, { rate: any(1.48, 1.82), seconds: 0.23 });
  }
  rip(to, at, g = 0.5, len = 0.28) {
    this.sample(to, at, 'paper', 0.57 * g, { rate: clamp(0.31 / len, 0.65, 1.75), seconds: len, bend: 1.22 });
  }
  creak(to, at, g = 0.4, f = 170, n = 11) {
    this.sample(to, at, 'creak', 0.58 * g, { rate: clamp((f / 170) ** 0.63, 0.61, 1.62) * any(0.94, 1.06), seconds: 0.06 * n, bend: 1.13 });
  }
  scrape(to, at, material, g = 0.4, len = 0.7) {
    const metal = material === 'steel' || material === 'brass';
    this.sample(to, at, 'scrape', 0.56 * g, {
      rate: metal ? any(1, 1.25) : any(0.67, 0.89), cutoff: metal ? undefined : material === 'wood' ? 1800 : 3600,
      seconds: len, attack: 0.04 * len, bend: 1.1
    });
  }
  whoosh(to, at, g = 0.4, from = 300, end = 1200, len = 0.4) {
    const long = len > 0.75;
    this.sample(to, at, long ? 'wind' : 'whoosh', 0.44 * g, {
      rate: long ? 0.86 : clamp(0.38 / len, 0.68, 1.8), bend: sweep(from, end), seconds: len, attack: 0.15 * len
    });
  }
  thud(to, at, g = 0.7, mass = 75) {
    this.sample(to, at, 'thud', 0.8 * g, { rate: clamp((mass / 75) ** -0.13, 0.58, 1.5) * any(0.95, 1.05) });
  }
  boom(to, at, power = 1) {
    this.sample(to, at, 'boom', power, { rate: any(0.87, 1.05) });
    this.sample(to, at + any(0.14, 0.25), 'crash', 0.27 * power, { rate: any(0.65, 0.83), cutoff: 3600 });
  }

  drops(to, at, n, span, g = 0.5, lo = 420, hi = 1500) {
    const count = Math.min(n, 7, 1 + Math.ceil(4 * span));
    for (let i = 0; i < count; i++) {
      const rate = clamp(Math.sqrt(any(lo, hi) / 850), 0.42, 1.62);
      this.sample(to, at + span * (i + Math.random()) / count, 'drop', any(0.19, 0.37) * g, { rate, seconds: 0.27 });
    }
  }
  splash(to, at, g = 0.6, thick = false, size = 1) {
    const rate = clamp(size ** -0.28, 0.7, 1.42) * any(0.94, 1.06);
    this.sample(to, at, 'splash', (thick ? 0.52 : 0.82) * g, {
      rate: thick ? 0.61 * rate : rate, cutoff: thick ? 1100 : undefined, seconds: thick ? 0.32 : 0.43 + 0.64 * size
    });
    if (thick) this.drops(to, at + 0.08, 3, 0.64, g, 130, 330);
    else this.drops(to, at + 0.15, 2 + Math.round(size), 0.31 + 0.5 * size, g * 0.6, 420, 1200);
  }
  zap(to, at, g = 0.6, len = 0.45) {
    this.sample(to, at, 'zap', 0.73 * g, { rate: any(0.88, 1.15), seconds: len });
    if (len > 0.55) this.sample(to, at + 0.07, 'buzz', 0.21 * g, { seconds: len - 0.07, attack: 0.04, bend: 0.79 });
  }
  crackle(to, at, n, span, g = 0.5) {
    const count = Math.min(3, Math.ceil(n / 8));
    for (let i = 0; i < count; i++) {
      this.sample(to, at + span * i / count, 'flame', 0.36 * g, {
        rate: any(1.1, 1.5), seconds: span / count + 0.04, offset: any(0, 0.17), attack: 0.012
      });
    }
  }
  flare(to, at, g = 0.6) {
    this.sample(to, at, 'whoosh', 0.38 * g, { rate: any(0.64, 0.82), attack: 0.05 });
    this.sample(to, at + 0.075, 'flame', 0.55 * g, { rate: any(0.84, 1.07), seconds: 0.95, attack: 0.05 });
  }
  steam(to, at, g = 0.5, len = 0.9, f = 4200) {
    this.sample(to, at, 'steam', 0.5 * g, { rate: clamp(Math.sqrt(f / 4200), 0.63, 1.34), seconds: len, attack: 0.023, bend: 0.8 });
  }
  spin(to, at, g = 0.5, from = 40, end = 120, len = 1) {
    this.sample(to, at, 'ratchet', 0.44 * g, { rate: clamp(from / 92, 0.45, 1.4), seconds: len, attack: len * 0.14, bend: clamp(end / from, 0.34, 2.8) });
  }
  bell(to, at, f, g = 0.5, decay = 1.4) {
    this.sample(to, at, 'bell', 0.58 * g, { rate: clamp(f / 880, 0.32, 2.65), seconds: decay });
  }

  voice(to, at, { pitch = 140, path = [1, 1.1, 0.8], len = 0.4, vowel = 'a', g = 0.5, air = 0.1, rough = 0, attack = 0.04 }) {
    const open = vowel === 'a' || vowel === 'e' || vowel === 'i';
    const startled = (open && pitch > 235 && rough < 0.65) || air > 0.45;
    // During a quick exchange, cut the next syllable from a different
    // part of a breath. Keep the history local to this event's audio bus.
    const last = to.lastVoice, quick = last && at - last.end < 0.38;
    let name = startled ? 'gasp' : 'grunt';
    if (quick && name === last.name) name = pick(['inhale', 'exhale']);
    to.lastVoice = { name, end: at + len };
    const rate = clamp((pitch / (startled ? 330 : 160)) ** 0.34, 0.73, 1.46) * any(0.92, 1.08);
    const bend = clamp((path.at(-1) / path[0]) ** 0.4, 0.77, 1.21);
    // Keep the peak of the take inside a brief yelp or a clipped syllable.
    const peak = name === 'grunt' ? 0.18 : 0.15;
    const offset = Math.max(quick ? any(0.04, 0.11) : 0, peak - len * rate * 0.48);
    this.sample(to, at, name, g * (quick ? 0.57 : 0.74), {
      rate, bend, seconds: len, attack: attack * 0.45, offset, cutoff: open ? undefined : 2800
    });
  }
  under(to, f) {
    const b = this.ctx.createBiquadFilter();
    b.type = 'lowpass'; b.frequency.value = f; b.Q.value = -3; b.tail = to.tail;
    // Register only once a sample is ready to use this branch.
    b.attach = () => { b.connect(to); to.users = (to.users ?? 0) + 1; };
    b.spent = () => { b.disconnect(); if (--to.users === 0) to.spent?.(); };
    return b;
  }
  breath(to, at, g = 0.4, inward = true, len = 0.35) {
    this.sample(to, at, inward ? 'inhale' : 'exhale', g * 0.52, {
      rate: clamp(0.48 / len, 0.78, 1.38) * any(0.96, 1.04), seconds: len, attack: len * 0.06
    });
  }
}
