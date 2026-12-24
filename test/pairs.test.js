import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { INSIDE } from '../src/sim/uses.js';
import { seatOf } from '../src/sim/seats.js';
import { at, lab, who, doing, kinds, mine, story } from './bench.js';

const lamp = (type = 'desk_lamp') => { const w = lab(), b = w.add('plinth', at(0, 0, 0)); w.run(0.2); return { w, t: w.add(type, at(0, b.pos.y + b.half.y + 0.01, 0)) }; }, power = (w, on) => { for (const c of w.circuits.values()) c.on = on; };

const suited = (yaw = 0, side = 1) => { const w = lab({ min: at(-8, 0, -8), max: at(8, 5, 8) }), s = Math.sin(yaw), c = Math.cos(yaw), put = (x, z) => at(x * c + z * s, 0, z * c - x * s), suit = w.add('suit_of_armour', at(0, 0, 0), { yaw }), axe = w.add('halberd', put(0.6 * side, 0), { yaw }); return { w, suit, axe, put }; };
test('armour-front: the axe comes down across whoever admires the armour, on either side of it and whichever way it faces', () => {
  for (const [yaw, side] of [[0, 1], [0, -1], [Math.PI / 2, 1], [Math.PI / 2, -1]]) for (const x of [-0.1, 0, 0.2]) { const { w, suit, axe, put } = suited(yaw, side), q = put(x * side, 0.9), p = who(w, q.x, q.z), name = `${yaw} ${side} ${x}`; p.freeze = 20; w.run(0.3); w.shoot(suit, 'glove'); w.run(2.5); assert.ok(p.dead || p.down > 0, name); assert.ok(w.events.some(e => (e.kind === 'hurt' || e.kind === 'death') && e.who === p && mine(w, e)), name); if (p.dead) { assert.ok(p.dead.event.thing === axe); assert.match(story(w, p), /armour/); } w.physics.free(); }
});
test('armour-front: somebody beside or behind the armour, or well out of the way, is safe', () => {
  for (const [x, z] of [[-1.3, 0], [0, -1.2], [2, 0.6], [-1.4, 1]]) { const { w, suit, put } = suited(), q = put(x, z), p = who(w, q.x, q.z); p.freeze = 20; w.run(0.3); w.shoot(suit, 'glove'); w.run(2.5); assert.ok(!p.dead && !(p.down > 0), `${x} ${z}`); w.physics.free(); }
});

test('hot-and-live: a hot thing that is also live kills whoever takes it, it does not only burn their fingers', () => {
  const { w, t } = lamp(), p = who(w, 0, 3); w.shoot(t, 'bulb'); t.scorching = w.events.at(-1); t.temp = 200; assert.ok(t.live && w.powered(t)); p.goUse(t, 'use'); w.run(4); assert.equal(p.dead?.how, 'electrocuted'); assert.ok(!kinds(w).includes('burnt_hand')); assert.ok(mine(w, p.dead.event));
});

test('wet-hands: whoever is dripping wet and takes a lamp with a bare live end gets the current, whoever is dry does not', () => {
  for (const wet of [true, false]) { const { w, t } = lamp(), p = who(w, 0, 3); w.shoot(t, 'cable'); assert.ok(t.live); if (wet) p.douse('water', 15, 2, w.emit('drenched', { who: p, at: p.pos, fluid: 'water', cause: w.emit('shot', { at: at(0, 1, 3), loud: 0 }) })); w.run(8); t.temp = 20; w.run(0.2); p.goUse(t, 'use'); w.run(4); assert.equal(p.dead?.how, wet ? 'electrocuted' : undefined); if (wet) { assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /covered in water/); } w.physics.free(); }
  const { w, t } = lamp(), p = who(w, 0, 3); w.shoot(t, 'cable'); power(w, false); p.douse('water', 15, 2, null); t.temp = 20; p.goUse(t, 'use'); w.run(4); assert.ok(!p.dead);
});

test('plugged-in: a cord is live as long as it is plugged in, whether the thing is switched on or not', () => {
  for (const [type, part] of [['hair_dryer', 'cord'], ['desk_lamp', 'cable'], ['floor_polisher', 'cable']]) { const w = lab(), t = w.add(type, at(0, 0, 0)); t.on = false; w.run(0.2); w.shoot(t, part); assert.ok(t.live, type); assert.ok(kinds(w).includes('live_end'), type); w.pour('water', 3, at(0, 0, 0.5), 15, null); const p = who(w, 0, 0.7); w.run(1); assert.equal(p.dead?.how, 'electrocuted', type); assert.ok(mine(w, p.dead.event), type); w.physics.free(); }
  const { w, t } = lamp('hair_dryer'); power(w, false); w.shoot(t, 'cord'); assert.ok(!t.live); assert.ok(!kinds(w).includes('live_end'));
});

test('plugged-in: a cord cut in the dark is live once the light comes back, and that is still the player\'s doing', () => {
  const { w, t } = lamp(); power(w, false); w.shoot(t, 'cable'); w.run(1); assert.ok(!t.live); power(w, true); w.emit('lights_on', { at: null, room: null }); w.run(0.3); assert.ok(t.live); const e = w.events.filter(e => e.kind === 'live_end'); assert.equal(e.length, 1); assert.ok(mine(w, e[0])); w.emit('lights_on', { at: null, room: null }); w.run(0.3); assert.equal(w.events.filter(e => e.kind === 'live_end').length, 1);
});

test('at-the-edge: whoever uses something long stands at its edge, not half its length away, from whichever side they come', () => {
  const wrong = []; let n = 0;
  for (const type of ['banquet_table', 'bar_counter', 'billiard_table', 'steel_worktop', 'writing_desk', 'reception_desk', 'chocolate_fountain', 'grand_piano'].filter(k => THINGS[k])) for (const verb of THINGS[type].draws) for (const yaw of [0, Math.PI / 2]) for (const [x, z] of [[0, 5], [5, 0.3], [-4, 4], [0.5, -5]]) {
    const w = lab({ min: at(-9, 0, -9), max: at(9, 5, 9) }), t = w.add(type, at(0, 0, 0), { yaw }), p = who(w, x, z); w.run(0.1); if (seatOf(t, verb) || INSIDE.has(verb) || !doing(w, p, t, verb, 6)) { w.physics.free(); continue; } n++; const gap = t.gap({ ...p.pos, y: t.pos.y }); if (gap > 0.8 || gap < 0.1) wrong.push(`${type} ${verb} ${yaw} from ${x} ${z}: ${gap.toFixed(2)}`); w.physics.free();
  } assert.ok(n > 60, `${n}`); assert.deepEqual(wrong, []);
});

test('pool-throw: whoever is thrown into a pool falls in once and is not moved further than their flight in one step', () => {
  for (const type of ['treadmill', 'snowmobile']) for (const seed of [1, 2, 3]) {
    const w = lab({ min: at(-12, 0, -12), max: at(12, 9, 12), outdoors: type === 'snowmobile', seed }), t = w.add(type, at(0, 0, 0)), verb = type === 'treadmill' ? 'exercise' : 'ride', p = who(w, 3, 1); assert.ok(doing(w, p, t, verb), type); w.run(1); const a = type === 'treadmill' ? t.yaw : t.yaw + 2.2, far = type === 'treadmill' ? 2.2 : 3.1;
    const pool = w.add('plunge_pool', at(p.pos.x + Math.sin(a) * far, 0, p.pos.z + Math.cos(a) * far)); w.shoot(t, type === 'treadmill' ? 'speed dial' : 'throttle'); let jump = 0, was = { ...p.pos }; for (let i = 0; i < 420; i++) { w.step(); jump = Math.max(jump, Math.hypot(p.pos.x - was.x, p.pos.z - was.z)); was = { ...p.pos }; }
    const n = w.events.filter(e => e.kind === 'falls_into' && e.who === p).length; assert.equal(n, 1, `${type} ${seed}: fell in ${n} times, ${kinds(w).join(' ')}`); assert.ok(jump < 0.25, `${type} ${seed}: ${jump.toFixed(2)} m in one step`); assert.ok(pool.gap({ ...p.pos, y: pool.pos.y }) < 0.05, `${type} ${seed}: not in the pool`); w.physics.free();
  }
});
