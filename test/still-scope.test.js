import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { View } from '../src/play/view.js';
import { Hud } from '../src/play/hud.js';

const uniform = () => ({ value: 0 });
const scope = () => {
  const v = Object.create(View.prototype), camera = new THREE.PerspectiveCamera(34, 1.78, 0.5, 2200);
  return Object.assign(v, { camera, stage: { scene: { fog: {} }, snow: { uniforms: { uEye: { value: new THREE.Vector3() }, uScale: uniform() } } }, renderer: { getPixelRatio: () => 1, domElement: { height: 900, clientHeight: 900 } }, composer: {}, bloom: {}, vignette: {}, blinds: {}, scope: { uniforms: new Map([['k', uniform()]]) }, x: -2, wantX: -2, far: 103, yaw: 0, pitch: -0.012, zoom: 16, mag: 16, scoped: true, k: 1, kick: 0, t: 0, drift: 0, steady: 1, dir: new THREE.Vector3() });
};
const spread = (v, seconds, options) => {
  const at = []; for (let i = 0; i < seconds * 60; i++) { v.update(1 / 60, options); at.push(v.dir.clone()); }
  return Math.max(...at.map(d => d.distanceTo(at[0]))) * 110;
};

test('the crosshair does not move by itself while time is stopped', () => {
  const v = scope(); spread(v, 3, {}); spread(v, 2, { still: true, stopped: true });
  assert.ok(spread(v, 20, { still: true, stopped: true }) < 0.0005);
});

test('it goes on from the same place when time runs again', () => {
  const v = scope(); spread(v, 3, {}); spread(v, 5, { still: true, stopped: true });
  const before = v.dir.clone(); v.update(1 / 60, {});
  assert.ok(v.dir.distanceTo(before) * 110 < 0.01);
});

test('it still sways while time runs, and less with held breath', () => {
  const free = scope(); spread(free, 3, {}); const calm = scope(); spread(calm, 3, { still: true });
  const wide = spread(free, 10, {}), small = spread(calm, 10, { still: true });
  assert.ok(wide > 0.05, `sways ${wide} m`); assert.ok(small > 0.005 && small < wide / 4, `held breath ${small} m`);
});

test('the label names what the crosshair is on while time is stopped too', () => {
  const v = scope(), on = type => ({ kind: 'thing', thing: { type }, part: 'body' }), stand = on('shaving_stand'), trolley = on('dessert_trolley'), hud = Object.assign(Object.create(Hud.prototype), { s: { hover: stand }, kept: { h: null, at: 0 }, danger: () => null });
  const look = seconds => { let h; for (let i = 0; i < seconds * 60; i++) { v.update(1 / 60, { still: true, stopped: true }); h = hud.steady(v.t); } return h; };
  look(1); hud.s.hover = trolley; assert.ok(look(0.1) === stand, 'the label jumps at once'); assert.ok(look(0.5) === trolley, 'the label stays on what the crosshair has left');
});
