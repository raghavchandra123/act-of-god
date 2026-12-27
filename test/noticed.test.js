import test from 'node:test';
import assert from 'node:assert/strict';
import { page, seen, said } from './page.js';
import { lab, who, at, gadget, hotel } from './bench.js';
import { camera, on, table } from './table.js';
import { begin } from '../src/sim/attention.js';
import { inspect, sayLive } from '../src/sim/inspector.js';
import { notice, alarm, causes, noted, happened } from '../src/play/short.js';
import { GLYPHS } from '../src/play/glyphs.js';
import { ICONS } from '../src/play/marks.js';

const body = page('hud', 'desk'), { Hud } = await import('../src/play/hud.js'), { Desk, advice, LEARNED } = await import('../src/play/desk.js'), { Session } = await import('../src/play/session.js');
const near = (w, p) => w.emit('shot', { at: { x: p.pos.x + 0.5, y: p.pos.y + 1.4, z: p.pos.z }, part: 'wall', dir: { x: 0, y: 0, z: -1 }, loud: 0.45 });
const evening = () => { const w = hotel(), t = who(w, 3, -6, { name: 'Ingrid Whitlock', target: true }); w.add('cable_car', { x: 40, y: 0.02, z: -1 }, { room: 'station' }); begin(w); return { w, t }; };

test('the alarm has three steps, and every reason has a picture and few words', () => {
  const { w, t } = evening(); assert.deepEqual(alarm(w).pips, ['', '', '']); near(w, t); assert.deepEqual(alarm(w).pips, ['half', '', '']); near(w, t); near(w, t); assert.deepEqual(alarm(w).pips, ['full', 'half', '']); assert.equal(alarm(lab()), null);
  for (const why of ['shot', 'odd', 'body']) { const n = notice({ why }); assert.ok(GLYPHS.includes(n.icon)); assert.ok(n.text.split(' ').length <= 3); } assert.deepEqual(causes(w).map(c => [c.icon, c.n]), [['shot', 3]]); w.physics.free();
});

test('running away is told with a picture, and the reasons in the report have one too', () => {
  const { w, t } = evening(); for (let i = 0; i < 6; i++) near(w, t); const e = w.events.find(e => e.kind === 'escapes'); assert.equal(sayLive(e), 'Ingrid Whitlock made for the cable car.'); assert.equal(happened(e).icon, 'run'); w.physics.free();
  for (const text of ['Ada Quill saw the signal cannon move all by itself.', '3 people saw the bear move all by itself.', 'Ada Quill saw Ingrid fly off their feet.', 'Nobody can say how the bear got there.', 'Ingrid Whitlock was already running for the cable car.']) { const n = noted({ text }); assert.ok(GLYPHS.includes(n.icon) && n.text !== 'Something odd', text); }
  assert.equal(advice({ evidence: [{ points: 45, text: 'Ada Quill saw the bear move all by itself.' }, { points: 3, text: 'x' }] }), 'Somebody saw that.'); assert.ok(LEARNED.every(r => r.icons.every(ids => ids.split(' ').every(id => GLYPHS.includes(id))))); assert.ok(ICONS.includes('eye'));
});

test('eyes over whoever would see the pull', () => {
  const w = lab({ outdoors: true }), p = who(w, -7, 7, { target: true }), q = who(w, 1, 5), r = who(w, 3, 5); q.yaw = r.yaw = Math.PI; w.run(0.2); const { plan, session } = table(w, p, camera(0, 1)); session.mode = 'still'; session.seers = [q]; plan.update(0.1, session); assert.deepEqual(on(plan, 'watching').map(m => m.who), [q]); session.seers = []; plan.update(0.1, session); assert.equal(on(plan, 'watching').length, 0); w.physics.free();
});

const judged = world => { const told = [], s = Object.assign(Object.create(Session.prototype), { world, ended: null, fate: null, listeners: new Set([(kind, d) => told.push([kind, d.failed])]) }); return { s, told }; };
test('two innocent deaths end the evening after a moment, unless the target dies in time', () => {
  const { w, t } = evening(), { s, told } = judged(w); s.judge(9); assert.equal(told.length, 0); who(w, -2, -8).die('burned', null); who(w, -2, -9).die('burned', null); s.judge(1); assert.equal(told.length, 0); s.judge(3); assert.deepEqual(told, [['failed', 'toll']]); s.judge(3); assert.equal(told.length, 1); w.physics.free();
  const b = evening(), j = judged(b.w); who(b.w, -2, -8).die('burned', null); who(b.w, -2, -9).die('burned', null); j.s.judge(1); b.t.die('burned', null); j.s.judge(9); assert.equal(j.told.length, 0); assert.equal(inspect(b.w, b.t).verdict, 'murder'); b.w.physics.free();
});

test('the page after a lost evening says why in a few words and offers another try', () => {
  const D = new Desk(null), root = body.querySelector('#desk'), { w, t } = evening(); for (let i = 0; i < 6; i++) near(w, t); const clicks = []; D.failed({ target: t, world: w, ended: { failed: 'away' } }, { desk: () => clicks.push('desk'), again: () => clicks.push('again') }); clearTimeout(D.typing);
  assert.ok(seen(root).length <= 14, seen(root).join(' ')); assert.match(said(root), /took the cable car/); assert.match(seen(root).join(' '), /Scared off\./); assert.match(said(root), /6 times/); for (const b of root.querySelectorAll('button')) b.onclick(); assert.deepEqual(clicks, ['again', 'desk']);
  who(w, -2, -8, { name: 'Bo Strand' }).die('burned', null); who(w, -2, -9).die('crushed', null); D.failed({ target: t, world: w, ended: { failed: 'toll' } }, { desk() {}, again() {} }); clearTimeout(D.typing); assert.match(said(root), /Bo Strand/); assert.match(seen(root).join(' '), /Case lost/); assert.match(seen(root).join(' '), /Two bystanders died\./); D.hide(); w.physics.free();
});
