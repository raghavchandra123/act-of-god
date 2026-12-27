import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { check, fire } from '../src/sim/gadgets.js';
import { SPECIALS, allowed } from '../src/sim/specials.js';
import { drawn } from '../src/sim/lure.js';
import { summons } from '../src/sim/quarrel.js';
import { Animal } from '../src/sim/animals.js';
import { effect, wields } from '../src/play/short.js';
import { at, doing, gadget, kinds, lab, story, who } from './bench.js';
import { twin } from './twin.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (w, kind) => w.events.filter(e => e.kind === kind), until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); };
const same = (a, b, note = '') => assert.ok(a === b, `${note} ${a?.name ?? a} instead of ${b?.name ?? b}`), refused = (w, id, hit, why) => assert.deepEqual(allowed(w, id, { ...hit, special: true }), { ok: false, why }), begins = (w, id, hit, why) => assert.deepEqual(SPECIALS[id].first(w, hit), why ? { ok: false, why } : { ok: true });
const kit = (w, id, n = 3) => { w.kit = { [id]: n }; return w; }, guest = (w, x, z, name = 'Ada Quill', traits = {}, more = {}) => who(w, x, z, { name, ...more, traits: { curious: 0.5, nervous: 0.3, ...traits } }), on = p => ({ who: p, at: { ...p.pos, y: p.pos.y + 1.2 } });
const special = (w, id, first, to) => gadget(w, id, { ...first, special: true, to }).event, floor = (x, z, y = 0) => ({ at: at(x, y, z) }), wide = { min: at(-30, 0, -30), max: at(30, 9, 30) };
const rooms = (...names) => { const w = new World({ seed: 5 }); names.forEach((id, i) => w.addRoom({ id, min: at(i * 8, 0, -8), max: at(i * 8 + 8, 5, 0) })); names.slice(1).forEach((id, i) => w.link(names[i], id, at(i * 8 + 8, 0, -4))); return w; };
const alight = (w, x, z) => { const t = w.add('banquet_table', at(x, 0, z)); w.run(0.2); w.ignite(t, w.emit('test')); w.run(1); assert.ok(t.burning); return t; };
const whole = (w, p, ...links) => { const web = w.web(p.dead.event), left = links.filter(k => !web.some(e => e.kind === k || e.gadget === k)); assert.deepEqual(left, [], web.map(e => e.gadget ?? e.kind).join(' ')); };
const whistled = (n, make, spot, seconds = 14) => twin(() => ({ w: kit(make(), 'whistler', n) }), ({ w }) => drawn(w, spot, { gadget: 'whistler' }), ({ w }) => gadget(w, 'whistler', { at: spot }), { seconds });

test('a better whistler is heard half as far again, and the marks on the screen say so', () => {
  const field = (x, traits) => () => { const w = lab(wide); guest(w, x, 0, 'Ada Quill', traits); w.run(0.2); return w; };
  for (const [x, traits] of [[12.5, {}], [16.5, {}], [20, { curious: 1 }], [16, { curious: 0.21 }]]) for (const n of [2, 3]) { const r = whistled(n, field(x, traits), at(0, 0, 0)), plain = whistled(1, field(x, traits), at(0, 0, 0)); if (x === 16) { assert.equal(r.said, null); assert.equal(r.reacted.length, 0); continue; } assert.equal(plain.said, null, `${x} m before`); assert.equal(plain.reacted.length, 0, `${x} m before`); assert.ok(r.said && r.place && r.reacted.length === 1, `${x} m ${r.verdict} ${r.off}`); }
  for (const x of [19, 40]) { const r = whistled(2, field(x - 20, {}), at(-20, 0, 0)); assert.equal(r.said, null, `${x} m`); assert.equal(r.reacted.length, 0, `${x} m`); }
});
test('a better whistler is heard through two open doors, an ordinary one only through one', () => {
  const make = shut => () => { const w = rooms('hall', 'bar', 'den'); w.links[1].open = !shut; guest(w, 6.5, -1.5); w.run(0.2); return w; }, spot = at(17, 0, -5.5);
  for (const [n, shut, comes] of [[1, false, false], [2, false, true], [2, true, false]]) { const r = whistled(n, make(shut), spot); assert.equal(!!r.said, comes, `${n} ${shut}`); assert.equal(r.reacted.length, +comes); if (comes) { assert.ok(r.place, `${r.off}`); assert.equal(r.p.room.id, 'den'); } }
});
test('a loose dog comes to a better whistler from further away', () => {
  for (const [n, comes] of [[1, false], [2, true]]) { const w = kit(lab({ ...wide, outdoors: true }), 'whistler', n); w.run(0.1); w.emit('animal_loose', { animal: 'dog', thing: w.add('floor_candle', at(-15, 0, 0)), loud: 0.2 }); const [a] = w.animals; assert.ok(a instanceof Animal); w.run(0.2); Object.assign(a, { pos: { ...a.pos, x: -15, z: 0 }, path: [], goal: null }); gadget(w, 'whistler', { at: at(15, 0, 0) }); assert.equal(of(w, 'called').length, +comes); }
});

test('a whistle meant for one person brings only that person, however far, and nobody else looks up', () => {
  for (const [x, z] of [[6, 2], [-26, -20]]) {
    const w = kit(lab(wide), 'whistler'), others = [guest(w, 3, 0, 'Bram Holt', { curious: 1 }), guest(w, -2, -2, 'Cleo Marsh', { nervous: 0.95 }), guest(w, 1, 4, 'Dora Lund', {}, { role: 'guard' })], p = guest(w, x, z); w.run(0.2); const from = others.map(q => ({ ...q.pos })), says = drawn(w, at(0, 0, 0), { gadget: 'whistler', first: on(p) }); same(says.who, p); assert.equal(says.also, undefined);
    const e = special(w, 'whistler', on(p), floor(0, 0)); assert.equal(w.events.at(-1).kind, 'lured'); assert.ok(until(w, 40, () => flat(p.pos, says.to) < 0.4), `${p.pos.x} ${p.pos.z}`); assert.deepEqual(of(w, 'lured').map(q => q.who.name), ['Ada Quill']); assert.equal(of(w, 'investigates').length + of(w, 'flees').length + of(w, 'startled').length, 0);
    others.forEach((q, i) => { assert.ok(flat(q.pos, from[i]) < 0.05, q.name); assert.equal(q.glance ?? q.reaction ?? null, null, q.name); }); assert.ok(w.chain(of(w, 'lured')[0]).includes(e));
  }
});
test('neither dogs nor horses hear a whistle meant for one person', () => {
  for (const animal of ['dog', 'horses']) { const w = kit(lab({ ...wide, outdoors: true }), 'whistler'), p = guest(w, 6, 0); w.run(0.1); w.emit('animal_loose', { animal, thing: w.add('floor_candle', at(-15, 0, 0)), loud: 0.2 }); const [a] = w.animals; w.run(0.2); Object.assign(a, { pos: { ...a.pos, x: -4, z: 0 }, path: [], goal: null }); special(w, 'whistler', on(p), floor(0, 0)); w.run(0.3); assert.equal(of(w, 'called').length + of(w, 'spooked').length, 0, animal); assert.ok(p.lure); }
});
test('a whistle meant for one person asks for the same curiosity and respects the same closed rooms', () => {
  const dull = kit(lab(), 'whistler'), p = guest(dull, 4, 0, 'Ada Quill', { curious: 0.1 }); dull.run(0.2); special(dull, 'whistler', on(p), floor(0, 0)); dull.run(3); assert.ok(flat(p.pos, at(4, 0, 0)) < 0.05, 'came at once'); special(dull, 'whistler', on(p), floor(0, 0)); assert.ok(until(dull, 9, () => flat(p.pos, at(0, 0, 0)) < 1.6), 'did not come the second time');
  const jumpy = kit(lab(), 'whistler'), q = guest(jumpy, 4, 0, 'Bea Holt', { nervous: 0.85 }); jumpy.run(0.2); special(jumpy, 'whistler', on(q), floor(0, 0)); jumpy.run(5); assert.ok(flat(q.pos, at(0, 0, 0)) > 5, `${q.pos.x}`);
  for (const burns of [false, true]) { const shut = kit(rooms('hall', 'kitchen'), 'whistler'), g = guest(shut, 6, -4); shut.run(0.2); if (burns) alight(shut, 15, -1); special(shut, 'whistler', on(g), floor(10, -7)); shut.run(4); assert.equal(g.room.id, burns ? 'hall' : 'kitchen'); }
});
test('a whistle for one person is refused unless a living person who can walk was picked first', () => {
  const w = kit(lab(), 'whistler'), c = w.add('floor_candle', at(0, 0, 0)), p = guest(w, 4, 0), dead = guest(w, 6, 0, 'Bram Holt'), down = guest(w, 8, 0, 'Cleo Marsh'); w.run(0.1); dead.die('fell', w.emit('fell', { who: dead })); down.down = 5;
  for (const first of [floor(1, 1), { thing: c, at: c.pos }, on(dead), on(down), { animal: 'dog', at: at(0, 0, 0) }]) { begins(w, 'whistler', first, 'Pick somebody first.'); refused(w, 'whistler', { ...first, to: floor(0, 0) }, 'Pick somebody first.'); } begins(w, 'whistler', on(p)); refused(w, 'whistler', on(p), 'Pick a second point.'); assert.ok(allowed(w, 'whistler', { ...on(p), special: true, to: floor(0, 0) }).ok);
  assert.ok(check(w, 'whistler', floor(1, 1)).ok); w.kit = { whistler: 2 }; refused(w, 'whistler', { ...on(p), to: floor(0, 0) }, 'Not bought yet.'); assert.ok(!kinds(w).includes('whistle'));
});

const HOSTED = [['hot_tub', 'bathe'], ['grand_piano', 'play'], ['leather_armchair', null], ['dinner_plate', 'eat'], ['jukebox', null]];
test('the front desk can call any guest to anything the target could be called to', () => {
  for (const [type] of HOSTED) {
    const run = whom => { const w = kit(lab(), 'page'), t = guest(w, -8, whom ? 3 : 0, 'Bram Holt', {}, { target: true }), p = guest(w, -8, whom ? 0 : 3), o = w.add(type, at(4, 0, 2)); w.run(0.2); const to = { thing: o, at: { ...o.pos } }, says = drawn(w, to.at, { gadget: 'page', thing: o, first: whom ? on(p) : null }); if (whom) special(w, 'page', on(p), to); else gadget(w, 'page', to); const q = whom ? p : t, other = whom ? t : p, was = { ...other.pos }; same(says?.who, q, type); assert.ok(until(w, 20, () => q.using?.thing === o), `${type} was not used`); assert.ok(flat(other.pos, was) < 0.05, `${type}: the other one moved too`); assert.deepEqual(of(w, 'paged').map(e => e.who), [q]); return [q.using.verb, w.time, q.pos, says.to]; };
    assert.deepEqual(run(true), run(false), type);
  }
});
test('the scope says what the chosen guest is called to do, not the target', () => {
  const w = kit(lab(), 'page'), t = w.add('humidor', at(0, 0, 0)), p = guest(w, 5, 0, 'Ada Quill', { smoker: true }), q = guest(w, -5, 0, 'Bram Holt', {}, { target: true }); w.run(0.2); const says = first => wields(w, 'page', { thing: t, at: { ...t.pos } }, first).text; assert.equal(says(null), 'Called to open'); assert.equal(says({ ...on(p), special: true }), 'Called to smoke'); assert.equal(says({ ...on(q), special: true }), 'Called to open');
});
test('the front desk calls the chosen guest to an empty place in another room, also after the target is gone', () => {
  const w = kit(rooms('hall', 'bar', 'den', 'attic'), 'page'), t = guest(w, 30, -7, 'Bram Holt', {}, { target: true }), p = guest(w, 4, -5); w.run(0.2); t.die('fell', w.emit('fell', { who: t })); const says = drawn(w, at(20, 0, -4), { gadget: 'page', first: on(p) }); same(says.who, p); const e = special(w, 'page', on(p), floor(20, -4)); assert.ok(until(w, 25, () => p.room.id === 'den' && !p.path.length)); assert.ok(flat(p.pos, says.to) < 0.3); assert.ok(w.chain(of(w, 'paged')[0]).includes(e));
});
test('the front desk calls nobody but guests, and only into a room', () => {
  const w = kit(lab(), 'page'), t = w.add('hot_tub', at(0, 0, 0)), p = guest(w, 4, 0), staff = ['cleaner', 'guard', 'engineer', 'chef'].map((role, i) => guest(w, 6 + i, 5, role, {}, { role })), dead = guest(w, 9, 0, 'Bram Holt'); w.run(0.1); dead.die('fell', w.emit('fell', { who: dead })); const to = { thing: t, at: t.pos };
  for (const q of staff) { begins(w, 'page', on(q), 'Only a guest would come.'); refused(w, 'page', { ...on(q), to }, 'Only a guest would come.'); } for (const first of [to, floor(1, 1), on(dead)]) { begins(w, 'page', first, 'Pick somebody first.'); refused(w, 'page', { ...first, to }, 'Pick somebody first.'); } begins(w, 'page', on(p)); refused(w, 'page', on(p), 'Pick a second point.'); refused(w, 'page', { ...on(p), to: floor(90, 0) }, 'Point at a room.'); assert.equal(of(w, 'paged').length, 0);
});
test('whoever is called away and dies there was called away in the report', () => {
  const w = kit(lab(), 'page'), p = guest(w, -6, 0), c = w.add('chandelier', at(4, 5, 0)); w.run(0.3); special(w, 'page', on(p), floor(4, 0)); assert.ok(until(w, 15, () => flat(p.pos, at(4, 0, 0)) < 0.3)); w.run(0.5); w.shoot(c, Object.values(c.parts).find(q => q.role === 'support').name); assert.ok(until(w, 6, () => p.dead)); whole(w, p, 'page', 'paged', 'shot', 'fall'); assert.match(story(w, p), /Ada Quill was called to the lab/);
  const v = kit(lab(), 'whistler'), q = guest(v, -6, 0, 'Ada Quill', { curious: 1 }); v.run(0.3); const { to } = drawn(v, at(4, 0, 0), { gadget: 'whistler', first: on(q) }), d = v.add('chandelier', at(to.x, 5, to.z)); v.run(0.1); special(v, 'whistler', on(q), floor(4, 0)); assert.ok(until(v, 15, () => flat(q.pos, to) < 0.3)); v.shoot(d, Object.values(d.parts).find(s => s.role === 'support').name); assert.ok(until(v, 6, () => q.dead)); whole(v, q, 'whistler', 'whistle', 'lured', 'shot', 'fall'); assert.match(story(v, q), /There was an odd noise/);
});

const feud = (w, a, b, x = -0.6) => { a.feelings.set(b, x); return b; };
test('a letter sends any guest after anybody, staff included, and never after the target by mistake', () => {
  for (const [role, target, feels] of [['guest', false, -0.4], ['cleaner', false, -0.4], ['chef', false, 0], ['guest', true, -0.4]]) {
    const w = kit(lab(), 'letter'), t = guest(w, 0, 9, 'Bram Holt', {}, { target: !target }), p = guest(w, -9, 0), b = guest(w, 6, 0, 'Cleo Marsh', {}, { role, target }); feud(w, p, b, feels); feud(w, p, t, -0.4); w.run(0.2); const says = drawn(w, on(b).at, { gadget: 'letter', first: on(p) }); same(says.who, p, role); const e = special(w, 'letter', on(p), on(b)); same(e.who, p);
    assert.ok(until(w, 20, () => flat(p.pos, b.pos) < 1.6), `${role} ${flat(p.pos, b.pos)}`); assert.ok(until(w, 6, () => (feels < -0.25 ? of(w, 'argument').length : p.freeze > 0)), role); assert.deepEqual(of(w, 'argument').map(q => [q.who, q.with, w.chain(q).includes(e)]), feels < -0.25 ? [[p, b, true]] : []); assert.ok(flat(t.pos, at(0, 0, 9)) < 0.1);
  }
});
test('a letter can send the target after somebody, and still works when the target is dead', () => {
  const w = kit(lab(), 'letter'), t = guest(w, -8, 0, 'Bram Holt', {}, { target: true }), b = guest(w, 6, 0, 'Cleo Marsh'), c = guest(w, -8, 6, 'Dora Lund'); feud(w, t, b, -0.4); feud(w, c, b, -0.4); w.run(0.2); special(w, 'letter', on(t), on(b)); assert.ok(until(w, 20, () => of(w, 'argument').some(e => e.who === t && e.with === b))); t.die('fell', w.emit('fell', { who: t })); w.run(3); special(w, 'letter', on(c), on(b)); assert.ok(until(w, 25, () => of(w, 'argument').some(e => e.who === c && e.with === b)));
});
test('a letter needs a guest who can read it and somebody else to go after', () => {
  const w = kit(lab(), 'letter'), p = guest(w, 0, 0), b = guest(w, 6, 0, 'Cleo Marsh'), c = guest(w, 0, 6, 'Dora Lund', {}, { role: 'cleaner' }), dead = guest(w, 9, 9, 'Bram Holt'); w.run(0.1); dead.die('fell', w.emit('fell', { who: dead }));
  refused(w, 'letter', { animal: 'dog', at: at(0, 0, 0), to: on(b) }, 'The dog cannot read.'); for (const first of [on(c), floor(-9, -9), on(dead)]) { begins(w, 'letter', first, 'Only a guest would read it.'); refused(w, 'letter', { ...first, to: on(b) }, 'Only a guest would read it.'); } begins(w, 'letter', on(p)); refused(w, 'letter', on(p), 'Pick a second point.'); for (const to of [floor(-9, 9), on(p), on(dead)]) refused(w, 'letter', { ...on(p), to }, 'Point at somebody else.'); assert.equal(of(w, 'letter').length, 0);
});
test('a guest who hates the other one enough fetches a weapon, as the screen says, and the report tells the whole story', () => {
  for (const target of [true, false]) {
    const w = kit(lab(), 'letter'), a = guest(w, -6, 0, 'Ada Quill', { nervous: 0, curious: 0 }), b = guest(w, 0, 0, 'Bo Drax', { nervous: 0, curious: 0 }, { target }), t = guest(w, 0, 11, 'Bram Holt', {}, { target: !target }), d = w.add('writing_desk', at(-6, 0, 0)), c = w.add('candelabra', at(-6, 0.9, 0)); a.pos = { x: -6, y: 0, z: d.half.z + 0.4 }; c.body.setTranslation({ x: -6, y: d.pos.y + d.half.y + c.half.y, z: d.half.z - c.half.z }, true); w.add('steel_worktop', at(1.2, 0, 0)); feud(w, a, b); b.idle = 60; w.run(0.2);
    const says = summons(w, on(b).at, on(a)); same(says?.who, a); same(says.blames, b); special(w, 'letter', on(a), on(b)); assert.ok(until(w, 14, () => b.dead)); assert.ok(!t.dead); whole(w, b, 'gadget', 'letter', 'argument', 'takes_weapon'); assert.match(story(w, b), /Ada Quill had been sent a letter/);
  }
});

const fed = (n, type, verb, use, more = {}) => { const w = kit(lab(), 'nightcap', n), p = guest(w, 1.4, 0, 'Ada Quill', {}, more), t = w.add(type, at(0, 0, 0)); w.run(0.2); const since = () => w.time - of(w, 'uses').find(e => e.who === p && e.verb === verb).time; use(w, t); p.goUse(t, verb); return { w, p, t, since }; };
const MEALS = [['wine_glass', 'drink'], ['dinner_plate', 'eat'], ['fondue_pot', 'eat'], ['bar_counter', 'drink']];
test('a better nightcap works in half the time, whatever it is in', () => {
  for (const [type, verb] of MEALS) for (const [n, least, most] of [[0, 11.5, 13], [1, 11.5, 13], [2, 5.5, 6.5], [3, 5.5, 6.5]]) { const { w, p, since } = fed(n, type, verb, (w, t) => gadget(w, 'nightcap', { thing: t, at: t.pos })); assert.ok(until(w, 25, () => p.asleep), `${type} ${n}`); const s = since(); assert.ok(s > least && s < most, `${type} ${n}: ${s}`); assert.ok(p.down > 40); assert.equal(of(w, 'sleepwalks').length, 0); }
  const w = kit(lab(), 'nightcap', 2), p = guest(w, 1.4, 0), t = w.add('wine_glass', at(0, 0, 0)); t.drowsy = w.emit('overdosed', { thing: t }); w.run(0.1); p.goUse(t, 'drink'); until(w, 5, () => p.using); w.run(9); assert.ok(!p.asleep, 'other sleeping draughts are no quicker'); w.run(4); assert.ok(p.asleep);
  const v = kit(lab(), 'nightcap', 2), q = guest(v, 1.4, 0), g = v.add('dinner_plate', at(0, 0, 0)); v.run(0.1); q.goUse(g, 'eat'); assert.ok(until(v, 5, () => q.using)); gadget(v, 'nightcap', { ...on(q), what: 'plate' }); v.run(5); assert.ok(!q.asleep); v.run(2); assert.ok(q.asleep);
});
const drowsy = (w, p, to, type = 'wine_glass', verb = 'drink') => { const t = w.add(type, { ...p.pos, x: p.pos.x - 1.2 }); w.run(0.2); const e = special(w, 'nightcap', { thing: t, at: t.pos }, to); p.goUse(t, verb); assert.ok(until(w, 6, () => p.using?.thing === t), 'does not eat or drink'); assert.ok(until(w, 9, () => p.sleepwalks), 'does not walk'); return e; };
test('the best nightcap sends them walking, slowly, to the place that was picked, and there they fall asleep', () => {
  for (const [type, verb, place, room] of [['wine_glass', 'drink', [20, -4], 'den'], ['dinner_plate', 'eat', [10, -7], 'bar'], ['wine_glass', 'drink', [1, -1], 'hall']]) {
    const w = kit(rooms('hall', 'bar', 'den'), 'nightcap'), p = guest(w, 5, -4), e = drowsy(w, p, floor(...place), type, verb), from = { ...p.pos }, since = w.time; let long = 0, was = from, fast = 0; while (p.sleepwalks && w.time < since + 60) { w.run(0.1); long += flat(p.pos, was); fast = Math.max(fast, flat(p.pos, was) / 0.1); was = { ...p.pos }; }
    assert.ok(p.asleep && p.down > 40, 'not asleep'); assert.equal(p.room.id, room); assert.ok(flat(p.pos, at(place[0], 0, place[1])) < 0.6, `${p.pos.x} ${p.pos.z}`); assert.ok(fast < 1, `${fast} m/s`); assert.ok(w.time - since < long / 0.7 + 1, 'dawdles'); const [walk] = of(w, 'sleepwalks'), [nap] = of(w, 'dozes_off'); assert.ok(w.chain(walk).includes(e)); assert.equal(nap.cause, walk); w.run(46); assert.ok(p.able && !p.asleep, 'never wakes'); assert.ok(p.goTo(at(1, 0, -1)));
  }
  const w = kit(lab(), 'nightcap'), q = guest(w, 1.4, 0), g = w.add('dinner_plate', at(0, 0, 0)); w.run(0.1); q.goUse(g, 'eat'); assert.ok(until(w, 5, () => q.using)); special(w, 'nightcap', { ...on(q), what: 'plate' }, floor(-6, 5)); assert.ok(until(w, 25, () => q.asleep && q.down > 0)); assert.ok(flat(q.pos, at(-6, 0, 5)) < 0.6);
});
test('they lie down in a bed, sit down in a chair, and drown in a bath', () => {
  for (const [type, verb] of [['four_poster_bed', 'sleep'], ['leather_armchair', 'sleep'], ['dining_chair', 'sit'], ['hot_tub', 'bathe'], ['bathtub', 'relax']]) { const w = kit(lab(), 'nightcap'), o = w.add(type, at(-6, 0, 4)), p = guest(w, 3, 0); drowsy(w, p, { thing: o, at: { ...o.pos } }); assert.ok(until(w, 30, () => p.asleep && p.down > 0), type); same(of(w, 'uses').at(-1).thing, o); assert.equal(of(w, 'uses').at(-1).verb, verb, type); w.run(6); if (!o.def.bathes) { assert.ok(!p.dead, type); continue; } assert.equal(p.dead?.how, 'drowned', type); whole(w, p, 'nightcap', 'sleepwalks', 'dozes_off'); assert.match(story(w, p), /Ada Quill .*sleep/); }
});
test('nothing wakes, frightens, calls or turns a sleepwalker, and no danger makes them step aside', () => {
  const stage = noise => { const w = kit(lab(wide), 'nightcap'), p = guest(w, 5, 0, 'Ada Quill', { curious: 1, nervous: 0.95 }, { target: true }), t = w.add('television', at(-3, 1, -3)); drowsy(w, p, floor(-9, 0)); w.kit = { ...w.kit, whistler: 3, page: 3 }; const start = w.time, log = []; for (let i = 0; i < 80; i++) { if (i === 10 && noise) noise(w, p, t); w.run(0.1); log.push(+p.pos.x.toFixed(4), +p.pos.z.toFixed(4)); } assert.ok(w.time > start); return { w, p, log: log.join(' ') }; }, { log } = stage(null);
  const NOISES = { shot: (w, p) => w.emit('shot', { at: { ...p.pos, y: 1.6, x: p.pos.x - 0.4 }, part: 'wall', loud: 0.45, dir: { x: 0, y: 0, z: -1 } }), bang: w => gadget(w, 'thunder', { at: at(0, 5, 0) }), whistle: w => gadget(w, 'whistler', { at: at(4, 0, 6) }), 'own whistle': (w, p) => { for (const id of ['whistler', 'page']) begins(w, id, on(p), 'Pick somebody first.'); w.emit('whistle', { at: at(4, 0, 6), only: p, loud: 0 }); }, desk: w => fire(w, 'page', { at: at(9, 0, 9) }), alarm: w => w.emit('alarm', { at: at(0, 1, 0), loud: 1.2 }), set: (w, p, t) => w.shoot(t, Object.keys(t.parts)[0]), fire: w => { const c = w.add('banquet_table', at(-2, 0, 8)); w.ignite(c, w.emit('test')); }, 'an angry guest': (w, p) => { const a = guest(w, 0, 12, 'Bram Holt'); a.feelings.set(p, -0.4); gadget(w, 'letter', on(a)); } };
  for (const [name, noise] of Object.entries(NOISES)) { const { w, p, log: with_ } = stage(noise); assert.equal(with_, log, name); assert.ok(p.sleepwalks, name); for (const k of ['startled', 'lured', 'alarmed', 'flees', 'paged', 'investigates', 'smells_gas']) assert.ok(!of(w, k).some(e => e.who === p), `${name}: ${k}`); }
  for (const [name, put, how, link] of [['a live puddle', w => { const l = w.add('speaker_stack', at(-3, 0, 1.6)); l.live = { cause: w.emit('live_end', { thing: l }) }; l.cut = true; w.pour('water', 12, at(-3, 0, 0), 15, null); }, 'electrocuted', 'live_end'], ['an open hatch', w => { w.add('cellar_hatch', at(-3, 0, 0)).open = true; }, 'fell', 'sleepwalks']]) { const w = kit(lab(wide), 'nightcap'), p = guest(w, 5, 0); drowsy(w, p, floor(-9, 0)); assert.ok(until(w, 15, () => p.pos.x < -0.6)); put(w); assert.ok(until(w, 9, () => p.dead), name); assert.equal(p.dead.how, how); whole(w, p, 'nightcap', 'sleepwalks', link); assert.match(story(w, p), /Ada Quill went walking in their sleep/); }
  for (const asleep of [true, false]) { const w = kit(lab(wide), 'nightcap'), p = guest(w, 5, 0); w.pour('water', 12, at(-3, 0, 0), 15, null); w.random = () => 0.999; p.minds.add(w.puddles[0]); if (asleep) drowsy(w, p, floor(-9, 0)); else p.goTo(at(-9, 0, 0)); let off = 0; until(w, 25, () => { if (Math.abs(p.pos.x + 3) < 0.5) off = Math.max(off, Math.abs(p.pos.z)); return p.pos.x < -6; }); assert.ok(asleep ? off < 0.6 : off > 1.2, `${asleep} ${off}`); }
});
test('whoever sees a sleepwalker looks, and does nothing else', () => {
  const w = kit(lab(), 'nightcap'), p = guest(w, 5, 0), seers = [guest(w, -3, 3, 'Bram Holt', { nervous: 0.95 }), guest(w, -6, -3, 'Cleo Marsh', { curious: 1 }), guest(w, 0, 5, 'Dora Lund', { jumpy: 1 }, { role: 'guard' })]; for (const q of seers) q.yaw = Math.atan2(p.pos.x - q.pos.x, p.pos.z - q.pos.z); const was = seers.map(q => ({ ...q.pos })), looked = new Set(); drowsy(w, p, floor(-9, 0)); while (p.sleepwalks) { w.run(0.1); for (const q of seers) if (q.glance) looked.add(q); } assert.equal(looked.size, 3); seers.forEach((q, i) => assert.ok(flat(q.pos, was[i]) < 0.05, q.name)); assert.deepEqual(kinds(w).filter(k => ['noticed', 'flees', 'startled', 'investigates', 'lured'].includes(k)), []);
});
test('if there is no way to the place they fall asleep where they are, and a fall on the way ends the walk', () => {
  const w = kit(rooms('hall', 'bar'), 'nightcap'), p = guest(w, 4, -4); w.links[0].open = false; const t = w.add('wine_glass', at(2.8, 0, -4)); w.run(0.2); special(w, 'nightcap', { thing: t, at: t.pos }, floor(12, -4)); p.goUse(t, 'drink'); assert.ok(until(w, 14, () => p.asleep)); assert.equal(p.room.id, 'hall'); assert.ok(p.down > 40); assert.equal(of(w, 'sleepwalks').length, 0);
  const v = kit(lab(), 'nightcap'), q = guest(v, 5, 0); drowsy(v, q, floor(-9, 0)); v.run(2); q.trip(v.emit('trips', { at: q.pos, who: q })); const { x } = q.pos; v.run(1); assert.ok(q.asleep && !q.sleepwalks && q.down > 40); v.run(30); assert.ok(Math.abs(q.pos.x - x) < 0.1); assert.equal(of(v, 'dozes_off').length, 1);
});
test('the best nightcap is refused like the ordinary one, and without a place to walk to', () => {
  const w = kit(lab(), 'nightcap'), g = w.add('wine_glass', at(0, 0, 0)), b = w.add('bookcase', at(5, 0, 5)), p = guest(w, 3, 0); for (const first of [{ thing: b, at: b.pos }, floor(1, 1), on(p)]) { begins(w, 'nightcap', first, 'Nobody would eat or drink that.'); refused(w, 'nightcap', { ...first, to: floor(2, 2) }, 'Nobody would eat or drink that.'); } begins(w, 'nightcap', { thing: g, at: g.pos }); refused(w, 'nightcap', { thing: g, at: g.pos }, 'Pick a second point.'); refused(w, 'nightcap', { thing: g, at: g.pos, to: floor(90, 90) }, 'Point at a room.'); assert.ok(!g.drowsy);
});

const ILL = { nuts: { target: true, traits: { allergy: 'nuts' } }, pollen: { target: true, traits: { allergy: 'pollen' } } }, dusts = (w, t) => gadget(w, 'seasoning', { thing: t, at: { ...t.pos } }).event;
const HANDLED = [['telephone', 'answer'], ['bookcase', 'read'], ['suitcase', 'carry'], ['leather_armchair', 'sit'], ['billiard_table', 'play'], ['wardrobe', 'open'], ['dinner_gong', 'use'], ['treadmill', 'exercise'], ['bathtub', 'relax'], ['humidor', 'smoke'], ['hot_water_bottle', 'warm'], ['fruit_machine', 'gamble']];
test('the best seasoning reaches whoever touches the thing it is on, by the same rules as food', () => {
  for (const [type, verb] of HANDLED) for (const allergy of ['nuts', 'pollen']) {
    const w = kit(lab(), 'seasoning'), t = w.add(type, at(0, 0, 0)), p = who(w, 0, 3, { name: 'Ada Quill', ...ILL[allergy] }), other = who(w, 9, 9, { name: 'Bram Holt', traits: { allergy: 'shellfish' } }); w.run(0.3); const e = dusts(w, t), word = `${type} ${allergy}`; same(of(w, 'seasoned')[0].thing, t); w.run(2); assert.equal(of(w, 'handled').length, 0, word); assert.ok(doing(w, p, t, verb, 10), word); const [h] = of(w, 'handled'); same(h.who, p); same(h.thing, t); assert.equal(h.cause, e); assert.ok(!other.swelling);
    if (allergy === 'pollen') { assert.ok(until(w, 10, () => of(w, 'food_poisoning').length), word); const [ill] = of(w, 'food_poisoning'); same(ill.who, p); assert.ok(Math.abs(ill.time - h.time - 8) < 0.2); assert.ok(p.down > 0); assert.equal(ill.cause, h); continue; }
    assert.ok(until(w, 40, () => p.dead), word); assert.equal(p.dead.how, 'allergic reaction'); assert.ok(Math.abs(of(w, 'allergic')[0].time - h.time - 6) < 0.2); whole(w, p, 'seasoning', 'handled', 'allergic'); assert.match(story(w, p), /something on the .*Ada Quill touched something they should not have/); assert.doesNotMatch(story(w, p), / ate /);
  }
});
test('whoever is already at it gets it too, looking is not touching, and only the allergic fall ill', () => {
  { const w = kit(lab(), 'seasoning'), t = w.add('bookcase', at(0, 0, 0)), p = who(w, 0, 3, ILL.nuts); w.run(0.3); assert.ok(doing(w, p, t, 'read', 8)); dusts(w, t); assert.ok(until(w, 8, () => of(w, 'allergic').length)); assert.equal(of(w, 'handled').length, 1); }
  { const w = kit(lab(), 'seasoning'), t = w.add('television', at(0, 0, 0)), p = who(w, 0, 3, ILL.nuts); w.run(0.3); dusts(w, t); assert.ok(doing(w, p, t, 'look', 8)); w.run(8); assert.equal(of(w, 'handled').length, 0); assert.ok(!p.swelling); p.leave(); assert.ok(doing(w, p, t, 'use', 8)); assert.ok(p.swelling); }
  { const w = kit(lab(), 'seasoning'), t = w.add('telephone', at(0, 0, 0)), p = who(w, 9, 9, ILL.nuts), q = guest(w, 0, 3, 'Bram Holt'); w.run(0.3); dusts(w, t); assert.ok(doing(w, q, t, 'use', 8)); w.run(12); assert.ok(q.able && !q.swelling); q.leave(); assert.ok(doing(w, p, t, 'use', 12)); assert.ok(p.swelling, 'it stays on it, as it does in food'); }
  for (const [type, verb, role] of [['hot_water_bottle', 'deliver', 'cleaner'], ['fuse_box', 'repair', 'engineer'], ['marble_bust', 'clean', 'cleaner']]) { const w = kit(lab(), 'seasoning'), t = w.add(type, at(0, 0, 0)), s = who(w, 0, 3, { role }); who(w, 9, 9, ILL.pollen); w.run(0.3); dusts(w, t); assert.ok(doing(w, s, t, verb, 8) || s.carrying === t, type); assert.ok(until(w, 10, () => of(w, 'food_poisoning').length), type); same(of(w, 'food_poisoning')[0].who, s); }
});
test('whoever takes a dusted thing up as a weapon has touched it', () => {
  for (const [type, y] of [['crossed_swords', 1.3], ['knife_block', null], ['candelabra', null]]) {
    const w = kit(lab(), 'seasoning'), a = guest(w, -6, 0, 'Bram Holt', { allergy: 'nuts', nervous: 0, curious: 0 }), b = guest(w, 0, 0, 'Cleo Marsh', { allergy: 'nuts', nervous: 0, curious: 0 }, { target: true }), s = y ? null : w.add('writing_desk', at(-6, 0, 0)), k = w.add(type, at(-6, y ?? 0.9, 0)); a.pos = { x: -6, y: 0, z: (s ?? k).half.z + 0.4 }; if (s) k.body.setTranslation({ x: -6, y: s.pos.y + s.half.y + k.half.y, z: s.half.z - k.half.z }, true);
    feud(w, a, b); b.idle = 60; w.run(0.2); dusts(w, k); gadget(w, 'letter', on(a)); assert.ok(until(w, 12, () => of(w, 'takes_weapon').length), `${type} ${kinds(w).join(' ')}`); same(of(w, 'takes_weapon')[0].thing, k); assert.equal(of(w, 'handled').length, 1); same(of(w, 'handled')[0].who, a); assert.ok(a.swelling && !b.swelling);
  }
});
test('the best seasoning still goes into food and stays there, and refuses only what nobody touches', () => {
  { const w = kit(lab(), 'seasoning'), t = w.add('dinner_plate', at(0, 0, 0)), p = who(w, 0, 3, ILL.nuts), s = guest(w, 2, 0, 'Bram Holt', { allergy: 'nuts' }); w.run(0.3); dusts(w, t); assert.equal(t.tainted, 'nuts'); assert.ok(doing(w, s, t, 'carry', 8)); w.run(8); assert.ok(!s.swelling, 'carrying is not eating'); s.leave(); assert.ok(doing(w, p, t, 'eat', 12)); assert.ok(p.swelling); assert.equal(of(w, 'handled').length, 0); }
  const w = lab(), things = ['stag_head', 'chandelier', 'frozen_lake', 'jukebox', 'bookcase', 'telephone', 'dinner_plate', 'knife_block', 'halberd'].map((type, i) => w.add(type, at(-8 + i * 2, 0, 6))), p = guest(w, 0, -5), none = things.slice(0, 4), hands = things.slice(4), hit = t => ({ thing: t, at: { ...t.pos } }); w.run(0.2);
  for (let n = 0; n < 4; n++) { kit(w, 'seasoning', n); for (const h of [...none.map(hit), floor(1, 1), on(p)]) assert.deepEqual(check(w, 'seasoning', h), { ok: false, why: n < 3 ? 'Nobody would eat or drink that.' : 'Nobody would touch that.' }); for (const t of hands) assert.equal(check(w, 'seasoning', hit(t)).ok, n === 3 || t.type === 'dinner_plate', `${t.type} ${n}`); }
  kit(w, 'nightcap'); for (const t of [...none, things[4]]) assert.equal(check(w, 'nightcap', hit(t)).why, 'Nobody would eat or drink that.');
});
test('the scope says what a dusted thing has on it', () => {
  for (const [allergy, before, after] of [['nuts', 'Adds nuts', 'Has nuts on it'], ['pollen', 'Makes them ill', 'Has something on it']]) { const w = kit(lab(), 'seasoning'), t = w.add('telephone', at(0, 0, 0)), part = Object.keys(t.parts)[0]; who(w, 9, 9, ILL[allergy]); w.run(0.2); const h = { thing: t, part, at: { ...t.pos } }; assert.equal(wields(w, 'seasoning', h).text, before); assert.ok(!effect(w, t, part).marks.includes('seasoning')); dusts(w, t); assert.deepEqual([wields(w, 'seasoning', h).icon, wields(w, 'seasoning', h).text], ['tick', after]); assert.ok(effect(w, t, part).marks.includes('seasoning')); }
});
