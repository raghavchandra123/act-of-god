import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES } from '../src/actors/cast.js';
import { buildProps } from '../src/actors/props.js';
import { createActor } from '../src/actors/people.js';
import { Crowd } from '../src/play/crowd.js';
import { INDEX } from '../src/world/light.js';
import * as THREE from 'three';
import { World, DT } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps();
const upstairs = () => { const w = new World({ seed: 3 }); w.addRoom({ id: 'yard', min: { x: -6, y: 0, z: 0 }, max: { x: 6, y: 5, z: 6 }, outdoors: true }); w.addRoom({ id: 'library', min: { x: -6, y: 5, z: -6 }, max: { x: 6, y: 9, z: 0 } }); const p = new Person(w, { name: 'Ingrid Quill', role: 'guest', traits: {}, at: { x: 0, y: 5, z: -0.4 } }); p.wander = false; w.people.push(p); const a = createActor(p); for (let i = 0; i < 20; i++) a.update(DT, p, w); return { w, p, a, hips: () => a.root.position.y + a.anim.P.hips.y * a.human.height }; };

for (const [name, before] of [['who is standing', () => {}], ['who has just been knocked over by a shove', p => p.knock(6, null)]]) test(`a deadly fall starts where the victim was, for somebody ${name}`, () => {
  const { w, p, a, hips } = upstairs(), was = hips(); assert.ok(was > 5.7 && was < 6.2, `${was}`); before(p); for (let i = 0; i < 3; i++) a.update(DT, p, w); p.fall(null); let top = 0; for (let i = 0; i < 12; i++) { w.step(); a.update(DT, p, w); top = Math.max(top, hips()); } assert.ok(top < was + 0.15, `hips at ${was.toFixed(2)} m, then up to ${top.toFixed(2)} m`); assert.ok(top > was - 0.6, `starts too low, ${top.toFixed(2)} m`);
  let last = hips(); for (let i = 0; i < 300; i++) { w.step(); a.update(DT, p, w); assert.ok(Math.abs(hips() - last) < 0.3, `jumps from ${last.toFixed(2)} to ${hips().toFixed(2)} m`); last = hips(); } assert.equal(p.dead?.how, 'fell'); assert.ok(hips() < 0.6, `lies at ${hips().toFixed(2)} m`);
});
test('frames between two simulation steps do not lift whoever is falling, and still smooth a walk', () => {
  const { w, p } = upstairs(), groups = Object.values(INDEX).map(() => new THREE.Group()), c = Object.create(Crowd.prototype), a = createActor(p); a.person = p; a.room = p.room; INDEX.yard ??= 0; Object.assign(c, { stage: { groups, bulges: null }, world: w, animals: { mark() {}, update() {} }, actors: new Map([[p, a]]), prev: new Map() }); const hips = () => a.root.position.y + a.anim.P.hips.y * a.human.height, frame = blend => c.update(DT / 4, blend);
  c.mark(); for (let i = 0; i < 40; i++) frame(1); const was = hips(); c.mark(); p.pos = { ...p.pos, x: 0.06 }; frame(0.5); assert.ok(Math.abs(a.root.position.x - 0.03) < 0.005, `${a.root.position.x}`); c.mark(); p.fall(null); let last = hips(); for (let i = 0; i < 150; i++) { c.mark(); w.step(); for (const blend of [0.1, 0.35, 0.6, 0.85]) { frame(blend); assert.ok(hips() < Math.min(was + 0.15, last + 0.08), `hips at ${last.toFixed(2)} m, then drawn at ${hips().toFixed(2)} m`); last = hips(); } } assert.equal(p.dead?.how, 'fell'); assert.ok(Math.abs(a.root.position.y - p.pos.y) < 0.01, `lies ${(a.root.position.y - p.pos.y).toFixed(2)} m above the ground`);
});
