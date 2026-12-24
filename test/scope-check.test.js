import test from 'node:test';
import assert from 'node:assert/strict';
import { mark, tally, judge } from './evenings.js';
import { twin } from './twin.js';
import { at, lab, who } from './bench.js';

const place = { x: 0, y: 0, z: 0 }, seen = (said, verdict, more = {}) => ({ said, p: said?.who === -1 ? null : said && {}, same: true, early: false, stopped: false, place: false, also: [], reacted: verdict && verdict !== 'never' && verdict !== 'hurt' ? [{}] : [], verdict, ...more });
const named = { who: 1, to: place }, asked = { who: 1, to: null }, unsure = { who: -1, to: null }, row = (said, verdict, more) => { const r = seen(said, verdict, more); return { answer: r.p ? (said.to ? 'named' : 'person') : said ? 'unsure' : 'nobody', verdict, stopped: r.stopped, needless: false, ...mark(r) }; };
const passes = all => { try { judge(all, assert); return true; } catch (e) { if (e.code !== 'ERR_ASSERTION') throw e; return false; } }, twenty = (...odd) => [...odd, ...Array.from({ length: 20 - odd.length }, () => row(asked, 'first'))];

test('late but right: the person shown comes, but somebody else is there before them; counted on its own, not as wrong', () => {
  for (const [said, more] of [[asked, {}], [named, { place: true }]]) for (const beaten of [true, false]) assert.deepEqual(mark(seen(said, 'later', { beaten, ...more })), { late: beaten, wrong: false });
  assert.deepEqual(mark(seen(named, 'later')), { late: false, wrong: true }); assert.deepEqual(mark(seen(asked, 'first')), { late: false, wrong: false }); assert.deepEqual(mark(seen(named, 'together', { place: true })), { late: false, wrong: false });
});
test('wrong: the person shown never reacts or goes down first, a wrong place, or "nobody" when somebody reacts', () => {
  for (const r of [seen(asked, 'never'), seen(asked, 'hurt'), seen(named, 'first'), seen(null, null, { reacted: [{}] }), seen(asked, 'first', { same: false }), seen(asked, 'first', { early: true })]) assert.equal(mark(r).wrong, true);
  for (const r of [seen(null, null), seen(unsure, null), seen(named, 'hurt', { stopped: true })]) assert.equal(mark(r).wrong, false);
});
test('whoever is there first may set off after others, as often as that happens', () => assert.ok(passes(twenty(...Array.from({ length: 5 }, () => row(asked, 'later', { beaten: false }))))));
test('the late ones are printed beside the wrong ones, and more than two of a kind in 20 shots do not pass', () => {
  assert.match(tally(twenty(row(asked, 'later', { beaten: true }), row(asked, 'later', { beaten: true }), row(asked, 'never'))), /20 with a question mark \(17 first, 0 together with somebody else, 0 first there after others set off, 2 late but right, 0 stopped by an accident, 1 wrong\)/);
  assert.ok(passes(twenty(row(asked, 'later', { beaten: true }), row(asked, 'later', { beaten: true })))); assert.ok(!passes(twenty(...Array.from({ length: 3 }, () => row(asked, 'later', { beaten: true }))))); assert.ok(passes(twenty(...[0, 1].map(() => row(asked, 'later', { beaten: true })), ...[0, 1].map(() => row(named, 'later', { place: true, beaten: true })))));
  assert.ok(passes(twenty(row(null, null, { reacted: [{}] })))); assert.ok(!passes(twenty(row(named, 'first'), row(named, 'first'))));
});
test('whoever sets off sooner from further away does not count as there first, whoever is there sooner does', () => {
  const HOLE = at(0, 0, 0), go = far => twin(() => { const w = lab(), guest = who(w, 5, 0, { traits: { curious: 0.6, nervous: 0.1 } }), desk = w.add('writing_desk', at(0, 0, -1)); who(w, -far, 0, { name: 'Bram Holt', role: 'engineer' }); guest.alert = 1; w.run(0.2); return { w, guest, desk, at: HOLE }; }, m => ({ who: m.guest, mood: 'curious', to: null }), m => { const cause = m.w.emit('shot', { at: HOLE, part: 'ground', dir: { x: 0, y: -1, z: 0 }, loud: 0.45 }); m.w.emit('snap', { at: HOLE, thing: m.desk, loud: 0.1, cause }); });
  for (const [far, beaten] of [[13, false], [3.5, true]]) { const r = go(far); assert.equal(r.verdict, 'later', `engineer at ${far} m: ${r.reacted.map(s => `${s.q.name} ${s.how} ${s.when}`).join(', ')}`); assert.equal(r.beaten, beaten, `engineer at ${far} m`); r.w.physics.free(); }
});
