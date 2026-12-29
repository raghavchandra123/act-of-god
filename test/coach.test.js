import { test } from 'node:test'; import assert from 'node:assert/strict'; import { page, seen } from './page.js';
page('desk', 'hud', 'coach'); const { Coach, STEPS, FAILED, next } = await import('../src/play/coach.js'), { lesson, wall } = await import('./school.js'), { LESSONS } = await import('../src/sim/lessons.js');

const thing = (type, ...parts) => ({ type, def: { parts: parts.map(name => ({ name })) } }), ROLES = { drop: { hang: { thing: thing('chandelier', 'chain', 'frame'), part: 'chain' } }, lure: { hang: { thing: thing('chandelier', 'chain', 'frame'), part: 'chain' }, ring: { at: { x: 0, y: 0, z: -12 } }, wall: { at: { x: 0, y: 2, z: -14 } } }, chain: { first: { thing: thing('champagne_tower', 'glasses'), part: 'glasses' }, second: { thing: thing('carving_station', 'heat lamp', 'wheel'), part: 'heat lamp' } }, tools: { pull: { thing: thing('stuffed_bear', 'body', 'base') }, to: { at: { x: 0, y: 0, z: 0 } } }, free: {} };
const start = id => ({ id, roles: ROLES[id], world: { events: [], puddles: [], time: 0, things: new Map(id === 'chain' ? [[1, { ...ROLES.chain.first.thing, room: { id: 'hall' } }], [2, { ...ROLES.chain.second.thing, room: { id: 'hall' } }]] : []) }, target: {}, mode: 'live', scoped: false, tool: null, hooked: null, found: false, called: false, under: false, waited: 0, rested: 0 }), said = (s, c) => (typeof s.say === 'function' ? s.say(c) : s.say), shot = (c, role, part = c.roles[role].part) => c.world.events.push({ kind: 'shot', thing: c.roles[role].thing, part });
const walk = (id, moves) => { const c = start(id), done = new Set(), list = [next(STEPS[id], c, done)]; for (const m of moves) { m(c); list.push(next(STEPS[id], c, done)); } return { c, done, list: list.map(s => (s ? STEPS[id].indexOf(s) : null)) }; };

test('every lesson has its steps, and only the last one gives no instructions', () => { assert.deepEqual(Object.keys(STEPS), LESSONS.map(l => l.id)); for (const { id } of LESSONS) assert.ok(id === 'free' ? STEPS[id].length === 1 && !STEPS[id][0].point : STEPS[id].length >= 2, id); });
test('each step follows once the one before it is done', () => {
  assert.deepEqual(walk('drop', [c => (c.found = true), c => (c.scoped = true), c => (c.target.dead = {})]).list, [0, 1, 2, null]);
  assert.deepEqual(walk('lure', [c => (c.mode = 'still'), c => (c.scoped = true), c => (c.rested = 2), c => { c.called = true; c.mode = 'live'; }, c => (c.under = true), c => (c.mode = 'still'), c => (c.target.dead = {})]).list, [0, 1, 2, 3, 4, 5, 6, null]);
  assert.deepEqual(walk('chain', [c => shot(c, 'first'), c => shot(c, 'second', 'wheel'), c => shot(c, 'second')]).list, [0, 1, 1, null]);
  assert.deepEqual(walk('tools', [c => (c.tool = 'winch'), c => (c.hooked = { type: 'wall' }), c => (c.hooked = c.roles.pull.thing), c => { c.hooked = null; c.tool = null; c.world.events.push({ kind: 'gadget', gadget: 'winch', time: 0 }); }, c => (c.world.time = 5), c => (c.target.dead = {})]).list, [0, 1, 1, 2, null, 0, null]);
  assert.deepEqual(walk('tools', [c => { c.tool = 'whistler'; c.world.events.push({ kind: 'gadget', gadget: 'whistler', time: 0 }); }]).list, [0, 0]);
});
test('whoever does it in one go is not held up', () => { assert.deepEqual(walk('drop', [c => { c.scoped = true; c.target.dead = {}; }]).list, [0, null]); assert.deepEqual(walk('lure', [c => { c.mode = 'still'; c.scoped = c.called = c.under = true; }]).list, [0, 6]); });
test('a step the player slips out of comes back, one that is over does not', () => {
  assert.deepEqual(walk('drop', [c => (c.found = true), c => (c.scoped = true), c => (c.scoped = false)]).list, [0, 1, 2, 1]); assert.deepEqual(walk('tools', [c => (c.tool = 'winch'), c => (c.tool = null)]).list, [0, 1, 0]);
  const seen = [c => { c.mode = 'still'; c.scoped = true; }, c => (c.waited = 9)]; assert.deepEqual(walk('lure', [...seen, c => (c.mode = 'live')]).list, [0, 2, 3, 3]); assert.deepEqual(walk('lure', [...seen, c => (c.called = true), c => (c.called = false)]).list, [0, 2, 3, 4, 3]);
});
test('from the shot into the wall until they stand under it, the guide never goes back to the wall, and time runs on slowly once they are there', () => {
  const b = lesson('lure', 3), c = Object.assign(Object.create(Coach.prototype), { s: { world: b.w, target: b.p, mode: 'live' }, view: { scoped: true }, id: 'lure', roles: b.r, fate: null, under: false, called: false, waited: 9, rested: 2 }), done = new Set(STEPS.lure.slice(0, 3)), list = []; c.notice(); assert.equal(next(STEPS.lure, c, done), STEPS.lure[3]); assert.equal(c.halt, false);
  wall(b.w, b.r.wall.at); for (let i = 0; i < 200 && !c.under; i++) { b.w.run(0.05); c.notice(); list.push(STEPS.lure.indexOf(next(STEPS.lure, c, done))); } assert.equal(c.under, true); assert.equal(c.halt, true); assert.deepEqual([...new Set(list)], [4, 5]);
  let stay = 0; while (c.under && stay < 20) { b.w.run(0.1); c.notice(); stay += 0.1; } assert.ok(stay > 3.5, `${stay} s`); assert.equal(c.halt, false);
});
test('the ring has to be looked at for a moment, or it moves on by itself', () => { for (const [k, less, enough] of [['rested', 0.5, 1.1], ['waited', 5, 7.1]]) { const c = start('lure'), done = new Set(), S = STEPS.lure; c.mode = 'still'; c.scoped = true; assert.equal(next(S, c, done), S[2]); c[k] = less; assert.equal(next(S, c, done), S[2]); c[k] = enough; assert.equal(next(S, c, done), S[3]); } });
test('only the first two lessons point at once, the third and fourth wait to be asked for help, and the last one never helps', () => {
  const kinds = id => STEPS[id].map(s => (s.point ? 'point' : s.hint ? 'hint' : '')).filter(Boolean); assert.deepEqual(kinds('drop'), ['point']); assert.deepEqual(kinds('lure'), ['point', 'point', 'hint']); assert.deepEqual(kinds('chain'), ['hint', 'hint']); assert.deepEqual(kinds('tools'), ['hint', 'hint']); assert.deepEqual(kinds('free'), []);
  for (const { id } of LESSONS) for (const s of STEPS[id]) for (const r of [s.point, s.hint]) if (r) assert.ok(ROLES[id][r], `${id} ${r}`);
});
test('a line has at most ten words and names the thing it means', () => {
  for (const { id } of LESSONS) for (const s of STEPS[id]) { const text = said(s, start(id)); assert.ok(text.split(/\s+/).length <= 10, text); assert.ok(!/undefined/.test(text), text); }
  assert.match(said(STEPS.drop[2], start('drop')), /chain/); assert.match(said(STEPS.tools[1], start('tools')), /stuffed bear/); for (const f of Object.values(FAILED)) assert.ok(f.split(' ').length <= 4, f);
});

test('the chain prompt clears on release, before the chandelier reaches the ground', () => {
  for (const id of ['drop', 'lure']) {
    const c = start(id), light = { fixed: true };
    c.roles = { hang: { thing: light } };
    c.scoped = true;
    c.done = new Set(STEPS[id].slice(0, -1));
    const now = () => Coach.prototype.now.call(c);
    assert.equal(now(), STEPS[id].at(-1));
    light.fixed = false;
    assert.equal(now(), null);
    c.target.dead = {};
    c.s = { limp: () => true };
    assert.equal(now().keys[0], 'Enter');
  }
});
