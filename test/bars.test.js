import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Aim } from '../src/play/aim.js';

const box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };
const aim = (...bars) => new Aim({ hotel: [box(20, 10, 0.4, 0, 5, -12), ...bars], hung: [], props: { pick: () => null }, world: { things: new Map(), panes: [] } }, { zoom: 6, camera: new THREE.PerspectiveCamera(34, 1.6, 0.5, 900) }, new Map());
const EYE = 14, drop = z => (EYE - 3) / 103 * z, at = (a, x, y) => { const o = new THREE.Vector3(x, EYE, 103); return a.cast(o, new THREE.Vector3(x, y, 0).sub(o).normalize(), false, false); };

test('a bullet goes past a thin window bar, lying or standing', () => {
  const a = aim(box(20, 0.05, 0.14, 0, 3, 0), box(0.14, 10, 0.14, 2, 5, 0));
  for (const [x, y] of [[0, 3], [2, 6], [2, 3]]) assert.ok(at(a, x, y).point.z < -11, `stopped at ${x}, ${y}`);
});
test('it goes past several bars in a row', () => { const a = aim(box(20, 0.05, 0.1, 0, 3, 0), box(20, 0.05, 0.1, 0, 3 + drop(-2), -2), box(20, 0.05, 0.1, 0, 3 + drop(-4), -4)); assert.ok(at(a, 0, 3).point.z < -11); });
test('a post, a wall and the edge of a wall still stop it', () => {
  const a = aim(box(0.64, 10, 0.6, 0, 5, 0), box(4, 10, 0.3, 6, 5, 0));
  for (const [x, y] of [[0, 3], [0.3, 3], [6, 3], [4.03, 3]]) assert.ok(at(a, x, y).point.z > -1, `went through at ${x}, ${y}`);
});

const scene = (...things) => {
  const eye = new THREE.Vector3(0, EYE, 103), camera = new THREE.PerspectiveCamera(7, 1.6), all = things.map(({ at, size, part, role, bulk = 1, big = 2 }) => ({ box: new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...at), new THREE.Vector3(...size)), part, view: { parts: [part], bulk: [bulk] }, thing: { def: { size: [big, big, big] }, parts: { [part]: { name: part, role } } } }));
  camera.position.copy(eye); camera.lookAt(3, 3, -2); camera.updateMatrixWorld(); const pick = ray => all.map(o => ({ ...o, point: ray.ray.intersectBox(o.box, new THREE.Vector3()) })).filter(o => o.point).map(o => ({ ...o, distance: o.point.distanceTo(ray.ray.origin), normal: new THREE.Vector3(0, 0, 1) })).sort((a, b) => a.distance - b.distance)[0] ?? null;
  const a = new Aim({ hotel: [box(60, 20, 0.4, 0, 5, -12)], hung: [], props: { pick }, world: { things: new Map(), panes: [] } }, { zoom: 6, camera }, new Map()); return (x, y) => { const h = a.cast(eye.clone(), new THREE.Vector3(x, y, -2).sub(eye).normalize(), true, false); return h.part ?? h.kind; };
};
const cable = { at: [3, 3, -2], size: [0.03, 1.6, 0.03], part: 'cable', role: 'cable', bulk: 0.63 };

test('a whole thing no bigger than a hand is caught from just beside it', () => { const aimed = scene({ at: [3, 3, -2], size: [0.12, 0.12, 0.12], part: 'head', role: 'valve', big: 0.12 }); assert.equal(aimed(3, 3), 'head'); assert.equal(aimed(3.14, 3), 'head'); assert.equal(aimed(3.5, 3), 'wall'); });
test('a long thin cable is caught from just beside it, before a wall and before the plain body it hangs on', () => {
  const alone = scene(cable); assert.equal(alone(3.1, 3), 'cable'); assert.equal(alone(3.5, 3), 'wall'); const speaker = scene(cable, { at: [3.5, 3, -2.4], size: [0.9, 1.8, 0.7], part: 'cabinet', role: 'body' }); assert.equal(speaker(3.1, 3), 'cable'); assert.equal(speaker(3.5, 3), 'cabinet');
});
test('what works and lies right under the crosshair is never swapped for a big neighbour', () => { const aimed = scene(cable, { at: [3.5, 3, -2.4], size: [0.9, 1.8, 0.7], part: 'cone', role: 'sound' }); assert.equal(aimed(3.1, 3), 'cone'); });
test('a plain body and a broken part catch nothing', () => { assert.equal(scene({ ...cable, role: 'body' })(3.1, 3), 'wall'); });
