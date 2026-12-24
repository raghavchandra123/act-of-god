import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';

const building = () => {
  const w = new World({ seed: 5 });
  w.addRoom({ id: 'hall', min: { x: -10, y: 0, z: -8 }, max: { x: 10, y: 5, z: 8 } });
  w.addRoom({ id: 'bar', min: { x: 10, y: 0, z: -8 }, max: { x: 22, y: 5, z: 8 } });
  w.addRoom({ id: 'terrace', min: { x: -10, y: 0, z: 8 }, max: { x: 10, y: 9, z: 24 }, outdoors: true });
  w.link('hall', 'bar', { x: 10, y: 0, z: 0 }); w.link('hall', 'terrace', { x: 0, y: 0, z: 8 }); return w;
};
const add = (w, at, opts = {}) => { const p = new Person(w, { name: 'Guest', role: 'guest', traits: {}, ...opts, at: { y: 0, ...at } }); w.people.push(p); return p; };
const kinds = w => w.events.map(e => e.kind);
const fromShot = (w, e) => w.chain(e).some(c => c.kind === 'shot');
const still = p => { p.wander = false; return p; };

test('people walk between rooms through doors and use things', () => {
  const w = building(), stool = w.add('bar_stool', { x: 18, y: 0, z: 0 }), p = still(add(w, { x: -6, z: 4 })); p.goUse(stool, 'sit'); w.run(20);
  assert.equal(p.room.id, 'bar'); assert.ok(kinds(w).includes('uses'));
});
test('people walk around furniture, not through it', () => {
  const w = building(), t = w.add('billiard_table', { x: 0, y: 0, z: 0 }), p = still(add(w, { x: -4, z: 0 })); p.goTo({ x: 4, y: 0, z: 0 }); let closest = 9;
  for (let i = 0; i < 600; i++) { w.step(); closest = Math.min(closest, t.gap({ x: p.pos.x, y: 0.5, z: p.pos.z })); } assert.ok(closest > 0.1, `gap ${closest}`); assert.ok(p.pos.x > 3.5);
});
test('coin-noise: only the most curious person nearby investigates a noise', () => {
  const w = building(), bell = w.add('reception_bell', { x: 8, y: 0, z: 0 }), a = still(add(w, { x: 4, z: 0 }, { traits: { curious: 1 } })), b = still(add(w, { x: 3, z: 3 }, { traits: { curious: 0.1 } })); w.run(0.5);
  w.shoot(bell, 'dome'); w.run(6); assert.ok(Math.hypot(a.pos.x - 8, a.pos.z) < 2.2); assert.ok(Math.hypot(b.pos.x - 3, b.pos.z - 3) < 1);
});
const noisy = (w, t, p, from, to) => { for (let s = from; s < to; s += 4.5) { w.emit('ping', { thing: t, at: { ...t.pos }, loud: 0.5 }); w.run(4.5); } return w.events.filter(e => e.kind === 'investigates' && e.who === p).length; };
test('a noise that repeats itself is looked at once, not again and again', () => {
  const w = building(), t = w.add('gramophone', { x: 6, y: 0, z: 0 }), p = still(add(w, { x: 1, z: 0 }, { traits: { curious: 1 } })); w.run(0.5); assert.equal(noisy(w, t, p, 0, 27), 1); assert.equal(noisy(w, t, p, 27, 45), 2, 'after half a minute it is worth another look');
});
test('something new on the same thing is worth another look: it starts, it stops, it breaks', () => {
  for (const [what, change] of [['starts', t => { t.on = !t.on; }], ['breaks', t => { Object.values(t.parts)[0].broken = true; }]]) { const w = building(), t = w.add('gramophone', { x: 6, y: 0, z: 0 }), p = still(add(w, { x: 1, z: 0 }, { traits: { curious: 1 } })); w.run(0.5); assert.equal(noisy(w, t, p, 0, 9), 1, what); change(t); assert.equal(noisy(w, t, p, 9, 18), 2, what); w.physics.free(); }
});
test('each may look for themselves, but nobody goes to look at something that burns, drunk or not', () => {
  const w = building(), t = w.add('gramophone', { x: 6, y: 0, z: 0 }), a = still(add(w, { x: 1, z: 0 }, { traits: { curious: 1 } })), b = still(add(w, { x: 1, z: 3 }, { traits: { curious: 0.8 } })); w.run(0.5); noisy(w, t, a, 0, 13); for (const p of [a, b]) assert.equal(w.events.filter(e => e.kind === 'investigates' && e.who === p).length, 1);
  for (const drunk of [0, 0.8]) { const v = building(), m = v.add('static_machine', { x: 6, y: 0, z: 0 }), p = still(add(v, { x: -3, z: 0 }, { traits: { curious: 1, nervous: 0 } })); p.drunk = drunk; v.run(0.5); m.burning = { left: 60, total: 60, cause: null }; assert.equal(noisy(v, m, p, 0, 9), 0, `drunk ${drunk}`); v.physics.free(); }
});
test('phone-lure: the person it is for goes to answer', () => {
  const w = building(), ph = w.add('telephone', { x: 18, y: 0, z: 3 }), p = still(add(w, { x: 0, z: 0 })), q = still(add(w, { x: 16, z: 0 })); ph.owner = p; w.shoot(ph, 'bell'); w.run(18); assert.equal(p.room.id, 'bar'); assert.ok(Math.hypot(q.pos.x - 16, q.pos.z) < 1);
});
test('puddle-slip: someone running over a wet floor goes down', () => {
  const w = building(), p = still(add(w, { x: -8, z: 0 })); w.pour('oil', 12, { x: 0, y: 0, z: 0 }, 20, null); p.goTo({ x: 8, y: 0, z: 0 }, { run: true }); w.run(6); assert.ok(kinds(w).includes('slipped'));
});
test('puddle-shock: standing in a live puddle kills, traced back to the shot', () => {
  const w = building(), v = w.add('porcelain_vase', { x: 0.4, y: 0, z: 0 }), j = w.add('jukebox', { x: 0, y: 0, z: -0.8 }), p = still(add(w, { x: 0.6, z: 0.5 })); w.run(0.3); w.shoot(v, 'body'); w.shoot(j, 'cable'); w.run(1); assert.equal(p.dead?.how, 'electrocuted'); assert.ok(fromShot(w, p.dead.event));
});
test('railing: a loosened railing gives way when leaned on', () => {
  const w = building(); w.addRoom({ id: 'balcony', min: { x: 30, y: 9, z: -3 }, max: { x: 36, y: 12, z: 0 }, outdoors: true }); w.addRoom({ id: 'yard', min: { x: 26, y: 0, z: 0 }, max: { x: 40, y: 8, z: 10 }, outdoors: true });
  const r = w.add('balcony_railing', { x: 33, y: 9, z: -0.05 }, { room: 'balcony' }), p = still(add(w, { x: 33, y: 9, z: -2 })); p.goUse(r, 'lean'); w.run(4); assert.ok(!p.dead, 'a sound railing must hold'); p.leave(); w.shoot(r, 'left bolt'); p.goUse(r, 'lean'); w.run(6); assert.equal(p.dead?.how, 'fell'); assert.ok(fromShot(w, p.dead.event));
});
test('gas-smoker: a smoker lights up in a gas-filled room', () => {
  const w = new World({ seed: 5 }); w.addRoom({ id: 'snug', min: { x: -3, y: 0, z: -3 }, max: { x: 3, y: 3, z: 3 } }); const h = w.add('patio_heater', { x: -2, y: 0, z: -2 }), a = w.add('ashtray', { x: 2, y: 0, z: 2 }); a.lit = false; h.lit = false;
  const p = still(add(w, { x: 0, z: 2 }, { traits: { smoker: true, noNose: true } })); w.shoot(h, 'hose'); w.run(14); assert.ok(!p.dead); p.goUse(a, 'smoke'); w.run(6); assert.equal(p.dead?.how, 'explosion');
});
test('gas-smell: most people notice gas and clear out', () => {
  const w = building(), h = w.add('gas_hob', { x: 16, y: 0, z: -7 }), p = still(add(w, { x: 14, z: 0 })); h.lit = false; w.shoot(h, 'gas pipe'); w.run(45); assert.notEqual(p.room.id, 'bar'); assert.ok(kinds(w).includes('smells_gas'));
});
test('allergy-swap: only the allergic guest reacts', () => {
  const w = building(), n = w.add('nut_bowl', { x: 0, y: 0, z: 0 }), a = still(add(w, { x: 1, z: 1 }, { traits: { allergy: 'nuts' } })), b = still(add(w, { x: -1, z: 1 })); a.goUse(n, 'eat'); b.goUse(n, 'eat'); w.run(60); assert.equal(a.dead?.how, 'allergic reaction'); assert.ok(!b.dead);
});
test('whoever chokes on an allergy lets go of what they were using and goes down', () => {
  const w = building(), n = w.add('minibar', { x: 0, y: 0, z: 0 }), p = still(add(w, { x: 1, z: 1 }, { traits: { allergy: 'nuts' } })); p.goUse(n, 'drink'); for (let i = 0; i < 600 && !p.using; i++) w.run(1 / 60); assert.ok(p.using); p.using.left = 99; p.swell(1, null); w.run(3); assert.equal(p.state, 'down'); assert.equal(p.using, null); w.run(5); assert.ok(!p.dead && p.using === null && p.state === 'down'); w.run(20); assert.equal(p.dead?.how, 'allergic reaction');
});
test('an allergic guest avoids food they can see is dangerous', () => {
  const w = building(); w.add('nut_bowl', { x: 0, y: 0, z: 0 }); const a = add(w, { x: 1, z: 1 }, { traits: { allergy: 'nuts' } }); assert.ok(a.options().every(o => o.thing.def.allergen !== 'nuts'));
});
test('fire-alarm: everyone heads for the exit', () => {
  const w = building(), f = w.add('fire_alarm', { x: 14, y: 1.5, z: 7 }), ps = [0, 1, 2].map(i => add(w, { x: 12 + i * 2, z: 2 })); w.exit = { x: 0, y: 0, z: 20 }; w.shoot(f, 'call point'); w.run(25); assert.ok(ps.every(p => p.room.id === 'terrace'));
});
test('lights-out: staff come to repair what you break', () => {
  const w = building(), s = w.add('desk_lamp', { x: 15, y: 0, z: 0 }), e = still(add(w, { x: -5, z: 0 }, { role: 'engineer' })), g = still(add(w, { x: 0, z: 3 })); w.shoot(s, 'bulb'); w.run(25); assert.equal(e.room.id, 'bar'); assert.equal(g.room.id, 'hall');
});
test('guard-shoots: a jumpy guard who has drawn at a bullet fires at a sudden bang behind them', () => {
  const w = building(), b = w.add('balloon_arch', { x: 0, y: 0, z: -3 }), g = still(add(w, { x: 0, z: 2 }, { role: 'guard', traits: { jumpy: 1 } })), v = still(add(w, { x: 0, z: -1 })); w.run(0.3); w.emit('shot', { at: { x: 1, y: 1, z: 2 }, part: 'wall', dir: { x: 0, y: 0, z: -1 } }); w.run(1); w.shoot(b, 'balloons'); w.run(3); assert.ok(kinds(w).includes('guard_fires')); assert.equal(v.dead?.how, 'shot by a guard');
});
test('taxidermy-scare: a nervous guest bolts, a calm one does not', () => {
  const w = building(), b = w.add('stuffed_bear', { x: 0, y: 0, z: 0 }), n = still(add(w, { x: 2, z: 2 }, { traits: { nervous: 1 } })), c = still(add(w, { x: -3, z: 2 }, { traits: { nervous: 0 } })); w.run(0.3); w.shoot(b, 'hide'); w.run(2); assert.ok(n.fleeing); assert.ok(!c.fleeing);
});
test('dog: a loose dog runs and trips people', () => {
  const w = building(), k = w.add('dog_kennel', { x: -6, y: 0, z: 12 }); w.shoot(k, 'lead clip'); w.run(1); assert.equal(w.animals.length, 1); const d = w.animals[0], at = { ...d.pos }; w.run(3); assert.ok(Math.hypot(d.pos.x - at.x, d.pos.z - at.z) > 1);
});
test('frame-guest: people blame whoever they already dislike', () => {
  const w = building(), v = w.add('porcelain_vase', { x: 0, y: 0, z: 0 }), a = still(add(w, { x: 2, z: 0 }, { name: 'Ada', traits: { curious: 0 } })), b = still(add(w, { x: 0.8, z: 0.6 }, { name: 'Bo', traits: { curious: 0 } })); v.owner = a; a.feelings.set(b, -0.5); w.run(0.2); w.shoot(v, 'body'); w.run(12); assert.ok(kinds(w).includes('argument')); assert.ok(a.feelings.get(b) < -0.5);
});
test('body-hidden: a body is only discovered when someone sees it', () => {
  const w = building(), p = still(add(w, { x: 18, z: 0 })), q = still(add(w, { x: -5, z: 0 })); p.hurt({ energy: 5000, how: 'crushed', cause: null }); w.run(5); assert.ok(!kinds(w).includes('body_found')); q.goTo({ x: 15, y: 0, z: 0 }); w.run(18); assert.ok(kinds(w).includes('body_found'));
});
