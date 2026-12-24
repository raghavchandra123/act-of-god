import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { World } from '../src/sim/world.js';
import { buildWorld } from '../src/sim/contract.js';
import { evening, seek } from './hotels.js';
import { at, lab, who, doing, hotel, gadget } from './bench.js';
import { dangers, catches, of, live, plant, away, trigger, harmed, aimAt } from './spots.js';
import { arrives, gap, pulled, ready } from '../src/sim/dangers.js';
import { lit } from '../src/play/plan.js';
import { giveStool } from '../src/sim/stools.js';

const KINDS = ['falls', 'fire', 'shock', 'blast', 'blade', 'drop', 'water', 'gas', 'hot', 'slides', 'food'];
const box16 = { min: at(-8, 0, -8), max: at(8, 5, 8) };
const room = { min: at(-9, 0, -9), max: at(9, 5.5, 9) }, yard = { outdoors: true, min: at(-14, 0, -14), max: at(14, 14, 14) };
const put = (type, base, o = {}, box = room) => { const w = lab(box), t = w.add(type, base, o); w.run(0.5); if (type === 'fireworks_crate') { w.shoot(t, 'wedge', { x: 0.1, y: 0, z: -1 }); w.run(1); } return { w, t }; };

const PLACES = [
  ['falls', 'chandelier', at(0, 3.6, 0)], ['falls', 'hanging_pans', at(0, 3.1, 0)], ['falls', 'stag_head', at(0, 1.5, -8.55)], ['falls', 'back_bar', at(0, 0.6, -8.7)], ['falls', 'safe', at(0, 1.5, -8.65)], ['falls', 'bookcase', at(0, 0, 0)], ['falls', 'wardrobe', at(0, 0, -4)], ['falls', 'grandfather_clock', at(0, 0, 0)], ['falls', 'suit_of_armour', at(0, 0, 0)], ['falls', 'ice_sculpture', at(0, 0, 0)], ['falls', 'icicles', at(0, 5, 0), {}, yard], ['falls', 'stone_gargoyle', at(0, 5, 0), {}, yard], ['falls', 'flagpole', at(0, 0, 0), {}, yard],
  ['slides', 'grand_piano', at(0, 0, 0)], ['slides', 'whisky_cask', at(0, 0, 0)], ['slides', 'roof_snow', at(0, 4.5, 0), {}, yard], ['slides', 'log_stack', at(0, 0, 0), {}, yard], ['slides', 'snowmobile', at(0, 0, 0), {}, yard],
  ['blast', 'boiler', at(0, 0, 0), {}, {}], ['blast', 'patio_heater', at(0, 0, 0), {}, yard], ['blast', 'fireworks_crate', at(0, 0, 0), {}, yard],
  ['blade', 'halberd', at(0, 0, 0)], ['blade', 'carving_station', at(0, 0, 0)], ['shock', 'aquarium', at(0, 0, 0), {}, {}]
];
for (const [kind, type, base, o, box] of PLACES) test(`${type}: whoever stands at the spot is hit, whoever stands two rings away is not`, () => {
  const first = put(type, base, o, box), found = live(first.w, first.t, kind); assert.ok(found.length, `nothing ${kind} at the ${type}, only ${of(first.w, first.t).map(d => d.kind)}`);
  found.slice(0, 2).forEach((_, i) => {
    const a = put(type, base, o, box), d = live(a.w, a.t, kind)[i], p = plant(a.w, d); trigger(a.w, d); assert.ok(p.dead, `${type} ${d.part} left them standing at ${JSON.stringify(d.spot)}`);
    const b = put(type, base, o, box), e = live(b.w, b.t, kind)[i], far = away(e).filter(q => b.w.roomAt({ x: e.spot.x + q.x, y: e.spot.y + 0.1, z: e.spot.z + q.z })).map(q => plant(b.w, e, q.x, q.z)); assert.ok(far.length, 'no floor two rings away'); trigger(b.w, e); assert.ok(far.some(q => !q.dead), `${type} ${e.part} hits two rings away as well`);
  });
});

test('nothing harmless is ever marked', () => {
  for (const type of ['napkin_swan', 'towel_stack', 'secret_letter', 'reception_bell', 'music_stand', 'serving_tray', 'red_carpet', 'gift_pile', 'wall_menu', 'balloon_arch', 'dining_chair', 'cello']) { const { w, t } = put(type, at(0, 0, 0)); if (type !== 'red_carpet') assert.deepEqual(of(w, t).map(d => `${type} ${d.part} ${d.kind}`), []); }
  for (const type of ['long_curtains', 'stage_curtain', 'fire_blanket', 'oil_painting', 'spice_rack']) { const { w, t } = put(type, at(0, 1, -4)); assert.deepEqual(of(w, t).map(d => `${type} ${d.part}`), []); }
});

test('every mark has a kind, a place on a floor, a size and a part that is still whole', () => {
  for (const type of Object.keys(THINGS)) {
    const d = THINGS[type]; if (d.spawned || d.size[0] > 30) continue; const { w, t } = put(type, at(0, d.mount === 'ceiling' || d.mount === 'roof' ? 5 : 0, 0), {}, { min: at(-9, 0, -9), max: at(9, 14, 9) });
    for (const m of dangers(w)) { assert.ok(KINDS.includes(m.kind), `${type}: ${m.kind}`); assert.ok([m.spot.x, m.spot.y, m.spot.z, m.r, m.wait, m.span.x, m.span.z].every(Number.isFinite), type); assert.ok(m.r >= 0.25 && m.r < 9, `${type} ${m.kind} ring ${m.r}`); assert.equal(typeof m.live, 'boolean'); assert.equal(m.spot.y, 0); if (m.part) assert.ok(m.thing.parts[m.part], `${type} has no ${m.part}`); assert.ok(m.thing === t); }
    w.physics.free();
  }
});

test('a railing is dangerous once a bolt is gone, or while somebody leans on it', () => {
  const w = hotel(), rail = w.add('balcony_railing', at(-10, 5, 2.1)); w.run(0.3); assert.equal(live(w, rail, 'drop').length, 0); assert.equal(of(w, rail, 'drop').length, 1);
  const p = who(w, -10, 1.2, { y: 5 }); assert.ok(doing(w, p, rail, 'lean')); const [d] = live(w, rail, 'drop'); assert.ok(d && catches(d, p)); trigger(w, d); assert.equal(p.dead?.how, 'fell');
  const v = hotel(), other = v.add('balcony_railing', at(-10, 5, 2.1)); v.run(0.3); v.shoot(other, 'left bolt'); assert.equal(live(v, other, 'drop').length, 2, 'for whoever leans and for whoever stands there');
});

test('a machine is dangerous to whoever is using it, and to nobody who walks past', () => {
  const { w, t } = put('meat_slicer', at(0, 0, 0)), cook = who(w, 0, 1.2, { role: 'chef' }), passing = who(w, 0.6, 1); assert.equal(live(w, t, 'blade').filter(d => d.verbs).length, 0);
  assert.ok(doing(w, cook, t, 'cook')); const d = live(w, t, 'blade').find(d => d.verbs); assert.ok(d && catches(d, cook)); assert.ok(!catches(d, passing)); trigger(w, d); assert.ok(cook.dead); assert.ok(!passing.dead);
});

for (const [type, verb, kind, y] of [['meat_slicer', 'cook', 'blade'], ['stand_mixer', 'cook', 'blade'], ['steam_press', 'use', 'blade'], ['belt_massager', 'jiggle', 'blade'], ['shoe_polisher', 'shine', 'blade'], ['trick_guillotine', 'volunteer', 'blade'], ['shaving_stand', 'shave', 'blade'], ['walk_in_freezer', 'open', 'gas'], ['wall_bed', 'sleep', 'gas'], ['sun_bed', 'relax', 'fire'], ['hot_tub', 'bathe', 'water'], ['mud_bath', 'relax', 'water'], ['fruit_machine', 'gamble', 'falls']]) test(`${type}: one shot is enough for whoever is using it`, () => {
  const { w, t } = put(type, at(0, 0, 0)), p = who(w, 0, t.half.z + 1.2); assert.equal(of(w, t, kind).filter(d => d.verbs && d.live).length, 0); assert.ok(doing(w, p, t, verb)); w.run(1); const d = of(w, t, kind).find(d => d.verbs && d.live); assert.ok(d && catches(d, p)); trigger(w, d, 4); assert.ok(p.dead);
});

test('a dangling cable needs water: with a puddle beside it the shot is deadly', () => {
  const { w, t } = put('jukebox', at(0, 0, 0)); assert.equal(live(w, t, 'shock').filter(d => !d.verbs).length, 0); w.pour('water', 12, at(1.2, 0, 0.4), 15, null); w.run(0.1);
  const d = live(w, t, 'shock').find(d => !d.verbs); assert.ok(d, 'no mark at the puddle'); const p = plant(w, d); trigger(w, d); assert.equal(p.dead?.how, 'electrocuted');
});

test('gas is not dangerous until there is enough of it, then any spark is', () => {
  const w = lab({ min: at(-4, 0, -4), max: at(4, 4, 4) }), hob = w.add('gas_hob', at(0, 0, -3)), lamp = w.add('desk_lamp', at(2, 0, 0)); w.run(0.3); const early = of(w, hob, 'gas'); assert.equal(early.length, 1); assert.equal(early[0].live, false);
  w.shoot(hob, 'gas pipe'); w.run(5); const [d] = live(w, lamp, 'gas'); assert.ok(d, 'the lamp would set it off'); const p = plant(w, d, 0.5); trigger(w, d, 0.5); assert.equal(p.dead?.how, 'explosion');
});

test('flour in the air of a room with an open flame goes up at the flame', () => {
  const w = lab({ min: at(-6, 0, -4), max: at(6, 4, 4) }), sacks = w.add('flour_sacks', at(4, 0, 0)); w.add('gas_hob', at(-4, 0, -3)); w.run(0.3); const d = live(w, sacks, 'gas')[0]; assert.ok(d); assert.ok(d.spot.x < -2); const p = plant(w, d, 0, 1); trigger(w, d, 0.6); assert.equal(p.dead?.how, 'explosion');
});

test('spirits beside a flame burn where they are spilt', () => {
  const w = lab(room), cask = w.add('whisky_cask', at(0, 0, 0)); w.add('fire_pit', at(2, 0, 0)); w.run(0.3); const d = live(w, cask, 'fire')[0]; assert.ok(d); const p = plant(w, d, -0.6, 0.6); trigger(w, d); assert.ok(harmed(w, p));
});

test('food is dangerous once there is something in it', () => {
  const { w, t: soup } = put('soup_tureen', at(0, 0, 0)), tin = w.add('rat_poison', at(1, 0, 0)); w.run(0.2); const d = of(w, soup, 'food')[0]; assert.ok(d); assert.ok(d.thing === tin); assert.equal(d.live, false); w.shoot(tin, 'tin'); assert.equal(live(w, soup, 'food').length, 1);
  const p = who(w, 0, 3); p.goUse(soup, 'eat'); assert.ok(catches(live(w, soup, 'food')[0], p)); w.run(16); assert.equal(p.dead?.how, 'poisoned');
});

test('ice is dangerous near the first hole', () => {
  const w = hotel(), lake = [...w.things.values()].find(t => t.has('ice_sheet')) ?? w.add('frozen_lake', at(-5, -0.2, 32)); w.run(0.2); const p = who(w, -5, 30); p.freeze = 99; assert.equal(live(w, lake, 'water').length, 0); assert.equal(of(w, lake, 'water').length, 1);
  w.shoot(lake, 'sheet', at(0, -0.2, -1), null, at(-5, 0, 30.5)); const [d] = live(w, lake, 'water'); assert.ok(d && catches(d, p)); w.shoot(lake, 'sheet', at(0, -0.2, -1), null, d.spot); w.run(5); assert.equal(p.dead?.how, 'drowned');
});

test('a hatch in the floor drops whoever walks across it, and nobody who walks past', () => {
  for (const by of [0, 1]) { const w = hotel(), t = w.add('cellar_hatch', at(16, 0, -5)); w.run(0.3); const d = live(w, t, 'drop').find(d => !d.verbs); assert.ok(d); w.shoot(t, d.part); const p = who(w, 13, -5 + by * d.r * 3); p.goTo(at(19, 0, -5 + by * d.r * 3)); w.run(6); assert.equal(p.dead?.how, by ? undefined : 'fell'); }
});

test('looking changes nothing: the same evening, with and without', () => {
  const run = look => { const { w, t } = put('hotel_sign', at(0, 3, 0), {}, yard); w.add('jukebox', at(2, 0, 1)); w.add('aquarium', at(-3, 0, 2)); const p = who(w, 1, 1); p.wander = true; const said = []; w.listeners.push(e => said.push(`${e.kind} ${e.time.toFixed(3)}`)); for (let i = 0; i < 80; i++) { if (look) dangers(w); if (i === 20) w.shoot(t, 'left bolt'); w.run(0.1); } return [said, w.nextId, w.random(), p.pos]; }; assert.deepEqual(run(true), run(false));
});

test('a machine without electricity hurts nobody now, whether it runs away or has caught already', () => {
  for (const [type, spoil] of [['belt_massager', t => { t.parts['drive wheel'].broken = true; }], ['treadmill', t => { t.runaway = true; }], ['hot_tub', t => { t.parts.jets.broken = true; }]]) { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); spoil(t); const live = () => dangers(w).filter(d => d.use === t && ['blade', 'water', 'drop'].includes(d.kind) && d.live).length; const before = live(); for (const c of w.circuits.values()) c.on = false; assert.equal(live(), 0, type); if (type !== 'treadmill') assert.ok(before > 0, `${type} with electricity`); }
});

test('a blade that flies off hits whoever stands well inside its zone, every time', () => {
  let hit = 0, shots = 0; for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const w = lab({ min: at(-6, 0, -4.2), max: at(6, 4, 4.2) }), t = w.add('ceiling_fan', at(0, 2.9, -1)); w.run(0.2 + i * 0.1); const d = dangers(w).find(d => d.thing === t && d.kind === 'blade' && !d.verbs), p = who(w, d.spot.x - d.span.x * 0.6 + side * d.r * 0.88, d.spot.z - d.span.z * 0.6); for (let k = 0; k < i; k++) w.random(); assert.ok(catches({ ...d, r: d.r * 0.9 }, p)); w.shoot(t, 'blades', { x: 0, y: -0.05, z: -1 }); w.run(0.3); shots++; if (p.dead || p.wounds?.length || w.events.some(e => ['hurt', 'death'].includes(e.kind) && e.who === p)) hit++; w.physics.free(); }
  assert.equal(hit, shots, `${hit} of ${shots}`);
});

test('things topple the way dangers() says, near every wall and in the middle', () => {
  const wrong = []; let fell = 0; for (const [type, part] of [['christmas_tree', 'trunk stand'], ['grandfather_clock', null], ['suit_of_armour', null], ['wardrobe', null]]) for (const [x, z] of [[0, 0], [0, -3.6], [0, 3.6], [-4.6, 0], [4.6, 0], [-3.4, -3], [3.4, 3], [1, -1.5]]) {
    const w = lab({ min: at(-6.5, 0, -5.5), max: at(6.5, 8, 5.5) }), t = w.add(type, at(x, 0, z)); w.run(0.4); const from = { x: t.pos.x, z: t.pos.z }, d = dangers(w).find(d => d.thing === t && d.tips && (!part || d.part === part)); if (d) { w.shoot(t, d.part, { x: t.pos.x || 0.01, y: -0.06, z: -103 + t.pos.z }); w.run(1.1); const go = { x: t.pos.x - from.x, z: t.pos.z - from.z }, say = { x: d.spot.x - from.x, z: d.spot.z - from.z }; if (Math.hypot(go.x, go.z) > 0.2) { fell++; if (go.x * say.x + go.z * say.z <= 0) wrong.push(`${type} at ${x}, ${z}`); } } w.physics.free();
  } assert.ok(fell >= 16, `${fell} fell`); assert.deepEqual(wrong, []);
});

test('the lid of a grand piano comes down on whoever plays it or leans on it, not on people around it', () => {
  const w = lab(box16), t = w.add('grand_piano', at(0, 0, 0)), player = who(w, 0, 2), beside = who(w, 2, 0); w.run(0.2); const marks = () => of(w, t).filter(d => d.part === 'lid prop'); assert.ok(marks().every(d => d.verbs && !d.live), 'nobody plays'); for (const p of [player, beside]) p.freeze = 99; player.using = { thing: t, verb: 'play', left: 9, t: 1 }; const [d, ...more] = marks(); assert.equal(more.length, 0); assert.equal(d.kind, 'falls'); assert.ok(d.live && d.mild && catches(d, player) && !catches(d, beside)); trigger(w, d, 1); assert.ok(harmed(w, player)); assert.ok(!harmed(w, beside));
});

test('the star of a tall tree comes down on whoever stands in front of it', () => {
  const put = () => { const w = lab({ min: at(-8, 0, -8), max: at(8, 9, 8) }), t = w.add('christmas_tree', at(0, 0, 2)); w.run(0.3); return { w, t, d: of(w, t).find(d => d.part === 'star') }; }, { d } = put(); assert.ok(d && d.kind === 'falls' && d.live && d.mild); let hit = 0; const spots = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.sin(i * Math.PI / 4) * d.r * 0.85, Math.cos(i * Math.PI / 4) * d.r * 0.85]); for (const [x, z] of [[0, 0], ...spots]) { const { w, d } = put(), p = plant(w, d, x, z); trigger(w, d); hit += harmed(w, p); w.physics.free(); } assert.ok(hit >= 8, `${hit} of 9`);
  for (const q of away(d)) { const { w, d } = put(), p = plant(w, d, q.x, q.z); trigger(w, d); assert.ok(!harmed(w, p)); w.physics.free(); } assert.equal(of(...Object.values(put()).slice(0, 2)).filter(d => d.part === 'star').length, 1);
});

test('a dumbwaiter that is upstairs drops down its shaft on whoever stands below, one that is down hurts nobody', () => {
  const w = hotel(), k = w.rooms.get('kitchen'), t = w.add('dumbwaiter', { x: k.max.x - 3, y: 0.6, z: k.min.z + 3 }), low = t.room; w.run(0.3); const rope = () => of(w, t).filter(d => d.part === 'rope'); assert.equal(rope().length, 0); w.shoot(t, 'button', aimAt(t)); w.run(6); assert.ok(t.room !== low, 'it went up'); const [d] = rope(); assert.ok(d && d.live && d.kind === 'falls'); assert.ok(d.room === low); assert.ok(Math.abs(d.spot.y - low.min.y) < 0.05); const p = plant(w, d), [far] = away(d).map(q => plant(w, d, q.x, q.z)); trigger(w, d); assert.ok(p.dead, 'the one below'); assert.ok(!harmed(w, far), 'the one beside');
});

test('what breaks on a table runs down behind it, and the ring is there', () => {
  const put = () => { const w = lab(box16); w.add('banquet_table', at(0, 0, 0)); const t = w.add('soup_tureen', at(0, 0.8, 0)); w.add('jukebox', at(0, 0, -2)); w.run(0.4); return { w, t }; }, { w, t } = put(), [d, ...more] = of(w, t, 'shock'); assert.ok(d?.live); assert.equal(more.length, 0); const p = plant(w, d); trigger(w, d, 2); const q = w.puddles[0]; assert.ok(Math.hypot(q.at.x - d.spot.x, q.at.z - d.spot.z) < 0.15, `${q.at.z} ${d.spot.z}`); assert.ok(harmed(w, p));
  const b = put(), e = of(b.w, b.t, 'shock')[0], far = plant(b.w, e, 0, 2.6); trigger(b.w, e, 2); assert.ok(!harmed(b.w, far));
});

test('the glove of a suit of armour lets the halberd fall forwards, and only where there is one', () => {
  const put = armed => { const w = lab(box16), t = w.add('suit_of_armour', at(0, 0, 0)); if (armed) w.add('halberd', at(0.6, 0, 0)); w.run(0.3); return { w, t }; }, glove = ({ w, t }) => of(w, t).filter(d => d.part === 'glove'); assert.equal(glove(put(false)).length, 0); const a = put(true), [d, ...more] = glove(a); assert.ok(d?.live && !d.mild); assert.ok(catches(d, { pos: at(0, 0, 0.85), room: a.t.room, path: [], world: a.w }), 'whoever admires the armour stands in it'); assert.equal(more.length, 0); const p = plant(a.w, d); trigger(a.w, d); assert.ok(p.dead);
  for (const s of [0, 1]) { const b = put(true), [e] = glove(b), q = away(e)[s], far = plant(b.w, e, q.x, q.z); trigger(b.w, e); assert.ok(!harmed(b.w, far)); }
});

test('the handle of a stock pot pours part of the soup on what stands behind the table', () => {
  const put = plugged => { const w = lab(box16); w.add('banquet_table', at(0, 0, 0)); const t = w.add('stock_pot', at(0, 0.8, 0)); if (plugged) w.add('jukebox', at(0, 0, -2)); w.run(0.4); return { w, t }; }, handle = ({ w, t }) => of(w, t).filter(d => d.part === 'handle'); assert.equal(handle(put(false)).length, 0); const { w, t } = put(true), [d] = handle({ w, t }); assert.equal(d?.kind, 'shock'); const p = plant(w, d); trigger(w, d, 2); assert.ok(harmed(w, p));
});

for (const [type, part] of [['stand_mixer', 'hook'], ['treadmill', 'belt'], ['shoe_polisher', 'brushes']]) test(`${type}: shot when somebody walks through the ring it catches them, but not somebody who stands there or walks past outside`, () => {
  for (const [walks, near] of [[true, true], [false, true], [true, false]]) {
    const w = lab(box16), t = w.add(type, at(0, 0, 0)); w.run(0.3); const marks = () => of(w, t).filter(d => d.walks), [d] = marks(); assert.ok(d?.live); assert.equal(d.kind, 'blade'); assert.equal(d.part, part); const z = near ? t.half.z + 0.35 : t.half.z + 0.6 + d.r * 2, p = who(w, walks ? -4 : 0, z); if (walks) p.goTo(at(4, 0, z)); else p.freeze = 99;
    let k = 0; while (k < 50 && !catches(d, p) && !(walks && !near && p.pos.x > 0)) { w.run(0.1); k++; } assert.equal(catches(d, p), walks && near); w.shoot(t, part, aimAt(t)); assert.equal(marks().length, 1); assert.ok(marks()[0].live); w.run(1.5); assert.equal(!!p.dead, walks && near, `${walks} ${near}`);
  }
});

test('snow from the roof: the ring lies where it lands, on open ground, past a gargoyle and off a balcony', () => {
  const seen = []; for (const [x, z, more] of [[-24, 1.45, []], [-27.2, 1.45, [['stone_gargoyle', -30.07, 7.75, 0.82]]], [27, 1.45, []], [-13.15, 1.45, [['window_box', -13.5, 6, 1.5]]]]) {
    const put = () => { const w = hotel('snow'); for (const [type, a, b, c] of more) w.add(type, at(a, b, c)); const t = w.add('roof_snow', at(x, 8.96, z)); w.run(0.3); return { w, t }; }, { w, t } = put(), [d, ...rest] = of(w, t); assert.ok(d, `${x}`); assert.equal(d.kind, 'slides'); assert.equal(rest.length, 0); seen.push(d.spot.z); const p = plant(w, d); trigger(w, d); assert.ok(p.dead, `${x} at ${d.spot.z}`);
    const b = put(), [far] = away(d).filter(q => d.spot.z + q.z > 0.5), q = plant(b.w, d, far.x, far.z); trigger(b.w, d.thing === t ? { ...d, thing: b.t } : d); assert.ok(!q.dead, `${x} two rings away`);
  } assert.ok(seen[1] > seen[0] + 1 && seen[2] > seen[0] + 2, seen.join(' '));
});

test('the landing of the snow is worked out once and again only when something up there changes', () => {
  const w = hotel('snow'), g = w.add('stone_gargoyle', at(-30.07, 7.75, 0.82)), t = w.add('roof_snow', at(-27.2, 8.96, 1.45)); w.run(0.3); const spot = () => of(w, t)[0].spot.z, first = spot(), ids = w.nextId, a = performance.now(); for (let i = 0; i < 20; i++) dangers(w); assert.ok(performance.now() - a < 60); assert.equal(spot(), first); assert.equal(w.nextId, ids); w.remove(g); assert.ok(spot() < first - 1);
});

test('a gargoyle shot off beside the snow costs one new rehearsal once it lies still, not one for every bit of its way', () => {
  const w = hotel('snow'), g = w.add('stone_gargoyle', at(-30.07, 7.75, 0.82)), t = w.add('roof_snow', at(-27.2, 8.96, 1.45)); w.run(0.3); const first = of(w, t)[0].spot.z, slide = World.prototype.release; let count = 0;
  World.prototype.release = function (thing, by, how) { if (this !== w && how === 'slide') count++; return slide.call(this, thing, by, how); };
  try { w.shoot(g, 'neck', { x: 0, y: 0, z: -1 }); for (let i = 0; i < 8; i++) { w.run(0.2); dangers(w); } } finally { World.prototype.release = slide; } assert.ok(t.fixed); assert.equal(count, 1, `${count} rehearsals`); assert.ok(of(w, t)[0].spot.z < first - 1);
});

test('what flies off before it bursts has its ring where it bursts: at every edge of it people are hurt', () => {
  for (const [type, part] of [['patio_heater', 'gas bottle'], ['boiler', 'tank']]) for (let i = 0; i < 8; i++) {
    const w = lab({ min: at(-14, 0, -14), max: at(14, 9, 14) }), t = w.add(type, at(0, 0, 0)); w.run(0.5); const [d] = live(w, t, 'blast'); assert.equal(d.part, part); const a = i * Math.PI / 4, p = plant(w, d, Math.sin(a) * d.r * 0.88, Math.cos(a) * d.r * 0.88); assert.ok(catches(d, p)); trigger(w, d, 1); assert.ok(harmed(w, p), `${type} ${i}`); w.physics.free();
  }
});
const inRing = (build, part, kind) => {
  const missed = []; let stood = 0; const first = build(), d = live(first.w, first.t, kind).find(d => d.part === part); assert.ok(d, `${first.t.type} ${part}`); const n = Math.hypot(d.span.x, d.span.z), u = n ? { x: d.span.x / n, z: d.span.z / n } : { x: 1, z: 0 }; first.w.physics.free();
  for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-0.85, 0, 0.85]) { const { w, t } = build(), q = { x: d.spot.x + u.x * a * (n + d.r * 0.5) - u.z * b * d.r, z: d.spot.z + u.z * a * (n + d.r * 0.5) + u.x * b * d.r }; if (gap(d, { ...q, y: 0 }) > 0 || t.gap({ ...q, y: 0.9 }) < 0.3) { w.physics.free(); continue; } const p = who(w, q.x, q.z); Object.assign(p, { freeze: 99, drunk: 0.6 }); w.shoot(t, part, aimAt(t)); w.run(Math.max(d.wait, (d.rolls || d.way) && d.reaches ? d.reaches(0, q) : 0) + 2.5); stood++; if (!harmed(w, p)) missed.push(`${a} ${b}`); w.physics.free(); }
  return { stood, missed };
};
const alone = (type, x, z, o = {}, room = {}) => () => { const w = lab(room), t = w.add(type, at(x, o.y ?? 0, z), o.yaw ? { room: 'lab', yaw: o.yaw } : undefined); w.run(0.3); return { w, t }; };

test('whoever stands in the ring of something that tips over is hit, also when it goes over a corner', () => {
  for (const [type, part] of [['speaker_stack', 'strap'], ['christmas_tree', 'trunk stand'], ['suit_of_armour', 'stand'], ['flagpole', 'base bolt']]) { let stood = 0; const missed = []; for (const yaw of type === 'flagpole' ? [0] : [0, 0.4, -0.6]) { const r = inRing(alone(type, 0, 0, { yaw }, type === 'flagpole' ? { outdoors: true } : {}), part, 'falls'); stood += r.stood; missed.push(...r.missed.map(m => `${yaw}: ${m}`)); } assert.ok(missed.length <= stood * 0.1, `${type}: ${missed.length} of ${stood} missed, ${missed.join('; ')}`); }
});
test('a tree that comes to lean on a piano hits only whoever stands before the piano', () => {
  const build = () => { const w = lab(), t = w.add('christmas_tree', at(0, 0, 0)); w.add('grand_piano', at(-1, 0, -4)); w.run(0.3); return { w, t }; }, { stood, missed } = inRing(build, 'trunk stand', 'falls'); assert.ok(stood > 5 && missed.length <= stood * 0.1, `${missed.length} of ${stood} missed, ${missed.join('; ')}`);
});
test('a pole pushed past its corner spins as it falls, so its ring stays dark', () => {
  for (const yaw of [0, 0.4, -0.6]) { const { w, t } = alone('flagpole', 0, 0, { yaw }, { outdoors: true })(), d = of(w, t, 'falls').find(d => d.part === 'base bolt'); assert.ok(d); assert.equal(d.live, yaw === 0); w.physics.free(); }
});
test('only the front of something that rolls hurts, and very fast things miss whoever stands beside them', () => {
  for (const [type, part, yaw] of [['signal_cannon', 'wheel chock', 0.3], ['signal_cannon', 'wheel chock', 0], ['snowmobile', 'throttle', 0]]) { const { stood, missed } = inRing(alone(type, 0, 0, { yaw }, { outdoors: true }), part, 'slides'); assert.ok(stood > 9 && missed.length <= stood * 0.1, `${type} ${yaw}: ${missed.length} of ${stood} missed, ${missed.join('; ')}`); }
});
test('horses that have the end of the terrace ahead turn at once, and only where they stand is it certain', () => {
  for (const [z, least] of [[-6, 9], [9, 6]]) { const { stood, missed } = inRing(alone('sleigh', 0, z, {}, { outdoors: true }), 'harness', 'slides'); assert.ok(stood >= least && missed.length <= stood * 0.1, `from ${z}: ${missed.length} of ${stood} missed, ${missed.join('; ')}`); }
  const { w, t } = alone('sleigh', 0, 12, {}, { outdoors: true })(); assert.equal(live(w, t, 'slides').filter(d => d.part === 'harness').length, 0); w.physics.free();
});
test('something tall and fixed that would catch the fall keeps the ring dark', () => {
  for (const caught of [false, true]) { const w = lab(), t = w.add('chandelier', at(0, 7, 0)); if (caught) w.add('boiler', at(1.1, 0, 0.9)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.part === 'chain' && d.kind === 'falls'); assert.ok(d); assert.equal(d.live, !caught); w.physics.free(); }
});
test('the pendulum swings no further than the next fixed thing', () => {
  const far = blocked => { const w = lab(), t = w.add('foucault_pendulum', at(-3, 0.7, 0)); if (blocked) w.add('boiler', at(0.4, 0, 0)); w.run(0.3); const d = live(w, t, 'slides').find(d => d.part === 'tie cord'), end = d.spot.x + Math.abs(d.span.x) + d.r; w.physics.free(); return end; };
  assert.ok(far(false) > 0.5); assert.ok(far(true) < 0.1);
});
test('the piano on its rope comes when the ring says it does', () => {
  for (const k of [-0.9, 0, 0.9]) { const w = lab({ outdoors: true }), t = w.add('piano_hoist', at(-5, 5, 0)); w.run(0.3); const d = live(w, t, 'slides').find(d => d.part === 'guy rope'), p = who(w, d.spot.x + k * d.span.x, d.spot.z), t0 = w.time; p.freeze = 99; let hit = null; const hurt = p.hurt.bind(p); p.hurt = o => { hit ??= w.time - t0; hurt(o); }; w.shoot(t, 'guy rope', aimAt(t)); w.run(3); assert.ok(hit !== null && Math.abs(hit - arrives(d, p)) < 0.2, `${k}: ${hit} and not ${arrives(d, p)}`); w.physics.free(); }
});
test('a blade high up reaches less far along the floor, and the ring ends there', () => {
  for (const z of [-5.6, -6.6]) { const w = lab({ min: at(-9, 0, -12), max: at(9, 5, 9) }), t = w.add('ceiling_fan', at(0, 3.4, 0)); w.run(0.3); const [d] = live(w, t, 'blade'), p = who(w, 0, z); assert.equal(catches(d, p), z > -6); w.shoot(t, d.part, aimAt(t)); w.run(0.5); assert.equal(!!p.dead, z > -6, String(z)); w.physics.free(); }
});
test('a clock that would only lean on something fixed has no mark there, one that falls past its corner or has a trolley beside it has', () => {
  const put = beside => { const w = lab(box16), t = w.add('grandfather_clock', at(0, 0, 0)); if (beside) w.add(...beside); w.run(0.3); const [d] = of(w, t).filter(d => d.part === 'right foot'); return { w, t, d }; }, free = put(null); assert.ok(free.d); const p = plant(free.w, free.d); trigger(free.w, free.d, 2); assert.ok(p.dead, 'free');
  const s = Math.sign(free.d.spot.x), stuck = put(['lift', at(s * 2.1, 0, -0.6)]); assert.ok(!stuck.d, 'the lift holds it'); const q = plant(stuck.w, free.d); stuck.w.shoot(stuck.t, 'right foot', aimAt(stuck.t)); stuck.w.run(3); assert.ok(!q.dead, 'nobody is hit'); assert.ok(put(['luggage_trolley', at(s * 1.9, 0, 0.3)]).d, 'the trolley goes over too'); const past = put(['lift', at(s * 2.1, 0, 0)]); assert.ok(past.d, 'past the corner'); const r = plant(past.w, past.d); trigger(past.w, past.d, 2); assert.ok(r.dead, 'past the corner');
});

test('in a furnished hotel the lake shows where the ice will break, and a shot there drowns whoever stands on it', () => {
  for (const [k, thaws] of [[0, false], [3, false], [7, true]]) {
    const { world: w } = buildWorld(evening(k)); w.people.length = 0; w.run(0.3); const lake = [...w.things.values()].find(t => t.type === 'frozen_lake'), marks = of(w, lake, 'water'), hole = marks.find(d => d.live); assert.ok(marks.length, `evening ${k}`); assert.equal(!!hole, thaws);
    const p = who(w, hole?.spot.x ?? lake.pos.x, (hole?.spot.z ?? lake.pos.z) - 1.5, { target: true }); p.freeze = 99; if (!hole) w.shoot(lake, 'sheet', at(0, -0.2, -1), null, at(p.pos.x, 0, p.pos.z + 0.5)); const d = live(w, lake, 'water').find(d => catches(d, p)); assert.ok(d, `evening ${k}`); w.shoot(lake, 'sheet', at(0, -0.2, -1), null, d.spot); w.run(5); assert.equal(p.dead?.how, 'drowned', `evening ${k}`); w.physics.free();
  }
});
test('the ball of the signal cannon has its ring on the terrace, also when it flies on beyond the edge', () => {
  let seen = 0; for (const k of [2, 3, 4, 7]) { const { world: w } = buildWorld(evening(k)); w.people.length = 0; w.run(0.3); for (const t of w.things.values()) if (t.type === 'signal_cannon') { const d = of(w, t, 'blast').find(d => d.part === 'touch hole'); assert.ok(d, `evening ${k}`); assert.ok(w.roomAt({ ...d.spot, y: d.spot.y + 0.1 })); seen++; } w.physics.free(); }
  assert.ok(seen > 1);
});

test('what still hangs by one of two supports hits whom it reaches, and has no live mark where it swings over their heads', () => {
  const tall = { min: at(-9, 0, -9), max: at(9, 9, 9) }, run = (type, y, part, stand) => { const w = lab(tall), t = w.add(type, at(0, y, 0)); w.run(0.2); const d = of(w, t).find(d => d.part === part); return { d, dead: stand(d).map(([x, z]) => { const p = who(w, x, z); p.freeze = 99; return p; }).map((p, _, all) => { if (p === all[0]) { w.shoot(t, part, { x: 0, y: 0, z: -1 }); w.run(2.5); } return !!p.dead; }) }; };
  for (const [type, y, parts] of [['double_chandelier', 2.6, ['left chain', 'right chain']], ['hotel_sign', 2.8, ['left bolt', 'right bolt']]]) for (const part of parts) { const on = run(type, y, part, d => [[d.spot.x, d.spot.z]]); assert.ok(on.d.live, part); assert.deepEqual(on.dead, [true], part); }
  const beside = run('double_chandelier', 2.6, 'left chain', d => [[d.spot.x, d.spot.z + 2 * d.r], [d.spot.x, d.spot.z - 2 * d.r]]); assert.deepEqual(beside.dead, [false, false]);
  const over = run('double_chandelier', 3.4, 'left chain', () => [[0, 0], [0.6, 0], [1.2, 0]]); assert.ok(!over.d.live); assert.deepEqual(over.dead, [false, false, false]);
});

test('the weathervane has a live ring on the terrace unless the hotel sign catches its fall', () => {
  const hangs = c => { const [t, sign] = ['weathervane', 'hotel_sign'].map(type => c.placements.find(p => p.type === type)); return t && sign ? Math.abs(t.at.x - sign.at.x) < THINGS.hotel_sign.size[0] / 2 && Math.abs(t.at.z - sign.at.z) < (THINGS.hotel_sign.size[2] + THINGS.weathervane.size[2]) / 2 : null; };
  for (const above of [false, true]) { const { world: w } = buildWorld(seek(c => hangs(c) === above)); w.people.length = 0; w.run(0.3); const t = [...w.things.values()].find(t => t.type === 'weathervane'), d = of(w, t, 'falls').find(d => d.part === 'pivot'), p = who(w, t.pos.x, t.pos.z); assert.ok(d); assert.ok(d.live === !above, `above the sign ${above}`); w.shoot(t, 'pivot', at(0, 0, -1)); w.run(d.wait + 2); assert.ok(!!p.dead === !above, `above the sign ${above}, ${p.dead?.how}`); w.physics.free(); }
});
test('water that freezes as it leaves the hose gives nobody a shock', () => {
  for (const [temp, shocks] of [[-6, false], [12, true]]) { const w = lab({ outdoors: true, temp }), t = w.add('snow_cannon', at(0, 0, 0)); t.on = true; t.fluidTemp = temp; w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.part === 'hose' && d.kind === 'shock'); assert.equal(!!d, shocks, `${temp} degrees`); }
});
test('a mark on the ice says where the shot has to land, and a shot there takes whoever stands anywhere in its ring', () => {
  for (const [x, z] of [[-2, 0], [0, 0], [1.4, 1.4]]) { const { world: w } = buildWorld(evening(7)); w.people.length = 0; w.run(0.3); const lake = [...w.things.values()].find(t => t.type === 'frozen_lake'), d = live(w, lake, 'water')[0], p = who(w, d.spot.x + x, d.spot.z + z); p.freeze = 99; assert.ok(d.aim && catches(d, p)); w.shoot(lake, 'sheet', at(0, -0.2, -1), null, d.aim); w.run(5); assert.equal(p.dead?.how, 'drowned', `${x}, ${z}`); w.physics.free(); }
});

test('what runs into a puddle that is already there has its ring where that puddle lies', () => {
  const w = lab(), t = w.add('snow_cannon', at(0, 0, 0)); t.on = true; w.run(0.2); const old = w.pour('water', 6, at(-0.6, 0, 0.8), 20, null); const [d] = of(w, t, 'shock').filter(d => d.part === 'hose'); assert.ok(d); assert.ok(Math.hypot(d.spot.x - old.at.x, d.spot.z - old.at.z) < 0.05, `${d.spot.x}, ${d.spot.z}`); assert.ok(d.r > old.r * 0.92);
});

test('the ring of a drum lies where that drum empties itself', () => {
  for (const drum of ['bleach drum', 'acid drum']) { const w = lab(), t = w.add('pool_chemicals', at(0, 0, 0)), pump = w.add('snow_cannon', at(1.2, 0, 0.6)); pump.on = true; w.run(0.2); const d = of(w, t, 'shock').find(d => d.part === drum); assert.ok(d, drum); w.shoot(t, drum, at(0, 0, -1)); w.run(0.1); const [q] = w.puddles; assert.ok(Math.hypot(d.spot.x - q.at.x, d.spot.z - q.at.z) < 0.05, `${drum}: ring ${d.spot.x}, ${d.spot.z}, puddle ${q.at.x}, ${q.at.z}`); }
});

test('the gas bottle of a heater on the balcony has its ring on the balcony, and kills whoever stands in it', () => {
  let n = 0; for (const k of [0, 1]) { const count = () => { const { world: w } = buildWorld(evening(k, 0, 1 + k)); w.people.length = 0; w.run(0.4); return { w, all: [...w.things.values()].filter(t => t.type === 'patio_heater' && t.pos.y > 5) }; }, { w: first, all } = count(); first.physics.free();
    for (let i = 0; i < all.length; i++) for (const side of [-0.8, 0, 0.8]) { const { w, all } = count(), t = all[i], d = of(w, t, 'blast').find(d => d.part === 'gas bottle'); assert.ok(d, `evening ${k}, ${t.pos.x}`); assert.ok(Math.abs(d.spot.y - 5) < 0.2, `${d.spot.y}`); const p = who(w, d.spot.x + side * d.r, Math.min(d.spot.z, 1.4), { y: 5 }); if (w.roomAt({ ...p.pos, y: 5.1 }) && catches(d, p)) { w.shoot(t, 'gas bottle', aimAt(t)); w.run(3); assert.ok(p.dead, `evening ${k}, ${t.pos.x}, side ${side}`); n++; } w.physics.free(); } }
  assert.ok(n > 5, `${n}`);
});

test('a control shot in the dark keeps its mark, dark until the power is back, then lit', () => {
  for (const [type, part, verb] of [['treadmill', 'belt', 'exercise'], ['belt_massager', 'drive wheel', 'jiggle'], ['shoe_polisher', 'brushes', 'shine'], ['hot_tub', 'jets', 'bathe'], ['sun_bed', 'timer', 'relax']]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 3, 0), power = on => { for (const c of w.circuits.values()) c.on = on; w.emit(on ? 'lights_on' : 'dark', { thing: null, loud: 0.3 }); }; w.run(0.2); if (type === 'treadmill') for (const x of [-1.3, 1.3]) w.add('bookcase', at(x, 0, 0));
    const [before] = dangers(w).filter(d => d.use === t && d.verbs.includes(verb) && d.part === part); assert.ok(before, type); power(false); w.shoot(t, part, at(0, 0, -1)); w.run(0.2); assert.ok(doing(w, p, t, verb), type);
    const dark = dangers(w).filter(d => d.use === t && d.kind === before.kind && d.verbs.includes(verb)); assert.equal(dark.length, 1, type); assert.equal(dark[0].live, false, type); power(true); w.run(0.05); assert.ok(dangers(w).some(d => d.use === t && d.kind === before.kind && d.live), type); w.physics.free();
  }
});

test('steam hurts whoever stands close to what lets it out, and nobody further away', () => {
  for (const [type, part] of [['steam_press', 'hose'], ['boiler', 'pressure valve'], ['dishwasher', 'hose']]) {
    const build = alone(type, 0, 0), { stood, missed } = inRing(build, part, 'hot'); assert.ok(stood >= 6, `${type} ${stood}`); assert.deepEqual(missed, [], type);
    const { w, t } = build(), d = live(w, t, 'hot').find(d => d.part === part), far = d.r + Math.hypot(d.span.x, d.span.z) + 0.8, p = who(w, d.spot.x + far, d.spot.z); p.freeze = 99; w.shoot(t, part, aimAt(t)); w.run(4); assert.ok(!harmed(w, p), `${type} further away`); w.physics.free();
  }
});
test('steam keeps its mark while it streams, and cold water or an empty machine has none', () => {
  { const { w, t } = alone('dishwasher', 0, 0)(); w.shoot(t, 'hose', aimAt(t)); w.run(1); assert.equal(live(w, t, 'hot').length, 1); w.run(45); assert.equal(live(w, t, 'hot').length, 0); w.physics.free(); }
  { const { w, t } = alone('boiler', 0, 0)(); t.fluidTemp = 40; assert.equal(live(w, t, 'hot').length, 0); w.physics.free(); }
  { const { w, t } = alone('dishwasher', 0, 0)(); t.litres = 0; assert.equal(live(w, t, 'hot').length, 0); w.physics.free(); }
  { const { w, t } = alone('sauna_stove', 0, 0)(); assert.equal(live(w, t, 'hot').length, 0); w.physics.free(); }
});

test('hot fat and boiling stock scald whoever stands where they are poured out', () => {
  const pot = () => { const w = lab(); w.add('banquet_table', at(0, 0, 0)); const t = w.add('stock_pot', at(0, 0.8, 0)); w.run(0.4); return { w, t }; };
  for (const [part, build] of [['vat', alone('deep_fryer', 0, 0)], ['pot', pot]]) {
    const { stood, missed } = inRing(build, part, 'hot'); assert.ok(stood >= 6, `${part} ${stood}`); assert.deepEqual(missed, [], part);
    const { w, t } = build(), d = live(w, t, 'hot').find(d => d.part === part), far = d.r + Math.hypot(d.span.x, d.span.z) + 0.9, p = who(w, d.spot.x + far, d.spot.z); p.freeze = 99; w.shoot(t, part, aimAt(t)); w.run(3); assert.ok(p.dead?.how !== 'scalded', `${part} further away`); w.physics.free();
  }
  const { w, t } = alone('deep_fryer', 0, 0)(); t.fluidTemp = 60; assert.equal(live(w, t, 'hot').length, 0); t.fluidTemp = 180; t.litres = 2; assert.equal(live(w, t, 'hot').length, 0); w.physics.free();
});

test('in a narrow room the ring of a blast reaches as far as the blast kills', () => {
  const build = () => { const w = lab({ min: at(-3, 0, -9), max: at(3, 4, 9) }), t = w.add('boiler', at(0, 0, 0)); w.run(0.3); return { w, t }; }, { w, t } = build(), d = live(w, t, 'blast').find(d => d.part === 'tank'), far = d.r - 0.1; assert.ok(far > 4.5, `${d.r}`); w.physics.free();
  for (const side of [-1, 1]) { const { w, t } = build(), p = who(w, d.spot.x, d.spot.z + side * far); p.freeze = 99; w.shoot(t, 'tank', aimAt(t)); w.run(1); assert.ok(p.dead, `${side}`); w.physics.free(); }
});

test('whoever dozes in something or is locked in it is caught by its marks as before', () => {
  const held = (type, verb, then) => { const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 2.6, 0); if (verb === 'ride') { p.goUse(t, verb); for (let i = 0; i < 600 && !(p.aboard === t && t.pos.y > t.berth + 1.5); i++) w.run(0.05); } else assert.ok(doing(w, p, t, verb), type); w.run(1); then(w, t, p); w.run(1.2); assert.ok(!p.using && !p.dead, type); return { w, t, p }; };
  const dozes = (w, t, p) => p.doze(w.emit('thud', { at: p.pos })), shut = part => (w, t) => w.shoot(t, part), dark = (w, t) => { w.circuits.get(t.room.circuit).on = false; };
  for (const [type, verb, then, part] of [['sun_bed', 'relax', dozes, 'timer'], ['wall_bed', 'sleep', dozes, 'spring'], ['hot_tub', 'bathe', dozes, 'jets'], ['sun_bed', 'relax', shut('hinge'), 'timer'], ['shower_cabin', 'wash', shut('door latch'), 'drain'], ['flotation_tank', 'relax', shut('lid strut'), 'air vent'], ['lift', 'ride', dark, 'brake']]) {
    const { w, t, p } = held(type, verb, then), d = dangers(w).find(d => d.use === t && d.part === part); assert.ok(d?.live && catches(d, p), `${type} ${part}`); w.shoot(t, part); w.run(d.wait + 2); assert.ok(p.dead, `${type} ${part}`); w.physics.free();
  }
});
const sparking = (charge, more = () => {}) => { const w = lab(room), t = w.add('static_machine', at(0, 0, 0)); w.run(0.3); w.shoot(t, 'crank'); more(w, t); for (let i = 0; i < 200 && !(t.charge > charge); i++) w.run(0.05); return { w, t }; };
test('static machine: the deadly mark is on the earth wire while it runs, and at the machine only once the wire is gone', () => {
  const still = put('static_machine', at(0, 0, 0)); assert.ok(!live(still.w, still.t, 'shock').length); still.w.physics.free();
  const { w, t } = sparking(0.7), [d, ...more] = live(w, t, 'shock'); assert.ok(!more.length); assert.equal(d.part, 'earth wire'); assert.ok(d.wait < 3.5, `${d.wait}`); const p = plant(w, d, 1.2), q = plant(w, d, -3.2); w.shoot(t, 'earth wire'); const bare = live(w, t, 'shock'); assert.ok(bare.some(e => e.part === 'ball')); w.run(d.wait + 0.3); assert.equal(p.dead?.how, 'electrocuted'); assert.ok(!q.dead); w.physics.free();
  const low = sparking(0.1, (w, t) => w.shoot(t, 'earth wire')), on = live(low.w, low.t, 'shock'); assert.ok(on.length === 1 && on[0].part === null && on[0].wait > 5, JSON.stringify(on.map(e => [e.part, e.wait]))); low.w.physics.free();
});
test('static machine: the spark takes the nearest, so metal or somebody else in front keeps the ring dark', () => {
  const a = sparking(0.7, w => w.add('suit_of_armour', at(1.1, 0, 0))), d = live(a.w, a.t, 'shock')[0]; assert.ok(!d || d.r < 1, `${d?.r}`); a.w.physics.free();
  const { w, t } = sparking(0.7), e = live(w, t, 'shock')[0], far = plant(w, e, 1.3); assert.ok(catches(e, far)); const near = plant(w, e, -0.8); assert.ok(catches(e, near)); assert.ok(!catches(e, far)); w.shoot(t, 'earth wire'); w.run(e.wait + 0.3); assert.ok(near.dead && !far.dead); w.physics.free();
});

test('what the winch pulls hurts whoever stands in its lane, and nobody beside it', () => {
  let stood = 0, hurt = 0; for (const type of ['jukebox', 'grand_piano', 'luggage_trolley', 'grandfather_clock']) {
    const build = () => { const w = lab(), t = w.add(type, at(5, 0, 0)), post = w.add('fireplace', at(-6, 0, 0)); w.run(0.3); return { w, t, pull: () => gadget(w, 'winch', { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, to: { thing: post, part: Object.keys(post.parts)[0], at: at(-5.4, t.pos.y, 0) } }) }; };
    const first = build(), from = first.t.pos.x; first.pull(); first.w.run(4); const far = from - first.t.pos.x, v = Math.min(8.5, Math.max(3.2, 9.5 - first.t.def.mass / 110)); assert.ok(far > 1, `${type} ${far}`); first.w.physics.free();
    const { w, t } = build(), d = pulled(w, t, { d: at(-1, 0, 0), v, far }); assert.ok(d, type); assert.equal(d.kind, 'slides'); assert.ok(d.live && d.wait === 0); assert.ok(d.thing === t); w.physics.free();
    for (const k of [-0.9, 0, 0.9]) for (const side of [-0.7, 0, 0.7]) { const { w, t, pull } = build(), p = plant(w, d, d.span.x * k, side * d.r); pull(); w.run(4); stood++; hurt += harmed(w, p); w.physics.free(); }
    for (const side of [-1, 1]) { const { w, t, pull } = build(), p = plant(w, d, 0, side * (d.r + 0.6)); pull(); w.run(4); assert.ok(!harmed(w, p), `${type} beside`); w.physics.free(); }
  }
  assert.ok(hurt / stood >= 0.9, `${hurt} of ${stood}`);
});
test('nothing light, and nothing that hardly moves, is dangerous on the winch', () => {
  const w = lab(), cup = w.add('desk_lamp', at(0, 0, 0)), piano = w.add('grand_piano', at(5, 0, 0)); w.run(0.3); assert.ok(pulled(w, cup, { d: at(1, 0, 0), v: 8.5, far: 4 }) === null); assert.ok(pulled(w, piano, { d: at(1, 0, 0), v: 3.2, far: 0.3 }) === null); w.physics.free();
});

const ON_IT = ['sleep', 'sit', 'ride', 'bathe', 'wash', 'relax', 'chill', 'exercise'], over = (type, verb, part) => { const d = THINGS[type], w = lab({ outdoors: ['terrace', 'station'].includes(d.room) }), t = w.add(type, at(0, 0, 0)), p = who(w, 2.6, 0, { target: true }); if (!doing(w, p, t, verb)) { w.physics.free(); return null; } w.run(1); const marks = dangers(w).filter(d => d.use === t && d.part === part && d.kind === 'falls' && d.live && !d.mild && catches(d, p)); return { w, t, p, marks }; };
test('nobody who lies or sits in something is promised to die by its fall unless it kills them', () => {
  const wrong = []; for (const [type, d] of Object.entries(THINGS)) if (d.mount === 'floor') for (const verb of d.draws.filter(v => ON_IT.includes(v))) for (const { name } of d.parts.filter(p => p.role === 'support')) { const a = over(type, verb, name); if (!a) continue; const { w, t, p, marks } = a; w.shoot(t, name, aimAt(t)); w.run(0.6); if (marks.length && p.dead?.how !== 'crushed') wrong.push(`${type} ${verb} ${name}: ${marks.length} marks, ${p.dead?.how ?? 'alive'}`); w.physics.free(); }
  assert.deepEqual(wrong, []);
});
test('a lamp under power kills whoever has a hand on it, not whoever only looks', () => {
  for (const [type, part, verb] of [['desk_lamp', 'bulb', 'use'], ['fortune_teller', 'crystal ball', 'consult'], ['sun_bed', 'tubes', 'relax'], ['christmas_tree', 'lights', 'decorate']]) { const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 2.6, 0, { target: true }); assert.ok(doing(w, p, t, verb), type); w.run(1); const mark = () => dangers(w).find(d => d.use === t && d.part === part && d.kind === 'shock' && d.live && catches(d, p)); assert.ok(mark(), `${type} has a mark`); p.using.verb = 'admire'; assert.ok(!mark(), `${type} admired`); p.using.verb = verb; w.shoot(t, part, aimAt(t)); w.run(0.5); assert.equal(p.dead?.how, 'electrocuted', type); w.physics.free(); }
});

const balcony = () => { const w = hotel(), { min, max } = w.rooms.get('balcony_w'), t = w.add('balcony_railing', at((min.x + max.x) / 2, min.y, max.z - 0.06), { room: 'balcony_w' }); w.run(0.2); return { w, t, y: min.y }; };
const smoker = verb => { const { w, t, y } = balcony(), p = who(w, t.pos.x + 0.4, t.pos.z - 0.4, { y, traits: { smoker: true, nervous: 0.3, curious: 0.4 } }); p.use(t, verb); w.run(1.2); assert.ok(p.using?.thing === t); return { w, t, p }; };
for (const verb of ['lean', 'look']) test(`one bolt is enough for whoever is at the railing to ${verb}`, () => {
  const { w, t, p } = smoker(verb), d = dangers(w).find(d => d.thing === t && d.verbs && d.live); assert.ok(d && catches(d, p)); trigger(w, d, 2.5); assert.equal(p.dead?.how, 'fell'); w.physics.free();
});
test('whoever smokes at a sound railing has a mark that is not live, because a shot makes him let go, and once a bolt is gone it is live', () => {
  const { w, t, p } = smoker('smoke'), mine = () => dangers(w).filter(d => d.thing === t && d.verbs?.includes('smoke')); const [d] = mine(); assert.ok(d && catches(d, p) && !d.live, 'before the shot'); w.shoot(t, 'left bolt'); w.run(0.3); assert.ok(!p.dead && p.using?.thing !== t, 'he lets go'); w.physics.free();
  const b = balcony(); b.w.shoot(b.t, 'left bolt'); b.w.run(1); const q = who(b.w, b.t.pos.x, b.t.pos.z - 0.4, { y: b.y }); q.use(b.t, 'smoke'); const now = dangers(b.w).find(d => d.thing === b.t && d.verbs?.includes('smoke')); assert.ok(now?.live && catches(now, q), 'after the shot'); b.w.run(2); assert.equal(q.dead?.how, 'fell'); b.w.physics.free();
});
test('a smoker beside somebody who leans on the same railing is not promised', () => {
  const { w, t, p } = smoker('smoke'), q = who(w, t.pos.x - 0.8, t.pos.z - 0.4, { y: p.pos.y }); q.use(t, 'lean'); w.run(0.3); const live = dangers(w).filter(d => d.thing === t && d.live); assert.ok(live.some(d => catches(d, q)) && !live.some(d => catches(d, p))); w.physics.free();
});
test('a loose railing has a ring along its length for whoever stands still there, a sound one has none, and nobody who walks past or came to look is caught', () => {
  const rings = w => dangers(w).filter(d => d.thing.type === 'balcony_railing' && !d.verbs && d.live); { const { w } = balcony(); assert.equal(rings(w).length, 0); w.physics.free(); }
  let fell = 0, stood = 0; for (const x of [-1.2, 0, 1.2]) for (const z of [0.25, 0.6, 0.95]) { const { w, t, y } = balcony(); w.shoot(t, 'left bolt'); w.run(1.5); const [d] = rings(w), p = who(w, t.pos.x + x, t.pos.z - z, { y }); p.idle = 9; assert.ok(catches(d, p), `${x} ${z}`); w.run(3); stood++; fell += p.dead?.how === 'fell'; w.physics.free(); } assert.ok(fell === stood, `${fell} of ${stood}`);
  const { w, t, y } = balcony(); w.shoot(t, 'left bolt'); w.run(1.5); const [d] = rings(w), q = who(w, t.pos.x, t.pos.z - 0.5, { y }); q.path = [at(t.pos.x + 3, y, t.pos.z - 0.5)]; assert.ok(!catches(d, q)); const far = who(w, t.pos.x, t.pos.z - 1.6, { y }); assert.ok(!catches(d, far)); w.physics.free();
  { const { w, t, y } = balcony(), p = who(w, t.pos.x + 1.2, t.pos.z - 1.5, { y, traits: { curious: 1, nervous: 0 } }); w.shoot(t, 'left bolt'); let near = 0; for (let i = 0; i < 40; i++) { w.run(0.2); const [d] = rings(w); near += Math.abs(p.pos.z - t.pos.z) < 1.1; assert.ok(!catches(d, p)); } assert.ok(near > 0 && !p.dead); w.physics.free(); }
});
test('a polisher that runs by itself has a ring for whoever walks past, however it was started, and the remote can start it', () => {
  for (const start of ['remote', 'switch', 'brushes']) { const w = lab(), t = w.add('shoe_polisher', at(0, 0, 0)); w.run(0.3); const mark = dangers(w).find(d => d.thing === t && !d.verbs); assert.ok(mark?.remote && mark.live && mark.walks, start); if (start === 'remote') gadget(w, 'thumb', { thing: t, part: 'case', at: t.pos }); else w.shoot(t, start, aimAt(t)); w.run(0.5); const [d] = dangers(w).filter(d => d.thing === t && !d.verbs && d.live), p = who(w, 0.65, -0.3); assert.ok(d, start); assert.ok(!catches(d, p), 'whoever stands there is left alone'); p.goTo(at(0.65, 0, 3)); assert.ok(catches(d, p)); w.run(1.5); assert.equal(p.dead?.how, 'caught in the machinery', start); w.physics.free(); }
  const w = lab(), t = w.add('stand_mixer', at(0, 0, 0)); w.run(0.3); const passing = () => dangers(w).filter(d => d.thing === t && !d.verbs && d.remote).length; assert.equal(passing(), 0, 'its guard is on'); w.shoot(t, 'guard', aimAt(t)); w.run(1); assert.ok(passing() > 0); w.physics.free();
});
test('whatever tips over is marked only where it really kills: the push does not count, only the height it falls, and close to its edge it is slow', () => {
  const stand = (type, more) => { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.5); const d = dangers(w).find(d => d.thing === t && d.tips && !d.verbs); if (!d) { w.physics.free(); return null; } const p = who(w, d.spot.x + (d.span?.x ?? 0) * more, d.spot.z + (d.span?.z ?? 0) * more); p.freeze = 99; w.shoot(t, d.part, aimAt(t), null, d.aim ?? undefined); w.run(4); const dead = !!p.dead; w.physics.free(); return dead; };
  let marked = 0; const lives = []; for (const [type, d] of Object.entries(THINGS)) { if (d.mount !== 'floor') continue; for (const more of [-0.7, 0, 0.7]) { const dead = stand(type, more); if (dead === null) break; marked++; if (!dead) lives.push(`${type} ${more}`); } } assert.ok(marked > 30, `${marked} places`); assert.ok(lives.length <= marked * 0.05, `${lives.length} of ${marked} survive: ${lives.join(', ')}`);
});
test('whoever lies or sits in the four-poster is under its canopy: the post is live, they die, and nobody beside the bed is marked', () => {
  for (const verb of ['sleep', 'sit']) { const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), post = Object.values(t.parts).find(p => p.role === 'support').name; w.run(0.3); assert.equal(of(w, t, 'falls').filter(d => d.live).length, 0, 'nobody in it'); const p = who(w, 2.6, 0); if (!doing(w, p, t, verb)) { w.physics.free(); continue; } w.run(1); const all = of(w, t, 'falls').filter(d => d.live); assert.ok(all.length > 0 && all.every(d => d.verbs?.includes(verb)), verb); assert.ok(all.some(d => d.part === post && catches(d, p))); const other = who(w, 0, 2.2); other.freeze = 99; assert.ok(!all.some(d => catches(d, other))); w.shoot(t, post, aimAt(t)); w.run(3); assert.equal(p.dead?.how, 'crushed', verb); assert.ok(!other.dead); w.physics.free(); }
});
test('a light thing that falls from the ceiling is marked only from a height that kills', () => {
  let some = 0, none = 0; for (const [type, d] of Object.entries(THINGS)) { if (d.mount !== 'ceiling' || d.mass > 40) continue; for (const y of [2.8, 3.2, 3.6, 4.2, 4.8]) { const w = lab(), t = w.add(type, at(0, y, 0)); w.run(0.3); const m = live(w, t, 'falls').find(d => !d.verbs); if (!m) { none++; w.physics.free(); continue; } const p = plant(w, m, 0, 0); trigger(w, m, 2); some++; assert.ok(p.dead, `${type} from ${y} m`); w.physics.free(); } } assert.ok(some > 3 && none > 3, `${some} marked, ${none} not`);
});
test('a cord is dangerous over water while it is plugged in, also when the thing is switched off, and no longer once it is cut', () => {
  const put = () => { const w = lab(), t = w.add('hair_dryer', at(0, 0, 0)); t.on = false; w.pour('water', 8, at(0.3, 0, 0), 20, null); w.run(0.5); return { w, t }; }, a = put(), part = Object.values(a.t.parts).find(p => p.role === 'cable').name, m = of(a.w, a.t, 'shock').find(d => d.part === part && !d.verbs); assert.ok(m?.live); const p = plant(a.w, m, 0, 0); a.w.shoot(a.t, part, aimAt(a.t)); a.w.run(2); assert.equal(p.dead?.how, 'electrocuted'); a.w.physics.free();
  const b = put(); b.t.cut = true; assert.ok(!of(b.w, b.t, 'shock').some(d => d.part === part)); b.w.physics.free();
});
test('a live thing whose cord is cut still kills whoever takes hold of it with wet hands, and nobody else', () => {
  for (const wet of [true, false]) { const w = lab(), t = w.add('jukebox', at(0, 0, 0)), cord = Object.values(t.parts).find(p => p.role === 'cable').name, verb = t.def.draws.find(v => !['admire', 'look', 'warm'].includes(v)); w.run(0.3); w.shoot(t, cord, aimAt(t)); w.run(0.2); assert.ok(t.live && t.cut); const p = who(w, 3, 0); if (wet) p.wet = { until: w.time + 90, cause: null }; p.goUse(t, verb, { why: null }); p.goal ??= { use: t, verb }; assert.equal(dangers(w).some(d => d.thing === t && d.kind === 'shock' && d.live && catches(d, p)), wet); w.physics.free(); }
});
test('the cellar hatch catches whoever is on it, walking across it or standing still', () => {
  for (const walks of [true, false]) { const w = lab(), t = w.add('cellar_hatch', at(0, 0, 0)), p = who(w, 0, 0); w.run(0.3); if (walks) p.path = [at(3, 0, 0)]; const m = live(w, t, 'drop').find(d => d.part === 'doors'); assert.ok(catches(m, p)); w.shoot(t, 'doors', aimAt(t)); w.run(0.3); assert.ok(p.falling); w.run(1.2); assert.ok(p.dead); w.physics.free(); }
});
test('the ring of the pendulum ends where it is too slow to kill, and there is none where it swings over their heads', () => {
  const put = y => { const w = lab({ min: at(-9, 0, -9), max: at(9, 9, 9) }), t = w.add('foucault_pendulum', at(-2, y, 0)); w.run(0.3); return { w, t }; }, high = put(2.4); assert.equal(of(high.w, high.t, 'slides').length, 0);
  let n = 0, dead = 0; for (let j = 0; j < 7; j++) { const { w, t } = put(0.02), d = live(w, t, 'slides').find(d => d.part === 'tie cord'); assert.ok(d, 'low over the floor it is marked'); const p = plant(w, d, d.span.x * 0.97 * (j / 3 - 1), 0); trigger(w, d, 4); n++; dead += !!p.dead; w.physics.free(); } assert.equal(dead, n, `${dead} of ${n}`);
});
test('whatever falls off a wall is marked from the height at which it kills, a mirror as soon as at eye level', () => {
  const lights = {}; for (const [type, lows] of [['mirror', [0.9, 1.1, 1.277, 1.35, 1.6]], ['water_heater', [0.3, 0.6, 0.9]], ['television', [1.5, 1.7, 1.8, 1.9, 2.1]], ['window_box', [1.3, 1.5, 1.6, 1.7, 2]]]) for (const y of lows) for (const e of [-0.8, 0, 0.8]) { const w = lab({ min: at(-9, 0, -9), max: at(9, 5.5, 9) }), t = w.add(type, at(0, y, -8.95 + THINGS[type].size[2] / 2)); w.run(0.3); const m = live(w, t, 'falls').find(d => !d.verbs); if (m) { const p = plant(w, m, m.span.x * e, 0); trigger(w, m, 2); assert.ok(p.dead, `${type} at ${y}, ${e}`); lights[type] = Math.min(lights[type] ?? 9, y); } w.physics.free(); } assert.equal(lights.mirror, 1.277); assert.equal(lights.water_heater, 0.6); assert.ok(lights.television && lights.window_box);
});
test('a sled without a rider rolls away from the shot, with a rider it shoots off forwards, and the ring lies where it goes', () => {
  const yard = { min: at(-9, 0, -9), max: at(9, 18, 30), outdoors: true }, put = rider => { const w = lab(yard), t = w.add('snowmobile', at(0, 0, 0)); w.run(0.3); if (rider) { assert.ok(doing(w, who(w, 2, 0), t, 'ride')); w.run(0.5); } return { w, t, m: live(w, t, 'slides').find(d => d.part === 'brake line' && !d.verbs) }; };
  for (const rider of [false, true]) { const a = put(rider); assert.ok(a.m); assert.equal(a.m.spot.z > 0, rider); for (const e of [-0.8, 0, 0.8]) { const b = put(rider), p = plant(b.w, b.m, b.m.span.x * e, b.m.span.z * e); trigger(b.w, b.m, 3); assert.ok(p.dead, `rider ${rider}, ${e}`); b.w.physics.free(); } }
});
test('an aquarium whose stand is shot tips and spills, and the live water is marked where it lands, also when something stops it half way', () => {
  for (const stop of [null, 'free', 'propped']) for (const a of [0, 1.05, 2.1, 3.14, 4.19, 5.24]) for (const k of [0.3, 0.97]) {
    const w = lab({ min: at(-9, 0, -9), max: at(9, 4, 9) }), t = w.add('aquarium', at(0, 0, 0), { yaw: stop ? 0 : 1.57 }); if (stop === 'propped') w.add('back_bar', at(0, 0, -1.3)); w.run(0.3); const m = live(w, t, 'shock').find(d => d.part === 'stand' && !d.verbs); assert.ok(m, `no mark, ${stop}`); assert.ok(m.wait < 1.4);
    const p = plant(w, m, Math.sin(a) * m.r * k, Math.cos(a) * m.r * k); trigger(w, m, 3); assert.ok(p.dead, `${stop} at ${a}, ${k}`); w.physics.free();
  }
});
test('the ski of a sled is marked for its rider, white, for it kills them only sometimes', () => {
  const w = lab({ min: at(-9, 0, -9), max: at(9, 18, 30), outdoors: true }), t = w.add('snowmobile', at(0, 0, 0)), mine = () => dangers(w).find(d => d.thing === t && d.part === 'ski' && d.verbs); w.run(0.3); assert.ok(doing(w, who(w, 2, 0), t, 'ride')); w.run(0.5); const m = mine(); assert.ok(m && m.live && m.mild); assert.ok(m.verbs.includes('ride'));
});
test('cloth that is pulled through a room covers people and kills nobody, so it has no lane', () => {
  for (const [type, d] of Object.entries(THINGS)) if (d.drapes && ['ceiling', 'wall'].includes(d.mount)) { const w = lab(room), t = w.add(type, at(0, 1, 0)); w.run(0.3); assert.ok(!pulled(w, t, { d: { x: 1, z: 0 }, v: 9, far: 6 }), type); w.physics.free(); }
  const w = lab(room), t = w.add('banquet_table', at(0, 0, 0)); w.run(0.3); assert.ok(pulled(w, t, { d: { x: 1, z: 0 }, v: 9, far: 6 }));
});
test('bolting horses are marked only as wide as they trample to death, and everybody in that ring dies', () => {
  for (const yaw of [0, 0.7]) for (const side of [-0.95, 0, 0.95]) for (const u of [-1, 0, 1]) { const w = lab(yard), t = w.add('sleigh', at(0, 0, -4), { yaw }); w.run(0.5); const d = live(w, t, 'slides').find(d => d.part === 'harness' && !d.verbs), L = Math.hypot(d.span.x, d.span.z), e = { x: d.span.x / L, z: d.span.z / L }, p = plant(w, d, d.span.x * u - e.z * d.r * side, d.span.z * u + e.x * d.r * side); trigger(w, d, 2); assert.ok(p.dead, `yaw ${yaw}, ${side} beside, ${u} along`); w.physics.free(); }
});
test('a treadmill throws somebody to their death only against something hard: a pool or a burning hearth beside it does not count', () => {
  const beside = type => { const w = lab(room), t = w.add('treadmill', at(0, 0, 0)); if (type) for (const x of [-1.5, 1.5]) { const o = w.add(type, at(x, 0, 0)); if (type === 'fireplace') o.lit = true; } w.run(0.3); const n = dangers(w).filter(d => d.thing === t && d.use === t && d.kind === 'drop').length; w.physics.free(); return n > 0; };
  assert.ok(beside('bookcase')); for (const type of [null, 'plunge_pool', 'fireplace']) assert.ok(!beside(type), `${type}`);
});
test('somebody stuck in a revolving door stands in the live water of an aquarium like everybody else', () => {
  const w = lab(room), t = w.add('aquarium', at(0, 0, 0)), door = w.add('revolving_door', at(3.2, 0, 0)), p = who(w, 3.2, 2.6); w.run(0.3); assert.ok(doing(w, p, door, 'walk')); w.run(0.5); w.shoot(door, 'wings', aimAt(door)); w.run(1); assert.ok(p.trapped?.thing === door);
  const d = live(w, t, 'shock').find(d => d.part === 'glass'); assert.ok(d && catches(d, p)); trigger(w, d, 3); assert.ok(p.dead); w.physics.free();
});
test('a chair leg counts as deadly exactly where the fall kills whoever sits there, and carries nothing where they only go down', () => {
  let kills = 0, spares = 0, played = 0; for (const [type, verb] of [['bar_stool', 'sit'], ['dining_chair', 'sit'], ['leather_armchair', 'sit'], ['grand_piano', 'play']]) for (const beside of ['billiard_table', 'plinth', 'banquet_table', null]) for (const gap of beside ? [0.1, 0.5] : [0]) {
    const w = lab(room), t = w.add(type, at(0, 0, 0)); if (verb === 'play') giveStool(w, t); const seat = t.stool ?? t; w.run(0.2); if (beside) w.add(beside, at(seat.pos.x - seat.half.x - THINGS[beside].size[0] / 2 - gap, 0, seat.pos.z)); w.run(0.2); const p = who(w, seat.pos.x + 1.4, seat.pos.z + 1.4); if (!doing(w, p, t, verb)) { w.physics.free(); continue; } w.run(0.6);
    const marks = dangers(w).filter(d => d.thing === seat && d.part === 'leg' && d.use === t), deadly = marks.some(d => ready(d) && catches(d, p)), what = `${type}, ${beside} at ${gap}`; assert.equal(marks.length, deadly ? 1 : 0, what); w.shoot(seat, 'leg', aimAt(seat)); w.run(1.2); assert.equal(!!p.dead, deadly, `${what}: marked ${deadly}`); if (deadly) kills++; else spares++; played += verb === 'play'; w.physics.free();
  }
  assert.ok(kills > 2 && spares > 2 && played > 3, `${kills} kill, ${spares} do not, ${played} at the piano`);
});

test('water that runs towards a live cable is marked where it will kill, before it does, and never as live', () => {
  const set = (cut = true) => { const w = lab(room), t = w.add('hot_tub', at(0, 0, 0)), lamp = w.add('desk_lamp', at(4, 0, 0)); w.run(0.3); if (cut) w.shoot(lamp, Object.values(lamp.parts).find(p => p.role === 'cable').name); w.shoot(t, 'drain'); w.run(0.4); return { w, t, d: dangers(w).filter(d => d.thing === t && d.grows) }; };
  const { w, t, d: [d, ...more] } = set(); assert.ok(d && !more.length); assert.ok(d.kind === 'shock' && !d.live && d.armed && d.wait > 0.3 && d.wait < 2, `${d.wait}`); assert.ok(!ready(d));
  const near = plant(w, d, -d.r + 0.05), far = plant(w, d, -d.r - 0.7); w.run(d.wait + 0.3); assert.ok(!near.dead && w.puddles.some(q => q.live), 'live, but not there yet'); const [on] = dangers(w).filter(d => d.kind === 'shock' && d.live && !d.verbs); assert.ok(on.grows > on.r + 0.2, `${on.r} grows to ${on.grows}`); w.run(1.6); assert.equal(near.dead?.how, 'electrocuted'); assert.ok(!far.dead); w.physics.free();
  const dry = lab(room), s = dry.add('sprinkler', at(0, 4.4, 0)); dry.run(0.3); dry.shoot(s, 'head'); dry.run(0.4); assert.ok(!dangers(dry).some(d => d.grows), 'nothing electric near'); dry.physics.free();
});

const cornice = () => { for (let k = 0; k < 24; k++) { const c = evening(k), w = buildWorld(c).world; w.people.length = 0; w.run(0.4); const d = dangers(w).find(d => d.kind === 'slides' && d.reaches && d.thing.def.mount === 'roof'), [near, far] = d ? [-1, 1].map(s => arrives(d, null, at(d.spot.x, d.spot.y, d.spot.z + s * d.r * 0.85))) : []; w.physics.free(); if (d && far > near + 0.8) return c; } return null; };
const stood = (c, spots) => { const { world: w } = buildWorld(c); w.people.length = 0; w.run(0.4); const d = dangers(w).find(d => d.kind === 'slides' && d.reaches && d.thing.def.mount === 'roof'), people = spots.map(([x, z]) => { const p = who(w, d.spot.x + x, d.spot.z + z * d.r); p.yaw = 0; return p; }), said = people.map(p => arrives(d, p)), deadly = people.map(p => lit([d], p).length > 0), from = w.time; w.shoot(d.thing, d.part, at(0, 0, -1)); w.run(4); const out = people.map((p, i) => ({ deadly: deadly[i], said: said[i], after: p.dead ? p.dead.time - from : null })); w.physics.free(); return out; };
test('snow that lands on its edge by the wall and tips over later tells everybody his own time', () => {
  const c = cornice(); assert.ok(c); for (const x of [-1.5, 0, 1.5]) { const [p] = stood(c, [[x, 0.5]]); assert.ok(p.said > 1.4 && p.deadly && p.after !== null && Math.abs(p.after - p.said) < 0.35, `${x}: ${JSON.stringify(p)}`); }
});
test('whoever is hit last has no lit ring while somebody nearer dies first and warns him', () => {
  const c = cornice(); assert.ok(c); const [near, far] = stood(c, [[1.2, -0.85], [0, 0.3]]); assert.ok(near.after !== null && near.after < 1, JSON.stringify(near)); assert.ok(far.after === null && !far.deadly, JSON.stringify(far));
});
test('a nervous guard draws and steps back from the railing at the shot, so only a calm one is promised', () => {
  for (const jumpy of [0.2, 0.9]) { const { w, t, p } = smoker('lean'); Object.assign(p, { role: 'guard' }); p.traits.jumpy = jumpy; assert.ok(p.using?.verb === 'lean'); const on = lit(dangers(w), p).some(d => d.thing === t); w.shoot(t, 'left bolt', at(0, 0, -1)); w.run(0.2); const lets = p.using?.thing !== t && !p.falling && !p.dead; assert.ok(on === (jumpy < 0.6) && lets === !on, `${jumpy}: lit ${on}, lets go ${lets}`); w.physics.free(); }
});
test('poison is certain for whoever is eating at that moment, and for nobody on the way or finished', () => {
  for (const [type, verb] of [['soup_tureen', 'eat'], ['champagne_bottle', 'drink']]) for (const when of ['eats', 'heads', 'left']) { const w = lab(), t = w.add(type, at(0, 0, 0)), tin = w.add('rat_poison', at(t.half.x + 0.7, 0, 0)), p = who(w, 0, 3); w.run(0.3); if (when === 'heads') { p.goUse(t, verb); w.run(0.2); } else { assert.ok(doing(w, p, t, verb, 8)); p.using.left = 30; w.run(3); if (when === 'left') { p.leave(); w.run(0.1); } }
    const d = lit(dangers(w), p).find(d => d.use === t && d.thing === tin); assert.ok(!!d === (when === 'eats'), `${type}, ${when}`); if (d) { w.shoot(tin, d.part, at(0, 0, -1)); w.run(d.wait + 1); assert.equal(p.dead?.how, 'poisoned', type); } w.physics.free(); }
});
