import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { describe } from '../src/play/describe.js';
import { say, sayLive } from '../src/sim/inspector.js';

const lab = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', name: 'Lab', min: { x: -20, y: 0, z: -14 }, max: { x: 20, y: 9, z: 14 } }); return w; };
const told = w => w.events.flatMap(e => [say(e), sayLive(e)]).filter(Boolean);

test('a lift whose cable is shot says that the brake caught it, and what the brake now does', () => {
  const w = lab(), l = w.add('lift', { x: 0, y: 0, z: 0 }), before = describe(w, l, 'brake').note;
  assert.match(describe(w, l, 'cable').note, /brake/); assert.doesNotMatch(before, /rolling/);
  w.shoot(l, 'cable'); w.run(1);
  assert.ok(told(w).some(s => /brake caught/i.test(s)), told(w).join(' ')); assert.ok(!told(w).some(s => /jammed/.test(s))); assert.notEqual(describe(w, l, 'brake').note, before);
});

test('with the brake gone the cable is all that holds the lift, and its label says so', () => {
  const w = lab(), l = w.add('lift', { x: 0, y: 0, z: 0 }), before = describe(w, l, 'cable').note; w.shoot(l, 'brake'); w.run(1); const after = describe(w, l, 'cable').note; assert.notEqual(after, before); assert.doesNotMatch(after, /brake/);
});

test('only what can roll is said to roll away, and what gave out is called by its name', () => {
  const w = lab(), door = w.add('revolving_door', { x: 0, y: 0, z: 0 }), wire = w.add('zip_line', { x: 8, y: 1.15, z: 0 }), cart = w.add('luggage_trolley', { x: -8, y: 0, z: 0 });
  assert.doesNotMatch(describe(w, door, 'bearing').note, /rolling/); assert.doesNotMatch(describe(w, wire, 'brake').note, /rolling/); assert.match(describe(w, cart, 'brake').note, /rolling/);
  w.shoot(door, 'bearing'); w.run(1); assert.ok(told(w).some(s => /bearing/.test(s)), told(w).join(' ')); assert.ok(!told(w).some(s => /brake/.test(s)));
});
