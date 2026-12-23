import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';

const BAD = ['death', 'ignite', 'explosion', 'eruption', 'fall', 'topple', 'shatter', 'live_puddle', 'short'];

export function quiet(seeds) {
  for (const s of seeds) test(`seed ${s}: nobody plays: nobody dies, nothing breaks, the target keeps busy and sees three rooms within five minutes`, () => {
    const { world, target } = buildWorld(makeContract(s)), rooms = new Set(), busy = () => world.events.filter(e => e.kind === 'uses' && e.who === target).length; let early = 0; for (let i = 0; i < 300 && (i < 120 || rooms.size < 3); i++) { world.run(1); rooms.add(target.room.id); if (i === 119) early = busy(); }
    const bad = world.events.filter(e => BAD.includes(e.kind)).map(e => `seed ${s} ${e.kind} ${e.thing?.type ?? ''} ${e.how ?? ''}`); world.physics.free();
    assert.deepEqual([...new Set(bad)].slice(0, 5), []); assert.ok(early >= 2, `seed ${s} did ${early} things in two minutes`); assert.ok(rooms.size >= 3, `seed ${s} only saw ${[...rooms]}`);
  });
}
