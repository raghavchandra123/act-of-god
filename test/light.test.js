import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { ROOMS } from '../src/sim/hotel.js';
import { Lighting, INDEX, cells, cellAt, glassMap, soften, stagger, dying, waking } from '../src/world/light.js';

const roll = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, listed = (out, room, p) => { const [x, y, z] = cellAt(room, p), c = (x + 16 * (y + 2 * z)) * 4, ids = []; for (let j = 0; j < 4; j++) for (let s = 0; s < 4; s++) ids.push((out[c + j] >> (5 * s)) & 31); return ids.slice(0, ids.includes(31) ? ids.indexOf(31) : 16); };
const some = (room, n, r) => Array.from({ length: n }, () => ({ x: room.min.x + r() * (room.max.x - room.min.x), y: room.min.y + r() * (room.max.y - room.min.y), z: room.min.z + r() * (room.max.z - room.min.z), reach: 2 + r() * 9, power: 1 + r() * 30, color: [1, 1, 1] }));

test('light: every lamp that reaches a spot is on the list of that spot', () => {
  const r = roll(5); for (const id of ['hall', 'bar', 'terrace', 'lake', 'balcony_w']) { const room = ROOMS[INDEX[id]], lamps = some(room, 12, r), out = cells(room, lamps); for (let i = 0; i < 400; i++) { const [p] = some(room, 1, r), ids = listed(out, room, p); lamps.forEach((l, k) => { if (Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) < l.reach) assert.ok(ids.includes(k), `${id} lamp ${k}`); }); } }
});
test('light: in a crowded spot the strongest lamps win, and at most sixteen are kept', () => {
  const room = ROOMS[INDEX.bar], lamps = Array.from({ length: 24 }, (_, k) => ({ x: 16, y: 2, z: -6, reach: 9, power: 24 - k })), ids = listed(cells(room, lamps), room, { x: 16, y: 1, z: -5 }); assert.deepEqual(ids, [...Array(16).keys()]);
});
test('light: flickering flames never change which lamps are kept', () => {
  const L = new Lighting(), room = ROOMS[INDEX.terrace], r = roll(9), lamps = some(room, 30, r).map(l => ({ ...l, base: l.power })), kept = () => { L.set(INDEX.terrace, { ambient: [0, 0, 0], floor: [1, 1, 1], env: 1, lights: lamps.map(l => ({ ...l, power: l.base * (0.7 + r() * 0.3) })) }); return JSON.stringify(L.placed[INDEX.terrace]); }, first = kept();
  for (let i = 0; i < 20; i++) assert.equal(kept(), first); assert.equal(L.placed[INDEX.terrace].length, 24);
});
test('light: a lamp that moves is found again where it went', () => {
  const L = new Lighting(), i = INDEX.hall, set = x => L.set(i, { ambient: [0, 0, 0], floor: [1, 1, 1], env: 1, lights: [{ x, y: 1, z: -5, reach: 3, power: 9, color: [1, 1, 1] }] }), at = x => listed(L.data.subarray((i * 192 + 64) * 4), ROOMS[i], { x, y: 1, z: -5 }); set(-3); assert.deepEqual(at(-3), [0]); assert.deepEqual(at(10), []); set(10); assert.deepEqual(at(10), [0]); assert.deepEqual(at(-3), []);
});
test('light: the window map is clear in the middle of a pane and dark on its bars', () => {
  const t = glassMap([[-29.92, -27.68, 0.1, 4.26], [-27.52, -25.28, 0.1, 4.26]]), at = (x, y) => t.image.data[Math.floor(y / 9.75 * 256) * 2048 + Math.floor((x + 42) / 78 * 2048)]; assert.equal(at(-28.8, 1.5), 255); assert.equal(at(-27.6, 1.5), 0); assert.equal(at(-26.4, 1.5), 255); assert.equal(at(-20, 1.5), 0); assert.equal(at(-28.8, 6), 0);
});
test('light: things standing outdoors get the light of sky and snow on the side that faces the valley, the ground and the forest do not', () => {
  const L = new Lighting(), seen = room => { const m = new THREE.MeshStandardMaterial(), s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; L.wrap(m, room === undefined ? {} : { room }); m.onBeforeCompile(s); return s; };
  assert.equal(seen().uniforms.uVale.value, 1); assert.equal(seen(INDEX.terrace).uniforms.uVale.value, 0); assert.match(seen().fragmentShader, /!inside&&uVale>\.5/);
});

test('light: a lamp close to somebody is held back and ordinary light stays as it is', () => {
  for (const v of [0, 0.4, 1, 1.6]) assert.equal(soften(v), v); let last = 0; for (let v = 0; v < 60; v += 0.25) { const s = soften(v); assert.ok(s >= last && s < 3.3, `${v} gives ${s}`); last = s; } assert.ok(soften(3) > 2);
});
test('light: whoever rides in the lift or the cable car is lit like somebody in a room', () => {
  const table = fs.readFileSync(new URL('../src/world/stage.js', import.meta.url), 'utf8'), spec = type => new Function(`return ${table.match(new RegExp(`\\b${type}: (\\{[^}]*\\})`))[1]}`)();
  for (const [type, feet] of [['lift', -1.15], ['cable_car', -1.30]]) { const { power, at: [, y, z], out = 0.05, core = 0.12 } = spec(type), light = h => { const dy = y - feet - h, dz = z + out - 0.12, l2 = dy * dy + dz * dz; return power * (dz / Math.sqrt(l2) + 0.25) * 0.8 / (l2 + core); }; for (const h of [1, 1.3, 1.65]) assert.ok(light(h) < 4.5, `${type}: ${light(h).toFixed(1)} at ${h} m`); assert.ok(light(1.3) > 1.5, `${type} is dark`); }
});
test('light: no shader that receives the light already uses one of its names', () => {
  const root = new URL('../src/', import.meta.url), names = f => new Set([...fs.readFileSync(new URL(f, root), 'utf8').matchAll(/uniform\s+(?:(?:low|medium|high)p\s+)?\w+\s+([^;`]+);/g)].flatMap(m => m[1].split(',').map(n => n.trim().replace(/\[.*$/, '')))), mine = names('world/light.js');
  assert.ok(mine.has('uVale')); for (const f of fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js') && f !== 'world/light.js')) assert.deepEqual([...names(f)].filter(n => mine.has(n)), [], f);
});

test('light: when the whole hotel loses power the rooms go out one after another, starting beside the fuse box', () => {
  const all = stagger(ROOMS.map((_, i) => i)); assert.equal(all[0][0], INDEX.service); assert.equal(all.length, ROOMS.length); assert.ok(all.at(-1)[1] > 1.5 && all.at(-1)[1] < 4); assert.ok(all.findIndex(([i]) => i === INDEX.kitchen) < all.findIndex(([i]) => i === INDEX.spa)); assert.deepEqual(stagger([INDEX.bar]), [[INDEX.bar, 0]]);
});
test('light: a room stutters, then stays dark, and comes back the same way', () => {
  assert.equal(dying(-1), 1); assert.equal(dying(0.5), 0); assert.equal(dying(60), 0); assert.equal(waking(-1), 0); assert.equal(waking(2), 1); const seen = [0.03, 0.1, 0.15, 0.18].map(dying); assert.ok(seen[0] < seen[1] && seen[2] < seen[1] && seen[2] < seen[3]); for (let t = 0; t < 1; t += 0.01) for (const f of [dying, waking]) assert.ok(f(t) >= 0 && f(t) <= 1);
});
test('light: wool takes the shadow of the room in the same places at every pixel, so no pattern of dots shows on it', () => {
  const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), light = read('../src/world/light.js'), shadow = light.match(/float roomShadow[^]*?return s\/[^}]*\}/)?.[0] ?? ''; assert.match(shadow, /an=roomCalm>0\.\?0\.:fract\(/); assert.match(read('../src/world/surfaces.js'), /P==35\)\{.*roomCalm=1\./);
  const [, plain, calm] = light.match(/nW\*mix\(([\d.]+),([\d.]+),roomCalm\)/).map(Number), reach = 3.4 + 0.71, wide = Math.max(...ROOMS.filter(r => !r.outdoors).map(r => { const h = r.max.y - r.min.y, up = Math.max(h * 0.75, 4), half = Math.max(r.max.x - r.min.x, r.max.z - r.min.z) / 2 + 0.6; return 2 * half * (h + up - 0.7) / (h + up) / 1024; })); assert.equal(plain, 0.03); assert.ok(calm > reach * wide, `${calm} against ${(reach * wide).toFixed(3)}`);
});
