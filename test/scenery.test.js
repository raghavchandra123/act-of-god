import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASE, LANE } from '../src/play/view.js';
import { makeForest, makeSky, makeSnowfall, WEATHER } from '../src/world/landscape.js';
import { windows } from '../src/world/windows.js';
import { chimneys } from '../src/world/chimneys.js';
import { Glass } from '../src/world/effects/glass.js';
import { ROOMS } from '../src/sim/hotel.js';
import panes from '../src/world/panes.json' with { type: 'json' };

const camera = (x, target, zoom) => {
  const cam = new THREE.PerspectiveCamera(BASE, 16 / 9, 1, 2200);
  cam.position.set(x, 10.3, LANE.z); cam.lookAt(...target); cam.zoom = zoom;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
};

test('panning, zooming and returning to the same view keep every fir that can enter the frame', () => {
  const forest = makeForest({ wrap: m => m }), set = forest.userData.close;
  const original = forest.children.map(m => Array.from({ length: m.count }, (_, i) => {
    const transform = new THREE.Matrix4(); m.getMatrixAt(i, transform);
    return { transform, box: m.geometry.boundingBox.clone().applyMatrix4(transform) };
  }));
  const seen = new Map();
  for (const [x, target, zoom] of [[-2, [0, 3, 0], 9], [-36, [35, 22, 0], 7], [36, [-25, 7, 0], 16], [0, [0, 3, 0], 1], [-2, [0, 3, 0], 9]]) {
    const detailed = zoom > 2.5, f = camera(x, target, zoom);
    set(detailed, f);
    const batches = forest.children.filter(o => o.visible);
    assert.ok(batches.length <= 3);
    let submitted = 0;
    for (let i = 0; i < forest.children.length; i++) {
      const m = forest.children[i];
      if (detailed !== (i < 3)) { assert.equal(m.visible, false); continue; }
      const drawn = new Set();
      if (m.visible) for (let j = 0; j < m.count; j++) {
        const at = new THREE.Matrix4(); m.getMatrixAt(j, at); drawn.add(at.elements[12]);
      }
      for (const { box, transform } of original[i]) {
        if (f.intersectsBox(box)) assert.ok(drawn.has(transform.elements[12]), 'missing fir during pan');
      }
      submitted += m.count * m.geometry.attributes.position.count / 3;
    }
    if (zoom === 9) assert.ok(submitted < 10000, submitted);
    if (seen.has(zoom)) assert.equal(submitted, seen.get(zoom));
    seen.set(zoom, submitted);
    const versions = batches.map(m => m.instanceMatrix.version);
    set(detailed, f);
    assert.deepEqual(batches.map(m => m.instanceMatrix.version), versions, 'an unchanged view re-uploaded the forest');
  }
});

test('the glass follows its room and weather, disappears at fracture and returns intact on restart', () => {
  const sky = makeSky(null), lighting = { uniforms: { uRooms: { value: null } } };
  const mesh = windows(panes, null, sky, lighting), glass = new Glass(new THREE.Scene(), null);
  glass.glaze(mesh);
  const { room, position } = mesh.geometry.attributes, coords = position.array.slice();
  for (let i = 0; i < panes.length; i++) {
    const [x0, x1, y0, y1] = panes[i], r = ROOMS[room.getX(4 * i)];
    assert.ok(!r.outdoors && x0 >= r.min.x && x1 <= r.max.x && y0 >= r.min.y && y1 <= r.max.y);
  }
  sky.uniforms.uCloud.value = WEATHER.thaw.cloud;
  assert.equal(mesh.material.uniforms.uAir.value.z, 1);
  const [x0, x1, y0, y1] = panes[0];
  glass.smash(0, { at: { x: (x0+x1)/2, y: (y0+y1)/2, z: 0 }, dir: 1, speed: 5 }, { inside: 0, outside: 0, below: 0 });
  assert.equal(position.getX(0), position.getX(1));
  assert.deepEqual(position.array.slice(12), coords.slice(12));
  glass.reset();
  assert.deepEqual(position.array, coords);
});

test('roof vapour uses a single batch and advances on the same clock as the snow', () => {
  const sky = makeSky(null), snow = makeSnowfall(), plume = chimneys(null, sky, snow);
  assert.equal(plume.material.uniforms.uTime, snow.uniforms.uTime);
  assert.equal(plume.material.uniforms.uWind, snow.uniforms.uWind);
  assert.ok(plume.geometry.instanceCount * plume.geometry.index.count / 3 < 320);
});
