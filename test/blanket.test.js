import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { THINGS } from '../src/sim/things.js';
import { makeBeds, coverOf, flex, flexes } from '../src/sim/habits-backrooms.js';
import { abed, SEATS, spotOn, body } from '../src/sim/seats.js';
import { dangers, catches } from '../src/sim/dangers.js';
import { lit } from '../src/play/plan.js';
import { lab, who, at, doing, kinds, mine } from './bench.js';

const BED = 'four_poster_bed', hotels = [], open = i => (hotels[i] ??= buildWorld(makeContract(1 + i * 7919, { level: 1 + i % 6 })).world);
const found = () => Array.from({ length: 30 }, (_, i) => [...open(i).things.values()].filter(t => t.type === 'electric_blanket').map(t => ({ i, w: open(i), t, here: [...open(i).things.values()].filter(o => o.room === t.room) }))).flat().filter(f => f.here.some(o => o.type === BED));
const bedroom = (o = {}) => { const w = lab(o), bed = w.add(BED, at(0, 0, -12)), t = w.add('electric_blanket', at(0.07, 0.675, -11.76)); makeBeds(w); w.run(0.2); return { w, bed, t }; };
const near = (a, b, far) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < far;

test('in 30 hotels every electric blanket in a bedroom lies on the bed, one to a bed', () => {
  const all = found(); assert.ok(all.length >= 30, `only ${all.length}`); const beds = new Set();
  for (const { i, t, here } of all) { const bed = t.resting?.by; assert.ok(bed && here.includes(bed) && bed.type === BED, `hotel ${i}, ${t.room.id}: beside the bed`); assert.ok(coverOf(bed) === t); assert.ok(!beds.has(bed)); beds.add(bed); const up = t.pos.y - t.half.y - t.room.min.y; assert.ok(up > 0.66 && up < 0.72, `${up.toFixed(2)} m up`); }
});

test('in 30 hotels it covers whoever sleeps there from the feet to the chest, and leaves the head free', () => {
  for (const { i, w, t } of found()) {
    const bed = t.resting.by, p = who(w, 0, 0, { y: t.room.min.y }); p.room = t.room; p.pos = spotOn(bed, SEATS[BED]); p.using = { thing: bed, verb: 'sleep', left: 9, t: 2 }; const under = q => Math.abs(q.x - t.pos.x) < t.half.x && Math.abs(q.z - t.pos.z) < t.half.z, points = body(p); w.people.splice(w.people.indexOf(p), 1);
    assert.equal(points.length, 5); assert.ok(points.slice(0, 4).every(under), `hotel ${i}: legs out`); assert.ok(!under(points[4]), `hotel ${i}: over the head`); assert.ok(t.pos.z + t.half.z < bed.pos.z + bed.half.z && Math.abs(t.pos.x - bed.pos.x) + t.half.x < 0.9, 'over the edge');
  }
});

test('in 30 hotels its cord runs in one piece to a socket on the wall behind the bed that nothing hides', () => {
  for (const { i, t, here } of found()) {
    const cord = flex(t), r = t.room, end = cord.at(-1)[1]; assert.ok(near(cord[0][0], t.pos, 1.3)); for (let k = 1; k < cord.length; k++) assert.ok(near(cord[k - 1][1], cord[k][0], 1e-9)); assert.ok(Math.abs(end.z - r.min.z) < 0.03 && end.x > r.min.x + 0.05 && end.x < r.max.x - 0.05, `hotel ${i}, ${r.id}`); assert.ok(end.y - r.min.y > 0.15 && end.y - r.min.y < 0.6);
    const hidden = here.filter(o => o !== t && o.gap({ ...end, z: end.z + 0.1 }) < 0.06); assert.deepEqual(hidden.map(o => o.type), [], `hotel ${i}, ${r.id}`);
  }
});

test('the bed can still be slept in and sat on, and whoever wants the blanket gets into the bed', () => {
  for (const verb of ['sleep', 'sit']) { const { w, bed } = bedroom(), p = who(w, 3, -8); assert.ok(doing(w, p, bed, verb, 12)); w.run(3); assert.ok(p.using?.thing === bed && !p.dead); p.using.left = 0.1; w.run(4); assert.ok(!p.using && p.able); }
  for (const verb of ['sleep', 'warm']) { const { w, bed, t } = bedroom(), p = who(w, 3, -8); p.goUse(t, verb); w.run(6); assert.ok(p.using?.thing === bed && p.using.verb === 'sleep', verb); }
  const { w, bed, t } = bedroom(), p = who(w, 3, -8); assert.ok(!p.options().some(o => o.thing === t)); assert.ok(p.options().some(o => o.thing === bed));
});

test('a shot cable kills whoever sleeps under it or sits on it', () => {
  for (const verb of ['sleep', 'sit']) { const { w, bed, t } = bedroom(), p = who(w, 3, -8), by = who(w, 2.4, -11); assert.ok(doing(w, p, bed, verb, 12)); w.run(2); w.shoot(t, 'cable'); w.run(0.3); assert.equal(p.dead?.how, 'electrocuted', verb); assert.ok(mine(w, p.dead.event)); assert.ok(!by.dead, 'who stands beside the bed is safe'); }
});

test('a broken controller sets the bed on fire, and whoever sleeps under the blanket does not get out', () => {
  const { w, bed, t } = bedroom(), p = who(w, 3, -8), by = who(w, 5, -9); assert.ok(doing(w, p, bed, 'sleep', 12, 3)); w.run(1.5); w.shoot(t, 'controller'); w.run(2.5); assert.ok(p.using?.thing === bed && !p.dead, 'sleeps on'); w.run(4); assert.equal(p.dead?.how, 'burned'); assert.ok(mine(w, p.dead.event)); assert.ok(!by.dead);
});

test('whoever sleeps in a burning bed without a blanket, or only sits on the edge, gets out', () => {
  for (const verb of ['sleep', 'sit']) { const w = lab(), bed = w.add(BED, at(0, 0, -12)), p = who(w, 3, -8); if (verb === 'sit') { w.add('electric_blanket', at(0.07, 0.675, -11.76)); makeBeds(w); } assert.ok(doing(w, p, bed, verb, 12)); w.ignite(bed, null); w.run(6); assert.ok(!p.dead && !p.using, verb); }
});

test('without power the blanket harms nobody', () => {
  for (const part of ['cable', 'controller']) { const { w, bed, t } = bedroom(), p = who(w, 3, -8); w.circuits.get(t.room.circuit).on = false; assert.ok(doing(w, p, bed, 'sleep', 12)); w.shoot(t, part); w.run(14); assert.ok(!p.dead, part); }
});

test('its rings are round the sleeper, name the blanket, and are sure of whoever lies there', () => {
  const { w, bed, t } = bedroom(), p = who(w, 3, -8), of = () => dangers(w).filter(d => d.thing === t && d.use), kind = part => of().find(d => d.part === part); assert.deepEqual(of().map(d => `${d.part} ${d.kind}`).sort(), ['cable shock', 'controller fire']);
  for (const d of of()) { assert.ok(d.use === bed && !d.live && !catches(d, p)); assert.ok(Math.hypot(d.spot.x - bed.pos.x, d.spot.z - bed.pos.z) < 0.2, 'in the middle of the bed'); }
  assert.ok(doing(w, p, bed, 'sleep', 12)); w.run(1); for (const part of ['cable', 'controller']) assert.ok(kind(part).live && catches(kind(part), p), part); w.shoot(t, 'controller'); w.run(0.3); assert.ok(of().some(d => d.kind === 'fire' && d.live && catches(d, p)), 'while it burns');
});

test('it goes where the bed goes, and drops to the floor when the bed is gone', () => {
  const { w, bed, t } = bedroom(), off = { x: t.pos.x - bed.pos.x, z: t.pos.z - bed.pos.z }; w.push(bed, { x: 1, y: 0, z: 0 }, 4, null); w.run(2); assert.ok(bed.pos.x > 0.3, `${bed.pos.x.toFixed(2)}`); assert.ok(Math.abs(t.pos.x - bed.pos.x - off.x) < 0.1 && Math.abs(t.pos.z - bed.pos.z - off.z) < 0.1); assert.ok(coverOf(bed) === t);
  w.remove(bed); w.run(2); assert.ok(!t.resting && !t.fixed && t.pos.y < 0.1); assert.ok(!flex(t));
});

test('a hot water bottle brought to the bed lies on the blanket, and shorts it when it bursts', () => {
  const w = lab({ id: 'suite_w', max: { x: 14, y: 4, z: 14 } }), bed = w.add(BED, at(0, 0, -12)), t = w.add('electric_blanket', at(0.07, 0.675, -11.76)); w.addRoom({ id: 'kitchen', min: { x: 14, y: 0, z: -14 }, max: { x: 24, y: 4, z: 14 } }); w.link('suite_w', 'kitchen', at(14, 0, 0)); makeBeds(w); const b = w.add('hot_water_bottle', at(18, 0, 0)), c = who(w, 18, 2, { role: 'cleaner' });
  assert.ok(THINGS.hot_water_bottle.delivers.includes('suite_w')); c.goUse(b, 'deliver'); w.run(40); assert.ok(b.resting?.by === bed, 'brought to the bed'); assert.ok(b.pos.y - b.half.y > t.pos.y + t.half.y - 0.01, 'on top of the blanket'); w.shoot(b, 'seam'); const p = who(w, 5, -4); p.goUse(bed, 'sleep'); w.run(14); assert.equal(p.dead?.how, 'scalded', 'the water gets there first'); assert.ok(kinds(w).includes('short') && t.live, 'and the blanket is live for the next one');
});

test('the cord is drawn as long as the blanket lies there, and ends in a plate on the wall', () => {
  const { w, bed, t } = bedroom(), all = flexes(w); assert.equal(all.length, flex(t).length + 1); const [a, b, , thick] = all.at(-1); assert.ok(thick > 2 && Math.abs(b.z - t.room.min.z) < 0.011 && Math.hypot(a.x - b.x, a.y - b.y) < 1e-9); w.remove(bed); w.run(1); assert.equal(flexes(w).length, 0);
});

test('whoever is still climbing in is marked for the blanket at the same moment as for the canopy, and only then harmed', () => {
  for (const [x, z] of [[1.8, 1.85], [0, 2.4], [-2.2, 0.3]]) {
    const { w, bed, t } = bedroom(), p = who(w, x, -12 + z); p.goUse(bed, 'sleep'); const mark = (thing, kind) => lit(dangers(w), p).some(d => d.use === bed && d.thing === thing && d.kind === kind), burns = () => dangers(w).some(d => d.use === bed && d.kind === 'fire' && d.live); for (let i = 0; i < 600 && !p.using; i++) w.step(); assert.ok(p.using && !mark(t, 'shock') && !burns(), `from ${x}, ${z}: marked beside the bed`);
    let steps = 0; for (; steps < 180 && !mark(t, 'shock'); steps++) { assert.ok(!mark(bed, 'falls') && !burns()); w.step(); } assert.ok(steps > 5 && steps < 120, `from ${x}, ${z}: after ${steps} steps`); assert.ok(mark(bed, 'falls') && burns()); w.shoot(t, 'cable'); w.run(0.2); assert.equal(p.dead?.how, 'electrocuted');
    const o = bedroom(), q = who(o.w, x, -12 + z); q.goUse(o.bed, 'sleep'); for (let i = 0; i < 600 && !q.using; i++) o.w.step(); o.w.shoot(o.t, 'cable'); o.w.step(); assert.ok(!q.dead, 'not harmed beside the bed'); assert.ok(dangers(o.w).some(d => d.thing === o.t && d.kind === 'shock' && d.live && catches(d, q)), 'but marked, as the bed is live now'); o.w.run(3); assert.ok(q.dead?.how === 'electrocuted' || q.using?.thing !== o.bed);
  }
});

test('a canopy that comes down on the bed leaves the blanket on the mattress under it', () => {
  for (const asleep of [true, false]) { const { w, bed, t } = bedroom(), p = who(w, 3, -8); if (asleep) { assert.ok(doing(w, p, bed, 'sleep', 12)); w.run(2); } const was = { ...t.pos }, cord = flex(t); w.shoot(bed, 'post', at(0, 0, -1)); w.run(3); assert.equal(p.dead?.how, asleep ? 'crushed' : undefined); assert.ok(near(t.pos, was, 0.01) && coverOf(bed) === t && t.pos.y + t.half.y < bed.pos.y - bed.half.y + bed.def.canopy.low); assert.ok(flex(t).every((q, i) => near(q[0], cord[i][0], 0.01) && near(q[1], cord[i][1], 0.01)), 'the cord stays'); }
});

test('in real hotels nobody gets out from under a blanket that has gone wrong, not even to see what the noise was', () => {
  for (const [part, how] of [['controller', 'burned'], ['cable', 'electrocuted']]) { let n = 0; for (const i of [0, 1, 2, 8, 12, 14, 27]) {
    const { world: w, target: p } = buildWorld(makeContract(1 + i * 7919, { level: 1 + i % 6 })), t = [...w.things.values()].find(t => t.type === 'electric_blanket' && t.resting); if (!t) { w.physics.free(); continue; } n++; const bed = t.resting.by; w.run(0.5); p.leave(); p.wander = false; p.goal = null; p.path = []; p.room = t.room; p.pos = { x: bed.pos.x, y: t.room.min.y, z: bed.pos.z + bed.half.z + 0.4 }; p.use(bed, 'sleep'); p.using.left = 60; w.run(2.5);
    assert.ok(abed(bed, p), `hotel ${i}: not asleep`); w.shoot(t, part); for (let k = 0; k < 24 && !p.dead; k++) { w.run(0.5); assert.ok(p.dead || p.using?.thing === bed, `hotel ${i}: got up after the ${part}`); } assert.equal(p.dead?.how, how, `hotel ${i}`); w.physics.free();
  } assert.equal(n, 7); }
});

test('when the power fails right after the dial is hit the blanket holds nobody: the sleeper wakes and gets away from the burning bed', () => {
  const { world: w, target: p } = buildWorld(makeContract(1, { level: 1 })), t = [...w.things.values()].find(t => t.type === 'electric_blanket' && t.resting), bed = t.resting.by; w.run(0.5); p.leave(); p.wander = false; p.goal = null; p.path = []; p.room = t.room; p.pos = { x: bed.pos.x, y: t.room.min.y, z: bed.pos.z + bed.half.z + 0.4 }; p.use(bed, 'sleep'); p.using.left = 60; w.run(4); w.shoot(t, 'controller'); w.run(0.1); assert.ok(t.runaway && !bed.burning); w.circuits.get(t.room.circuit).on = false;
  for (let k = 0; k < 24 && !p.dead && p.using?.thing === bed; k++) w.run(0.5); assert.ok(!p.dead && p.using?.thing !== bed, p.dead ? p.dead.how : 'still in the bed'); w.physics.free();
});
