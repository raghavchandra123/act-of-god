import test from 'node:test';
import assert from 'node:assert/strict';
import { deafness, drawn, ownPhone } from '../src/sim/lure.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { MUSIC } from '../src/sim/evening.js';
import { fresh, offers } from '../src/play/career.js';
import { doing as icon } from '../src/play/short.js';
import { at, gadget, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (w, kind) => w.events.filter(e => e.kind === kind), plain = { curious: 0.5, nervous: 0.3 }, wide = { min: at(-20, 0, -20), max: at(20, 9, 20) };
const add = (w, x, z, traits = {}, more = {}) => who(w, x, z, { ...more, traits: { ...plain, ...traits } }), until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); };
const same = (a, b, note = '') => assert.ok(a === b, `${note} ${a?.name ?? a} instead of ${b?.name ?? b}`), bullet = (w, hole) => w.emit('shot', { at: hole, part: 'wall', loud: 0.45, dir: { x: 0, y: -0.05, z: -1 } }), bang = (w, spot) => w.emit('explosion', { at: spot, loud: 1 });
const says = (d, p) => (d ? [d, ...(d.also ?? [])] : []).find(a => a.who === p) ?? null, find = (w, ok) => [...w.things.values()].find(ok), quirk = (c, id) => c.evening.quirks.some(q => q.id === id);
const hers = (done, name, seconds) => { const o = offers({ ...fresh(224529), money: 700, done }).find(q => makeContract(q.seed, { level: q.level }).target.name.startsWith(name)), b = buildWorld(makeContract(o.seed, { level: o.level })); b.world.run(seconds); return { ...b, w: b.world, t: b.target }; };

test('a moment after a flight somebody can be lured again, and comes warily', () => {
  const w = lab(wide), p = add(w, 0, 0), hole = at(3, 0, 12); bang(w, at(0, 0, -6)); assert.ok(until(w, 3, () => p.fleeing && p.path.length > 0)); assert.ok(!drawn(w, hole), 'nobody is lured in full flight');
  assert.ok(until(w, 6, () => !p.path.length)); const stood = w.time; w.run(0.2); assert.equal(p.reaction?.kind, 'suspect'); assert.notEqual(icon(p), 'run'); assert.ok(until(w, 3, () => drawn(w, hole))); assert.ok(w.time - stood < 1.9, `deaf for ${w.time - stood} s`);
  const d = drawn(w, hole); same(d.who, p); assert.equal(d.mood, 'wary'); bullet(w, hole); assert.ok(until(w, 12, () => p.reaction?.kind === 'inspect')); assert.ok(flat(p.pos, d.to) < 0.4); assert.equal(p.alert, 2);
});
test('a second danger puts them to flight again as soon as they stand', () => {
  const w = lab(wide), p = add(w, 0, 0); bang(w, at(0, 0, -6)); until(w, 6, () => p.path.length > 0); until(w, 6, () => !p.path.length); w.run(1.7); assert.ok(!p.fleeing); bang(w, at(p.pos.x, 0, p.pos.z + 4)); assert.ok(until(w, 3, () => p.fleeing && p.path.length > 0)); assert.equal(of(w, 'flees').length, 2);
});
test('a flight right through the hotel leaves them just as wary as a short one', () => {
  const w = lab({ min: at(-60, 0, -5), max: at(60, 9, 5) }), p = add(w, -58, 0), hole = at(56, 0, 0); p.flee(at(-59, 0, 0), bang(w, at(-59, 0, 0))); p.goTo(at(55, 0, 0), { run: true, why: p.fleeing.cause }); p.fleeing.to = at(55, 0, 0); assert.ok(until(w, 60, () => !p.path.length)); w.run(1.7); assert.ok(!p.fleeing); assert.equal(p.alert, 1); assert.equal(drawn(w, hole)?.mood, 'wary');
});
const twoRooms = () => { const w = lab(), p = add(w, 5, -4); w.addRoom({ id: 'next', min: at(14, 0, -14), max: at(42, 9, 14) }); w.link('lab', 'next', at(14, 0, 0), { width: 2 }); w.run(0.3); return { w, p }; };
test('a second shot while they are still on the way turns them to the new hole', () => {
  for (const wait of [0.4, 1.5, 2.8, 3.2]) { const { w, p } = twoRooms(), hole = at(4, 0, 0); bullet(w, at(0, 0, -8)); w.run(wait); const d = drawn(w, hole); same(d?.who, p, `${wait} s`); assert.equal(d.mood, 'wary'); bullet(w, hole); assert.ok(until(w, 14, () => p.lure?.phase === 'look'), `${wait} s: the shot is lost`); assert.ok(flat(p.pos, d.to) < 0.4, `${wait} s: ${flat(p.pos, d.to)} m off`); }
});
test('a third shot while they are still on the way to the second alarms them, and they leave', () => {
  for (const wait of [0.4, 2.8, 3.2, 3.8]) { const { w, p } = twoRooms(); bullet(w, at(0, 0, -8)); until(w, 14, () => p.lure?.phase === 'look'); assert.ok(until(w, 9, () => !p.lure)); bullet(w, at(3, 0, -2)); w.run(wait); const hole = at(1, 0, -5), d = drawn(w, hole); assert.equal(d?.mood, 'afraid', `${wait} s`); bullet(w, hole); assert.equal(of(w, 'alarmed').length, 1); assert.ok(until(w, 15, () => p.room.id === 'next'), `${wait} s: the alarm is lost`); assert.ok(until(w, 9, () => !p.path.length) && flat(p.pos, d.to) < 0.4); }
});
test('after an alarm they come once more before the next shot drives them off again, and never run from two shots in a row', () => {
  const w = lab(wide), p = add(w, 3, 0), near = () => at(p.pos.x + 2, 0, p.pos.z), moods = []; for (let i = 0; i < 8; i++) { let d = null; assert.ok(until(w, 20, () => (d = drawn(w, near()))), `shot ${i + 1}: nobody comes for 20 s`); same(d.who, p); moods.push(d.mood); bullet(w, near()); w.run(3); }
  const runs = moods.map(m => m === 'afraid'); assert.ok(runs.filter(Boolean).length >= 2, moods.join(' ')); assert.ok(runs.every((r, i) => !r || !runs[i + 1]), moods.join(' '));
});
test('the ring at the portrait is full while they run, closes evenly and is gone when they listen again', () => {
  const w = lab(wide), p = add(w, 3, 0); assert.equal(deafness(w, p), 0); p.flee(at(0, 0, 0), bang(w, at(0, 0, 0))); assert.equal(deafness(w, p), 1); assert.ok(until(w, 20, () => !p.fleeing)); assert.equal(deafness(w, p), 0);
  const q = lab(wide), one = add(q, 3, 0); one.alert = 2; bullet(q, at(0, 0, 0)); q.run(0.1); let was = deafness(q, one); assert.ok(was > 0.9); while (was > 0) { q.run(0.5); const now = deafness(q, one); assert.ok(now < was && was - now < 0.2, `${was} then ${now}`); was = now; } assert.ok(drawn(q, { ...one.pos, x: one.pos.x + 1 }));
});
test('his own telephone is named exactly while its bell brings him, and the first one in the contract is his', () => {
  const cases = { plain: () => {}, 'cord cut': (w, o) => w.shoot(o, 'cord'), 'power off': (w, o) => { w.circuits.get(o.room.circuit).on = false; }, burning: (w, o) => { o.burning = { at: { ...o.pos }, cause: w.emit('ping', { at: o.pos }) }; }, gone: (w, o) => { o.gone = true; }, down: (w, o, p) => { p.down = 60; } };
  for (const [name, spoil] of Object.entries(cases)) { const w = lab(wide), p = add(w, -6, 0, { curious: 0.1, nervous: 0.05 }), o = w.add('telephone', at(4, 0, 0)); w.add('telephone', at(-9, 0, 5)).owner = add(w, 9, 9); o.owner = p; w.run(0.2); spoil(w, o, p); w.run(0.2); const says = ownPhone(w, p); w.shoot(o, 'bell'); same(says, until(w, 12, () => flat(p.pos, o.pos) < 1.5) ? o : null, name); }
  for (const done of [0, 1, 2]) for (const offer of offers({ ...fresh(224529), money: 700, done })) { const k = makeContract(offer.seed, { level: offer.level }), { world: w, target } = buildWorld(k); w.run(4); const o = ownPhone(w, target); assert.ok(o && o.owner === target); assert.ok([...w.things.values()].some(x => x.type === 'telephone' && x.owner === target && x.room.id === k.placements.find(q => q.type === 'telephone').room)); w.physics.free(); }
});
test('no other noise calls somebody away who has just heard a shot: they go where the scope showed and look', () => {
  for (const wait of [0.05, 0.3, 0.6, 1.5, 4]) { const w = lab(wide), p = add(w, 4, 0), hole = at(0, 0, 0); w.run(0.2); const d = drawn(w, hole); same(d?.who, p); bullet(w, hole); w.run(wait); w.emit('crash', { at: at(9, 0, 5), loud: 0.8 }); assert.ok(until(w, 8, () => p.lure?.phase === 'look' && !p.path.length), `${wait} s: called away by ${p.goal?.why?.kind}`); w.run(1.5); assert.ok(p.lure && flat(p.pos, d.to) < 0.4, `${wait} s`); }
});
test('a machine that the player switched on earlier does not call them away either, but a later remote does', () => {
  const make = () => { const w = lab(wide), p = add(w, 4, 0), radio = w.add('gramophone', at(1, 0, 3)); w.run(0.2); return { w, p, radio }; }, one = make(), on = one.w.emit('gadget', { gadget: 'thumb', at: at(9, 0, 5), loud: 0 }); one.w.run(1); const d = drawn(one.w, at(0, 0, 0)); same(d?.who, one.p); bullet(one.w, at(0, 0, 0)); one.w.run(0.3); one.w.emit('arcs', { at: at(9, 0, 5), loud: 0.6, cause: on }); assert.ok(until(one.w, 8, () => one.p.lure?.phase === 'look' && !one.p.path.length)); assert.ok(flat(one.p.pos, d.to) < 0.4);
  const { w, p, radio } = make(); bullet(w, at(0, 0, 0)); assert.ok(until(w, 8, () => p.lure?.phase === 'look' && !p.path.length)); const next = says(drawn(w, radio.pos, { gadget: 'thumb', thing: radio }), p); gadget(w, 'thumb', { at: { ...radio.pos }, thing: radio }); assert.ok(next?.to, 'the scope does not show it'); assert.ok(until(w, 8, () => !p.path.length && flat(p.pos, next.to) < 0.4), 'the later remote does nothing');
});
test('in smoke or gas with no way out nobody runs up and down', () => {
  for (const kind of ['smoke', 'gas']) { const w = lab({ min: at(-6, 0, -6), max: at(6, 4, 6) }), p = add(w, 0, 0), r = p.room; r.smokeBy = w.emit('ignite', { at: at(5, 0, 5), loud: 0.1 }); for (let i = 0; i < 25; i++) { r.air[kind] = r.volume * 0.06; w.run(1); } assert.ok(!p.dead); assert.ok(of(w, 'flees').length <= 3, `${kind}: ${of(w, 'flees').length} flights in 25 s`); }
});
test('Farid answers again two seconds after he has run into the next room', () => {
  const { w, t } = hers(1, 'Farid', 11.5); bang(w, at(t.pos.x - 3, t.pos.y, t.pos.z)); assert.ok(until(w, 3, () => t.fleeing && t.path.length > 0)); assert.ok(until(w, 12, () => !t.path.length)); w.run(2); assert.ok(!t.fleeing);
  const o = t.room, holes = [2, 3, 4].flatMap(r => [...Array(8).keys()].map(i => at(t.pos.x + Math.sin(i * Math.PI / 4) * r, o.min.y, t.pos.z + Math.cos(i * Math.PI / 4) * r))).filter(q => w.roomAt(q) === o); assert.ok(holes.some(q => says(drawn(w, q), t)?.to), 'no hole draws him'); w.physics.free();
});

const comes = (w, t, thing, how, part) => {
  const n = w.events.length, d = says(drawn(w, thing.pos, { thing, part, dir: { x: 0, y: -0.05, z: -1 } }), t), note = `${thing.type} ${flat(thing.pos, t.pos).toFixed(0)} m away`; assert.equal(w.events.length, n); assert.equal(d?.mood, 'curious', note); assert.ok(d.to, note);
  w.shoot(thing, part, { x: 0, y: -0.05, z: -1 }); assert.ok(until(w, 90, () => t.using?.thing === thing && t.using.verb === how), `${note}: never there`); assert.ok(flat(t.pos, d.to) < 0.4, `${note}: ${flat(t.pos, d.to)} m off`);
};
const some = (what, ok, ready) => {
  for (let seed = 1; seed < 400; seed++) { const c = makeContract(seed * 7919, { level: 1 }); if (!ok(c)) continue; const b = buildWorld(c), w = b.world, found = ready(w, b.target, b); if (found) return { ...b, w, t: b.target, ...found }; w.physics.free(); } assert.fail(`no evening with ${what}`);
};
test('whoever cannot resist a cork hears it at the other end of the hotel, and the scope says so', () => {
  const { w, t, bottle } = some('a cork more than 40 m away', c => quirk(c, 'cork') && !['jumpy', 'walker', 'creditor', 'mess'].some(q => quirk(c, q)), (w, t) => { const bottle = find(w, x => x.type === 'champagne_bottle'); return bottle && until(w, 30, () => flat(bottle.pos, t.pos) > 40 && t.able && !t.path.length && !t.onStairs && !t.using?.thing.ride) && { bottle }; });
  assert.ok(!says(drawn(w, bottle.pos, { thing: bottle, part: 'bottle' }), t)?.to, 'a smashed bottle does not pop'); comes(w, t, bottle, 'drink', 'cork'); w.physics.free();
});
for (const [id, how] of [['cork', 'drink'], ['music', 'dance']]) test(`whoever has the habit "${id}" is shown on the way, and gets there`, () => {
  let n = 0; for (let seed = 1; n < 3; seed++) {
    const c = makeContract(seed * 7919, { level: 1 }); if (!quirk(c, id) || ['jumpy', 'walker', 'creditor', 'mess'].some(q => quirk(c, q))) continue; const { world: w, target: t } = buildWorld(c); w.run(4); if (!until(w, 20, () => !t.path.length && t.able && !t.onStairs && t.using?.verb !== 'ride')) { w.physics.free(); continue; }
    const things = [...w.things.values()].filter(x => (id === 'cork' ? x.type === 'champagne_bottle' : MUSIC.includes(x.type))).sort((a, b) => flat(b.pos, t.pos) - flat(a.pos, t.pos)), sure = things.flatMap(x => Object.keys(x.parts).filter(k => says(drawn(w, x.pos, { thing: x, part: k, dir: { x: 0, y: -0.05, z: -1 } }), t)?.to).map(k => [x, k])); assert.ok(sure.length, `evening ${seed}: nothing brings ${t.name}`); comes(w, t, sure[0][0], how, sure[0][1]); w.physics.free(); n++;
  }
});
test('no place is promised to somebody whose treasure the shot sets on fire: they come, find a fire and run', () => {
  const { world: w, target: t } = buildWorld(makeContract(17 * 7919, { level: 1 })); w.run(20); const own = w.evening.programme.things[w.evening.programme.quirk('treasure').thing], dir = { x: 0, y: -0.05, z: -1 }; assert.equal(own.type, 'incense_burner'); const d = says(drawn(w, own.pos, { thing: own, part: 'incense', dir }), t); assert.equal(d?.mood, 'unsure'); assert.ok(!d.to);
  w.shoot(own, 'incense', dir); assert.ok(until(w, 40, () => t.fleeing)); assert.ok(of(w, 'ignite').some(e => e.thing === own)); w.physics.free();
});
test('someone who cannot bear a mess gets a question mark when something beside them would break', () => {
  for (let seed = 1; ; seed++) { const c = makeContract(seed * 7919, { level: 1 }); if (!quirk(c, 'mess') || quirk(c, 'jumpy')) continue; const { world: w, target: t } = buildWorld(c); w.run(6); const bottle = w.add('champagne_bottle', at(t.pos.x + 5, t.room.min.y, t.pos.z)); if (bottle.room !== t.room) { w.physics.free(); continue; } w.run(0.2); assert.equal(says(drawn(w, bottle.pos, { thing: bottle, part: 'bottle' }), t)?.mood, 'unsure'); w.physics.free(); return; }
});
test('a jumpy guard beside the target backs away from a whistler and is marked as running, and the target comes', () => {
  const wall = (w, p, t) => { const r = p.room; return [at(r.min.x, r.min.y + 1.5, p.pos.z), at(r.max.x, r.min.y + 1.5, p.pos.z), at(p.pos.x, r.min.y + 1.5, r.min.z)].filter(q => flat(q, p.pos) < 5 && flat(q, t.pos) < 8 && flat(q, p.pos) < flat(q, t.pos) && !w.people.some(o => o !== p && o !== t && !o.dead && flat(o.pos, q) < flat(t.pos, q) + 0.5)).sort((a, b) => flat(a, p.pos) - flat(b, p.pos))[0]; };
  const { w, t, guard, hole } = some('a jumpy guard beside the target', c => !['jumpy', 'walker', 'stolid'].some(q => quirk(c, q)) && c.staff.some(p => p.name === c.evening.escort?.name && p.traits.nervous > 0.7), (w, t, { staff }) => { const guard = staff.find(p => p.name === w.evening.programme.E.escort.name); let hole = null; return until(w, 60, () => w.time > 5 && guard.able && t.able && !guard.path.length && !t.path.length && !t.onStairs && guard.room === t.room && !t.room.outdoors && flat(guard.pos, t.pos) < 5 && (hole = wall(w, guard, t))) && { guard, hole }; });
  const dir = { x: 0, y: 0, z: -1 }, d = drawn(w, hole, { gadget: 'whistler', dir }), run = d.also?.find(a => a.who === guard); same(d.who, t); assert.equal(d.mood, 'curious'); assert.equal(run?.mood, 'afraid'); assert.ok(flat(run.to, hole) > flat(guard.pos, hole)); gadget(w, 'whistler', { at: hole }); assert.ok(until(w, 12, () => flat(d.who.pos, d.to) < 0.4)); w.physics.free();
});
