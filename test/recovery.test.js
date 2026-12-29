import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { decode } from '../src/world/pack.js';
import { castFor } from '../src/actors/cast.js';
import { register } from '../src/actors/humanModel.js';
import { createActor } from '../src/actors/people.js';
import { buildProps } from '../src/actors/props.js';
import { lab, who } from './bench.js';

const names = ['Tobias Quill', 'Zadie Quill'];
for (const name of names) {
  const { body } = castFor({ name }), file = ext => readFileSync(new URL(`../public/people/${body}_far.${ext}`, import.meta.url));
  const head = JSON.parse(file('json'));
  register(body, head, decode(head, new Uint8Array(gunzipSync(file('pak')))));
}
buildProps();

const limbs = ['foot', 'toe', 'shin', 'hand', 'fing', 'fore'].flatMap(n => [n + 'L', n + 'R']);
const spot = (a, n) => a.human.bones[n].getWorldPosition(new Vector3());
function sole(a) {
  const { mesh } = a.human, region = mesh.geometry.attributes.region, v = new Vector3();
  a.root.updateMatrixWorld(true); mesh.skeleton.update();
  let low = Infinity;
  for (let i = 0; i < region.count; i++) if (region.getX(i) === 4) low = Math.min(low, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
  return low;
}
function fall(name, kind, yaw, hz, check) {
  const w = lab(), p = who(w, 0, 0, { name }), a = createActor(p);
  p.yaw = yaw;
  const tick = () => { for (let i = 0; i < 60 / hz; i++) w.step(); a.update(1 / hz, p, w); };
  try {
    for (let i = 0; i < hz / 2; i++) tick();
    p.knock(3, { kind, at: { x: 0, y: 0, z: 1 } });
    for (let i = 0; i < 4 * hz && !a.rise; i++) tick();
    assert.ok(a.rise, 'did not get up'); check(a, tick, p, w);
  } finally { a.dispose(); w.physics.free(); }
}

test('getting up from the back, front or side braces on a palm and draws both shoes above the floor', () => {
  for (const name of names) for (const [cause, yaw, hz] of [['slipped', 0, 60], ['knock', 1.57, 30], ['knock', 2.68, 60], ['knock', Math.PI, 60], ['faints', 0, 30]]) {
    fall(name, cause, yaw, hz, (a, tick) => {
      const label = `${name}, ${cause}, yaw ${yaw}`, last = {}, turns = {};
      let brace;
      while (a.rise && a.rise.t < 1) {
        const t = a.rise.t;
        if (t > 0.16 && t < 0.22) {
          const hand = spot(a, 'handR'), palm = new Vector3(1, 0, 0).applyQuaternion(a.anim.Q.handR);
          brace ??= hand;
          assert.ok(palm.y < -0.7 && hand.y < 0.08, `${label} did not brace palm down`);
          assert.ok(hand.distanceTo(brace) < 0.012, `${label} palm slid on the floor`);
        }
        if (t > 0.15 && Math.round(t * hz) % 5 === 0) {
          const y = sole(a);
          assert.ok(y > -0.035 && y < 0.065, `${label} shoe at ${y} m after ${t} s`);
        }
        for (const n of limbs) {
          const at = spot(a, n);
          if (t > 0.10) assert.ok(at.y > -0.01, `${label} ${n} at ${at.y} m after ${t} s`);
          if (last[n]) assert.ok(last[n].distanceTo(at) * hz < 10, `${label} ${n} jumped at ${t} s`);
          last[n] = at;
        }
        if (t > 0.90) for (const n of ['shinL', 'shinR']) {
          const q = a.anim.Q[n];
          if (turns[n]) assert.ok(turns[n].angleTo(q) * hz < 6, `${label} ${n} snapped back to standing`);
          turns[n] = q.clone();
        }
        tick();
      }
      assert.ok(brace, `${label} stood without using the ground`);
      assert.ok(spot(a, 'hips').y > 0.8, label);
    });
  }
});

test('pausing mid-rise keeps every joint still', () => {
  fall(names[0], 'knock', 2.68, 60, (a, tick, p, w) => {
    for (const t of [0.2, 0.34, 0.61]) {
      while (a.rise.t < t) tick();
      const before = Object.keys(a.human.bones).map(n => [n, spot(a, n)]);
      for (let i = 0; i < 10; i++) a.update(0, p, w);
      for (const [n, old] of before) assert.ok(spot(a, n).distanceTo(old) < 1e-6, `${n} drifted at ${t} s`);
    }
  });
});

test('an interrupted rise falls from the displayed pose and the skirt follows the knees', () => {
  for (const name of names) for (const at of [0.08, 0.26, 0.43]) fall(name, 'slipped', 0, 60, (a, tick, p, w) => {
    while (a.rise.t < at) tick();
    const before = new Map([...limbs, 'head', 'hips'].map(n => [n, spot(a, n)]));
    if (a.anim.skirt) for (const [i, n] of [[1, 'shinL'], [4, 'shinR']]) {
      assert.ok(a.root.localToWorld(a.human.legs[i].clone()).distanceTo(before.get(n)) < 0.001);
    }
    p.die('shot', null); a.update(0, p, w);
    assert.ok(a.body);
    for (const [n, old] of before) assert.ok(spot(a, n).distanceTo(old) < 0.05, `${n} jumped after ${at} s`);
  });
});
