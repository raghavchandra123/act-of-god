import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, climb, flightAt } from '../src/sim/nav.js';
import { at, doing, gadget, hotel, kinds, lab, mine, story, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), count = (w, k) => kinds(w).filter(x => x === k).length;
const nuts = { traits: { allergy: 'nuts' }, target: true }, on = (t, part = null) => ({ thing: t, part, at: { ...t.pos, y: part ? 0.25 : t.pos.y }, dir: { x: 0.02, y: 0, z: -1 } }), floor = p => ({ thing: null, part: null, at: { ...p }, dir: { x: 0.02, y: -1, z: 0 } });
const meal = (type, verb, o = {}) => { const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 0, 3, o); w.run(0.3); assert.ok(doing(w, p, t, verb, 8), `${type} ${verb}`); w.run(3); assert.ok(p.using, 'still at it'); return { w, t, p }; };

test('late-dose: what gets into a dish somebody is already eating from reaches them', () => {
  { const { w, t, p } = meal('soup_tureen', 'eat', nuts); gadget(w, 'seasoning', on(t)); w.run(10); assert.ok(p.swelling, 'the allergy'); w.run(30); assert.equal(p.dead?.how, 'allergic reaction'); assert.ok(mine(w, p.dead.event)); w.physics.free(); }
  { const { w, t, p } = meal('soup_tureen', 'eat', { target: true }); gadget(w, 'seasoning', on(t)); w.run(12); assert.equal(count(w, 'food_poisoning'), 1); assert.ok(p.down > 0); w.physics.free(); }
  { const { w, t, p } = meal('champagne_bottle', 'drink', { target: true }); gadget(w, 'nightcap', on(t)); w.run(13); assert.ok(p.asleep, 'the drops'); w.physics.free(); }
  { const { w, p, t } = meal('soup_tureen', 'eat'), tin = w.add('rat_poison', at(1.2, 0, 0)); w.run(0.2); w.shoot(tin, 'tin'); assert.ok(t.poison, 'the powder reaches the dish'); w.run(1); assert.ok(p.using || p.down > 0); if (p.using) { w.run(13); assert.equal(p.dead?.how, 'poisoned'); assert.match(story(w, p), /tin/); } w.physics.free(); }
});
test('late-dose: one sitting is one dose, and whoever has finished is spared', () => {
  { const w = lab(), t = w.add('champagne_bottle', at(0, 0, 0)), p = who(w, 0, 3, { target: true }); w.run(0.3); gadget(w, 'seasoning', on(t)); assert.ok(doing(w, p, t, 'drink', 8, 6)); const sober = p.drunk; w.run(5); assert.equal(p.drunk, sober, 'one glass a sitting'); w.run(15); assert.equal(count(w, 'food_poisoning'), 1); w.physics.free(); }
  { const { w, t, p } = meal('soup_tureen', 'eat', { target: true }); p.leave(); w.run(0.2); gadget(w, 'seasoning', on(t)); gadget(w, 'nightcap', on(t)); w.run(20); assert.equal(count(w, 'food_poisoning') + count(w, 'dozes_off'), 0); w.physics.free(); }
});

const spilt = (w, z = -9.6) => { const l = flightAt(w.links, at(-3.2, 9, z)); gadget(w, 'slick', floor(at(-3.2, climb(l, z) + 0.05, z))); return { l, q: w.puddles.at(-1) }; };
const told = (w, c) => { w.run(0.5); for (const j of w.crowd.jobs) j.knows.add(c); };
const wet = q => { const { at: a, end } = q.flight, step = Math.abs(end.top - a.z) / STEPS; return [q.at.z - q.r, q.at.z + q.r + q.run * step]; }, reached = (p, q) => { const [up, down] = wet(q), z = Math.min(down, Math.max(up, p.pos.z)); return { k: Math.abs(p.pos.z - z), up: Math.abs(p.pos.y - climb(q.flight, z)) }; };
for (const [from, x, y] of [['the hall', 2, 0], ['the floor above', -9, 5]]) test(`reach: a cleaner from ${from} walks up to oil on the stairs before wiping it, and leaves the stairs again`, () => {
  const w = hotel(), c = who(w, x, -6, { y, role: 'cleaner', name: 'Cleaner' }); w.run(0.2); const { q } = spilt(w); told(w, c); let seen = null, stood = 0;
  for (let i = 0; i < 400 && !seen; i++) { const before = w.puddles.includes(q); if (c.onStairs && !c.path.length) stood += 0.1; const now = reached(c, q); w.run(0.1); if (before && !w.puddles.includes(q)) seen = now; }
  assert.ok(seen, `never cleaned, ${c.pos.x} ${c.pos.y} ${c.pos.z}`); assert.ok(seen.k > 0 && seen.k < 1.4 && seen.up < 1.3, `wiped from ${seen.k} m away and ${seen.up} m apart`); assert.equal(count(w, 'tumbles'), 0, 'does not step into it'); assert.ok(stood > 3, `at work for ${stood} s`);
  c.goTo(at(3, 0, -7)); w.run(20); assert.ok(!c.onStairs && c.pos.y < 0.1 && flat(c.pos, at(3, 0, -7)) < 1, `${c.pos.x} ${c.pos.y} ${c.pos.z}`); w.physics.free();
});
test('reach: oil on the very landing is wiped from beside it', () => { const w = hotel(), c = who(w, -9, -6, { y: 5, role: 'cleaner', name: 'Cleaner' }); w.run(0.2); spilt(w, -11.6); told(w, c); for (let i = 0; i < 300 && w.puddles.length; i++) w.run(0.1); assert.equal(w.puddles.length, 0); assert.equal(count(w, 'slipped') + count(w, 'tumbles'), 0); assert.ok(c.pos.y > 4.9); w.physics.free(); });
test('reach: until the cleaner is there the oil stays, and a fright sends them down again', () => {
  const w = hotel(), c = who(w, 2, -6, { role: 'cleaner', name: 'Cleaner' }); w.run(0.2); const { q } = spilt(w); told(w, c); for (let i = 0; i < 300 && !(c.onStairs && c.pos.y > 1); i++) w.run(0.05); assert.ok(c.onStairs, 'on the way up'); assert.ok(w.puddles.includes(q));
  c.flee({ ...q.at }, w.emit('bang', { at: { ...q.at }, loud: 0.2 })); w.run(8); assert.ok(!c.onStairs && Math.abs(c.pos.y - c.room.min.y) < 0.05, `${c.pos.y} in ${c.room.id}`); assert.ok(w.puddles.includes(q)); w.physics.free();
});
test('reach: whoever wipes the floor stays until it is done, and only then', () => {
  const w = lab(), c = who(w, -6, 0, { role: 'cleaner', name: 'Cleaner' }); w.pour('water', 3, at(5, 0, 0), 15, null); told(w, c); let last = null; for (let i = 0; i < 250 && w.puddles.length; i++) { last = { ...c.pos }; w.run(0.1); } assert.equal(w.puddles.length, 0); assert.equal(count(w, 'slipped'), 0, 'the edge, not the middle'); assert.ok(flat(last, at(5, 0, 0)) < 2, `from ${flat(last, at(5, 0, 0))} m`);
  const v = lab(), d = who(v, -6, 0, { role: 'cleaner', name: 'Cleaner' }); v.pour('water', 3, at(5, 0, 0), 15, null); told(v, d); for (let i = 0; i < 200 && flat(d.pos, at(5, 0, 0)) > 1.5; i++) v.run(0.1); v.run(0.5); assert.ok(v.puddles.length, 'there, but not done'); d.goTo(at(-10, 0, 0), { run: true, why: v.emit('paged', { at: d.pos, who: d }) }); v.run(6); assert.ok(v.puddles.length, 'nobody wipes it from across the room'); w.physics.free(); v.physics.free();
});

test('reach: whoever wipes up live water gets the current', () => { const w = lab(), c = who(w, -6, 0, { role: 'cleaner', name: 'Cleaner' }); w.pour('water', 3, at(3, 0, 0), 15, null); const q = w.puddles[0]; q.live = { cause: w.emit('live_end', { at: q.at, loud: 0 }) }; told(w, c); for (let i = 0; i < 200 && !c.dead; i++) { q.live ??= { cause: null }; w.run(0.1); } assert.equal(c.dead?.how, 'electrocuted'); assert.ok(flat(c.pos, q.at) > q.r, 'from its edge'); w.physics.free(); });

test('lets-go: whoever passes out drops what they hold, and a cigar goes on burning', () => {
  const smoker = { traits: { smoker: true, curious: 0, nervous: 0 }, target: true };
  { const { w, p } = meal('ashtray', 'smoke', smoker); p.doze(w.emit('seasoned', { at: p.pos, who: p })); assert.ok(p.asleep); assert.equal(w.events.find(e => e.kind === 'dropped')?.what, 'cigar'); assert.ok(w.embers.some(e => e.heat > 100 && flat(e.at, p.pos) < 0.6), 'an ember beside them'); w.physics.free(); }
  { const { w, p } = meal('humidor', 'smoke', smoker); w.pour('spirits', 3, { ...p.pos }, 18, w.emit('gadget', { gadget: 'slick', at: p.pos, loud: 0 })); p.doze(w.emit('gadget', { gadget: 'nightcap', at: p.pos, who: p })); w.run(20); assert.equal(p.dead?.how, 'burned', kinds(w).slice(-8).join(' ')); assert.match(story(w, p), /cigar/i); w.physics.free(); }
  { const { w, p } = meal('champagne_bottle', 'drink'); p.knock(6, w.emit('hurt', { at: p.pos, who: p })); assert.equal(w.events.find(e => e.kind === 'dropped')?.what, 'glass'); w.physics.free(); }
  { const { w, p } = meal('soup_tureen', 'eat'); p.doze(w.emit('gadget', { gadget: 'nightcap', at: p.pos, who: p })); p.die('drowned', w.events.find(e => e.kind === 'dropped')); assert.match(story(w, p), /dropped a plate/); w.physics.free(); }
  { const { w, p } = meal('ashtray', 'smoke', { ...smoker, traits: { ...smoker.traits, allergy: 'nuts' } }); p.swell(0, w.emit('gadget', { gadget: 'seasoning', at: p.pos })); w.run(0.3); assert.equal(count(w, 'dropped'), 1); w.physics.free(); }
});
test('lets-go: what is already flying is no longer in their hand', () => {
  const { w, t, p } = meal('cream_siphon', 'eat'), from = { ...t.pos }; w.shoot(t, 'cartridge'); w.run(1); assert.ok(p.down > 0, 'it knocks them over'); assert.ok(flat(t.pos, from) > 5, `it stopped after ${flat(t.pos, from).toFixed(1)} m`); w.physics.free();
});
test('lets-go: empty hands drop nothing', () => { const { w, p } = meal('leather_armchair', 'sit'); p.doze(w.emit('gadget', { gadget: 'nightcap', at: p.pos, who: p })); assert.equal(count(w, 'dropped') + count(w, 'near_miss'), 0); assert.ok(p.slumped, 'still in the chair'); w.physics.free(); });

const busy = (type, verb, seed, y = 0) => { const w = lab({ seed }), t = w.add(type, at(0, y, 0)), p = who(w, 0, 3, { target: true }); w.run(0.3); assert.ok(doing(w, p, t, verb, 8), `${type} ${verb}`); w.run(1.2); assert.ok(p.using, 'still at it'); return { w, t, p }; };
const slid = (w, p) => w.events.some(e => ['slipped', 'thrown'].includes(e.kind) && e.who === p) || p.dead?.how === 'electrocuted';
for (const [type, verb, y] of [['disco_ball', 'dance', 5], ['treadmill', 'exercise', 0], ['belt_massager', 'jiggle', 0]]) for (const shell of ['slick', 'frost']) test(`on-the-spot: ${shell} under somebody at the ${type} (${verb}) takes their feet away`, () => {
  let n = 0; for (let seed = 1; seed <= 8; seed++) { const { w, t, p } = busy(type, verb, seed, y); gadget(w, shell, type === 'treadmill' ? on(t, 'belt') : floor(p.pos)); w.run(8); if (slid(w, p)) n++; w.physics.free(); } assert.ok(n >= 7, `${n} of 8`);
});
test('on-the-spot: oil poured where the runner stands lies on the belt, from whatever height', () => { let n = 0; for (let seed = 1; seed <= 8; seed++) { const { w, p } = busy('treadmill', 'exercise', seed); gadget(w, 'slick', floor(p.pos)); w.run(8); if (slid(w, p)) n++; w.physics.free(); } assert.ok(n >= 7, `${n} of 8`); });
test('on-the-spot: a runner who slips is flung off the belt', () => { const { w, t, p } = busy('treadmill', 'exercise', 3); gadget(w, 'slick', on(t, 'belt')); w.run(6); const e = w.events.find(e => e.kind === 'thrown' && e.who === p); assert.ok(e, kinds(w).slice(-8).join(' ')); assert.ok(mine(w, e)); assert.ok(w.chain(e).some(c => c.kind === 'slipped')); w.physics.free(); });
test('on-the-spot: dry feet, standing still, and what only wets the floor below the belt change nothing', () => {
  { const { w, p } = busy('disco_ball', 'dance', 1, 5); w.run(10); assert.ok(!slid(w, p)); w.physics.free(); }
  { const { w, p } = busy('ashtray', 'smoke', 1); gadget(w, 'slick', floor(p.pos)); w.run(8); assert.ok(!slid(w, p), 'standing in it is safe'); w.physics.free(); }
  { const { w, t, p } = busy('treadmill', 'exercise', 1); w.pour('oil', 3, at(t.pos.x + 1.1, 0, t.pos.z), 15, w.emit('spill', { at: at(1.1, 0, 0), loud: 0 })); w.run(8); assert.ok(!slid(w, p), 'the belt is dry'); w.physics.free(); }
});
test('on-the-spot: marbles under a dancer do the same', () => { let n = 0; for (let seed = 1; seed <= 8; seed++) { const { w, p } = busy('disco_ball', 'dance', seed, 5), t = w.add('billiard_table', at(p.pos.x + 1.2, 0, p.pos.z)); t.scattered = { r: 2.4, slip: 0.8, cause: w.emit('scatter', { thing: t, loud: 0 }) }; w.run(8); if (slid(w, p)) n++; w.physics.free(); } assert.ok(n >= 7, `${n} of 8`); });

const peppered = (type, part, o = {}, x = 1.4) => { const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, x, 0, o); w.run(0.5); return { w, t, p, go: () => w.breakPart(t, t.parts[part], { dir: { x: 0.1, y: 0, z: -1 }, cause: w.emit('gadget', { at: { ...t.pos }, loud: 0 }), how: 'test' }) }; };
for (const [type, part] of [['pepper_mill', 'cap'], ['spice_rack', 'jars']]) test(`pepper: a broken ${type} makes everybody near it sneeze, once, and nobody across the room`, () => {
  const { w, p, go } = peppered(type, part), far = who(w, 8, 0, { name: 'Far Off' }); go(); w.run(3); const all = w.events.filter(e => e.kind === 'sneeze'); assert.equal(all.length, 1, kinds(w).join(' ')); assert.ok(all[0].who === p); assert.ok(mine(w, all[0])); assert.ok(!w.events.some(e => e.who === far && e.kind === 'startled')); w.run(12); assert.equal(count(w, 'sneeze'), 1); w.physics.free();
});
test('pepper: a bullet through the mill lets it out, wherever it hits, and only once', () => {
  for (const part of ['body', 'cap']) { const { w, t, p } = peppered('pepper_mill', part); w.shoot(t, part, { x: 0, y: -0.1, z: -1 }); w.run(0.3); assert.equal(count(w, 'dusts'), 1, part); w.run(2); assert.equal(w.events.filter(e => e.kind === 'sneeze' && e.who === p).length, 1, part); w.shoot(t, part, { x: 0, y: -0.1, z: -1 }); w.run(1); assert.equal(count(w, 'dusts'), 1, `${part}, twice`); w.physics.free(); }
});
test('pepper: whoever walks into the cloud sneezes too, and after a while it has settled', () => {
  { const { w, p, go } = peppered('pepper_mill', 'cap', {}, 7); go(); p.goTo(at(-7, 0, 0.6)); w.run(7); assert.equal(count(w, 'sneeze'), 1); w.physics.free(); }
  { const { w, p, go } = peppered('pepper_mill', 'cap', {}, 7); go(); w.run(20); p.goTo(at(-7, 0, 0.6)); w.run(7); assert.equal(count(w, 'sneeze'), 0); w.physics.free(); }
});
test('pepper: a sneeze is a start, so they drop, cut or choke as after any other', () => {
  { const { w, t, p, go } = peppered('pepper_mill', 'cap', { traits: { smoker: true, curious: 0, nervous: 0 } }), a = w.add('ashtray', at(1.4, 0, 0.8)); w.run(0.2); assert.ok(doing(w, p, a, 'smoke')); assert.ok(flat(p.pos, t.pos) < 2); go(); w.run(2); const e = w.events.find(e => e.kind === 'dropped'); assert.equal(e?.what, 'cigar'); assert.ok(w.chain(e).some(c => c.kind === 'sneeze')); w.physics.free(); }
  { let n = 0; for (let seed = 1; seed <= 6; seed++) { const w = lab({ seed }), t = w.add('pepper_mill', at(0.9, 0, 0)), s = w.add('soup_tureen', at(0, 0, 0)), p = who(w, 0, 3); w.run(0.3); assert.ok(doing(w, p, s, 'eat', 8)); w.breakPart(t, t.parts.cap, { dir: { x: 0.1, y: 0, z: -1 }, cause: w.emit('gadget', { at: { ...t.pos }, loud: 0 }), how: 'test' }); w.run(2); const e = w.events.find(e => e.kind === 'choking'); if (e && w.chain(e).some(c => c.kind === 'sneeze')) n++; w.physics.free(); } assert.ok(n >= 3, `${n} of 6`); }
  { const w = lab(), t = w.add('spice_rack', at(0, 1.2, -0.6)), s = w.add('meat_slicer', at(0, 0, 0)), p = who(w, 0, 3, { role: 'chef' }); w.run(0.3); if (doing(w, p, s, 'cook', 8)) { w.breakPart(t, t.parts.jars, { dir: { x: 0.1, y: 0, z: -1 }, cause: w.emit('gadget', { at: { ...t.pos }, loud: 0 }), how: 'test' }); w.run(2); const e = w.events.find(e => e.kind === 'hurt' && e.how === 'cut'); assert.ok(e && w.chain(e).some(c => c.kind === 'sneeze'), kinds(w).slice(-8).join(' ')); } w.physics.free(); }
});
