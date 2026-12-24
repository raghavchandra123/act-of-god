import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { dangers, EYE } from '../src/sim/dangers.js';
import { at } from './bench.js';

const PARKED = [['whisky_cask', 'chock'], ['grand_piano', 'wheel brake'], ['carving_station', 'wheel'], ['snowmobile', 'brake line'], ['signal_cannon', 'wheel chock']], NARROW = PARKED.filter(([type]) => type !== 'grand_piano');
const two = (outdoors, low = 0) => { const w = new World({ seed: 5 }); w.addRoom({ id: 'a', min: at(-8, 0, 2), max: at(8, 5, 14), outdoors }); w.addRoom({ id: 'b', min: at(-8, low, -20), max: at(8, 5, 2), outdoors }); if (!outdoors) w.link('a', 'b', at(0, 0, 2)); return w; };
const went = (w, type, part, z, yaw, s = 6) => { const t = w.add(type, at(0, 0, z), { room: 'a', yaw }); w.run(0.3); const { d } = dangers(w, EYE, t).find(l => l.part === part && l.rolls).rolls, was = { ...t.pos }, n = w.events.length; w.shoot(t, part, { x: d.x, y: -0.1, z: d.z }, null, { x: t.pos.x, y: t.pos.y, z: t.pos.z + t.half.z }); w.run(s); return { t, far: (t.pos.x - was.x) * d.x + (t.pos.z - was.z) * d.z, noise: w.events.slice(n).filter(e => ['crash', 'rattle'].includes(e.kind)).length }; };

for (const [outdoors, all, where] of [[true, PARKED, 'outdoors'], [false, NARROW, 'through a door']]) test(`${where}, a thing rolls from one floor to the next at the same height as if there were no border`, () => {
  const wrong = []; for (const [type, part] of all) { const w = two(true), { far: free } = went((w.addRoom({ id: 'c', min: at(-8, 0, 40), max: at(8, 5, 70), outdoors: true }), w), type, part, 68, 0); w.physics.free(); for (const yaw of outdoors ? [0, 0.15] : [0]) for (const z of [4.5, 6, 7.3, 9, 11]) { const v = two(outdoors), r = went(v, type, part, z, yaw); if (Math.abs(r.far - free) > 0.3 || r.noise) wrong.push(`${type} from ${z} turned ${yaw}: ${r.far.toFixed(1)} m instead of ${free.toFixed(1)}${r.noise ? ', with a crash' : ''}`); v.physics.free(); } } assert.equal(wrong.length, 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join('; ')}`);
});
test('a step up still stops it', () => { const w = two(true, 0.4), { far } = went(w, 'whisky_cask', 'chock', 8, 0); assert.ok(far < 6, far.toFixed(1)); w.physics.free(); });
test('a drop is still a drop', () => { const w = two(true, -1), { t } = went(w, 'whisky_cask', 'chock', 5, 0, 4); assert.ok(t.pos.y < 0, t.pos.y.toFixed(1)); w.physics.free(); });
test('what falls on the joined floor stays on it, also right on the border', () => {
  for (const type of ['grand_piano', 'whisky_cask', 'wine_glass', 'curling_stone', 'chandelier']) for (const z of [2, 2.2, 8]) for (const y of [0.5, 4]) { const w = two(true), t = w.add(type, at(0.3, y, z), { room: 'a' }); if (t.fixed) w.release(t, null); w.run(4); assert.ok(t.gone || t.pos.y > 0 && t.pos.y < 2.5, `${type} from ${y} m at ${z}: ${t.pos.y.toFixed(2)}`); w.physics.free(); }
});
