import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Glow } from '../src/play/glow.js';

const model = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(27).map((_, i) => i), 3)); g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 4)); g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]); return g; };
const drawn = g => ({ mesh: Object.assign(new THREE.Mesh(g), { visible: true }), parts: ['canopy', 'post'], hidden: new Set() });

test('only the triangles of the part that holds light up, exactly where the thing stands', () => {
  const scene = new THREE.Scene(), glow = new Glow(scene), v = drawn(model()); v.mesh.position.set(3, 1, -2); v.mesh.updateMatrixWorld(); glow.show(v, 'post', 0.5);
  assert.ok(scene.children.includes(glow.mesh)); assert.ok(glow.mesh.visible); assert.deepEqual([...glow.mesh.geometry.index.array], [3, 4, 5]); assert.ok(glow.mesh.matrixWorld.equals(v.mesh.matrixWorld)); assert.equal(glow.mesh.material.opacity > 0, true);
  const once = glow.mesh.geometry; glow.show(v, 'canopy', 1); assert.deepEqual([...glow.mesh.geometry.index.array], [0, 1, 2, 6, 7, 8]); glow.show(v, 'post', 1); assert.ok(glow.mesh.geometry === once, 'cut out once'); glow.hide(); assert.ok(!glow.mesh.visible);
});
test('a part that is gone or not drawn does not light up', () => {
  const glow = new Glow(new THREE.Scene()), v = drawn(model()); glow.show(v, 'wheel', 1); assert.ok(!glow.mesh.visible); v.hidden.add(1); glow.show(v, 'post', 1); assert.ok(!glow.mesh.visible); v.hidden.clear(); v.mesh.visible = false; glow.show(v, 'post', 1); assert.ok(!glow.mesh.visible); glow.show(undefined, 'post', 1); assert.ok(!glow.mesh.visible);
});
test('the line ends on the lit part itself, at the piece nearest to the sight', () => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 0.1, 0, 0, 3, 0, 1, 3, 0, 1, 3.1, 0]), 3)); g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(24).map((_, i) => (i % 4 === 1 ? 1 : 0)), 4)); g.setIndex([0, 1, 2, 3, 4, 5]);
  const glow = new Glow(new THREE.Scene()), v = drawn(g), close = (p, x, y, z) => assert.ok(Math.hypot(p.x - x, p.y - y, p.z - z) < 1e-6, JSON.stringify(p)); assert.equal(glow.near({ x: 0, y: 0, z: 0 }), null, 'nothing is lit'); v.mesh.position.set(10, 0, 5); v.mesh.updateMatrixWorld(); glow.show(v, 'post', 1);
  close(glow.near({ x: 10.5, y: -2, z: 5 }), 10.5, 0, 5); close(glow.near({ x: 10.5, y: 2.6, z: 5 }), 10.5, 3, 5); glow.hide(); assert.equal(glow.near({ x: 0, y: 0, z: 0 }), null);
});
