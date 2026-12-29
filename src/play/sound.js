import { Synth, clamp, any } from './sound/synth.js';
import { mechanism } from './sound/impacts.js';
import { preload, loadSounds } from './sound/bank.js';
import { menuTap } from './sound/click.js';
import { Life } from './sound/life.js';
import { lullFor } from './sound/perils.js';
import { HEARD, LEVEL, SILENT, CLOSE, VITAL, CUES, ECHO, FACADE, sideRow, anything, fired } from './sound/events.js';

const LIFTS = 1.2, FAR = 105, WET = 0.55, fade = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, middle = r => ({ x: (r.min.x + r.max.x) / 2, y: r.min.y + 1.5, z: (r.min.z + r.max.z) / 2 });

// Trace the direct sound path to the facade. Feather the edges of the opening
// so panning across a mullion doesn't abruptly switch the filter.
function opening(world, room, eye, at) {
  if (!room || !eye || !at || !world?.draughts?.length || eye.z <= at.z) return 0;
  let clear = 0;
  for (const p of world.built.panes) {
    if (!p.broken || p.room !== room || p.z < at.z || p.z > eye.z) continue;
    const k = (p.z - at.z) / (eye.z - at.z), x = at.x + (eye.x - at.x) * k, y = at.y + (eye.y - at.y) * k;
    const edge = Math.min(x - p.x0, p.x1 - x, y - p.y0, p.y1 - y);
    clear = Math.max(clear, fade(-0.6, 0.25, edge));
  }
  return clear;
}

export class Sound {
  constructor() { preload(); this.ctx = null; this.volume = 0.8; this.view = null; this.world = null; this.rate = 1; this.nextAim = 0; this.ringing = 0; this.lifted = new WeakMap(); }

  start() {
    if (this.ctx) return void this.ctx.resume();
    const c = (this.ctx = new AudioContext()), limit = c.createDynamicsCompressor(), half = c.createGain(), clip = c.createWaveShaper(); this.synth = new Synth(c); this.out = c.createGain(); this.out.gain.value = this.volume;
    limit.threshold.value = -10; limit.knee.value = 12; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.18; half.gain.value = 0.5;
    // A shot into breaking glass can peak above full scale between samples
    // even when the compressor catches the sustained part. Keep the quiet
    // half of the signal linear and gently round off the loudest attacks.
    const knee = 0.5, head = 0.2;
    clip.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = (i / 1024 - 1) * 2, a = Math.abs(x);
      return a <= knee ? x : Math.sign(x) * (knee + head * Math.tanh((a - knee) / head));
    });
    this.out.connect(limit).connect(half).connect(clip).connect(c.destination);
    this.valley = c.createConvolver(); this.valley.buffer = this.impulse();
    this.wet = c.createGain(); this.wet.gain.value = WET;
    this.valley.connect(this.wet).connect(this.out);
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume()));
    this.buffers = this.synth.sampler; this.last = new Map(); this.crush = { n: 0, at: 0 }; this.life = new Life(this); this.ready = loadSounds(this);
    if (!this.buffers.has('tap')) this.buffers.set('tap', menuTap(c));
  }
  resetReverb() {
    // Stop old echoes without rebuilding the convolver on the main thread.
    // The direct path stays open for the first shot of the next case.
    const t = this.ctx.currentTime, gain = this.wet.gain;
    const until = this.synth.tails.size ? t + 0.025 + this.valley.buffer.duration : this.ringing;
    if (until <= t) return;
    const level = gain.value;
    gain.cancelScheduledValues(t); gain.setValueAtTime(level, t);
    gain.linearRampToValueAtTime(0, t + 0.045);
    gain.setTargetAtTime(WET, Math.max(t + 0.045, until), 0.12);
  }
  // Reflections off the facade, terrace and far ridge. Spread each tap
  // across both channels. The recorded rifle tail has its own landscape.
  impulse() {
    const c = this.ctx, rate = c.sampleRate;
    const buffer = c.createBuffer(2, Math.round(rate * 2.45), rate);
    const paths = [[0.034, 0.33], [0.074, 0.26], [0.141, 0.2], [0.36, 0.15], [0.77, 0.072], [1.21, 0.04]];
    for (let ch = 0; ch < 2; ch++) {
      const dst = buffer.getChannelData(ch);
      for (const [delay, gain] of paths) {
        const start = Math.round(rate * (delay + ch * 0.004));
        let state = (start + 1) * (ch + 17), low = 0;
        const falloff = Math.exp(-1 / (rate * (0.04 + delay * 0.12)));
        for (let i = start, amp = gain; i < dst.length && amp > 0.0001; i++, amp *= falloff) {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          low += (state / 2147483648 - 1 - low) * 0.22;
          dst[i] += low * amp;
        }
      }
    }
    return buffer;
  }

  get scoped() { const v = this.view; return v ? v.k * Math.min(1, 0.5 + v.zoom / 16) : 0; }
  hear(at, indoors, room) {
    const v = this.view, slow = this.rate > 0 && this.rate < 0.5 ? 0.5 : 1; let pan = 0, near = 1, d = FAR;
    if (v && at) { const c = v.camera, dx = at.x - c.position.x, dy = at.y - c.position.y, dz = at.z - c.position.z, flat = Math.hypot(dx, dz), half = c.fov * Math.PI / 360, side = Math.atan2(dx, -dz) + Math.atan2(-v.dir.x, -v.dir.z), up = Math.atan2(dy, flat) - Math.asin(clamp(v.dir.y, -1, 1)); d = Math.hypot(flat, dy); near = 1 - fade(half * 0.8, half + 0.07, Math.hypot(side, up)); pan = 0.9 * Math.sin(clamp(side / Math.max(Math.atan(Math.tan(half) * c.aspect), 0.12), -1, 1) * Math.PI / 2); }
    const focus = this.scoped * near, open = indoors ? opening(this.world, room, v?.camera.position, at) : 1;
    const dull = 1900 + 3100 * open, clear = 10000 + 6000 * open;
    return { pan, focus, cutoff: dull * (clear / dull) ** focus * slow, gain: clamp(FAR / d, 0.6, 1.7) * (0.85 + 0.2 * open) * (1 + 1.6 * focus) };
  }
  mark(view) { const p = view.camera.position, d = view.dir, k = (-5 - p.z) / d.z; return { x: p.x + d.x * k, y: p.y + d.y * k, z: -5 }; }
  focusOn(world, view) { const r = world?.roomAt(this.mark(view)); return this.scoped * (r && !r.outdoors ? 1 : 0.35); }

  spot(ear, { echo = 0.08, thin = 0, at = null, indoors, room } = {}) {
    const c = this.ctx, input = this.synth.transient(), low = c.createBiquadFilter(), level = c.createGain(), pan = c.createStereoPanner(), send = c.createGain(), all = [input, low, level, pan, send]; low.type = 'lowpass'; low.Q.value = -3; low.frequency.value = ear.cutoff; level.gain.value = ear.gain; pan.pan.value = ear.pan; send.gain.value = echo;
    if (thin) { const high = c.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = thin; all.push(high); input.connect(high).connect(low); } else input.connect(low); low.connect(level).connect(pan).connect(this.out); level.connect(send).connect(this.valley);
    const close = () => { for (const n of all) n.disconnect(); }; input.spent = close;
    const aim = (e, t) => { low.frequency.setTargetAtTime(e.cutoff, t, 0.12); pan.pan.setTargetAtTime(e.pan, t, 0.12); };
    // Track the point where it happened even when the player swings the scope
    // elsewhere before a delayed impact. Loops have their own gain automation.
    if (at) input.tail.aim = t => {
      const e = this.hear(at, indoors, room);
      aim(e, t); level.gain.setTargetAtTime(e.gain, t, 0.12);
    };
    return { in: input, close, aim };
  }

  enter(world) {
    if (!this.ctx || world === this.world) return;
    if (this.world) this.resetReverb();
    this.synth.clearTails(); this.life.clear(); this.last.clear(); this.crush = { n: 0, at: 0 };
    this.world = world; this.nextAim = this.ringing = 0;
  }
  update({ view, world, music = true, wind = 0.4, rate = 1, muted = false }) {
    this.view = view; this.rate = rate; const c = this.ctx; if (!c) return; this.enter(world);
    if (this.synth.tails.size) this.ringing = c.currentTime + this.valley.buffer.duration;
    if (c.currentTime >= this.nextAim) {
      this.nextAim = c.currentTime + 0.05;
      for (const tail of this.synth.tails) tail.aim?.(c.currentTime);
    }
    this.out.gain.setTargetAtTime(muted ? 0 : this.volume, c.currentTime, 0.1); this.life.update(world, view, { wind, rate, music }); this.arms(world);
  }
  arms(w) { for (const a of w?.armed ?? []) { const g = a.wields; if (!g || g.at === null || g.at - w.time > LIFTS || w.time >= g.at || this.lifted.get(g) === g.at) continue; this.lifted.set(g, g.at); this.event({ kind: 'raises', thing: g.thing, part: g.part, armed: g.kind, who: a, with: g.on, at: a.pos, room: a.room, loud: 0.5, cause: null }); } }

  dry() {
    const bus = this.synth.transient(); bus.connect(this.out);
    bus.spent = () => bus.disconnect();
    return bus;
  }
  event(e) {
    const c = this.ctx; if (!c) return; const { kind, room } = e, k = this.synth, t = c.currentTime; this.life.heard(e, this.world); if (kind === 'gadget') fired(k, this.dry(), t, e.gadget); const play = HEARD[kind] ?? (e.loud >= 0.25 ? anything : null); if (!play || SILENT.has(kind) || sideRow(e)) return;
    const at = e.at ?? (room && middle(room)), indoors = !FACADE.has(kind) && (room ? !room.outdoors : !!at && at.z < 0), ear = this.hear(at, indoors, room); if (CLOSE.has(kind) && ear.focus < 0.3) return;
    const id = `${kind}:${e.thing?.id ?? ''}:${e.who?.id ?? ''}`, bunch = this.last.get(kind); if (bunch && CUES.has(kind) && t - bunch.at < 1) return; if (t - (this.last.get(id) ?? -9) < 0.09) return; this.last.set(id, t); if (bunch && t - bunch.at < 0.1) { if (++bunch.n > 3) return; } else this.last.set(kind, { at: t, n: 1 }); if (k.live > (VITAL.has(kind) ? 420 : 170)) return;
    const lull = lullFor(e); if (lull) this.life.lull(lull);
    const m = this.crush; m.n = m.n * Math.exp((m.at - t) / 0.15) + 1; m.at = t;
    const s = this.spot(ear, { at, room, indoors, echo: ECHO[kind] ?? (room && !room.outdoors ? 0.05 : 0.25) });
    const gain = clamp(0.3 + 0.55 * e.loud, 0.3, 1.25) * 10 ** ((LEVEL[kind] ?? 0) / 20) * (this.rate > 2 ? 0.6 : 1) / Math.sqrt(Math.max(1, m.n * 0.5));
    play(k, s.in, t + (kind === 'shot' || e.cause?.kind === 'shot' ? 0.09 : 0.005), e, gain, kind === 'pane_breaks' ? this.world : undefined);
    if (!s.in.users) s.close();
  }
  // Only queue direct player feedback briefly on a cold cache. Never
  // replay an old case, or a backlog of events, after loading finishes.
  direct(name, play) {
    if (!this.ctx) return;
    if (this.buffers.has(name)) return play();
    const world = this.world, at = this.ctx.currentTime;
    this.actionReady?.then(loaded => {
      if (loaded && this.world === world && this.ctx.currentTime - at < 0.18) play();
    });
  }
  shatter(material = 'glass', size = 1, delay = 0) {
    this.direct('glass1', () => {
      const bus = this.spot(this.hear(null, false)).in;
      this.synth.shatter(bus, this.ctx.currentTime + delay, material, size, 0.5);
      if (!bus.users) bus.spent();
    });
  }

  crack(reload) {
    this.direct('rifle1', () => {
      const k = this.synth, t = this.ctx.currentTime, bus = this.dry();
      this.secondTake = !this.secondTake;
      k.sample(bus, t, this.secondTake ? 'rifle1' : 'rifle2', 0.76, { rate: any(0.92, 1.02) });
      k.sample(bus, t + 0.002, 'valley', 0.94, { rate: any(0.84, 0.93) });
      const action = this.spot({ pan: 0.26, cutoff: 14500, gain: 1 }, { echo: 0.025 });
      mechanism(k, action.in, t, reload);
    });
  }
  breath(on) {
    this.direct('inhale', () => this.synth.sample(this.dry(), this.ctx.currentTime,
      on ? 'inhale' : 'exhale', 0.23, { rate: any(0.9, 1.09) }));
  }
  tap() {
    // Muting from the pause menu takes effect before the next mix update.
    if (this.ctx && this.volume > 0)
      this.synth.sample(this.out, this.ctx.currentTime, 'tap', 0.15, { rate: any(0.93, 1.08) });
  }
  key() { this.direct('key', () => this.synth.sample(this.out, this.ctx.currentTime, 'key', 0.12, { rate: any(0.95, 1.09) })); }
  stamp() { this.direct('stamp', () => this.synth.sample(this.out, this.ctx.currentTime + 0.13, 'stamp', 0.51)); }
}
