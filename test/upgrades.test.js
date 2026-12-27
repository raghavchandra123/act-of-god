import test from 'node:test';
import assert from 'node:assert/strict';
import { GADGETS, fire } from '../src/sim/gadgets.js';
import { KIT, gear, level } from '../src/sim/upgrades.js';
import { SPECIALS, release } from '../src/sim/specials.js';
import { fresh, record, improve, offers, rankOf, balance, stock, nextStep, buy, load, save, RANKS } from '../src/play/career.js';
import { Meters } from '../src/play/meters.js';

const rich = money => ({ ...fresh(1), money, done: 5 }), result = { verdict: 'accident', suspicion: 10, pay: 3000, links: 3, shots: 1, fresh: true, signature: { how: 'crushed', tool: 'chandelier' } };

test('every gadget, the rifle, the clock and your breath can be improved three times', () => {
  assert.deepEqual(new Set(Object.keys(KIT)), new Set([...Object.keys(GADGETS), 'rifle', 'clock', 'breath'])); for (const [id, steps] of Object.entries(KIT)) { assert.equal(steps.length, 3, id); for (const s of steps) assert.ok(s.text && s.text.split(' ').length <= 8, `${id}: ${s.text}`); assert.equal(!!steps[2].special, !!steps[2].key, id); if (steps[2].key) assert.ok(steps[2].key.split(' ').length <= 4, id); }
});
test('a gadget nobody has improved is the one it always was', () => { for (const id of Object.keys(GADGETS)) { const g = gear(id); assert.equal(g.uses, GADGETS[id].uses); assert.equal(g.level, 0); assert.equal(g.special, null); } assert.equal(level({}, 'winch'), 0); assert.equal(level({ kit: { winch: 2 } }, 'winch'), 2); });
test('each step keeps what the steps before it gave', () => { assert.deepEqual([0, 1, 2, 3].map(n => gear('winch', n).uses), [3, 4, 5, 5]); assert.equal(gear('winch', 2).special, null); assert.equal(gear('winch', 3).special, 'later'); assert.equal(gear('rifle', 2).reload < gear('rifle').reload, true); assert.equal(gear('clock', 3).most > gear('clock').most, true); });
test('money that is spent still counts towards the next rank', () => {
  const c = rich(RANKS[1].at + 500), s = nextStep(c, 'winch'), d = buy(c, 'winch'); assert.equal(d.kit.winch, 1); assert.equal(balance(d), balance(c) - s.price); assert.equal(rankOf(d), rankOf(c)); assert.equal(d.money, c.money);
  const e = record(d, offers(d)[0], result).career; assert.equal(e.kit.winch, 1); assert.equal(balance(e), balance(d) + 3000); assert.equal(improve({ career: e, best: 3000 }, offers(d)[0], { ...result, pay: 4000 }).career.kit.winch, 1);
});
test('nothing can be bought without the money, before its rank, or a fourth time', () => {
  const poor = rich(100); assert.equal(buy(poor, 'winch'), poor); const c = rich(5000); assert.ok(!stock(c).includes('letter')); assert.equal(buy(c, 'letter'), c); assert.ok(['rifle', 'clock', 'breath', 'winch'].every(id => stock(c).includes(id)));
  let d = rich(200000); for (let i = 0; i < 3; i++) d = buy(d, 'winch'); assert.equal(d.kit.winch, 3); assert.equal(nextStep(d, 'winch'), null); assert.equal(buy(d, 'winch'), d);
});
test('each step costs more than the last, and later gadgets cost more', () => { const c = rich(900000); for (const id of Object.keys(KIT)) { let d = c, last = 0; for (let i = 0; i < 3; i++) { const { price } = nextStep(d, id); assert.ok(price > last, id); last = price; d = buy(d, id); } } assert.ok(nextStep(c, 'letter').price > nextStep(c, 'winch').price); assert.ok(nextStep(c, 'winch').price <= 1500); });
test('what was bought is still there after a reload, and nonsense in the file is dropped', () => {
  const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }; save(buy(rich(9000), 'winch')); assert.equal(load().kit.winch, 1); save({ ...rich(9000), spent: 1e9, kit: { winch: 9, bazooka: 2, rifle: 'x', page: 2 } }); const c = load(); assert.deepEqual(c.kit, { winch: 3, page: 2 }); assert.equal(balance(c), 0); const old = rich(7000); delete old.spent; delete old.kit; save(old); assert.equal(balance(load()), 7000); assert.deepEqual(load().kit, {}); delete globalThis.localStorage;
});
test('the last step of a gadget is only there for those who bought it', () => { for (const [id, steps] of Object.entries(KIT)) if (GADGETS[id] && steps[2].special) assert.equal(typeof SPECIALS[id]?.use, 'function', id); const w = { kit: {}, later: [], emit: () => assert.fail() }; assert.equal(fire(w, 'winch', { special: true, at: { x: 0, y: 0, z: 0 } }).ok, false); assert.equal(release(w), false); });

test('stopped time runs out, starts again by itself, and has to come back a little first', () => {
  const m = new Meters({}); assert.ok(m.can('still')); let t = 0; while (m.use('still', 0.1) && t < 200) t += 0.1; assert.ok(t > 15 && t < 30, `${t}`); assert.ok(!m.can('still')); m.rest('still', 1); assert.ok(!m.can('still')); for (let i = 0; i < 10; i++) m.rest('still', 1); assert.ok(m.can('still')); assert.ok(m.share('still') < 1); for (let i = 0; i < 60; i++) m.rest('still', 1); assert.equal(m.share('still'), 1);
});
test('holding your breath is much shorter, and both last longer once improved', () => { const last = (kit, k) => { const m = new Meters(kit); let t = 0; while (m.use(k, 0.1) && t < 300) t += 0.1; return t; }; assert.ok(last({}, 'focus') < 6); assert.ok(last({ breath: 3 }, 'focus') > last({}, 'focus') * 1.8); assert.ok(last({ clock: 3 }, 'still') > last({}, 'still') * 1.8); });
test('neither runs out while somebody is still being taught', () => { const m = new Meters({}, true); for (let i = 0; i < 500; i++) assert.ok(m.use('still', 1)); assert.equal(m.share('still'), 1); });
