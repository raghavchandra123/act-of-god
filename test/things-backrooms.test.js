import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { FLUIDS } from '../src/sim/materials.js';
import { THINGS } from '../src/sim/things.js';
import { BACKROOMS } from '../src/sim/things-backrooms.js';
import { HOLD } from '../src/sim/uses.js';
import { ROOMS } from '../src/sim/hotel.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { HABITS } from '../src/sim/evening.js';
import { isWoman, WOMEN } from '../src/sim/names.js';
import { castFor } from '../src/actors/cast.js';
import { say, inspect } from '../src/sim/inspector.js';
import { VERB, POSES, DEATH, deathFor } from '../src/actors/poses.js';

const lab = (o = {}) => { const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: { x: -14, y: 0, z: -14 }, max: { x: 14, y: 12, z: 14 }, ...o }); return w; };
const PLAN = ['service', 'kitchen', 'dining', 'suite_r', 'spa'], NAMES = ['Boiler room', 'Kitchen', 'Dining room', 'Royal suite', 'Spa'];
const house = (seed = 5) => { const w = new World({ seed }); PLAN.forEach((id, i) => w.addRoom({ id, name: NAMES[i], min: { x: i * 10, y: 0, z: -6 }, max: { x: i * 10 + 10, y: 4.4, z: 6 } })); PLAN.slice(1).forEach((id, i) => w.link(PLAN[i], id, { x: (i + 1) * 10, y: 0, z: 4 })); return w; };
const who = (w, x, z, o = {}) => { const p = new Person(w, { name: 'Test Quill', at: { x, y: 0, z }, ...o, traits: { nervous: 0, curious: 0, ...o.traits } }); p.wander = false; w.people.push(p); return p; };
const put = (w, type, x = 0, z = 0, o = {}) => w.add(type, { x, y: 0, z }, o);
const kinds = w => new Set(w.events.map(e => e.kind));
const uses = (w, p, t, verb, s = 6) => { p.goUse(t, verb); w.run(s); };
const beside = (w, p, t, verb, s) => { p.pos = { x: t.pos.x, y: 0, z: t.pos.z + t.half.z + 0.5 }; p.use(t, verb); w.run(s); };
const wants = (p, t, verb) => p.options().some(o => o.thing === t && o.verb === verb);
const died = (w, p, how, ...from) => { assert.equal(p.dead?.how, how, [...kinds(w)].join(' ')); const tools = new Set(w.web(p.dead.event).filter(e => e.kind === 'shot').map(e => e.thing?.type)); for (const f of from) assert.ok(tools.has(f), `${f} is not in the chain: ${[...tools]}`); };

test('there are at least fifteen new kinds, all in the back rooms and suites', () => { const n = Object.keys(BACKROOMS); assert.ok(n.length >= 15, `${n.length}`); for (const k of n) { assert.equal(THINGS[k], BACKROOMS[k]); assert.ok(['kitchen', 'service', 'spa', 'suite'].includes(BACKROOMS[k].area), k); assert.ok(BACKROOMS[k].draws.length && BACKROOMS[k].draws.every(v => HOLD[v]), k); for (const id of BACKROOMS[k].delivers ?? []) assert.ok(ROOMS.some(r => r.id === id), `${k} goes to ${id}`); } });
test('everything the new objects can cause has words for the report and a way to fall', () => {
  const w = lab(), base = { thing: put(w, 'bell_board'), part: 'spa bell', who: { name: 'Ann Quill' }, to: { name: 'Spa' }, fluid: 'mud', room: { name: 'Bar' } };
  for (const kind of ['blocked', 'hisses', 'dusts', 'dusted', 'cracked', 'springs', 'unbalanced', 'wafts', 'misdosed', 'rings', 'delivers', 'fumbles', 'goes_off', 'fumes', 'drenched', 'goes_up', 'sets', 'missed_step', 'overflows', 'cold_stolen', 'leaps_out', 'flinches', 'choking', 'mixed_up', 'no_air', 'slams_down', 'overdosed', 'put_out', 'saved', 'shaken', 'eaten_away']) { const s = say({ kind, ...base }); assert.ok(s && !/undefined|_/.test(s), `${kind}: ${s}`); }
  for (const how of ['suffocated', 'choked', 'cut their own throat', 'baked', 'gassed', 'burned by chemicals']) { assert.ok(Object.keys(DEATH).some(k => how.startsWith(k)), how); const d = deathFor(how); if (d.pose) assert.ok(POSES[d.pose], how); }
  for (const v of ['deliver', 'shave', 'spray', 'shine', 'jiggle']) assert.ok(POSES[VERB[v]()], v);
});

test('carrying: a cleaner takes the cocoa to a suite, sets it on the bed, and it keeps its tampering', () => {
  const w = house(), bed = put(w, 'four_poster_bed', 35, -4), t = put(w, 'cocoa_tray', 15, 0), c = who(w, 15, 3, { role: 'cleaner' }); w.shoot(t, 'sleeping drops'); assert.ok(t.drowsy); uses(w, c, t, 'deliver', 6); assert.equal(t.carrier, c); assert.ok(t.pos.y > 0.7, `${t.pos.y}`); w.run(40);
  assert.equal(t.room.id, 'suite_r'); assert.equal(t.carrier, null); assert.ok(!c.carrying); assert.ok(t.drowsy); assert.ok(kinds(w).has('delivers')); assert.ok(t.gap(bed.pos) < 1.2, 'not on the bed'); assert.ok(t.pos.y > 0.4); assert.equal(t.resting?.by, bed); assert.ok(!kinds(w).has('burst_open'));
});
test('carrying: a loud bang makes the carrier drop it, and the mugs break', () => { const w = house(), t = put(w, 'cocoa_tray', 15, 0), c = who(w, 15, 3, { role: 'cleaner' }); put(w, 'four_poster_bed', 35, -4); uses(w, c, t, 'deliver', 7); assert.equal(t.carrier, c); w.emit('bang', { at: { ...c.pos }, loud: 1.4 }); w.run(2); assert.equal(t.carrier, null); assert.ok(kinds(w).has('fumbles')); assert.ok(t.parts.mugs.broken); assert.ok(w.puddles.some(q => q.fluid === 'cocoa')); });
test('carrying: hitting the thing itself also makes them drop it', () => { const w = house(), t = put(w, 'chocolate_box', 15, 0), c = who(w, 15, 3, { role: 'cleaner' }); put(w, 'four_poster_bed', 35, -4); uses(w, c, t, 'deliver', 7); assert.equal(t.carrier, c); w.shoot(t, 'ribbon'); w.run(1); assert.equal(t.carrier, null); });
test('carrying: only cleaners do it, and nobody sets off with something already broken', () => { const w = house(), t = put(w, 'cocoa_tray', 15, 0), g = who(w, 15, 3), c = who(w, 15, 4, { role: 'cleaner' }); assert.ok(!wants(g, t, 'deliver')); assert.ok(wants(c, t, 'deliver')); w.shoot(t, 'mugs'); assert.ok(!wants(c, t, 'deliver')); });

test('bell board: ringing the royal bell has something delivered to the royal suite', () => { const w = house(), b = w.add('bell_board', { x: 5, y: 1.6, z: -5.8 }), t = put(w, 'cocoa_tray', 15, 0), c = who(w, 16, 3, { role: 'cleaner' }); put(w, 'four_poster_bed', 35, -4); w.shoot(b, 'royal bell'); assert.ok(!b.parts['royal bell'].broken); w.run(45); assert.equal(t.room.id, 'suite_r'); assert.ok(kinds(w).has('rings')); assert.ok(!c.carrying); });
test('bell board: with nothing to carry they still go and see what is wanted', () => { const w = house(), b = w.add('bell_board', { x: 5, y: 1.6, z: -5.8 }), c = who(w, 5, 3, { role: 'cleaner' }); w.shoot(b, 'spa bell'); w.run(40); assert.equal(c.room.id, 'spa'); });
test('bell board: every bell rings for a room, and the hook drops it', () => { for (const p of BACKROOMS.bell_board.parts.filter(p => p.role === 'calls')) assert.ok(ROOMS.some(r => r.id === BACKROOMS.bell_board.calls[p.name]), p.name); const w = lab(), b = w.add('bell_board', { x: 0, y: 2, z: -13.8 }); w.shoot(b, 'hook'); w.run(2); assert.ok(b.pos.y < 1); });
test('fatal chain: bell, then a poisoned tray, reaches a guest who never leaves the suite', () => {
  const w = house(), b = w.add('bell_board', { x: 5, y: 1.6, z: -5.8 }), t = put(w, 'cocoa_tray', 15, 0), tin = put(w, 'rat_poison', 15.8, 0), p = who(w, 37, 2); who(w, 16, 3, { role: 'cleaner' }); put(w, 'four_poster_bed', 35, -4); w.shoot(tin, 'tin'); assert.ok(t.poison); w.shoot(b, 'royal bell'); w.run(45); assert.equal(t.room.id, 'suite_r'); uses(w, p, t, 'drink', 20); died(w, p, 'poisoned', 'rat_poison');
});

test('rat poison: the tin dusts the food around it and nothing further off', () => { const w = lab(), tin = put(w, 'rat_poison'), near = put(w, 'nut_bowl', 1.5), far = put(w, 'nut_bowl', 6), chair = put(w, 'dining_chair', -1); w.shoot(tin, 'tin'); assert.ok(near.poison); assert.ok(!far.poison); assert.ok(!chair.poison); });
test('rat poison: a cook only mistakes it for an ingredient once the label is gone', () => {
  const w = lab(), tin = put(w, 'rat_poison'), pot = put(w, 'stock_pot', 2), c = who(w, 0, 2, { role: 'chef' }); assert.ok(!wants(c, tin, 'cook')); w.shoot(tin, 'warning label'); assert.ok(wants(c, tin, 'cook')); uses(w, c, tin, 'cook', 9); assert.ok(pot.poison); assert.ok(w.chain(pot.poison).some(e => e.kind === 'shot'));
});
test('rat poison: the lid flies off', () => { const w = lab(), tin = put(w, 'rat_poison'); w.shoot(tin, 'lid'); assert.ok(kinds(w).has('knocked_off')); });
test('fatal chain: unlabelled rat poison, a confident chef, and supper', () => { const w = lab(), tin = put(w, 'rat_poison'), pot = put(w, 'stock_pot', 2), c = who(w, 0, 2, { role: 'chef' }), p = who(w, 2, 3); w.shoot(tin, 'warning label'); uses(w, c, tin, 'cook', 9); uses(w, p, pot, 'eat', 18); died(w, p, 'poisoned', 'rat_poison'); });

test('pressure cooker: left alone it only simmers', () => { const w = lab(); put(w, 'pressure_cooker'); w.run(60); assert.ok(!kinds(w).has('pressure_burst')); assert.ok(!kinds(w).has('boiling')); });
test('pressure cooker: a jammed relief weight builds up, hisses as a warning, and takes the cook with it', () => { const w = lab(), t = put(w, 'pressure_cooker'), p = who(w, 6, 6); w.shoot(t, 'relief weight'); w.run(8); assert.ok(kinds(w).has('hisses')); assert.ok(!kinds(w).has('pressure_burst')); p.leave(); p.pos = { x: 0, y: 0, z: 0.8 }; w.run(12); assert.ok(kinds(w).has('pressure_burst')); died(w, p, 'explosion', 'pressure_cooker'); });
test('pressure cooker: with the heat off nothing builds up', () => { const w = lab(), t = put(w, 'pressure_cooker', 0, 0, { on: false }); w.shoot(t, 'relief weight'); w.run(30); assert.ok(!kinds(w).has('pressure_burst')); });
test('pressure cooker: thermostat, clamp and sight glass', () => {
  const a = lab(), t = put(a, 'pressure_cooker'); a.shoot(t, 'thermostat'); a.run(12); assert.ok(kinds(a).has('pressure_burst'));
  const b = lab(), u = put(b, 'pressure_cooker'); b.shoot(u, 'lid clamp'); assert.equal(b.events.find(e => e.kind === 'launch')?.what, 'lid'); b.shoot(u, 'relief weight'); b.run(25); assert.ok(!kinds(b).has('pressure_burst'), 'an open pot cannot build pressure');
  const c = lab(), v = put(c, 'pressure_cooker'); c.shoot(v, 'sight glass'); c.run(3); assert.ok(c.puddles.length);
});

test('cocoa tray: the drops put whoever drinks it to sleep, wherever they have got to', () => { const w = lab(), t = put(w, 'cocoa_tray'), b = put(w, 'bathtub', 4), p = who(w, 0, 1); w.shoot(t, 'sleeping drops'); uses(w, p, t, 'drink', 3); assert.ok(!p.asleep); uses(w, p, b, 'relax', 20); died(w, p, 'drowned', 'cocoa_tray'); });
test('cocoa tray: mugs spill, marshmallows are ruined, and it does no harm untouched', () => { const w = lab(), t = put(w, 'cocoa_tray'), p = who(w, 0, 1); uses(w, p, t, 'drink', 25); assert.ok(!p.dead && !p.asleep); w.shoot(t, 'marshmallows'); assert.ok(kinds(w).has('food_ruined')); w.shoot(t, 'mugs'); assert.ok(w.puddles.some(q => q.fluid === 'cocoa')); });

test('cream siphon: a blocked nozzle waits for the next person to squeeze it', () => { const w = lab(), t = put(w, 'cream_siphon'), p = who(w, 0, 1); w.shoot(t, 'nozzle'); w.run(20); assert.ok(!kinds(w).has('goes_off'), 'it went off by itself'); uses(w, p, t, 'eat', 4); died(w, p, 'struck', 'cream_siphon'); assert.ok(kinds(w).has('goes_off')); });
test('cream siphon: the cartridge sends it across the room, and it is safe untouched', () => { const w = lab(), t = put(w, 'cream_siphon'), p = who(w, 0, 1); uses(w, p, t, 'eat', 8); assert.ok(!p.dead); const x = { ...t.pos }; w.shoot(t, 'cartridge'); w.run(1); assert.ok(Math.hypot(t.pos.x - x.x, t.pos.z - x.z) > 1); assert.ok(w.puddles.some(q => q.fluid === 'cream')); });

test('hot water bottle: a cracked seam holds until somebody sleeps on it', () => { const w = lab(), b = put(w, 'four_poster_bed'), t = w.add('hot_water_bottle', { x: 0.4, y: b.half.y * 2 + 0.01, z: 0 }), p = who(w, 2, 2); w.shoot(t, 'seam'); w.run(10); assert.ok(!kinds(w).has('goes_off')); uses(w, p, b, 'sleep', 8); died(w, p, 'scalded', 'hot_water_bottle'); });
test('hot water bottle: someone awake only yelps, and the stopper leaks', () => { const w = lab(), t = put(w, 'hot_water_bottle'), p = who(w, 0, 1); w.shoot(t, 'seam'); uses(w, p, t, 'warm', 4); assert.ok(!p.dead); assert.ok(kinds(w).has('goes_off')); const v = lab(), u = put(v, 'hot_water_bottle'); v.shoot(u, 'stopper'); v.run(4); assert.ok(v.puddles.some(q => q.fluid === 'water')); });
test('hot water bottle: one that bursts shorts the electric blanket under it', () => { const w = lab(), b = put(w, 'electric_blanket'), t = w.add('hot_water_bottle', { x: 0.4, y: 0.06, z: 0 }), p = who(w, 2, 2); w.shoot(t, 'seam'); beside(w, p, t, 'warm', 3); assert.ok(kinds(w).has('short')); assert.ok(b.live); });

test('chocolate box: an allergic guest avoids it until the card is unreadable', () => { const w = lab(), t = put(w, 'chocolate_box'), p = who(w, 0, 1, { traits: { allergy: 'nuts' } }); assert.ok(!wants(p, t, 'eat')); w.shoot(t, 'ingredients card'); assert.ok(wants(p, t, 'eat')); uses(w, p, t, 'eat', 45); assert.equal(p.dead?.how, 'allergic reaction'); });
test('chocolate box: a fright with a mouth full is fatal alone, and survivable in company', () => {
  for (const friend of [false, true]) { const w = lab(), t = put(w, 'chocolate_box'), p = who(w, 0, 1); if (friend) who(w, 4, 4); uses(w, p, t, 'eat', 3); assert.ok(p.using); w.emit('bang', { at: { x: 5, y: 1, z: 0 }, loud: 1.4 }); w.run(20); assert.ok(kinds(w).has('choking')); assert.equal(p.dead?.how, friend ? undefined : 'choked'); if (friend) assert.ok(kinds(w).has('saved')); }
});
test('fatal chain: a pressure cooker going off next door frightens someone eating chocolates', () => { const w = lab(), t = put(w, 'chocolate_box'), k = put(w, 'pressure_cooker', 9), p = who(w, 0, 1); w.shoot(k, 'relief weight'); w.run(12); uses(w, p, t, 'eat', 24); died(w, p, 'choked', 'pressure_cooker'); });
test('chocolate box: the chocolates roll away and the ribbon only tears', () => { const w = lab(), t = put(w, 'chocolate_box'); w.shoot(t, 'chocolates'); assert.ok(t.scattered); w.shoot(t, 'ribbon'); assert.ok(kinds(w).has('tear')); });

test('pool chemicals: one drum is a mess, both together make a gas that drives people out', () => { const w = lab({ max: { x: 14, y: 4, z: 14 } }), r = w.rooms.get('lab'), t = put(w, 'pool_chemicals'), p = who(w, 3, 0); w.shoot(t, 'bleach drum'); w.run(10); assert.equal(r.air.fumes, 0); w.shoot(t, 'acid drum'); w.run(12); assert.ok(r.air.fumes > 1); assert.ok(kinds(w).has('fumes')); assert.ok(kinds(w).has('flees')); assert.ok(p.panic > 0); });
test('fatal chain: people who cannot leave the fumes are gassed', () => { const w = lab({ min: { x: -5, y: 0, z: -5 }, max: { x: 5, y: 4, z: 5 } }), t = put(w, 'pool_chemicals'), p = who(w, 3, 0); p.doze(w.emit('test')); w.shoot(t, 'bleach drum'); w.shoot(t, 'acid drum'); w.run(40); died(w, p, 'gassed', 'pool_chemicals'); });
test('pool chemicals: people with a way out get out', () => { const w = house(), t = put(w, 'pool_chemicals', 45, 0), p = who(w, 43, 2); w.shoot(t, 'bleach drum'); w.shoot(t, 'acid drum'); w.run(25); assert.ok(!p.dead); assert.notEqual(p.room.id, 'spa'); });
test('pool chemicals: a broken pump overdoses the next bath it is taken to', () => {
  const w = house(), t = put(w, 'pool_chemicals', 5, 0), tub = put(w, 'hot_tub', 45, -3), c = who(w, 5, 2, { role: 'cleaner' }); w.shoot(t, 'dosing pump'); uses(w, c, t, 'deliver', 70); assert.equal(t.room.id, 'spa'); assert.ok(tub.overdosed, [...kinds(w)].join(' '));
  const p = who(w, 45, 1); uses(w, p, tub, 'bathe', 8); assert.ok(!p.dead); assert.ok(!p.using); p.drunk = 0.9; p.fleeing = null; uses(w, p, tub, 'bathe', 8); died(w, p, 'burned by chemicals', 'pool_chemicals');
});
test('pool chemicals: a sound pump does the pool no harm', () => { const w = house(), t = put(w, 'pool_chemicals', 5, 0), tub = put(w, 'hot_tub', 45, -3), c = who(w, 5, 2, { role: 'cleaner' }); uses(w, c, t, 'deliver', 70); assert.equal(t.room.id, 'spa'); assert.ok(!tub.overdosed); assert.ok(t.pos.y < 1); });
test('pool chemicals: without the label somebody takes them for bath salts', () => { const w = lab(), t = put(w, 'pool_chemicals'), p = who(w, 0, 2); assert.ok(!wants(p, t, 'use')); w.shoot(t, 'warning label'); assert.ok(wants(p, t, 'use')); uses(w, p, t, 'use', 7); assert.ok(kinds(w).has('mixed_up')); assert.ok(kinds(w).has('fumes')); });
test('acid eats through whatever is standing in it', () => { const w = lab(), t = put(w, 'pool_chemicals'), g = put(w, 'grandfather_clock', 0.9, 0); w.shoot(t, 'acid drum'); w.run(5); assert.equal(g.supports().length, 2); w.run(30); assert.ok(kinds(w).has('topple')); assert.ok(w.chain(g.cause).some(e => e.kind === 'shot')); });

test('flotation tank: the strut shuts the lid on whoever is inside, and an engineer can let them out', () => {
  const w = lab(), t = put(w, 'flotation_tank'), p = who(w, 3, 2); uses(w, p, t, 'relax', 5); assert.ok(p.using); w.shoot(t, 'lid strut'); w.run(1); assert.ok(p.trapped); assert.ok(t.shut); w.run(40); assert.ok(!p.dead, 'there is an air vent'); who(w, 5, 5, { role: 'engineer' }); w.run(30); assert.ok(!p.trapped); assert.ok(!t.shut);
});
test('fatal chain: a shut tank with a blocked vent', () => { const w = lab(), t = put(w, 'flotation_tank'), p = who(w, 3, 2); w.shoot(t, 'air vent'); uses(w, p, t, 'relax', 5); w.run(8); assert.ok(!p.dead, 'an open tank has plenty of air'); p.using.left = 30; w.shoot(t, 'lid strut'); w.run(40); died(w, p, 'suffocated', 'flotation_tank'); assert.ok(p.dead.hidden); });
test('fatal chain: a shut tank with a stuck thermostat', () => { const w = lab(), t = put(w, 'flotation_tank'), p = who(w, 3, 2); uses(w, p, t, 'relax', 5); w.shoot(t, 'lid strut'); w.shoot(t, 'thermostat'); w.run(12); died(w, p, 'scalded', 'flotation_tank'); });
test('flotation tank: the plug drains it, and nobody climbs into a shut one', () => { const w = lab(), t = put(w, 'flotation_tank'), full = t.litres, p = who(w, 3, 2); w.shoot(t, 'drain plug'); w.run(10); assert.ok(t.litres < full * 0.9); assert.ok(w.puddles.length); w.shoot(t, 'lid strut'); assert.ok(!wants(p, t, 'relax')); });

test('scent diffuser: too much lavender puts the bathers to sleep', () => { const w = lab(), t = put(w, 'scent_diffuser'), tub = put(w, 'hot_tub', 3), p = who(w, 3, 3); uses(w, p, tub, 'bathe', 5); p.using.left = 60; w.shoot(t, 'mist nozzle'); w.run(20); died(w, p, 'drowned', 'scent_diffuser'); });
test('scent diffuser: with the power gone it stops, people far away stay awake, and lavender is still pollen', () => {
  const w = lab(), t = put(w, 'scent_diffuser'), p = who(w, 1, 1); w.shoot(t, 'cable'); w.shoot(t, 'mist nozzle'); w.run(20); assert.ok(!p.asleep);
  const v = lab(), u = put(v, 'scent_diffuser'), far = who(v, 11, 11), sneezy = who(v, 1, 1, { traits: { allergy: 'pollen' } }); v.shoot(u, 'mist nozzle'); v.run(45); assert.ok(!far.asleep); assert.equal(sneezy.dead?.how, 'allergic reaction');
  const x = lab(), o = put(x, 'scent_diffuser'); x.shoot(o, 'lavender oil'); assert.ok(x.puddles.some(q => q.fluid === 'oil'));
});

test('mud bath: overheated mud sets hard and bakes whoever is in it', () => { const w = lab(), t = put(w, 'mud_bath'), p = who(w, 3, 2); uses(w, p, t, 'relax', 5); assert.ok(p.using); w.shoot(t, 'thermostat'); w.run(4); assert.ok(kinds(w).has('sets')); assert.ok(p.trapped); w.run(40); died(w, p, 'baked', 'mud_bath'); });
test('mud bath: an engineer can dig them out', () => { const w = lab(), t = put(w, 'mud_bath'), p = who(w, 3, 2); who(w, 5, 3, { role: 'engineer' }); uses(w, p, t, 'relax', 5); w.shoot(t, 'thermostat'); w.run(45); assert.ok(!p.dead); assert.ok(!p.trapped); });
test('mud bath: the hoops let it all out, and a missing step means going in head first', () => { const w = lab(), t = put(w, 'mud_bath'); w.shoot(t, 'hoops'); assert.ok(w.puddles.some(q => q.fluid === 'mud' && q.r > 3)); const v = lab(), u = put(v, 'mud_bath'), p = who(v, 3, 2); v.shoot(u, 'duckboard'); uses(v, p, u, 'relax', 10); died(v, p, 'drowned', 'mud_bath'); });

test('belt massager: the dial shakes pictures and glass loose around it', () => { const w = lab(), t = put(w, 'belt_massager'), g = put(w, 'champagne_tower', 2.4), o = w.add('oil_painting', { x: 0, y: 1.6, z: -1.2 }); w.shoot(t, 'speed dial'); w.run(1); assert.ok(o.fixed); w.run(20); assert.ok(kinds(w).has('shaken')); assert.ok(Object.values(g.parts).some(p => p.broken)); assert.ok(!o.fixed, 'the painting held'); });
test('fatal chain: a chandelier shaken down onto somebody', () => { const w = lab(), t = put(w, 'belt_massager'), c = w.add('chandelier', { x: 3, y: 3.2, z: 0 }), p = who(w, 3, 0); w.shoot(t, 'speed dial'); w.run(40); assert.ok(!c.fixed); died(w, p, 'crushed', 'belt_massager'); });
test('belt massager: the belt flings its user, the drive wheel keeps them, the bolts let go', () => {
  const w = lab(), t = put(w, 'belt_massager'), p = who(w, 2, 2); put(w, 'plinth', 0, 1.6); uses(w, p, t, 'jiggle', 4); assert.ok(p.using); w.shoot(t, 'belt'); w.run(1); died(w, p, 'cracked their head', 'belt_massager');
  const v = lab(), u = put(v, 'belt_massager'), q = who(v, 2, 2); uses(v, q, u, 'jiggle', 4); v.shoot(u, 'drive wheel'); v.run(2); died(v, q, 'caught in the machinery', 'belt_massager');
  const x = lab(), y = put(x, 'belt_massager'); x.shoot(y, 'floor bolts'); assert.ok(kinds(x).has('topple')); const z = lab(), a = put(z, 'belt_massager'), b = who(z, 2, 2); uses(z, b, a, 'jiggle', 4); z.shoot(a, 'speed dial'); z.run(4); assert.ok(kinds(z).has('thrown'));
});

test('wall bed: the spring folds the sleeper into the wall, where they run out of air', () => { const w = lab(), t = w.add('wall_bed', { x: 0, y: 0, z: -12.8 }), p = who(w, 3, -8); uses(w, p, t, 'sleep', 8); assert.ok(p.using); w.shoot(t, 'spring'); w.run(1); assert.ok(p.trapped); assert.ok(t.folded); assert.ok(t.half.y > 0.9, 'it is standing up'); const q = t.body.rotation(); assert.ok(Math.abs(q.x) > 0.6); w.run(60); died(w, p, 'suffocated', 'wall_bed'); });
test('wall bed: an engineer lets it down again', () => { const w = lab(), t = w.add('wall_bed', { x: 0, y: 0, z: -12.8 }), p = who(w, 3, -8); who(w, 4, -6, { role: 'engineer' }); uses(w, p, t, 'sleep', 8); w.shoot(t, 'spring'); w.run(35); assert.ok(!p.dead); assert.ok(!t.folded); assert.ok(t.half.y < 0.5); });
test('wall bed: without its counterweight a folded bed comes down on whoever is in front', () => { const w = lab(), t = w.add('wall_bed', { x: 0, y: 0, z: -12.8 }), p = who(w, 0, -9); w.shoot(t, 'spring'); w.run(1); p.pos = { x: 0, y: 0, z: -12.2 }; w.shoot(t, 'counterweight'); w.run(1.5); died(w, p, 'crushed', 'wall_bed'); assert.ok(!t.folded); });
test('wall bed: folding breaks what hangs above it, and the mattress takes a bullet quietly', () => { const w = lab(), t = w.add('wall_bed', { x: 0, y: 0, z: -12.8 }), m = w.add('mirror', { x: 0, y: 1.4, z: -13.8 }); w.shoot(t, 'mattress'); assert.ok(!t.folded); w.shoot(t, 'spring'); w.run(1); assert.ok(Object.values(m.parts).some(p => p.broken)); });

test('shower: a jammed door and a blocked drain fill it like a tank', () => { const w = lab(), t = put(w, 'shower_cabin'), p = who(w, 2, 2); uses(w, p, t, 'wash', 5); w.shoot(t, 'drain'); w.shoot(t, 'door latch'); w.run(1); assert.ok(p.trapped); w.run(30); died(w, p, 'drowned', 'shower_cabin'); });
test('shower: breaking the glass lets the water and the bather out', () => { const w = lab(), t = put(w, 'shower_cabin'), p = who(w, 2, 2); uses(w, p, t, 'wash', 5); w.shoot(t, 'drain'); w.shoot(t, 'door latch'); w.run(4); w.shoot(t, 'glass door'); w.run(2); assert.ok(!p.trapped); assert.ok(!p.dead); assert.ok(w.puddles.some(q => q.litres > 5)); });
test('shower: stolen cold water scalds them out onto a wet floor', () => { const w = lab(), t = put(w, 'shower_cabin'), s = w.add('sprinkler', { x: 9, y: 4, z: 9 }), p = who(w, 2, 2); put(w, 'plinth', 0, 1.7); uses(w, p, t, 'wash', 5); w.shoot(s, 'head'); w.run(3); assert.ok(kinds(w).has('cold_stolen')); died(w, p, 'cracked their head', 'sprinkler'); });
test('shower: a stuck thermostat behind a jammed door is fatal, a blocked drain alone only floods', () => {
  const w = lab(), t = put(w, 'shower_cabin'), p = who(w, 2, 2); uses(w, p, t, 'wash', 5); w.shoot(t, 'door latch'); w.shoot(t, 'thermostat'); w.run(12); died(w, p, 'scalded', 'shower_cabin');
  const v = lab(), u = put(v, 'shower_cabin'), q = who(v, 2, 2); uses(v, q, u, 'wash', 5); v.shoot(u, 'drain'); v.run(14); assert.ok(!q.dead); assert.ok(kinds(v).has('overflows')); const x = lab(), y = put(x, 'shower_cabin'); x.shoot(y, 'shower head'); x.run(3); assert.ok(x.puddles.length);
});

test('shaving stand: any fright with a razor at the throat is fatal', () => {
  const w = lab(), t = put(w, 'shaving_stand'), p = who(w, 0, 2); uses(w, p, t, 'shave', 5); assert.ok(p.using); assert.ok(!p.dead); w.shoot(t, 'mirror'); w.run(1); died(w, p, 'cut their own throat', 'shaving_stand');
  const v = lab(), u = put(v, 'shaving_stand'), a = v.add('fire_alarm', { x: 5, y: 2, z: -13.8 }), q = who(v, 0, 2); uses(v, q, u, 'shave', 5); v.shoot(a, 'call point'); v.run(1); died(v, q, 'cut their own throat', 'fire_alarm');
});
test('shaving stand: the razor flies, the lather is slippery and sticks, the foot topples it', () => { const w = lab(), t = put(w, 'shaving_stand'); w.shoot(t, 'razor'); assert.ok(kinds(w).has('blade_flies')); w.shoot(t, 'lather bowl'); const q = w.puddles.find(q => q.fluid === 'lather'), p = who(w, q.at.x, q.at.z); w.run(3); assert.equal(p.drench?.fluid, 'lather'); const v = lab(), u = put(v, 'shaving_stand'); v.shoot(u, 'foot'); assert.ok(kinds(v).has('topple')); });
test('soapy feet on either hall staircase: they go down the lot, and from near the top it is fatal', () => {
  for (const [suite, x, foot] of [['suite_w', -6, -3.2], ['suite_e', 13, 10.2]]) {
    let fell = 0, dead = 0; for (let s = 1; s <= 8; s++) {
      const c = makeContract(s * 31), { world: w } = buildWorld({ ...c, placements: [], guests: [], staff: [], grudges: [], evening: { ...c.evening, owners: [] } }); w.people = []; w.timers = []; const p = who(w, x, -11.3, { at: { x, y: 5, z: -11.3 } }), soap = w.emit('test'); assert.equal(p.room.id, suite);
      p.drench = { fluid: 'lather', left: 40, cause: soap }; p.goTo({ x: foot, y: 0, z: -3 }); let from = 0; for (let i = 0; i < 1200 && !p.tumbling; i++) { from = p.pos.y; w.step(); } if (!p.tumbling) continue; w.run(4);
      fell++; assert.ok(w.web(w.events.find(e => e.kind === 'tumbles')).includes(soap)); assert.ok(Math.hypot(p.pos.x - foot, p.pos.z + 4.9) < 0.1 && p.pos.y === 0, 'they stop at the foot of the stairs'); const over = p.dead?.how === 'fell' && w.web(p.dead.event).includes(soap); assert.equal(over, from > 3, `a fall from ${from.toFixed(1)} m`); if (over) dead++;
    }
    assert.ok(fell >= 6, `${fell} of 8 fell from ${suite}`); assert.ok(dead >= 3, `${dead} of 8 died below ${suite}`);
  }
  assert.ok(FLUIDS.lather.clings);
});

test('hairspray: a stuck nozzle soaks them in lacquer, and any flame does the rest', () => { const w = lab(), t = put(w, 'hairspray'), c = put(w, 'candelabra', 5), p = who(w, 0, 1); w.shoot(t, 'nozzle'); uses(w, p, t, 'spray', 4); assert.equal(p.drench?.fluid, 'lacquer'); assert.ok(!p.dead); uses(w, p, c, 'admire', 14); assert.ok(kinds(w).has('goes_up')); died(w, p, 'burned', 'hairspray'); });
test('hairspray: used normally it is harmless near a candle, and water saves someone alight', () => {
  const w = lab(), t = put(w, 'hairspray'), c = put(w, 'candelabra', 5), p = who(w, 0, 1); uses(w, p, t, 'spray', 6); assert.ok(!p.drench); uses(w, p, c, 'admire', 8); assert.ok(!p.dead);
  const v = lab(), q = who(v, 0, 1); v.pour('water', 20, { x: 0, y: 0, z: 1 }, 15, null); q.alight = { left: 4, cause: v.emit('test') }; v.run(3); assert.ok(!q.dead); assert.ok(!q.alight); assert.ok(kinds(v).has('put_out'));
});
test('hairspray: the can takes off, the cap comes off, and it cooks off beside a fire', () => { const w = lab(), t = put(w, 'hairspray'); w.shoot(t, 'cap'); assert.ok(kinds(w).has('knocked_off')); w.shoot(t, 'can'); assert.ok(kinds(w).has('launch')); const v = lab(), u = put(v, 'hairspray'); v.embers.push({ at: { ...u.pos }, r: 1, heat: 300, left: 30, cause: v.emit('test') }); v.run(25); assert.ok(kinds(v).has('pressure_burst')); });

test('shoe polisher: starting by itself it takes the laces, and the rest', () => { const w = lab(), t = put(w, 'shoe_polisher'), p = who(w, 0, 2); uses(w, p, t, 'shine', 4); assert.ok(p.using); w.shoot(t, 'switch'); w.run(3); died(w, p, 'caught in the machinery', 'shoe_polisher'); });
test('shoe polisher: spilled polish gets on the soles of whoever uses it next', () => { const w = lab(), t = put(w, 'shoe_polisher'), p = who(w, 0, 2); w.shoot(t, 'polish tin'); uses(w, p, t, 'shine', 5); assert.equal(p.drench?.fluid, 'polish'); assert.ok(FLUIDS.polish.slip > 0.8); const v = lab(), u = put(v, 'shoe_polisher', 0, 0, { on: true }); v.shoot(u, 'cable'); assert.ok(u.live); v.shoot(u, 'brushes'); assert.ok(!kinds(v).has('snagging'), 'grabs with its cable cut'); const x = lab(), y = put(x, 'shoe_polisher', 0, 0, { on: true }); x.shoot(y, 'brushes'); assert.ok(kinds(x).has('snagging')); });

test('the report ties a carried object back to the shot that ruined it', () => { const w = house(), t = put(w, 'cream_siphon', 15, 0), c = who(w, 15, 3, { role: 'cleaner' }), p = who(w, 28, 3); put(w, 'banquet_table', 25, -3); w.shoot(t, 'nozzle'); uses(w, c, t, 'deliver', 40); assert.equal(t.room.id, 'dining'); uses(w, p, t, 'eat', 8); died(w, p, 'struck', 'cream_siphon'); const v = inspect(w, p, []); assert.match(v.story.join(' '), /took the cream siphon to the dining room/); });

test('a worktop on wheels rolls off with the dinner, and a lost leg drops everything on it', () => {
  const run = part => { const w = lab(), t = put(w, 'steel_worktop'), c = w.add('pressure_cooker', { x: 0.4, y: 0.905, z: 0 }), x = t.pos.x, z = t.pos.z; w.run(0.5); const y = c.pos.y; w.shoot(t, part, { x: 1, y: 0, z: 0.1 }); w.run(4); return { w, t, c, y, moved: Math.hypot(t.pos.x - x, t.pos.z - z) }; };
  const rolled = run('castor brake'), fell = run('leg'); assert.ok(kinds(rolled.w).has('brake_gone')); assert.ok(rolled.moved > 0.8, `it rolled ${rolled.moved.toFixed(2)} m`); assert.ok(kinds(fell.w).has('snap')); assert.ok(fell.c.pos.y < fell.y - 0.3, `the cooker ended at ${fell.c.pos.y.toFixed(2)} m`);
});
test('fatal chain: running over spilled peas beside a steel worktop', () => { const w = lab(), t = put(w, 'steel_worktop'), p = who(w, -3, 0.8, { traits: { clumsy: 1 } }); w.shoot(t, 'peas'); assert.ok(t.scattered); for (let i = 0; i < 12 && !p.dead; i++) { p.down = 0; p.goTo({ x: i % 2 ? -3 : 3, y: 0, z: 0.8 }, { run: true }); w.run(3); } died(w, p, 'cracked their head', 'steel_worktop'); });
test('a runaway worktop knocks down whoever it reaches', () => { const w = lab(), t = put(w, 'steel_worktop', -3, 0), p = who(w, -1.2, 0); w.shoot(t, 'castor brake', { x: 1, y: 0, z: 0 }); w.run(1.5); assert.ok(p.dead || p.down > 0 || kinds(w).has('hurt'), [...kinds(w)].join(' ')); });

test('every liquid can be drawn as a puddle and as a stream', async () => { const { LIQUID } = await import('../src/world/effects/puddles.js'), { TINT } = await import('../src/world/effects/streams.js'); for (const [k, f] of Object.entries(FLUIDS)) if (!f.airborne) assert.ok(LIQUID[k] && TINT[k], k); });
test('in a real hotel a tray sent upstairs arrives upstairs, in the suite it was meant for', () => { let sent = 0, came = 0; for (let s = 1; s <= 3; s++) for (const id of ['suite_w', 'suite_e', 'suite_r']) { const { world: w } = buildWorld(makeContract(s)), c = w.people.find(p => p.role === 'cleaner'), t = w.add('cocoa_tray', { x: c.pos.x + 0.6, y: c.pos.y, z: c.pos.z }); t.wanted = id; c.goUse(t, 'deliver'); sent++; const seen = w.events.length; for (let i = 0; i < 100 && !w.events.slice(seen).some(e => e.kind === 'delivers' && e.thing === t); i++) w.run(1); const e = w.events.slice(seen).find(e => e.kind === 'delivers' && e.thing === t); if (e) { came++; assert.equal(e.to.id, id); assert.ok(t.pos.y > 4.9, `${id} at ${t.pos.y}`); assert.equal(t.room.id, id); } w.physics.free(); } assert.ok(came >= sent - 2, `${came} of ${sent}`); });
test('the private habits use these objects in ways the objects allow, and what the target relies on is never carried off', () => {
  const mine = HABITS.filter(h => h.steps.some(([, types]) => BACKROOMS[[].concat(types)[0]])); assert.ok(mine.length >= 9, `${mine.length}`); for (const h of mine) for (const [verb, types] of h.steps) for (const k of [].concat(types)) assert.ok(THINGS[k].draws.includes(verb), `${h.id} ${verb} ${k}`);
  const w = house(), t = put(w, 'chocolate_box', 15, 0), c = who(w, 15, 3, { role: 'cleaner' }); assert.ok(wants(c, t, 'deliver')); w.evening = { programme: { relies: x => x === t } }; assert.ok(!wants(c, t, 'deliver'));
});
test('seen through: a target with a private habit repeats it, and one bang at the right moment ends the evening', () => {
  let c = null; for (let s = 1; s < 4000 && !c; s++) { const k = makeContract(s); if (k.evening.habits.some(h => h.id === 'shave') && !k.evening.escort) c = k; } const { world: w, target } = buildWorld(c), P = w.evening.programme; let at = 0; for (; at < 400 && !(target.using?.verb === 'shave' && target.using.t > 2); at++) w.run(1); assert.equal(target.using?.verb, 'shave', `${at} s`); assert.ok(!target.dead);
  const t = target.using.thing; w.shoot(t, 'mirror'); w.run(3); assert.equal(target.dead?.how, 'cut their own throat'); assert.ok(P.counts.some(n => n > 0)); w.physics.free();
});
test('what already lies where it belongs is left there, unless somebody rings for it', () => { const w = house(), t = put(w, 'chocolate_box', 35, 0), c = who(w, 35, 3, { role: 'cleaner' }); assert.ok(!wants(c, t, 'deliver')); const k = put(w, 'chocolate_box', 15, 0); assert.ok(wants(c, k, 'deliver')); });
const upstairs = (own = 'suite_w', o = {}) => { const w = house(); put(w, 'shower_cabin', 32.5, -4); put(w, 'shaving_stand', 36, -4); put(w, 'hairspray', 38.5, -4); w.evening = { gathering: null, programme: { E: { own }, relies: () => false } }; const go = (x, z) => { const p = who(w, x, z, { allowed: new Set(['dining']), ...o }); p.wander = true; return p; }; return { w, go, done: p => w.events.filter(e => e.kind === 'uses' && e.who === p).map(e => e.verb) }; };
test('now and then a guest goes up to wash, shave and spray, in that order, and comes back down', () => { const { w, go, done } = upstairs(), p = go(25, 3); put(w, 'leather_armchair', 23, 0); for (let i = 0; i < 150 && !done(p).includes('spray'); i++) w.run(1); assert.deepEqual(done(p).filter(v => ['wash', 'shave', 'spray'].includes(v)), ['wash', 'shave', 'spray']); assert.ok(!p.dead); for (let i = 0; i < 60 && p.room.id !== 'dining'; i++) w.run(1); assert.equal(p.room.id, 'dining'); });
test('only one guest at a time goes up to a suite', () => { const { w, go, done } = upstairs(), all = [go(22, 3), go(25, 3), go(28, 3)]; let most = 0; for (let i = 0; i < 200; i++) { w.run(1); most = Math.max(most, all.filter(p => p.room.id === 'suite_r').length); } assert.equal(most, 1); assert.ok(all.filter(p => done(p).includes('shave')).length >= 2); });
test("nobody freshens up in the target's own suite, while a party is on, or if they work here", () => {
  for (const [own, gathering, o] of [['suite_r', null, {}], ['suite_w', { room: 'dining' }, {}], ['suite_w', null, { role: 'guard' }], ['suite_w', null, { target: true }]]) { const { w, go, done } = upstairs(own, o), p = go(25, 3); w.evening.gathering = gathering; w.run(80); assert.deepEqual(done(p), [], `${own} ${JSON.stringify(o)}`); assert.equal(p.room.id, 'dining'); }
});
test('whoever is in a suite anyway would rather shave or wash than admire the furniture', () => { const w = house(), t = put(w, 'shaving_stand', 36, -4), o = put(w, 'marble_bust', 36, 3), best = role => { const p = who(w, 35, 0, { role }); let n = 0; for (let i = 0; i < 200; i++) n += p.options().sort((a, b) => b.score - a.score)[0].thing === t; return n; }; assert.ok(o); const guest = best('guest'), guard = best('guard'); assert.ok(guest > 150 && guard < guest, `${guest} ${guard}`); });
test('in a real hotel somebody shaves or washes upstairs within four minutes, without being told', () => { let c = null; for (let s = 1; s < 60 && !c; s++) { const k = makeContract(s), has = type => k.placements.some(p => p.type === type && p.room.startsWith('suite') && p.room !== k.evening.own); if (has('shaving_stand') && has('shower_cabin')) c = k; } const { world: w, target } = buildWorld(c), seen = () => w.events.filter(e => e.kind === 'uses' && e.who.role === 'guest' && e.who !== target && ['shave', 'wash'].includes(e.verb) && e.thing.room.id.startsWith('suite')); for (let i = 0; i < 240 && !seen().length; i++) w.run(1); assert.ok(seen().length, `seed ${c.seed}`); assert.ok(seen().every(e => e.thing.room.id !== c.evening.own)); w.physics.free(); });
test('only men shave, and the game agrees with itself about who is one', () => {
  for (const name of [...WOMEN, 'Casimir', 'Lucian', 'Tobias', 'Emeka', 'Milos']) assert.equal(castFor({ name: `${name} Quill` }).woman, isWoman(`${name} Quill`), name);
  const w = lab(), t = put(w, 'shaving_stand'), him = who(w, 0, 2, { name: 'Casimir Quill' }), her = who(w, 1, 2, { name: 'Ottoline Quill' }), maid = who(w, 2, 2, { name: 'Mei Quill', role: 'cleaner' }); assert.ok(wants(him, t, 'shave')); for (const p of [her, maid]) { assert.ok(!wants(p, t, 'shave')); assert.ok(wants(p, t, 'look')); }
  const { w: v, go, done } = upstairs(), p = go(25, 3); p.name = 'Ottoline Quill'; for (let i = 0; i < 120 && !done(p).includes('spray'); i++) v.run(1); assert.deepEqual(done(p), ['wash', 'spray']);
});
test('the habit of shaving is only ever given to a man, and still turns up', () => { let n = 0; for (let i = 0; i < 300; i++) { const c = makeContract(1 + i * 7919, { level: 1 + i % 6 }); if (c.evening.habits.some(h => h.id === 'shave')) { n++; assert.ok(!isWoman(c.target.name), c.target.name); } } assert.ok(n >= 2, `${n} of 300`); });
