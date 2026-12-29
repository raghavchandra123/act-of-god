import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { fragment, tumble } from '../src/world/effects/debris.js';

registerHooks({ load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context) });
const { Effects } = await import('../src/world/effects.js');
const effects = () => new Effects(new THREE.Scene(), new THREE.Texture(), { wrap: m => m }, { inside: null });
const at = { x: 3, y: 6, z: -4 }, zero = { x: 0, y: 0, z: 0 };

test('chips follow the same arcs and come to rest even when fast-forwarding', () => {
  const p = { ...fragment(at, zero, 'glass', 1, 4), ground: 4.002, vx: 3, vy: 2, vz: 1 };
  const run = fps => {
    const q = { ...p };
    for (let i = 0; i < fps * 4 && !q.still; i++) { tumble(q, 1 / fps); assert.ok(q.y >= q.ground); }
    assert.ok(q.still); assert.equal(q.y, q.ground); assert.equal(q.rx, 0);
    return q;
  };
  const slow = run(120), fast = run(4);
  assert.ok(slow.x > 3 + 3 * 0.87, 'still travelling after the first bounce');
  for (const axis of ['x', 'z', 'ry']) assert.ok(Math.abs(fast[axis] - slow[axis]) < 1e-8);
});

test('splinters, slivers, rubble and scraps have different silhouettes and weight', () => {
  const [wood, glass, stone, cloth] = ['wood', 'glass', 'stone', 'fabric'].map(m => fragment(at, zero, m, 0, 4));
  assert.ok(wood.sx > 4 * wood.sz && glass.sy < glass.sx * 0.4 && stone.sy > 2 * stone.sx);
  tumble(stone, 0.5); tumble(cloth, 0.5);
  assert.ok(cloth.y > stone.y + 0.45);
  tumble(cloth, 2); assert.ok(cloth.still);
});

test('a surface hit throws chips out of its face, with no further uploads while stopped or settled', () => {
  const fx = effects(), normal = new THREE.Vector3(-1, 2, 3).normalize();
  fx.world = { roomAt: () => ({ min: { y: 4 }, max: { y: 8 } }) };
  fx.hole(new THREE.Vector3().copy(at), normal);
  const { instanceMatrix } = fx.bits, before = instanceMatrix.version;
  assert.ok(fx.bits.count > 0);
  for (const p of fx.pieces) assert.ok(normal.dot(new THREE.Vector3(p.vx, p.vy, p.vz)) > 0);
  fx.scatter(0); assert.equal(instanceMatrix.version, before);
  for (let i = 0; i < 16; i++) fx.scatter(0.25);
  assert.ok(fx.pieces.every(p => p.still && p.y > 4 && p.y < 4.004));
  const settled = instanceMatrix.version; fx.scatter(0.25); assert.equal(instanceMatrix.version, settled);
});

test('large cascades reuse the existing instance budget and accept custom colours', () => {
  const fx = effects(), capacity = fx.bits.instanceMatrix.count;
  fx.shatter(at, zero, 'glass', capacity);
  fx.shatter(at, zero, [0.5, 0.25, 0.125], 3);
  assert.equal(fx.bits.count, capacity); assert.equal(fx.pieces.length, capacity); assert.equal(fx.next, 3);
  const c = new THREE.Color(); fx.bits.getColorAt(0, c);
  assert.equal(c.r, c.g * 2); assert.equal(c.g, c.b * 2);
});
