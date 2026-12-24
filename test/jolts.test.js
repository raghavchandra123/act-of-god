import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { at, lab, who, doing, kinds, mine } from './bench.js';

const MODELS = JSON.parse(readFileSync(new URL('../public/things.json', import.meta.url), 'utf8')).items, parts = n => MODELS[n].parts;
const watch = (w, t, s) => { const seen = []; for (let i = 0; i < s * 20; i++) { w.run(0.05); seen.push(t.slid ? { part: [t.slid.part].flat(), by: [...t.slid.by] } : null); } return seen; };
const size = m => (m ? Math.max(...m.by.map(Math.abs)) : 0), beats = seen => seen.filter((m, i) => m && !seen[i - 1]).length;

for (const [type, verb, shot, moves] of [['stand_mixer', 'cook', 'switch', ['hook']], ['belt_massager', 'jiggle', 'drive wheel', ['belt', 'drive wheel']], ['shoe_polisher', 'shine', 'switch', ['brushes']], ['meat_slicer', 'cook', 'switch', ['blade']]]) test(`${type}: what catches somebody can be seen to move, and stops again`, () => {
  const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 1.4, 0, { name: 'Casimir Quill' }); assert.ok(doing(w, p, t, verb)); assert.equal(t.slid ?? null, null); w.run(1.5); w.shoot(t, shot); for (let i = 0; i < 100 && !p.dead; i++) w.run(0.05); assert.equal(p.dead?.how, 'caught in the machinery');
  const seen = watch(w, t, 2), moved = seen.filter(Boolean); assert.ok(moved.length > 3, `moves for ${moved.length} steps`); assert.deepEqual([...new Set(moved.flatMap(m => m.part))].sort(), [...moves].sort()); for (const n of moves) assert.ok(parts(type).includes(n), n); assert.ok(moved.some(m => size(m) > 0.02) && moved.every(m => size(m) < 0.12)); assert.ok(new Set(moved.map(m => m.by.join())).size > 1, 'only one position'); assert.equal(seen.at(-1), null); w.physics.free();
});
for (const [type, verb, shots, shape] of [['flotation_tank', 'relax', ['lid strut', 'air vent'], 'flotation_tank_shut'], ['wall_bed', 'sleep', ['spring'], 'wall_bed']]) test(`${type}: three knocks from inside can be seen when the air runs out`, () => {
  const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 2.6, 0); assert.ok(doing(w, p, t, verb)); w.run(2); for (const s of shots) w.shoot(t, s); for (let i = 0; i < 1400 && !p.dead; i++) w.run(0.05); assert.equal(p.dead?.how, 'suffocated'); assert.equal(p.dead.event.time, w.events.findLast(e => e.kind === 'no_air').time);
  const seen = watch(w, t, 3), all = [...new Set(seen.filter(Boolean).flatMap(m => m.part))]; assert.equal(beats(seen), 3); for (const n of all) assert.ok(parts(shape).includes(n), n); assert.ok(all.length > 2); assert.equal(seen.at(-1), null); w.physics.free();
});
test('secret_bookcase: the same three knocks when the air behind it runs out, and the report stays as it was', () => {
  const w = lab(), t = w.add('secret_bookcase', at(0, 0, -13.6)), p = who(w, 0, -10); p.goUse(t, 'read'); for (let i = 0; i < 200 && !p.using; i++) w.run(0.05); w.shoot(t, 'red book'); w.run(1.5); assert.ok(p.trapped); w.shoot(t, 'pivot'); for (let i = 0; i < 1400 && !p.dead; i++) w.run(0.05); assert.equal(p.dead?.how, 'suffocated'); assert.ok(p.dead.hidden); const e = w.events.filter(e => e.kind === 'no_air'); assert.equal(e.length, 1); assert.equal(e[0].time, p.dead.event.time); assert.ok(mine(w, e[0])); assert.ok(!w.web(p.dead.event).includes(e[0]));
  const seen = watch(w, t, 3), all = [...new Set(seen.filter(Boolean).flatMap(m => m.part))]; assert.equal(beats(seen), 3); for (const n of all) assert.ok(parts('secret_bookcase').includes(n), n); assert.equal(seen.at(-1), null); w.physics.free();
});
test('whoever drowns under the ice comes up in the hole after a few seconds, and can be found there', () => {
  const w = lab({ outdoors: true }), l = w.add('frozen_lake', at(0, 0, 0)), p = who(w, 0, 0); w.run(0.3); for (let i = 0; i < 3; i++) w.shoot(l, 'sheet', { x: 0, y: -1, z: -0.2 }, null, at(0.3 * i, 0.1, 0)); for (let i = 0; i < 200 && !p.dead; i++) w.run(0.05); assert.equal(p.dead?.how, 'drowned'); assert.ok(p.dead.hidden, 'seen at once'); w.run(2); assert.ok(p.dead.hidden, 'up too soon');
  w.run(4); assert.ok(!p.dead.hidden, 'never comes up'); assert.ok(p.dead.afloat); assert.ok(l.holes.some(h => Math.hypot(h.at.x - p.pos.x, h.at.z - p.pos.z) < 0.01), 'not in the hole'); const e = w.events.find(e => e.kind === 'surfaces'); assert.ok(e?.who === p); assert.ok(mine(w, e)); assert.equal(kinds(w).filter(k => k === 'surfaces').length, 1);
  const q = who(w, 6, 0, { name: 'Bram Holt' }); q.yaw = -Math.PI / 2; w.run(3); assert.ok(p.dead.found, 'nobody finds it'); w.physics.free();
});
