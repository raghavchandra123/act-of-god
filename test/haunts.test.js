import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/sim/contract.js';
import { haunts } from '../src/play/haunts.js';
import { purpose, ICONS } from '../src/play/plan.js';
import { evening, HOTELS } from './hotels.js';

test('the reminder names at most the two habits that come next, with what the target does there', () => {
  let two = 0; for (let i = 0; i < 8 || two < 5; i++) { assert.ok(i < HOTELS, `only ${two} evenings with both habits still to come`); const k = evening(i, 0), { world: w, target } = buildWorld(k); w.run(1); const P = w.evening.programme, own = k.evening.habits.flatMap(h => h.steps.map(s => P.things[s.thing])), all = haunts(w, target), got = all.filter(g => !g.own); assert.ok(all.length <= 2); if (all.length === got.length && !own.some(t => t === target.using?.thing || t === target.goal?.use)) { two++; assert.equal(got.length, 2, `evening ${i}`); } assert.equal(new Set(got.map(g => g.thing.id)).size, got.length);
    for (const { thing, verb } of got) { assert.ok(own.includes(thing)); assert.ok(ICONS.includes(purpose(verb)), verb); assert.ok(thing !== target.using?.thing && thing !== target.goal?.use); } const next = [...P.E.stops.slice(P.at), ...P.E.stops.slice(0, P.at)].filter(s => s.kind === 'habit').map(s => P.E.habits[s.habit].steps.map(q => P.things[q.thing])).find(L => L.some(t => t !== target.using?.thing && t !== target.goal?.use)); if (got.length) assert.ok(next.includes(got[0].thing)); w.physics.free();
  }
});
test('a habit whose object is gone, on fire or in use is left out, and a dead target has none', () => {
  const { world: w, target } = buildWorld(evening(1, 0)); w.run(1); const [first] = haunts(w, target); target.using = { thing: first.thing, verb: first.verb, left: 9, t: 0 }; assert.ok(haunts(w, target).every(g => g.thing !== first.thing)); target.using = null; first.thing.gone = true; assert.ok(haunts(w, target).every(g => g.thing !== first.thing)); first.thing.gone = false; first.thing.burning = { left: 5, total: 9 }; assert.ok(haunts(w, target).every(g => g.thing !== first.thing)); first.thing.burning = null; target.dead = { how: 'fell' }; assert.deepEqual(haunts(w, target), []); w.physics.free();
});
test('a world without an evening has nothing to remind of', () => { assert.deepEqual(haunts({ evening: null }, { dead: null }), []); });
