import test from 'node:test';
import assert from 'node:assert/strict';
import { at, doing, kinds, lab, mine, who } from './bench.js';
import { say } from '../src/sim/inspector.js';

const up = (type = 'library_ladder', o = {}) => { const w = lab(), l = w.add(type, at(0, 0, 0)), p = who(w, 2, 0, o); assert.ok(doing(w, p, l, 'use', 8)); w.run(1); return { w, l, p }; };

test('ladder-bang: a real bang close by makes whoever is up a ladder fall off it', () => {
  for (const type of ['library_ladder', 'ladder']) { const { w, p } = up(type), b = w.add('balloon_arch', at(-3.5, 0, 0)); w.shoot(b, 'balloons'); w.run(1); assert.ok(p.down > 0, type); const e = w.events.find(e => e.kind === 'thud' && e.who === p); assert.ok(mine(w, e), type); }
});

test('ladder-bang: a bullet in the wall beside them does not', () => {
  const { w, p } = up(); for (let i = 0; i < 2; i++) { w.emit('shot', { at: { x: p.pos.x + 1, y: 1.6, z: p.pos.z }, dir: at(0, 0, -1), part: 'wall', loud: 0.45 }); w.run(1.5); } assert.ok(!(p.down > 0)); assert.ok(!kinds(w).includes('thud'));
});

test('ladder-bang: nor does a bang at the other end of the room', () => { const { w, p } = up(), b = w.add('balloon_arch', at(11, 0, 9)); w.shoot(b, 'balloons'); w.run(1.5); assert.ok(kinds(w).includes('bang')); assert.ok(!(p.down > 0)); });

test('ladder-bang: whoever only stands and looks at the ladder stays on their feet', () => { const w = lab(), l = w.add('library_ladder', at(0, 0, 0)), p = who(w, 2, 0), b = w.add('balloon_arch', at(-3.5, 0, 0)); assert.ok(doing(w, p, l, 'look')); w.shoot(b, 'balloons'); w.run(1); assert.ok(!(p.down > 0)); });

const run = (add, seed) => { const w = lab({ seed }), t = w.add('treadmill', at(0, 0, 0)), extra = add(w), p = who(w, 3, 0); assert.ok(doing(w, p, t, 'exercise')); w.run(2); extra?.(); w.shoot(t, 'speed dial'); w.run(3); return { w, t, p }; };
const often = add => [...Array(12).keys()].map(i => run(add, i + 1)), deaths = (runs, how) => runs.filter(r => r.p.dead?.how === how).length;

test('treadmill-land: a runner is thrown off the back of the belt', () => { for (const { p, t } of often(() => null)) { assert.ok(!p.dead); assert.ok(p.pos.z > t.pos.z + 0.6, `${p.pos.z}`); } });

test('treadmill-land: broken glass behind the belt cuts whoever is thrown into it', () => {
  const runs = often(w => { const m = w.add('mirror', at(0, 1.2, 2.2)); return () => { w.shoot(m, 'glass'); w.run(0.5); }; }), n = deaths(runs, 'stabbed'); assert.ok(n >= 4, `${n} of 12`); const r = runs.find(r => r.p.dead); assert.ok(r.w.web(r.p.dead.event).some(e => e.kind === 'shatter')); assert.ok(r.w.web(r.p.dead.event).some(e => e.kind === 'thrown'));
});

test('treadmill-land: a fire behind it burns them', () => { const n = deaths(often(w => { w.add('fireplace', at(0, 0, 2.4)); }), 'burned'); assert.ok(n >= 4, `${n} of 12`); });

test('treadmill-land: a pool behind it catches them, and they are in the water', () => { const runs = often(w => { w.add('plunge_pool', at(0, 0, 2.4)); }), n = runs.filter(r => r.w.events.some(e => e.kind === 'falls_into')).length; assert.ok(n >= 4, `${n} of 12`); });

test('treadmill-land: something heavy right behind it still cracks their head', () => { const n = deaths(often(w => { w.add('grand_piano', at(0, 0, 1.9)); }), 'cracked their head'); assert.ok(n >= 10, `${n} of 12`); });
const slicing = (o = {}) => { const w = lab(o), b = w.add('steel_worktop', at(0, 0, 0)), t = w.add('meat_slicer', at(0, b.half.y * 2 + 0.01, 0.1)), p = who(w, 1, 2, { role: 'chef' }); w.run(0.4); assert.ok(doing(w, p, t, 'cook', 6)); w.run(1); return { w, t, p }; };
test('slicer-bang: a real bang close by makes whoever is slicing cut themselves, and they live', () => {
  for (const seed of [1, 2, 3]) { const { w, t, p } = slicing({ seed }), b = w.add('balloon_arch', at(-3.5, 0, 0)); w.shoot(b, 'balloons'); w.run(1); const e = w.events.find(e => e.kind === 'hurt' && e.who === p); assert.ok(e, kinds(w).join(' ')); assert.ok(e.thing === t && mine(w, e)); assert.ok(p.down > 0); assert.match(say(e), /cut|slicer/); w.run(20); assert.ok(!p.dead); w.physics.free(); }
});
test('slicer-bang: a bullet in the wall, a bang far off or a slicer without power cuts nobody', () => {
  const none = (w, p, s) => { w.run(1.5); assert.ok(!w.events.some(e => e.kind === 'hurt' && e.who === p), s); w.physics.free(); };
  { const { w, p } = slicing(); w.emit('shot', { at: at(0.4, 1.4, -1), dir: at(0, 0, -1), part: 'wall', loud: 0.45 }); none(w, p, 'wall'); }
  { const { w, p } = slicing(), b = w.add('balloon_arch', at(11, 0, 9)); w.shoot(b, 'balloons'); none(w, p, 'far'); }
  { const { w, t, p } = slicing(), b = w.add('balloon_arch', at(-3.5, 0, 0)); t.cut = true; w.shoot(b, 'balloons'); none(w, p, 'no power'); }
});
