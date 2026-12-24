import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { World } from '../src/sim/world.js';
import { spillHand } from '../src/sim/uses.js';
import { soak } from '../src/sim/fields.js';
import { buildWorld } from '../src/sim/contract.js';
import { seek } from './hotels.js';
import { at, lab, who, hotel, mine, gadget } from './bench.js';

const shot = w => w.emit('shot', { at: at(12, 0, -12) }), of = (w, kind) => w.events.filter(e => e.kind === kind), until = (w, s, ok) => { for (let i = 0; i < s * 4 && !ok(); i++) w.run(0.25); return ok(); };
const metal = t => t.materials().some(m => m.conducts === 1 || m.density > 2200), RAISED = new Set(['ceiling', 'wall', 'roof', 'cable']), foot = t => at(t.pos.x, 0.05, t.pos.z + t.half.z + 0.3);
const balcony = (o = {}) => { const w = hotel(), { min, max } = w.rooms.get('balcony_w'), t = w.add('balcony_railing', at((min.x + max.x) / 2, min.y, max.z - 0.06), { room: 'balcony_w' }); w.run(0.2); return { w, t, p: who(w, t.pos.x, t.pos.z - 0.4, { y: min.y, ...o }) }; };
const heavy = Object.entries(THINGS).filter(([, d]) => d.mass >= 10 && !RAISED.has(d.mount) && Math.max(...d.size) < 9);

const SMALL = {
  'a cigarette being smoked': (w, t) => { for (let i = 0; i < 3; i++) w.after(i * 3, () => { const p = who(w, t.pos.x, t.pos.z + t.half.z + 0.2, { traits: { smoker: true } }); p.use(w.add('ashtray', at(t.pos.x, 0, t.pos.z + 20)), 'smoke'); w.people = w.people.filter(q => q !== p); }); },
  'a dropped cigar': (w, t) => { const p = who(w, foot(t).x, foot(t).z); spillHand(w, p, null, 'cigar'); w.people = w.people.filter(q => q !== p); },
  'a dropped lighter': (w, t) => { const p = who(w, foot(t).x, foot(t).z); spillHand(w, p, null, 'lighter'); w.people = w.people.filter(q => q !== p); },
  'a candle': (w, t) => w.add('floor_candle', at(t.pos.x, 0, t.pos.z + t.half.z + 0.25)),
  'a candle shot over': (w, t) => { const c = w.add('floor_candle', at(t.pos.x, 0, t.pos.z + t.half.z + 1)); w.after(0.2, () => w.shoot(c, 'candle', at(0, 0, -1))); },
  'a candle tipped over': (w, t) => { const c = w.add('floor_candle', at(t.pos.x, 0, t.pos.z + t.half.z + 1)); w.after(0.2, () => w.shoot(c, 'stand', at(0, 0, -1))); },
  'a spark': (w, t) => w.embers.push({ at: foot(t), r: 0.7, heat: 260, left: 0.5, spark: true, cause: null })
};
for (const [what, put] of Object.entries(SMALL)) test(`${what} does not make anything heavy too hot to touch`, () => {
  const w = new World({ seed: 5 }), side = Math.ceil(Math.sqrt(heavy.length)), far = side * 14; w.addRoom({ id: 'lab', min: at(-15, 0, -15), max: at(far, 14, far + 30) });
  const list = heavy.map(([k], i) => w.add(k, at((i % side) * 14, 0, Math.floor(i / side) * 14))).filter(metal); assert.ok(list.length > 50, `${list.length} metal things`); w.run(0.3); for (const t of list) t.def.flame && (t.lit = false); const own = new Set(list.filter(t => t.scorching)); for (const t of list) put(w, t); w.run(10);
  const hot = list.filter(t => !own.has(t) && of(w, 'scorching').some(e => e.thing === t) && !of(w, 'ignite').some(e => e.thing === t || e.puddle && Math.hypot(e.at.x - t.pos.x, e.at.z - t.pos.z) < 7)); assert.ok(!hot.length, hot.map(t => `${t.type} ${t.temp.toFixed(0)}`).join(', ')); w.physics.free();
});

test('the same dropped cigar warms a light thing far more than a heavy one', () => {
  const [bell, tureen, railing] = ['reception_bell', 'soup_tureen', 'balcony_railing'].map(type => { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); const was = t.temp; SMALL['a dropped cigar'](w, t); w.run(1); const up = t.temp - was; w.physics.free(); return up; }); assert.ok(bell > tureen * 3 && tureen > railing * 3, `${bell.toFixed(1)} ${tureen.toFixed(1)} ${railing.toFixed(2)}`); assert.ok(bell > 30, `only ${bell}`);
});

const REAL = {
  'a hot shell': (w, t) => gadget(w, 'match', { thing: t, at: { ...t.pos } }),
  'burning presents': (w, t) => w.ignite(w.add('gift_pile', at(t.pos.x, w.floor, t.pos.z - 0.7)), shot(w)),
  'a burning puddle': (w, t) => { w.pour('spirits', 6, at(t.pos.x, w.floor, t.pos.z - 0.6), 30, shot(w)); w.embers.push({ at: at(t.pos.x, w.floor + 0.1, t.pos.z - 0.6), r: 0.4, heat: 160, left: 1, small: true, cause: null }); },
  'coals out of a fire pit': (w, t) => { const f = w.add('fire_pit', at(t.pos.x, w.floor, t.pos.z + 1.6)); w.run(0.2); w.shoot(f, 'coals', at(0, 0, -1)); },
  'a patio heater that has gone over': (w, t) => { const h = w.add('patio_heater', at(t.pos.x - 1.2, w.floor, t.pos.z + 0.47)); w.run(0.2); w.shoot(h, 'pole', at(1, 0, 0)); }
};
for (const [what, put] of Object.entries(REAL)) test(`${what} still makes the railing too hot to touch`, () => { const w = lab({ outdoors: true, temp: 5 }), t = w.add('balcony_railing', at(0, 0, 0)); w.floor = 0; w.run(0.3); put(w, t); assert.ok(until(w, 20, () => t.scorching), `only ${t.temp.toFixed(0)} degrees`); w.physics.free(); });
test('a heater that runs away still gets too hot to touch', () => { for (const type of ['desk_lamp', 'hair_dryer', 'sauna_stove']) { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); gadget(w, 'thumb', { thing: t, at: { ...t.pos } }); assert.ok(until(w, 40, () => t.scorching), `${type} ${t.temp.toFixed(0)}`); assert.ok(mine(w, t.scorching)); w.physics.free(); } });

for (const [name, base] of [['gift_pile', 0], ['bookcase', 0], ['chocolate_box', 0], ['long_curtains', 0.02], ['stage_curtain', 0.02], ['christmas_tree', 0]]) test(`a dropped cigar still sets fire to the ${name.replace('_', ' ')}`, () => {
  const w = lab({ temp: 15 }), t = w.add(name, at(0, base + 0.01, 0)); w.run(0.3); const p = who(w, 0, t.half.z + 0.25), e = shot(w), d = spillHand(w, p, e, 'cigar'); assert.ok(until(w, 6, () => t.burning || t.gone), `${t.type} never caught`); const lit = of(w, 'ignite').find(q => q.thing === t); assert.ok(lit && w.chain(lit).includes(d) && w.chain(lit).includes(e)); w.physics.free();
});
for (const fluid of ['spirits', 'fuel', 'oil', 'beeswax', 'lacquer', 'polish']) test(`a dropped cigar still sets fire to spilled ${fluid}`, () => { const w = lab({ temp: 15 }), q = w.pour(fluid, 2, at(0, 0, 0), 15, shot(w)); spillHand(w, who(w, 0.2, 0), shot(w), 'cigar'); assert.ok(until(w, 6, () => q.burning || q.litres <= 0), `${fluid} at ${q.temp.toFixed(0)}`); w.physics.free(); });
test('a smoker who is hit in the hand beside the curtains sets them alight', () => {
  const w = lab(), a = w.add('ashtray', at(0, 0.8, 0)), c = w.add('long_curtains', at(0, 0.02, 1.7)), p = who(w, 0, 1.3, { traits: { smoker: true } }); w.run(0.3); p.use(a, 'smoke'); w.run(2.5); assert.ok(!c.burning); w.shootPerson(p, 'hand'); assert.ok(until(w, 8, () => c.burning || c.gone)); assert.ok(mine(w, of(w, 'ignite').find(e => e.thing === c))); w.physics.free();
});
test('water puts out the spot a cigar has warmed', () => { const w = lab(), t = w.add('gift_pile', at(0, 0, 0)); w.run(0.3); SMALL['a dropped cigar'](w, t); w.run(0.7); assert.ok(!t.burning); soak(w, t, 1, null); w.embers.length = 0; w.run(4); assert.ok(!t.burning && !t.gone); assert.ok(t.temp < 60, `${t.temp}`); w.physics.free(); });

test('a cigar dropped at the railing leaves it cool, and whoever leans on the loose one falls', () => {
  for (const [nervous, curious] of [[1, 0], [0.3, 0.4], [0, 0]]) { const { w, t, p } = balcony({ traits: { nervous, curious, smoker: true } }); p.use(t, 'smoke'); w.run(1.5); w.shoot(t, 'left bolt', at(0, 0, -1)); w.run(60); assert.ok(of(w, 'burnt_hand').length === 0, `${of(w, 'burnt_hand').length} burnt hands`); assert.ok(!t.scorching); w.physics.free(); }
});
test('whoever burns a hand leaves that thing alone until it has cooled', () => {
  const { w, t, p } = balcony(), keep = () => { t.temp = Math.max(t.temp, 200); }; w.shoot(t, 'left bolt', at(0, 0, -1)); keep(); w.run(0.1); assert.ok(t.scorching); p.wander = false; p.goUse(t, 'lean'); for (let i = 0; i < 600; i++) { keep(); w.run(0.1); }
  assert.ok(of(w, 'burnt_hand').length === 1, `${of(w, 'burnt_hand').length} burnt hands`); assert.ok(!p.goUse(t, 'lean')); assert.ok(!p.goUse(t, 'smoke')); assert.ok(p.goUse(t, 'look'), 'looking is safe'); p.leave();
  t.temp = 20; w.run(0.2); assert.ok(!t.scorching); assert.ok(p.goUse(t, 'lean'), 'it has cooled'); w.physics.free();
});
test('whoever has burnt a hand goes and does something else', () => {
  const w = lab(), hob = w.add('barbell', at(0, 0, 0)), chair = w.add('dining_chair', at(6, 0, 0)), p = who(w, 0, 1.4); w.run(0.3); p.wander = true; const keep = () => { hob.temp = 200; }; keep(); w.run(0.1); p.goUse(hob, 'exercise'); for (let i = 0; i < 900; i++) { keep(); p.recent = []; w.run(0.1); }
  assert.ok(of(w, 'burnt_hand').length === 1, `${of(w, 'burnt_hand').length} burnt hands`); assert.ok(of(w, 'uses').some(e => e.who === p && e.thing === chair)); w.physics.free();
});
test('others may still burn themselves on it, each only once', () => { const { w, t, p } = balcony(), o = who(w, t.pos.x + 1, t.pos.z - 0.5, { y: t.room.min.y, name: 'Basil Finch' }); for (let i = 0; i < 100; i++) { t.temp = 200; w.run(0.1); for (const q of [p, o]) if (!q.goal && !q.using) q.goUse(t, 'lean'); } const burnt = of(w, 'burnt_hand'); assert.ok(burnt.length === 2, `${burnt.length}`); assert.ok(burnt.some(e => e.who === p) && burnt.some(e => e.who === o)); w.physics.free(); });
test('whoever yelped at a bath that is too hot stays out of it until it has cooled', () => {
  const w = lab(), t = w.add('hot_tub', at(0, 0, 0)), p = who(w, 0, 3); w.run(0.3); for (let i = 0; i < 300; i++) { t.fluidTemp = 55; w.run(0.1); if (!p.goal && !p.using) p.goUse(t, 'relax'); } assert.ok(of(w, 'burnt_hand').length === 1, `${of(w, 'burnt_hand').length}`); t.fluidTemp = 36; assert.ok(p.goUse(t, 'relax')); w.physics.free();
});
test('a target who burns a hand on the thing they came for goes on with the evening', () => {
  const warm = c => c.evening.habits.findIndex(h => !['admire', 'look', 'warm', 'ride'].includes(h.steps[0].verb) && THINGS[c.placements[h.steps[0].thing].type].parts.some(p => ['steel', 'brass', 'wire'].includes(p.material)) && !THINGS[c.placements[h.steps[0].thing].type].bathes), c = seek(c => warm(c) >= 0), { world: w, target } = buildWorld(c), P = w.evening.programme, t = P.things[c.evening.habits[warm(c)].steps[0].thing];
  for (let i = 0; i < P.E.stops.length && !(P.stop.kind === 'habit' && P.stop.habit === warm(c)); i++) P.next(); let n = -1; for (let i = 0; i < 480 && !target.dead; i++) { t.temp = 120; w.run(0.5); if (n < 0 && of(w, 'burnt_hand').some(e => e.who === target)) n = w.events.length; }
  assert.ok(n > 0, `${t.type} was never touched`); const burns = new Map(); for (const e of of(w, 'burnt_hand')) if (e.cause === t.scorching) burns.set(e.who.name, (burns.get(e.who.name) ?? 0) + 1); assert.ok([...burns.values()].every(k => k === 1), JSON.stringify([...burns])); const after = new Set(w.events.slice(n).filter(e => e.kind === 'uses' && e.who === target).map(e => e.thing.type)); assert.ok(target.dead || after.size >= 3 && !after.has(t.type), [...after].join(' ')); w.physics.free();
});
test('a spark beside a full water heater does not boil it', () => { const w = lab(), t = w.add('water_heater', at(0, 3, 0)); w.run(0.3); w.embers.push({ at: at(0, t.pos.y - t.half.y, t.pos.z + t.half.z + 0.2), r: 0.7, heat: 260, left: 0.5, spark: true, cause: shot(w) }); w.run(14); assert.ok(!of(w, 'boiling').length && !of(w, 'pressure_burst').length, `${t.fluidTemp.toFixed(0)} degrees`); w.physics.free(); });
