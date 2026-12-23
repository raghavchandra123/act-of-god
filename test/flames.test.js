import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib'; import * as THREE from 'three';
import { decode } from '../src/world/pack.js'; import { THINGS } from '../src/sim/things.js'; import { blaze } from '../src/world/effects/plan.js'; import { rind, seats, tongues } from '../src/world/effects/flames.js';

const head = JSON.parse(fs.readFileSync(new URL('../public/things.json', import.meta.url), 'utf8')), raw = zlib.gunzipSync(fs.readFileSync(new URL('../public/things.pak', import.meta.url))), A = decode(head, new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
const shape = (P, S, T, parts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('surf', new THREE.BufferAttribute(S, 4)); g.setIndex(new THREE.BufferAttribute(T, 1)); return { geometry: g, parts }; };
const real = name => { const it = head.items[name], [v, n] = it.v, [t, k] = it.t; return shape(Float32Array.from({ length: n * 3 }, (_, i) => A.P[v * 3 + i] * it.scale), A.S.slice(v * 4, (v + n) * 4), Uint32Array.from(A.T.subarray(t * 3, (t + k) * 3)), it.parts); };
const boxes = (list, parts) => { const P = [], S = [], T = []; for (const [w, h, d, x, y, z, k] of list) { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), n = P.length / 3; P.push(...g.attributes.position.array); T.push(...[...g.index.array].map(i => i + n)); for (let i = 0; i < g.attributes.position.count; i++) S.push(0, k, 200, 0); } return shape(new Float32Array(P), new Uint8Array(S), new Uint32Array(T), parts); };
const flat = { x: 0, y: 0, z: 0, w: 1 }, half = m => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5); };
const gap = (m, p, q = flat) => { const g = m.geometry, P = g.attributes.position, I = g.index, t = new THREE.Triangle(), at = new THREE.Vector3(p.x, p.y, p.z).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w).invert()), near = new THREE.Vector3(); let best = 9; for (let i = 0; i < I.count; i += 3) { t.a.fromBufferAttribute(P, I.getX(i)); t.b.fromBufferAttribute(P, I.getX(i + 1)); t.c.fromBufferAttribute(P, I.getX(i + 2)); best = Math.min(best, t.closestPointToPoint(at, near).distanceTo(at)); } return best; };
const TALL = ['christmas_tree', 'bookcase', 'long_curtains', 'stage_curtain', 'sleigh'], cache = {}, set = (name, q = flat) => { const m = (cache[name] ??= real(name)); return { m, h: half(m), s: seats(rind(m, THINGS[name]), q, new Set(), blaze(half(m)).sheets.length) }; };
const area = list => list.reduce((s, f) => s + f.w * f.w * f.tall, 0);

test('every flame of a large object is rooted on the object itself, never in the air beside it', () => {
  for (const name of TALL) { const { m, s } = set(name); assert.ok(s.list.length >= 4, name); for (const f of s.list) assert.ok(gap(m, f) < 0.03, `${name}: a root hangs ${gap(m, f).toFixed(2)} m off`); }
});

test('the fire is broad at the foot, narrower above, and made of a few flames of very different size', () => {
  for (const name of TALL) { const { h, s } = set(name), low = s.list.filter(f => f.rel < 0.3), up = s.list.filter(f => f.rel >= 0.3), sum = l => l.reduce((a, f) => a + f.w, 0), size = s.list.map(f => f.w * f.w * f.tall);
    assert.ok(sum(low) >= 2 * h.x * 0.95, `${name}: the foot is covered`); assert.ok(up.length >= 2 && sum(low) > sum(up), `${name}: broader below`); assert.ok(Math.max(...size) > 2.5 * Math.min(...size), `${name}: sizes differ`); const left = Math.min(...low.map(f => f.x - f.w / 2)), right = Math.max(...low.map(f => f.x + f.w / 2)); assert.ok(left < -h.x * 0.7 && right > h.x * 0.7, `${name}: from side to side`); }
});

test('it takes no more flames and no more painted area than the old grid', () => {
  for (const name of TALL) { const { h, s } = set(name), old = blaze(h).sheets; assert.ok(s.list.length <= old.length, `${name}: ${s.list.length} of ${old.length}`); assert.ok(area(tongues(s, { grow: 1 })) <= area(old), `${name}: ${area(tongues(s, { grow: 1 })).toFixed(1)} of ${area(old).toFixed(1)} square metres`); }
});

test('an empty corner of the box stays empty, and only what can burn carries flames', () => {
  const def = { parts: [{ name: 'post', material: 'wood' }, { name: 'plate', material: 'steel' }] }, m = boxes([[0.5, 2.4, 0.5, -0.75, 0, 0, 0], [2, 0.5, 0.5, 0, -0.95, 0, 0], [0.4, 0.4, 0.4, 0.8, 1, 0, 1]], ['post', 'plate']), s = seats(rind(m, def), flat, new Set(), 12);
  for (const f of s.list) { assert.ok(gap(m, f) < 0.03); assert.ok(!(f.x > -0.4 && f.y > -0.6), 'nothing burns in the empty corner or on the steel plate'); } assert.ok(s.list.some(f => f.y > 0.3), 'the post burns further up');
});

test('flames also come out of an opening in a wall', () => {
  const def = { parts: [{ name: 'planks', material: 'wood' }] }, m = boxes([[2.4, 0.9, 0.1, 0, -0.8, 1, 0], [2.4, 0.5, 0.1, 0, 1, 1, 0], [0.8, 2.5, 0.1, -0.8, 0, 1, 0], [0.8, 2.5, 0.1, 0.8, 0, 1, 0], [2.4, 2.5, 0.1, 0, 0, -1, 0]], ['planks']), s = seats(rind(m, def), flat, new Set(), 12);
  assert.ok(s.list.some(f => Math.abs(f.x) < 0.55 && f.y > -0.5 && f.y < 0.85), 'one flame belongs to the window'); for (const f of s.list) assert.ok(gap(m, f) < 0.03);
});

test('a fallen object burns where it lies, and a part that is gone carries nothing', () => {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), { m, s } = set('bookcase', q); for (const f of s.list) assert.ok(gap(m, f, q) < 0.03); assert.ok(s.high < s.wide, 'it lies on its side'); const low = s.list.filter(f => f.rel < 0.3); assert.ok(Math.max(...low.map(f => f.x)) - Math.min(...low.map(f => f.x)) > 1.4, 'the fire runs along its whole length');
  const books = m.parts.indexOf('books'), bare = seats(rind(m, THINGS.bookcase), flat, new Set([books]), 12); assert.ok(bare.list.length >= 3); assert.equal(seats(rind(m, THINGS.bookcase), flat, new Set(m.parts.keys()), 12), null);
});

test('the fire starts at the foot, climbs, and sinks again before it goes out', () => {
  const { s } = set('christmas_tree'), top = l => Math.max(...l.map(f => f.rel)), first = tongues(s, { grow: 0.12 }), mid = tongues(s, { grow: 0.5 }), full = tongues(s, { grow: 1 }), last = tongues(s, { grow: 1, fade: 0.2 });
  assert.ok(first.length >= 2 && top(first) < 0.3, 'only the foot at first'); assert.ok(area(first) < area(mid) && area(mid) < area(full)); assert.equal(full.length, s.list.length); assert.ok(area(last) < area(full) * 0.4); assert.ok(area(tongues(s, { grow: 1, others: 5 })) > area(full), 'a room full of fire burns higher');
});

test('the same object in the same pose always burns from the same places', () => { const a = set('sleigh').s.list, b = set('sleigh').s.list; assert.deepEqual(a, b); });
