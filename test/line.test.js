import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Foresight } from '../src/sim/pull.js';
import { Line, outline } from '../src/play/line.js';
import { Session } from '../src/play/session.js';
import { at, lab, who } from './bench.js';

const camera = () => { const c = new THREE.PerspectiveCamera(34, 16 / 9, 1, 2200); c.position.set(0, 10.4, 103); c.rotation.set(-0.012, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); return c; }, end = t => ({ thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos } });
const table = (w, first, second) => {
  const view = { camera: camera(), k: 0 }, line = new Line({ scene: new THREE.Scene() }, view, new THREE.Texture()), s = Object.assign(Object.create(Session.prototype), { world: w, tool: { two: true }, first, hover: { ...second, kind: second.thing ? 'thing' : second.who ? 'person' : 'wall', person: second.who }, ended: null, filing: 0, view: { dir: { x: 0, z: -1 } }, ahead: new Foresight(w), pull: null });
  const seen = () => { const out = { lines: [], signs: [], dots: [] }, S = line.sprites, was = { line: S.line, sign: S.sign, dot: S.dot }; S.line = (a, b, wide) => out.lines.push({ a, b, wide }); S.sign = (p, icon, size, c, alpha, o = {}) => out.signs.push({ p, icon, ...o }); S.dot = p => out.dots.push(p); line.update(0.2, s); Object.assign(S, was); return out; };
  const settle = () => { for (let i = 0; i < 300 && (i < 2 || s.pull?.busy); i++) { s.foresee(); line.update(0.05, s); } return seen(); }; return { s, line, seen, settle, camera: view.camera };
};
const icons = out => out.signs.map(q => q.icon), near = (p, q, far = 0.01) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < far;

test('the arrow points the way the thing will go, whichever end it is, and an outline stands where it stops', () => {
  for (const [first, second, right] of [['marble_bust', 'fireplace', true], ['fireplace', 'marble_bust', false], ['bookcase', 'writing_desk', false], ['writing_desk', 'bookcase', true]]) {
    const w = lab(), a = w.add(first, at(-7, 0, 0)), b = w.add(second, at(7, 0, 0)); w.run(0.3); const { settle, s } = table(w, end(a), end(b)), out = settle(); assert.deepEqual(icons(out), ['arrow'], `${first} ${second}`); assert.equal(Math.cos(out.signs[0].turn) > 0.9, right, `${first} ${second}`); assert.equal(Math.cos(out.signs[0].turn) < -0.9, !right);
    const stop = s.pull.stop, edge = outline(camera(), stop); assert.ok(edge.length >= 4 && edge.length <= 6); for (const p of edge) assert.ok(out.lines.some(l => near(l.a, p)), 'a corner without a line'); assert.ok(out.lines.some(l => near(l.a, right ? a.pos : b.pos) && near(l.b, stop.at)), 'no line from the thing to where it stops'); w.physics.free();
  }
});

test('the arrow is there at once, the outline as soon as it is known', () => {
  const w = lab(), a = w.add('bookcase', at(-7, 0, 0)); w.run(0.3); const { s, seen } = table(w, end(a), { wall: true, at: at(3, 1, -14) }); s.pull = s.ahead.ask({ ...s.first, to: s.aimed(s.hover) }); let out = seen(); assert.ok(s.pull.busy); assert.deepEqual(icons(out), ['arrow']); assert.equal(out.lines.length, 1); while (s.ahead.step(20)); out = seen(); assert.ok(out.lines.length > 4); w.physics.free();
});

test('when nothing moves the line says so with a sign and no arrow', () => {
  const w = lab(), a = w.add('fireplace', at(-5, 0, 0)), b = w.add('fireplace', at(5, 0, 0)); w.run(0.3); const low = t => ({ ...end(t), at: { ...t.pos, y: 0.4 } }); let out = table(w, low(a), low(b)).settle(); assert.deepEqual(icons(out), ['slips']); assert.equal(out.dots.length, 2);
  out = table(w, end(a), end(a)).settle(); assert.deepEqual(icons(out), ['lock']); assert.equal(out.dots.length, 0); w.physics.free();
});

test('somebody on the line is shown tripping where they stand', () => {
  const w = lab(), b = w.add('fireplace', at(6, 0, 0)), p = who(w, 0, 0); w.run(0.3); const out = table(w, { who: p, at: { ...p.pos, y: 1.2 } }, end(b)).settle(); assert.deepEqual(icons(out).sort(), ['arrow', 'slips']); assert.ok(near(out.signs.find(q => q.icon === 'slips').p, p.pos, 1.3)); assert.ok(Math.cos(out.signs.find(q => q.icon === 'arrow').turn) > 0.9); w.physics.free();
});

test('the lane goes to the plan, and everything goes away with the first point or the tool', () => {
  const w = lab(), a = w.add('bookcase', at(-7, 0, 0)); w.run(0.3); const { s, seen, settle } = table(w, end(a), { at: at(2, 1, 0) }); assert.ok(settle().lines.length > 4); assert.ok(s.pull.danger); assert.ok(s.pull.danger.thing === a); s.first = null; s.foresee(); assert.ok(s.pull === null); for (let i = 0; i < 4; i++) seen(); const out = seen(); assert.equal(out.lines.length + out.signs.length, 0);
  s.first = end(a); settle(); assert.ok(s.pull); s.tool = null; s.foresee(); assert.ok(s.pull === null); w.physics.free();
});
