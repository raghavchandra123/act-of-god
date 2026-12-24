import test from 'node:test';
import assert from 'node:assert/strict';
import { at, doing, kinds, lab, mine, story, who } from './bench.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { giveStool } from '../src/sim/stools.js';
import { THINGS } from '../src/sim/things.js';

const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), BOTH = ['grand_piano', 'cello'];
const recital = (type, o = {}) => { const w = lab(o), t = w.add(type, at(0, 0, 0), { yaw: o.yaw ?? 0 }), s = giveStool(w, t), p = who(w, 3, 4); w.run(0.5); assert.ok(doing(w, p, t, 'play', 10), type); w.run(3); return { w, t, s, p }; };

test('stool-shot: a stool stands at every piano and every cello of a hotel, upright and in its place', () => {
  let n = 0; for (let seed = 1; seed <= 4; seed++) { const { world: w } = buildWorld(makeContract(seed)); w.run(3); for (const t of w.things.values()) if (BOTH.includes(t.type)) { n++; assert.ok(t.stool && !t.stool.gone, `${seed} ${t.type}`); assert.ok(t.stool.up > 0.98, `${seed} ${t.type} up ${t.stool.up}`); } w.physics.free(); } assert.ok(n >= 6, `${n}`);
});
for (const type of BOTH) {
  test(`stool-shot: whoever plays the ${type} sits on it and goes down when its leg is shot`, () => {
    for (const yaw of [0, 1.2, Math.PI]) for (const d of [at(0, -0.1, -1), at(1, -0.1, 0)]) { const { w, s, p } = recital(type, { yaw }); assert.ok(near(p.pos, s.pos) < 0.1, `${near(p.pos, s.pos)}`); w.shoot(s, 'leg', d); w.run(2); assert.ok(p.dead || p.down > 0, kinds(w).join(' ')); const e = w.events.find(e => e.kind === 'tipped_out' && e.who === p); assert.ok(e && e.thing === s && mine(w, e)); w.physics.free(); }
  });
  test(`stool-shot: nobody plays the ${type} once its stool is broken`, () => { const { w, t, s, p } = recital(type); p.leave(); w.run(4); w.shoot(s, 'leg', at(0, -0.1, -1)); w.run(2); assert.ok(!doing(w, p, t, 'play', 8)); });
  test(`stool-shot: a stool that was pushed a little is pulled up again before anybody plays the ${type}`, () => {
    const w = lab(), t = w.add(type, at(0, 0, 0)), s = giveStool(w, t), p = who(w, 3, 4); w.run(0.5); const from = { ...s.pos }; s.body.setTranslation({ x: from.x + 0.7, y: from.y, z: from.z + 0.4 }, true); w.run(0.5); assert.ok(near(s.pos, from) > 0.5); p.goUse(t, 'play'); let jump = 0, was = { ...s.pos }; for (let i = 0; i < 900; i++) { w.step(); if (p.using) p.using.left = 60; jump = Math.max(jump, near(s.pos, was)); was = { ...s.pos }; } assert.ok(near(s.pos, from) < 0.05, `${near(s.pos, from)}`); assert.ok(jump < 0.1, `${jump}`); assert.ok(s.up > 0.98 && p.using?.thing === t);
  });
  test(`stool-shot: the stool stays under whoever plays the ${type} for a minute`, () => { const { w, s, p } = recital(type), from = { ...s.pos }; for (let i = 0; i < 60; i++) { w.run(1); if (p.using) p.using.left = 60; } assert.ok(p.using && near(s.pos, from) < 0.05 && !(p.down > 0)); });
}
test('stool-shot: with a plinth beside the stool the fall kills, and the report says how it began', () => {
  for (let seed = 1; seed <= 6; seed++) { const { w, s, p } = recital('cello', { seed }); w.add('plinth', at(p.pos.x + 1.1, 0, p.pos.z)); w.run(0.3); w.shoot(s, 'leg', at(0, -0.1, -1)); w.run(2); assert.equal(p.dead?.how, 'cracked their head'); assert.match(story(w, p), /stool/); w.physics.free(); }
});
test('the stools do not change the target\'s evening: with and without them the first ten seconds are the same, unless a stool stands in the way', () => {
  const build = (c, stools) => { const was = BOTH.map(k => THINGS[k].stool); if (!stools) for (const k of BOTH) THINGS[k].stool = false; try { const { world, target } = buildWorld(c); world.people.splice(0, world.people.length, target); return { w: world, t: target, spots: [...world.things.values()].filter(t => t.type === 'piano_stool').map(t => ({ ...t.pos })) }; } finally { BOTH.forEach((k, i) => (THINGS[k].stool = was[i])); } };
  const past = (s, a, b) => { const x = b.x - a.x, z = b.z - a.z, k = Math.max(0, Math.min(1, ((s.x - a.x) * x + (s.z - a.z) * z) / (x * x + z * z || 1))); return Math.hypot(a.x + x * k - s.x, a.z + z * k - s.z); }, does = p => [p.pos.x, p.pos.z, p.goal?.verb, p.goal?.use?.type, p.using?.verb, p.using?.thing.type].join(' ');
  let same = 0; for (let i = 1; same < 5; i++) {
    assert.ok(i < 30, `only ${same} hotels where no stool stands in the way`); const c = makeContract(i * 7919, { level: 1 }), a = build(c, true), b = build(c, false); assert.equal(b.spots.length, 0);
    let clear = a.spots.length > 0; for (let k = 0; k <= 40 && clear; k++) { if (k) { a.w.run(0.25); b.w.run(0.25); } clear = !a.spots.some(s => [b.t.pos, ...b.t.path].some((q, j, l) => past(s, l[Math.max(0, j - 1)], q) < 1)); if (clear) assert.equal(does(a.t), does(b.t), `contract ${c.seed} after ${k / 4} s`); } if (clear) same++; a.w.physics.free(); b.w.physics.free();
  }
});
test('chair-at-table: a chair or a bar stool that can only lean against the table still drops whoever sits on it', () => {
  for (const type of ['dining_chair', 'bar_stool', 'leather_armchair']) for (const beside of ['steel_worktop', 'bar_counter']) for (const d of [at(0, -0.1, -1), at(0.3, -0.2, -1)]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), b = w.add(beside, at(0, 0, -8)); b.body.setTranslation({ x: 0, y: b.pos.y, z: -t.half.z - b.half.z - 0.12 }, true); const p = who(w, 3, 3); w.run(0.4); assert.ok(doing(w, p, t, 'sit', 8), type); w.run(2); w.shoot(t, 'leg', d); w.run(0.1); assert.ok(!(p.down > 0), 'not before the leg has given way'); w.run(1); assert.ok(p.dead || p.down > 0, `${type} at ${beside}: ${kinds(w).join(' ')}`);
    assert.ok(mine(w, w.events.find(e => ['tipped_out', 'hurt'].includes(e.kind) && e.who === p))); const q = who(w, -3, 3, { name: 'Bram Holt' }); assert.ok(!doing(w, q, t, 'sit', 8), `${type}: nobody sits down on it again`); w.physics.free();
  }
});
test('stool-shot, chair-at-table: a seat whose leg is gone does not stay standing, whatever it leaned on', () => {
  for (const type of ['grand_piano', 'cello', 'dining_chair', 'bar_stool']) for (const d of [at(0.05, -0.1, -1), at(-0.3, -0.1, -1), at(0.3, -0.1, -1)]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), s = t.def.stool ? giveStool(w, t) : t, p = who(w, 3, 3), verb = t.def.stool ? 'play' : 'sit'; if (s === t) { const b = w.add('bar_counter', at(0, 0, -8)); b.body.setTranslation({ x: 0, y: b.pos.y, z: -t.half.z - b.half.z - 0.12 }, true); } w.run(0.4); assert.ok(doing(w, p, t, verb, 8), type); w.run(2); w.shoot(s, 'leg', d); w.run(4); assert.ok(s.gone || s.up < 0.9, `${type} ${d.x}: up ${s.up.toFixed(2)}`); assert.ok(p.dead || p.down > 0, type); w.physics.free();
  }
});
test('stool-shot: once the engineer has mended the stool or a chair, it stands up again and is used again', () => {
  for (const type of ['grand_piano', 'cello', 'dining_chair']) { const w = lab(), t = w.add(type, at(0, 0, 0)), s = t.def.stool ? giveStool(w, t) : t, p = who(w, 3, 4), f = who(w, -6, 6, { role: 'engineer' }), verb = t.def.stool ? 'play' : 'sit'; w.run(0.5); w.shoot(s, 'leg', at(0, -0.1, -1)); w.run(3); assert.ok(!s.supports().length); for (let i = 0; i < 160 && !kinds(w).includes('repaired'); i++) w.run(0.25); assert.ok(kinds(w).includes('repaired'), `${type}: nobody came`); w.run(1); assert.ok(s.up > 0.98 && s.supports().length, `${type}: up ${s.up.toFixed(2)}`); assert.ok(doing(w, p, t, verb, 12), type); w.run(2); assert.ok(p.using && !(p.down > 0)); w.physics.free(); }
});
test('stool-shot, chair-at-table: a fright does not keep the target in the air once the seat has gone', () => {
  const curious = { target: true, traits: { curious: 0.6, nervous: 0.3 } }, up = [];
  for (const seed of [1, 2, 3]) for (const [type, verb, part] of [['grand_piano', 'play'], ['cello', 'play'], ['dining_chair', 'sit'], ['bar_stool', 'sit'], ['leather_armchair', 'sit'], ['library_ladder', 'use', 'wheel lock']]) {
    const w = lab({ seed }), t = w.add(type, at(0, 0, 0)), s = t.def.stool ? giveStool(w, t) : t, p = who(w, 3, 4, curious); w.run(0.5); assert.ok(doing(w, p, t, verb, 10), type); w.run(3); w.shoot(s, part && s.parts[part] ? part : Object.values(s.parts).find(p => ['support', 'step', 'brake'].includes(p.role)).name, at(0, -0.1, -1)); w.run(2.5); assert.ok(kinds(w).includes('startled') || p.down > 0 || p.dead); if (!(p.dead || p.down > 0)) up.push(`${type} ${seed}`); w.physics.free();
  }
  assert.deepEqual(up, []);
});
test('a stool only stands where a piano or cello is', () => {
  for (let s = 1; s <= 12; s++) { const c = makeContract(s), { world: w } = buildWorld(c), all = [...w.things.values()], stools = all.filter(t => t.type === 'piano_stool'); assert.equal(stools.length, all.filter(t => t.stool).length, `hotel ${s}`); assert.ok(c.placements.every(p => p.type !== 'piano_stool')); w.physics.free(); }
});
