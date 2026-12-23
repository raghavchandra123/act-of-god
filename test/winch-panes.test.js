import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { at, kinds, mine, gadget } from './bench.js';

const house = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -30, y: 0, z: -14 }, max: { x: 0, y: 5, z: 0 } }); w.addRoom({ id: 'terrace', outdoors: true, min: { x: -30, y: 0, z: 0 }, max: { x: 0, y: 9, z: 14 } }); return w; };

test('a heavy thing dragged at a closed window breaks it and goes through, and the winch gets the blame', () => {
  for (const type of ['bookcase', 'banquet_table', 'grand_piano']) { const w = house(), t = w.add(type, at(-14.9, 0, -4)); w.run(0.3); gadget(w, 'winch', { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, to: { at: at(-14.9, 0.5, 7) } }); w.run(3); const e = w.events.find(e => e.kind === 'pane_breaks'); assert.ok(e, `${type} at z ${t.pos.z} broke nothing`); assert.equal(e.thing, t); assert.ok(mine(w, e)); assert.ok(t.pos.z > 0, `${type} stopped at ${t.pos.z}`); w.physics.free(); }
});
test('a tablecloth pulled towards the window leaves the table inside', () => { const w = house(), t = w.add('banquet_table', at(-14.9, 0, -4)); w.run(0.3); const was = { ...t.pos }; gadget(w, 'winch', { thing: t, part: 'cloth', at: { ...t.pos }, to: { at: at(-14.9, 0.5, 7) } }); w.run(3); assert.ok(Math.hypot(t.pos.x - was.x, t.pos.z - was.z) < 0.4); assert.ok(!w.events.some(e => e.kind === 'pane_breaks' && e.thing === t)); });
test('a thing held up by a wall stops being pulled and does not hammer on it', () => { const w = house(), t = w.add('bookcase', at(-4, 0, -4)); w.addWall(at(-3, 2.5, -4), at(0.2, 2.5, 4)); w.run(0.3); const from = w.events.length; gadget(w, 'winch', { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, to: { at: at(8, 1, -4) } }); w.run(3); const hits = w.events.slice(from).filter(e => e.kind === 'crash' && e.thing === t).length; assert.ok(hits > 0 && hits <= 6, `${hits} crashes`); assert.ok(t.pos.x < -3); });
