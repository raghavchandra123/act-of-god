import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { FLUIDS } from '../src/sim/materials.js';
import { at, lab, who, hotel, kinds, mine, story } from './bench.js';

const VENTS = new Set(['valve', 'vent', 'vessel', 'pressure', 'flame']), leaky = Object.entries(THINGS).flatMap(([type, d]) => d.parts.filter(p => VENTS.has(p.role)).map(p => [type, p]));
const KITCHEN = { min: at(-6, 0, -6), max: at(6, 4.4, 6) }, cut = (z = 2.1) => { const w = lab(KITCHEN), t = w.add('walk_in_freezer', at(0, 0, 0)), p = who(w, 0, z); w.run(0.3); return { w, t, p, room: w.rooms.get('lab') }; };

test('whatever a part can let out has a name and a place in the air or on the floor', () => {
  const air = Object.keys(lab().rooms.get('lab').air); assert.ok(leaky.length >= 50, `${leaky.length} parts`);
  for (const [type, d] of Object.entries(THINGS)) { if (d.vents) assert.ok(air.includes(d.vents), `${type} lets out ${d.vents}, which no room can hold`); if (d.holds) assert.ok(FLUIDS[d.holds.fluid], type); if (d.holds && FLUIDS[d.holds.fluid].airborne) assert.ok(air.includes(d.holds.fluid), type); }
  for (const [type, p] of leaky) if (['valve', 'vent'].includes(p.role)) assert.ok(THINGS[type].vents || THINGS[type].holds, `the ${p.name} of the ${type} lets out nothing`);
});
test('no part that vents, leaks or bursts ever leaves the air without a number', () => {
  for (const [type, p] of leaky) {
    const w = lab(), before = Object.keys(w.rooms.get('lab').air).sort(), t = w.add(type, at(0, type === 'frozen_lake' ? -0.25 : 0, 0)); w.run(0.2); w.shoot(t, p.name); w.run(1.2); const r = w.rooms.get('lab');
    assert.deepEqual(Object.keys(r.air).sort(), before, `${type}: ${p.name}`); for (const [k, v] of Object.entries(r.air)) assert.ok(Number.isFinite(v), `${type}: ${p.name} made ${k} ${v}`); assert.ok(Number.isFinite(r.temp), type); w.physics.free();
  }
});
test('coolant-chill: a cut coolant pipe chills the room, ices the floor and drives off whoever stands by it', () => {
  const { w, t, p, room } = cut(); w.shoot(t, 'coolant pipe'); w.run(1); const e = w.events.find(e => e.kind === 'frosted'); assert.equal(e?.who, p, kinds(w).join(' ')); assert.ok(mine(w, e)); assert.ok(p.fleeing || p.down > 0 || p.dead); w.run(9); assert.ok(w.puddles.some(q => q.frozen)); w.run(20); assert.ok(room.temp < 12, `${room.temp}`); assert.ok(room.air.coolant > 20);
});
test('coolant-breath: in a shut room the coolant takes the breath, then the senses, then the cold does the rest', () => {
  const { w, t, p, room } = cut(5); w.shoot(t, 'coolant pipe'); for (let i = 0; i < 240 && !p.dead; i++) w.run(0.5); assert.ok(room.temp < 0, `${room.temp}`); const told = kinds(w); assert.ok(told.includes('gasps') && told.includes('faints'), told.join(' ')); assert.ok(p.dead, `awake after two minutes at ${room.temp}`); assert.ok(mine(w, p.dead.event)); const s = story(w, p); assert.match(s, /coolant/i); assert.match(s, /breath/);
});
test('whoever passes out stays out while the air is bad, and comes round once it is good', () => {
  const { w, p, room } = cut(5), bad = () => { room.air.coolant = 200; room.temp = 15; }; bad(); room.coolantBy = w.emit('leak', { fluid: 'coolant', at: p.pos, room }); w.run(1); assert.equal(p.gasping?.kind, 'gasps'); const early = p.winded; w.run(3); assert.ok(p.winded > early);
  for (let i = 0; i < 1800 && p.state !== 'down'; i++) { bad(); w.step(); } assert.equal(p.downCause?.kind, 'faints'); let woke = 0; for (let i = 0; i < 1200; i++) { bad(); w.step(); if (p.state !== 'down') woke++; } assert.equal(woke, 0, 'flickered awake'); room.air.coolant = 0; w.run(11); assert.equal(p.gasping, null); assert.ok(p.able && !p.dead, `still ${p.state}`);
});
test('passing out on the stairs is a fall down them', () => { const w = hotel(), p = who(w, 3, -3); p.goTo(at(-10, 5, -6)); for (let i = 0; i < 200 && !(p.onStairs && p.pos.y > 2); i++) w.run(0.1); assert.ok(p.onStairs, 'never reached the stairs'); p.winded = 20; p.room.air.coolant = p.room.volume; w.run(0.5); assert.ok(kinds(w).includes('faints')); assert.ok(kinds(w).includes('tumbles'), kinds(w).join(' ')); });
test('with a way out nobody has to stay for it, and it is over in the end', () => {
  const w = lab(KITCHEN); w.addRoom({ id: 'yard', min: at(-14, 0, 6), max: at(14, 9, 40), outdoors: true }); w.link('lab', 'yard', at(4, 0, 6), { open: true, width: 2 }); const t = w.add('walk_in_freezer', at(0, 0, 0)), p = who(w, -5, -4); w.run(0.3); w.shoot(t, 'coolant pipe'); w.run(60); assert.ok(!p.dead); assert.equal(p.room.id, 'yard'); w.run(40); assert.equal(t.venting, null); const { air, volume } = w.rooms.get('lab'); w.run(90); assert.ok(air.coolant / volume < 0.03, `still ${air.coolant / volume}`);
});
test('a freezer nobody has touched troubles nobody', () => { const { w, p, room } = cut(); w.run(60); assert.equal(room.air.coolant, 0); assert.ok(room.temp > 19); assert.ok(!p.dead && !kinds(w).some(k => ['frosted', 'gasps', 'faints'].includes(k))); });
