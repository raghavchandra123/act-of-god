import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { check, fire } from '../src/sim/gadgets.js';
import { evening, HOTELS } from './hotels.js';
import { buildWorld } from '../src/sim/contract.js';
import { climb } from '../src/sim/nav.js';
import { dangers } from '../src/sim/dangers.js';
import { does } from '../src/play/plan.js';
import { wields } from '../src/play/short.js';
import { registerHooks } from 'node:module';
import { at, lab, who, hotel, doing, kinds, mine, story, gadget } from './bench.js';

registerHooks({ load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context) }); const { SHEETS, along, outline } = await import('../src/world/effects/ice.js');

const aim = (t, o = {}) => ({ thing: t, part: t.def.parts.at(-1).name, at: { x: t.pos.x, y: t.pos.y + t.half.y * 0.9, z: t.pos.z }, dir: at(0.05, 0, -1), ...o }), on = p => ({ thing: null, who: p, at: { x: p.pos.x, y: p.pos.y + 1.3, z: p.pos.z }, dir: at(0, 0, -1) });
const until = (w, ok, s = 30) => { for (let i = 0; i < s * 10 && !ok(); i++) w.run(0.1); return ok(); }, had = (w, kind, t) => w.events.some(e => e.kind === kind && (!t || e.thing === t)), says = (w, id, h) => wields(w, id, h).text;
const BATHS = [['plunge_pool', 'bathe'], ['hot_tub', 'bathe'], ['mud_bath', 'relax'], ['flotation_tank', 'relax'], ['bathtub', 'relax']];
const bath = (type, verb) => { const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 3, 2); assert.ok(doing(w, p, t, verb, 12), `${type}: nobody got in`); w.run(2); return { w, t, p }; };

for (const [type, verb] of BATHS) test(`frost: whoever bathes in the ${type} is held by the ice, and freezes to death if nobody comes`, () => {
  for (const spot of [(t, p) => aim(t), (t, p) => on(p)]) {
    const { w, t, p } = bath(type, verb), h = spot(t, p); assert.equal(says(w, 'frost', h), 'Freezes them in'); gadget(w, 'frost', h); assert.equal(p.trapped?.thing.type, type); assert.equal(w.puddles.length, 0, 'no ice under the tub'); w.run(15); assert.ok(!p.dead && p.trapped, 'too soon');
    assert.ok(until(w, () => p.dead, 12)); assert.equal(p.dead.how, 'frozen'); assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /froze solid/); w.physics.free();
  }
});
test('frost: an engineer who hears them in time gets them out, and the ice is gone', () => {
  const { w, t, p } = bath('plunge_pool', 'bathe'), e = who(w, 4, 0, { role: 'engineer', name: 'Bea Holt' }); gadget(w, 'frost', aim(t)); assert.ok(until(w, () => !p.trapped, 21), kinds(w).join(' ')); assert.ok(!p.dead); assert.ok(w.events.some(o => o.kind === 'freed' && o.who === p && o.by === e)); assert.ok(!t.set); w.run(40); assert.ok(!p.dead); w.physics.free();
});
test('frost: a pool with nobody in it freezes over, takes nobody in until it has thawed, and is water again afterwards', () => {
  for (const [type, verb] of BATHS.slice(0, 4)) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 3, 2); w.run(0.3); assert.equal(says(w, 'frost', aim(t)), 'Freezes over', type); gadget(w, 'frost', aim(t)); assert.ok(!doing(w, p, t, verb, 6), `${type}: they got into the ice`); assert.ok(until(w, () => had(w, 'thawed', t), 40), type); assert.ok(w.time > 24); p.leave(); assert.ok(doing(w, p, t, verb, 12), `${type}: still shut`); w.run(3); assert.ok(p.able && !p.trapped, type); w.physics.free();
  }
});
test('frost: there is a sheet to draw for every basin that freezes over, and it lies inside the basin', () => {
  let n = 0; for (const type of Object.keys(THINGS)) { if (!THINGS[type].holds?.open && !THINGS[type].bathes) continue; const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.2); gadget(w, 'frost', aim(t)); if (t.set?.kind === 'frosted') { n++; const pts = outline(SHEETS[type]); assert.ok(pts.every(([x, z]) => Math.abs(x) < t.half.x && Math.abs(z) < t.half.z), type); assert.ok(Math.max(...pts.map(p => p[0])) > t.half.x * 0.75, `${type} is not covered`); } w.physics.free(); } assert.ok(n >= 5, String(n)); assert.ok(SHEETS.bathtub); const row = along(outline(SHEETS.plunge_pool), 60), steps = row.map(([x, z], i) => Math.hypot(row[(i + 1) % 60][0] - x, row[(i + 1) % 60][1] - z)); assert.ok(Math.max(...steps) < 1.2 * 2 * (2.42 + 1.18) / 60, 'crystals all along the rim');
});
test('signs: nobody goes under or bakes in a basin of ice, so no sign says so until it has melted', () => {
  for (const [type, verb] of BATHS.slice(0, 4)) for (const full of [false, true]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 3, 2), marks = () => dangers(w).filter(d => d.use === t && d.kind !== 'shock').map(d => `${d.kind} ${d.part} ${d.armed}`).join(); w.run(0.3); const was = marks(); assert.ok(was, type); if (full) assert.ok(doing(w, p, t, verb, 12)); gadget(w, 'frost', aim(t)); w.run(0.5); assert.equal(marks(), '', type); w.run(36); if (!full) assert.equal(marks(), was, type); w.physics.free();
  }
});
test('signs: the lamp of a frozen pool still kills whoever is in it, as its sign says', () => {
  const w = lab(), t = w.add('plunge_pool', at(0, 0, 0)), p = who(w, 3, 2, { target: true }); w.run(0.3); assert.ok(doing(w, p, t, 'bathe', 12)); gadget(w, 'frost', aim(t)); w.run(0.5); assert.ok(dangers(w).some(d => d.use === t && d.kind === 'shock' && d.live)); w.shoot(t, 'lamp'); w.run(0.5); assert.equal(p.dead?.how, 'electrocuted'); w.physics.free();
});
test('signs: with the remote in hand the engine that it starts is marked, and no longer once it runs', () => {
  const w = lab({ outdoors: true }), t = w.add('snow_groomer', at(0, 0.01, 0)), mark = () => dangers(w).find(d => d.thing === t && d.part === 'ignition'); w.run(0.3); assert.ok(mark() && does(w, mark(), 'thumb')); gadget(w, 'thumb', aim(t)); w.run(0.2); assert.ok(!mark()); w.physics.free();
});
test('frost: ice that melts in time lets them climb out alive', () => { const { w, t, p } = bath('hot_tub', 'bathe'); gadget(w, 'frost', aim(t)); w.run(5); t.set = null; t.jammed = t.shut = false; w.run(1); assert.ok(!p.trapped && !p.dead); p.goTo(at(6, 0, 6)); assert.ok(until(w, () => Math.hypot(p.pos.x - 6, p.pos.z - 6) < 1, 15), 'they never got out'); w.run(30); assert.ok(!p.dead); w.physics.free(); });
test('frost: an overheated hot tub is cold once it is ice, so nobody is scalded in it', () => { const { w, t, p } = bath('hot_tub', 'bathe'); t.runaway = true; t.fluidTemp = 44; gadget(w, 'frost', aim(t)); assert.ok(until(w, () => p.dead, 25)); assert.equal(p.dead.how, 'frozen'); w.physics.free(); });
test('frost: hot oil takes it for water and erupts, cold oil does not', () => {
  const w = lab(), t = w.add('deep_fryer', at(0, 0, 0)), p = who(w, 0, 1.1); w.run(0.3); assert.equal(says(w, 'frost', aim(t)), 'Erupts'); gadget(w, 'frost', aim(t)); w.run(0.5); const e = w.events.find(e => e.kind === 'eruption'); assert.ok(e && mine(w, e)); assert.ok(p.dead || p.down > 0 || p.fleeing); w.physics.free();
  const v = lab(), c = v.add('deep_fryer', at(0, 0, 0), { on: false }); c.fluidTemp = 20; v.run(0.3); assert.notEqual(says(v, 'frost', aim(c)), 'Erupts'); gadget(v, 'frost', aim(c)); v.run(2); assert.ok(!had(v, 'eruption')); v.physics.free();
});
test('frost: it is cold and not wet, so a machine runs on with ice on it', () => {
  for (const type of ['jukebox', 'treadmill', 'shoe_polisher', 'popcorn_machine'].filter(t => THINGS[t])) { const w = lab(), t = w.add(type, at(0, 0, 0), { on: true }); w.run(0.3); const h = aim(t); assert.equal(says(w, 'frost', h), 'Leaves ice', type); gadget(w, 'frost', h); w.run(1); assert.ok(!had(w, 'short') && !had(w, 'soaked') && !(t.wet > 0) && t.on, `${type}: ${kinds(w).join(' ')}`); assert.ok(w.puddles.some(q => q.frozen), type); w.physics.free(); }
});
test('frost: it promises for every object what then happens', () => {
  const MEANS = { 'Freezes over': (w, t) => !!t.set, Erupts: w => had(w, 'eruption') }, seen = new Set();
  for (const type of Object.keys(THINGS)) { const w = lab({ outdoors: ['terrace', 'lake', 'station'].includes(THINGS[type].area) }), t = w.add(type, at(0, THINGS[type].mount === 'ceiling' ? 4 : 0.01, 0)); w.run(0.3); if (t.gone) continue; const h = aim(t), text = says(w, 'frost', h); gadget(w, 'frost', h); w.run(0.3); for (const [k, ok] of Object.entries(MEANS)) assert.ok(text === k ? ok(w, t) : !ok(w, t) || ['Goes out', 'Bursts', 'Erupts'].includes(text), `${type}: "${text}", ${k} ${ok(w, t)}`); seen.add(text); w.physics.free(); }
  assert.ok(Object.keys(MEANS).every(k => seen.has(k)), [...seen].join(', '));
});

const flights = w => w.links.filter(l => l.end?.top);
test('tripwire: it is measured from the step under it, all the way up and on the landing', () => {
  const w = hotel(); assert.ok(flights(w).length >= 3); for (const l of flights(w)) for (const k of [0.1, 0.3, 0.5, 0.7, 0.9, 1]) {
    const z = k === 1 ? l.end.top + Math.sign(l.end.z - l.at.z) * 0.5 : l.at.z + (l.end.top - l.at.z) * k, line = up => { const y = climb(l, z) + up; return { wall: true, thing: null, at: at(l.at.x - 0.7, y, z), to: { wall: true, thing: null, at: at(l.at.x + 0.7, y, z) } }; };
    assert.ok(check(w, 'winch', line(0.3)).ok, `${k} of the way up: ${check(w, 'winch', line(0.3)).why}`); assert.match(check(w, 'winch', line(2.1)).why ?? '', /^Too high/, `${k} of the way up`);
  } w.physics.free();
});
test('tripwire: on an even floor it is still too high above a head', () => { const w = lab(), line = y => ({ wall: true, thing: null, at: at(-2, y, 0), to: { wall: true, thing: null, at: at(2, y, 0) } }); assert.ok(check(w, 'winch', line(0.3)).ok); assert.ok(!check(w, 'winch', line(2)).ok); w.physics.free(); });
test('tripwire: strung across the top step it sends them down the stairs', () => {
  const w = hotel(), l = flights(w).find(l => l.b.id === 'suite_e' || l.a.id === 'suite_e'), z = l.end.top - Math.sign(l.end.top - l.at.z) * 0.15, y = climb(l, z) + 0.3, p = who(w, l.at.x, l.at.z + 1.5); gadget(w, 'winch', { wall: true, thing: null, at: at(l.at.x - 0.7, y, z), to: { wall: true, thing: null, at: at(l.at.x + 0.7, y, z) } });
  const r = w.rooms.get('suite_e'); p.goTo(at((r.min.x + r.max.x) / 2, r.min.y, -6)); assert.ok(until(w, () => p.onStairs, 9), 'they never took the stairs'); assert.ok(until(w, () => had(w, 'trips'), 25)); assert.ok(until(w, () => p.dead || p.pos.y < 0.5, 5), `at ${p.pos.y}`); w.physics.free();
});

const hang = (type, y) => { const w = lab({ outdoors: false }), t = w.add(type, at(0, y, 0)); w.run(0.3); return { w, t }; };
const HUNG = Object.keys(THINGS).filter(type => { if (!['ceiling', 'cable'].includes(THINGS[type].mount)) return false; const { w, t } = hang(type, THINGS[type].mount === 'cable' ? 0.01 : 4); w.jolt(t, at(0, 0, -1), 0.2, null); const yes = w.swaying.has(t); w.physics.free(); return yes; });
test('air shell: whatever hangs on a rope or a chain swings, says so beforehand, and comes to rest where it hung', () => {
  assert.ok(HUNG.length >= 8, HUNG.join(' ')); for (const type of HUNG) {
    const { w, t } = hang(type, THINGS[type].mount === 'cable' ? 0.01 : 4), was = { ...t.pos }, h = aim(t, { at: { ...t.pos } }), said = wields(w, 'gust', h); assert.equal(said.text, 'Swings about', type); assert.equal(said.full, '', type); gadget(w, 'gust', h); assert.ok(had(w, 'swings', t), type);
    let far = 0; for (let i = 0; i < 90; i++) { w.step(); far = Math.max(far, Math.abs(t.turn?.x ?? 0) * 2); } assert.ok(far > 0.01, `${type} leans ${far}`); w.run(20); assert.ok(t.fixed && Math.hypot(t.pos.x - was.x, t.pos.y - was.y, t.pos.z - was.z) < 0.01, type); w.physics.free();
  }
});
test('air shell: a swinging carcass knocks over whoever is in its arc and nobody beside it', () => {
  const { w, t } = hang('hanging_carcass', 1.0), p = who(w, 0, -0.95), beside = who(w, 1.2, 0), h = aim(t, { at: { ...t.pos, y: t.pos.y + 0.9, z: t.pos.z + 1.3 } }); w.run(0.2); assert.equal(says(w, 'gust', h), 'Swings into them'); gadget(w, 'gust', h); w.run(1.5); const e = w.events.find(e => e.kind === 'swings_into'); assert.ok(e?.who === p && mine(w, e), kinds(w).join(' ')); assert.ok(p.down > 0 || p.dead); assert.ok(beside.able); w.physics.free();
});
test('air shell: what swings over their heads touches nobody', () => { const { w, t } = hang('hanging_carcass', 2.3), p = who(w, 0, -0.5), h = aim(t, { at: { ...t.pos, y: t.pos.y + 0.7 } }); assert.equal(says(w, 'gust', h), 'Swings about'); gadget(w, 'gust', h); w.run(4); assert.ok(p.able && !had(w, 'swings_into')); w.physics.free(); });
test('air shell: in the kitchens of the hotel the carcass swings over everybody, and the scope says no more than that', () => {
  let n = 0; for (let i = 0; i < HOTELS && n < 3; i++) {
    const { world: w } = buildWorld(evening(i, 1)), t = [...w.things.values()].find(t => t.type === 'hanging_carcass' && t.room.id === 'kitchen'); if (!t) { w.physics.free(); continue; }
    n++; w.run(0.2); const under = w.people.filter(p => !p.dead).slice(0, 5); under.forEach((p, k) => { p.leave?.(); p.path = []; p.room = t.room; p.pos = { x: t.pos.x, y: t.room.min.y, z: t.pos.z + (k - 2) * 0.5 }; p.freeze = 9; }); const h = aim(t, { at: { ...t.pos, z: t.pos.z + t.half.z } });
    assert.equal(says(w, 'gust', h), 'Swings about', String(i)); gadget(w, 'gust', h); w.run(4); assert.ok(had(w, 'swings', t)); assert.ok(!had(w, 'swings_into'), String(i)); w.physics.free();
  }
  assert.equal(n, 3);
});
test('air shell: whoever stands higher, on the stairs beside it, is in the arc by the same rule', () => {
  const { w, t } = hang('hanging_carcass', 2.3), p = who(w, 0, -0.95), h = aim(t, { at: { ...t.pos, z: t.pos.z + 1.2 } }); w.run(0.2); assert.equal(says(w, 'gust', h), 'Swings about'); p.pos = { ...p.pos, y: 1.4 }; p.onStairs = true; assert.equal(says(w, 'gust', h), 'Swings into them'); w.physics.free();
});
test('air shell: the heavier it is, the less it swings', () => { const lean = type => { const { w, t } = hang(type, 5); gadget(w, 'gust', aim(t, { at: { ...t.pos } })); let far = 0; for (let i = 0; i < 90; i++) { w.step(); far = Math.max(far, Math.abs(t.turn?.x ?? 0) * 2); } w.physics.free(); return far; }, [bag, beef, light] = ['sandbag', 'hanging_carcass', 'chandelier'].map(lean); assert.ok(bag > beef && beef > light && beef > 0.25, [bag, beef, light].join(' ')); });
test('air shell: what still hangs by one of two chains is pushed too', () => { const { w, t } = hang('double_chandelier', 5); w.shoot(t, 'left chain'); w.run(12); const was = { ...t.pos }; assert.equal(says(w, 'gust', aim(t, { at: { ...t.pos } })), 'Swings about'); gadget(w, 'gust', aim(t, { at: { ...t.pos } })); let far = 0; for (let i = 0; i < 120; i++) { w.step(); far = Math.max(far, Math.hypot(t.pos.x - was.x, t.pos.z - was.z)); } assert.ok(far > 0.1, String(far)); assert.ok(t.joint); w.physics.free(); });

test('thumb: an ignition is a switch, once', () => {
  let n = 0; for (const [type, d] of Object.entries(THINGS)) if (d.parts.some(p => p.role === 'clutch')) {
    n++; const w = lab({ outdoors: true }), t = w.add(type, at(6, 0.01, 0)); w.run(0.3); const h = aim(t), x = t.pos.x; assert.equal(says(w, 'thumb', h), 'Drives off', type); gadget(w, 'thumb', h); assert.ok(had(w, 'sets_off', t)); assert.ok(!Object.values(t.parts).some(p => p.broken), 'no hole'); w.run(4); assert.ok(Math.abs(t.pos.x - x) > 1, type); assert.ok(!fire(w, 'thumb', h).ok, 'it runs already'); w.physics.free();
  } assert.ok(n);
});
test('thumb: the label of a running machine says what becomes of whoever uses it', () => {
  const MEANS = { 'Grabs clothing': p => p.dead?.how === 'caught in the machinery', 'Throws them off': p => p.world.events.some(e => e.kind === 'thrown' && e.who === p) }, seen = new Set();
  for (const [type, d] of Object.entries(THINGS)) if (d.grabs && !d.bathes) {
    const w = lab(), t = w.add(type, at(0, d.mount === 'ceiling' ? 3 : 0, 0), { on: true }), p = who(w, 3, 0, { role: 'chef' }), verb = d.draws.find(v => !['look', 'admire', 'repair', 'clean'].includes(v)); w.run(0.3); const h = aim(t), text = says(w, 'thumb', h); gadget(w, 'thumb', h); w.run(0.5); if (d.mount !== 'ceiling') { p.goUse(t, verb); until(w, () => p.dead || p.down > 0, 14); } for (const [k, ok] of Object.entries(MEANS)) assert.ok(text === k ? ok(p) : !ok(p) || text === 'Overheats', `${type}: "${text}", ${p.dead?.how ?? kinds(w).slice(-6)}`); seen.add(text); w.physics.free();
  } assert.ok(Object.keys(MEANS).every(k => seen.has(k)), [...seen].join(', '));
});
test('no animal comes to harm by a frost shell on water or oil, or by what an air shell sets swinging', () => {
  const HOME = { dog: ['dog_kennel', 'lead clip'], horses: ['sleigh', 'harness'], crows: ['bird_table', 'seed'] };
  for (const [kind, [from, part]] of Object.entries(HOME)) for (const [id, type] of [['frost', 'deep_fryer'], ['frost', 'hot_tub'], ['gust', 'hanging_carcass']]) {
    const w = lab({ outdoors: true, temp: 8, min: at(-30, 0, -30), max: at(30, 9, 30) }), home = w.add(from, at(-20, 0, -20)), t = w.add(type, at(0, id === 'gust' ? 0.8 : 0, 0)); w.run(0.2); w.shoot(home, part); const [a] = w.animals; w.run(1); a.pos = at(0, a.pos.y, t.half.z + 0.6); gadget(w, id, aim(t)); w.run(12); assert.ok(w.animals.includes(a), `${kind}, ${id} on ${type}`); assert.ok(!w.events.some(e => e.kind === 'death'), kind); w.physics.free();
  }
});
