import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { THINGS } from '../src/sim/things.js';
import { PUBLIC_THINGS } from '../src/sim/things-public.js';
import { BACKROOMS } from '../src/sim/things-backrooms.js';
import { OUTSIDE } from '../src/sim/things-outside.js';
import { ROLES } from '../src/sim/roles.js';
import { PUBLIC_ROLES, visit } from '../src/sim/habits-public.js';
import { BACKROOM_ROLES } from '../src/sim/habits-backrooms.js';
import { ROLES_OUTSIDE } from '../src/sim/habits-outside.js';
import { FLUIDS } from '../src/sim/materials.js';
import { fire } from '../src/sim/gadgets.js';

const hotel = () => { const w = new World({ seed: 5 }); for (const [id, x0, x1, h] of [['hall', -8, 8, 9.4], ['bar', 8, 20, 4.4]]) w.addRoom({ id, name: id[0].toUpperCase() + id.slice(1), min: { x: x0, y: 0, z: -7 }, max: { x: x1, y: h, z: 7 } }); w.link('hall', 'bar', { x: 8, y: 0, z: 0 }); for (const r of w.rooms.values()) r.lamps = 1; return w; };
const who = (w, x, z, o = {}) => { const p = new Person(w, { name: 'Ann Quill', traits: {}, ...o, at: { x, y: 0, z } }); p.wander = false; w.people.push(p); return p; };
const until = (w, s, ok) => { for (let i = 0; i < s * 60 && !ok(); i++) w.step(); return ok(); };

test('no maker\'s object or part rule quietly replaces another\'s, and every part and filling is known', () => {
  for (const [k, t] of [...Object.entries(PUBLIC_THINGS), ...Object.entries(BACKROOMS), ...Object.entries(OUTSIDE)]) assert.equal(THINGS[k], t, k); for (const [k, r] of [...Object.entries(PUBLIC_ROLES), ...Object.entries(BACKROOM_ROLES), ...Object.entries(ROLES_OUTSIDE)]) assert.equal(ROLES[k], r, k);
  for (const [k, t] of Object.entries(THINGS)) { for (const p of t.parts) assert.ok(p.role === 'body' || ROLES[p.role], `${k}: ${p.role}`); if (t.holds) assert.ok(FLUIDS[t.holds.fluid], `${k}: ${t.holds.fluid}`); } assert.notEqual(THINGS.floor_polisher.holds.fluid, THINGS.shoe_polisher.holds.fluid);
});
test('someone sent to a room keeps off food they know they cannot eat, until its card is shot', () => { for (const shot of [false, true]) { const w = hotel(), t = w.add('chocolate_box', { x: 14, y: 0, z: 0 }), p = who(w, 5, 0, { traits: { allergy: 'nuts' } }); if (shot) w.shoot(t, 'ingredients card'); w.run(9); p.leave(); assert.ok(visit(w, p, w.rooms.get('bar'), null)); assert.equal(until(w, 20, () => p.using?.thing === t), shot); } });
test('the pendulum is not stopped by a tray in somebody\'s hands', () => {
  const w = hotel(), d = w.add('foucault_pendulum', { x: -3, y: 0.3, z: 0 }), t = w.add('cocoa_tray', { x: 6, y: 0, z: 5 }); w.run(0.3); const c = who(w, d.pivot.x, 0.85); c.yaw = Math.PI; c.freeze = 99; t.collider.setSensor(true); t.body.setBodyType(1, true); t.carrier = c; c.carrying = t;
  w.shoot(d, 'tie cord'); let far = -9; for (let i = 0; i < 420; i++) { w.step(); far = Math.max(far, d.pos.x); } assert.ok(far > d.pivot.x + 1, `reached ${far - d.pivot.x} past the middle`);
});
test('a heater without liquid that runs away with itself gets hot until it burns; a running belt or an untouched heater does not', () => {
  const w = hotel(), blanket = w.add('electric_blanket', { x: -5, y: 0.03, z: 0 }), belt = w.add('treadmill', { x: 0, y: 0, z: 4 }), lamp = w.add('desk_lamp', { x: 14, y: 0, z: 3 }), cool = w.add('desk_lamp', { x: 14, y: 0, z: -3 }); w.run(0.5);
  w.shoot(blanket, 'controller'); w.shoot(belt, 'speed dial'); assert.ok(blanket.runaway && belt.runaway); w.run(1); const early = blanket.temp; w.run(3); assert.ok(blanket.burning || blanket.temp > early + 15, `${early} then ${blanket.temp}`);
  assert.ok(until(w, 40, () => blanket.burning), `only ${blanket.temp}`); assert.ok(w.chain(blanket.burning.cause).some(e => e.kind === 'shot')); assert.ok(belt.temp < 60, `belt at ${belt.temp}`);
  assert.ok(fire(w, 'thumb', { thing: lamp, at: lamp.pos }).ok); assert.ok(until(w, 40, () => lamp.scorching), `lamp at ${lamp.temp}`); assert.ok(w.chain(lamp.scorching).some(e => e.kind === 'gadget')); assert.ok(cool.temp < 40, `cool lamp at ${cool.temp}`);
});
test('what is turned by hand is also felt where it now stands', () => {
  const w = hotel(), t = w.add('writing_desk', { x: 0, y: 0, z: 0 }), [a, , b] = t.def.size, at = { x: 0, y: 0.4, z: Math.max(a, b) / 2 - 0.05 }; assert.ok(Math.abs(a - b) > 0.4); const before = t.gap(at); t.face(Math.PI / 2); assert.ok(a > b ? before > 0.1 && t.gap(at) < 0.01 : before < 0.01 && t.gap(at) > 0.1, `${before} then ${t.gap(at)}`);
});
test('the camera hangs on by its bracket and lives by its cable: shot through, the cable spits, the camera stops and stays up', () => { const w = hotel(), t = w.add('security_camera', { x: -4, y: 2.6, z: -6.8 }); w.run(0.3); assert.ok(w.powered(t)); w.shoot(t, 'cable'); w.run(1); assert.ok(!w.powered(t) && t.fixed && t.live); assert.ok(w.chain(w.events.find(e => e.kind === 'live_end')).some(e => e.kind === 'shot')); });
test('a hit on the hand makes a carrier let go of the tray, and the report says so', () => {
  const w = hotel(), t = w.add('cocoa_tray', { x: 0, y: 0, z: 1 }), c = who(w, 0, 0, { role: 'cleaner' }); w.run(0.3); c.freeze = 99; t.collider.setSensor(true); t.body.setBodyType(1, true); t.carrier = c; c.carrying = t; w.run(0.1); assert.equal(t.carrier, c);
  c.shot('hand', w.emit('shot', { at: { ...c.pos, y: 1 }, who: c, loud: 0.5 })); w.run(2); const e = w.events.filter(e => e.kind === 'fumbles'); assert.equal(e.length, 1); assert.ok(e[0].thing === t); assert.ok(t.carrier === null); assert.ok(c.carrying === null); assert.ok(!c.dead); assert.ok(t.pos.y < 0.5, `still ${t.pos.y} up`); assert.ok(t.parts.mugs.broken); assert.ok(!w.events.some(e => e.kind === 'dropped'));
});
test('nobody walks out through a bolted door or off a bucking bull, however often they are startled', () => {
  const w = hotel(), hut = w.add('fishing_hut', { x: 0, y: 0, z: 0 }), p = who(w, 0, 4); p.goUse(hut, 'fish'); w.run(6); assert.equal(p.using?.verb, 'fish'); w.shoot(hut, 'door bolt'); for (let i = 0; i < 3; i++) { w.run(0.6); w.shoot(hut, 'planks'); } w.run(1.5); assert.ok(p.using?.thing === hut || p.trapped?.thing === hut); assert.ok(!w.events.some(e => e.kind === 'wary' && e.who === p));
  const v = hotel(), bull = v.add('mechanical_bull', { x: 14, y: 0, z: 0 }), q = who(v, 14, 4); q.goUse(bull, 'ride'); v.run(6); assert.equal(q.using?.verb, 'ride'); for (let i = 0; i < 2; i++) { v.shoot(bull, 'mat'); v.run(0.5); } v.shoot(bull, 'speed dial'); for (let i = 0; i < 40 && !v.events.some(e => e.kind === 'thrown'); i++) v.run(0.1); assert.ok(v.events.some(e => e.kind === 'thrown' && e.who === q)); assert.ok(!v.events.some(e => e.kind === 'wary' && e.who === q));
});
test('a hut or a yacht that has been knocked over stays where it fell, even with its line cut', () => {
  for (const type of ['fishing_hut', 'ice_yacht']) { const w = hotel(), t = w.add(type, { x: 0, y: 0.01, z: 0 }); w.run(0.5); w.topple(t, { x: 1, y: 0, z: 0 }, w.emit('test')); w.run(3); const from = { ...t.pos }; w.shoot(t, Object.values(t.parts).find(p => p.role === 'tether').name); w.run(4); assert.ok(t.up < 0.8, `${type} still stands`); assert.ok(Math.hypot(t.pos.x - from.x, t.pos.z - from.z) < 0.3, `${type} moved`); assert.ok((t.moving ?? null) === null); }
});
