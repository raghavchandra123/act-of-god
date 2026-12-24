import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { at, lab, who } from './bench.js';

test('guests, staff and the target get up after a slip and go on with their evening', () => {
  for (const seed of [101, 2027, 4242]) {
    const { world: w, target } = buildWorld(makeContract(seed)); w.run(10); const people = w.people.filter(p => p.able && p.wander && !p.onStairs), from = new Map(); assert.ok(people.includes(target) && people.length > 4, `seed ${seed}: only ${people.length} people about`);
    for (const p of people) { p.goal = { ...p.goal, run: false }; p.slip(1e6, null, 1); from.set(p, w.events.length); }
    const down = new Set(); for (let i = 0; i < 60; i++) { for (const p of people) if (p.dead || p.down > 0) down.add(p); w.step(); } assert.deepEqual(people.filter(p => !down.has(p)).map(p => p.name), [], 'who did not fall');
    w.run(75); const stuck = people.filter(p => p.able && !w.events.slice(from.get(p)).some(e => e.who === p && e.kind === 'uses') && !p.path.length); assert.deepEqual(stuck.map(p => `${p.name} ${p.role} ${p.state}`), [], `seed ${seed}`); w.physics.free();
  }
});
const yard = w => { w.addRoom({ id: 'yard', min: at(-14, 0, 14), max: at(14, 9, 40), outdoors: true }); w.link('lab', 'yard', at(0, 0, 14), { width: 2 }); };
test('someone who is knocked down while fleeing gets up and goes on fleeing', () => {
  const w = lab(); yard(w); const p = who(w, 0, -10); w.run(0.2); p.flee(at(0, 0, -12), w.emit('ignite', { at: at(0, 0, -12) })); w.run(1); assert.ok(p.path.length && p.goal.run);
  p.knock(4, w.emit('test')); assert.equal(p.path.length, 0); w.run(3); assert.equal(p.room.id, 'lab'); w.run(9); assert.ok(p.able); assert.equal(p.room.id, 'yard'); assert.equal(w.events.filter(e => e.kind === 'flees' && e.who === p).length, 1);
});
test('whoever gets up from a slip treads carefully for a moment, and can slip again later', () => {
  const w = lab(), p = who(w, 0, 0), falls = () => w.events.filter(e => e.kind === 'slipped').length; w.run(0.2); p.slip(1e6, null, 1); assert.equal(falls(), 1); while (p.down > 0) w.step(); p.slip(1e6, null, 1); assert.equal(falls(), 1); w.run(3.5); p.slip(1e6, null, 1); assert.equal(falls(), 2);
});
test('a light touch does not protect anyone from the blow that follows it', () => {
  const blows = (...list) => { const w = lab(), p = who(w, 0, 0), cause = w.emit('test'); w.run(0.2); for (const energy of list) { p.hurt({ energy, how: 'crushed', cause }); w.run(0.1); } return [w.events.filter(e => e.kind === 'hurt').length, !!p.dead]; };
  assert.deepEqual(blows(10, 100), [1, false]); assert.deepEqual(blows(10, 500), [0, true]); assert.deepEqual(blows(100, 100), [1, false]); assert.deepEqual(blows(100, 500), [1, true]); assert.deepEqual(blows(20, 20, 20), [0, false]);
});
