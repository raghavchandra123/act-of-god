import test from 'node:test';
import assert from 'node:assert/strict';
import { gap } from '../src/sim/dangers.js';
import { Foresight } from '../src/sim/pull.js';
import { at, doing, gadget, lab, who } from './bench.js';
import { camera, on, table } from './table.js';

const foresee = (w, hit) => { const f = new Foresight(w); let q = f.ask(hit); for (let k = 0; k < 900 && q.busy; k++) { f.step(9); q = f.ask(hit); } assert.ok(!q.busy, 'never done'); return q; };
const pull = (type, people = [], more = [], to = at(4, 0.8, 1)) => { const w = lab({ seed: 5 }), t = w.add(type, at(-6, 0, 0)), others = more.map(([type, x, z]) => w.add(type, at(x, 0, z))), all = people.map(([x, z]) => who(w, x, z)); w.run(0.3); return { w, t, others, all, hit: { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, to: { at: to } } }; };
const skulls = ({ w, hit }, target, mode = 'still') => { const { plan, session } = table(w, target, camera(0, 1)); session.mode = mode; session.pull = hit && foresee(w, hit); plan.update(0.1, session); return on(plan, 'doomed').map(m => m.who); };

test('the winch: nobody dies of it without a skull beforehand, and at most one skull in three is for nobody', () => {
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, sum = { dead: 0, ricochets: 0, unwarned: 0, skulls: 0, spared: 0 }, wrong = []; for (const type of ['banquet_table', 'stuffed_bear', 'jukebox', 'bookcase']) for (let i = 0; i < 14; i++) {
    const spot = [-4.6 + rnd() * 10, -1.6 + rnd() * 3.6], made = pull(type, [spot, [9, 9]]), { w, all: [q, target], hit } = made, skull = skulls(made, target).includes(q); gadget(w, 'winch', hit); w.run(6); if (q.dead && !q.dead.event.thing) sum.ricochets++; else if (q.dead) { sum.dead++; if (!skull) { sum.unwarned++; wrong.push(`${type} ${spot.map(v => v.toFixed(1))}`); } } if (skull) { sum.skulls++; if (!q.dead) sum.spared++; } w.physics.free(); }
  console.log(JSON.stringify(sum), wrong.join(', ')); assert.ok(sum.dead >= 12); assert.equal(sum.unwarned, 0); assert.ok(sum.spared <= sum.skulls / 3, JSON.stringify(sum));
});
test('the winch: whoever is hit by something heavy that the pulled thing shoves ahead has a skull too', () => {
  let shoved = 0; for (const x of [0.5, 1.5, 2.5, 3.5]) for (const z of [0.2, 0.6]) { const made = pull('bookcase', [[x, z], [9, 9]], [['whisky_cask', -2.5, 0.35]], at(2, 0.8, 0.5)), { w, all: [q, target], hit, others: [cask] } = made, skull = skulls(made, target).includes(q); cask.parts.chock && (cask.parts.chock.broken = false); gadget(w, 'winch', hit); w.run(6); if (q.dead) { assert.ok(skull, `${x} ${z}: ${q.dead.how} by ${q.dead.event.thing?.type}`); if (q.dead.event.thing === cask) shoved++; } w.physics.free(); } console.log(`${shoved} by the cask`); assert.ok(shoved > 0, 'nobody died of the cask');
});
test('the winch: none on whoever stands behind the thing or well clear of it, none on the target, and none without a pull', () => {
  const made = pull('banquet_table', [[-9, 0], [0, 7], [0, 0.5]]), { w, all: [behind, clear, target], hit } = made; for (const mode of ['still', 'live']) { const seen = skulls(made, target, mode); for (const p of [behind, clear, target]) assert.ok(!seen.includes(p), mode); } assert.equal(skulls({ w, hit: null }, target).length, 0); gadget(w, 'winch', hit); w.run(6); assert.ok(!behind.dead && !clear.dead); w.physics.free();
});
test('the winch: a skull with time running too, and for whoever walks into it', () => {
  const made = pull('banquet_table', [[0, 0.4], [9, 9], [0, -2.2]]), { w, all: [q, target, comes] } = made; assert.ok(gap({ spot: at(0, 0, 0), span: { x: 0, z: 0 }, r: 0.5 }, comes.pos) > 1.5); assert.ok(!skulls(made, target).includes(comes), 'not where he stands'); comes.path = [at(0, 0, 4)]; comes.speed = 3; for (const mode of ['still', 'live']) { const seen = skulls(made, target, mode); assert.ok(seen.includes(q), mode); assert.ok(seen.includes(comes), mode); } w.physics.free();
});
test('the winch: whoever sits or lies in the thing itself has a skull, because it tips them out in front of it', () => {
  for (const [type, verb] of [['bathtub', 'bathe'], ['four_poster_bed', 'sleep'], ['banquet_table', 'sit']]) { const made = pull(type, [[-6, 1.2], [9, 9]]), { w, t, all: [q, target], hit } = made; assert.ok(doing(w, q, t, verb), `${type} ${verb}`); assert.ok(skulls(made, target).includes(q), type); gadget(w, 'winch', { ...hit, at: { ...t.pos } }); w.run(4); assert.ok(q.dead, `${type}: lives`); w.physics.free(); }
});
test('the winch: the later it comes, the wider the skulls reach, because people take a step or two in the meantime', () => {
  const { w, all: [q], hit } = pull('jukebox', [[9, 9]], [], at(6, 0.8, 0)), { nears } = foresee(w, hit), wide = x => { let z = 0; for (; z < 4; z += 0.05) { Object.assign(q.pos, { x, z }); if (nears(q) >= 0.1) break; } return z; }, early = wide(-4), late = wide(4); console.log(`${early.toFixed(2)} m at the start, ${late.toFixed(2)} m at the end`); assert.ok(late > early + 0.15 && late < early + 1); w.physics.free();
});
