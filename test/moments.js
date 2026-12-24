import test from 'node:test';
import assert from 'node:assert/strict';
import { dangers } from '../src/sim/dangers.js';
import { buildWorld } from '../src/sim/contract.js';
import { lit } from '../src/play/plan.js';
import { evening, HOTELS } from './hotels.js';
import { aimAt } from './spots.js';

export const moments = (from, to) => test(`evenings ${from} to ${to - 1}: a shot at the moment the ring lights up under the target hits them`, () => {
  let all = 0, hurt = 0, dead = 0; const missed = []; for (let i = from; i < to; i++) for (const skip of [6, 60]) {
    const { world: w, target } = buildWorld(evening(i % HOTELS, Math.floor(i / HOTELS), 1 + i % 6)); w.run(skip); let d; for (let n = 0; n < 700 && !d && !target.dead; n++) { w.run(0.2); d = lit(dangers(w), target).find(d => d.thing && d.part); }
    if (d) { const since = w.events.length; all++; w.shoot(d.thing, d.part, aimAt(d.thing), null, d.aim ?? null); w.run(d.wait + 4); const hit = !!target.dead || w.events.slice(since).some(e => e.kind === 'hurt' && e.who === target); hurt += hit; dead += !!target.dead; if (!hit) missed.push(`evening ${i} from ${skip} s: ${d.kind} of ${d.thing.type} ${d.part}`); } w.physics.free();
  }
  console.log(`${dead} dead and ${hurt} hurt of ${all}; missed: ${missed.join('; ') || 'none'}`); assert.ok(all >= (to - from), `lit only ${all} times`); assert.ok(hurt / all >= 0.85, `${hurt} of ${all} hurt; missed: ${missed.join('; ')}`);
});
