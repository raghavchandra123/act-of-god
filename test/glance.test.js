import test from 'node:test';
import assert from 'node:assert/strict';
import { say } from '../src/sim/inspector.js';
import { at, lab, who, doing } from './bench.js';

const hang = w => w.add('double_chandelier', at(0, 3.5, 0)), facing = (p, x, z) => (p.yaw = Math.atan2(x - p.pos.x, z - p.pos.z));
test('everyone in the room who can see a chandelier come loose glances at it, and carries on', () => {
  const w = lab(), c = hang(w); w.add('christmas_tree', at(-10, 0, -10)); const chair = w.add('leather_armchair', at(9, 0, 0)), sitter = who(w, 9, 2), walker = who(w, -10, 3), idler = who(w, 0, 9); assert.ok(doing(w, sitter, chair, 'sit')); facing(sitter, 0, 0); facing(idler, 0, 0); walker.goTo(at(10, 0, 6)); w.run(0.5); const x = walker.pos.x; w.shoot(c, 'left chain'); w.run(0.5);
  for (const [name, p] of Object.entries({ sitter, walker, idler })) { assert.ok(p.glance, `the ${name} never looked`); assert.ok(p.glance.at.y > 2, name); assert.equal(p.freeze, 0, name); assert.equal(p.reaction, null, name); }
  w.run(1.5); for (const p of [sitter, walker, idler]) { assert.equal(p.glance, null); assert.ok(p.able && !p.fleeing); } assert.ok(sitter.using?.thing === chair); assert.ok(walker.pos.x > x + 2, 'the walker stopped');
});
test('someone right under it still stops and looks up', () => { const w = lab(), c = hang(w), p = who(w, 2.6, 0); w.shoot(c, 'left chain'); w.run(0.45); assert.equal(p.reaction?.kind, 'look_up'); assert.ok(p.freeze > 0); });
test('nobody glances through a wall, or in their sleep', () => { const w = lab(); w.addRoom({ id: 'next', min: { x: 14, y: 0, z: -14 }, max: { x: 30, y: 9, z: 14 } }); const c = hang(w), other = who(w, 15, 0), sleeper = who(w, 6, 0); facing(other, 0, 0); facing(sleeper, 0, 0); sleeper.asleep = true; sleeper.knock(30, null, null); w.shoot(c, 'left chain'); w.run(0.5); assert.ok(!other.glance && !sleeper.glance); });
test('roof snow is described as snow, not as a cornice that failed', () => { const w = lab({ outdoors: true }), s = w.add('roof_snow', at(0, 5, 0)); for (const part of ['cornice', 'snow guard']) assert.equal(say({ kind: 'snap', thing: s, part }), null); w.shoot(s, 'cornice'); w.run(2); const said = w.events.map(say).filter(Boolean).join(' '); assert.ok(!/cornice|failed/.test(said), said); assert.match(said, /Snow came off the roof/); });
