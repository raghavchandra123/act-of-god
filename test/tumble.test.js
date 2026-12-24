import test from 'node:test';
import assert from 'node:assert/strict';
import { at, doing, hotel, lab, story, who } from './bench.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { THINGS } from '../src/sim/things.js';
import { RIMS } from '../src/sim/materials.js';
import { giveStool } from '../src/sim/stools.js';
import { headfall, headOf } from '../src/sim/mishaps.js';

const TRAITS = { curious: 0.6, nervous: 0.3 }, KILLS = ['pit', 'fire', 'cut', 'hard'], lethal = way => KILLS.some(k => way[k]);
const spill = (seat, beside, gap, { seed = 1, angle = 0, before } = {}) => {
  const w = lab({ seed }), t = w.add(seat, at(0, 0, 0)), o = beside && THINGS[beside], reach = o && Math.abs(Math.sin(angle)) > 0.5 ? o.size[0] / 2 : o && o.size[2] / 2; if (o) w.add(beside, at(Math.sin(angle) * (gap + reach), 0, Math.cos(angle) * (gap + reach))); const p = who(w, 2, angle ? 2 : -2, { target: true, traits: TRAITS }); w.run(0.3); before?.(w); assert.ok(doing(w, p, t, 'sit', 10), seat); w.run(2);
  const said = lethal(headfall(w, p, t, headOf(t, 'sit'))); w.shoot(t, Object.values(t.parts).find(q => q.role === 'support').name, at(0, -0.1, -1)); w.run(1); const out = { dead: p.dead?.how ?? null, down: p.down, said, w, p, t }; return out;
};
const each = (seat, beside, gap, o = {}) => [1, 2, 3, 4, 5, 6].map(seed => { const r = spill(seat, beside, gap, { ...o, seed }); r.w.physics.free(); return r; });

test('chair-fall: from an ordinary chair nobody dies on a table, a desk, a bar or another chair, and they lie there for a while', () => {
  for (const seat of ['dining_chair', 'leather_armchair']) for (const beside of [null, 'banquet_table', 'writing_desk', 'billiard_table', 'dining_chair']) for (const r of each(seat, beside, 0.4)) { assert.equal(r.dead, null, `${seat} beside ${beside}`); assert.ok(r.down > 7, `${seat} beside ${beside}: up again after ${r.down.toFixed(1)} s`); }
});
test('chair-fall: whoever tips over beside a stone or iron edge cracks their head, every time and on every side', () => {
  for (const [beside, gap] of [['plinth', 0.9], ['barbell', 0.4], ['fireplace', 0.9]]) for (const angle of [0, Math.PI]) for (const r of each('dining_chair', beside, gap, { angle })) assert.equal(r.dead, 'cracked their head', `${beside} at ${angle.toFixed(1)}`);
});
test('chair-fall: too far away, or so close that the head gathers no speed, a stone edge does not kill', () => {
  for (const gap of [0.35, 1.3]) for (const r of each('dining_chair', 'plinth', gap)) assert.equal(r.dead, null, `gap ${gap}`);
});
test('chair-fall: a bar stool is higher, so a wooden table beside it kills where a chair does not, and the bar in front of it still does not', () => {
  for (const r of each('bar_stool', 'billiard_table', 0.5)) assert.equal(r.dead, 'cracked their head'); for (const r of each('bar_stool', 'bar_counter', 0.35)) assert.equal(r.dead, null); for (const r of each('dining_chair', 'billiard_table', 0.5)) assert.equal(r.dead, null);
});
test('chair-fall: a stool at the piano drops them without killing them', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) { const w = lab({ seed }), t = w.add('grand_piano', at(0, 0, 0)), s = giveStool(w, t), p = who(w, 3, 4, { target: true, traits: TRAITS }); w.run(0.5); assert.ok(doing(w, p, t, 'play', 10)); w.run(2); w.shoot(s, 'leg', at(0, -0.1, -1)); w.run(1); assert.ok(!p.dead && p.down > 7, `${p.dead?.how} ${p.down}`); w.physics.free(); }
});
test('chair-fall: broken glass or an open hatch beside the chair, made by the player before, kills for certain', () => {
  for (const seed of [1, 2, 3, 4]) { const w = hotel(), h = w.add('cellar_hatch', at(16, 0, -5)), c = w.add('dining_chair', at(16, 0, -5 + h.half.z + 0.5)), p = who(w, 18, -2.5, { target: true, traits: TRAITS }); for (let i = 0; i < seed; i++) w.random(); w.run(0.3); w.shoot(h, 'bolt'); w.run(4); assert.ok(doing(w, p, c, 'sit', 10)); w.run(1.5); w.shoot(c, Object.values(c.parts).find(q => q.role === 'support').name, at(0, -0.1, -1)); w.run(1.5); assert.equal(p.dead?.how, 'fell', story(w, p)); w.physics.free(); }
});
test('chair-fall: a second idea finishes whoever lies there', () => {
  const w = lab({ seed: 2 }), t = w.add('dining_chair', at(0, 0, 0)), p = who(w, 2, -2, { target: true, traits: TRAITS }), l = w.add('chandelier', at(0, 5, 0)); w.run(0.3); assert.ok(doing(w, p, t, 'sit', 10)); w.run(1); w.shoot(t, Object.values(t.parts).find(q => q.role === 'support').name, at(0, -0.1, -1)); w.run(5); assert.ok(!p.dead && p.down > 2); w.shoot(l, Object.values(l.parts).find(q => q.role === 'support').name, at(0, 0, -1)); w.run(2); assert.equal(p.dead?.how, 'crushed');
});
test('chair-fall: what is said before the shot is what happens, at every seat of four real hotels', () => {
  let n = 0; for (const s of [2, 5, 9, 14]) { const ids = (() => { const { world: w } = buildWorld(makeContract(s)), l = [...w.things.values()].filter(t => ['dining_chair', 'bar_stool', 'leather_armchair', 'grand_piano', 'cello'].includes(t.type)).map(t => t.id); w.physics.free(); return l; })(); for (const id of ids) { const { world: w, target: p } = buildWorld(makeContract(s)), t = w.things.get(id), x = t.stool ?? t, verb = t.stool ? 'play' : 'sit'; w.people = [p]; p.wander = false; p.allowed = null; p.leave(); p.room = t.room; p.pos = { x: Math.min(t.room.max.x - 0.4, x.pos.x + 0.8), y: t.room.min.y, z: Math.min(t.room.max.z - 0.4, x.pos.z + 0.8) }; if (doing(w, p, t, verb, 8)) { w.run(1.5); const said = lethal(headfall(w, p, x, headOf(t, verb))); w.shoot(x, 'leg' in x.parts ? 'leg' : Object.values(x.parts).find(q => q.role === 'support').name, at(0, -0.1, -1)); w.run(2.5); assert.equal(!!p.dead, said, `hotel ${s} ${t.type}: ${p.dead?.how}`); n++; } w.physics.free(); } } assert.ok(n > 20, `${n} seats`);
});
test('chair-fall: every heavy thing with an edge at the height of a head has an edge of some material', () => {
  const none = Object.entries(THINGS).filter(([k, d]) => !d.soft && !d.bathes && !d.beast && !d.flies && d.mass >= 50 && !['ceiling', 'wall', 'roof', 'cable'].includes(d.mount) && (d.edge ?? d.size[1]) >= 0.35 && (d.edge ?? d.size[1]) <= 1.3 && !RIMS[k]).map(([k]) => k); assert.deepEqual(none, ['mountain_goat'].filter(k => none.includes(k)));
});
