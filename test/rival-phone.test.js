import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, makeContract } from '../src/sim/contract.js';
import { drawn } from '../src/sim/lure.js';
import { World } from '../src/sim/world.js';
import { ahead } from '../src/play/plan.js';
import { at, who } from './bench.js';

const phones = w => [...w.things.values()].filter(t => t.type === 'telephone'), quirk = k => k.evening.quirks.some(q => q.id === 'phone'), open = k => { const { world: w, target, guests } = buildWorld(k); return { w, target, guests, rival: guests[k.evening.rival - 1], bells: phones(w) }; };
const EVENINGS = []; for (let n = 0; EVENINGS.length < 24; n++) { const k = makeContract(n * 7919 + 13, { level: 1 + n % 4 }); if (!quirk(k) && k.placements.filter(p => p.type === 'telephone').length > 1) EVENINGS.push(k); }

test('in a hotel with more than one telephone one rings for the rival, who answers it from anywhere, and the sign says so before', () => {
  const wrong = []; let rung = 0, came = 0; for (const k of EVENINGS) {
    const { w, target, rival, bells } = open(k), his = bells.slice(1).find(t => t.owner === rival); if (bells[0].owner !== target) wrong.push(`${k.seed}: the first is not the target's`); if (!his) { wrong.push(`${k.seed}: none is his`); continue; } w.run(20); if (!rival.able || rival.fury || rival.using?.verb === 'ride') continue;
    const d = drawn(w, his.pos, { thing: his, part: 'bell' }); if (d?.who !== rival || !['curious', 'unsure'].includes(d.mood)) { wrong.push(`${k.seed}: ${d?.who.name} ${d?.mood}`); continue; } w.shoot(his, 'bell'); w.run(0.6); if (!w.events.some(e => e.kind === 'answers' && e.who === rival)) { wrong.push(`${k.seed}: he does not go`); continue; }
    const end = w.time + 60; while (w.time < end && !(rival.using?.thing === his)) w.run(0.5); rung++; came += rival.using?.thing === his; w.physics.free();
  } assert.deepEqual(wrong, []); assert.ok(rung >= 20 && came / rung > 0.85, `${came} of ${rung} arrive`);
});
test('his is the one beside a blade, a letter or something heavy, if there is a choice', () => {
  let chosen = 0; for (const k of EVENINGS) {
    const { w, rival, bells } = open(k), near = t => { const a = { pos: { x: t.pos.x, y: t.room.min.y, z: t.pos.z } }, l = [...w.things.values()].filter(o => o.room === t.room && !o.gone); return { letter: l.some(o => o.type === 'secret_letter'), blade: l.some(o => ['carving_station', 'knife_block', 'shaving_stand', 'crossed_swords'].includes(o.type) && o.pos.y - o.half.y < t.room.min.y + 1.85 && o.gap({ ...a.pos, y: o.pos.y }) < 3.9) }; }, rest = bells.slice(1), his = rest.filter(t => t.owner === rival), best = rest.some(t => near(t).letter || near(t).blade); if (best) { chosen++; assert.ok(his.some(t => near(t).letter || near(t).blade), `${k.seed}`); } w.physics.free();
  } assert.ok(chosen >= 8, `${chosen}`);
});
test('whoever expects a call gets every telephone, also his', () => {
  let n = 0; for (let i = 0; n < 4; i++) { const k = makeContract(i * 7919 + 13, { level: 1 + i % 4 }); if (!quirk(k) || k.placements.filter(p => p.type === 'telephone').length < 2) continue; n++; const { w, target, bells } = open(k); assert.ok(bells.every(t => t.owner === target)); w.physics.free(); }
});

const DT = 1 / 60, bell = (own, more) => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -8 }, max: { x: 14, y: 5, z: 8 } }); const p = who(w, -10, 0, { name: 'Ada Quill', role: 'guest' }), q = who(w, -13, 7, { name: 'Bo Drax', role: 'guest' }), t = w.add('telephone', at(10, 0, 0)); t.owner = own ? p : null; q.down = 99; p.idle = 60; more?.(w, p); w.run(0.2); const ring = () => { w.emit('switched_on', { thing: t, at: t.pos, loud: 3 }); w.run(0.5); assert.ok(p.goal?.use === t); }; return { w, p, t, ring }; };
test('whoever a telephone belongs to hurries to it without running, a stranger walks, and the marks know', () => {
  for (const [own, pace] of [[true, 2.4], [false, 1.35]]) { const { w, p, ring } = bell(own); ring(); w.run(0.8); assert.ok(!p.goal.run && p.state === 'walk'); const from = { ...p.pos }, soon = ahead({ pos: p.pos, path: p.path, goal: p.goal, speed: 0, freeze: 0, down: 0 }, 2); w.run(2); assert.ok(Math.abs(Math.hypot(p.pos.x - from.x, p.pos.z - from.z) - 2 * pace) < 0.1, `${own}`); assert.ok(Math.hypot(p.pos.x - soon.x, p.pos.z - soon.z) < 0.1, `${own}`); assert.ok(Math.abs(p.speed - pace) < 0.05); w.physics.free(); }
});
test('in a hurry they mind the same things as on a walk: spilled oil, a wire and something heavy that rolls', () => {
  for (const own of [true, false]) {
    let q; const oil = bell(own, (w, p) => { q = w.pour('oil', 3, at(0, 0, 0), 15, null); p.minds.add(q); }); oil.ring(); let near = 9; for (let i = 0; i < 1300 && oil.p.path.length; i++) { oil.w.run(DT); near = Math.min(near, Math.hypot(oil.p.pos.x - q.at.x, oil.p.pos.z - q.at.z)); } assert.ok(near >= q.r - 0.05, `round the oil, ${own}: ${near} of ${q.r}`); oil.w.run(0.5); assert.ok(oil.p.using?.thing === oil.t); oil.w.physics.free();
    const wire = bell(own); wire.w.wires.push({ a: at(0, 0.3, -7), b: at(0, 0.3, 7), left: 1, cause: null }); wire.ring(); for (let i = 0; i < 1300 && !wire.p.down; i++) wire.w.run(DT); assert.ok(wire.w.events.some(e => e.kind === 'trips' && e.who === wire.p), `over the wire, ${own}`); wire.w.physics.free();
    const pace = own ? 2.4 : 1.35, roll = bell(own), cask = roll.w.add('whisky_cask', at(-2, 0, -5)); roll.w.run(0.3); if (!cask.rolling) roll.w.roll(cask); roll.ring(); while (roll.p.pos.x < -2 - pace * 1.25) roll.w.run(DT); roll.w.push(cask, at(0, 0, 1), 4, roll.w.emit('shot', { thing: cask })); roll.w.run(3); assert.ok(roll.p.dead || roll.p.down > 0 || roll.w.events.some(e => e.kind === 'startled' && e.who === roll.p), `the cask, ${own}`); roll.w.physics.free();
    const tall = bell(own); tall.ring(); while (tall.p.pos.x < -1) tall.w.run(DT); const case_ = tall.w.add('bookcase', at(tall.p.pos.x + 0.2, 0, -1.2)), was = { ...tall.p.pos }; assert.ok(tall.p.dodge({ thing: case_, toward: { x: 0, z: 1 } }), `the bookcase, ${own}`); tall.w.run(1); assert.ok(Math.hypot(tall.p.pos.x - was.x, tall.p.pos.z - was.z) > 0.3); tall.w.physics.free();
  }
});
test('a telephone hurries nobody who cannot set off to it, whatever else they are on the way to', () => {
  const { w, p, t } = bell(true); assert.ok(p.goTo(at(-10, 0, 6), { why: null })); const other = p.goal; p.aboard = t; w.emit('switched_on', { thing: t, at: t.pos, loud: 3 }); w.run(0.5); assert.ok(!w.events.some(e => e.kind === 'answers' && e.who === p)); assert.ok(p.goal === other); assert.ok(other.pace === undefined, `${other.pace}`); w.physics.free();
});
