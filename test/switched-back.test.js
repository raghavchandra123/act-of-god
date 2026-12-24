import test from 'node:test';
import assert from 'node:assert/strict';
import { soak } from '../src/sim/fields.js';
import { at, lab, who, mine } from './bench.js';

const of = (w, kind, type = null) => w.events.filter(e => e.kind === kind && (!type || e.thing?.type === type)), until = (w, f, s) => { for (let i = 0; i < s * 10 && !f(); i++) w.run(0.1); return f(); };
const flood = (w, x, z, litres = 40) => w.pour('water', litres, at(x, 0.1, z), 15, w.emit('spill', { at: at(x, 0, z), room: w.rooms.get('lab'), fluid: 'water', loud: 0.2, cause: w.emit('shot', { at: at(x, 0, z) }) }), w.rooms.get('lab'));
const scene = (...things) => { const w = lab(); w.add('fuse_box', at(-8, 1.5, -10)); const ts = things.map(([type, x, z]) => w.add(type, at(x, 0, z))), p = who(w, -6, 0, { role: 'engineer', name: 'Tobias Reed' }); w.run(0.3); for (const t of ts) t.on = true; return { w, ts, p, on: () => w.circuits.get('lab').on, resets: () => of(w, 'repaired', 'fuse_box').length }; };

test('switched-back: he sees the fuse go again at once, pulls the plug of what blew it, and only then switches the power on again', () => {
  for (const type of ['jukebox', 'aquarium', 'television', 'desk_lamp', 'treadmill']) { const s = scene([type, 3, 2]), [t] = s.ts; flood(s.w, 3, 2); s.w.run(170); assert.equal(s.resets(), 2, `${type}: ${s.resets()} times`); assert.ok(!t.live && !t.on, `${type} is still plugged in`); assert.ok(s.on(), `${type}: the power stays off`); const [first, last] = of(s.w, 'repaired', 'fuse_box'), pulled = of(s.w, 'repaired', type).at(-1); assert.ok(pulled.time > first.time && pulled.time < last.time, `${type}: before he tried again`); assert.ok(!s.p.dead && !s.p.job, type); s.w.physics.free(); }
});
test('switched-back: the first time stays deadly, the second does not', () => {
  const s = scene(['jukebox', 3, 2]); flood(s.w, 3, 2); assert.ok(until(s.w, () => of(s.w, 'fuse_trips').length === 1, 10)); const stand = name => { const p = who(s.w, 3, 3.1, { name }); p.idle = 999; return p; }, a = stand('Ada Quill'); assert.ok(until(s.w, () => s.resets() === 1, 60)); s.w.run(0.5); assert.equal(a.dead?.how, 'electrocuted'); assert.ok(mine(s.w, a.dead.event));
  assert.ok(until(s.w, () => of(s.w, 'fuse_trips').length === 2, 5)); s.w.run(0.5); const b = stand('Bram Holt'); assert.ok(until(s.w, () => s.resets() === 2, 120)); s.w.run(10); assert.ok(!b.dead); s.w.physics.free();
});
test('switched-back: with two live things in the water he sees to both before he tries again', () => {
  const s = scene(['jukebox', 4, 2], ['fruit_machine', 2, 2]); flood(s.w, 3, 2, 60); s.w.run(2); assert.ok(of(s.w, 'live_puddle').length < 3, `${of(s.w, 'live_puddle').length} times live`); s.w.run(200); assert.equal(s.resets(), 2); for (const t of s.ts) assert.ok(!t.live && !t.on, t.type); assert.ok(s.on()); s.w.physics.free();
});
test('switched-back: whoever is knocked down on the way to it goes there again', () => {
  const s = scene(['jukebox', 3, 2]); flood(s.w, 3, 2); assert.ok(until(s.w, () => s.resets() === 1, 60)); assert.ok(until(s.w, () => s.p.goal?.use?.type === 'jukebox', 20), 'he never sets off for it'); s.p.knock(3, null); s.w.run(150); assert.equal(s.resets(), 2); assert.ok(!s.ts[0].live && s.on()); s.w.physics.free();
});
test('switched-back: whoever has not seen it fail tries it once themselves', () => {
  const s = scene(['jukebox', 3, 2]); flood(s.w, 3, 2); assert.ok(until(s.w, () => s.resets() === 1, 60)); s.w.run(1); s.p.die('struck', null); const q = who(s.w, -6, 4, { role: 'engineer', name: 'Pip Hart' }); s.w.run(170); assert.equal(s.resets(), 3); assert.ok(!s.ts[0].live && s.on() && !q.dead); s.w.physics.free();
});
test('switched-back: what sparks again in his hands is left unplugged', () => {
  const s = scene(['jukebox', 3, 2]), [t] = s.ts, wet = s.w.emit('shot', { at: at(0, 0, 0) }); for (let i = 0; i < 480; i++) { soak(s.w, t, 0.3, wet); s.w.run(0.25); } assert.ok(!t.live && !t.on); assert.equal(of(s.w, 'repaired', 'jukebox').length, 2); assert.ok(!s.p.job); s.w.physics.free();
});
test('switched-back: a repair that takes longer than a minute and a half leaves the engineer free for the next one', () => {
  const s = scene(['jukebox', 3, 2], ['television', -3, 6]); s.w.emit('short', { thing: s.ts[0], loud: 0.6, cause: null }); assert.ok(until(s.w, () => !!s.p.job, 5)); s.p.job.since -= 89; assert.ok(until(s.w, () => of(s.w, 'repaired', 'jukebox').length === 1, 60)); s.w.run(5); s.w.emit('short', { thing: s.ts[1], loud: 0.6, cause: null }); assert.ok(until(s.w, () => of(s.w, 'repaired', 'television').length === 1, 60), 'he never works again'); s.w.physics.free();
});
