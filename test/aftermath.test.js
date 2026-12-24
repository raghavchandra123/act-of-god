import test from 'node:test';
import assert from 'node:assert/strict';
import { dangers } from '../src/sim/dangers.js';
import { bare } from '../src/sim/mishaps.js';
import * as short from '../src/play/short.js';
import { evening } from './hotels.js';
import { buildWorld } from '../src/sim/contract.js';
import { at, lab, who } from './bench.js';

const left = w => short.left(dangers(w)).map(d => `${d.icon} ${d.text}`), near = w => who(w, 9, 9);

test('a broken thing on live mains is still dangerous, until the power is off', () => {
  const w = lab(), t = w.add('hotel_sign', at(0, 1, 0)), cause = w.emit('shot', { thing: t, part: 'left bolt' }); near(w); w.run(0.2); assert.deepEqual(left(w), []);
  bare(w, t, cause); assert.deepEqual(left(w), ['spark Hotel sign']); for (const c of w.circuits.values()) c.on = false; assert.deepEqual(left(w), []);
});
test('live water, burning spirits and a gas cloud are each named after what they came from', () => {
  const w = lab(), tub = w.add('bathtub', at(-8, 0, 0)), drum = w.add('cooking_oil_drum', at(8, 0, 0)), pool = (thing, more) => w.puddles.push({ at: at(thing.pos.x, 0, thing.pos.z + 2), r: 1.2, cause: { thing }, ...more }); near(w); w.run(0.1); assert.deepEqual(left(w), []);
  pool(tub, { live: { cause: null } }); assert.deepEqual(left(w), ['spark Bathtub']); pool(drum, { burning: true }); assert.deepEqual(left(w), ['spark Bathtub', 'flame Drum']); pool(tub, { fuming: true }); assert.ok(left(w).includes('gas Bathtub'));
});
test('water nobody can be blamed for is only called what it is', () => { const w = lab(); near(w); w.puddles.push({ at: at(0, 0, 0), r: 1, cause: null, live: { cause: null } }); assert.deepEqual(left(w), ['spark Live water']); });
test('a machine that runs wild is dangerous, the same machine without power is not', () => {
  const w = lab(), t = w.add('meat_slicer', at(0, 0, 0)); near(w); w.run(0.1); assert.deepEqual(left(w), []); t.on = true; t.runaway = { cause: null }; assert.deepEqual(left(w), ['blade Meat slicer']); for (const c of w.circuits.values()) c.on = false; assert.deepEqual(left(w), []);
});
test('nothing is left over in an evening nobody has touched', () => { for (const i of [0, 3, 6]) { const { world: w } = buildWorld(evening(i, 0)); w.run(6); assert.deepEqual(left(w), [], `evening ${i}`); } });
test('names on the slip have at most two words', () => { const w = lab(); near(w); for (const t of ['suit_of_armour', 'cooking_oil_drum', 'walk_in_freezer']) { const [d] = short.left([{ thing: { type: t, def: {} }, kind: 'shock', live: true, armed: true }]); assert.ok(d.text.split(' ').length <= 2, d.text); } });
