import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from '../src/sim/inspector.js';
import { begin, leap, over, wouldSee } from '../src/sim/attention.js';
import { fallen } from '../src/play/short.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { lab, who, at, gadget, hotel } from './bench.js';

const facing = p => Object.assign(p, { yaw: Math.PI }), RANKS = [0.8, 1, 1.5];
const pull = (w, t, p, to = { x: p.pos.x, y: 1, z: p.pos.z }) => gadget(w, 'winch', { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, dir: { x: 0, y: 0, z: -1 }, to: { at: to, who: p } });
const crowd = (w, n) => Array.from({ length: n }, (_, i) => facing(who(w, 1 + i, 6)));
const open = { outdoors: true };
const cannon = (far, seers, o = open) => { const w = lab(o), p = who(w, 0, 0), q = crowd(w, seers); p.target = true; const t = w.add('signal_cannon', at(far, 0, 0)); w.run(0.5); pull(w, t, p); w.run(3); assert.equal(p.dead?.how, 'crushed'); return { w, p, q, t }; };
const verdicts = (w, p) => RANKS.map(strictness => inspect(w, p, [], { strictness }).verdict);

test('something heavy that flies into somebody unseen is still an accident, only a little odd', () => {
  const { w, p } = cannon(9, 0), r = inspect(w, p); assert.deepEqual(verdicts(w, p), ['accident', 'accident', 'accident']); assert.ok(r.evidence.some(e => /got there/.test(e.text) && e.points > 0 && e.points < 15), JSON.stringify(r.evidence)); w.physics.free();
});

test('one witness makes it suspicious, two make it murder, whatever the rank', () => {
  const one = cannon(9, 1), two = cannon(9, 2); assert.deepEqual(verdicts(one.w, one.p), ['suspicious', 'suspicious', 'suspicious']); assert.deepEqual(verdicts(two.w, two.p), ['murder', 'murder', 'murder']);
  assert.ok(inspect(one.w, one.p).evidence.some(e => /saw the signal cannon move all by itself/.test(e.text))); assert.equal(inspect(two.w, two.p).pay, 0); one.w.physics.free(); two.w.physics.free();
});

test('a death right after something flew past counts for whoever saw it, a later one or one in another room does not', () => {
  for (const [wait, far, verdict] of [[2, 0, 'murder'], [12, 0, 'accident'], [2, 40, 'accident']]) { const w = lab(open), p = who(w, 0, 0, { target: true }), t = w.add('signal_cannon', at(9, 0, 0)), safe = w.add('safe', at(-9, 0, 0)); crowd(w, 2); w.run(0.5); pull(w, t, null, { x: 5, y: 1, z: 0 }); w.run(wait); assert.ok(!p.dead); if (far) p.room = { ...p.room, id: 'elsewhere' }; p.die('crushed', w.emit('crash', { thing: safe, at: p.pos, room: p.room, loud: 0 }), safe); assert.equal(inspect(w, p).verdict, verdict, `${wait} s, ${far}`); w.physics.free(); }
});

test('nobody sees anything in the dark, with their back turned, or asleep', () => {
  const back = q => { q.yaw = 0; q.pos.z = 11; };
  for (const [o, hide] of [[open, back], [open, q => q.doze(null)], [{}, q => (q.world.circuits.get(q.room.circuit).on = false)]]) { const w = lab(o), p = who(w, 0, 0), q = crowd(w, 2); q.forEach(hide); const t = w.add('signal_cannon', at(9, 0, 0)); w.run(0.5); pull(w, t, p); w.run(3); assert.ok(p.dead); assert.equal(inspect(w, p).verdict, 'accident'); w.physics.free(); }
});

test('a short tug that topples something tall is fine in front of everybody', () => {
  const w = lab(open), p = who(w, 0, 0, { target: true }), t = w.add('stuffed_bear', at(1.6, 0, 0)); crowd(w, 4); w.run(0.5); assert.ok(leap(t) > 1.6); pull(w, t, p); w.run(3); assert.ok(p.dead); assert.equal(inspect(w, p).verdict, 'accident'); w.physics.free();
});

test('a witness who dies tells nobody, and a chandelier that falls surprises nobody', () => {
  const { w, p, q } = cannon(9, 1); q[0].die('burned', null); assert.ok(!inspect(w, p).evidence.some(e => /all by itself/.test(e.text))); w.physics.free();
  const v = lab(open), a = who(v, 0, 0), c = v.add('chandelier', at(0, 6, 0)); crowd(v, 4); v.run(0.2); v.shoot(c, 'chain', { x: 0, y: 0, z: -1 }); v.run(3); assert.equal(a.dead?.how, 'crushed'); assert.equal(inspect(v, a).verdict, 'accident'); v.physics.free();
});

test('one innocent death halves the pay and two lose it', () => {
  const pay = n => { const { w, p } = cannon(9, 0); for (let i = 0; i < n; i++) who(w, 8, 8 + i).die('burned', null); const r = inspect(w, p, [], { strictness: 0.8 }); w.physics.free(); return r; }, [none, one, two] = [0, 1, 2].map(pay);
  assert.equal(one.verdict, 'accident'); assert.equal(one.pay, Math.round(none.pay / 2)); assert.equal(two.verdict, 'murder'); assert.equal(two.pay, 0);
});

test('a claim filed before the body is found is worth less suspicion only if the body is well hidden', () => {
  const { w, p } = cannon(9, 0), open = inspect(w, p).suspicion; assert.equal(p.dead.found, false); p.dead.hidden = true; assert.ok(inspect(w, p).suspicion < open); w.physics.free();
});

const evening = () => { const w = hotel(), t = who(w, 3, -6, { name: 'Ingrid Whitlock', target: true }); begin(w); return { w, t }; };
const near = (w, p) => w.emit('shot', { at: { x: p.pos.x + 0.5, y: p.pos.y + 1.4, z: p.pos.z }, part: 'wall', dir: { x: 0, y: 0, z: -1 }, loud: 0.45 });

test('two near misses are one step, a shot further off is none', () => {
  const { w, t } = evening(); w.emit('shot', { at: { x: t.pos.x + 4, y: 1.4, z: t.pos.z }, part: 'wall', dir: { x: 0, y: 0, z: -1 }, loud: 0.45 }); assert.equal(w.alarm.level, 0); near(w, t); assert.equal(w.alarm.level, 0.5); w.run(1); near(w, t); assert.equal(w.alarm.level, 1); w.physics.free();
});

test('a body somebody finds is a step, a guest shot dead is all three', () => {
  const { w, t } = evening(), a = who(w, 8, -8), b = who(w, 6, -8); facing(b); b.yaw = Math.PI / 2; a.die('crushed', w.emit('gadget', { gadget: 'winch', at: a.pos })); w.run(0.5); assert.ok(a.dead.found); assert.equal(w.alarm.level, 1); assert.ok(!t.leaving);
  const c = who(w, 5, -9); w.shootPerson(c, 'body'); w.run(0.6); assert.equal(w.alarm.level, 3); assert.ok(t.leaving); w.physics.free();
});

test('something flying past a witness is one step, however many are watching', () => {
  const { w } = evening(), q = [who(w, 0, -5), who(w, 1, -5)].map(facing), t = w.add('signal_cannon', at(8, 0.1, -10)); w.run(0.3); gadget(w, 'winch', { thing: t, part: 'barrel', at: { ...t.pos }, to: { at: { x: 0, y: 1, z: -10 } } }); w.run(2); assert.ok(q.every(p => w.events.find(e => e.kind === 'dragged').seen.has(p))); assert.equal(w.alarm.level, 1); w.physics.free();
});

test('at the top the target runs for the cable car, and is gone once it is halfway out', () => {
  const { w, t } = evening(); w.add('cable_car', { x: 40, y: 0.02, z: -1 }, { room: 'station' }); for (let i = 0; i < 6; i++) { near(w, t); w.run(0.2); } assert.ok(t.leaving); assert.ok(w.events.some(e => e.kind === 'escapes')); assert.equal(over(w), null);
  for (let i = 0; i < 60 && !t.aboard; i++) w.run(1); assert.ok(t.aboard); assert.equal(over(w), null); w.run(24); assert.equal(over(w), 'away'); w.physics.free();
});

test('whoever is killed on the way out was already running for their life', () => {
  const { w, t } = evening(), car = w.add('cable_car', { x: 40, y: 0.02, z: -1 }, { room: 'station' }); for (let i = 0; i < 6; i++) { near(w, t); w.run(0.2); } for (let i = 0; i < 60 && !t.aboard; i++) w.run(1); w.run(12); w.shoot(car, 'hanger', { x: 0, y: 0, z: -1 }); w.run(6); assert.ok(t.dead); assert.equal(over(w), null); assert.equal(inspect(w, t, [], { strictness: 0.8 }).verdict, 'suspicious'); w.physics.free();
});

test('without the cable car nobody gets away, and they go there as soon as it works again', () => {
  const { w, t } = evening(), car = w.add('cable_car', { x: 40, y: 0.02, z: -1 }, { room: 'station' }); w.shoot(car, 'motor box', { x: 0, y: 0, z: -1 }); for (let i = 0; i < 6; i++) { near(w, t); w.run(0.2); } w.run(60); assert.equal(over(w), null); assert.ok(!t.aboard); assert.equal(t.room.id, 'station'); w.physics.free();
});

test('two innocent deaths end the case, and nothing of this happens without an alarm', () => {
  const { w, t } = evening(); who(w, -2, -8).die('burned', null); assert.equal(over(w), null); who(w, -2, -9).die('burned', null); assert.equal(over(w), 'toll'); t.die('burned', null); assert.equal(over(w), null); w.physics.free();
  const v = lab(), p = who(v, 0, 0, { target: true }); near(v, p); v.run(0.2); assert.equal(v.alarm, null); assert.equal(over(v), null); v.physics.free();
});

test('who would see a pull is known before it is fired', () => {
  const w = lab(open), [a, b] = [facing(who(w, 1, 6)), who(w, 2, 6)]; b.pos.z = 12; const t = w.add('signal_cannon', at(9, 0, 0)), way = to => ({ how: 'drag', thing: t, from: { ...t.pos }, stop: { at: { x: to, y: 0.5, z: 0 } } }); w.run(0.3);
  assert.deepEqual(wouldSee(w, way(0)), [a]); assert.deepEqual(wouldSee(w, way(8.6)), []); assert.deepEqual(wouldSee(w, { how: 'drag', thing: t, from: { ...t.pos }, stop: null }), []); const c = who(w, 0, 0); assert.deepEqual(wouldSee(w, { how: 'hook', who: c, from: c.pos, stop: null }), [a]); w.physics.free();
});

test('every evening has an alarm, a taught lesson has none', () => {
  const { world } = buildWorld(makeContract(7)); assert.equal(world.alarm.level, 0); world.physics.free();
});
test('whoever dies after the claim is filed is not held against it', () => {
  const { w, p } = cannon(9, 0), late = [0, 1].map(i => who(w, 8, 8 + i)); w.filed = w.time; w.run(0.5); for (const q of late) q.die('burned', null); const r = inspect(w, p, [], { strictness: 0.8 }); assert.equal(r.verdict, 'accident'); assert.ok(!r.evidence.some(e => /died too/.test(e.text))); assert.deepEqual(fallen(w, p), []);
  w.filed = w.time + 1; assert.equal(inspect(w, p, [], { strictness: 0.8 }).verdict, 'murder'); assert.equal(fallen(w, p).length, 2); w.physics.free();
});
test('a near miss is noticed by somebody in particular', () => { const { w, t } = evening(); near(w, t); const e = w.events.find(e => e.kind === 'noticed'); assert.equal(e.why, 'shot'); assert.equal(e.who, t); w.physics.free(); });
