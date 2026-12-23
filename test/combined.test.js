import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { inspect } from '../src/sim/inspector.js';
import { THINGS } from '../src/sim/things.js';
import { fire } from '../src/sim/gadgets.js';
import { offers, fresh } from '../src/play/career.js';

const stage = () => { const b = buildWorld(makeContract(7)), { world: w, target: p } = b, r = w.rooms.get('hall'); for (const t of [...w.things.values()]) if (t.room === r) w.remove?.(t) ?? (t.gone = true); for (const q of w.people) if (q !== p) q.pos = { x: 20, y: 0, z: 8 }; p.leave(); p.wander = false; p.room = r; p.pos = { x: 3, y: 0, z: -6 }; p.traits.nervous = 0; return b; };

test('spilling a drink and then dropping a live wire in it counts both', () => {
  const { world: w, target: p } = stage(), tower = w.add('champagne_tower', { x: 3.6, y: THINGS.champagne_tower.size[1] / 2, z: -6 }, { room: 'hall' }), stack = w.add('desk_lamp', { x: 1.95, y: 0.3, z: -6 }, { room: 'hall' });
  p.traits.curious = 0; w.shoot(tower, 'glasses'); w.run(1); p.down = 0; w.shoot(stack, 'cable'); w.run(3); assert.equal(p.dead?.how, 'electrocuted'); const v = inspect(w, p, []); assert.ok(v.links >= 3, v.story.join(' ')); assert.match(v.story.join(' '), /champagne tower/); assert.match(v.story.join(' '), /desk lamp/);
});

test('luring the target under something counts the lure', () => {
  const { world: w, target: p } = stage(), c = w.add('chandelier', { x: 7, y: 4, z: -6 }, { room: 'hall' }); p.traits.curious = 1; fire(w, 'whistler', { at: { x: 7, y: 0, z: -6 } }); for (let i = 0; i < 40 && Math.hypot(p.pos.x - 7, p.pos.z + 6) > 1; i++) w.run(0.25);
  w.shoot(c, 'chain'); w.run(3); assert.equal(p.dead?.how, 'crushed'); const v = inspect(w, p, []); assert.equal(v.links, 2, v.story.join(' ')); assert.match(v.story.join(' '), /went to see/);
});

test('a noise nobody made on purpose is not counted', () => {
  const { world: w, target: p } = stage(), c = w.add('chandelier', { x: 3, y: 4, z: -6 }, { room: 'hall' }); p.bring(w.emit('investigates', { at: p.pos, who: p }), p.room); w.run(3); p.leave(); p.pos = { x: 3, y: 0, z: -6 }; w.shoot(c, 'chain'); w.run(3); assert.equal(inspect(w, p, []).links, 1);
});

test('the three cases on the desk are three different people with different sins', () => { for (let s = 1; s < 25; s++) { const cs = offers({ ...fresh(s), done: s % 5 }).map(o => makeContract(o.seed, { level: o.level })); assert.equal(new Set(cs.map(c => c.target.crime)).size, 3); assert.equal(new Set(cs.map(c => c.target.name.split(' ')[0])).size, 3); assert.ok(new Set(cs.map(c => c.weather)).size >= 2); } });
