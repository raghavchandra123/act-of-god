import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, offers, record, improve, loadout, rankOf, RANKS } from '../src/play/career.js';

const result = (o = {}) => ({ verdict: 'accident', suspicion: 10, pay: 900, links: 1, shots: 1, fresh: true, signature: { how: 'crushed', tool: 'bookcase', weapon: 'bookcase' }, ...o }), heater = { how: 'explosion', tool: 'champagne_bottle', weapon: 'patio_heater' };
const murder = result({ verdict: 'murder', pay: 0, signature: { how: 'shot', tool: null, weapon: null } }), start = (o = {}) => { const c = { ...fresh(3), ...o }; return { c, offer: { ...offers(c)[0], clause: { id: 'gathering', pays: 2 } } }; };

test('a better second try pays the difference and nothing more', () => {
  const { c, offer } = start(), one = record(c, offer, result()), two = improve(one, offer, result({ pay: 2400, links: 3, signature: heater }), { met: true });
  assert.equal(one.pay, 900); assert.equal(one.worth, 900); assert.equal(two.worth, 4800); assert.equal(two.pay, 3900); assert.equal(two.career.money, 4800); assert.equal(two.best, 4800); assert.equal(two.met, true); assert.equal(two.discovered, true); assert.equal(two.career.longest, 3);
});
test('the same thing twice, or a worse one, pays nothing and changes no money', () => {
  const { c, offer } = start(), one = record(c, offer, result({ pay: 2400 })); for (const again of [result({ pay: 2400 }), result({ pay: 900 }), murder]) { const two = improve(one, offer, again); assert.equal(two.pay, 0); assert.equal(two.best, 2400); assert.equal(two.career.money, 2400); assert.equal(two.promoted, null); assert.deepEqual(two.career.past, one.career.past); }
});
test('however often they try, a contract pays its best try once', () => {
  const { c, offer } = start(); let r = record(c, offer, result({ pay: 500 })), paid = r.pay; for (const pay of [700, 300, 700, 2600, 2600, 100]) { r = improve(r, offer, result({ pay })); paid += r.pay; } assert.equal(paid, 2600); assert.equal(r.career.money, 2600);
});
test('a contract is done once, so the next three cases stay the same, and it leaves one method on file: the one that was paid', () => {
  const { c, offer } = start(), one = record(c, offer, result()), two = improve(one, offer, result({ pay: 2400, signature: heater })); assert.equal(two.career.done, one.career.done); assert.deepEqual(offers(two.career).map(o => o.seed), offers({ ...one.career, money: two.career.money }).map(o => o.seed)); assert.deepEqual(two.career.past, [heater]);
});
test('a murder stays with the inspector, but a proper accident afterwards is paid in full', () => {
  const { c, offer } = start(), one = record(c, offer, murder), two = improve(one, offer, result()); assert.equal(two.pay, 900); assert.equal(two.career.heat, one.career.heat); const three = improve(two, offer, murder); assert.equal(three.career.heat, two.career.heat); assert.equal(three.pay, 0);
});
test('the difference can bring the next rank and its tools', () => {
  const { c, offer } = start({ money: RANKS[1].at - 1000 }), one = record(c, offer, result()), two = improve(one, offer, result({ pay: 2400 })); assert.equal(one.promoted, null); assert.equal(two.promoted, RANKS[1].name); assert.equal(rankOf(two.career), 1); assert.ok(two.unlocked.length > 0 && two.unlocked.every(k => loadout(two.career).unlocked.includes(k)));
});
test('a new kind of death goes in the ledger even when the try pays nothing', () => {
  const { c, offer } = start(), one = record(c, offer, result({ pay: 2400 })), two = improve(one, offer, result({ pay: 900, signature: heater })); assert.equal(two.discovered, true); assert.equal(two.pay, 0); assert.ok(two.career.ledger['explosion|champagne_bottle']); assert.equal(improve(two, offer, result({ pay: 900, signature: heater })).discovered, false);
});
