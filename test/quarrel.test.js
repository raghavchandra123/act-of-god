import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { behind, grievance, shove } from '../src/sim/quarrel.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), at = (x, z, y = 0) => ({ x, y, z });
const lab = (more = {}) => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -8 }, max: { x: 14, y: 5, z: 8 }, ...more }); return w; };
const who = (w, x, z, opts = {}) => { const p = new Person(w, { name: 'Guest', role: 'guest', traits: { curious: 0, nervous: 0.3 }, ...opts, at: at(x, z, opts.y ?? 0) }); p.wander = false; w.people.push(p); return p; };
const told = (w, kind, p) => w.events.find(e => e.kind === kind && (!p || e.who === p));
const vase = (w, x, z, owner) => { const t = w.add('porcelain_vase', at(x, z)); t.owner = owner; return t; };
const clock = (w, x, z, owner) => { const t = w.add('grandfather_clock', at(x, z)); t.owner = owner; return t; };
const until = (w, s, ok) => { for (let t = 0; t < s; t += 0.05) { w.run(0.05); if (ok()) return true; } return false; };

test('the owner blames whoever stood nearest to the thing when it broke, not whom he likes least', () => {
  const w = lab(), a = who(w, 10, 0, { name: 'Ada' }), b = who(w, 1, 0.8, { name: 'Bo' }), c = who(w, -2.4, 0, { name: 'Cy' }), t = vase(w, 0, 0, a); a.feelings.set(c, -0.9); w.run(0.2); w.shoot(t, 'body'); w.run(8);
  const e = told(w, 'argument', a); assert.ok(e?.with === b); assert.ok(flat(e.at, b.pos) < 3); assert.ok(told(w, 'shove', a)?.with === b); assert.ok(!w.events.some(e => e.kind === 'argument' && e.with === c));
});
test('when two stand equally near, within half a metre, the target is the one he blames', () => {
  for (const [x, right] of [[1.4, true], [2, false]]) { const w = lab(), a = who(w, 10, 0), b = who(w, 1, 0), c = who(w, -x, 0, { target: true }), t = clock(w, 0, 0, a); w.run(0.2); assert.ok(grievance(w, t, 'face').blames === (right ? c : b), `${x} m`); w.shoot(t, 'face'); w.run(6); assert.ok(told(w, 'shove', a)?.with === (right ? c : b), `${x} m`); }
});
test('he comes running and shoves within twelve seconds of the shot from thirty metres away', () => {
  const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -16, y: 0, z: -8 }, max: { x: 16, y: 5, z: 8 } }); w.addRoom({ id: 'bar', min: { x: 16, y: 0, z: -8 }, max: { x: 34, y: 5, z: 8 } }); w.link('hall', 'bar', at(16, 0));
  const a = who(w, 26, 3), b = who(w, -3, 1), t = vase(w, -4, 0, a); w.run(0.2); const time = w.time; w.shoot(t, 'body'); assert.ok(until(w, 12, () => told(w, 'shove', a))); assert.ok(told(w, 'shove', a).time - time < 12); assert.ok(told(w, 'shove', a).with === b);
});
test('he follows the one he blames, and never shoves from a distance', () => {
  const w = lab(), a = who(w, 12, 0), b = who(w, 0.9, 0), t = clock(w, 0, 0, a); w.run(0.2); w.shoot(t, 'face'); w.run(0.5); b.flee(at(6, 0), null); w.run(12);
  const e = told(w, 'shove', a); assert.ok(e?.with === b); assert.ok(flat(e.at, at(0.9, 0)) > 1.5, 'she had moved on'); assert.ok(e.far < 1.7, `${e.far} m apart`);
});
test('whoever is blamed stands there and stares, even if the shot would have called them away, unless they flee', () => {
  const w = lab(), a = who(w, 12, 3), b = who(w, -1, 1, { traits: { curious: 0.9, nervous: 0.1 } }), t = clock(w, 0, 0, a), was = { ...b.pos }; b.goTo(at(-9, 5)); w.run(0.1); w.shoot(t, 'face'); const at0 = { ...b.pos }; assert.ok(until(w, 9, () => { assert.ok(told(w, 'shove', a) || flat(b.pos, at0) < 0.1); return told(w, 'shove', a); })); assert.ok(flat(at0, was) < 0.3); w.run(12); assert.ok(b.able && b.freeze <= 0);
});
test('he keeps out of the fire, goes round it, and still finds her', () => {
  const w = lab(), a = who(w, 9, 0), b = who(w, -6, 0), t = clock(w, -7, 0, a); w.run(0.2); const q = w.pour('spirits', 6, at(3, 0), 20, null); q.burning = { left: 60, cause: w.emit('ignite', { at: at(3, 0) }) }; let near = 9; w.shoot(t, 'face');
  assert.ok(until(w, 14, () => { near = Math.min(near, flat(a.pos, q.at) - q.r); return told(w, 'shove', a); })); assert.ok(near > 0, `${near} m from the edge of the fire`); assert.ok(!a.dead && !a.fleeing); assert.ok(told(w, 'shove', a).with === b);
});
test('fury is sure-footed: his own spilled water does not bring him down, and he runs round a live puddle', () => {
  const w = lab(), a = who(w, 9, 0, { traits: { curious: 0, nervous: 0.3, clumsy: 1 } }), b = who(w, -6, 0), t = clock(w, -7, 0, a); w.run(0.2); w.pour('water', 12, at(5, 0), 30, null); const j = w.add('jukebox', at(-1, -1.4)); j.live = { cause: w.emit('short', { thing: j }) }; const q = w.pour('water', 6, at(-1, 0), 20, null); w.run(0.2); assert.ok(q.live); w.shoot(t, 'face'); assert.ok(until(w, 12, () => told(w, 'shove', a))); assert.ok(!told(w, 'slipped', a)); assert.ok(!a.dead); assert.ok(told(w, 'shove', a).with === b);
});
test('an owner who is too far away does not come, and one who cannot reach her gives up', () => {
  const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -30, y: 0, z: -4 }, max: { x: 30, y: 5, z: 4 } }); const a = who(w, 28, 0), t = vase(w, -28, 0, a); who(w, -27, 0); w.run(0.2); w.shoot(t, 'body'); w.run(1); assert.ok(!a.fury); assert.ok(!a.path.length);
  const u = lab(), c = who(u, 8, 0), d = who(u, 1, 0), v = vase(u, 0, 0, c); u.run(0.2); u.shoot(v, 'body'); u.run(0.6); assert.ok(c.fury?.who === d); for (let i = 0; i < 180; i++) { d.pos = at(c.pos.x > 0 ? -12 : 12, 6); u.run(0.1); } assert.ok(!c.fury); assert.ok(!told(u, 'shove', c));
});
test('one broken thing starts one quarrel, however many pieces it breaks into', () => {
  const w = lab(), a = who(w, 8, 0), b = who(w, 1, 0.5), t = w.add('candelabra', at(0, 0)); t.lit = false; t.owner = a; w.run(0.2); w.shoot(t, Object.values(t.parts).find(p => p.role === 'support').name); w.run(1.5); who(w, 0.3, -0.6); w.run(20); assert.equal(w.events.filter(e => e.kind === 'argument' && e.who === a).length, 1); assert.ok(told(w, 'argument', a).with === b);
});

const push = (w, x, z, y = 0) => { const b = who(w, x, z, { name: 'Bo', y }), a = who(w, x, z - 0.9, { name: 'Ada', y }); return { a, b, go: () => { const shot = w.emit('shot', { at: a.pos }); shove(w, a, b, w.emit('argument', { who: a, with: b, at: a.pos, cause: shot })); } }; };
test('a shove kills where something deadly is behind her, and nowhere else', () => {
  const FATES = { fireplace: ['burned', w => { w.add('fireplace', at(0, 1.5)); }], plunge_pool: ['drowned', w => { w.add('plunge_pool', at(0, 1.9)); }], cellar_hatch: ['fell', w => { w.add('cellar_hatch', at(0, 1.2)).open = true; }], shards: ['stabbed', w => { const v = w.add('porcelain_vase', at(0, 1.3)); w.run(0.1); w.shoot(v, 'body'); w.run(1); }], halberd: ['stabbed', w => { w.add('knife_block', at(0, 1.2)); }], shock: ['electrocuted', w => { const j = w.add('jukebox', at(0, 2.6)); j.live = { cause: w.emit('short', { thing: j }) }; w.pour('water', 6, at(0, 1.4), 20, null); w.run(0.2); }], nothing: [undefined, () => {}], table: [undefined, w => { w.add('billiard_table', at(0, 1.6)); }], armchair: [undefined, w => { w.add('leather_armchair', at(0, 1.1)); }] };
  for (const [name, [how, set]] of Object.entries(FATES)) { const w = lab(); set(w); const { b, go } = push(w, 0, 0); w.run(0.1); assert.equal(!!behind(w, b, { x: 0, z: 1 }), !!how, `foretold for ${name}`); go(); w.run(9); assert.equal(b.dead?.how, how, name); if (how) assert.ok(w.web(b.dead.event).some(e => e.kind === 'shove'), name); assert.ok(b.dead || b.able, name); }
});
test('a shove over a balcony railing is deadly, whether the railing is loose or not', () => {
  for (const weak of [false, true]) {
    const w = new World({ seed: 5 }); w.addRoom({ id: 'balcony', min: { x: -5, y: 6, z: -4 }, max: { x: 5, y: 10, z: 0 }, outdoors: true }); w.addRoom({ id: 'below', min: { x: -14, y: 0, z: -4 }, max: { x: 14, y: 6, z: 14 }, outdoors: true }); const rail = w.add('balcony_railing', at(0, -0.1, 6)); rail.weak = weak;
    const { b, go } = push(w, 0, -0.7, 6); w.run(0.1); assert.equal(behind(w, b, { x: 0, z: 1 })?.kind, 'falls'); assert.ok(!behind(w, b, { x: 0, z: -1 })); go(); w.run(3); assert.equal(b.dead?.how, 'fell', `weak: ${weak}`); assert.equal(b.room.id, 'below');
  }
});
test('nobody dies of a shove that the player had no part in', () => {
  const w = lab(); w.add('fireplace', at(0, 1.5)); const { a, b } = push(w, 0, 0); w.run(0.1); shove(w, a, b, w.emit('argument', { who: a, with: b, at: a.pos })); w.run(6); assert.ok(!b.dead);
});

test('before the shot the forecast names who comes, whom he blames, how long it takes and where she lands', () => {
  const w = lab(), a = who(w, 10, -1.5), b = who(w, -1.2, -1.5), t = vase(w, -1.2, -2.6, a), f = w.add('fireplace', at(-3, -1.5), { yaw: Math.PI / 2 }); w.run(0.2);
  const g = grievance(w, t, 'body'); assert.ok(g.who === a && g.blames === b && !g.late); assert.equal(g.push.kind, 'fire'); assert.ok(g.push.thing === f); assert.ok(g.points.length > 0); const time = w.time; w.shoot(t, 'body'); assert.ok(until(w, 12, () => told(w, 'shove', a))); assert.ok(Math.abs(told(w, 'shove', a).time - time - g.secs) < 0.8, `${told(w, 'shove', a).time - time} s, not ${g.secs}`); w.run(1); assert.equal(b.dead?.how, 'burned');
});
test('wherever the fire lies beside her, he comes from the other side and shoves her in, as foretold', () => {
  for (const [fx, fz, yaw] of [[-2, 0, Math.PI / 2], [0, 2, 0], [0, -2, 0], [2, 0, Math.PI / 2]]) {
    const w = lab(), a = who(w, 10, 0), b = who(w, 0, 0, { target: true }), t = w.add('music_stand', at(-1.2, -1.2)), f = w.add('fireplace', at(fx, fz), { yaw }); t.owner = a; w.run(0.2); const g = grievance(w, t, 'pole'), name = `fire at ${fx}, ${fz}`; assert.equal(g.push?.kind, 'fire', name); assert.ok(g.push.thing === f); const time = w.time; w.shoot(t, 'pole'); assert.ok(until(w, 9, () => told(w, 'shove', a)), name); assert.ok(Math.abs(told(w, 'shove', a).time - time - g.secs) < 1, name); w.run(2); assert.equal(b.dead?.how, 'burned', name);
  }
});
test('the forecast is silent when the hit breaks nothing, and says so when nobody is near or the owner is too far', () => {
  const w = lab(), a = who(w, 6, 0), t = w.add('grand_piano', at(0, 0)); t.owner = a; w.run(0.2); assert.equal(grievance(w, w.add('billiard_table', at(-8, 0))), null); const g = grievance(w, vase(w, -5, 0, a), 'body'); assert.ok(g.who === a && g.blames === null && g.push === null);
  const u = new World({ seed: 5 }); u.addRoom({ id: 'hall', min: { x: -30, y: 0, z: -4 }, max: { x: 30, y: 5, z: 4 } }); const c = who(u, 28, 0), v = vase(u, -28, 0, c); who(u, -27, 0); u.run(0.2); const far = grievance(u, v, 'body'); assert.ok(far.late && far.who === c && far.points.length > 0); assert.equal(far.push, null); c.pos = at(0, 0); const near = grievance(u, v, 'body'); assert.ok(!near.late && near.points.length > 0 && near.push);
});
