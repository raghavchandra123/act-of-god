import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/sim/contract.js';
import { lit } from '../src/play/plan.js';
import { startAt } from '../src/play/ready.js';
import { dangers } from '../src/sim/dangers.js';
import { GADGETS } from '../src/sim/gadgets.js';
import { LESSONS, lessonContract } from '../src/sim/lessons.js';
import { at20, lesson, mistake, off, pull, under, until, verdict, visible, wall } from './school.js';

test('five lessons, always the same, and each of them can be built', () => {
  assert.deepEqual(LESSONS.map(l => l.id), ['drop', 'lure', 'chain', 'tools', 'free']); assert.ok(LESSONS.every(l => l.kit.every(g => GADGETS[g]))); const names = LESSONS.map((_, i) => lessonContract(i).target.name.split(' ')[0]); assert.equal(new Set(names).size, 5, names.join(', ')); assert.equal(new Set(LESSONS.map((_, i) => lessonContract(i).target.crime)).size, 5);
  for (const [i, l] of LESSONS.entries()) { const c = lessonContract(i), was = JSON.stringify(c), { world: w, target } = buildWorld(startAt(c, 0)); assert.equal(c.lesson, l.id); assert.equal(c.weather, 'clear'); w.run(5); assert.equal(target.name, c.target.name); assert.equal(JSON.stringify(lessonContract(i)), was); w.physics.free(); }
});
test('drop: the chain is in plain sight, and one shot at it kills at any moment', () => {
  for (const k of at20) { const { w, p, r, lost } = lesson('drop', k * 3); assert.ok(visible(r.hang.thing.pos) && visible({ ...p.pos, y: 1 })); assert.equal(lost(), null); pull(w, r.hang); assert.ok(until(w, 4, () => p.dead), `after ${k * 3} s`); assert.equal(p.dead.how, 'crushed'); assert.equal(verdict(w, p).verdict, 'accident'); assert.equal(lost(), null); w.physics.free(); }
});
test('lure: they stand well outside the ring, one shot into the wall brings them in, and there is time', () => {
  for (const k of at20) {
    const { w, p, r } = lesson('lure', k * 3), to = { ...r.wall.at, x: r.wall.at.x - 0.7 + 1.4 * (k * 7 % 20) / 19, y: r.wall.at.y - 0.6 + k % 5 * 0.3 }, why = `${k * 3} s, ${(to.x - r.wall.at.x).toFixed(2)} m aside`; assert.ok(visible(to) && visible(r.hang.thing.pos)); assert.ok(off(w, p, r.hang) > 2.5, why); assert.ok(!lit(dangers(w), p).length); wall(w, to);
    assert.ok(until(w, 7, () => under(w, p, r.hang) && !p.path.length), why); w.run(k % 2 ? 4 : 0.3); assert.ok(under(w, p, r.hang), `${why}, gone too soon`); pull(w, r.hang); assert.ok(until(w, 4, () => p.dead), why); assert.equal(p.dead.how, 'crushed'); assert.equal(verdict(w, p).verdict, 'accident'); w.physics.free();
  }
});
test('lure: whoever is left alone goes back, and can be called again', () => { const { w, p, r, lost } = lesson('lure'); for (let n = 0; n < 3; n++) { wall(w, r.wall.at); assert.ok(until(w, 6, () => under(w, p, r.hang))); w.run(30); assert.ok(off(w, p, r.hang) > 2.5); assert.equal(p.using?.verb, 'admire'); assert.equal(lost(), null); } w.physics.free(); });
test('lure: dropped too early it hurts nobody, and that is told once it lies there', () => { for (const wait of [0, 7, 40]) { const b = lesson('lure', wait); pull(b.w, b.r.hang); b.w.run(0.5); assert.equal(b.lost(), null); assert.ok(mistake(b)); assert.equal(b.lost(), 'missed'); assert.ok(!b.p.dead && !b.p.down); b.w.physics.free(); } });
test('shooting the target is murder in every lesson, and a graze ends a lesson but not the free one', () => {
  for (const { id } of LESSONS) { const b = lesson(id); b.w.shootPerson(b.p, 'body'); assert.equal(b.p.dead.how, 'shot'); assert.equal(b.lost(), 'murder'); b.w.physics.free(); }
  for (const id of ['drop', 'free']) { const b = lesson(id); b.w.shootPerson(b.p, 'hand'); assert.ok(!b.p.dead); assert.equal(b.lost(), id === 'free' ? null : 'murder'); b.w.physics.free(); }
});
test('nothing happens in five minutes without the player', () => { for (const id of ['drop', 'lure']) { const { w, p, lost } = lesson(id, 25), { verb, thing } = p.using ?? {}; assert.ok(verb, id); for (let i = 0; i < 30; i++) { w.run(10); assert.ok(w.people.every(q => q === p || q.room.id !== 'hall')); assert.ok(!p.dead && p.using?.verb === verb && p.using.thing === thing, `${id} after ${i * 10} s`); assert.equal(lost(), null); } w.physics.free(); } });
