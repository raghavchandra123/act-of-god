import { test } from 'node:test'; import assert from 'node:assert/strict'; import { dir, inHall, lesson, until, verdict, wall } from './school.js';

test('wherever the bullet hits the glasses however long the player takes and however often they missed, the heat lamp then does for them', () => {
  const alive = []; for (const [wait, miss, pause] of [[2, 0], [11, 0], [2, 1, 1], [2, 1, 2.5], [2, 1, 6], [2, 2, 2.5], [2, 3, 1.5]]) for (const [dx, dy] of [[-0.8, -0.7], [0, 0], [0.8, 0.8]]) for (const late of miss ? [2.9] : [1.2, 2.9, 5, 12]) {
    const { w, p, r: { first: { thing: a }, second: { thing: c } } } = lesson('chain', wait), at = { x: a.pos.x + dx * a.half.x, y: a.pos.y + dy * a.half.y, z: a.pos.z + a.half.z }, end = { x: c.pos.x - 0.17, y: c.pos.y + 0.41, z: c.pos.z }; for (let i = 0; i < miss; i++) { wall(w, { x: a.pos.x + 0.9, y: 2, z: -14 }); w.run(pause); }
    w.shoot(a, 'glasses', dir(at), null, at); w.run(late); w.shoot(c, 'heat lamp', dir(end), null, end); until(w, 14, () => !!p.dead); if (!p.dead || verdict(w, p).verdict !== 'accident') alive.push({ miss, pause, dx, late }); w.physics.free();
  } assert.deepEqual(alive, []);
});

test('nothing that is shot elsewhere in the hall wakes the sleeper', () => {
  const near = ['leather_armchair', 'writing_desk', 'champagne_tower', 'carving_station'], seen = lesson('chain', 5), shots = inHall(seen.w).filter(t => !near.includes(t.type)).flatMap(t => Object.keys(t.parts).map(part => [t.id, part])), woken = []; seen.w.physics.free(); assert.ok(shots.length > 10);
  for (const [id, part] of shots) { const { w, p } = lesson('chain', 5), t = w.things.get(id); w.shoot(t, part, dir(t.pos)); w.run(4); if (p.using?.verb !== 'sleep') woken.push(`${t.type} ${part}`); w.physics.free(); } assert.deepEqual(woken, []);
});
