import test from 'node:test';
import assert from 'node:assert/strict';
import { mark, tally, judge } from './evenings.js';

const place = { x: 0, y: 0, z: 0 }, seen = (said, verdict, more = {}) => ({ said, p: said?.who === -1 ? null : said && {}, same: true, early: false, stopped: false, place: false, also: [], reacted: verdict && verdict !== 'never' && verdict !== 'hurt' ? [{}] : [], verdict, ...more });
const named = { who: 1, to: place }, asked = { who: 1, to: null }, unsure = { who: -1, to: null }, row = (said, verdict, more) => { const r = seen(said, verdict, more); return { answer: r.p ? (said.to ? 'named' : 'person') : said ? 'unsure' : 'nobody', verdict, stopped: r.stopped, needless: false, ...mark(r) }; };
const passes = all => { try { judge(all, assert); return true; } catch (e) { if (e.code !== 'ERR_ASSERTION') throw e; return false; } }, twenty = (...odd) => [...odd, ...Array.from({ length: 20 - odd.length }, () => row(asked, 'first'))];

test('late but right: the person shown reacts, only not first; counted on its own, not as wrong', () => {
  for (const [said, more] of [[asked, {}], [named, { place: true }]]) assert.deepEqual(mark(seen(said, 'later', more)), { late: true, wrong: false });
  assert.deepEqual(mark(seen(named, 'later')), { late: false, wrong: true }); assert.deepEqual(mark(seen(asked, 'first')), { late: false, wrong: false }); assert.deepEqual(mark(seen(named, 'together', { place: true })), { late: false, wrong: false });
});
test('wrong: the person shown never reacts or goes down first, a wrong place, or "nobody" when somebody reacts', () => {
  for (const r of [seen(asked, 'never'), seen(asked, 'hurt'), seen(named, 'first'), seen(null, null, { reacted: [{}] }), seen(asked, 'first', { same: false }), seen(asked, 'first', { early: true })]) assert.equal(mark(r).wrong, true);
  for (const r of [seen(null, null), seen(unsure, null), seen(named, 'hurt', { stopped: true })]) assert.equal(mark(r).wrong, false);
});
test('the late ones are printed beside the wrong ones, and more than two of a kind in 20 shots do not pass', () => {
  assert.match(tally(twenty(row(asked, 'later'), row(asked, 'later'), row(asked, 'never'))), /20 with a question mark \(17 first, 0 together with somebody else, 2 late but right, 0 stopped by an accident, 1 wrong\)/);
  assert.ok(passes(twenty(row(asked, 'later'), row(asked, 'later')))); assert.ok(!passes(twenty(...Array.from({ length: 3 }, () => row(asked, 'later'))))); assert.ok(passes(twenty(...[0, 1].map(() => row(asked, 'later')), ...[0, 1].map(() => row(named, 'later', { place: true })))));
  assert.ok(passes(twenty(row(null, null, { reacted: [{}] })))); assert.ok(!passes(twenty(row(named, 'first'), row(named, 'first'))));
});
