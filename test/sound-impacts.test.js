import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../src/play/sound.js';
import { Synth } from '../src/play/sound/synth.js';
import { Life } from '../src/play/sound/life.js';
import { crash, paneBreaks, mechanism } from '../src/play/sound/impacts.js';
import { cycleScale, EJECT, LAND } from '../src/world/perch.js';
import { at, hotel } from './bench.js';

const capture = (play, live = 0) => {
  const k = Object.create(Synth.prototype), samples = [];
  k.live = live;
  k.sample = (_, t, name, gain, params) => samples.push({ t, name, gain, ...params });
  play(k); return samples;
};

test('a glancing collision excites fewer upper frequencies while a slow, heavy load still thumps', () => {
  const hit = (kg, speed) => {
    const body = { role: 'body', material: 'steel' }, thing = { def: { mass: kg, parts: [body] }, parts: { body } };
    return capture(k => crash(k, null, 0, { thing, energy: 0.5 * kg * speed ** 2 }, 1));
  };
  const slow = hit(40, 1), hard = hit(40, 8), heavy = hit(400, 1);
  assert.deepEqual(slow.map(s => s.name), ['steel', 'chain', 'thud']);
  assert.ok(slow[0].cutoff < hard[0].cutoff * 0.65);
  assert.ok(slow[1].gain < hard[1].gain / 4);
  assert.ok(slow[1].seconds < hard[1].seconds);
  assert.ok(heavy[2].gain > slow[2].gain);
  assert.equal(hard.length, slow.length);
});

test('glass from an upstairs pane takes longer to reach the terrace than the room floor', () => {
  const pane = { index: 0, x0: -1, x1: 1, y0: 5.1, y1: 8.6 };
  const world = { built: { panes: [pane] }, roomAt: () => ({ min: { y: 0 } }) };
  const start = 3, play = (dir, live) => capture(k => paneBreaks(k, null, start, {
    pane: 0, dir, speed: 7, at: at(0, 6.2, 0), room: { min: { y: 5 } }
  }, 1, world), live);
  const inside = play(-1), out = play(1), busy = play(1, 180);
  for (const mix of [inside, out, busy]) {
    assert.match(mix[0].name, /^glass[12]$/); assert.equal(mix[0].t, start);
    assert.equal(mix[1].name, 'scatter'); assert.ok(mix[1].gain < mix[0].gain);
  }
  assert.ok(inside[1].t > start && inside[1].t < start + 0.6);
  assert.ok(out[1].t > start + 1 && busy[1].t > start + 1); assert.ok(out[1].gain < inside[1].gain);
  assert.equal(busy.length, 2);
  for (const mix of [inside, out]) {
    const [hit, rebound] = mix.filter(s => s.name === 'shard');
    assert.ok(hit.t > mix[1].t && rebound.t > hit.t);
    assert.equal(rebound.rate, hit.rate); assert.ok(rebound.gain < hit.gain);
    assert.ok(mix.length <= 5);
  }
});

test('a faster bolt ejects sooner but brass spends the same time in the air', () => {
  for (const reload of [0.9, 0.6]) {
    const start = 2, eject = start + EJECT * cycleScale(reload);
    const action = capture(k => mechanism(k, null, start, reload));
    assert.deepEqual(action.map(s => s.name), ['open', 'close', 'brass']);
    const [open, close, brass] = action;
    assert.ok(start < open.t && open.t < eject && eject < close.t);
    assert.ok(Math.abs(open.t + 0.16 / open.rate - eject) < 0.001);
    assert.ok(Math.abs(close.t + 0.2 / close.rate - start - 0.81 * cycleScale(reload)) < 0.001);
    assert.equal(brass.t, eject + LAND); assert.ok(brass.gain < open.gain);
  }
});

// Minimal scheduled source and AudioParam stand-ins. Fire onended manually so
// the next world's first event can start before the old fade has finished.
function audio() {
  const ctx = { currentTime: 0, sampleRate: 8000 };
  const node = () => {
    const n = { connect(to) { return to; }, disconnect() { this.gone = true; }, start(t) { this.begins = t; }, stop(t) { this.ends = t; } };
    for (const key of ['gain', 'pan', 'frequency', 'Q', 'playbackRate']) n[key] = {
      setTargetAtTime(v, at, lag) { Object.assign(this, { value: v, at, lag }); }, cancelScheduledValues() {},
      setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v, at) { this.ramp = { v, at }; }, exponentialRampToValueAtTime() {}
    };
    return n;
  };
  for (const name of ['Gain', 'StereoPanner', 'BiquadFilter', 'BufferSource']) ctx['create' + name] = node;
  const synth = new Synth(ctx), s = Object.assign(new Sound(), { ctx, synth, out: node(), valley: node(), last: new Map(), buffers: synth.sampler });
  for (const name of ['rifle1', 'rifle2', 'valley', 'open', 'close', 'brass', 'glass1', 'glass2', 'scatter', 'shard']) {
    s.buffers.set(name, { name, duration: 2 });
  }
  s.wet = node(); s.wet.gain.value = 0.55; s.valley.buffer = { duration: 3.6 }; s.life = new Life(s); return s;
}

test('a retry fades delayed effects, restores wind, and releases voice slots before old onended callbacks', () => {
  const cold = new Sound(); cold.enter({}); assert.equal(cold.ctx, null);
  const s = audio(), world = {}, next = {};
  s.enter(world); s.crack(); s.life.lull(4);
  const nested = s.synth.under(s.dry(), 600);
  s.synth.sample(nested, 3, 'shard'); s.crush.n = 41;
  const old = [...s.synth.tails], voices = old.flatMap(b => [...b.sources]);
  for (const name of ['open', 'close', 'brass']) assert.ok(voices.some(o => o.buffer?.name === name));
  assert.ok(voices.some(o => o.begins > 2)); assert.equal(s.synth.live, voices.length);
  s.enter(world); assert.equal(s.synth.live, voices.length);
  const { wet, valley } = s;
  s.ctx.currentTime = 0.1; s.enter(next);
  assert.equal(s.valley, valley); assert.equal(s.wet, wet);
  assert.equal(wet.gain.ramp.v, 0); assert.ok(wet.gain.ramp.at > 0.1 && wet.gain.ramp.at <= 0.15);
  assert.equal(wet.gain.value, 0.55); assert.ok(wet.gain.at >= 0.1 + valley.buffer.duration);
  assert.ok(old.every(b => b.gain.value === 0 && b.gain.lag > 0));
  assert.ok(voices.every(o => o.ends < 0.14)); assert.equal(s.synth.live, 0);
  assert.equal(s.life.lulled, 0); assert.equal(s.life.gale.gain.value, 1); assert.equal(s.crush.n, 0);
  s.crack(0.6); const count = s.synth.live; assert.ok(count > 0);
  for (const src of voices) src.onended();
  assert.equal(s.synth.live, count); assert.ok(nested.gone);
  for (const tail of s.synth.tails) for (const src of tail.sources) src.onended();
  assert.equal(s.synth.live, 0); assert.equal(s.synth.tails.size, 0);
});

test('an already-running machine winds up and down without stopping its loop', t => {
  const s = audio(), w = hotel(); t.after(() => w.physics.free());
  const gun = w.add('snow_cannon', at(2, 0, 9)); gun.on = true;
  const view = { camera: { position: at(2, 10, 103), aspect: 1.78, fov: 34 }, dir: at(0, 0, -1), zoom: 1, k: 0 };
  s.buffers.set('motor', { duration: 8 });
  const tick = () => { s.ctx.currentTime += 0.12; s.update({ view, world: w }); return s.life.on.get('e' + gun.id).source; };
  const motor = tick(), normal = motor.playbackRate.value;
  gun.runaway = true; assert.equal(tick(), motor);
  assert.ok(Math.abs(motor.playbackRate.value / normal - 1.35) < 1e-6); assert.ok(motor.playbackRate.lag > 0);
  gun.runaway = false; assert.equal(tick(), motor); assert.equal(motor.playbackRate.value, normal);
});

test('delayed glass stays at the impact point when the scope turns away and releases its panner after the rebound', t => {
  const s = audio(), world = hotel(); t.after(() => world.physics.free());
  const view = { camera: { position: at(0, 10, 103), aspect: 1.78, fov: 5 }, dir: at(0, 0, -1), zoom: 7, k: 1 };
  s.update({ view, world }); const pan = s.ctx.createStereoPanner();
  s.ctx.createStereoPanner = () => pan;
  s.event({ kind: 'pane_breaks', dir: 1, at: at(0, 10, 0), loud: 1, room: world.rooms.get('terrace') });
  assert.equal(pan.pan.value, 0); const initial = s.synth.live;
  const [pane] = s.synth.tails, layers = [...pane.sources].sort((a, b) => a.begins - b.begins);
  assert.equal(layers.at(-1).buffer.name, 'shard');
  view.dir = at(0.4, 0, -Math.sqrt(0.84)); s.ctx.currentTime += 0.12; s.update({ view, world });
  assert.ok(pan.pan.value < -0.8); assert.ok(pan.pan.lag > 0); assert.equal(s.synth.live, initial);
  for (const layer of layers.slice(0, -1)) layer.onended();
  assert.ok(!pan.gone); layers.at(-1).onended();
  assert.ok(pan.gone); assert.ok(!s.synth.tails.has(pane));
});
