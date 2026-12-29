import test from 'node:test';
import assert from 'node:assert/strict';
import { preferences, SLIDERS, pointer, wheel } from '../src/play/controls.js';

test('scrolling out in the wide view leaves the scope setting intact', () => {
  const v = { mag: 9, scoped: false };
  wheel(v, { deltaY: 180 }); wheel(v, { deltaY: -10, ctrlKey: true });
  assert.deepEqual(v, { mag: 9, scoped: false });
  wheel(v, { deltaY: -6 });
  assert.deepEqual(v, { mag: 9, scoped: true });
  wheel(v, { deltaY: -1000 }); assert.equal(v.mag, 16);
  wheel(v, { deltaY: 1000 }); assert.deepEqual(v, { mag: 3, scoped: true });
  wheel(v, { deltaY: 3 }); assert.deepEqual(v, { mag: 3, scoped: false });
});

test('line and page wheel events change magnification like a pixel wheel', () => {
  const zoom = (deltaMode, deltaY) => {
    const v = { mag: 5, scoped: true };
    wheel(v, { deltaMode, deltaY });
    return v.mag;
  };
  assert.equal(zoom(1, -3), zoom(0, -96));
  assert.equal(zoom(2, 1), zoom(0, 100));
});

test('a retry from a previous case cannot steal pointer lock', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0, playing = true;
  const canvas = { requestPointerLock() { calls++; return Promise.reject(new Error('busy')); } };
  const mouse = pointer(canvas, {}, () => playing);
  mouse.lock(); await Promise.resolve(); t.mock.timers.tick(250);
  assert.equal(calls, 2);
  mouse.unlock(); await Promise.resolve(); t.mock.timers.tick(500);
  assert.equal(calls, 2);
  mouse.lock(); await Promise.resolve(); playing = false;
  t.mock.timers.tick(500); assert.equal(calls, 3);
});

test('pointer lock supports browsers returning no promise and respects other elements', () => {
  let calls = 0;
  const canvas = { requestPointerLock() { calls++; } };
  const doc = { pointerLockElement: {}, exitPointerLock() { this.pointerLockElement = null; } };
  const mouse = pointer(canvas, doc, () => true);
  mouse.lock(); mouse.unlock(); assert.ok(doc.pointerLockElement); assert.equal(calls, 0);
  doc.pointerLockElement = null; mouse.lock(); assert.equal(calls, 1);
  doc.pointerLockElement = canvas; mouse.unlock(); assert.equal(doc.pointerLockElement, null);
});

test('settings survive a reload and never replace a career', () => {
  const saves = new Map([['act-of-god', 'in progress']]);
  const storage = { localStorage: { getItem: k => saves.get(k), setItem: (k, v) => saves.set(k, v) } };
  const sound = {}, p = preferences(sound, storage);
  assert.deepEqual([sound.volume, p.sensitivity], [.8, 1]);
  p.set(SLIDERS[0], 0);
  p.set(SLIDERS[1], 57);
  p.save();
  const next = {}, again = preferences(next, storage);
  assert.deepEqual([next.volume, again.sensitivity], [0, .57]);
  assert.equal(saves.get('act-of-god'), 'in progress');
});

test('corrupt or blocked preferences leave sound and aiming usable', () => {
  const sound = {}, p = preferences(sound, { get localStorage() { throw Error('blocked'); } });
  assert.equal(sound.volume, .8);
  p.set(SLIDERS[1], 999); p.save();
  assert.equal(p.sensitivity, 2);
  const q = preferences(sound, { localStorage: { getItem: () => '{"volume":-1,"aim":"fast"}' } });
  assert.equal(sound.volume, 0);
  assert.equal(q.sensitivity, 1);
});
