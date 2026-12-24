import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { surfaceTable, PATTERN, Surfaces } from '../src/world/surfaces.js';
import { charred, Props } from '../src/world/props.js';
import { THINGS } from '../src/sim/things.js';
import { World } from '../src/sim/world.js';
import { tossed } from '../src/actors/people.js';

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), src = read('../src/world/surfaces.js'), branch = new Map([...src.matchAll(/^(?:else )?if\(P==(\d+)\)(.*)$/gm)].map(m => [+m[1], m[2]]));
const row = name => { const d = surfaceTable([[name, 0.5, 0.25, 0.125, 0.4, 0]]).image.data; return { colour: [...d.slice(0, 3)], rough: d[3], metal: d[4], pattern: d[5], glow: d[6] }; };

test('every surface has a pattern the shader draws', () => { for (const [name, n] of Object.entries(PATTERN)) assert.ok(branch.has(n), `${name} wants pattern ${n}`); assert.equal(branch.size, [...src.matchAll(/if\(P==\d+\)/g)].length, 'a pattern is written twice'); });
test('everything the models use is known or plain on purpose', () => {
  const plain = new Set(['glass', 'wax', 'cobalt', 'black', 'rubber', 'white', 'pink', 'lime', 'orange', 'wine', 'amber']); for (const f of ['things', 'hotel']) for (const [name] of JSON.parse(read(`../public/${f}.json`)).surfaces) assert.ok(name in PATTERN || plain.has(name), name);
});
test('lit surfaces shine and unlit ones do not', () => { for (const n of ['bulb', 'neon', 'led', 'uv', 'tube_red', 'readout']) assert.ok(row(n).glow > 0, n); for (const n of ['bottle', 'pane', 'steel', 'ember']) assert.equal(row(n).glow, 0, n); });
test('colour, roughness and metal pass through untouched', () => assert.deepEqual({ ...row('brass'), rough: 0 }, { colour: [0.5, 0.25, 0.125], rough: 0, metal: 0, pattern: 2, glow: 0 }));
test('no surface reads the noise picture more than eight times a pixel', () => { const count = s => s.split('texture2D(').length - 1, wood = count(src.match(/^vec3 wood\(.*$/m)[0]); for (const [n, body] of branch) { const reads = 6 + count(body) + wood * (body.split('wood(').length - 1); assert.ok(reads <= 8, `pattern ${n} reads ${reads}`); } });

test('fire blackens a thing from the foot up: the shader knows where the thing begins and how tall it is', () => {
  const g = new THREE.BoxGeometry(1, 4, 0.2).translate(0, -1, 0), s = new Surfaces(null, null, {}); assert.deepEqual(s.state(g).uSpan.value.toArray(), [-3, 4]); assert.deepEqual(s.state().uSpan.value.toArray(), [0, 1]); assert.match(src, /uChar\*2\.05-clamp\(\(vB\.y-uSpan\.x\)/);
});

test('a burning thing blackens within a quarter of a minute, however long it burns, and is wholly black only when it has burnt out', () => {
  const at = (total, t) => charred({ burning: { total, left: total - t } }); assert.equal(charred({}), 0); assert.equal(charred({ burned: 1 }), 1); assert.equal(at(90, 0), 0);
  for (const total of [25, 90]) { assert.ok(at(total, 3) < 0.32); assert.ok(at(total, 15) > 0.7); let last = 0; for (let t = 0; t <= total; t += 0.5) { const k = at(total, t); assert.ok(k >= last && k < 0.98); last = k; } }
});

const TURN = src.match(/^if\(\(\(uBuck.*?\{(.*)\}`?;?$/m)[1].replace(/float |vec3 (?=q)/g, 'let ').replace('let q=transformed-vec3(', 'let q=less(').replace(/transformed=vec3\(/, 'return vec3(').replace(/\b(sin|cos)\(/g, 'Math.$1('), turn = new Function('p', 'uBend', 'vec3', 'less', TURN), vec3 = (x, y, z) => ({ x, y, z }), turned = (p, b, yaw, pitch) => turn(p, { x: yaw, y: pitch, z: b.y, w: b.z ?? 0 }, vec3, (x, y, z) => vec3(p.x - x, p.y - y, p.z - z));
test('the bull and the fortune teller turn as they always did, and a lid turns about its own hinge', () => {
  const once = (p, b, yaw, pitch) => { let s = Math.sin(pitch), c = Math.cos(pitch); const y = p.y - b.y, q = vec3(p.x, y * c - p.z * s, y * s + p.z * c); s = Math.sin(yaw); c = Math.cos(yaw); return vec3(q.x * c + q.z * s, q.y + b.y, q.z * c - q.x * s); };
  for (const type of ['mechanical_bull', 'fortune_teller']) { const b = THINGS[type].bucks; assert.equal(b.z, undefined); for (const p of [vec3(0, 0, 0), vec3(0.3, 0.7, -0.4), vec3(-1, 0.1, 0.9)]) for (const [yaw, pitch] of [[0, 0], [0.3, -0.3], [0, 0.33], [-0.12, 0.1]]) { const a = turned(p, b, yaw, pitch), was = once(p, b, yaw, pitch); for (const k of 'xyz') assert.ok(Math.abs(a[k] - was[k]) < 1e-12, `${type} ${k}`); } }
  for (const type of ['steam_press', 'sun_bed']) { const b = THINGS[type].bucks, hinge = turned(vec3(0.4, b.y, b.z), b, 0, b.shut); assert.ok(Math.hypot(hinge.x - 0.4, hinge.y - b.y, hinge.z - b.z) < 1e-12, `${type} leaves its hinge`); const open = vec3(0, b.y + 0.7 * Math.sin(b.shut), b.z + 0.7 * Math.cos(b.shut)), shut = turned(open, b, 0, b.shut); assert.ok(Math.abs(shut.y - b.y) < 1e-9 && Math.abs(shut.z - b.z - 0.7) < 1e-9, `${type} does not lie flat`); }
});
test('a thing that turns hands its hinge to the shader, and nobody but a rider is needed to keep a lid shut', () => {
  const w = new World({ seed: 1 }); w.addRoom({ id: 'hall', name: 'Hall', min: { x: -9, y: 0, z: -9 }, max: { x: 9, y: 5, z: 9 } }); const flat = new THREE.MeshBasicMaterial(), surfaces = { state: g => Surfaces.prototype.state(g), solid: () => flat, glass: () => flat }, types = ['mechanical_bull', 'fortune_teller', 'steam_press', 'sun_bed'], models = { things: Object.fromEntries(types.map(n => [n, { geometry: new THREE.BoxGeometry(), parts: THINGS[n].parts.map(p => p.name) }])) }, props = new Props(models, surfaces, Array.from({ length: 40 }, () => new THREE.Group()));
  for (const [i, n] of types.entries()) { const t = w.add(n, { x: i * 4 - 6, y: THINGS[n].size[1] / 2, z: 0 }), v = props.add(t), b = t.def.bucks; t.buck = { yaw: 0.1, pitch: 0.2 }; props.update(w, 0); assert.deepEqual(v.state.uBend.value.toArray(), [0.1, 0.2, b.y, b.z ?? 0], n); assert.equal(v.state.uBuck.value, b.parts.reduce((m, p) => m | 1 << v.parts.indexOf(p), 0)); w.run(0.2); assert.equal(!!t.buck, ['steam_press', 'sun_bed'].includes(n), `${n} after a moment`); }
  const buck = { yaw: 0, pitch: 0.4 }; assert.equal(tossed({ def: THINGS.mechanical_bull, buck }), buck); assert.ok(!tossed({ def: THINGS.sun_bed, buck }), 'whoever lies on the sun bed stands up with its lid'); assert.ok(!tossed(undefined));
});
