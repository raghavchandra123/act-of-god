import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { THINGS } from '../src/sim/things.js';
import { HOLD } from '../src/sim/uses.js';

const lab = (o = {}) => { const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: { x: -14, y: 0, z: -14 }, max: { x: 14, y: 12, z: 14 }, ...o }); return w; };
const who = (w, x, z, o = {}) => { const p = new Person(w, { name: 'Test', at: { x, y: 0, z }, traits: {}, ...o }); p.wander = false; w.people.push(p); return p; };
const kinds = w => w.events.map(e => e.kind);
const traced = (w, p) => w.chain(p.dead.event).some(e => e.kind === 'shot');
const uses = (w, p, t, verb, s = 6) => { p.goUse(t, verb); w.run(s); };

test('people act on everything an object invites, except fear', () => { const missing = new Set(Object.values(THINGS).flatMap(t => t.draws).filter(v => v !== 'fear' && !HOLD[v])); assert.deepEqual([...missing], []); });

test('elevator: cutting the cable and brake while it is up kills the rider', () => {
  const w = lab(), l = w.add('lift', { x: 0, y: 0, z: 0 }), p = who(w, 2, 2); uses(w, p, l, 'ride', 7); assert.ok(l.pos.y - l.half.y > 2.5, `lift at ${l.pos.y - l.half.y}`); assert.ok(p.pos.y > 2);
  w.shoot(l, 'brake'); w.shoot(l, 'cable'); w.run(4); assert.ok(p.dead, 'the rider survived'); assert.ok(traced(w, p));
});
test('elevator: cable alone is caught by the brake and strands the rider', () => { const w = lab(), l = w.add('lift', { x: 0, y: 0, z: 0 }), p = who(w, 2, 2); uses(w, p, l, 'ride', 7); w.shoot(l, 'cable'); w.run(5); assert.ok(!p.dead); assert.ok(p.trapped); });
test('cable car: dropping it mid-span kills, stopping it strands', () => {
  for (const [part, dies] of [['hanger', true], ['motor box', false]]) { const w = lab({ outdoors: true }), c = w.add('cable_car', { x: 0, y: 1, z: -10 }), p = who(w, 0, -7); uses(w, p, c, 'ride', 15); assert.ok(c.pos.y > 5, `${c.pos.y}`); w.shoot(c, part); w.run(4); assert.equal(!!p.dead, dies, part); if (!dies) assert.ok(p.trapped); }
});
test('lake-ice: two shots into the ice by a skater send them through', () => {
  const w = lab({ outdoors: true }), l = w.add('frozen_lake', { x: 0, y: -0.25, z: 0 }), p = who(w, 1, 1); uses(w, p, l, 'skate', 5); assert.ok(p.using);
  for (let i = 0; i < 3; i++) w.shoot(l, 'sheet', { x: 0, y: -1, z: 0 }, null, { ...p.pos }); w.run(5); assert.equal(p.dead?.how, 'drowned'); assert.ok(traced(w, p));
});
test('lake-ice: cracks far from the skater do nothing to them', () => { const w = lab({ outdoors: true }), l = w.add('frozen_lake', { x: 0, y: -0.25, z: 0 }), p = who(w, 1, 1); uses(w, p, l, 'skate', 3); for (let i = 0; i < 4; i++) w.shoot(l, 'sheet', { x: 0, y: -1, z: 0 }, null, { x: 13, y: 0, z: 13 }); w.run(1); assert.ok(!p.dead); });
test('freezer: jamming the door on someone inside freezes them unless an engineer comes', () => {
  const alone = lab(), f = alone.add('walk_in_freezer', { x: 0, y: 0, z: 0 }), p = who(alone, 2, 3); uses(alone, p, f, 'open', 3.2); alone.shoot(f, 'door latch'); alone.run(1); assert.ok(p.trapped); alone.run(60); assert.equal(p.dead?.how, 'frozen');
  const w = lab(), g = w.add('walk_in_freezer', { x: 0, y: 0, z: 0 }), q = who(w, 2, 3); who(w, 5, 5, { role: 'engineer' }); uses(w, q, g, 'open', 3.2); w.shoot(g, 'door latch'); w.run(60); assert.ok(!q.dead, 'the engineer should have let them out');
});
test('hot tub: a jammed drain holds a bather under', () => { const w = lab(), t = w.add('hot_tub', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); uses(w, p, t, 'bathe', 5); w.shoot(t, 'jets'); w.run(6); assert.equal(p.dead?.how, 'drowned'); });
test('hot tub: anyone knocked out in the water drowns', () => { const w = lab(), t = w.add('hot_tub', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); uses(w, p, t, 'bathe', 5); p.knock(12, w.emit('test')); w.run(8); assert.equal(p.dead?.how, 'drowned'); });
test('hot tub: an overheating tub drives sober bathers out and cooks drunk ones', () => {
  for (const drunk of [0, 0.9]) { const w = lab(), t = w.add('hot_tub', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); p.drunk = drunk; uses(w, p, t, 'bathe', 5); p.using.left = 60; w.shoot(t, 'thermostat'); w.run(12); assert.equal(p.dead?.how, drunk ? 'scalded' : undefined); if (!drunk) assert.ok(!p.using); }
});
test('barbell: a pin shot out mid-lift crushes the lifter', () => { const w = lab(), b = w.add('barbell', { x: 0, y: 0, z: 0 }), p = who(w, 2, 0); uses(w, p, b, 'exercise', 4); w.shoot(b, 'rack pin'); w.run(1); assert.equal(p.dead?.how, 'crushed'); });
test('treadmill: a jammed speed dial throws the runner', () => { const w = lab(), t = w.add('treadmill', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); uses(w, p, t, 'exercise', 5); w.shoot(t, 'speed dial'); w.run(2); assert.ok(p.down > 0 || p.dead); assert.ok(kinds(w).includes('thrown')); });
test('kitchen machines: one that starts by itself catches whoever is cleaning it', () => { const w = lab(), m = w.add('stand_mixer', { x: 0, y: 0, z: 0 }, { on: false }), p = who(w, 2, 0, { role: 'cleaner' }); uses(w, p, m, 'clean', 3.5); w.shoot(m, 'switch'); w.run(3); assert.equal(p.dead?.how, 'caught in the machinery'); });
test('sun bed: a stuck timer burns whoever is on it', () => { const w = lab(), b = w.add('sun_bed', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); uses(w, p, b, 'relax', 4); w.shoot(b, 'timer'); w.run(16); assert.equal(p.dead?.how, 'burned'); });
test('medicine: a switched label makes the next dose the last', () => { const w = lab(), m = w.add('medicine_bottle', { x: 0, y: 0, z: 0 }), p = who(w, 2, 0); w.shoot(m, 'label'); uses(w, p, m, 'use', 25); assert.equal(p.dead?.how, 'poisoned'); });
test('laundry chute: with the flap gone, whoever opens it can go down it', () => {
  const w = lab(); w.addRoom({ id: 'up', min: { x: -10, y: 13, z: -10 }, max: { x: 10, y: 17, z: 10 } }); const c = w.add('laundry_chute', { x: 0, y: 14, z: -9 }, { room: 'up' }), p = who(w, 0, 0); p.pos.y = 13; p.room = w.rooms.get('up'); w.shoot(c, 'flap'); uses(w, p, c, 'open', 12); assert.equal(p.dead?.how, 'fell');
});
test('sleigh: spooked horses throw the rider', () => { const w = lab({ outdoors: true }), s = w.add('sleigh', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); uses(w, p, s, 'ride', 4); w.shoot(s, 'bells'); w.run(4); assert.ok(kinds(w).includes('bolts')); assert.ok(p.dead || p.down > 0); });
test('snowmobile: a stuck throttle takes the rider with it', () => { const w = lab({ outdoors: true }), s = w.add('snowmobile', { x: 0, y: 0, z: 0 }), p = who(w, 3, 0); uses(w, p, s, 'ride', 4); w.shoot(s, 'throttle'); w.run(4); assert.ok(p.dead || p.down > 0); });
test('relighting a flame in a room full of gas sets it off', () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'k', min: { x: -4, y: 0, z: -4 }, max: { x: 4, y: 3, z: 4 } }); const h = w.add('gas_hob', { x: 0, y: 0, z: -3 }), p = who(w, 1, 1, { role: 'chef', traits: { noNose: true } }); w.shoot(h, 'gas pipe'); w.shoot(h, 'burner'); w.run(16); p.goUse(h, 'light'); w.run(6); assert.ok(kinds(w).includes('explosion')); });
test('shooting a heel trips them, and on the stairs it sends them down', () => { const w = lab(), p = who(w, 0, 0); w.shootPerson(p, 'heel'); assert.ok(p.down > 0 && !p.dead); const q = who(w, 5, 5); q.onStairs = true; q.pos.y = 4; w.shootPerson(q, 'heel'); w.run(2); assert.ok(!q.dead && q.down > 5 && q.pos.y < 0.1); });
test('shooting a cigarette out of someone’s hand drops the ember at their feet', () => { const w = lab(), a = w.add('ashtray', { x: 0, y: 0, z: 0 }), p = who(w, 1, 0, { traits: { smoker: true } }); uses(w, p, a, 'smoke', 3); w.pour('spirits', 2, { ...p.pos }, 20, null); w.shootPerson(p, 'hand'); w.run(2); assert.ok(w.puddles.some(q => q.burning)); });
test('shooting a person anywhere else is plainly murder', () => { const w = lab(), p = who(w, 0, 0); w.shootPerson(p, 'body'); assert.equal(p.dead.how, 'shot'); });
test('the cable car stops level with the platform, and whoever rides it stands on its floor', async () => {
  const { makeContract, buildWorld } = await import('../src/sim/contract.js'), { world } = buildWorld(makeContract(11)), c = [...world.things.values()].find(t => t.type === 'cable_car'); assert.ok(c.pos.y - c.half.y - c.room.min.y < 0.05, `the car stops ${(c.pos.y - c.half.y - c.room.min.y).toFixed(2)} m above the platform`); world.physics.free();
  for (const [type, floor, o] of [['cable_car', 0.255, { outdoors: true }], ['lift', 0.05, {}]]) { const w = lab(o), t = w.add(type, { x: 0, y: 0.02, z: -10 }), p = who(w, 0, -7); uses(w, p, t, 'ride', 12); assert.ok(t.pos.y - t.half.y > 1, `${type} at ${t.pos.y - t.half.y}`); assert.ok(Math.abs(p.pos.y - (t.pos.y - t.half.y) - floor) < 0.01, `${type}: feet ${(p.pos.y - t.pos.y + t.half.y).toFixed(3)} m above its underside`); w.physics.free(); }
});
test('whoever sits in a cable car that is stopped before it leaves gets out again', () => { const w = lab({ outdoors: true }), c = w.add('cable_car', { x: 0, y: 0.02, z: -10 }), p = who(w, 0, -7); p.goUse(c, 'ride'); for (let i = 0; i < 900 && !c.ride?.in; i++) w.step(); assert.ok(c.ride?.in); w.shoot(c, 'motor box'); w.run(3); assert.ok(!p.trapped && !p.dead); assert.ok(Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z) > 1.2, 'still inside'); w.physics.free(); });
