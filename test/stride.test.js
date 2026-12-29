import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { createActor } from '../src/actors/people.js';
import { castFor } from '../src/actors/cast.js';
import { lab, who } from './bench.js';

const name = 'Tobias Quill', { body } = castFor({ name });
const file = ext => readFileSync(new URL(`../public/people/${body}_far.${ext}`, import.meta.url));
const head = JSON.parse(file('json'));
register(body, head, decode(head, new Uint8Array(gunzipSync(file('pak')))));

test('stride stays in time at five times speed, including on a 30 Hz screen', () => {
  const w = lab(), p = who(w, 0, 0, { name }), a = createActor(p);
  p.path = [{ x: 0, y: 0, z: 12 }]; p.goal = { run: false }; p.state = 'walk';
  p.speed = 1.25;
  const step = dt => { p.pos.z += p.speed * dt; a.update(dt, p, w); };
  for (let i = 0; i < 120; i++) step(1 / 60);
  const advance = dt => { const start = a.anim.phase; step(dt); return (a.anim.phase - start + 1) % 1; };
  const normal = advance(1 / 60);
  assert.ok(normal > 0);
  for (const frames of [0, 5, 10]) assert.ok(Math.abs(advance(frames / 60) - frames * normal) < 1e-7, `${frames} simulation ticks`);
  w.physics.free();
});

test('both feet roll continuously from toe-off into swing and back to heel contact', () => {
  const w = lab(), p = who(w, 0, 0, { name }), a = createActor(p).anim;
  for (const [speed, duty] of [[1.2, 0.62], [3.4, 0.36]]) {
    for (let i = 0; i < 120; i++) a.update(1 / 60, speed);
    for (const [foot, offset] of [['footL', 0], ['footR', 0.5]]) for (const boundary of [duty, 1]) {
      a.phase = (boundary + offset - 1e-6) % 1; a.update(0, speed);
      const at = a.P[foot].clone(), rot = a.Q[foot].clone();
      a.phase = (boundary + offset + 1e-6) % 1; a.update(0, speed);
      const label = `${speed} m/s, ${foot}, phase ${boundary}`;
      assert.ok(at.distanceTo(a.P[foot]) < 0.0001, label);
      assert.ok(rot.angleTo(a.Q[foot]) < 0.001, label);
    }
  }
  w.physics.free();
});
