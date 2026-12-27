import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { fire } from '../src/sim/gadgets.js';
import { inspect } from '../src/sim/inspector.js';
import { begin } from '../src/sim/attention.js';
import { drawn } from '../src/sim/lure.js';
import { gear } from '../src/sim/upgrades.js';
import { reply, wields } from '../src/play/short.js';
import { Session } from '../src/play/session.js';
import { Meters } from '../src/play/meters.js';
import { at, lab, who, hotel, doing, kinds, mine, story, gadget } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), bought = (id, n, o) => { const w = lab(o); w.kit = { [id]: n }; return w; }, wall = (p, dir = at(0, 0, -1)) => ({ thing: null, part: null, who: null, wall: true, at: p, dir });
const blow = (w, from, to, thing = null) => gadget(w, 'gust', { ...wall(from), thing, special: true, to: wall(to) }), pour = (w, from, to) => fire(w, 'slick', { ...wall(from), special: true, to: wall(to) });
const had = (w, kind, who) => w.events.some(e => e.kind === kind && (!who || e.who === who || e.thing === who)), oil = w => w.puddles.filter(q => q.fluid === 'oil');
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, -0.7]];
const dry = (w, a, b) => { const n = Math.ceil(flat(a, b) / 0.05); return [...Array(n + 1).keys()].map(i => ({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n })).filter(p => !oil(w).some(q => flat(q.at, p) <= q.r)).length; };
const two = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'a', min: at(-10, 0, -6), max: at(0, 4, 6) }); w.addRoom({ id: 'b', min: at(0, 0, -6), max: at(10, 4, 6) }); w.link('a', 'b', at(0, 0, 0)); w.addRoom({ id: 'up', min: at(-10, 5, -6), max: at(10, 9, 6) }); w.kit = { slick: 3 }; return w; };

test('a better air shell reaches half as far again, for things and for people', () => {
  for (const [n, reached] of [[0, false], [1, false], [2, true], [3, true]]) {
    const w = bought('gust', n), candle = w.add('floor_candle', at(3.2, 0, 0)), chair = w.add('dining_chair', at(-3.2, 0, 0)), armour = w.add('suit_of_armour', at(0, 0, -3.3)), beef = w.add('hanging_carcass', at(0, 0.4, 3.4)), p = who(w, 1.7, 1.9), far = who(w, 3.3, 3.3), close = who(w, 0.8, -0.8); w.run(0.3); const was = { ...chair.pos }; gadget(w, 'gust', { ...wall(at(0, 1, 0)), dir: at(-1, 0, 0) }); w.run(1);
    assert.equal(!candle.lit, reached, `candle ${n}`); assert.equal(flat(chair.pos, was) > 0.2, reached, `chair ${n}`); assert.equal(had(w, 'topple', armour), reached, `armour ${n}`); assert.equal(had(w, 'swings', beef), reached, `beef ${n}`); assert.equal(had(w, 'blown_over', p), reached, `person ${n}`); assert.ok(had(w, 'blown_over', close)); assert.ok(!had(w, 'blown_over', far)); w.physics.free();
  }
});
test('the screen says the same about a better air shell as what it does', () => {
  for (const n of [0, 2]) { const w = bought('gust', n), hit = who(w, 2.5, 0, { traits: { curious: 0.9, nervous: 0.3 } }), next = who(w, 5, 0, { traits: { curious: 0.9, nervous: 0.3 } }), spot = at(0, 1, 0), d = drawn(w, spot, { gadget: 'gust' }), said = wields(w, 'gust', wall(spot)).text; assert.equal(d?.who === hit, !n); assert.equal(said, n ? 'Trips them' : ''); gadget(w, 'gust', wall(spot)); w.run(0.3); assert.equal(hit.down > 0, !!n); assert.ok(next.able); w.physics.free(); }
  const w = bought('gust', 2), t = w.add('dining_chair', at(3.2, 0, 0)), p = who(w, -4, 0, { traits: { curious: 0.9, nervous: 0.3 } }); w.run(0.3); assert.equal(drawn(w, at(0, 0.5, 0), { gadget: 'gust' }).mood, 'unsure', 'the chair may be in the way'); w.kit = {}; assert.equal(drawn(w, at(0, 0.5, 0), { gadget: 'gust' }).who, p); assert.notEqual(drawn(w, at(0, 0.5, 0), { gadget: 'gust' }).mood, 'unsure'); assert.ok(!t.gone); w.physics.free();
});
test('with two points everything goes the way that was chosen, wherever it was hit', () => {
  for (const [x, z] of WAYS) {
    const w = bought('gust', 3), chair = w.add('dining_chair', at(1, 0, 0.6)), armour = w.add('suit_of_armour', at(-1.2, 0, 0)), from = at(0, 1, 0); w.run(0.3); const was = { ...chair.pos }; blow(w, from, at(x * 2, 3, z * 2)); w.run(1.5); const n = flat(chair.pos, was); assert.ok(n > 0.3 && ((chair.pos.x - was.x) * x + (chair.pos.z - was.z) * z) / n > 0.9, `chair ${x} ${z}`); assert.ok(had(w, 'topple', armour)); assert.ok(armour.up < 0.5 && (armour.pos.x + 1.2) * x + armour.pos.z * z > 0.3, `armour ${x} ${z}: ${armour.pos.x.toFixed(2)} ${armour.pos.z.toFixed(2)}`); w.physics.free();
    for (const [dx, dz, own] of [[0, 1, true], [0.5, 1, true], [1.4, 0, false]]) { const v = bought('gust', 3), beef = v.add('hanging_carcass', at(0, 2.3, 0)), home = { ...beef.pos }, spot = own ? at(dx * beef.half.x, home.y, beef.half.z) : at(beef.half.x + dx, home.y, dz); v.run(0.1); blow(v, spot, at(spot.x + x, 1, spot.z + z), own ? beef : null); v.run(0.2); const m = flat(beef.pos, home); assert.ok(m > 0.1 && ((beef.pos.x - home.x) * x + (beef.pos.z - home.z) * z) / m > 0.98, `beef ${x} ${z} ${dx}`); v.physics.free(); }
  }
});
test('people fall the way they are blown, whichever way they look', () => {
  const into = (type, x, yaw) => { let n = 0; for (let seed = 1; seed <= 12; seed++) { const w = bought('gust', 3, { seed }), t = w.add(type, at(2.2, 0, 0)), p = who(w, 2.2 - t.half.x - 1, 0); p.yaw = yaw; w.run(0.2); blow(w, at(p.pos.x, 1, 0.4), at(p.pos.x + x, 1, 0.4)); w.run(1); if (w.events.some(e => e.kind === 'falls_into' && e.who === p && e.thing === t) || p.dead?.event.thing === t) n++; w.physics.free(); } return n; };
  for (const type of ['hot_tub', 'fireplace']) for (const yaw of [0, -Math.PI / 2, Math.PI / 2]) { assert.ok(into(type, 1, yaw) >= 5, `${type} ${yaw}`); assert.equal(into(type, -1, yaw), 0, `${type} ${yaw}, away from it`); }
});
test('an air shell needs a direction, and the last step', () => {
  const w = bought('gust', 3), go = to => fire(w, 'gust', { ...wall(at(0, 1, 0)), special: true, to: wall(to) }); for (const to of [at(0, 1, 0), at(0.2, 1, 0.2), at(0, 4, 0.1)]) assert.deepEqual(go(to), { ok: false, why: 'Pick a direction.' }); assert.ok(!kinds(w).includes('gadget')); assert.ok(go(at(0.31, 1, 0)).ok); w.kit = { gust: 2 }; assert.ok(!go(at(3, 1, 0)).ok); w.physics.free();
});
test('a death from a chosen gust is whole in the report', () => {
  { const w = bought('gust', 3), t = w.add('bookcase', at(0, 0, 0)), p = who(w, 0, t.half.z + 0.9); w.run(0.3); blow(w, at(0, 1.4, -0.6), at(0, 1.4, 2)); w.run(3); assert.equal(p.dead?.how, 'crushed'); assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /bookcase/); assert.equal(inspect(w, p, []).signature.tool, 'gust'); w.physics.free(); }
  { let n = 0; for (let seed = 1; seed < 20 && !n; seed++) { const w = bought('gust', 3, { seed }), t = w.add('fireplace', at(2, 0, 0)), p = who(w, 2 - t.half.x - 0.7, 0); p.yaw = -Math.PI / 2; w.run(0.2); blow(w, at(p.pos.x, 1, 0.5), at(p.pos.x + 2, 1, 0.5)); w.run(2); if (!p.dead) { w.physics.free(); continue; } n++; assert.equal(p.dead.how, 'burned'); assert.deepEqual(w.chain(p.dead.event).map(e => e.kind), ['gadget', 'blown_over', 'falls_into', 'death']); assert.match(story(w, p), /gust caught.*fireplace/); w.physics.free(); } assert.ok(n); }
});
test('whoever sees a chosen gust notices no more than with a plain one', () => {
  const seen = special => { const w = bought('gust', 3), t = w.add('hanging_carcass', at(0, 0.8, 0)); w.add('dining_chair', at(1, 0, 0)); who(w, 6, 6, { target: true }); const p = who(w, 0, 5); p.yaw = Math.PI; begin(w); w.run(0.2); if (special) blow(w, at(0, 1, 0.6), at(3, 1, 0.6), t); else gadget(w, 'gust', { ...wall(at(0, 1, 0.6)), thing: t }); w.run(3); const n = kinds(w).filter(k => k === 'noticed').length; w.physics.free(); return n; }; assert.equal(seen(true), seen(false));
});

test('a better oil shell leaves a puddle half as wide again that lights just as fast', () => {
  const made = (n, p = at(0, 0, 0)) => { const w = bought('slick', n); gadget(w, 'slick', wall(p)); return { w, q: oil(w)[0] }; }, r = Math.sqrt(0.6); for (const [n, wide] of [[0, r], [1, r], [2, r * 1.5], [3, r * 1.5]]) { const { w, q } = made(n); assert.equal(oil(w).length, 1); assert.ok(Math.abs(q.r - wide) < 0.01, `${n}: ${q.r}`); w.physics.free(); }
  const lit = n => { const { w, q } = made(n); w.add('floor_candle', at(0.5, 0, 0)); for (let s = 0; s < 40; s++) { w.run(0.5); if (q.burning) { w.physics.free(); return s; } } w.physics.free(); return 99; }; assert.ok(lit(2) < 40 && lit(2) <= lit(0) + 1, `${lit(2)} ${lit(0)}`);
  const stairs = n => { const w = hotel(); w.kit = { slick: n }; gadget(w, 'slick', wall(at(-3.2, 2.6, -7.6))); const q = oil(w)[0]; assert.ok(q.flight); w.physics.free(); return q.r; }; assert.ok(stairs(2) > stairs(0) * 1.4);
});
test('a cleaner stops where the screen says at the edge of a better puddle', () => {
  for (const n of [0, 2]) { const w = bought('slick', n); w.add('chandelier', at(0, 7, 11)); w.run(0.1); const c = who(w, -5, 0, { role: 'cleaner', traits: { curious: 0.1, nervous: 0.1 } }); c.yaw = Math.PI / 2; const d = drawn(w, at(4, 0.01, 0), { gadget: 'slick', dir: at(0, -0.2, -1) }), sign = [d, ...(d?.also ?? [])].find(a => a?.who === c); assert.ok(sign?.to, 'nobody shown'); gadget(w, 'slick', wall(at(4, 0.05, 0))); for (let i = 0; i < 60 && !(c.job?.busy > w.time && !c.path.length); i++) w.run(0.25); assert.ok(flat(c.pos, sign.to) < 0.25, `${n}: ${flat(c.pos, sign.to).toFixed(2)} m off`); w.physics.free(); }
});
test('a trail of oil has no gap in it, however long it is and whichever way it runs', () => {
  for (const far of [0.4, 1, 1.3, 1.9, 2.6, 3.7, 5, 6.4, 7.9]) for (const [x, z] of WAYS) { const w = bought('slick', 3), n = Math.hypot(x, z), a = at(-3, 1.2, 1), b = at(-3 + x / n * far, 0, 1 + z / n * far), r = pour(w, a, b); assert.ok(r.ok, r.why); assert.equal(dry(w, a, b), 0, `${far} m`); assert.ok(oil(w).length <= 8, `${oil(w).length} puddles`); assert.equal(kinds(w).filter(k => k === 'gadget').length, 1); assert.ok(oil(w).every(q => q.cause === r.event)); w.physics.free(); }
  const w = bought('slick', 3); gadget(w, 'slick', wall(at(0.9, 0, 0.3))); pour(w, at(-3, 0, 0), at(3, 0, 0)); pour(w, at(0.4, 0, -3), at(0.4, 0, 3)); assert.equal(dry(w, at(-3, 0, 0), at(3, 0, 0)) + dry(w, at(0.4, 0, -3), at(0.4, 0, 3)), 0, 'across other oil'); w.physics.free();
});
test('a flame at one end of the trail runs to the other end', () => {
  const run = (w, a, b, light) => { const r = pour(w, a, b); assert.ok(r.ok, r.why); const last = oil(w).reduce((p, q) => (flat(q.at, b) < flat(p.at, b) ? q : p)), first = oil(w).reduce((p, q) => (flat(q.at, a) < flat(p.at, a) ? q : p)); light(w, a); let t = 0; for (; t < 60 && !last.burning; t++) w.run(1); assert.ok(last.burning, `${flat(a, b).toFixed(1)} m`); assert.ok(first.burning, 'still alight at the start'); assert.ok(mine(w, last.burning.cause)); assert.ok(w.web(last.burning.cause).includes(r.event)); const n = oil(w).length; w.physics.free(); return { t, n }; };
  const shell = (w, a) => gadget(w, 'match', wall({ ...a, y: 0.05 })), candle = (w, a) => { w.add('floor_candle', { ...a, y: 0 }); };
  for (const light of [shell, candle]) for (const [a, b] of [[at(-4, 0, 0), at(3.9, 0, 0)], [at(3, 0, 2), at(-1, 0, -3)], [at(0, 0, 2.5), at(0, 0, 0)]]) run(bought('slick', 3), a, b, light);
  for (const [a, b] of [[at(-4, 0, 0.2), at(3.5, 0, -0.3)], [at(4, 0, 0), at(-0.9, 0, 0)], [at(-0.3, 0, 0), at(5, 0, 0)], [at(-1.2, 0, 0), at(1, 0, 0)]]) run(two(), a, b, shell);
  const w = hotel('snow'); w.kit = { slick: 3 }; run(w, at(-7, 0, -2.6), at(0, 0, -2.6), shell); const cold = bought('slick', 3, { outdoors: true, temp: -8 }); run(cold, at(0, 0, 0), at(7.5, 0, 0), shell);
});
test('whoever walks over the trail slips, at either end and in the middle', () => {
  for (const x of [-3.5, 0, 3.5]) { let n = 0; for (let seed = 1; seed <= 12; seed++) { const w = bought('slick', 3, { seed }), p = who(w, x, -4); pour(w, at(-3.7, 0, 0), at(3.7, 0, 0)); w.run(3.2); p.goTo(at(x, 0, 4)); w.run(8); const e = w.events.find(e => e.kind === 'slipped' && e.who === p); if (e) { n++; assert.equal(e.on, 'oil'); assert.ok(mine(w, e)); } w.physics.free(); } assert.ok(n >= 7, `${n} of 12 at ${x}`); }
});
test('a trail may not be too long, go through a wall or onto another floor', () => {
  const w = two(), far = 'Eight metres at most.', solid = 'Wall in the way.', floor = 'One floor only.', why = (a, b) => { const r = pour(w, a, b); if (!r.ok) assert.ok(reply(r.why).split(" ").length <= 4, r.why); return r.ok ? 'poured' : r.why; }; w.run(0.1);
  assert.equal(why(at(-9, 0, 0), at(-0.9, 0, 0)), far); assert.equal(why(at(-3, 0, 4), at(3, 0, 4)), solid); assert.equal(why(at(-2, 0, 2), at(2, 0, 2)), solid); assert.equal(why(at(-3, 0, 0), at(-3, 5, 0)), floor); assert.equal(why(at(-3, 5, 1), at(-3, 0, 1)), floor); assert.equal(why(at(-9, 0, 0), at(-14, 0, 0)), floor); assert.equal(oil(w).length, 0); assert.ok(!kinds(w).includes('gadget')); assert.equal(why(at(-2, 0, 0), at(2, 0, 0)), 'poured'); assert.equal(why(at(-10, 1.5, 3), at(-6, 0, 3)), 'poured', 'from a spot on the wall'); w.kit = { slick: 2 }; assert.ok(!pour(w, at(4, 0, 0), at(7, 0, 0)).ok); w.physics.free();
  const h = hotel(); h.kit = { slick: 3 }; const at2 = (a, b) => { const r = pour(h, a, b); return r.ok ? 'poured' : r.why; }; h.run(0.1); assert.equal(at2(at(-3.2, 2.6, -7.6), at(0, 0, -7.6)), floor, 'on the stairs'); assert.equal(at2(at(-8, 0, -2), at(-8, 0, 2)), solid, 'through the window'); assert.equal(at2(at(-10.5, 5, -2), at(-10.5, 5, 1.5)), 'poured', 'out of the balcony door'); assert.equal(at2(at(5, 0, 14), at(5, 0, 18)), solid, 'through the terrace wall'); assert.equal(at2(at(-5, 0, 13), at(-5, 0, 19)), 'poured', 'onto the lake'); h.physics.free();
});
test('a death at the far end of a burning trail is whole in the report', () => {
  let n = 0; for (let seed = 1; seed <= 6; seed++) {
    const w = bought('slick', 3, { seed }), chair = w.add('leather_armchair', at(4, 0, 0)), p = who(w, 4, 2); assert.ok(doing(w, p, chair, 'sleep', 8, 200) || doing(w, p, chair, 'sit', 8, 200)); p.doze(w.emit('gadget', { gadget: 'nightcap', at: p.pos, who: p })); const { event } = pour(w, at(-3.5, 0, 0), at(3.6, 0, 0.6)); gadget(w, 'match', wall(at(-3.5, 0.05, 0))); w.run(45); if (!p.dead) { w.physics.free(); continue; } n++;
    assert.equal(p.dead.how, 'burned'); const web = w.web(p.dead.event); assert.ok(web.includes(event), 'the oil'); assert.ok(web.some(e => e.gadget === 'match'), 'the flame'); const r = inspect(w, p, []); assert.match(r.story.join(' '), /Fire started at the spill.*Fire started at the leather armchair.*burned/); assert.equal(new Set(r.story).size, r.story.length, 'nothing is said twice'); w.physics.free();
  } assert.ok(n >= 4, `${n} of 6`);
});
test('a slip on the trail that ends badly is whole in the report', () => {
  let n = 0; for (let seed = 1; seed <= 40 && !n; seed++) { const w = bought('slick', 3, { seed }); w.add('bar_counter', at(0, 0, 1.3)); const p = who(w, -5, 0.2); pour(w, at(-3, 0, 0.2), at(3, 0, 0.2)); p.goTo(at(5, 0, 0.2), { run: true }); w.run(6); if (p.dead) { n++; assert.equal(p.dead.how, 'cracked their head'); assert.deepEqual(w.chain(p.dead.event).map(e => e.kind), ['gadget', 'slipped', 'death']); assert.match(story(w, p), /slipped on the spilled oil/); } w.physics.free(); } assert.ok(n);
});
test('both are used with E and then a click, and cost one shell', () => {
  for (const [id, a, b, kind] of [['gust', at(0, 1, 0), at(3, 1, 0), 'gust'], ['slick', at(-3, 0, 0), at(3, 0, 0), 'spill']]) for (const n of [2, 3]) {
    const w = bought(id, n), g = gear(id, n), said = []; let look = null; const s = Object.assign(Object.create(Session.prototype), { world: w, view: { dir: at(0, 0, -1) }, kit: [{ ...g, left: g.uses }], rifle: gear('rifle'), meters: new Meters(w.kit), tool: null, first: null, mode: 'live', reload: 0, ended: null, filing: 0, listeners: new Set([(k, d) => said.push([k, d])]), look: () => ({ kind: 'wall', at: look }) });
    s.pick(0); look = a; s.special(); if (n < 3) { assert.equal(said.at(-1)[0], 'refused'); assert.equal(s.kit[0].left, g.uses); w.physics.free(); continue; } assert.equal(s.kit[0].left, g.uses, 'nothing spent yet'); look = id === 'gust' ? at(0.1, 1, 0) : at(20, 0, 0); s.shoot(); assert.equal(said.at(-1)[0], 'refused'); assert.equal(s.kit[0].left, g.uses, 'nor when it is refused'); s.reload = 0; look = a; s.special(); look = b; s.shoot(); assert.equal(s.kit[0].left, g.uses - 1); assert.equal(kinds(w).filter(k => k === 'gadget').length, 1); assert.ok(kinds(w).includes(kind)); if (id === 'slick') assert.equal(dry(w, a, b), 0); w.physics.free();
  }
});
