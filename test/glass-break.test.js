import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Glass } from '../src/world/effects/glass.js';
import { fracture, MAX_TEETH } from '../src/world/effects/fracture.js';
import panes from '../src/world/panes.json' with { type: 'json' };

const seed = k => () => (k = (k * 16807 + 11) % 2147483647) / 2147483647;
const floors = { inside: 0, outside: 0 };
const centre = ([x0, x1, y0, y1]) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
const hit = i => ({ at: centre(panes[i]), dir: 1, speed: 6 });
const make = () => new Glass(new THREE.Scene(), new THREE.Texture());
const corners = p => [[p.ax, p.ay], [p.bx, p.by], [-p.ax - p.bx, -p.ay - p.by]];

test('the falling glass and the teeth left in the frame tile every hotel window, even on a corner hit', () => {
  const random = seed(47);
  for (const pane of panes) {
    const [x0, x1, y0, y1] = pane;
    for (const at of [centre(pane), { x: x1, y: y0 }, { x: x0 + 0.2, y: y1 - 0.17 }]) {
      const { shards, rim } = fracture({ x0, x1, y0, y1 }, { at, dir: -1, speed: 4 }, floors, random);
      assert.ok(shards.length >= 50 && shards.length <= 120 && rim.length <= MAX_TEETH);
      let area = 0;
      for (const p of shards) {
        const a = 1.5 * (p.ax * p.by - p.ay * p.bx);
        assert.ok(a > 0 && p.s > 0);
        for (const [dx, dy] of corners(p)) {
          assert.ok(p.x + dx >= x0 - 1e-8 && p.x + dx <= x1 + 1e-8 && p.y + dy >= y0 - 1e-8 && p.y + dy <= y1 + 1e-8);
        }
        area += a;
      }
      for (const { a, b, tip } of rim) {
        assert.ok(a.x === b.x || a.y === b.y);
        const triangle = ((b.x - a.x) * (tip.y - a.y) - (b.y - a.y) * (tip.x - a.x)) / 2;
        assert.ok(triangle > 0); area += triangle;
      }
      assert.ok(Math.abs(area - (x1 - x0) * (y1 - y0)) < 1e-8);
    }
  }
});

test('the fracture spreads from the impact, spending only the remaining fraction of a frame in flight', () => {
  const glass = make(), i = 23, event = hit(i), matrix = new THREE.Matrix4();
  glass.smash(i, event, floors);
  const before = glass.slabs.instanceMatrix.version;
  glass.step(0, assert.fail); assert.equal(glass.slabs.instanceMatrix.version, before);
  glass.falling.forEach((p, k) => {
    glass.slabs.getMatrixAt(k, matrix);
    assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(p) < 0.00001 && p.z === 0.03);
    assert.equal(matrix.elements[0], 1); assert.equal(matrix.elements[5], 1);
    assert.equal(glass.origin.getX(k), matrix.elements[12]); assert.equal(glass.origin.getY(k), matrix.elements[13]);
    assert.equal(glass.origin.getZ(k), Math.fround(event.at.x)); assert.equal(glass.origin.getW(k), Math.fround(event.at.y));
  });
  const times = glass.falling.map(p => p.wait);
  const dt = (Math.min(...times) + Math.max(...times)) * 0.5;
  glass.step(dt, assert.fail);
  for (const p of glass.falling) {
    const t = Math.max(0, dt - p.wait);
    assert.ok(Math.abs(p.z - (0.03 + t * p.vz)) < 1e-8);
    assert.ok(Math.abs(p.y - p.y0 - t * (p.vy - 4.905 * t)) < 1e-8);
  }
});

test('each piece lands once with its full shape intact and stays flat on the floor at 5x', () => {
  const glass = make(), matrix = new THREE.Matrix4();
  glass.smash(0, hit(0), floors);
  glass.smash(23, hit(23), { inside: 5, outside: 0 });
  let landed = 0;
  for (let i = 0; i < 12; i++) {
    glass.step(0.25, p => { assert.ok(p.y >= p.floor && p.y < p.floor + 0.008); landed++; });
    glass.falling.forEach((p, k) => {
      glass.slabs.getMatrixAt(k, matrix);
      assert.ok(Math.abs(matrix.determinant() - 1) < 1e-5, 'glass does not shrink on landing');
      for (const [dx, dy] of corners(p)) {
        const y = new THREE.Vector3(dx, dy, 0).applyMatrix4(matrix).y;
        assert.ok(y >= p.floor && (!p.still || y < p.floor + 0.008));
      }
    });
  }
  assert.equal(landed, glass.falling.length);
  assert.ok(glass.falling.every(p => p.still));
  const version = glass.slabs.instanceMatrix.version;
  glass.step(0.25, assert.fail); assert.equal(glass.slabs.instanceMatrix.version, version);
});

test('a shard clearing the balcony continues to the terrace', () => {
  const glass = make(), i = 29, balcony = { min: { x: -17, y: 5, z: 0 }, max: { x: -4, y: 9.8, z: 2.2 } };
  glass.smash(i, hit(i), { inside: 5, outside: 5, balcony, below: 0 });
  const [a, b] = glass.falling;
  for (const p of [a, b]) Object.assign(p, { balcony, x0: -12, y0: 8, vx: 0, vy: 0, vz: p === a ? 8 : 1 });
  for (let j = 0; j < 12; j++) glass.step(0.25, () => {});
  assert.ok(a.still && a.z > balcony.max.z && a.y < 0.008);
  assert.ok(b.still && b.z < balcony.max.z && b.y > 5 && b.y < 5.008);
});

test('multiple breaks share two draws, cap the debris pool and restore all glass on reset', () => {
  const scene = new THREE.Scene(), glass = new Glass(scene, new THREE.Texture());
  const geo = new THREE.BufferGeometry(), original = panes.flatMap(([l, r, b, t]) => [l, b, 0.03, r, b, 0.03, r, t, 0.03, l, t, 0.03]);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(original, 3));
  const air = { value: new THREE.Vector4() }, pane = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uAir: air } }));
  glass.glaze(pane); assert.equal(glass.edge.material.uniforms.uAir, air, 'frost tracks the same weather as the intact glass');
  for (let i = 0; i < panes.length; i++) {
    glass.smash(i, hit(i), floors);
    const n = glass.edge.geometry.instanceCount;
    glass.smash(i, hit(i), floors); assert.equal(glass.edge.geometry.instanceCount, n);
    assert.ok(glass.gone(hit(i).at));
  }
  assert.equal(scene.children.length, 2); assert.equal(glass.slabs.count, 600);
  assert.ok(glass.edge.geometry.instanceCount <= glass.base.count);
  glass.reset(); assert.equal(glass.slabs.count, 0); assert.equal(glass.edge.geometry.instanceCount, 0);
  assert.equal(glass.falling.length, 0); assert.equal(glass.open.size, 0);
  assert.deepEqual(geo.attributes.position.array, new Float32Array(original));
});
