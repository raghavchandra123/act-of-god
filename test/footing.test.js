import test from 'node:test';
import assert from 'node:assert/strict';
import { at, doing, hotel, kinds, lab, mine, who } from './bench.js';

const X = 16, Z = -5, LIKE = { curious: 0.6, nervous: 0.3 };
const spun = n => { const w = hotel(); for (let i = 0; i < n * 7; i++) w.random(); return w; };
const POSES = {
  standing: (w, t) => who(w, X, Z, { target: true, traits: LIKE }),
  'standing at the edge': (w, t) => who(w, X + t.half.x - 0.2, Z, { target: true, traits: LIKE }),
  walking: w => { const p = who(w, X - 1.9, Z); p.goTo(at(X + 3, 0, Z)); w.run(1.2); return p; },
  'sitting in a chair': (w, t) => { const c = w.add('dining_chair', at(X, t.half.y * 2, Z)), p = who(w, X, Z + 1.6, { target: true, traits: LIKE }); w.run(0.3); assert.ok(doing(w, p, c, 'sit', 8)); w.run(1.5); return Object.assign(p, { chair: c }); },
  'lying on the floor': w => { const p = who(w, X, Z); p.knock(20, null); w.run(0.2); return p; }
};
const hatch = (pose, part) => { const w = hotel(), t = w.add('cellar_hatch', at(X, 0, Z)); w.run(0.3); const p = POSES[pose](w, t), n = w.events.length; assert.ok(!p.dead, `${pose}: before the shot`); w.shoot(t, part); return { w, t, p, n }; };

for (const pose of Object.keys(POSES)) test(`hatch-stand: whoever is ${pose} on the cellar hatch falls when its doors are shot or opened`, () => {
  for (const part of ['doors', 'bolt']) { const { w, t, p } = hatch(pose, part), from = w.time; for (let i = 0; i < 60 && !p.falling; i++) w.step(); assert.ok(w.time - from < 0.4, `${part} after ${(w.time - from).toFixed(2)} s`); w.run(1.2); assert.equal(p.dead?.how, 'fell', `${part}: ${kinds(w).slice(-6).join(' ')}`); assert.ok(mine(w, p.dead.event)); assert.ok(t.open); if (p.chair) { w.run(3); assert.ok(p.chair.gone || p.chair.pos.y < -1, `the chair is still there at ${p.chair.pos.y.toFixed(2)}`); } w.physics.free(); }
});
test('hatch-stand: whoever stands beside the opening stays up, and nobody falls in twice', () => {
  for (const part of ['doors', 'bolt']) { const w = hotel(), t = w.add('cellar_hatch', at(X, 0, Z)), p = who(w, X + t.half.x + 0.2, Z), q = who(w, X, Z, { name: 'Bram Holt' }); w.run(0.3); w.shoot(t, part); w.run(4); assert.ok(!p.dead && !(p.down > 0), part); assert.equal(w.events.filter(e => e.kind === 'drops_in').length, 1); assert.ok(q.dead); w.physics.free(); }
});
test('ice-stand: whoever stands, sits or lies on the ice goes through when it breaks under them', () => {
  for (const pose of ['stand', 'sit', 'lie']) { const w = lab({ outdoors: true, temp: -5 }), l = w.add('frozen_lake', at(0, 0, 0)), top = l.pos.y + l.half.y, p = who(w, 1, 1.2, { y: top, target: true, traits: LIKE }); w.run(0.3); if (pose === 'sit') { const c = w.add('dining_chair', at(1, top, 0)); w.run(0.3); assert.ok(doing(w, p, c, 'sit', 8)); w.run(1); } if (pose === 'lie') p.knock(20, null); const spot = { ...p.pos, y: top }; for (let i = 0; i < 3 && !p.sinking && !p.dead; i++) { w.shoot(l, Object.keys(l.parts)[0], at(0, -1, -0.3), null, spot); w.run(0.3); } assert.ok(p.sinking || p.dead, `${pose}: ${kinds(w).slice(-6).join(' ')}`); w.physics.free(); }
});
test('hatch-stand: an open hatch is still walked round, also by somebody who changes their mind beside it', () => {
  for (let i = 0; i < 12; i++) { const w = spun(i), t = w.add('cellar_hatch', at(X, 0, Z)); w.run(0.2); w.shoot(t, 'bolt'); w.run(4); const p = who(w, X - 3, Z + (i % 5 - 2) * 0.2); p.goTo(at(X + 3, 0, Z)); w.run(1 + i * 0.25); p.goTo(at(X - 0.6 + (i % 3) * 0.6, 0, Z - 3)); w.run(1.2); p.goTo(at(X, 0, Z + 3)); w.run(6); assert.ok(!p.dead, `try ${i}`); w.physics.free(); }
});
test('hatch-stand: an armchair falls with whoever sits in it and saves nobody; a body on the doors is gone too', () => {
  const w = hotel(), t = w.add('cellar_hatch', at(X, 0, Z)), c = w.add('dining_chair', at(X + 0.1, t.half.y * 2, Z)), sofa = w.add('leather_armchair', at(X + t.half.x + 0.7, 0, Z)), p = who(w, X - 0.3, Z), dead = who(w, X + 0.2, Z + 0.3, { name: 'Bram Holt' }); w.run(0.3); dead.die('poisoned', null); w.shoot(t, 'bolt'); w.run(3); assert.equal(p.dead?.how, 'fell'); assert.ok(c.gone && !sofa.gone); assert.ok(dead.dead.hidden); assert.equal(w.things.has(sofa.id), true);
});
const LADDERS = [['ladder', 'foot'], ['ladder', 'rung'], ['library_ladder', 'rail hook'], ['library_ladder', 'wheel'], ['library_ladder', 'rung']];
test('ladder-shot: a fright does not keep the target up on a ladder that gives way', () => {
  const up = []; for (const seed of [1, 2, 3]) for (const [type, part] of LADDERS) { const w = spun(seed), t = w.add(type, at(X, 0, -8)), p = who(w, X, -6, { target: true, traits: LIKE }); w.run(0.5); assert.ok(doing(w, p, t, 'use', 10), type); w.run(1.5); w.shoot(t, part, at(0, -0.1, -1)); w.run(2.5); if (!(p.dead || p.down > 0)) up.push(`${type} ${part} ${seed}`); w.physics.free(); }
  assert.deepEqual(up, []);
});
test('rail-stand: a fright at the first bolt does not hold the target up when the second one goes', () => {
  for (const wait of [0.1, 0.4, 0.8]) { const w = hotel(), r = w.add('balcony_railing', at(-10.5, 5, 2.14), { room: 'balcony_w' }), p = who(w, r.pos.x + 1, r.pos.z - 1.2, { y: r.room.min.y, target: true, traits: LIKE }); assert.ok(doing(w, p, r, 'lean')); w.shoot(r, 'left bolt', at(0, 0, -1)); w.run(wait); if (!p.dead) w.shoot(r, 'right bolt', at(0, 0, -1)); w.run(2.5); assert.ok(p.dead || p.down > 0, `${wait}: ${p.state} ${kinds(w).slice(-6).join(' ')}`); w.physics.free(); }
});
test('lift-stand: whoever rides goes down with the lift, frightened or not', () => {
  for (const seed of [1, 2]) { const w = spun(seed), t = [...w.things.values()].find(t => t.type === 'lift') ?? w.add('lift', at(4, 0, -6)), p = who(w, t.pos.x + 1.5, t.pos.z + 1.5, { target: true, traits: LIKE }); w.run(0.3); assert.ok(doing(w, p, t, 'ride', 12)); for (let i = 0; i < 200 && !(p.aboard === t && t.pos.y - t.half.y > 3); i++) w.run(0.1); assert.ok(p.aboard === t, 'never rode'); w.shoot(t, 'cable'); w.run(0.3); w.shoot(t, 'brake'); w.run(4); assert.ok(p.dead || p.down > 0, p.state); w.physics.free(); }
});
