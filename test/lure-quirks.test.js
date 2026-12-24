import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from '../src/sim/lure.js';
import { fire } from '../src/sim/gadgets.js';
import { at, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), same = (a, b) => assert.ok(a === b, `${a?.name ?? a?.kind} instead of ${b?.name ?? b}`), DOWN = { x: 0, y: -1, z: -0.2 }, SPOT = at(0, 0.05, 0);
const NOISES = { whistle: { aim: { gadget: 'whistler' }, go: w => assert.ok(fire(w, 'whistler', { at: SPOT }).ok) }, shot: { aim: { dir: DOWN }, go: w => w.emit('shot', { at: SPOT, part: 'ground', dir: DOWN, loud: 0.45 }) } };
const scene = (traits, change = null) => { const w = lab(), near = who(w, 2, 0, { name: 'Emeka', traits: { curious: 0.5, nervous: 0.3 } }), t = who(w, -6, 0, { name: 'Cordelia', target: true, traits }); w.run(0.3); change?.(w, t); return { w, near, t }; };
const NOSY = { curious: 0.98, nervous: 0.1 }, JUMPY = { curious: 0.15, nervous: 0.95 }, STOLID = { curious: 0.1, nervous: 0.05 };

for (const [noise, { aim, go }] of Object.entries(NOISES)) {
  test(`${noise}: a nosy target comes instead of whoever is nearer, also when somebody is on the way already`, () => {
    const { w, near, t } = scene(NOSY), was = { ...near.pos }, d = drawn(w, SPOT, aim); same(d?.who, t); assert.ok(d.to); assert.ok(!d.also?.length); go(w); w.run(7); assert.ok(flat(t.pos, d.to) < 0.4); assert.ok(flat(near.pos, was) < 0.1, 'and the other one stays'); w.physics.free();
    const b = scene(NOSY, (w, t) => { t.deaf = w.time + 1.5; }); go(b.w); b.w.run(1.7); assert.ok(b.near.lure, 'the other one is on the way'); same(drawn(b.w, SPOT, aim)?.who, b.t); go(b.w); b.w.run(7); assert.equal(b.t.lure?.phase, 'look'); b.w.physics.free();
  });
  test(`${noise}: a nosy guest who is not the target has no such right`, () => { const { w, near, t } = scene(NOSY); t.target = false; same(drawn(w, SPOT, aim)?.who, near); w.physics.free(); });
  test(`${noise}: only when a nosy target really cannot come does the nearest go`, () => {
    for (const [why, change] of Object.entries({ fleeing: (w, t) => t.flee(at(-6, 0, 1), w.emit('bang', { at: at(-6, 0, 1), loud: 0.1 })), 'at a job': (w, t) => { t.job = { done: false, cause: null }; }, aboard: (w, t) => { t.aboard = t; t.using = { thing: { ride: {}, def: {}, parts: {} }, verb: 'ride' }; }, down: (w, t) => { t.down = 9; } })) { const { w, near, t } = scene(NOSY, change); const d = drawn(w, SPOT, aim); assert.ok(d?.who === near, `${why}: ${d?.who?.name}`); w.physics.free(); void t; }
  });
  test(`${noise}: a jumpy target always backs off, whoever is nearer, and is shown doing it, while the nearest comes`, () => {
    const { w, near, t } = scene(JUMPY), from = flat(t.pos, SPOT), d = drawn(w, SPOT, aim); same(d?.who, near); const mine = d.also?.find(a => a.who === t); assert.equal(mine?.mood, 'afraid'); assert.ok(mine.to); go(w); w.run(6); assert.ok(flat(t.pos, SPOT) > from + 2, `${flat(t.pos, SPOT)} m`); assert.ok(flat(t.pos, mine.to) < 0.4); w.physics.free();
  });
  test(`${noise}: a stolid target is never marked for one noise and never stirs`, () => {
    const { w, near, t } = scene(STOLID), d = drawn(w, SPOT, aim), was = { ...t.pos }; same(d?.who, near); assert.ok(!d.also?.some(a => a.who === t)); go(w); w.run(6); assert.ok(flat(t.pos, was) < 0.1); w.physics.free();
    const b = scene(STOLID, (w, t) => { w.people.find(p => p !== t).down = 9; }); const s = drawn(b.w, SPOT, aim); assert.ok(!s || s.shots === 2, 'alone: nothing, or two shots'); b.w.physics.free();
  });
}
for (const [why, hold] of Object.entries({ 'up on a ride': p => { p.aboard = { def: {}, parts: {}, pos: p.pos }; }, 'shut in a sun bed': p => { p.using = { thing: { jammed: true, def: { trick: { verb: 'relax' } }, parts: {}, spots: () => [] }, verb: 'relax', t: 0, left: 99 }; } })) test(`the owner of a telephone who is ${why} does not answer it: the next one goes, and is the one shown`, () => {
  const { w, near, t } = scene(STOLID), phone = w.add('telephone', at(0, 0, 0)); phone.owner = t; w.run(0.3); hold(t); const says = drawn(w, phone.pos, { thing: phone, part: 'bell', dir: DOWN }); same(says?.who, near); w.shoot(phone, 'bell'); w.run(0.6);
  const [e, ...more] = w.events.filter(e => e.kind === 'answers'); same(e?.who, near); assert.equal(more.length, 0); assert.ok(near.goal?.use === phone && near.path.length, 'and really sets off'); w.physics.free();
});
test('a telephone that belongs to nobody is answered by a nosy target, whoever is nearer', () => {
  const { w, near, t } = scene(NOSY), phone = w.add('telephone', at(0, 0, 0)); w.run(0.3); const says = drawn(w, phone.pos, { thing: phone, part: 'bell', dir: DOWN }); same(says?.who, t); w.shoot(phone, 'bell'); w.run(9); assert.ok(t.using?.thing === phone || w.events.some(e => e.kind === 'uses' && e.thing === phone && e.who === t)); void near; w.physics.free();
});
