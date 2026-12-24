import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib'; import * as THREE from 'three'; import { registerHooks } from 'node:module';
import { decode } from '../src/world/pack.js'; import { THINGS } from '../src/sim/things.js'; import { FLUIDS } from '../src/sim/materials.js'; import { steps } from '../src/sim/nav.js'; import { escape, wicks } from '../src/world/effects/plan.js';
import { at, doing, kinds, lab, story, who } from './bench.js'; import { catches, dangers } from './spots.js'; import { lit } from '../src/play/plan.js';
registerHooks({ load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context) }); const { Effects } = await import('../src/world/effects.js');

const file = name => fs.readFileSync(new URL(`../public/${name}`, import.meta.url)), head = JSON.parse(file('things.json')), raw = zlib.gunzipSync(file('things.pak')), A = decode(head, new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)), known = new Map(), DIR = at(0.05, -0.1, -1), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const model = type => { const it = head.items[type], [v, n] = it.v, [t, k] = it.t, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => A.P[v * 3 + i] * it.scale), 3)); g.setAttribute('surf', new THREE.BufferAttribute(A.S.slice(v * 4, (v + n) * 4), 4)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(A.T.subarray(t * 3, (t + k) * 3)), 1)); return { geometry: g, parts: it.parts, surfaces: head.surfaces ?? it.surfaces }; };
const drawn = (w, t) => { const ends = [], eye = Object.assign(Object.create(Effects.prototype), { known, world: w, shine: () => 1, splash: () => {}, scald: () => {}, streams: { put: (a, v, T) => ends.push(at(a.x + v.x * T, a.y + v.y * T - 4.905 * T * T, a.z + v.z * T)) } }); if (!known.has(t.type)) known.set(t.type, wicks(model(t.type), t.def)); eye.vent(t, escape(t), 1 / 60); return ends; };
const taps = Object.entries(THINGS).filter(([, d]) => d.holds && !FLUIDS[d.holds.fluid].airborne && d.parts.some(p => p.role === 'valve')).map(([type, d]) => [type, d.parts.find(p => p.role === 'valve').name, d]), HANGS = { ceiling: 4, wall: 1.4, table: 0.9, roof: 6 };
const put = (w, type, x = 0, z = 0) => { const d = THINGS[type]; return w.add(type, at(x, HANGS[d.mount] ?? 0, z)); }, rain = (w, y = 6, x = 0, z = 0) => w.add('sprinkler', at(x, y, z));

test('whoever stands under a sprinkler is wet, as far out as it rains, and nobody else is', () => {
  for (const [y, far] of [[2.8, 1.9], [6, 2.8], [8.6, 3.4]]) { const w = lab(), s = rain(w, y), near = [at(0, 0, 0.1), at(1, 0, 0), at(0, 0, -far)].map(p => who(w, p.x, p.z)), away = [at(far + 0.7, 0, 0), at(0, 0, far + 2)].map(p => who(w, p.x, p.z)); w.run(0.5); assert.ok(near.every(p => !p.wet)); w.shoot(s, 'head', DIR); w.run(0.5); assert.ok(near.every(p => p.wet), `${y} m: ${near.map(p => !!p.wet)}`); assert.ok(away.every(p => !p.wet), `${y} m: ${away.map(p => !!p.wet)}`); assert.ok(near.every(p => !p.dead)); }
});
test('they are told apart in the events once each, and dry again when the water has long stopped', () => {
  const w = lab(), s = rain(w), p = who(w, 1, 0); w.shoot(s, 'head', DIR); w.run(5); assert.equal(w.events.filter(e => e.kind === 'drenched' && e.who === p).length, 1); assert.ok(w.chain(p.wet.cause).some(e => e.kind === 'shot')); w.run(130); assert.ok(!p.wet); assert.ok(!p.dead);
});
test('the wet floor lies where every liquid is drawn landing, from the first moment', () => {
  for (const [type, part, d] of taps) {
    const w = lab(), t = put(w, type), y = 0; w.run(0.2); w.shoot(t, part, DIR); w.run(0.15); if (type === 'absinthe_drip') continue; const ends = drawn(w, t), q = w.puddles.find(q => q.fluid === d.holds.fluid); assert.ok(ends.length, `${type}: nothing is drawn`); assert.ok(q, `${type}: no puddle`); const mid = at(ends.reduce((s, e) => s + e.x, 0) / ends.length, y, ends.reduce((s, e) => s + e.z, 0) / ends.length), most = Math.max(...ends.map(e => flat(e, mid)));
    assert.ok(ends.every(e => Math.abs(e.y) < 0.02), type); assert.ok(flat(q.at, mid) < 0.2, `${type}: puddle ${flat(q.at, mid).toFixed(2)} m beside the water`); if (type === 'sprinkler') assert.ok(q.r > most - 0.05 && q.r < most + 0.15, `puddle ${q.r}, drawn ${most}`); w.physics.free();
  }
});
test('whoever stands in the jet of a broken pipe is wet, whoever stands behind the pipe or beside the jet is not', () => {
  for (const [type, part] of taps.filter(([, , d]) => d.holds.fluid === 'water' && d.mount !== 'ceiling')) {
    const w = lab(), t = put(w, type); w.run(0.2); w.shoot(t, part, DIR); w.run(0.05); const ends = drawn(w, t), mid = at(ends.reduce((s, e) => s + e.x, 0) / ends.length, 0, ends.reduce((s, e) => s + e.z, 0) / ends.length), n = Math.hypot(mid.x, mid.z), side = at(mid.x - mid.z / n * 1.2, 0, mid.z + mid.x / n * 1.2), back = at(-mid.x / n * 2, 0, -mid.z / n * 2), [a, b, c] = [mid, side, back].map(p => who(w, p.x, p.z)); w.run(0.1); assert.ok(a.wet, `${type}: dry in the jet`); assert.ok(!b.wet, `${type}: wet beside the jet`); assert.ok(!c.wet, `${type}: wet behind it`); w.physics.free();
  }
});
test('whoever washes in the shower is wet, and still is when they step out', () => {
  const w = lab(), t = w.add('shower_cabin', at(0, 0, 0)), p = who(w, 0, 2); assert.ok(doing(w, p, t, 'wash')); w.run(1); assert.ok(p.wet); p.leave(); w.run(1); assert.ok(p.wet);
});
test('rain-live: cut the cable, then break the sprinkler over whoever stands beside it: the wet floor is live at once', () => {
  const run = cut => { const w = lab(), s = rain(w, 8.6), t = w.add('speaker_stack', at(3.4, 0, 0)), p = who(w, 2.6, 0); w.run(0.3); if (cut) { w.shoot(t, 'cable', DIR); w.run(1); assert.ok(t.live && !p.dead); } w.shoot(s, 'head', DIR); w.run(0.5); return { w, p }; }, { w, p } = run(true);
  assert.equal(p.dead?.how, 'electrocuted'); assert.ok(kinds(w).includes('live_puddle')); assert.match(story(w, p), /sprinkler/); assert.ok(!run(false).p.dead, 'without a bare end nothing happens yet');
});
test('whoever is still dripping when they touch a bare end gets the shock, a dry one does not', () => {
  const run = wet => { const w = lab(), s = rain(w, 4, -8), t = w.add('jukebox', at(4, 0, 0)), p = who(w, -8, 0); w.run(0.2); w.shoot(t, 'cable', DIR); if (wet) w.shoot(s, 'head', DIR); w.run(0.5); assert.equal(!!p.wet, wet); p.pos = at(-3, 0, 0); p.goUse(t, 'dance'); w.run(8); return p; };
  assert.equal(run(true).dead?.how, 'electrocuted'); assert.ok(!run(false).dead);
});
test('a puddle that was there before grows until it covers everything the sprinkler rains on', () => {
  const w = lab(), s = rain(w); w.pour('water', 4, at(1.0, 0, 0.8), 15, null); w.shoot(s, 'head', DIR); w.run(0.5); for (const e of drawn(w, s)) assert.ok(w.puddles.some(q => steps(q, { pos: at(e.x * 0.99, 0, e.z * 0.99), room: s.room })), `dry at ${e.x.toFixed(1)}, ${e.z.toFixed(1)}`);
});
test('the mark shows the shock where the water will land, and right up to its edge it is true', () => {
  const set = (type, part, end) => { const w = lab(), t = put(w, type), l = w.add('speaker_stack', at(end.x, 0, end.z)); l.live = { cause: w.emit('live_end', { thing: l }) }; l.cut = true; w.run(0.5); return { w, t, d: dangers(w).find(d => d.thing === t && d.part === part && d.kind === 'shock' && d.live) }; };
  for (const [type, part, end] of [['sprinkler', 'head', at(2.6, 0, 0)], ['water_heater', 'relief valve', at(0.9, 0, 2)]]) {
    const { d: { spot, r } } = set(type, part, end); for (let i = 0; i < 8; i++) for (const k of [0.95, 1.35]) { const { w, t, d } = set(type, part, end), a = i * Math.PI / 4, p = who(w, spot.x + Math.sin(a) * r * k, spot.z + Math.cos(a) * r * k); if (type === 'water_heater' && p.pos.z < 0.4) { w.physics.free(); continue; } w.run(0.05); assert.equal(catches(d, p), k < 1); w.shoot(t, part, DIR); w.run(type === 'sprinkler' ? 1 : 1.8); if (k < 1) assert.equal(p.dead?.how, 'electrocuted', `${type} ${i}`); else if (type === 'sprinkler') assert.ok(!p.dead, `${type} ${i}: dead outside`); w.physics.free(); }
  }
});

test('rain-live: deadly only where the water is there before people leave, whatever the outlet', () => {
  const count = (type, part, burns, x, z) => {
    let deadly = 0, dead = 0, all = 0; for (let i = 0; i < 6; i++) for (const k of [0.3, 0.8]) {
      const w = lab(), t = put(w, type), c = THINGS[type].mount === 'ceiling', l = w.add('speaker_stack', at(x + (c ? 0 : t.half.x), 0, z + (c ? 0 : t.half.z))); w.run(0.3); if (burns) w.shoot(l, 'cable', DIR); else { l.live = { cause: w.emit('live_end', { thing: l }) }; l.cut = true; } w.run(burns ? 6 : 0.5); assert.ok(!!l.burning === burns);
      const mark = () => dangers(w).filter(d => d.thing === t && d.part === part && d.kind === 'shock'), [d] = mark(); if (!d) { w.physics.free(); continue; } const p = who(w, d.spot.x + Math.sin(i) * d.r * k, d.spot.z + Math.cos(i) * d.r * k, { traits: { curious: 0.4, nervous: 0.3 } }); p.yaw = i * 1.1; w.run(0.05); if (p.dead || w.near({ ...p.pos, y: 0.9 }, 0.2).length) { w.physics.free(); continue; }
      all++; const hot = lit(mark(), p).length > 0; w.shoot(t, part, DIR); w.run(3); if (hot) { deadly++; dead += !!p.dead; } w.physics.free();
    } return { deadly, dead, all, of: `${type}, ${burns ? 'burning' : 'bare'}: ${deadly} deadly of ${all}, ${dead} dead` };
  };
  for (const [type, part, x, z] of [['water_heater', 'relief valve', 0.9, 2], ['bathtub', 'tap', 1.6, 0.8], ['sprinkler', 'head', 1.6, 0.8]]) for (const burns of [true, false]) { const n = count(type, part, burns, x, z); assert.ok(n.all > 3 && n.dead >= n.deadly * 0.9, n.of); if (!burns || type === 'sprinkler') assert.ok(n.deadly >= n.all * 0.7, n.of); else assert.ok(n.deadly <= n.all * 0.3, n.of); }
});
