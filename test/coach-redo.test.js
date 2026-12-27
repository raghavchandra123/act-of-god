import { test } from 'node:test'; import assert from 'node:assert/strict'; import { page, seen } from './page.js'; import { LESSONS } from '../src/sim/lessons.js'; import { dir, lesson } from './school.js';
const body = page('desk', 'hud', 'coach'); const { Coach, HOLD } = await import('../src/play/coach.js'); const DT = 1 / 60;

function pupil(id) {
  const b = lesson(id, 2), told = [], view = { scoped: true }, c = new Coach({ scene: { add() {} }, effects: {}, props: {} }, view, null), s = { world: b.w, target: b.p, mode: 'live', tool: null, first: null, filing: 0, ended: null, limp: () => true, on() {} }; c.point = c.hide = () => {}; c.open(s, LESSONS.findIndex(l => l.id === id), (what, left) => told.push([what, left]));
  const chip = body.querySelector('#redo'), hold = (seconds, on = true) => { for (let t = 0; t < seconds; t += DT) c.update(DT, s, on); }, asked = () => told.filter(([what]) => what === 'again'); return { ...b, c, s, told, chip, hold, asked };
}

test('holding R starts the same lesson over, in every lesson, whatever has happened in it', () => {
  for (const { id } of LESSONS) for (const spoil of [() => {}, ({ p }) => p.die('crushed', null), ({ c }) => { c.fate = 'missed'; }, ({ s }) => { s.filing = 1; }]) { const P = pupil(id); spoil(P); P.hold(0.2, false); const before = P.asked().length; P.hold(HOLD + 0.1); assert.equal(P.asked().length, before + 1, id); assert.deepEqual(P.asked().at(-1), ['again', 0]); P.w.physics.free(); }
});
test('a tap on R, as if to reload, starts nothing over, and taps do not add up', () => { const P = pupil('chain'); for (let i = 0; i < 12; i++) { P.hold(0.15); P.hold(0.1, false); } assert.equal(P.asked().length, 0); assert.ok(HOLD >= 0.5 && HOLD <= 0.9); P.w.physics.free(); });
test('one long hold starts it over once, also when the new lesson begins under the same finger', () => { const P = pupil('drop'); P.hold(HOLD + 1); assert.equal(P.asked().length, 1); P.c.open(P.s, 0, what => P.told.push([what, 0])); P.hold(2); assert.equal(P.asked().length, 1); P.hold(0.1, false); P.hold(HOLD + 0.1); assert.equal(P.asked().length, 2); P.w.physics.free(); });
test('the last lesson is not passed by scaring the target off or by killing two others', () => {
  for (const [why, spoil] of [['away', w => { w.alarm.away = {}; }], ['toll', w => w.people.filter(p => !p.target).slice(0, 2).forEach(p => p.die('crushed', null))]]) { const P = pupil('free'); P.hold(0.5, false); assert.deepEqual(P.told, []); spoil(P.w); P.hold(1, false); assert.equal(P.c.fate, why); assert.deepEqual(P.told.map(([what]) => what), ['again']); assert.match(seen(body.querySelector('#lesson')).join(' '), why === 'away' ? /Got away/ : /Too many dead/); P.w.physics.free(); }
});
test('once it is starting over, a kill or a miss in the last moment no longer sends the player anywhere else', () => { const P = pupil('chain'); P.c.redo(); P.s.ended = {}; P.hold(1, false); P.c.fate = 'missed'; P.hold(1, false); assert.deepEqual(P.told, [['again', 0]]); P.w.physics.free(); });
test('the way to start over is on the screen all through every lesson, also when the guide has nothing to say, and the hold fills it', () => {
  for (const { id } of LESSONS) { const P = pupil(id), set = {}; P.chip.style.setProperty = (k, v) => { set[k] = v; }; P.hold(20, false); assert.ok(!P.c.root.hidden); assert.deepEqual(seen(P.chip), ['Hold', 'R', 'Restart', 'lesson'], id); P.hold(HOLD / 2); assert.ok(set['--held'] > 0.4 && set['--held'] < 0.6, `${set['--held']}`); P.hold(0.05, false); assert.equal(set['--held'], 0); P.w.physics.free(); }
});
