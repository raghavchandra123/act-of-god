import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../src/play/session.js';
import { Scene, Vector3 } from 'three';
import { Stage } from '../src/world/stage.js';
import { LANE } from '../src/play/view.js';

const session = () => Object.assign(Object.create(Session.prototype), {
  view: { yaw: 0, pitch: 0, x: 0, wantX: 0, zoom: 6 }, mode: 'still',
  reads: 0, forecasts: 0,
  look() { this.reads++; return { point: { z: -3 }, ray: this.view.yaw }; },
  trace() { this.traced = this.hover; },
  foresee() { this.forecasts++; }
});

test('the first frame and every manual pan update both the reticle and the tool path', () => {
  const s = session();
  s.preview(0);
  assert.equal(s.view.far, LANE.z + 3);
  for (let i = 1; i < 9; ++i) {
    s.view.yaw = i / 1000;
    s.preview(1 / 144);
    assert.equal(s.hover.ray, s.view.yaw);
    assert.equal(s.traced, s.hover);
  }
  assert.equal(s.reads, 9);
  for (const change of [{ tool: {} }, { first: {} }, { mode: 'live' }]) {
    const before = s.reads;
    Object.assign(s, change);
    s.preview(.001);
    assert.equal(s.reads, before + 1);
  }
});

test('a stationary reticle still tracks the scene and keeps the prediction job running', () => {
  const s = session();
  for (let i = 0; i < 120; i++) s.preview(1 / 120);
  assert.equal(s.reads, 30);
  assert.equal(s.forecasts, 120);
  s.view.wantX = 10; s.view.x = 3; s.view.far = 92;
  s.preview(0);
  assert.equal(s.reads, 31);
  assert.equal(s.view.far, 92);
});

test('the 3D winch wire meets the current preview and disappears when cancelled', () => {
  const stage = Object.assign(Object.create(Stage.prototype), {
    scene: new Scene(), world: { things: new Map(), wires: [] }
  });
  const s = session();
  s.first = { at: new Vector3(1, 3, -5) };
  s.look = () => ({ at: new Vector3(s.view.yaw * 100, 1, -2) });
  for (const yaw of [.03, -.25, .05]) {
    s.view.yaw = yaw;
    s.preview(1 / 144);
    stage.lines(s);
    assert.equal(stage.wires.length, 1);
    const wire = stage.wires[0];
    assert.ok(wire.visible);
    assert.ok(wire.localToWorld(new Vector3(0, 0, 1)).distanceTo(s.hover.at) < 1e-5);
  }
  s.first = null;
  stage.lines(s);
  assert.equal(stage.wires[0].visible, false);
});
