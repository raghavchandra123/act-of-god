import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { castFor, BODIES } from '../src/actors/cast.js';
import { loadBodies, createHuman, warmBodies } from '../src/actors/humanModel.js';

const read = file => readFileSync(new URL('../public/people/' + file, import.meta.url));
const look = castFor({ name: 'Casimir Quill' }).look;

test('both resolutions of every guest have the same rig, eyes and costume options', () => {
  for (const name of BODIES) {
    const rig = id => {
      const { hair0, attrs, ...skeleton } = JSON.parse(read(id + '.json'));
      return skeleton;
    };
    assert.deepEqual(rig(name), rig(name + '_far'), name);
  }
});

test('the desk can open before close-up packs arrive and a guest can change detail mid-pose', async t => {
  const calls = [], uploads = [], warnings = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return url === 'chef.pak' ? new Response(null, { status: 404 }) : new Response(read(url));
  });
  t.mock.method(console, 'warn', message => warnings.push(message));
  let current = 'screen';
  const renderer = {
    getRenderTarget: () => current,
    setRenderTarget: target => { current = target; },
    render: scene => uploads.push(scene.children[0].geometry)
  };
  const finish = await loadBodies(['chef', 'man_elder', 'woman_long'], { base: '', progressive: true });
  assert.ok(calls.every(url => /_(tiny|far)\./.test(url)));
  await warmBodies(renderer);
  assert.equal(uploads.length, 3);
  const elder = createHuman('man_elder', look), chef = createHuman('chef', look);
  const far = elder.mesh.geometry, chefFar = chef.mesh.geometry;
  elder.bones.head.rotation.y = .42;
  const rig = elder.mesh.skeleton;
  elder.detail(2);
  assert.equal(elder.mesh.geometry, far);
  const end = calls.length;
  await finish(renderer, 'man_elder');
  assert.equal(calls[end], 'man_elder.json');
  assert.equal(warnings.filter(w => w.includes('chef')).length, 1);
  assert.equal(current, 'screen');
  assert.equal(uploads.length, 5);
  elder.detail(2); chef.detail(2);
  assert.equal(chef.mesh.geometry, chefFar);
  assert.equal(elder.mesh.skeleton, rig);
  assert.equal(elder.bones.head.rotation.y, .42);
  const near = elder.mesh.geometry;
  assert.notEqual(near, far);
  assert.ok(uploads.includes(near));
  assert.ok(near.attributes.position.count > far.attributes.position.count);
  assert.deepEqual(near.userData.tiny, far.userData.tiny);
  const size = far.userData.cast[0][1];
  assert.deepEqual(Array.from(near.index.array.subarray(0, size)), Array.from(far.index.array.subarray(0, size)));
  const vertices = Math.max(...far.index.array.subarray(0, size)) + 1;
  for (const key of ['position', 'skinIndex', 'skinWeight', 'region']) {
    const a = near.attributes[key], b = far.attributes[key];
    assert.deepEqual(a.array.subarray(0, vertices * a.itemSize), b.array.subarray(0, vertices * b.itemSize));
  }
  elder.detail(0);
  assert.equal(elder.mesh.geometry, far);
});

test('a failed warm-up restores the previous render target and draw range', async () => {
  let target = 'screen';
  const geo = new (await import('three')).BufferGeometry();
  geo.setDrawRange(2, 30);
  await assert.rejects(warmBodies({
    getRenderTarget: () => target,
    setRenderTarget: t => { target = t; },
    render() { throw Error('lost context'); }
  }, [geo]), /lost context/);
  assert.equal(target, 'screen');
  assert.deepEqual(geo.drawRange, { start: 2, count: 30 });
});
