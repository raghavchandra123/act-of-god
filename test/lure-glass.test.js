import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from '../src/sim/lure.js';
import { fire } from '../src/sim/gadgets.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { route } from '../src/sim/nav.js';
import { pinned } from '../src/sim/habits-public.js';
import { World } from '../src/sim/world.js';
import { at, hotel, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), plain = { curious: 0.5, nervous: 0.3 }, add = (w, x, z, traits = {}, more = {}) => who(w, x, z, { ...more, traits: { ...plain, ...traits } });
const until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); }, sees = (w, p, spot) => !w.shielded(at(p.x, p.y + 1.6, p.z), spot), faces = (p, spot) => Math.cos(p.yaw - Math.atan2(spot.x - p.pos.x, spot.z - p.pos.z)) > 0.95;
const same = (a, b, note = '') => assert.ok(a === b, `${note} ${a?.name ?? a} instead of ${b?.name ?? b}`), whistles = (w, spot) => { const d = drawn(w, spot, { gadget: 'whistler' }); assert.ok(fire(w, 'whistler', { at: spot }).ok); return d; };
const zadie = () => { const w = hotel(), t = add(w, -16.2, 1.2, { curious: 0.98, nervous: 0.1 }, { name: 'Zadie Mirza', target: true }), noor = add(w, -8.7, -1.7, { curious: 0.81, nervous: 0.81 }, { name: 'Noor Bellweather' }); w.add('aquarium', at(-14.7, 0, -0.9)); w.run(0.5); return { w, t, noor }; };
const HOLE = at(-15, 0.11, -0.59), long = (w, p, spot, room) => { let far = 0, from = p.pos; for (const n of route(w, p.pos, p.room, { x: spot.x, y: room.min.y, z: spot.z }, room) ?? [{ x: 99, y: 0, z: 0 }]) { far += flat(from, n); from = n; } return far; };

test('a whistle behind the glass two metres from Zadie brings her to the window, although a nervous guest stands nearer by the door', () => {
  const { w, t, noor } = zadie(); assert.equal(w.roomAt(HOLE).id, 'dining'); assert.equal(t.room.id, 'terrace'); assert.equal(noor.room.id, 'dining'); assert.ok(flat(t.pos, HOLE) < 2.5 && flat(noor.pos, HOLE) < long(w, t, HOLE, noor.room)); const d = whistles(w, HOLE); same(d?.who, t); assert.ok(d.to, 'no place'); assert.ok(!d.also?.some(a => a.who === noor), 'no mark for her'); const was = { ...noor.pos };
  assert.ok(until(w, 8, () => flat(t.pos, d.to) < 0.4 && !t.path.length && faces(t, HOLE)), `${flat(t.pos, d.to)} m off`); assert.ok(sees(w, t.pos, HOLE)); assert.equal(t.room.id, 'terrace'); assert.ok(flat(noor.pos, was) < 0.1, 'and she stays');
});
test('while Zadie looks at one noise she turns to a newer one somewhere else', () => {
  const { w, t } = zadie(); whistles(w, HOLE); assert.ok(until(w, 9, () => t.reaction?.kind === 'inspect')); w.run(1); const spot = at(-20, 0.1, 4), d = whistles(w, spot); same(d?.who, t); assert.ok(until(w, 9, () => flat(t.pos, d.to) < 0.4 && !t.path.length && faces(t, spot)));
});
test('in the random hotels too people look through the window at a noise close behind it, when the way by the door is long', () => {
  let n = 0; for (let seed = 1; seed < 16 && n < 4; seed++) {
    const { world: w } = buildWorld(makeContract(seed * 7919, { level: 1 })); w.run(6); let found = null; for (const p of w.people) { if (!p.able || !p.room || p.job || p.goal?.why || p.fleeing || p.carrying || p.using || p.onStairs || pinned(p) || p.traits.nervous > 0.7 || p.traits.curious < 0.2) continue;
      const spot = [...Array(48).keys()].map(i => ({ x: p.pos.x + Math.sin(i * Math.PI / 8) * (1.5 + i / 16), y: p.pos.y + 0.1, z: p.pos.z + Math.cos(i * Math.PI / 8) * (1.5 + i / 16) })).find(q => { const r = w.roomAt(q); return r && r !== p.room && flat(p.pos, q) < 4 && sees(w, p.pos, q) && long(w, p, q, r) > 12; }); if (spot && drawn(w, spot, { gadget: 'whistler' })?.who === p) { found = { p, spot }; break; } }
    if (!found) { w.physics.free(); continue; } const { p, spot } = found, { room } = p, d = whistles(w, spot), note = `seed ${seed}, ${p.name}`; assert.ok(d.to, note); assert.ok(until(w, 12, () => flat(p.pos, d.to) < 0.4 && !p.path.length && faces(p, spot)), `${note}: ${flat(p.pos, d.to)} m off`); assert.ok(p.room === room, `${note} went round`); n++; w.physics.free();
  } assert.ok(n >= 3, String(n));
});
const suite = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: at(-8, 0, -8), max: at(8, 5, 0) }); w.addRoom({ id: 'bar', min: at(8, 0, -8), max: at(20, 5, 0) }); w.link('hall', 'bar', at(8, 0, -4)); return w; };
test('who can see the spot from the next room is as near as it looks, not as far as the way round', () => {
  const w = suite(), p = add(w, 9, -4), far = add(w, 2, -7), spot = at(5, 0.1, -4), d = drawn(w, spot); same(d?.who, p); assert.ok(flat(d.to, spot) < 1.4, 'goes in when the door is close'); void far;
});
test('nobody can stand beside the spot: they come as near as they can and look from there', () => {
  const w = lab(); for (const x of [-3.2, 0, 3.2]) for (const z of [-3.4, -1.7, 0, 1.7, 3.4]) w.add('billiard_table', at(x, 0, z)); const p = add(w, 9, 0), spot = at(0, 1, 0); w.run(0.2); const d = whistles(w, spot); same(d?.who, p); assert.ok(d.to, 'no place'); assert.ok(flat(d.to, spot) > 3 && flat(d.to, spot) < 8, `${flat(d.to, spot)}`); assert.ok(until(w, 9, () => flat(p.pos, d.to) < 0.4 && !p.path.length && faces(p, spot)));
});
test('no place to look from: they stop and turn towards it, and the scope shows them without a place', () => {
  const w = suite(), p = add(w, 12, -1, { curious: 0.95 }), spot = at(2, 1, -7); const bed = w.add('bookcase', at(4, 0, -2)); bed.burning = { cause: w.emit('ignite', { thing: bed, at: bed.pos, loud: 0 }) }; bed.half.y = 2; const d = whistles(w, spot); if (!d) return assert.fail('nobody'); same(d.who, p); assert.equal(d.to, null); assert.ok(until(w, 3, () => faces(p, spot))); assert.ok(flat(p.pos, at(12, 0, -1)) < 0.3);
});
test('a jumpy person beside a whistle backs away, and the next one still comes', () => {
  const w = lab(), shy = add(w, 1.5, 0, { nervous: 0.85 }), p = add(w, -5, 0), spot = at(0, 0.1, 0), d = whistles(w, spot), said = [d, ...(d?.also ?? [])]; assert.equal(said.find(a => a?.who === shy)?.mood, 'afraid'); assert.equal(said.find(a => a?.who === p)?.mood, 'curious'); assert.ok(until(w, 8, () => flat(p.pos, spot) < 1.5)); assert.ok(flat(shy.pos, spot) > 3.5);
});
test('a jumpy person with the wall at their back cannot back away: they leave the room, and the scope shows where', () => {
  const w = hotel(), t = add(w, 11.2, -4.6, { curious: 0.15, nervous: 0.95 }, { name: 'Cordelia Rothmere', target: true }), hole = at(13.7, 0, -4.6), dir = { x: 0, y: -0.1, z: -1 }; assert.equal(t.room.id, 'bar'); w.run(0.3); const d = drawn(w, hole, { dir }); same(d?.who, t); assert.equal(d.mood, 'afraid'); assert.ok(d.to, 'no place'); assert.notEqual(w.roomAt(d.to)?.id, 'bar');
  w.emit('shot', { at: hole, part: 'wall', loud: 0.45, dir }); assert.ok(until(w, 12, () => flat(t.pos, d.to) < 0.4), `${flat(t.pos, d.to).toFixed(2)} m off, in ${t.room.id}`); w.physics.free();
});
