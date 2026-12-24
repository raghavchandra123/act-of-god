import test from 'node:test';
import assert from 'node:assert/strict';
import { at, lab, who, hotel, doing, kinds, story, gadget } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), HIT = t => ({ kind: 'thing', thing: t, part: t.def.parts[0].name, at: { ...t.pos } });
const add = (w, type, x = 0, z = 0) => { const t = w.add(type, at(x, 0, z)); w.run(0.3); return t; }, by = (w, t, gap = 0.35) => { const z = t.pos.z + t.half.z + gap, p = who(w, t.pos.x - 3, z); p.goTo(at(t.pos.x + 3, 0, z), {}); return p; };

for (const [type, name] of [['shoe_polisher', 'the brushes take whoever walks past'], ['stand_mixer', 'without its guard the hook does']]) test(`remote-grab: ${type} started by the remote, ${name}`, () => {
  const w = lab(), t = add(w, type); if (t.parts.guard) { w.shoot(t, 'guard'); w.run(1); } gadget(w, 'thumb', HIT(t)); const p = by(w, t); w.run(6); assert.equal(p.dead?.how, 'caught in the machinery'); assert.match(story(w, p), /switched itself on|started|came on|switched on/i); assert.ok(w.web(p.dead.event).some(e => e.kind === 'gadget'));
});
test('remote-grab: a mixer with its guard on, a slicer, a press, a fan and a treadmill let people walk past', () => { for (const type of ['stand_mixer', 'meat_slicer', 'steam_press', 'treadmill']) { const w = lab(), t = add(w, type); gadget(w, 'thumb', HIT(t)); const p = by(w, t); w.run(6); assert.ok(!p.dead, type); assert.ok(p.pos.x > 2.5, type); } });
test('remote-grab: whoever uses the polisher as usual stays unhurt, and so does whoever walks past them', () => { const w = lab(), t = add(w, 'shoe_polisher'), u = who(w, 0, 2, { name: 'Bram Holt' }); assert.ok(doing(w, u, t, 'shine', 6, 12)); assert.ok(w.powered(t) || !t.on); const p = by(w, t, 0.9); w.run(14); assert.ok(!u.dead && !p.dead); });
test('remote-grab: switched off again it takes nobody', () => { const w = lab(), t = add(w, 'shoe_polisher'); gadget(w, 'thumb', HIT(t)); w.run(1); w.shoot(t, 'switch'); const p = by(w, t); w.run(6); assert.ok(!p.dead); });

test('heap-any: a shot into any log with others on top of it lets the heap roll, one into the top two does not', () => {
  for (const x of [-0.5, -0.1, 0.1, 0.5]) for (const y of [0.05, 0.36, 0.6]) { const w = lab(), t = add(w, 'firewood_stack'), floor = t.pos.y - t.half.y; w.shoot(t, 'logs', at(0, 0, -1), null, { x: t.pos.x + x, y: floor + y, z: t.pos.z + t.half.z }); w.run(2); assert.ok(kinds(w).includes('topple'), `${x} ${y}`); assert.ok(t.parts['bottom log'].broken); assert.ok(t.up < 0.7 || flat(t.pos, at(0, 0, 0)) > 0.3, `${x} ${y}`); }
  for (const y of [0.74, 0.85]) { const w = lab(), t = add(w, 'firewood_stack'); w.shoot(t, 'logs', at(0, 0, -1), null, { x: 0, y: t.pos.y - t.half.y + y, z: t.half.z }); w.run(2); assert.ok(!kinds(w).includes('topple'), `${y}`); }
});

const rail = w => { const { min, max } = w.rooms.get('balcony_w'), t = w.add('balcony_railing', at((min.x + max.x) / 2, min.y, max.z - 0.06), { room: 'balcony_w' }); w.run(0.2); return t; };
for (const [bolt, x] of [['left bolt', 0], ['right bolt', 0], ['left bolt', 1.1]]) test(`rail-stand: with the ${bolt} gone, whoever stands ${x ? 'near the end' : 'at the middle'} of the railing goes over with it`, () => {
  const w = hotel(), r = rail(w), p = who(w, r.pos.x + 1.2, r.pos.z - 1.2, { y: r.room.min.y }); w.shoot(r, bolt); w.run(1); assert.ok(!p.dead && r.fixed); p.goTo({ x: r.pos.x + x, y: r.room.min.y, z: r.pos.z - 0.3 }, {}); w.run(6); assert.equal(p.dead?.how, 'fell'); assert.match(story(w, p), /railing gave way/i);
});
test('rail-stand: a sound railing holds, and whoever only walks past the loose one, repairs it or came to look at the damage stays up', () => {
  const near = (w, r, x = 0) => ({ x: r.pos.x + x, y: r.room.min.y, z: r.pos.z - 0.3 });
  { const w = hotel(), r = rail(w), p = who(w, r.pos.x, r.pos.z - 1.2, { y: r.room.min.y }); p.goTo(near(w, r), {}); w.run(8); assert.ok(!p.dead); }
  { const w = hotel(), r = rail(w), p = who(w, r.pos.x - 1.2, r.pos.z - 0.4, { y: r.room.min.y }); w.shoot(r, 'left bolt'); p.goTo(near(w, r, 1.2), { then: () => p.goTo({ x: r.pos.x, y: r.room.min.y, z: r.pos.z - 1.7 }, {}) }); w.run(5); assert.ok(!p.dead); }
  { const w = hotel(), r = rail(w), p = who(w, r.pos.x + 1.2, r.pos.z - 1.5, { y: r.room.min.y, traits: { curious: 1, nervous: 0 } }); w.shoot(r, 'left bolt'); w.run(8); assert.ok(!p.dead); }
});
test('rail-stand: somebody who already leans on it goes over when a bolt goes', () => { const w = hotel(), r = rail(w), p = who(w, r.pos.x + 1, r.pos.z - 1.2, { y: r.room.min.y }); assert.ok(doing(w, p, r, 'lean')); w.shoot(r, 'left bolt'); w.run(2); assert.equal(p.dead?.how, 'fell'); });
test('rail-stand: a whistle at the loose railing brings somebody over, and down', () => { const w = hotel(), r = rail(w), p = who(w, r.pos.x + 1.2, r.pos.z - 1.2, { y: r.room.min.y, traits: { curious: 1, nervous: 0 } }); w.shoot(r, 'left bolt'); w.run(12); assert.ok(!p.dead); w.emit('whistle', { at: { x: r.pos.x, y: r.room.min.y + 0.1, z: r.pos.z - 0.3 }, loud: 0.95 }); w.run(10); assert.equal(p.dead?.how, 'fell'); });

test('cart-gas: bleach and cleaner from the cleaning cart make gas, one bottle alone does not', () => {
  for (const shots of [['bleach'], ['cleaner'], ['bleach', 'cleaner'], ['cleaner', 'bleach']]) { const w = lab({ min: { x: -4, y: 0, z: -4 }, max: { x: 4, y: 3, z: 4 } }), t = add(w, 'cleaning_cart'), p = who(w, 1.1, 0.6); p.knock(60, w.emit('thud', { at: p.pos })); for (const s of shots) { w.shoot(t, s); w.run(1); } w.run(40); assert.equal(!!p.dead, shots.length > 1, shots.join()); if (p.dead) { assert.match(story(w, p), /bleach/i); assert.match(story(w, p), /acid|cleaner/i); } }
});
test('cart-gas: whoever is awake beside the cart smells it and leaves', () => { const w = hotel(), r = w.rooms.get('hall'), t = w.add('cleaning_cart', at(0, 0, -5)); w.run(0.3); const p = who(w, 1.2, -5); w.shoot(t, 'bleach'); w.shoot(t, 'cleaner'); w.run(10); assert.ok(kinds(w).includes('fumes')); assert.ok(!p.dead || p.room === r); });
