import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { fire } from '../src/sim/gadgets.js';
import { World } from '../src/sim/world.js';
import { action, details, hotel, lounge } from '../src/play/sound/takes.js';
import { cut } from '../src/play/sound/bank.js';
import { HEARD, SILENT, DIES, VERBS } from '../src/play/sound/events.js';
import { OBJECTS } from '../src/play/sound/objects.js';
import { Sound } from '../src/play/sound.js';
import { SETS } from '../src/play/sound/life.js';
import { SLIPS } from '../src/play/sound/shared.js';
import { FALLS, PROPS } from '../src/actors/props.js';
import { at as spot, doing, gadget, lab, who as guest } from './bench.js';

const sane = (v, at) => { if (!Number.isFinite(v) || !Number.isFinite(at) || at < 0) throw new Error(`bad automation ${v} at ${at}`); };
class Param { constructor(v = 0) { this.value = v; } setValueAtTime(v, t) { sane(v, t); this.before ??= [this.value, v]; this.value = v; } linearRampToValueAtTime(v, t) { sane(v, t); this.value = v; } exponentialRampToValueAtTime(v, t) { sane(v, t); if (v <= 0) throw new Error('ramp to nothing'); this.value = v; } setTargetAtTime(v, t, k) { sane(v, t); sane(k, 0); this.value = v; } cancelScheduledValues() {} }
class Node {
  constructor(ctx) { this.ctx = ctx; this.to = new Set(); for (const p of ['gain', 'frequency', 'Q', 'detune', 'pan', 'offset', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) this[p] = new Param(1); ctx.nodes.add(this); }
  connect(n) { if (!n) throw new Error('connected to nothing'); this.to.add(n); return n; } disconnect() { this.to.clear(); this.ctx.nodes.delete(this); }
  start(at = 0) { sane(at, 0); this.began = at; this.ctx.running.add(this); this.ctx.started++; } stop(at) { sane(at, 0); this.end = at; }
}
class FakeContext {
  constructor() { FakeContext.last = this; this.sampleRate = 8000; this.currentTime = 0; this.nodes = new Set(); this.running = new Set(); this.started = 0; this.destination = new Node(this); for (const k of ['Gain', 'BiquadFilter', 'BufferSource', 'StereoPanner', 'Convolver', 'DynamicsCompressor', 'WaveShaper']) this[`create${k}`] = () => new Node(this); }
  createBuffer(c, n, r) { const d = new Float32Array(n); return { duration: n / r, getChannelData: () => d, copyToChannel() {} }; } resume() { this.asleep = false; } suspend() { this.asleep = true; }
  advance(s) { this.currentTime += s; for (const n of [...this.running]) if (n.end <= this.currentTime) { this.running.delete(n); n.onended?.(); } }
}
globalThis.AudioContext = FakeContext; const page = new EventTarget(); page.hidden = false; globalThis.document = page;
const banks = [action, details, hotel, lounge];
globalThis.fetch = async url => {
  const bank = banks.find(b => b.url.href === url.href);
  assert.ok(bank, 'unknown bank ' + url);
  return { ok: true, arrayBuffer: async () => bank };
};
FakeContext.prototype.decodeAudioData = async function (bank) {
  const [offset, duration] = Object.values(bank.clips).at(-1);
  return { sampleRate: this.sampleRate, getChannelData: () => new Float32Array(Math.ceil((offset + duration + 0.05) * this.sampleRate)) };
};

const eye = { x: -2, y: 12, z: 103 }, look = (at, zoom = 1) => { const d = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z }, l = Math.hypot(d.x, d.y, d.z); return { k: zoom > 1 ? 1 : 0, zoom, dir: { x: d.x / l, y: d.y / l, z: d.z / l }, camera: { position: eye, aspect: 1.78, fov: 2 * Math.atan(Math.tan(34 * Math.PI / 360) / zoom) * 180 / Math.PI } }; };
const begin = async () => { const s = new Sound(); s.start(); assert.ok((await s.ready).every(Boolean)); return [s, s.ctx]; }, tick = (s, w, seconds, view = look({ x: 3, y: 2, z: -5 }), more = {}) => { for (let t = 0; t < seconds; t += 1 / 30) { w.step(); w.step(); s.update({ view, world: w, wind: 0.4, rate: 1, ...more }); for (w.told ??= 0; w.told < w.events.length; w.told++) s.event(w.events[w.told]); s.ctx.advance(1 / 30); } };
const kinds = () => { const src = fs.readdirSync(new URL('../src/sim/', import.meta.url)).map(f => fs.readFileSync(new URL(`../src/sim/${f}`, import.meta.url), 'utf8')).join('\n'), out = new Set(['fall']); for (const x of src.matchAll(/emit\(([^{]*?), \{/g)) for (const y of x[1].matchAll(/'([a-z_]+)'/g)) out.add(y[1]); return [...out]; };

test('every kind of event the hotel can produce makes a sound of its own', async () => {
  const [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7)), t = [...w.things.values()].find(t => t.type === 'chandelier'), other = w.people.find(p => p !== target), all = [...new Set([...kinds(), ...Object.keys(OBJECTS), 'pane_breaks', 'draught', 'dazzled', 'wary', 'snowed', 'hat_off', 'hem_torn', 'coat_burns', 'doused', 'trails', 'hooked', 'pulled_off', 'dunked', 'lured', 'alarmed', 'raises'])]; assert.ok(all.length > 100); s.update({ view: look(t.pos, 8), world: w });
  for (const kind of all) {
    if (SILENT.has(kind)) continue;
    assert.ok(HEARD[kind], kind + ' has no sound of its own');
    for (const thing of kind === 'uses' ? [t] : [t, null]) {
      const playback = recordEvent(s, {
        kind, thing, at: t.pos, room: t.room, who: target, with: other, how: 'crushed', what: 'cork',
        mood: 'wary', animal: 'dog', gadget: 'match', fluid: 'water', loud: 0.6, cause: null,
        ...(thing && { part: 'frame', verb: 'eat' })
      });
      assert.ok(playback.clips.length, kind + (thing ? ' is silent' : ' is silent without an object'));
      c.advance(9);
    }
  }
  for (const kind of ['dark', 'lights_on']) { const was = c.started; s.event({ kind, thing: null, at: null, room: null, loud: 0, cause: null }); assert.ok(c.started > was, `${kind} is silent when the whole hotel loses power`); c.advance(9); }
  for (const [kind, animals] of Object.entries({ spooked: ['dog', 'horses', 'crows', 'bees', 'eel'], strains: ['dog', 'horses'] })) for (const animal of animals) { const was = c.started; s.event({ kind, thing: null, animal, at: { x: 3, y: 1, z: -5 }, room: t.room, loud: 0.25, cause: null }); assert.ok(c.started > was, `a frightened ${animal} is silent`); c.advance(9); }
  assert.ok([...SILENT.values()].every(why => why.length > 5)); { const was = c.started; s.event({ kind: 'frosted', thing: t, at: t.pos, room: t.room, loud: 0.2, cause: null }); assert.ok(c.started > was, 'frost on an object with nobody near it'); c.advance(9); }
  const own = Object.values(HEARD).map(String); assert.equal(new Set(own).size, own.length, 'two events share one sound');
});

// Capture the source that actually starts, including the material and the
// timestamp selected by the event. Keep intentional silences visible.
function recordEvent(s, e, play = s.event.bind(s)) {
  const { synth, ctx } = s, calls = [], old = new Set(ctx.running);
  const methods = ['sample', 'hit', 'thud', 'splash'];
  for (const method of methods) {
    const original = synth[method];
    synth[method] = function (to, at, ...args) {
      const result = original.call(this, to, at, ...args);
      if (method === 'sample') {
        assert.ok(this.sampler.has(args[0]), e.kind + ' requested missing clip ' + args[0]);
        if (!result) return result;
        assert.equal(result.buffer, this.sampler.get(args[0]));
        assert.ok(ctx.running.has(result), e.kind + ' did not start ' + args[0]);
      }
      calls.push([method, at - ctx.currentTime, ...args]);
      return result;
    };
  }
  try {
    play(e);
  } finally {
    for (const method of methods) delete synth[method];
  }
  const sources = [...ctx.running].filter(node => !old.has(node));
  const clips = calls.filter(([method]) => method === 'sample').sort((a, b) => a[1] - b[1]);
  assert.equal(clips.length, sources.length, e.kind + ' bypassed the sampler');
  return {
    e, calls, clips, names: clips.map(row => row[2]), time: s.world?.time,
    ends: Math.max(0, ...sources.map(n => n.end - ctx.currentTime))
  };
}

function listen(s, kind) {
  const event = s.event.bind(s), seen = [];
  s.event = e => {
    if (e.kind !== kind) return event(e);
    seen.push(recordEvent(s, e, event));
  };
  return seen;
}

test('the telephone, desk bell, weathervane and piano use their own recordings', async t => {
  const [s, c] = await begin(), w = lab(), at = spot(0, 1, 0);
  t.after(() => w.physics.free());
  s.view = look(at, 8);
  for (const [type, clip] of Object.entries({
    telephone: 'phone', reception_bell: 'bell', weathervane: 'gong', grand_piano: 'piano'
  })) {
    const thing = w.add(type, at);
    const part = Object.keys(thing.parts).find(key => thing.parts[key].role === 'chime');
    assert.ok(part, type);
    const impact = recordEvent(s, { kind: 'ping', thing, part, at, room: thing.room, loud: 0.6, cause: null });
    assert.ok(impact.names.includes(clip), type + ' played ' + impact.names.join(', '));
    c.advance(9);
  }
});

test('a strained fitting slows, settles on its support and a near miss ends with an exhale', async () => {
  const [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7));
  const thing = [...w.things.values()].find(t => t.type === 'chandelier');
  const under = w.add('grand_piano', { x: 3, y: 1, z: -5 });
  s.view = look(thing.pos, 8);
  const play = e => {
    c.advance(9);
    return recordEvent(s, { thing, at: thing.pos, room: thing.room, loud: 0, cause: { kind: 'shot' }, ...e });
  };
  const held = play({ kind: 'held', part: 'ceiling hook', by: { what: 'part', name: 'chain', count: 2 } });
  const strain = held.clips.filter(row => row[2] === 'creak');
  assert.equal(strain.length, 1);
  assert.ok(strain[0][4].bend < 1 && strain[0][4].seconds > 0.7);
  const hits = held.calls.filter(row => row[0] === 'hit');
  assert.equal(hits.length, 1);
  assert.ok(Math.abs(hits[0][1] - strain[0][1] - strain[0][4].seconds) < 0.01);
  assert.ok(!held.names.some(name => ['grunt', 'gasp', 'fallCry'].includes(name)));
  const piano = play({ kind: 'held', by: { what: 'thing', thing: under } });
  assert.equal(piano.calls.find(row => row[0] === 'hit')[2], 'wood');
  const close = play({ kind: 'missed_by', who: target, distance: 0.8 });
  assert.deepEqual(close.names, ['whoosh', 'thud', 'exhale']);
  assert.ok(close.clips[1][4].cutoff <= 1000 && close.clips[2][1] > close.clips[1][1] + 0.2);
  assert.ok(!close.calls.some(row => row[0] === 'hit'));
  const far = play({ kind: 'missed_by', who: target, distance: 3.2 });
  assert.ok(far.clips[0][3] < close.clips[0][3]);
});

test('no sound can slip out at full strength just before its own start', async () => {
  const [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7)), thing = [...w.things.values()].find(t => t.type === 'chandelier'); s.view = look(thing.pos, 8); let n = 0;
  for (const kind of ['shatter', 'spark', 'short', 'hurt', 'spill', 'ignite', 'ice_cracks']) { const old = new Set(c.nodes); s.event({ kind, thing, part: 'frame', at: thing.pos, room: thing.room, who: target, fluid: 'water', loud: 0.6, cause: null }); for (const node of c.nodes) { const { gain } = node; if (old.has(node) || gain.before?.[1] !== 0) continue; n++; assert.equal(gain.before[0], 0, `${kind} is at ${gain.before[0]} until it starts`); } c.advance(9); } assert.ok(n >= 7, `${n} sample envelopes`);
});

test('a bursting window is bigger than a bottle, drops shards after it, and is heard from the outside', async () => {
  const [s, c] = await begin(), { world: w } = buildWorld(makeContract(7)), room = w.rooms.get('hall'), at = { x: 3, y: 2, z: 0 }, bottle = w.add('champagne_bottle', { x: 3, y: 1, z: -5 }); s.view = look(at);
  const play = e => {
    c.advance(9);
    const old = new Set(c.running), from = c.currentTime;
    s.event({ at, room, cause: null, thing: null, ...e });
    return [...c.running].filter(n => !old.has(n)).map(n => ({
      at: n.began - from, name: [...s.buffers].find(([, b]) => b === n.buffer)?.[0]
    }));
  };
  const small = play({ kind: 'shatter', thing: bottle, loud: 1 });
  const big = play({ kind: 'pane_breaks', who: null, dir: 1, speed: 6, loud: 1.3 });
  assert.ok(big.length > small.length && big.length <= 6);
  assert.match(big[0].name, /^glass[12]$/);
  assert.ok(big.some(n => n.name === 'scatter' && n.at > 0.2));
  assert.ok(big.some(n => n.name === 'shard' && n.at > 0.74));
  const heard = [], hear = s.hear.bind(s); s.hear = (p, inside) => { heard.push(inside); return hear(p, inside); }; play({ kind: 'pane_breaks', loud: 1.3 }); play({ kind: 'draught', loud: 0.1 }); play({ kind: 'crash', loud: 1 }); assert.deepEqual(heard.slice(0, 3), [false, false, true]);
});

test('what falls from a hand sounds like what it is made of', async () => {
  const props = [...new Set([...PROPS, ...FALLS])], held = [...props, 'cigar', 'load'], [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7)); s.view = look(target.pos, 8);
  const hits = new Set(); for (const name of ['hit', 'shatter']) { const real = s.synth[name].bind(s.synth); s.synth[name] = (to, at, m, ...rest) => { hits.add(m); return real(to, at, m, ...rest); }; } const made = (what, thing) => { hits.clear(); const was = c.started; s.event({ kind: 'dropped', what, thing, who: target, at: target.pos, room: target.room, loud: 0.4, cause: null }); assert.ok(c.started > was, `a dropped ${what} is silent`); c.advance(9); return [...hits]; };
  assert.ok(props.length > 12); for (const what of held) { assert.ok(SLIPS[what], what); made(what); } made('something new'); assert.deepEqual(made('plate'), ['ceramic']); assert.deepEqual(made('glass'), ['crystal']); assert.ok(!made('book').some(m => ['glass', 'crystal', 'ceramic'].includes(m))); assert.ok(made('cloth').every(m => m === 'fabric')); assert.deepEqual(made('load', { id: 1, type: 'x', def: { mass: 4, parts: [{ name: 'a', material: 'brass', role: 'body' }] }, parts: {} }), ['brass']);
});

test('what lands in a bath splashes by its weight, cheese plops, hot oil sizzles and an empty tub only knocks', async () => {
  const [s, c] = await begin(), w = new World(); w.addRoom({ id: 'hall', min: { x: -4, y: 0, z: -14 }, max: { x: 11, y: 9, z: 0 } }); const at = { x: 3, y: 1, z: -5 }, tub = w.add('bathtub', at), light = w.add('champagne_bottle', at), heavy = w.add('stand_mixer', at), used = new Map(); s.view = look(at, 8); for (const n of ['splash', 'crackle', 'hit']) { const real = s.synth[n].bind(s.synth); s.synth[n] = (...a) => { used.set(n, a); return real(...a); }; }
  const drop = (thing, fluid, into = tub) => { used.clear(); s.event({ kind: 'dunked', thing, into, fluid, at, room: tub.room, loud: 0.4, cause: null }); c.advance(9); return [...used.keys()].sort().join(' '); }, wet = thing => { drop(thing, 'water'); return used.get('splash')[4]; };
  assert.ok(heavy.def.mass > light.def.mass && wet(heavy) > wet(light)); assert.equal(drop(light, 'water'), 'splash'); assert.equal(drop(light, 'cheese'), 'splash'); assert.equal(used.get('splash')[3], true); assert.equal(drop(light, 'oil', { ...tub, fluidTemp: 180 }), 'crackle'); assert.equal(drop(light, 'oil', { ...tub, fluidTemp: 20 }), 'splash'); assert.equal(drop(light, null), 'hit');
  const under = (into, fluid = 'water') => { used.clear(); const was = c.started; s.event({ kind: 'dunked', thing: null, who: { id: 5, name: 'A' }, into, fluid, over: 20, at, room: tub.room, loud: 0.2, cause: null }); c.advance(9); return c.started - was; }; assert.ok(under(tub) > 0 && used.get('splash')[4] > 2.5, 'a person splashes like a lamp'); assert.equal(under({ ...tub, type: 'frozen_lake' }), 0, 'the ice hole splashes twice'); assert.equal(drop(heavy, 'water', { ...tub, type: 'frozen_lake' }), 'splash');
  const spill = cause => { used.clear(); const from = c.currentTime; s.event({ kind: 'spill', thing: tub, fluid: 'water', puddle: { litres: 10 }, at, room: tub.room, loud: 0.2, cause }); c.advance(9); const [, t, g] = used.get('splash'); return [t - from, g]; }, [t0, g0] = spill(null), [t1, g1] = spill({ id: 1, kind: 'dunked' }); assert.ok(t1 > t0 + 0.2 && g1 < g0 * 0.6, `over the rim ${t1.toFixed(2)} s at ${g1.toFixed(2)} against ${t0.toFixed(2)} s at ${g0.toFixed(2)}`);
});

test('somebody who falls into a bath bumps the rim and then splashes once, and into a fire there is no water', async () => {
  const [s, c] = await begin(), w = new World(); w.addRoom({ id: 'hall', min: { x: -4, y: 0, z: -14 }, max: { x: 11, y: 9, z: 0 } }); const at = { x: 3, y: 1, z: -5 }, tub = w.add('bathtub', at), who = { id: 5, name: 'A' }, used = []; s.view = look(at, 8); for (const n of ['splash', 'crackle', 'hit']) { const real = s.synth[n].bind(s.synth); s.synth[n] = (to, t, m, ...rest) => { used.push([n, t, m]); return real(to, t, m, ...rest); }; }
  const fall = thing => { used.length = 0; const e = { id: 1, kind: 'falls_into', thing, who, at, room: tub.room, loud: 0.6, cause: null }; s.event(e); return e; }, e = fall(tub); assert.deepEqual(used.map(u => [u[0], u[2]]), [['hit', 'ceramic']]); const rim = used[0][1]; s.event({ id: 2, kind: 'dunked', thing: null, who, into: tub, fluid: 'water', over: 0, at, room: tub.room, loud: 0.2, cause: e }); const wet = used.filter(u => u[0] === 'splash'); assert.equal(wet.length, 1); assert.ok(wet[0][1] > rim + 0.1); c.advance(9);
  fall({ ...tub, type: 'fireplace', lit: true }); assert.ok(used.some(u => u[0] === 'crackle') && !used.some(u => u[0] === 'splash'));
});

test('one broken bauble pops and each shaken ornament ticks against the branches', async () => {
  const [s, c] = await begin(), { world: w } = buildWorld(makeContract(7));
  const tree = w.add('christmas_tree', { x: 3, y: 3, z: -5 });
  s.view = look(tree.pos, 8);
  const play = (n, burst) => {
    c.advance(9);
    return recordEvent(s, { kind: 'comes_off', thing: tree, part: 'baubles', at: tree.pos, room: tree.room, loud: 0.5, cause: null, drops: [], n, burst });
  };
  const pop = play(1, true);
  assert.deepEqual(pop.names.slice().sort(), ['scatter', 'shard']);
  assert.ok(pop.ends < 0.5);
  for (const n of [3, 5]) {
    const shake = play(n, false);
    assert.ok(shake.names.includes('cloth'));
    assert.equal(shake.names.filter(name => name === 'shard').length, n);
    assert.ok(shake.ends < 1, 'the landing has its own sound');
  }
});

test('only stone and metal send a ricochet after the rifle report', async () => {
  const surfaces = JSON.parse(fs.readFileSync(new URL('../public/hotel.json', import.meta.url), 'utf8')).surfaces;
  const [s, c] = await begin(), at = { x: 3, y: 2, z: -5 }, room = buildWorld(makeContract(7)).world.rooms.get('hall');
  s.view = look(at, 8);
  const shoot = (surface, loud = 0.45) => {
    c.advance(9);
    const { clips, names } = recordEvent(s, { kind: 'shot', thing: null, part: 'wall', at, room, loud, surface, cause: null });
    assert.ok(clips.length, 'a bullet in ' + surface + ' is silent');
    assert.ok(clips[0][1] >= 0.08, 'heard before the rifle');
    return names;
  };
  for (const [name] of surfaces) shoot(name);
  const materials = { plaster: 'plaster', stone: 'stone', walnut: 'split', snow: 'snow', iron: 'steel', velvet: 'cloth', ice: 'ice', glass: 'scatter' };
  const like = {};
  for (const [surface, contact] of Object.entries(materials)) {
    const names = shoot(surface);
    assert.ok(names.includes(contact), surface + ' needs ' + contact);
    const deflects = surface === 'stone' || surface === 'iron';
    assert.equal(names.filter(n => n === 'ricochet').length, deflects ? 1 : 0, surface);
    if (deflects) assert.ok(names.indexOf('ricochet') > names.indexOf(contact));
    like[surface] = names.join(' ');
  }
  assert.equal(new Set(Object.values(like)).size, 8);
  assert.equal(shoot('damask_red').join(' '), like.plaster);
  assert.equal(shoot('marble').join(' '), like.stone);
  assert.equal(shoot('snow', 0.1).join(' '), like.snow);
});

test('each mood has a distinct reaction and simultaneous alarms play once', async () => {
  const [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7));
  const other = w.people.find(p => p !== target);
  s.view = look(target.pos);
  const reaction = (who, mood) => recordEvent(s, {
    kind: mood ? 'lured' : 'alarmed', who, mood, at: who.pos, room: who.room, thing: null, loud: 0, cause: null
  });
  const play = mood => {
    c.advance(9);
    return reaction(target, mood);
  };
  for (const [mood, names] of Object.entries({
    curious: ['inhale', 'cloth'], wary: ['exhale', 'step'], afraid: ['gasp', 'cloth']
  })) {
    const cue = play(mood);
    assert.deepEqual(cue.names, names, mood);
    assert.ok(cue.clips[0][1] < cue.clips[1][1] && cue.ends < 1.4, mood);
  }
  const rates = Array.from({ length: 10 }, () => play('curious').clips[0][4].rate);
  assert.ok(new Set(rates).size > 1, 'identical playback rates on every reaction');
  const alarm = play();
  assert.deepEqual(alarm.names, ['gasp', 'thud']);
  assert.ok(alarm.clips[1][4].cutoff < 1000 && alarm.ends < 2.6);
  assert.deepEqual(reaction(other).names, [], 'only one alarm in the room');
  c.advance(9);
  const live = s.synth.live;
  s.synth.live = 300;
  assert.deepEqual(reaction(target).names, alarm.names, 'audible above the usual voice limit');
  s.synth.live = live;
});

test('a snow cannon blows for as long as it runs, and a broken fan stops', async () => {
  const [s] = await begin(), w = new World(); w.addRoom({ id: 'hall', min: { x: -4, y: 0, z: -14 }, max: { x: 11, y: 9, z: 0 } }); const gun = w.add('snow_cannon', { x: 3, y: 0, z: -5 }), blows = () => s.life.on.has(`w${gun.id}`); tick(s, w, 1); assert.ok(!blows()); gun.on = true; tick(s, w, 1); assert.ok(blows()); const loud = () => s.life.on.get(`w${gun.id}`).gain.gain.value, early = loud(); tick(s, w, 40); assert.ok(blows() && loud() > early * 0.8, `${loud()} after ${early}`);
  for (const p of Object.values(gun.parts)) if (p.role === 'blade') p.broken = true; tick(s, w, 1); assert.ok(!blows());
});

test('somebody under a fallen curtain grumbles for a few seconds, and the sound then closes', async () => {
  const [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7)); s.view = look(target.pos, 8); c.advance(1); const nodes = c.nodes.size, old = new Set(c.running), from = c.currentTime; s.event({ kind: 'covered', thing: [...w.things.values()][0], at: target.pos, room: target.room, who: target, loud: 0.3, cause: null }); const mine = [...c.running].filter(n => !old.has(n)), last = Math.max(...mine.map(n => n.end)) - from;
  assert.ok(last > 4 && last < 9, `${last}`); assert.ok(mine.some(n => n.began - from > 4)); c.advance(9); assert.ok([...c.running].every(n => old.has(n)) && c.nodes.size <= nodes, `${c.nodes.size} nodes left of ${nodes}`);
});

test('every way of dying has a sound of its own, and so has every pastime with something to hear', async () => {
  const [s, c] = await begin(), { world: w, target } = buildWorld(makeContract(7)), t = [...w.things.values()].find(t => t.type === 'chandelier'), src = fs.readFileSync(new URL('../src/sim/inspector.js', import.meta.url), 'utf8').match(/const ENDS = \{(.*?)\}/)[1], ends = [...src.matchAll(/(?:'([^']+)'|(\w+)): '/g)].map(m => m[1] ?? m[2]).filter(how => !how.startsWith('shot')); assert.ok(ends.length > 15);
  for (const how of new Set([...ends, 'beheaded'])) { assert.ok(DIES[how], `nothing to hear when somebody ${how}`); for (const thing of [t, null]) { const was = c.started; s.event({ kind: 'death', thing, at: target.pos, room: target.room, who: target, how, loud: 0.5, cause: null, witnesses: [] }); assert.ok(c.started > was, how); c.advance(9); } }
  const own = Object.values(DIES).map(String); assert.equal(new Set(own).size, own.length, 'two deaths share one sound'); s.view = look(t.pos, 8); const tub = w.add('bathtub', { x: 3, y: 0, z: -5 }), run = w.add('treadmill', { x: 5, y: 0, z: -5 }); assert.ok(tub.def.bathes); for (const [verb, thing] of [...Object.keys(VERBS).filter(v => v !== 'play').map(v => [v, { relax: tub, exercise: run }[v] ?? t]), ...['billiard_table', 'dartboard', 'chess_set'].map(k => ['play', w.add(k, { x: 1, y: 1, z: -5 })])]) { const was = c.started; s.event({ kind: 'uses', thing, at: t.pos, room: t.room, who: target, verb, loud: 0, cause: null }); assert.ok(c.started > was, `${verb} is silent`); c.advance(9); }
});

test('an avalanche, a slide with a place and no object, is a long rumble and not sliding furniture', async () => {
  const lasts = async thing => { const [s, c] = await begin(); s.view = look({ x: 3, y: 2, z: 6 }); const old = new Set(c.running); s.event({ kind: 'slide', thing, at: { x: 10, y: 20, z: 30 }, room: null, loud: 1.5, cause: null }); const mine = [...c.running].filter(n => !old.has(n)); assert.ok(mine.length); return Math.max(...mine.map(n => n.end)); }, w = new World(); w.addRoom({ id: 'hall', min: { x: -4, y: 0, z: -14 }, max: { x: 11, y: 9, z: 0 } });
  assert.ok(await lasts(null) > 5); assert.ok(await lasts(w.add('grand_piano', { x: 3, y: 0, z: -5 })) < 2);
});

test('the rows of a big avalanche are heard from its middle, not from whichever end is told first', async () => {
  const [s, c] = await begin(), field = { id: 'terrace', min: { x: -40, y: 0, z: 0 }, max: { x: 34, y: 12, z: 48 }, outdoors: true }, heard = [], hear = s.hear.bind(s); s.view = look({ x: -3, y: 2, z: 5 }); s.hear = (at, inside) => { heard.push(at.x); return hear(at, inside); }; const slid = { id: 1, kind: 'avalanche', at: { x: -3, y: 6, z: 0 }, room: field, loud: 2.4, cause: null, thing: null }; s.event(slid); heard.length = 0;
  for (let k = 0; k < 4; k++) { for (let x = -35; x < 34; x += 9) s.event({ id: 2 + k, kind: 'slide', thing: null, at: { x, y: 1.5, z: 6 + k * 12 }, room: field, loud: Math.abs(x + 3) <= 4.5 ? 1.5 : 0.9, cause: slid }); c.advance(0.35); } assert.ok(heard.length >= 1 && heard.length <= 4 && heard.every(x => Math.abs(x + 3) <= 4.5), `${heard}`);
  heard.length = 0; c.advance(9); s.event({ id: 9, kind: 'slide', thing: null, at: { x: 10, y: 20, z: 30 }, room: null, loud: 0.9, cause: null }); assert.equal(heard.length, 1, 'any other slide still sounds');
});

test('sounds sit where they happen, dull through the glass and clear under the scope', async () => {
  const [s] = await begin(), hall = { x: 3, y: 2, z: -5 }, bar = { x: 16, y: 2, z: -5 }, west = { x: -35, y: 2, z: -5 }; s.view = look(hall);
  assert.ok(s.hear(west, true).pan < -0.5); assert.ok(s.hear(bar, true).pan > 0.2); assert.ok(Math.abs(s.hear(hall, true).pan) < 0.02); assert.ok(s.hear(hall, true).cutoff < s.hear({ x: 3, y: 2, z: 6 }, false).cutoff / 2); const plain = s.hear(hall, true);
  s.view = look(hall, 8); const on = s.hear(hall, true), off = s.hear(west, true); assert.ok(on.cutoff > plain.cutoff * 4 && on.gain > plain.gain * 2); assert.ok(off.cutoff <= plain.cutoff * 1.05 && off.gain <= plain.gain * 1.05); assert.ok(off.pan < -0.8);
});

test('music comes from the thing that plays it, and stops when that thing is shot', async () => {
  const [s] = await begin(), w = new World(); w.addRoom({ id: 'hall', min: { x: -4, y: 0, z: -14 }, max: { x: 11, y: 9, z: 0 } }); const horn = w.add('gramophone', { x: 0, y: 0, z: -4 }), stack = w.add('speaker_stack', { x: 6, y: 0, z: -4 }), playing = t => s.life.on.has(`m${t.id}`);
  tick(s, w, 1); assert.ok(playing(stack)); assert.ok(!playing(horn)); w.shoot(stack, 'cone'); tick(s, w, 1); assert.ok(playing(stack) === false); fire(w, 'thumb', { thing: horn, at: horn.pos }); tick(s, w, 1); assert.ok(playing(horn)); w.shoot(horn, 'horn'); tick(s, w, 1); assert.ok(!playing(horn));
});

test('the loop budget keeps the audible performance, nearby machinery and an alarm', async t => {
  const [s, ctx] = await begin(), w = lab(), at = spot(0, 2, -5), view = look(at);
  t.after(() => w.physics.free());
  let other = 0.82;
  s.life.wants = () => [
    ...Array.from({ length: 11 }, (_, i) => ({ key: 'fire' + i, loop: 'fire', level: 0.7, at })),
    { key: 'first', style: 'piano', level: 0.85, at },
    { key: 'second', style: 'piano', level: other, at },
    { key: 'crowd', loop: 'talk', level: 0.85, at },
    { key: 'machine', loop: 'motor', level: 0.3, at },
    { key: 'warning', loop: 'alarm', level: 0.05, at }
  ];
  const check = (level, lead) => {
    other = level;
    ctx.advance(0.12);
    s.update({ view, world: w });
    assert.equal(s.life.on.size, 14);
    assert.equal(s.life.lead, lead);
    assert.ok(s.life.on.has(lead) && s.life.on.has('machine') && s.life.on.has('warning'));
    assert.ok(!s.life.on.has('crowd') && !s.life.on.has(lead === 'first' ? 'second' : 'first'));
  };
  check(0.82, 'first');
  check(0.88, 'first'); // A tiny shift of aim does not switch performances.
  check(1.1, 'second');
  // After the motor fades, losing its slot must not reset it to full gain.
  for (const dt of [45, 0.12]) {
    ctx.advance(dt);
    s.update({ view, world: w });
    assert.ok(s.life.on.has('crowd') && !s.life.on.has('machine'));
  }
});

test('opening the pane in front of a speaker brightens the same playing loop', async t => {
  const [s, ctx] = await begin(), w = lab({ max: spot(14, 10, 0) });
  t.after(() => w.physics.free());
  w.addRoom({ id: 'terrace', min: spot(-14, 0, 0), max: spot(14, 10, 10), outdoors: true });
  const speaker = w.add('speaker_stack', spot(1.5, 0, -4)), view = look(speaker.pos);
  const pane = w.panes.find(p => p.x0 < speaker.pos.x && p.x1 > speaker.pos.x);
  const playing = () => {
    ctx.advance(0.12);
    s.update({ view, world: w });
    return s.life.on.get('m' + speaker.id);
  };
  const voice = playing(), closed = voice.gain.gain.value;
  w.breakPane(pane, null, 1, null, spot(1.5, 1.5, 0), 5);
  assert.equal(playing().source, voice.source);
  assert.ok(voice.gain.gain.value > closed * 1.2, 'the opening lets more of the music through');
});

test('water through a ceiling plinks at the pace of the leak, and only close to the crosshair', async () => {
  const plinks = async (rate, aim) => { const [s, c] = await begin(), w = new World(); w.addRoom({ id: 'hall', min: { x: -4, y: 0, z: -14 }, max: { x: 11, y: 9, z: 0 } }); const room = w.rooms.get('hall'); let n = 0; const sample = s.synth.sample.bind(s.synth); s.synth.sample = (...a) => { if (a[2] === 'drop') n++; return sample(...a); }; for (let t = 0; t < 12; t += 0.1) { w.drips = [{ at: { x: 3, y: 9, z: -5 }, room, fluid: 'water', rate, puddle: null, event: null }]; s.update({ view: look(aim, 8), world: w, wind: 0.4, rate: 1 }); c.advance(0.1); } return n; };
  const slow = await plinks(0.02, { x: 3, y: 0, z: -5 }), fast = await plinks(1.25, { x: 3, y: 0, z: -5 }); assert.ok(slow >= 6 && slow <= 22, `${slow} slow`); assert.ok(fast > slow * 3, `${fast} fast`); assert.equal(await plinks(1.25, { x: -35, y: 0, z: -5 }), 0);
});

test('nothing from the first contract is still running after the second begins', async () => {
  const [s, c] = await begin(), fixed = c.running.size, bare = c.nodes.size, shootUp = w => { const all = [...w.things.values()].filter(t => !t.gone); for (let i = 0; i < 40; i++) { const t = all[(i * 37) % all.length], p = Object.keys(t.parts); if (!t.gone) w.shoot(t, p[i % p.length]); tick(s, w, 0.4, look(t.pos, i % 2 ? 8 : 1)); } };
  const one = buildWorld(makeContract(7)).world; shootUp(one); assert.ok(c.running.size > fixed); const mine = [...s.life.on.values()].map(v => v.source); assert.ok(mine.length > 2);
  const two = buildWorld(makeContract(8)).world; tick(s, two, 0.6); for (const n of mine) assert.ok(!c.running.has(n), 'a sound from the first contract is still running'); shootUp(two); assert.ok(c.running.size < 440, `${c.running.size} voices at once`);
  s.update({ view: look({ x: 0, y: 0, z: 0 }), world: null }); c.advance(20); assert.equal(c.running.size, fixed); assert.equal(c.nodes.size, bare);
});

test('leaving the page silences everything, and coming back never starts sound before the first click', async () => {
  const flip = hidden => { page.hidden = hidden; page.dispatchEvent(new Event('visibilitychange')); }; FakeContext.last = null; new Sound(); flip(true); flip(false); assert.equal(FakeContext.last, null); const [, c] = await begin(); flip(true); assert.equal(c.asleep, true); flip(false); assert.equal(c.asleep, false);
});

test('all hotel loops are mapped, resampled by elapsed time and join without a step', () => {
  assert.deepEqual(Object.keys(hotel.clips).sort(), [...Object.keys(SETS), 'wind', 'howl'].sort());
  for (const rate of [44100, 48000]) {
    const c = new FakeContext(), input = c.createBuffer(1, rate * 2, rate);
    input.sampleRate = rate;
    const src = input.getChannelData(0);
    for (let i = 0; i < src.length; i++) src[i] = 0.6 * Math.sin(i / 100);
    const span = [0.137, 1.02], d = cut(c, input, span, true).getChannelData(0);
    assert.equal(d.length, Math.round(rate * span[1]));
    assert.equal(d[2000], src[Math.round(rate * span[0]) + 2000]);
    assert.ok(Math.abs(d[0] - d.at(-1)) < 0.00001);
    assert.ok(d.every(x => Number.isFinite(x) && Math.abs(x) < 1));
  }
});
test('the crowd itself, drawn by real shots, makes each of these sounds', async () => {
  const [s, c] = await begin(), { world: w, target: p } = buildWorld(makeContract(7)); w.people = [p]; for (const [nervous, kind, mood] of [[0.3, 'lured', 'curious'], [0.3, 'lured', 'wary'], [0.9, 'lured', 'afraid'], [0.3, 'alarmed', undefined]]) {
    p.leave(); p.lure = p.job = null; p.deaf = 0; p.alert = kind === 'alarmed' ? 2 : mood === 'wary' ? 1 : 0; p.calmer = w.time + 25; Object.assign(p.traits, { curious: 0.5, nervous }); const n = w.events.length, r = p.room; w.emit('shot', { at: { x: Math.min(r.max.x - 0.4, p.pos.x + 2.5), y: r.min.y + 0.1, z: p.pos.z }, part: 'wall', loud: 0.45 });
    const e = w.events.slice(n).find(e => e.kind === kind); assert.ok(e, `${kind} ${mood}: ${w.events.slice(n).map(e => e.kind)}`); assert.equal(e.mood, mood); assert.equal(e.loud, 0); assert.ok(e.who === p && e.at); s.update({ view: look(p.pos), world: w, wind: 0.4, rate: 1 }); const was = c.started; s.event(e); assert.ok(c.started > was, `${kind} ${mood} is silent`); w.run(0.5); c.advance(9);
  }
});

test('a lid that slams with nobody sitting there makes its noise and nobody cries out', async () => {
  for (const part of ['lid prop', 'wheel brake']) { const [s, c] = await begin(), w = new World({ seed: 1 }), r = w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -14 }, max: { x: 14, y: 9, z: 0 } }), t = w.add('grand_piano', { x: 0, y: 0.01, z: -7 }); assert.ok(r && t.parts[part], part); tick(s, w, 0.3); const before = c.started; w.shoot(t, part); tick(s, w, 3); assert.ok(w.events.some(e => e.kind === 'slams' && !e.who) && c.started > before, part); w.physics.free(); }
});

const rivals = type => { const w = lab(), t = w.add(type, spot(-6, 0, 0)), a = guest(w, -6, t.half.z + 0.45, { name: 'Ada Quill' }), b = guest(w, 0, 0, { name: 'Bo Drax', target: true }); a.feelings.set(b, -0.6); b.idle = 60; w.run(0.2); w.told = w.events.length; gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); return { w, a, b, t }; };

test('a raised weapon is heard once, about a second before the blow, and is over before it falls', async () => {
  for (const [type, blow, armed] of [['carving_station', 'stabs', 'blade'], ['back_bar', 'clubs', 'heavy']]) {
    const [s] = await begin(), { w, a, b } = rivals(type); s.update({ view: look(a.pos, 6), world: w }); const up = listen(s, 'raises'); tick(s, w, 12, look(b.pos, 6)); const hit = w.events.find(e => e.kind === blow); assert.ok(hit, `${type}: ${w.events.map(e => e.kind)}`); assert.equal(up.length, 1, `${type}: raised ${up.length} times`);
    const { e, time, ends } = up[0], ahead = hit.time - time; assert.ok(e.who === a && e.armed === armed && e.loud > 0); assert.ok(ahead > 1 && ahead < 1.3, `${ahead.toFixed(2)} s ahead`); assert.ok(ends > 0.3 && ends < 0.8, `lasts ${ends.toFixed(2)} s`);
  }
});

test('whoever is put out of action with the weapon raised is not heard raising it again', async () => {
  const [s] = await begin(), { w, a, b } = rivals('carving_station'); s.update({ view: look(a.pos, 6), world: w }); const up = listen(s, 'raises'); for (let i = 0; i < 360 && !up.length; i++) tick(s, w, 1 / 30, look(b.pos, 6)); assert.equal(up.length, 1); a.knock(20, w.events.at(-1)); tick(s, w, 5, look(b.pos, 6)); assert.ok(!b.dead); assert.equal(up.length, 1);
});

test('somebody under the ice bangs dully on ice with a smothered cry, and behind a door they bang on the door', async () => {
  const [s] = await begin(), w = lab(), tub = w.add('plunge_pool', spot(0, 0, 0)), p = guest(w, 3, 2); assert.ok(doing(w, p, tub, 'bathe', 12)); w.run(1); w.told = w.events.length; s.update({ view: look(tub.pos, 6), world: w }); const bangs = listen(s, 'banging'), sheet = listen(s, 'frosted'), caught = listen(s, 'trapped');
  gadget(w, 'frost', { thing: tub, part: tub.def.parts.at(-1).name, at: { x: 0, y: tub.pos.y + tub.half.y * 0.9, z: 0 }, dir: spot(0.05, 0, -1) }); assert.equal(p.trapped?.thing, tub); tick(s, w, 12, look(tub.pos, 6)); assert.ok(bangs.length >= 2, `${bangs.length} times`);
  for (const { calls, clips } of bangs) {
    const knocks = clips.filter(row => row[2] === 'knock');
    assert.equal(knocks.length, 5);
    assert.ok(knocks.every(row => row[4].cutoff <= 1200));
    assert.ok(knocks.at(-1)[1] - knocks[0][1] >= 0.9);
    const cry = clips.filter(row => row[2] === 'grunt');
    assert.equal(cry.length, 1);
    assert.ok(cry[0][4].cutoff <= 850);
    assert.ok(!calls.some(row => row[0] === 'hit' && row[2] !== 'ice'), 'the tub is below the ice');
  }
  const freeze = sheet[0].names;
  assert.ok(freeze.filter(name => name === 'ice').length >= 3);
  assert.equal(freeze.filter(name => name === 'split').length, 1);
  assert.ok(!freeze.some(name => name === 'grunt' || name === 'gasp'));
  assert.ok(!caught[0].calls.some(row => row[0] === 'hit' && row[2] !== 'ice'), 'no latch falls shut on them');
  const door = w.add('sauna_door', spot(6, 1, 0)), n = bangs.length;
  s.event({ kind: 'banging', thing: door, who: p, at: door.pos, room: door.room, loud: 0.6, cause: null });
  assert.ok(bangs[n].calls.some(row => row[0] === 'hit' && row[2] !== 'ice'));
  assert.ok(!bangs[n].names.includes('grunt'));
  const free = listen(s, 'freed'); s.event({ kind: 'freed', thing: tub, who: p, at: tub.pos, room: tub.room, loud: 0, cause: caught[0].e }); assert.ok(free[0].calls.some(c => c[0] === 'splash') && !free[0].calls.some(c => c[0] === 'hit' && c[2] === 'steel'));
});

test('a blade strike goes through cloth before the body impact', async () => {
  const [s] = await begin(), w = lab(), p = guest(w, 0, 0);
  s.update({ view: look(p.pos, 6), world: w });
  const blade = recordEvent(s, { kind: 'stabs', who: p, at: p.pos, room: p.room, loud: 0.5, cause: null });
  assert.deepEqual(blade.names.slice(0, 3), ['whoosh', 'canvas', 'thud']);
  assert.ok(blade.clips[0][1] < blade.clips[1][1] && blade.clips[1][1] < blade.clips[2][1]);
  assert.ok(blade.clips[2][1] - blade.clips[0][1] < 0.15);
  w.physics.free();
});

test('a swinging load strikes with its own material and a treadmill skids under a falling runner', async () => {
  const [s, c] = await begin(), w = lab(), p = guest(w, 0, 0);
  const heard = kind => (thing, more = {}) => {
    c.advance(9);
    return recordEvent(s, { kind, thing, who: p, at: p.pos, room: p.room, loud: 0.5, cause: null, ...more });
  };
  s.update({ view: look(p.pos, 6), world: w });
  const swings = heard('swings_into');
  const meat = swings(w.add('hanging_carcass', spot(0, 2, -1)));
  const lamp = swings(w.add('chandelier', spot(4, 4, 0)));
  const made = x => x.calls.filter(c => c[0] === 'hit').map(c => c[2]);
  assert.equal(made(meat)[0], 'food', 'the hook clanks after the blow');
  assert.ok(!made(meat).some(m => ['brass', 'crystal', 'glass'].includes(m)));
  assert.ok(made(lamp).some(m => ['brass', 'steel', 'crystal', 'glass'].includes(m)));
  for (const x of [meat, lamp]) {
    assert.ok(x.names.includes('thud') && x.names.includes('grunt'));
    const contact = x.calls.find(row => row[0] === 'hit');
    assert.equal(contact[4], x.e.thing.def.mass);
    assert.ok(x.clips.find(row => row[2] === 'grunt')[1] >= contact[1]);
  }
  const flung = heard('thrown');
  const belt = flung(w.add('treadmill', spot(-4, 0, 0)));
  const skid = belt.clips.find(row => row[2] === 'skid');
  assert.ok(skid && skid[4].bend > 1);
  assert.ok(belt.names.includes('steps') && belt.names.indexOf('steps') < belt.names.indexOf('skid'));
  assert.ok(!flung(w.add('snowmobile', spot(-8, 0, 0))).names.includes('skid'));
  const falls = heard('falls_out'), car = w.add('cable_car', spot(8, 6, 0));
  for (const secs of [0.8, 1.5, 2.4]) {
    p.plunge = { secs };
    falls(car);
    p.plunge = null;
    const cry = [...c.running].find(n => n.buffer === s.buffers.get(secs > 1.3 ? 'longCry' : 'fallCry'));
    assert.ok(cry && Math.abs(cry.end - cry.began - secs) < 0.01, 'the audible source lasts the whole fall');
  }
  const slips = heard('slips_out'), balloon = w.add('gala_balloon', spot(8, 0, 6)), out = slips(balloon).ends; p.plunge = { secs: 2.4 }; const down = slips(balloon); p.plunge = null; assert.ok(down.ends > 2.2 && down.ends < 3 && down.ends > out + 0.8, `${out} then ${down.ends}`);
});

test('the wind drops while a raised weapon or a fist under the ice is heard, and for nothing else', async () => {
  const [s, c] = await begin(), w = lab({ weather: 'storm' }), p = guest(w, 0, 0), tub = w.add('plunge_pool', spot(4, 0, 0)), door = w.add('sauna_door', spot(-6, 1, 0)); s.update({ view: look(p.pos), world: w, wind: 3.2, rate: 1 }); const { life } = s, { gain } = life.gale, set = [], real = gain.setTargetAtTime.bind(gain); gain.setTargetAtTime = (v, t, k) => { set.push([v, t - c.currentTime, k]); real(v, t, k); };
  for (const n of [...life.wind.map(x => [...x.g.to][0]), life.howl]) assert.ok(n.to.has(life.gale) && !n.to.has(s.out), 'every part of the wind goes through it'); assert.ok(life.gale.to.has(s.out));
  const after = (kind, thing, more = {}) => { c.advance(9); set.length = 0; s.event({ kind, thing, who: p, at: p.pos, room: p.room, loud: 0.6, cause: null, ...more }); return set.map(x => [...x]); }, ice = { kind: 'frosted', thing: tub }, raise = () => after('raises', door, { armed: 'blade' }), knock = () => after('banging', tub, { cause: ice });
  for (const [name, [down, up], secs] of [['raised', raise(), 0.5], ['ice', knock(), 1.1]]) { assert.ok(down[0] > 0.1 && down[0] < 0.4 && down[1] === 0 && down[2] <= 0.1, `${name}: ${down}`); assert.ok(up[0] === 1 && up[1] >= secs && up[1] < secs + 0.4 && up[2] >= 0.3, `${name}: ${up}`); }
  assert.deepEqual(after('banging', door), []); assert.deepEqual(after('crash', tub), []); knock(); c.advance(0.2); set.length = 0; s.event({ kind: 'raises', thing: door, armed: 'blade', who: p, at: p.pos, room: p.room, loud: 0.5, cause: null }); assert.deepEqual(set, [], 'a short signal does not end a longer one early');
});

test('the final shaper preserves quiet cues and leaves headroom for sharp transients', async () => {
  const [, ctx] = await begin();
  const { curve } = [...ctx.nodes].find(n => n.to.has(ctx.destination));
  const centre = (curve.length - 1) / 2;
  for (let i = 0; i <= centre; i++) {
    const y = curve[centre + i];
    assert.ok(y >= 0 && y <= .7, 'leave room between samples');
    if (i) assert.equal(y, -curve[centre - i]);
    if (i) assert.ok(y >= curve[centre + i - 1]);
    // The half-gain node before the shaper maps a full-scale input to .5.
    if (i <= centre / 4) assert.equal(y, 2 * i / centre);
  }
});

test('the first menu tap survives entering training but a stale rifle shot does not', async () => {
  const s = new Sound();
  s.start();
  const played = [];
  const sample = s.synth.sample.bind(s.synth);
  s.synth.sample = (...args) => { played.push(args[2]); return sample(...args); };
  s.tap();
  assert.deepEqual(played, ['tap'], 'the initial click plays synchronously');
  assert.ok(s.buffers.get('tap').getChannelData(0).some(x => Math.abs(x) > 0.1));
  s.crack(0.9);
  s.enter({});
  await s.ready;
  assert.deepEqual(played, ['tap']);
  s.crack(0.9);
  assert.deepEqual(played.slice(1), ['rifle1', 'valley', 'open', 'close', 'brass']);
  s.crack(0.6);
  assert.equal(played[6], 'rifle2');
});

test('muting does not confirm the slider change at its previous volume', async () => {
  const [s, ctx] = await begin();
  const before = ctx.started;
  s.volume = 0;
  s.tap();
  assert.equal(ctx.started, before);
  s.volume = 0.5;
  s.tap();
  assert.equal(ctx.started, before + 1);
});

test('the goat, eagle, parrot and handguns play their own takes', async () => {
  const [s, ctx] = await begin();
  for (const [kind, key] of Object.entries({
    riled: 'goat', roused: 'eagle', squawks: 'parrot2', gets_loose: 'parrot',
    guard_fires: 'pistol', pistol_fires: 'pistol'
  })) {
    ctx.advance(6);
    HEARD[kind](s.synth, s.dry(), ctx.currentTime, { kind }, 1);
    const played = [...ctx.running].map(n => n.buffer);
    assert.ok(played.includes(s.buffers.get(key)), kind);
    for (const wrong of ['gasp', 'grunt', 'rifle1', 'rifle2'])
      assert.ok(!played.includes(s.buffers.get(wrong)), kind + ' played ' + wrong);
  }
});

test('a failed music bank leaves weather and gameplay available, without late sound bursts', async t => {
  const fetchBank = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', url => url.href === lounge.url.href
    ? Promise.resolve({ok:false,status:404}) : fetchBank(url));
  const warn = t.mock.method(console, 'warn', () => {});
  const s = new Sound();
  s.start(); s.tap(); s.crack(0.9); s.ctx.advance(1);
  assert.deepEqual(await s.ready, [true,true,true,false]);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(s.synth.live, 0);
  assert.ok(s.buffers.has('wind') && !s.buffers.has('piano'));
  s.crack(0.9);
  assert.ok(s.synth.live > 0);
});
