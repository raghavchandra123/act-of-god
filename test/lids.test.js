import test from 'node:test';
import assert from 'node:assert/strict';
import { at, lab, who, doing, gadget } from './bench.js';
import { THINGS } from '../src/sim/things.js';

const follow = (w, t, s) => { const seen = []; for (let i = 0; i < s * 40; i++) { w.run(0.025); seen.push(t.buck?.pitch ?? 0); } return seen; };
const rises = seen => seen.every((v, i) => !i || v >= seen[i - 1] - 1e-9), falls = seen => rises([...seen].reverse());
const engineer = w => who(w, 5, 0, { name: 'Bram Holt', role: 'engineer' });
const caught = (type, verb, part, before = () => {}) => { const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 2, 0, { name: 'Casimir Quill' }); assert.ok(doing(w, p, t, verb)); before(w); w.run(1); assert.ok(!t.buck, 'shut before anything happened'); if (part) w.shoot(t, part); else gadget(w, 'thumb', { thing: t, at: t.pos }); const seen = follow(w, t, 1.5); return { w, t, p, seen, shut: THINGS[type].bucks.shut }; };

for (const [type, verb, part, how] of [['steam_press', 'use', null, 'dead'], ['steam_press', 'use', 'hinge', 'dead'], ['sun_bed', 'relax', 'hinge', 'trapped']]) test(`${type}, ${part ?? 'set off from afar'}: the lid comes down on whoever it catches, and stays down`, () => {
  const { w, p, seen, shut } = caught(type, verb, part); assert.ok(p[how], 'nobody caught'); if (how === 'dead') assert.equal(p.dead.how, 'caught in the machinery'); assert.ok(rises(seen), 'goes up again'); assert.ok(seen.filter(v => v > 0.02 && v < shut - 0.02).length >= 3, 'jumps shut'); assert.ok(Math.abs(seen.at(-1) - shut) < 1e-9, `ends at ${seen.at(-1)}`); assert.ok(seen.findIndex(v => v > 0) - seen.findIndex(v => v >= shut - 1e-9) > -20, 'takes longer than half a second'); w.physics.free();
});
test('the lid opens again when the machine has been repaired', () => {
  const { w, t, p } = caught('sun_bed', 'relax', 'hinge', engineer); assert.ok(p.trapped); for (let i = 0; i < 1200 && !w.events.some(e => e.kind === 'repaired' && e.thing === t); i++) w.run(0.05); assert.ok(!p.trapped && !p.dead, 'never freed'); const seen = follow(w, t, 2); assert.ok(falls(seen) && seen.at(-1) === 0 && !t.buck, `stays at ${seen.at(-1)}`); w.physics.free();
});
test('a lid with nobody under it stays where it is', () => { const w = lab(), t = w.add('steam_press', at(0, 0, 0)); w.run(0.3); w.shoot(t, 'hinge'); assert.ok(follow(w, t, 2).every(v => v === 0)); w.physics.free(); });
for (const [type, verb] of [['sun_bed', 'relax'], ['steam_press', 'use']]) test(`${type}: a repaired hinge is whole again, and can be shot again`, () => {
  const { w, t, shut } = caught(type, verb, 'hinge', engineer); for (let i = 0; i < 1200 && !w.events.some(e => e.kind === 'repaired' && e.thing === t); i++) w.run(0.05); w.run(2); assert.ok(!t.parts.hinge.broken && !t.jammed); const q = who(w, -2, 0, { name: 'Dora Finch' }); assert.ok(doing(w, q, t, verb)); w.shoot(t, 'hinge'); assert.equal(follow(w, t, 1.5).at(-1), shut); assert.ok(q.dead || q.trapped, 'not caught'); w.physics.free();
});
const opens = (w, t) => { for (let i = 0; i < 1600 && !w.events.some(e => e.kind === 'repaired' && e.thing === t); i++) w.run(0.05); assert.ok(w.events.some(e => e.kind === 'repaired' && e.thing === t), 'never repaired'); };
test('whoever lies under the closed lid is out of sight, and in sight again when it opens', () => {
  const w = lab(), t = w.add('sun_bed', at(0, 0, 0)), p = who(w, 2, 0, { name: 'Casimir Quill' }); assert.ok(doing(w, p, t, 'relax')); engineer(w); w.run(1); w.shoot(t, 'hinge'); w.run(0.15); assert.ok(p.trapped && !p.trapped.hidden, 'gone before the lid is down'); w.run(0.5); assert.ok(p.trapped.hidden, 'pokes through the lid'); opens(w, t); w.run(0.1); assert.ok(!p.trapped && !p.dead, 'still away'); w.physics.free();
});
test('whoever dies under the closed lid is found only when it opens', () => {
  const w = lab(), t = w.add('sun_bed', at(0, 0, 0)), p = who(w, 2, 0, { name: 'Casimir Quill' }), q = who(w, 1.5, 1.5, { name: 'Dora Finch' }); assert.ok(doing(w, p, t, 'relax')); w.run(1); w.shoot(t, 'hinge'); w.run(1); p.die('burned', p.trapped.cause, t); assert.ok(p.dead.hidden); w.run(20); assert.ok(q.able && t.jammed && !p.dead.found, 'seen through the lid'); engineer(w); w.emit('stuck', { thing: t, loud: 0.4 }); opens(w, t); w.run(6); assert.ok(!p.dead.hidden, 'stays away for good'); assert.ok(p.dead.found, 'nobody finds the body'); w.physics.free();
});
test('whoever the press catches stands beside it and stays in sight', () => { const { w, p } = caught('steam_press', 'use', 'hinge'); assert.ok(p.dead && !p.dead.hidden); w.physics.free(); });
