import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEATHER, height, makeTerrain, makeForest, makeSnowfall, makeLake, makeSky } from '../src/world/landscape.js';
import { ROOMS } from '../src/sim/hotel.js';

const plain = { wrap: m => m }, triangles = o => { let n = 0; o.traverse(m => { if (m.isMesh) n += (m.geometry.index ?? m.geometry.attributes.position).count / 3 * (m.count ?? 1); }); return n; };

test('the snowdrifts leave every firing position where it was, and never hide the ice', () => {
  for (let x = -36; x <= 36; x += 4) {
    assert.equal(height(x, 103), height(x, 103, false)); const eye = Math.max(height(x, 103), 8.2) + 2.1;
    for (let tx = -30; tx <= 20; tx += 5) for (let tz = 17; tz <= 48; tz += 4) if (Math.hypot((tx + 5) / 25.5, (tz - 32.5) / 16.4) < 1) for (let k = 0.05; k < 0.95; k += 0.05) { const z = 103 + (tz - 103) * k; if (z > 52) assert.ok(eye * (1 - k) > height(x + (tx - x) * k, z), `ground hides ${tx}, ${tz} from ${x}`); }
  }
});

test('the ice lies where the rules have the lake, and dips into the snow bank all round', () => {
  const lake = makeLake(null, plain), p = lake.geometry.attributes.position, n = lake.geometry.attributes.normal, floor = ROOMS.find(r => r.id === 'lake').min.y; let rim = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = Math.hypot((x + 5) / 27, (z - 32.5) / 17.5); if (e < 1) { assert.ok(y <= floor && y > floor - 0.01); assert.ok(n.getY(i) > 0.9999, `the ice tilts at ${x}, ${z}`); } else if (e > 1.1 && z > 16) { rim++; assert.ok(y < height(x, z) - 0.05, `the ice ends in the air at ${x}, ${z}`); } } assert.ok(rim > 60);
});

test('the ground under the hotel and the lake is as flat as the rules expect', () => {
  for (const r of ROOMS.filter(r => r.id === 'terrace' || !r.outdoors)) for (const x of [r.min.x + 1, (r.min.x + r.max.x) / 2, r.max.x - 1]) assert.ok(height(x, Math.max(r.min.z, -12) + 1) < 0.02);
  assert.ok(height(-5, 32) < -0.17);
});

test('the snow below the cable car lies where people who fall out of it land', () => {
  const ray = new THREE.Raycaster(), snow = makeTerrain(new THREE.Texture(), plain), drawn = []; snow.traverse(o => { if (o.isMesh) { o.updateMatrixWorld(); o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); drawn.push(o); } });
  for (const x of [38.6, 40, 41.4]) for (let z = 20; z <= 43; z += 1) { ray.set(new THREE.Vector3(x, 60, z), new THREE.Vector3(0, -1, 0)); const { y } = ray.intersectObjects(drawn, false)[0].point; assert.ok(y < 0.02 && y > -0.17, `${y.toFixed(2)} m at ${x}, ${z}`); }
});

test('the cable car towers and the mountain station stand on the ground, and no fir stands in their way', () => {
  const drawn = [], ray = new THREE.Raycaster(); makeTerrain(new THREE.Texture(), plain).traverse(o => { if (o.isMesh) { o.updateMatrixWorld(); o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); drawn.push(o); } });
  for (const [z, foot] of [[25.567, 0.5], [-34, 1.7], [-118, 7.4], [-205, 18.2], [-290, 60]]) for (const dx of [-1.25, 1.25]) for (const dz of [-1.25, 1.25]) { ray.set(new THREE.Vector3(42.8 + dx, 400, z + dz), new THREE.Vector3(0, -1, 0)); const y = ray.intersectObjects(drawn, false)[0].point.y; assert.ok(y > foot - 1, `the foot of the tower at ${z} hangs ${(foot - 1 - y).toFixed(2)} m clear of the snow`); }
  for (const x of [35.5, 40, 44.5]) for (const z of [-352, -343]) assert.ok(height(x, z) > 108, 'the station floats');
  const at = new THREE.Matrix4(); makeForest(plain).traverse(m => { for (let i = 0; i < (m.count ?? 0); i++) { m.getMatrixAt(i, at); const [x, , z] = at.elements.slice(12); assert.ok(z > 0 || Math.abs(x - 41) >= 3.5, `a fir at ${x}, ${z}`); } });
});

test('each weather looks different, and only the clear and thawing nights show the moon', () => {
  const all = Object.values(WEATHER), looks = all.map(w => JSON.stringify([w.haze, w.flakes, w.wind, w.cloud.toArray(), w.cloud.tint.toArray(), w.cloud.bank])); assert.equal(new Set(looks).size, 5);
  assert.deepEqual(Object.keys(WEATHER).filter(k => WEATHER[k].cloud.y < 1), ['clear', 'thaw']); assert.ok(WEATHER.clear.cloud.moon.distanceTo(WEATHER.thaw.cloud.moon) > 0.2);
});

test('opening a weather reaches the sky, the snow and the fog banks', () => {
  const sky = makeSky(null), snow = makeSnowfall(); for (const w of Object.values(WEATHER)) { sky.uniforms.uCloud.value = w.cloud; snow.amount(w.flakes); assert.equal(snow.uniforms.uAir.value, w.cloud); assert.equal(snow.pts.visible, w.flakes > 0); assert.equal(snow.pts.children[0].visible, w.cloud.bank > 0); }
});

test('the landscape draws no more triangles than it used to', () => {
  assert.ok(triangles(makeForest(plain)) <= 1857600); assert.ok(triangles(makeTerrain(null, plain)) <= 302400);
  assert.ok(triangles(makeSky(null).mesh) + triangles(makeSnowfall().pts) + triangles(makeLake(null, plain)) <= 3072);
});
