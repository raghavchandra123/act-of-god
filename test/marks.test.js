import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { seat, WIDE } from '../src/world/effects/marks.js';

const mesh = (g, set = () => {}) => { g.boundsTree = new MeshBVH(g); const m = new THREE.Mesh(g); set(m); m.updateMatrixWorld(true); return m; }, V = (x, y, z) => new THREE.Vector3(x, y, z), shot = (m, from, to) => { const r = new THREE.Raycaster(from, to.clone().sub(from).normalize()); const h = r.intersectObject(m)[0]; assert.ok(h, 'the shot missed'); return { at: h.point, n: h.face.normal.clone().transformDirection(m.matrixWorld) }; };
const bed = (m, x, y, wide = WIDE.metal) => { const { at, n } = shot(m, V(x, y, 9), V(x, y, 0)); return { ...seat(m, at, n, wide, V(0, 0, 1)), at, was: n }; };
const rods = [['a railing bar', 0.008], ['a balcony bar', 0.011], ['a cable', 0.004], ['a chair leg', 0.022], ['a handrail', 0.03]];

for (const [name, r] of rods) test(`a mark on ${name} is no wider than the ${name.split(' ').pop()} and lies in the middle of what the shooter sees of it, wherever it is hit`, () => {
  for (const tilt of [0, 0.4, 0.8, 1.571]) for (const off of [-0.95, -0.8, -0.3, 0, 0.5, 0.85]) {
    const m = mesh(new THREE.CylinderGeometry(r, r, 2, 16), o => { o.rotation.z = tilt; }), across = V(Math.cos(tilt), Math.sin(tilt), 0), { size, point, n } = bed(m, across.x * off * r, across.y * off * r), what = `${name}, tilted ${tilt}, hit at ${off}`;
    assert.ok(n.z > 0.999, `${what}: does not face the shooter`); assert.ok(size > 0.9 * r, `${what}: only ${(size * 1000).toFixed(1)} mm`); assert.ok(Math.abs(point.dot(across)) + size / 2 <= r, `${what}: ${((Math.abs(point.dot(across)) + size / 2 - r) * 1000).toFixed(1)} mm over the edge`); assert.ok(point.z > r * 0.8 && point.z < r * 1.01, `${what}: ${point.z} is not on the front`);
  }
});
test('on a wall it keeps its full size and lies where the bullet went in', () => { const m = mesh(new THREE.BoxGeometry(4, 3, 0.2)), s = bed(m, 0.3, 0.2, WIDE.stone); assert.equal(s.size, WIDE.stone); assert.ok(s.point.distanceTo(s.at) < 1e-6 && s.n === s.was); });
test('near the edge of a board it shrinks instead of hanging over, and moves at most three centimetres', () => {
  const m = mesh(new THREE.BoxGeometry(1, 1, 0.05)); for (const d of [0.005, 0.02, 0.05, 0.09]) for (const [x, y] of [[0.5 - d, 0.1], [0.1, 0.5 - d], [d - 0.5, d - 0.5]]) { const s = bed(m, x, y, WIDE.wood); assert.ok(Math.abs(s.point.x) + s.size / 2 < 0.506 && Math.abs(s.point.y) + s.size / 2 < 0.506, `${d} m from the edge: ${s.size.toFixed(3)} at ${s.point.x.toFixed(3)}, ${s.point.y.toFixed(3)}`); assert.ok(s.size >= 0.05); assert.ok(s.point.distanceTo(s.at) < 0.045); }
});
test('it does not jump the gap to the next bar', () => { const a = new THREE.CylinderGeometry(0.008, 0.008, 2, 8), pos = [], n = a.attributes.position.count; for (const x of [-0.06, 0, 0.06]) for (let i = 0; i < n; i++) pos.push(a.attributes.position.getX(i) + x, a.attributes.position.getY(i), a.attributes.position.getZ(i)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([0, 1, 2].flatMap(k => [...a.index.array].map(i => i + k * n))); g.computeVertexNormals(); const s = bed(mesh(g), 0.003, 0.4, WIDE.stone); assert.ok(s.size <= 0.0161, `${s.size}`); });
