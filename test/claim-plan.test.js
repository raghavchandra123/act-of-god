import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from '../src/sim/inspector.js';
import { at, hotel, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), until = (w, seconds, ok) => { for (let i = 0; i < seconds * 20; i++) { if (ok()) return true; w.run(0.05); } return ok(); };
const wall = (w, spot) => w.emit('shot', { at: spot, part: 'wall', loud: 0.45, dir: { x: 0, y: -0.05, z: -1 } }), told = r => r.story.join(' '), hole = (r, part) => r.evidence.find(e => e.text.includes(`hole in the ${part}`))?.points;
const above = (w, p, ahead = 0) => { const n = p.path[0], d = n && flat(n, p.pos), k = ahead && d ? ahead / d : 0; return w.add('chandelier', at(p.pos.x + (n ? (n.x - p.pos.x) * k : 0), Math.min(p.pos.y + 5, p.room.max.y - 0.9), p.pos.z + (n ? (n.z - p.pos.z) * k : 0)), { room: p.room.id }); };
const drop = (w, p, seconds = 3) => { const c = above(w, p); w.run(0.05); p.freeze = 9; w.shoot(c, 'chain'); w.run(seconds); assert.equal(p.dead?.how, 'crushed'); return inspect(w, p, []); };
const jumpy = { curious: 0.15, nervous: 0.95 };

test('a cork that makes them run for another room is part of the plan when something blows up on their way', () => {
  const w = hotel(), t = w.rooms.get('terrace'), p = who(w, 0, t.min.z + 3, { y: t.min.y, name: 'Bastian Drax', traits: jumpy }), b = w.add('champagne_bottle', at(1.5, t.min.y + 1, t.min.z + 3), { room: 'terrace' }); w.run(0.2);
  w.shoot(b, 'cork'); assert.ok(until(w, 3, () => p.fleeing && p.path.length)); assert.ok(p.goal.room !== p.room, 'he stays on the terrace'); const n = p.path[0], d = flat(n, p.pos), beside = at(p.pos.x + (n.x - p.pos.x) / d * 3, t.min.y + 1.15, p.pos.z + (n.z - p.pos.z) / d * 3 - 1), h = w.add('patio_heater', beside, { room: 'terrace' });
  w.run(0.4); w.shoot(h, 'gas bottle', { x: 0, y: -0.05, z: -1 }); w.run(2); assert.equal(p.dead?.how, 'explosion'); assert.ok(p.dead.event.room === t); const r = inspect(w, p, []); assert.match(told(r), /ran for it/); assert.match(told(r), /champagne bottle/i); assert.ok(r.links >= 3, `${r.links} links`); assert.equal(hole(r, 'cork'), 7);
});
test('whoever is hit on the way to a hole in the wall was brought there by that shot', () => {
  const w = lab(), p = who(w, 0, -8, { traits: { curious: 0.6, nervous: 0.3 } }); w.run(0.2); wall(w, at(7, 0, -8)); assert.ok(until(w, 3, () => p.lure?.phase === 'go' && p.path.length)); w.run(0.3); const r = drop(w, p, 1.5); assert.match(told(r), /went to see/); assert.equal(r.links, 2);
});
test('the dinner gong counts for somebody who never gets as far as the dining room', () => {
  const w = hotel(), h = w.rooms.get('hall'), p = who(w, h.min.x + 4, h.min.z + 4, { y: h.min.y, name: 'Bastian Drax', traits: { curious: 0.4, nervous: 0.3 } }), d = w.rooms.get('dining'), g = w.add('dinner_gong', at((d.min.x + d.max.x) / 2, d.min.y + 0.9, d.min.z + 2), { room: 'dining' }); w.run(0.2);
  w.shoot(g, 'gong'); assert.ok(until(w, 5, () => p.path.length)); w.run(0.5); assert.ok(p.room === h); const r = drop(w, p); assert.match(told(r), /dinner gong/); assert.match(told(r), /went in to dinner/); assert.equal(r.links, 3);
});
test('a long walk to dinner is still the walk to dinner after a quarter of a minute', () => {
  const w = hotel(), h = w.rooms.get('spa'), p = who(w, h.max.x - 3, h.min.z + 4, { y: h.min.y, name: 'Bastian Drax', traits: { curious: 0.4, nervous: 0.3 } }), d = w.rooms.get('dining'), g = w.add('dinner_gong', at((d.min.x + d.max.x) / 2, d.min.y + 0.9, d.min.z + 2), { room: 'dining' }); w.run(0.2);
  w.shoot(g, 'gong'); assert.ok(until(w, 5, () => p.path.length)); w.run(12); assert.ok(p.path.length && p.room !== d, 'already there'); const r = drop(w, p); assert.match(told(r), /dinner gong/); assert.equal(r.links, 3);
});
test('a shot nobody cared about stays a hole and nothing more', () => {
  const w = lab(), p = who(w, 0, 0), v = w.add('mirror', at(9, 2, 9)); w.run(0.2); const part = Object.keys(v.parts).find(k => v.parts[k].material !== 'glass'); w.shoot(v, part); w.run(4); const r = drop(w, p); assert.equal(r.links, 1); assert.equal(hole(r, part), 10);
});
test('somebody who has long been on their own way again was not brought there by the old shot', () => {
  const w = hotel(), h = w.rooms.get('hall'), p = who(w, h.max.x - 3, h.min.z + 5, { y: h.min.y, traits: { curious: 0.6, nervous: 0.3 } }); w.run(0.2); wall(w, at(h.max.x - 7, 0, h.min.z + 5)); assert.ok(until(w, 3, () => p.lure?.phase === 'go')); assert.ok(until(w, 20, () => !p.lure)); const b = w.rooms.get('bar'), to = at((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
  assert.ok(p.goTo(to)); assert.ok(until(w, 30, () => p.room === b && p.pos.x > b.min.x + 1.5)); w.run(0.2); const r = drop(w, p); assert.equal(r.links, 1); assert.doesNotMatch(told(r), /went to see/);
});
test('the shot that drops the lamp is not counted twice because it also made them jump', () => {
  const w = lab(), p = who(w, 0, 0, { traits: jumpy }), c = above(w, p); w.run(0.2); w.shoot(c, 'chain'); w.run(3); assert.equal(p.dead?.how, 'crushed'); assert.equal(inspect(w, p, []).links, 1);
});
