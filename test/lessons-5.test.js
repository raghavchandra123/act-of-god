import test from 'node:test';
import assert from 'node:assert/strict';
import { choices } from '../src/play/choices.js';
import { dangers } from '../src/sim/dangers.js';
import { lit } from '../src/play/plan.js';
import { lesson, pull, until, verdict, visible, wall } from './school.js';

const led = b => { const g = choices(b.w, b.p); let r; do r = g.next(); while (!r.done); return r.value.led; };

test('free: the target spends the first forty seconds in the hall, with many ways to go', () => {
  for (const wait of [0, 10, 20, 30, 40]) { const b = lesson('free', wait), ways = led(b), near = dangers(b.w).filter(d => d.thing && d.room === b.p.room && visible(d.thing.pos)); assert.equal(b.p.room.id, 'hall'); assert.ok(ways.length >= 5, `${wait} s: ${ways.join(', ')}`); assert.ok(ways.includes('falls chandelier') && ways.includes('slides grand_piano'), ways.join(', ')); assert.ok(near.some(d => d.kind === 'shock' && d.thing.type === 'aquarium')); b.w.physics.free(); }
});
test('free: something that hangs, something that rolls and, once the others have moved away, something with power each kill him by accident', () => {
  for (const type of ['chandelier', 'grand_piano', 'aquarium']) {
    const crowded = type === 'aquarium', works = (crowded ? [38, 44, 50] : [2, 10, 38]).some(wait => [0, 1.5].some(high => {
      const b = lesson('free', wait), { w, p, lost } = b, ring = dangers(w).find(d => d.live && d.room === p.room && d.thing?.type === type); if (!ring) { w.physics.free(); return false; } const { spot, thing } = ring, on = () => lit(dangers(w), p).find(d => d.thing === thing), few = () => !crowded || w.people.filter(q => q !== p && !q.dead && q.room === p.room && Math.hypot(q.pos.x - thing.pos.x, q.pos.z - thing.pos.z) < 5).length < 2;
      wall(w, high ? { x: spot.x, y: high, z: -14 } : { x: spot.x, y: 0, z: spot.z }); if (until(w, 14, () => on() && few())) { pull(w, { thing, part: on().part }); until(w, 5, () => p.dead); } const ok = !!p.dead && p.dead.how !== 'shot' && verdict(w, p).verdict === 'accident' && lost() === null; w.physics.free(); return ok;
    })); assert.ok(works, type);
  }
});
