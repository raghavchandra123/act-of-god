import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/world/pack.js';
import { Lighting } from '../src/world/light.js';
import { height } from '../src/world/landscape.js';
import { Perch, cycle, CASES, EJECT } from '../src/world/perch.js';

const head = JSON.parse(readFileSync('public/perch.json')), attrs = decode(head, new Uint8Array(gunzipSync(readFileSync('public/perch.pak')))), v = new THREE.Vector3(), LANE = { min: -36, max: 36, z: 103 };
const make = () => { const stage = { noise: null, envs: { night: null }, lighting: new Lighting(), world: {}, weather: { wind: 0.3 } }; return new Perch({ head, attrs }, stage); };
const look = (o = {}) => { const x = o.x ?? -2; return { x, yaw: 0, pitch: -0.012, k: 0, kick: 0, steady: 1, camera: { position: new THREE.Vector3(x, Math.max(height(x, LANE.z), 8.2) + 2.1, LANE.z) }, ...o }; };
const run = (p, view, s) => { for (let i = 0; i < Math.round(s * 60); i++) { p.update(1 / 60, view); view.kick *= 0.89; } };
const lens = view => { const cam = new THREE.PerspectiveCamera(34, 2000 / 900, 1, 100); cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ'); cam.updateMatrixWorld(); return q => { const s = q.clone().project(cam); return q.dot(new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation)) > 0 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1 ? [800 + s.x * 1000, 450 - s.y * 450] : null; }; };
const points = (p, eye, each) => p.root.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry.attributes.rest) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) each(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).sub(eye), m); });

test('perch: the bolt lifts before it slides and is shut again before the next shot', () => {
  for (const t of [0, 0.1, 0.9, 5, Infinity]) assert.deepEqual(cycle(t), { lift: 0, back: 0 }); assert.equal(cycle(0.5).back, 1); for (let t = 0; t < 1; t += 0.01) { const { lift, back } = cycle(t); if (back > 0.01) assert.ok(lift > 0.99, `sliding while locked at ${t.toFixed(2)}`); } assert.ok(cycle(EJECT).back > 0.8);
});

test('perch: it stays inside the triangle budget', () => { const n = Object.values(head.items).reduce((s, i) => s + i.t[1], 0) + head.items.case.t[1] * (CASES - 1); assert.ok(n <= 30000, `${n} triangles`); });

test('perch: from anywhere on the ridge, looking anywhere, nothing rises in front of the hotel or its terrace', () => {
  const p = make(); let worst = [9]; for (const x of [-36, -20, -2, 14, 32, 36]) for (const yaw of [-0.75, -0.35, 0, 0.35, 0.75]) for (const pitch of [-0.3, -0.18, -0.1, -0.012, 0.1, 0.3]) {
    const view = look({ x, yaw, pitch }), eye = view.camera.position; run(p, view, 0.05); const see = lens(view); points(p, eye, (q, m) => { const over = x + q.x * 87 / -q.z; if (over < -40 || over > 34 || !see(q)) return; const gap = -(eye.y / 87) - q.y / -q.z; if (gap < worst[0]) worst = [gap, `${m.name} at x ${x}, yaw ${yaw}, pitch ${pitch}`]; });
  } assert.ok(worst[0] > 0.004, `${worst[1]} comes within ${worst[0].toFixed(4)}`);
});

test('perch: a shot throws nothing up in front of the hotel either, neither the rifle nor its case', () => {
  let worst = [9]; for (const x of [-36, -2, 36]) for (const yaw of [-0.35, 0, 0.35, 0.75]) for (const pitch of [-0.3, -0.1, -0.012, 0.1]) {
    const p = make(), view = look({ x, yaw, pitch }), eye = view.camera.position, see = lens(view); run(p, view, 0.1); view.kick = 1; for (let i = 0; i < 60; i++) { run(p, view, 1 / 60); points(p, eye, (q, m) => { if (m.name === 'still') return; const over = x + q.x * 87 / -q.z; if (over < -40 || over > 34 || !see(q)) return; const gap = -(eye.y / 87) - q.y / -q.z; if (gap < worst[0]) worst = [gap, `${m.name} at x ${x}, yaw ${yaw}, pitch ${pitch}, frame ${i}`]; }); }
  } assert.ok(worst[0] > 0, `${worst[1]} rises ${(-worst[0]).toFixed(4)} over the terrace`);
});
test('perch: the crosshair and the middle of the bottom edge stay clear of the rifle and the things on the tarpaulin', () => {
  const p = make(), view = look(), eye = view.camera.position, see = lens(view); run(p, view, 0.1); points(p, eye, (q, m) => { const kind = m.name, s = see(q); if (!s) return; const [px, py] = s; assert.ok(py > 630, `${kind} reaches ${px.toFixed(0)}, ${py.toFixed(0)}`); if (kind === 'rifle') assert.ok(px > 1010, `the rifle reaches ${px.toFixed(0)}`); });
});

test('perch: scoped, nothing is drawn, and a shot taken through the scope still leaves its case in the snow', () => {
  const p = make(), view = look({ k: 1 }); run(p, view, 0.1); assert.equal(p.root.visible, false); view.kick = 1; run(p, view, 1.2); assert.equal(p.root.visible, false); view.k = 0; run(p, view, 0.1); assert.equal(p.root.visible, true); const out = p.cases.filter(c => c.mesh.visible); assert.equal(out.length, 1); assert.ok(out[0].mesh.position.distanceTo(new THREE.Vector3(...head.spots[0])) < 0.01);
});

test('perch: every shot leaves one case, only a few are kept, and a new contract starts with clean snow', () => {
  const p = make(), view = look(), count = () => p.cases.filter(c => c.mesh.visible).length; for (let i = 1; i <= CASES + 2; i++) { view.kick = 1; run(p, view, 1); assert.equal(count(), Math.min(i, CASES)); } p.stage.world = {}; run(p, view, 0.05); assert.equal(count(), 0);
});

test('perch: the rifle turns with the view, kicks back on a shot and settles again', () => {
  const p = make(), view = look(), way = () => { p.rifle.updateWorldMatrix(true, false); return Math.atan2(-p.rifle.matrixWorld.elements[8], -p.rifle.matrixWorld.elements[10]); }; run(p, view, 1); const a = way(), z = p.rifle.position.z; view.yaw = 0.3; run(p, view, 0.03); assert.ok(Math.abs(way() - a + 0.3) > 0.01 && Math.sign(way() - a) !== 0); run(p, view, 1.5); assert.ok(Math.abs(Math.abs(way() - a) - 0.3) < 0.02, `${way() - a}`);
  view.kick = 1; run(p, view, 0.07); assert.ok(p.rifle.position.z > z + 0.01, `${p.rifle.position.z - z}`); run(p, view, 1.5); assert.ok(Math.abs(p.rifle.position.z - z) < 0.004);
});

test('the faster reload finishes cycling before the next shot without speeding up the falling case', () => {
  const shot = reload => {
    const p = make(), v = look({ kick: 1 });
    for (let i = 0; i < 35; i++) { p.update(1 / 60, v, reload); v.kick *= 0.89; }
    return p;
  };
  const fast = shot(0.6), standard = shot(0.9);
  assert.equal(fast.next, 1); assert.equal(standard.next, 1);
  assert.ok(Math.abs(fast.bolt.rotation.z) < 1e-6 && Math.abs(fast.bolt.position.z) < 1e-6);
  assert.ok(standard.bolt.position.z > 0.04);
  for (const [p, fired] of [[fast, 0.28], [standard, 0.42]]) {
    assert.ok(Math.abs(p.hot.age - (35 / 60 - fired)) < 1e-6);
  }
});

test('recoil is consistent across frame rates', () => {
  const at = fps => {
    const p = make(), v = look({ kick: 1 });
    for (let i = 0; i < fps / 10; i++) p.update(1 / fps, v);
    return p.recoil;
  };
  assert.ok(at(60) > 0.02);
  assert.ok(Math.abs(at(20) - at(120)) < 1e-6);
});

test('discharge leaves the barrel before recoil and clears on a case switch', () => {
  const p = make(), v = look();
  run(p, v, .1);
  const expected = new THREE.Vector3(0, 0, -.775).sub(new THREE.Vector3().fromArray(head.rest.pivot));
  p.rifle.updateMatrix(); expected.applyMatrix4(p.rifle.matrix);
  v.kick = 1;
  run(p, v, .1);
  assert.ok(p.gas.visible);
  assert.ok(p.gas.position.distanceTo(expected) < 1e-6);
  const before = p.gas.material.uniforms.uAge.value;
  p.update(0, v);
  assert.equal(p.gas.material.uniforms.uAge.value, before);
  run(p, v, 1);
  assert.equal(p.gas.visible, false);
  v.kick = 1; run(p, v, .05);
  p.stage.world = {};
  v.kick = 0; run(p, v, .05);
  assert.equal(p.gas.visible, false);
});
