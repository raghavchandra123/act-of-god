import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { turn, moonTurn, casters, retain, INDEX } from '../src/world/light.js';
import { ROOMS } from '../src/sim/hotel.js';

test('every room gets fresh shadows while the player watches two of them', () => {
  const seen = new Set(); for (let c = 0; c < 24; c++) for (const r of turn(c, [3, 5], 12)) seen.add(r);
  assert.equal(seen.size, 12);
});
test('a watched room is redrawn every other frame and never twice in one', () => {
  for (let c = 0; c < 24; c++) { const o = turn(c, [3, 5], 12); assert.equal(new Set(o).size, o.length); assert.equal(o.includes(3) && o.includes(5), c % 2 === 0); assert.ok(o.length <= 3); }
});

const mesh = (cast = true) => { const m = new THREE.Mesh(); m.castShadow = cast; return m; }, lit = () => ROOMS.map(() => 1);
test('the moon shadow is redrawn three times a second, and never in a frame that redraws room shadows', () => {
  let n = 0; for (let c = 1; c <= 600; c++) if (moonTurn(c)) { n++; assert.deepEqual(turn(c, [3, 5], 12), []); } assert.equal(n, 30);
});
test('things and people in a lit room stay out of the moon shadow, and come back when the room goes dark', () => {
  const groups = ROOMS.map(() => new THREE.Group()), hall = INDEX.hall, person = new THREE.Group(), body = mesh(), visor = mesh(false), chair = mesh(), heater = mesh(); person.add(body, visor); groups[hall].add(person, chair); groups[INDEX.terrace].add(heater);
  const level = lit(); for (let k = 0; k < 2; k++) { casters(groups, level); assert.deepEqual([body, visor, chair, heater].map(m => m.castShadow), [false, false, false, true]); }
  level[hall] = 0.25; for (let k = 0; k < 2; k++) { casters(groups, level); assert.deepEqual([body, visor, chair, heater].map(m => m.castShadow), [true, false, true, true]); }
  level[hall] = 1; casters(groups, level); assert.equal(body.castShadow, false); groups[INDEX.terrace].add(person); casters(groups, level); assert.deepEqual([body, visor].map(m => m.castShadow), [true, false], 'who steps outside gets a shadow again');
});
test('finished shader programs outlive the case that used them, and are counted only once', () => {
  const programs = [{ type: 'MeshPhysicalMaterial', usedTimes: 2 }, { type: 'MeshStandardMaterial', usedTimes: 1 }], held = new Set(), gone = p => { if (--p.usedTimes === 0) programs.splice(programs.indexOf(p), 1); }; const [glass, coat] = programs;
  for (let k = 0; k < 3; k++) retain(programs, held); assert.deepEqual([glass.usedTimes, coat.usedTimes], [3, 2]);
  gone(glass); gone(glass); gone(coat); assert.deepEqual(programs, [glass, coat]);
  const late = { type: 'MeshStandardMaterial', usedTimes: 1 }; programs.push(late); retain(programs, held); assert.deepEqual([glass.usedTimes, coat.usedTimes, late.usedTimes], [1, 1, 2]);
});
test('a program that gets a new key in every case is let go, so they never pile up', () => {
  const own = { type: 'ShaderMaterial', usedTimes: 1 }; retain([own], new Set()); assert.equal(own.usedTimes, 1);
});
