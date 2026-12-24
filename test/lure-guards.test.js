import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from '../src/sim/lure.js';
import { at, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), plain = { curious: 0.5, nervous: 0.3 }, add = (w, x, z, traits = {}, more = {}) => who(w, x, z, { ...more, traits: { ...plain, ...traits } }), guard = (w, x, z, jumpy = 0.9) => add(w, x, z, { jumpy }, { name: 'Bob Drax', role: 'guard' });
const same = (a, b, note = '') => assert.ok(a === b, `${note} ${a?.name ?? a} instead of ${b?.name ?? b}`), all = d => (d ? [d, ...(d.also ?? [])] : []), says = (d, p) => all(d).find(a => a.who === p) ?? null, open = (a, note) => { assert.ok(a, note); assert.deepEqual({ mood: a.mood, to: a.to }, { mood: 'unsure', to: null }, note); };
const NORTH = { x: 0, y: 0, z: -1 }, shot = (w, spot) => w.emit('shot', { at: spot, part: 'wall', dir: NORTH, loud: 0.45 }), until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); };

test('a nervous guard beside the hole draws his gun and stays: he is shown without a place, and the next one comes', () => {
  const w = lab(), g = guard(w, 1, -8), p = add(w, 6, -8), spot = at(0, 0.4, -8.5); w.run(0.3); const d = drawn(w, spot, { dir: NORTH }); same(d?.who, p); assert.ok(d.to); open(says(d, g), 'the guard'); const from = { ...g.pos }; shot(w, spot); assert.ok(until(w, 9, () => flat(p.pos, d.to) < 0.4)); assert.ok(g.drawn); assert.ok(flat(g.pos, from) < 0.1);
});
test('alone he is the one who is shown', () => { const w = lab(), g = guard(w, 1, -8), spot = at(0, 0.4, -8.5); w.run(0.3); const d = drawn(w, spot, { dir: NORTH }); same(d?.who, g); open(d); shot(w, spot); w.run(1); assert.ok(g.drawn); });
test('a calm guard comes as anybody does, and so does a nervous one when the bullet lands further off', () => { for (const [jumpy, x] of [[0.2, 1], [0.9, 5]]) { const w = lab(), g = guard(w, x, -8, jumpy), spot = at(0, 0.4, -8.5); w.run(0.3); const d = drawn(w, spot, { dir: NORTH }); same(d?.who, g); assert.ok(d.to); shot(w, spot); assert.ok(until(w, 9, () => flat(g.pos, d.to) < 0.4)); assert.ok(!g.drawn); } });
test('while he holds the gun nothing draws him away, and nobody is told so', () => { const w = lab(), g = guard(w, 1, -8); w.run(0.3); shot(w, at(0, 0.4, -8.5)); w.run(2); assert.ok(g.drawn); const spot = at(7, 0.1, -8), d = drawn(w, spot, { dir: NORTH }); same(d, null); const from = { ...g.pos }; shot(w, spot); w.run(5); assert.ok(flat(g.pos, from) < 0.1); });
test('who sees his thing break runs at the one he blames: neither of them comes to look, a third does', () => {
  const w = lab(), t = w.add('porcelain_vase', at(0, 0, -8)), a = add(w, -4, -8, {}, { name: 'Owen Marsh' }), b = add(w, 1.4, -8, {}, { name: 'Bea Holt' }), c = add(w, 5, -4, {}, { name: 'Cleo Finch' }); t.owner = a; w.run(0.3); const part = Object.keys(t.parts)[0], d = drawn(w, t.pos, { thing: t, part, dir: NORTH }); assert.equal(says(d, b), null, 'the one he blames'); open(says(d, a), 'the owner'); assert.ok(says(d, c), 'the third'); w.shoot(t, part, NORTH, null, { ...t.pos }); assert.ok(until(w, 3, () => a.fury)); same(a.fury.who, b); assert.ok(until(w, 4, () => c.lure || c.goal?.why)); assert.ok(!b.lure);
});
test('somebody who is being blamed or is in a rage is not drawn by a later noise either', () => {
  const w = lab(), t = w.add('porcelain_vase', at(0, 0, -8)), a = add(w, -8, -8, {}, { name: 'Owen Marsh' }), b = add(w, 1.4, -8, {}, { name: 'Bea Holt' }); t.owner = a; w.run(0.3); w.shoot(t, Object.keys(t.parts)[0], NORTH, null, { ...t.pos }); assert.ok(until(w, 3, () => a.fury)); const d = drawn(w, at(3, 0.1, -6), { gadget: 'whistler' }); for (const p of [a, b]) assert.equal(says(d, p), null, p.name);
});
