import test from 'node:test';
import assert from 'node:assert/strict';
import { deafness, drawn } from '../src/sim/lure.js';
import { rehearse } from '../src/sim/rehearse.js';
import { say, sayLive, inspect } from '../src/sim/inspector.js';
import { Person } from '../src/sim/person.js';
import { World } from '../src/sim/world.js';
import { at, lab, gadget } from './bench.js';
import { twin } from './twin.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (w, kind) => w.events.filter(e => e.kind === kind), plain = { curious: 0.5, nervous: 0.3 };
const add = (w, x, z, traits = {}, more = {}) => { const { y = 0, ...rest } = more, p = new Person(w, { name: 'Ada Quill', ...rest, traits: { ...plain, ...traits }, at: { x, y, z } }); p.wander = false; w.people.push(p); return p; };
const wall = (w, x, y = 1.4, z = -13.95) => w.emit('shot', { at: at(x, y, z), part: 'wall', loud: 0.45, dir: { x: 0, y: -0.05, z: -1 } });
const same = (a, b, note = '') => assert.ok(a === b, `${note} ${a?.name ?? a?.who?.name ?? a?.mood ?? a} instead of ${b?.name ?? b}`);
const until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); };
const vague = (d, note = '') => assert.deepEqual(d && { ...d, who: d.who?.name ?? null }, { who: null, mood: 'unsure', to: null, shots: 1 }, note);
const doubt = (d, p, note = '') => { same(d?.who, p, note); assert.deepEqual({ mood: d.mood, to: d.to, shots: d.shots }, { mood: 'unsure', to: null, shots: 1 }, note); };
const HOLE = at(0, 1.4, -13.95), into = (hole, seconds = 9) => make => twin(() => ({ w: make() }), m => drawn(m.w, hole), m => m.w.emit('shot', { at: hole, part: 'wall', loud: 0.45, dir: { x: 0, y: -0.05, z: -1 } }), { seconds }), wallTwin = into(HOLE);
const comes = (r, i, note = '') => { assert.ok(r.same, `${note} two different worlds`); same(r.p, r.w.people[i], note); assert.ok(['first', 'together'].includes(r.verdict), `${note} ${r.verdict}`); assert.ok(r.place && !r.early, `${note} ${r.off} m off`); assert.deepEqual(r.others.map(s => s.q.name), [], note); };
const nobody = (r, note = '') => { assert.ok(r.same, note); assert.equal(r.said, null, note); assert.deepEqual(r.reacted.map(s => `${s.q.name} ${s.how}`), [], note); };
const suite = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: at(-8, 0, -8), max: at(8, 5, 0) }); w.addRoom({ id: 'bar', min: at(8, 0, -8), max: at(20, 5, 0) }); w.addRoom({ id: 'far', min: at(20, 0, -8), max: at(32, 5, 0) }); w.link('hall', 'bar', at(8, 0, -4)); w.link('bar', 'far', at(20, 0, -4)); return w; };

test('a shot into the wall brings the nearest person to the spot that was predicted, for about five seconds', () => {
  const w = lab(), p = add(w, 3, -8), hole = at(0, 1.4, -13.95), d = drawn(w, hole); same(d.who, p); assert.equal(d.mood, 'curious'); assert.ok(flat(d.to, hole) < 1.1, `${flat(d.to, hole)}`); assert.equal(d.to.y, 0);
  const s = wall(w, 0); assert.equal(p.alert, 1); const e = of(w, 'lured')[0]; same(e.who, p); assert.equal(e.mood, 'curious'); assert.equal(e.cause, s); assert.equal(e.loud, 0); const from = { ...p.pos }; w.run(1.3); assert.ok(flat(p.pos, from) > 0.1, 'did not start within about a second');
  assert.ok(until(w, 6, () => p.reaction?.kind === 'inspect')); assert.ok(flat(p.pos, d.to) < 0.4, `${flat(p.pos, d.to)}`); assert.deepEqual(p.reaction.at, s.at); const since = w.time; assert.ok(until(w, 8, () => p.freeze <= 0)); assert.ok(Math.abs(w.time - since - 5) < 0.5, `${w.time - since} s`);
});
test('drawn only predicts: it changes nothing and says the same thing twice', () => {
  const run = asks => { const w = lab(); w.add('billiard_table', at(-2, 0, -11)); w.add('chandelier', at(0, 5, 0)); const p = add(w, 3, -8), log = []; for (let i = 0; i < 60; i++) { if (asks) { const a = drawn(w, at(-2, 0, -9)), b = drawn(w, at(-2, 0, -9)); assert.deepEqual(a?.to, b?.to); same(a?.who, b?.who); } if (i === 20) wall(w, -2); w.run(0.1); log.push(p.pos.x, p.pos.z, p.alert); } return [JSON.stringify(log), w.events.length, w.random()]; };
  assert.deepEqual(run(true), run(false));
});
test('the nearest comes, not the nosiest; on a near tie the target does', () => {
  comes(wallTwin(() => { const w = lab(); add(w, 3, -10); add(w, -7, -10, { curious: 1 }); return w; }), 0, 'nosy further off');
  comes(wallTwin(() => { const w = lab(); add(w, 3, -10); add(w, -3.7, -10, {}, { target: true }); return w; }), 1, 'near tie'); comes(wallTwin(() => { const w = lab(); add(w, 3, -10); add(w, -6, -10, {}, { target: true }); return w; }), 0, 'target clearly further off');
});
test('about nine metres is far enough, and nosy people come from further', () => {
  for (const [z, curious, near] of [[-6, 0.5, true], [-3, 0.5, false], [-3, 0.95, true], [3, 0.95, false]]) { const r = into(at(0, 0, -13.9), 14)(() => { const w = lab(); add(w, 0, z, { curious }); return w; }); if (near) comes(r, 0, `${z} ${curious}`); else nobody(r, `${z} ${curious}`); }
});
test('people hear it through an open door, not two rooms away', () => {
  const w = suite(), p = add(w, 10, -4), hole = at(4, 1.4, -7.95), d = drawn(w, hole); same(d.who, p); wall(w, 4, 1.4, -7.95); assert.ok(until(w, 9, () => p.reaction?.kind === 'inspect')); assert.equal(p.room.id, 'hall'); assert.ok(flat(p.pos, d.to) < 0.4);
  const v = suite(); add(v, 21, -4); same(drawn(v, at(7, 1.4, -4)), null);
});
test('jumpy people walk about five metres directly away', () => {
  const w = lab(), p = add(w, 2, 0, { nervous: 0.9, curious: 0.15 }), hole = at(0, 0, 0), d = drawn(w, hole); same(d.who, p); assert.equal(d.mood, 'afraid'); assert.ok(Math.abs(flat(d.to, p.pos) - 5) < 0.5); assert.ok(Math.abs(d.to.z) < 0.8 && d.to.x > 6, JSON.stringify(d.to));
  w.emit('shot', { at: hole, part: 'wall', loud: 0.1 }); w.run(6); assert.ok(flat(p.pos, d.to) < 0.4); assert.equal(of(w, 'lured')[0].mood, 'afraid'); assert.match(say(of(w, 'lured')[0]), /Ada Quill/);
});
test('stolid people let the first one go and come on the second within eight seconds', () => {
  for (const [wait, comes] of [[3, true], [10, false]]) { const w = lab(), p = add(w, 3, -8, { curious: 0.1 }), hole = at(0, 1.4, -13.95), d = drawn(w, hole); same(d.who, p); assert.equal(d.mood, 'curious'); assert.equal(d.shots, 2); wall(w, 0); assert.equal(of(w, 'lured').length, 0); w.run(wait); assert.ok(flat(p.pos, at(3, 0, -8)) < 0.01); assert.equal(p.alert, 0); assert.equal(drawn(w, hole).shots, comes ? 1 : 2); wall(w, 0); w.run(6); assert.equal(flat(p.pos, d.to) < 0.4, comes, `after ${wait} s`); }
});
test('the second shot makes them look round first and walk slower, the third alarms them and they leave; then it wears off', () => {
  const w = suite(), p = add(w, 2, -4), hole = at(-1, 1.4, -7.95), shoot = (x = -1) => wall(w, x, 1.4, -7.95), pace = () => { let v = 0; for (let i = 0; i < 80; i++) { w.run(0.1); if (p.path.length) v = Math.max(v, p.speed); } return v; };
  shoot(); const brisk = pace(); assert.equal(p.alert, 1); const far = at(4, 1.4, -7.95); let d = drawn(w, far); assert.equal(d.mood, 'wary'); shoot(4); assert.equal(p.alert, 2); assert.ok(until(w, 2, () => p.reaction?.kind === 'suspect')); const slow = pace(); assert.ok(slow > 0 && slow < brisk * 0.7, `${slow} after ${brisk}`); assert.ok(flat(p.pos, d.to) < 0.4);
  d = drawn(w, hole); assert.equal(d.mood, 'afraid'); same(d.who, p); const s = shoot(); assert.equal(p.alert, 3); const e = of(w, 'alarmed')[0]; same(e.who, p); assert.equal(e.cause, s); assert.equal(e.loud, 0); assert.match(say(e), /Ada Quill/); assert.equal(of(w, 'lured').length, 2);
  assert.ok(until(w, 2, () => p.reaction?.kind === 'alarmed')); assert.ok(p.path.length && p.freeze > 0); assert.ok(until(w, 9, () => p.room.id === 'bar')); assert.ok(until(w, 6, () => flat(p.pos, d.to) < 0.4)); const beside = () => drawn(w, { ...p.pos, x: p.pos.x + 1 }), left = () => w.time - e.time; assert.equal(beside(), null, 'lured while alarmed'); assert.ok(deafness(w, p) > 0 && deafness(w, p) < 1);
  assert.ok(until(w, 9, beside)); assert.ok(left() > 6 && left() < 9, `deaf for ${left()} s`); assert.equal(deafness(w, p), 0); assert.equal(p.alert, 1); assert.equal(beside().mood, 'wary'); assert.ok(until(w, 40, () => p.alert === 0)); assert.equal(beside().mood, 'curious');
});
test('one step wears off in about twenty-five seconds', () => { const w = lab(), p = add(w, 3, -8); wall(w, 0); w.run(23); assert.equal(p.alert, 1); w.run(4); assert.equal(p.alert, 0); });
test('a bullet close by the head counts double', () => {
  const w = lab(), p = add(w, 0, -8), past = { at: at(0.3, 1.4, -13.95), part: 'wall', loud: 0.45, dir: { x: 0, y: -0.02, z: -1 } }; assert.equal(drawn(w, past.at, { dir: past.dir }).mood, 'wary'); w.emit('shot', past); assert.equal(p.alert, 2);
  const v = lab(), q = add(v, 3, -8); v.emit('shot', past); assert.equal(q.alert, 1);
});
test('they go back to what they were doing', () => {
  const w = lab(), t = w.add('writing_desk', at(5, 0, -8)), p = add(w, 4, -5); w.run(0.3); p.goUse(t, 'read'); assert.ok(until(w, 8, () => p.using?.thing === t)); p.using.left = 60; wall(w, 0); assert.ok(until(w, 9, () => p.reaction?.kind === 'inspect')); assert.ok(until(w, 14, () => p.using?.thing === t)); assert.equal(p.using.verb, 'read');
});
test('something begun in the moment before they react is not forgotten', () => {
  const w = lab(), t = w.add('writing_desk', at(5, 0, -8)), p = add(w, 3.5, -6.5); w.run(0.3); wall(w, 0); w.run(0.3); p.goUse(t, 'read'); assert.ok(until(w, 9, () => p.reaction?.kind === 'inspect')); assert.ok(until(w, 14, () => p.using?.thing === t));
});
test('a second shot while they look at the first hole does not make them forget what they were doing', () => {
  const w = lab(), t = w.add('writing_desk', at(5, 0, -8)), p = add(w, 4, -5); w.add('billiard_table', at(-6, 0, 0)); w.run(0.3); p.goUse(t, 'read'); assert.ok(until(w, 8, () => p.using?.thing === t)); wall(w, 0); assert.ok(until(w, 9, () => p.reaction?.kind === 'inspect')); w.run(1); p.wander = true; p.idle = 0.1; wall(w, 3, 0.3); w.run(0.6); assert.ok(!p.path.length && !p.using, 'wandered off'); assert.ok(until(w, 12, () => p.lure?.phase === 'look')); assert.ok(until(w, 14, () => p.using?.thing === t));
});
test('whoever uses the thing that is hit stays with it, and somebody else comes', () => {
  const r = twin(() => { const w = lab(), t = w.add('writing_desk', at(0, 0, 0)), p = add(w, 2, 0); add(w, 6, 0); w.run(0.3); p.goUse(t, 'read'); assert.ok(until(w, 8, () => p.using)); p.using.left = 60; return { w, t, part: Object.values(t.parts).find(p => p.role === 'body').name, stood: { ...p.pos } }; }, ({ w, t, part }) => drawn(w, t.pos, { thing: t, part }), ({ w, t, part }) => w.shoot(t, part), { seconds: 9 });
  comes(r, 1); const [p] = r.w.people; assert.ok(p.using?.thing === r.t); assert.ok(flat(p.pos, r.stood) < 0.05); assert.equal(p.alert, 0);
});
test('nobody comes who is down, fleeing, at a job or on an errand', () => {
  for (const [name, hold] of [['down', p => p.knock(20, null)], ['fleeing', p => p.flee(at(4, 0, -4), null)], ['a job', (p, w) => { p.job = { who: p, role: p.role }; }], ['an errand', (p, w) => p.goTo(at(9, 0, 9), { why: w.emit('letter', { who: p }) })]]) {
    const make = more => () => { const w = lab(), p = add(w, 3, -8); hold(p, w); if (more) add(w, 4, -7, {}, { name: 'Bram Holt' }); return w; }; nobody(into(HOLE, 6)(make(false)), name); comes(wallTwin(make(true)), 1, name);
  }
});
test('a danger beats curiosity', () => { const w = lab(), p = add(w, 3, -8), s = wall(w, 0); w.run(1.5); p.flee(at(0, 0, -12), s); w.run(3); assert.ok(p.fleeing); assert.ok(flat(p.pos, at(0, 0, -13.95)) > 6); assert.ok(!p.lure); });
test('a telephone that rings is answered by whoever it is for', () => {
  const w = suite(), t = w.add('telephone', at(18, 0, -4)), p = add(w, 0, -4), q = add(w, 16, -4); t.owner = p; w.run(0.2); const d = drawn(w, t.pos, { thing: t }); same(d.who, p); w.shoot(t, 'bell'); w.run(18); assert.equal(of(w, 'lured').length, 0); assert.ok(flat(p.pos, d.to) < 0.4, `${flat(p.pos, d.to)}`); assert.deepEqual([q.pos.x, q.pos.z], [16, -4]);
});
test('a very nervous person who will run from a loud thing is shown where they really run to', () => {
  const w = suite(), t = w.add('balloon_arch', at(0, 0, -4)), p = add(w, 4, -4, { nervous: 0.9 }); w.run(0.3); const d = drawn(w, t.pos, { thing: t, part: 'balloons' }); same(d.who, p); assert.equal(d.mood, 'afraid'); assert.ok(d.to.x > 9, JSON.stringify(d.to)); w.shoot(t, 'balloons'); w.run(0.5); assert.ok(p.fleeing); assert.equal(of(w, 'lured').length, 0); assert.ok(until(w, 9, () => !p.path.length)); assert.ok(flat(p.pos, d.to) < 0.4); assert.equal(p.alert, 1);
  const v = suite(), u = v.add('balloon_arch', at(0, 0, -4)), q = add(v, 4, -4); v.run(0.3); assert.equal(drawn(v, u.pos, { thing: u, part: 'balloons' }).mood, 'curious'); assert.ok(q.able);
});
test('what only turns loud, moves or burns after the hit is not predicted, but people still react to it', () => {
  for (const [type, part] of [['candelabra', 'stem'], ['bookcase', 'wall bracket']]) { const r = twin(() => { const w = lab(), t = w.add(type, at(0, 0, 0)); const p = add(w, 4, 0); w.run(0.3); return { w, t, p, part: t.parts[part] ? part : Object.values(t.parts).find(p => p.role === 'support').name }; }, ({ w, t, p, part }) => { doubt(drawn(w, t.pos, { thing: t }), p, type); return drawn(w, t.pos, { thing: t, part }); }, ({ w, t, part }) => w.shoot(t, part), { seconds: 8 }); assert.deepEqual([r.same, r.said.mood, r.said.who, r.said.to, r.verdict], [true, 'unsure', 0, null, 'first'], type); assert.deepEqual(r.reacted.map(s => s.q.name), ['Ada Quill'], type); }
});
test('a prediction does not depend on what was looked at before', () => {
  const of = high => { const w = lab(), t = w.add('oil_painting', at(0, high, -7.9)); return JSON.stringify(rehearse(w, t, 'wire').later.map(e => [e.kind, +e.time.toFixed(2)])); }; const low = of(0.3), high = of(2.2); assert.notEqual(low, high); assert.equal(of(0.3), low);
});
test('no spot is shown where the hit leaves something slippery on the floor', () => {
  for (const [type, part] of [['writing_desk', 'drawer lock'], ['sprinkler', 'head']]) { const w = lab(), t = w.add(type, at(0, type === 'sprinkler' ? 2.8 : 0, 0)), p = add(w, 4, 0); w.run(0.3); assert.ok(t.parts[part], type); doubt(drawn(w, t.pos, { thing: t, part }), p, type); }
});
test('what somebody walks to a thing for can be read, also when they go back to it after a shot', () => {
  const w = lab(), t = w.add('writing_desk', at(-6, 0, 0)), p = add(w, 5, 0); w.run(0.3); p.goUse(t, 'read'); assert.equal(p.goal.verb, 'read'); w.run(0.5); w.emit('shot', { at: at(5, 1, 3), part: 'wall', loud: 0.1, dir: { x: 0, y: 0, z: 1 } });
  assert.ok(until(w, 8, () => p.lure?.phase === 'look')); assert.ok(until(w, 12, () => p.goal?.use === t)); assert.equal(p.goal.verb, 'read');
  const v = lab(), phone = v.add('telephone', at(0, 0.8, 0)), q = add(v, 4, 0); v.run(0.3); v.shoot(phone, 'bell'); assert.ok(until(v, 3, () => q.goal?.use === phone)); assert.equal(q.goal.verb, 'answer');
});
const alight = (w, x, z) => { const t = w.add('banquet_table', at(x, 0, z)); w.run(0.2); w.ignite(t, w.emit('test')); w.run(1); assert.ok(t.burning); return t; };
test('nobody is drawn into a room where something large burns: they only look over, and are shown without a place', () => {
  const w = suite(), hole = at(10, 1, -7.95), shoot = () => w.emit('shot', { at: hole, part: 'wall', loud: 0.45, dir: { x: 0, y: 0, z: -1 } }), p = add(w, 5, -4); w.run(0.2); same(drawn(w, hole)?.who, p); alight(w, 17, -5); doubt(drawn(w, hole), p); const from = { ...p.pos }; shoot(); w.run(2); assert.equal(of(w, 'lured').length, 0); assert.ok(flat(p.pos, from) < 0.1); assert.equal(p.alert, 0); assert.equal(p.reaction?.kind, 'suspect'); assert.ok(Math.cos(p.yaw - Math.atan2(hole.x - p.pos.x, hole.z - p.pos.z)) > 0.99);
  const r = into(hole)(() => { const w = suite(); add(w, 5, -4); add(w, 5.5, -3, {}, { name: 'Bram Holt' }).drunk = 0.8; w.run(0.2); alight(w, 17, -5); return w; }); comes(r, 1, 'a drunk does not see it'); assert.equal(r.p.room.id, 'bar'); assert.ok(r.w.people[0].pos.x < 8);
});
test('a telephone in a burning room rings, and nobody is said to answer it', () => {
  const w = suite(), t = w.add('telephone', at(10, 0.8, -7)), p = add(w, 5, -4); t.owner = p; w.run(0.2); same(drawn(w, t.pos, { thing: t, part: 'bell' })?.who, p); alight(w, 17, -5); same(drawn(w, t.pos, { thing: t, part: 'bell' }), null); w.shoot(t, 'bell'); w.run(2); assert.equal(of(w, 'answers').length, 0); assert.ok(p.pos.x < 8);
});
test('nobody runs into a burning room, and the prediction knows it', () => {
  const run = burns => { const w = suite(), t = w.add('balloon_arch', at(15, 0, -4)), p = add(w, 12, -4, { nervous: 0.9 }); w.run(0.2); if (burns) alight(w, 2, -6); const d = drawn(w, t.pos, { thing: t, part: 'balloons' }); assert.equal(d.mood, 'afraid'); w.shoot(t, 'balloons'); w.run(0.5); assert.ok(p.fleeing); assert.ok(until(w, 9, () => !p.path.length)); assert.ok(flat(p.pos, d.to) < 0.4, `${flat(p.pos, d.to)}`); return d.to.x; };
  assert.ok(run(false) < 8); assert.ok(run(true) > 8);
});
test('whoever is eating close to the hole may choke on the fright, so nobody is shown', () => {
  const eats = x => { const w = lab(), t = w.add('banquet_table', at(x, 0, 0)), p = add(w, x, 2); w.run(0.3); p.goUse(t, 'eat'); assert.ok(until(w, 8, () => p.using?.verb === 'eat')); p.using.left = 60; return [w, p, { x: p.pos.x, y: 0, z: p.pos.z + 2 }]; };
  const [w, p, hole] = eats(0); vague(drawn(w, hole)); let choked = 0; for (let k = 0; k < 6; k++) { const [v, q, h] = eats(k - 3); v.emit('shot', { at: h, part: 'wall', loud: 0.1, dir: { x: 0, y: -1, z: -0.2 } }); v.run(0.5); if (of(v, 'choking').some(e => e.who === q)) choked++; } assert.ok(choked >= 3, `${choked} of 6 choked`);
  assert.ok(p.able); same(drawn(w, { ...hole, z: hole.z + 4 })?.who, p);
});
test('whoever is near may run to help somebody who chokes on the fright, so they are shown without a place', () => {
  const table = (x, verb) => { const w = lab(), t = w.add('banquet_table', at(x, 0, -6)), q = add(w, x, -4, {}, { name: 'Bram Holt' }), p = add(w, x + 2.5, -10); w.run(0.3); if (verb) { q.goUse(t, verb); assert.ok(until(w, 8, () => q.using?.verb === verb)); q.using.left = 60; } return [w, q, p, at(q.pos.x, 1.4, -13.95), { dir: { x: 0, y: -0.05, z: -1 } }]; };
  const [w, , p, hole, how] = table(0); same(drawn(w, hole, how)?.who, p); let helped = 0;
  for (let k = 0; k < 6; k++) { const [v, q, o, h, by] = table(k - 3, 'eat'); doubt(drawn(v, h, by), o); wall(v, h.x); v.run(8); if (of(v, 'saved').some(e => e.who === o && e.with === q)) helped++; } assert.ok(helped >= 3, `${helped} of 6 ran to help`);
});
test('what somebody drops in fright may need the cleaner, so the nearest is shown without a place', () => {
  const dir = { x: 0, y: -0.05, z: -1 }, bar = verb => twin(() => { const w = lab(), t = w.add('champagne_tower', at(1.6, 0, -4)), q = add(w, 0, -4, {}, { name: 'Bram Holt' }); add(w, 2.5, -9, {}, { role: 'cleaner' }); w.run(0.3); if (verb) q.using = { thing: t, verb, t: 2, left: 60 }; return { w }; }, ({ w }) => drawn(w, HOLE, { dir }), ({ w }) => w.emit('shot', { at: HOLE, part: 'wall', loud: 0.45, dir }), { seconds: 9 });
  comes(bar(null), 1, 'nobody drinks'); const r = bar('drink'); assert.ok(of(r.w, 'dropped').length, 'nothing was dropped'); assert.deepEqual(r.reacted.map(s => [s.q, s.how]).filter(([q]) => q === r.w.people[1]).map(([, how]) => how), ['is drawn']); assert.ok(of(r.w, 'cleaned').length + r.w.crowd.jobs.filter(j => j.knows.has(r.w.people[1])).length, 'the cleaner knows nothing of it'); assert.deepEqual([r.said.mood, r.said.who, r.said.to], ['unsure', 1, null]); assert.ok(['first', 'together'].includes(r.verdict), r.verdict);
});
const spilling = (verb, { self = false, role = 'guest', load = null } = {}) => twin(() => { const w = lab(), z = self ? -7 : -4, t = w.add('champagne_tower', at(1.6, 0, z)), q = add(w, 0, z, {}, { name: 'Bram Holt' }); if (!self) add(w, 2.5, -10, {}, { role }); w.run(0.3); if (load) { q.carrying = w.add(load, at(0, 1, -4)); q.carrying.carrier = q; } else if (verb) q.using = { thing: t, verb, t: 2, left: 60 }; return { w }; }, ({ w }) => drawn(w, HOLE, { dir: { x: 0, y: -0.05, z: -1 } }), ({ w }) => w.emit('shot', { at: HOLE, part: 'wall', loud: 0.45, dir: { x: 0, y: -0.05, z: -1 } }), { seconds: 12 });
test('a glass dropped in fright does not matter to a guest: the place stays shown, and they come to it', () => {
  for (const self of [false, true]) { const r = spilling('drink', { self }), i = self ? 0 : 1; assert.ok(of(r.w, 'dropped').length, 'nothing was dropped'); same(r.p, r.w.people[i]); assert.ok(r.said.to, 'no place shown'); assert.ok(['first', 'together'].includes(r.verdict), r.verdict); assert.ok(r.place, `${r.off} m off`); }
});
test('it still does to staff, and so does everything else that people drop or choke on', () => {
  for (const [verb, more] of [['drink', { role: 'cleaner' }], ['drink', { role: 'guard' }], ['smoke', {}], ['eat', {}], [null, { load: 'suitcase' }]]) { const r = spilling(verb, more); same(r.p, r.w.people[1], `${verb} ${more.role ?? more.load ?? ''}`); assert.deepEqual([r.said.mood, r.said.to], ['unsure', null], `${verb} ${more.role ?? more.load ?? ''}`); }
});
test('staff may be called to whatever else a hit brings about, so no place is shown for them; a guest keeps theirs', () => {
  const near = (type, part, role) => { const w = lab(), t = w.add(type, at(0, 0, 0)), p = add(w, 5, 0, {}, { role }); w.run(0.3); assert.ok(t.parts[part], `${type} has no ${part}`); return [drawn(w, t.pos, { thing: t, part, dir: { x: 0, y: -0.1, z: -1 } }), p]; };
  for (const [type, part, why] of [['carving_station', 'wheel', 'it rolls'], ['luggage_trolley', 'rail', 'the bullet may glance off']]) { for (const role of ['cleaner', 'guard', 'engineer', 'chef']) { const [d, p] = near(type, part, role); doubt(d, p, `${why}, ${role}`); } }
  const [d, p] = near('luggage_trolley', 'rail', 'guest'); same(d.who, p); assert.ok(d.to, 'a guest has no job');
});
test('somebody aboard may be killed by the hit, so no place is shown for anybody', () => {
  const lift = aboard => { const w = lab(), t = w.add('lift', at(0, 0, 0)), q = add(w, 1.5, 1.5, {}, { name: 'Bram Holt' }), p = add(w, 5, 3); w.run(0.3); if (aboard) { q.goUse(t, 'ride'); assert.ok(until(w, 12, () => t.ride?.in), 'nobody got in'); w.run(1); } else { q.pos = { x: 0, y: 0, z: 13 }; } return [w, t, q, p]; };
  { const [w, t, , p] = lift(false), d = drawn(w, t.pos, { thing: t, part: 'brake' }); same(d.who, p); assert.ok(d.to, 'nobody is aboard'); }
  const [w, t, q, p] = lift(true); doubt(drawn(w, t.pos, { thing: t, part: 'brake' }), p, 'aboard'); w.shoot(t, 'brake'); w.run(3); assert.ok(q.dead, 'the passenger lives'); assert.ok(p.fleeing || p.goal?.why?.kind === 'body_found' || of(w, 'flees').some(e => e.who === p), 'nobody minds the body');
});
test('a much louder noise covers a shot for a second, and the prediction knows it', () => {
  const w = lab(), p = add(w, 3, -8), hole = at(0, 1.4, -13.95); w.run(0.2); w.emit('thunderclap', { at: at(0, 5, 12), loud: 2.8 }); w.run(0.1); assert.equal(drawn(w, hole), null); wall(w, 0); assert.equal(of(w, 'lured').length, 0);
  const v = lab(), q = add(v, 3, -8); v.run(0.2); v.emit('crash', { at: at(0, 5, 12), loud: 0.4 }); v.run(0.1); same(drawn(v, hole)?.who, q); assert.ok(p.able);
});
test('a hit that frees animals, bares a secret or makes a hand let go of something else shows no place', () => {
  for (const [type, part] of [['beehive', 'lid'], ['secret_letter', 'page'], ['suit_of_armour', 'glove']]) { const w = lab(), t = w.add(type, at(0, 0, 0)); if (t.def.grips) w.add(t.def.grips, at(0.6, 0, 0)); const p = add(w, 4, 0); w.run(0.3); doubt(drawn(w, t.pos, { thing: t, part }), p, type); }
});
test('jumpy people run from what a falling head strikes, so no place is shown when something stands below it', () => {
  const hung = under => { const w = lab(), t = w.add('stag_head', at(0, 2.2, -13.6)); if (under) w.add(under, at(0, 0, -13.4)); add(w, 5, -9, { nervous: 0.9 }); w.run(0.3); return drawn(w, t.pos, { thing: t, part: 'mount' }); };
  assert.equal(hung(null)?.who?.name, 'Ada Quill'); for (const under of ['cello', 'carving_station']) { const d = hung(under); doubt(d, d?.who, under); assert.equal(d.who?.name, 'Ada Quill'); }
});
test('whoever drops a glass from fright brings somebody, so the answer is not nobody', () => {
  const w = lab(), p = add(w, 0.6, -13.4, { curious: 0.1 }), hole = at(0, 1.4, -13.95), dir = { x: 0, y: 0, z: -1 }, bar = w.add('champagne_tower', at(1.6, 0.9, -13.2)); w.run(0.2); assert.equal(drawn(w, hole, { dir }).shots, 2); p.using = { thing: bar, verb: 'drink', t: 2 }; vague(drawn(w, hole, { dir }));
});
test('no answer means that nobody comes: whoever is called by what the hit does counts too', () => {
  const far = (role, type = 'chandelier', y = 5, part = 'chain') => { const w = lab({ min: { x: -40, y: 0, z: -40 }, max: { x: 40, y: 9, z: 40 } }), t = w.add(type, at(-30, y, 0)); if (role) { const p = add(w, 30, 0, { curious: 0.3 }, { role }); p.yaw = Math.PI / 2; } w.run(0.3); return [w, t, part]; };
  { const [w, t, part] = far(null); same(drawn(w, t.pos, { thing: t, part }), null); } { const [w, t, part] = far('engineer'); vague(drawn(w, t.pos, { thing: t, part }), 'engineer'); w.shoot(t, part); assert.ok(until(w, 8, () => w.people[0].goal?.why)); }
  { const [w, t] = far('guest', 'fire_alarm', 1.6, 'call point'); vague(drawn(w, t.pos, { thing: t, part: 'call point' }), 'alarm'); w.shoot(t, 'call point'); w.run(1.5); assert.equal(w.people[0].goal?.why.kind, 'alarm'); }
});
test('only a stolid person near: one more shot at the same place is announced, unless the first already stirs somebody', () => {
  const w = lab(), t = w.add('writing_desk', at(0, 0, 0)), top = Object.values(t.parts).find(p => p.role === 'body').name, p = add(w, 4, 0, { curious: 0.1 }); w.run(0.3); const d = drawn(w, t.pos, { thing: t, part: top }); same(d.who, p); assert.equal(d.shots, 2); w.shoot(t, top); w.run(1); assert.equal(of(w, 'lured').length, 0); w.shoot(t, top); assert.ok(until(w, 9, () => p.lure?.phase === 'look')); assert.ok(flat(p.pos, d.to) < 0.4);
  const q = add(w, -5, 0); same(drawn(lab(), at(0, 1, -13.95)), null); assert.ok(q.able);
});
test('a noise nobody made still brings the most curious', () => { const w = lab(), near = add(w, 3, 0), nosy = add(w, -7, 0, { curious: 1 }); w.emit('bang', { at: at(0, 1, 0), loud: 0.8 }); w.run(6); same(of(w, 'investigates')[0].who, nosy); assert.equal(near.alert, 0); assert.equal(of(w, 'lured').length, 0); });
test('one shot draws one person, even when what it hit makes a noise', () => { const w = lab(), t = w.add('reception_bell', at(0, 0, 0)); add(w, 3, 0); add(w, -5, 0, { curious: 1 }); w.shoot(t, 'dome'); w.run(4); assert.equal(of(w, 'lured').length, 1); assert.equal(of(w, 'investigates').length, 0); });
test('a gadget that makes a noise draws the nearest too', () => { const r = twin(() => { const w = lab(); add(w, 3, 0); add(w, -5, 0, { curious: 1 }); return { w }; }, ({ w }) => drawn(w, at(0, 0, 0)), ({ w }) => gadget(w, 'whistler', { at: at(0, 0, 0) }), { seconds: 8 }); comes(r, 0); assert.ok(flat(r.w.people[1].pos, at(-5, 0, 0)) < 0.05); });
test('beside something loose that is hit the place stays free when the bullet nudges it', () => {
  for (const side of [-1, 1]) for (const i of [0, 1, 2, 3, 36, 37, 38, 39]) { const w = lab(), t = w.add('alphorn', at(i * 0.01, 0, -4)), p = add(w, side * 5, -4); w.run(0.4); const hole = { x: t.pos.x, y: t.pos.y, z: t.pos.z + t.half.z }, dir = { x: side * 0.2, y: -0.1, z: -0.98 }, d = drawn(w, hole, { thing: t, part: 'bell', dir }), was = { ...t.pos }; same(d?.who, p); assert.ok(d.to); w.shoot(t, 'bell', dir, null, hole); assert.ok(until(w, 9, () => p.lure?.phase === 'look')); assert.ok(flat(was, t.pos) > 0.02, 'it was nudged'); assert.ok(flat(p.pos, d.to) < 0.4, `${i} ${side}: ${flat(p.pos, d.to).toFixed(2)} m off`); w.physics.free(); }
});
test('they can be stood under a chandelier, and the claim still knows why they were there', () => {
  const w = lab(), c = w.add('chandelier', at(0, 5, 0)), p = add(w, 6, 3), floor = at(0, 0, 0.3), d = drawn(w, floor); assert.ok(Math.abs(d.to.x) < c.half.x && Math.abs(d.to.z) < c.half.z, JSON.stringify(d.to)); const first = w.emit('shot', { at: floor, part: 'wall', loud: 0.1 }); assert.ok(until(w, 8, () => p.reaction?.kind === 'inspect')); assert.ok(flat(p.pos, d.to) < 0.4);
  w.shoot(c, 'chain'); w.run(2.5); assert.equal(p.dead?.how, 'crushed'); const web = w.web(p.dead.event); assert.ok(web.includes(first)); assert.ok(web.some(e => e.kind === 'lured')); const v = inspect(w, p, []); assert.equal(v.links, 2, v.story.join(' ')); assert.match(v.story.join(' '), /Ada Quill went to see/); assert.ok(sayLive(of(w, 'lured')[0]).length < 40);
});
test('they can be stood at a railing', () => { const r = twin(() => { const w = lab({ min: at(-6, 5, -3), max: at(6, 9, 0), outdoors: true }), t = w.add('balcony_railing', at(0, 5, -0.1)); add(w, -4, -2, {}, { y: 5 }); return { w, t }; }, ({ w, t }) => drawn(w, t.pos, { thing: t, part: 'bars' }), ({ w, t }) => w.shoot(t, 'bars'), { seconds: 8 }); comes(r, 0); assert.ok(r.t.gap({ ...r.p.pos, y: r.t.pos.y }) < 0.9, `${r.t.gap({ ...r.p.pos, y: r.t.pos.y })}`); });
test('the same seed gives the same result', () => { const run = () => { const w = lab({ seed: 9 }), t = w.add('dining_chair', at(1, 0, -4)); add(w, 3, -8); add(w, -4, -9, { nervous: 0.9 }); w.shoot(t, 'leg'); w.run(3); wall(w, 0); w.run(8); return JSON.stringify([w.people.map(p => [p.pos, p.alert]), w.events.map(e => e.kind)]); }; assert.equal(run(), run()); });
