import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Aim } from '../src/play/aim.js';

const facing = (kind, zoom) => {
  const camera = new THREE.PerspectiveCamera(30, 1.6, 0.5, 900); camera.position.set(0, 5, 103); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const view = { camera, zoom, dir: camera.getWorldDirection(new THREE.Vector3()) }, stage = { world: { things: new Map(), panes: [] }, props: { pick: () => null }, hotel: [] }, aim = new Aim(stage, view, new Map());
  const point = camera.position.clone().addScaledVector(view.dir, 100), animal = { kind, distance: 100, point };
  aim.person = () => null; aim.beast = () => animal; aim.walls = () => null; aim.lake = () => null; aim.ground = () => null; aim.brush = (ray, hit) => hit; aim.assist = () => null;
  return { aim, view, animal };
};

test('looking for a free line of sight past an animal finds the animal, at every zoom and with or without help', () => {
  for (const zoom of [1, 3.5, 8]) for (const help of [false, true]) {
    const { aim, view, animal } = facing('animal', zoom), hit = aim.cast(view.camera.position, view.dir, help);
    assert.equal(hit?.kind, 'animal', `zoom ${zoom}, help ${help}`); assert.equal(hit.distance, animal.distance); assert.equal(hit.at.x, animal.point.x);
  }
});
