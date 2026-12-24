import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/sim/contract.js';
import { seek } from './hotels.js';

const BAD = ['death', 'ignite', 'explosion', 'eruption', 'fall', 'topple', 'shatter', 'live_puddle', 'short', 'slipped', 'spill', 'fumbles'], line = e => `${e.time.toFixed(0)} s ${e.kind} ${e.who?.name ?? e.thing?.type ?? ''} ${e.on ?? e.fluid ?? ''} because of ${e.cause?.kind ?? 'nothing'} ${e.cause?.thing?.type ?? ''}`;

test('ten minutes of a stormy evening in which nobody plays: nobody slips or drops anything, and nothing breaks, spills or burns', () => {
  const { world } = buildWorld(seek(() => true, n => n.weather === 'storm')); world.run(600); const bad = world.events.filter(e => BAD.includes(e.kind)); world.physics.free(); assert.deepEqual(bad.slice(0, 5).map(line), [], `${bad.length} in all`);
});
