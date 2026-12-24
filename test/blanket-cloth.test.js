import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES, castFor } from '../src/actors/cast.js';
import { buildProps } from '../src/actors/props.js';
import { createActor, bulgesUnder } from '../src/actors/people.js';
import { World, DT, rng } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { ROOMS } from '../src/sim/hotel.js';
import { makeBeds } from '../src/sim/habits-backrooms.js';
import { loadModels, Props } from '../src/world/props.js';
import { Pieces } from '../src/world/pieces.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps(); globalThis.fetch = async path => new Response(readFileSync(`public/${path}`)); const models = await loadModels();

const STAFF = ['chef', 'cleaner', 'engineer', 'guard'], NAMES = ['Ottoline', 'Casimir', 'Beatrix', 'Lucian', 'Priya', 'Tobias', 'Ingrid', 'Rafael', 'Mei', 'Augustin', 'Zadie', 'Leopold', 'Noor', 'Bastian', 'Cordelia', 'Emeka', 'Yuki', 'Magnus', 'Delphine', 'Anton', 'Saoirse', 'Farid', 'Hester', 'Milos'].flatMap(a => ['Quill', 'Brandt', 'Szabo'].map(b => `${a} ${b}`));
const wearing = body => (STAFF.includes(body) ? { name: 'Anton Drax', role: body } : { name: NAMES.find(name => castFor({ name, role: 'guest' }).body === body), role: 'guest' });
const mix = (a, b, k) => a + (b - a) * k, skirt = (p, y, legs, wide) => { const k = THREE.MathUtils.smoothstep(-y, -0.98, -0.86); for (const [A, B, r0, r1] of [[0, 1, 0.088, 0.066], [1, 2, 0.066, 0.054], [3, 4, 0.088, 0.066], [4, 5, 0.066, 0.054]]) { const along = legs[B].clone().sub(legs[A]), d = p.clone().sub(legs[A]), h = THREE.MathUtils.clamp(d.dot(along) / Math.max(along.lengthSq(), 1e-6), 0, 1); d.addScaledVector(along, -h); p.addScaledVector(new THREE.Vector3(d.x + 1e-5, d.y * 0.25 + 1e-5, d.z + 1e-5).normalize(), Math.max(0, wide * mix(r0, r1, h) - d.length()) * k); } };
function bedroom({ name, role }) {
  const coat = () => ({ dispose() {} }), world = new World({ seed: 5 }), groups = ROOMS.map(() => new THREE.Group()); world.addRoom({ id: 'library', min: { x: -6, y: 0, z: -5 }, max: { x: 6, y: 6, z: 5 } });
  const state = () => ({ uHide: { value: 0 }, uGlow: { value: new THREE.Vector2(1, 0) }, uChar: { value: 0 }, uWet: { value: 0 }, uSeed: { value: 0 }, uSlide: { value: new THREE.Vector4(0, 0, 0, -1) }, uBuck: { value: 0 }, uBend: { value: new THREE.Vector4() } }), props = new Props(models, { state, solid: coat, glass: coat }, groups), stage = { models, surfaces: props.surfaces, groups, props, effects: { shatter() {} } }, pieces = new Pieces(stage, rng(7));
  const add = (type, at) => { const t = world.add(type, { x: 0, y: 0, z: 0, ...at }, {}); props.add(t); return t; }, bed = add('four_poster_bed'), t = add('electric_blanket', { x: 0.07, y: 0.675, z: 0.24 }); makeBeds(world); world.step(); pieces.open(world);
  const p = new Person(world, { name, role, at: { x: 0, y: 0, z: 1.6 }, traits: {} }); p.wander = false; world.people.push(p); const a = createActor(p); p.use(bed, 'sleep'); p.using.left = 60;
  const run = s => { for (let i = Math.round(s / DT); i > 0; i--) { world.step(); a.update(DT, p, world); stage.bulges = bulgesUnder([a]); props.update(world, world.time); pieces.update(DT); } }; return { world, bed, t, p, a, pieces, groups, run };
}
function skin({ a }) { const m = a.human.mesh, A = m.geometry.attributes, v = new THREE.Vector3(); a.root.updateMatrixWorld(true); m.skeleton.update(); return Array.from({ length: A.position.count }, (_, i) => { m.getVertexPosition(i, v); if (A.region.getZ(i) > 127) skirt(v, A.position.getY(i), a.human.legs, a.human.opts.outfit === 'gown' ? 1 : 1.24); return m.localToWorld(v).clone(); }); }
const drawn = ({ pieces, groups }) => { groups.forEach(g => g.updateMatrixWorld(true)); const cloth = pieces.cloths[0].mesh; cloth.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); Object.assign(cloth.geometry, { boundsTree: undefined, boundingBox: null, boundingSphere: null }); return cloth; };
const boxed = (x, z) => Math.abs(x - 0.43) < 0.075 && Math.abs(z - 0.76) < 0.05;
function above(s) {
  const { t } = s, tops = new Map(), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), cloth = drawn(s);
  for (const v of skin(s)) { if (Math.abs(v.x - t.pos.x) > t.half.x - 0.03 || Math.abs(v.z - t.pos.z) > t.half.z - 0.03 || boxed(v.x, v.z)) continue; const k = `${Math.round(v.x * 40)} ${Math.round(v.z * 40)}`; if (!(tops.get(k)?.y > v.y)) tops.set(k, v); }
  return [...tops.values()].map(q => { ray.set(new THREE.Vector3(q.x, 3, q.z), down); const hit = ray.intersectObject(cloth, false)[0]; return { q, by: hit ? q.y - hit.point.y : 9 }; }).sort((x, y) => y.by - x.by);
}
const dial = ({ pieces }) => { const { mesh } = pieces.cloths[0], P = mesh.geometry.attributes.position, v = new THREE.Vector3(); let top = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); if (boxed(v.x, v.z) && v.x > 0.385) top = Math.max(top, v.y); } return top; };
const shows = (s, what, most) => { const all = above(s), out = all.filter(o => o.by > most), top = dial(s), bad = []; assert.ok(all.length > 60, `${what}: ${all.length} places`); if (out.length > all.length * 0.005) bad.push(`${what}: ${out.length} of ${all.length} places, ${(out[0].by * 100).toFixed(1)} cm at ${out[0].q.toArray().map(n => n.toFixed(2)).join(', ')}`); if (top > 0.72) bad.push(`${what}: the dial is under ${(top * 100 - 72).toFixed(1)} cm of cloth`); return bad; };
test('nothing of the sleeper sticks up through the blanket, from the chest to the tips of the shoes, and the dial stays free, whoever it is', () => {
  const bad = BODIES.flatMap(body => { const s = bedroom(wearing(body)); s.run(3); assert.equal(s.a.human.name, body); const list = shows(s, body, 0.005); s.pieces.close(); return list; }); assert.deepEqual(bad, []);
});
const facing = (s, from) => { const cloth = drawn(s), ray = new THREE.Raycaster(), way = new THREE.Vector3(from, 5, 100).normalize(), front = new Map(); for (const v of skin(s)) { if (v.z < 0.1 || v.y < 0.71 || Math.abs(v.x - s.t.pos.x) > s.t.half.x - 0.03) continue; const k = `${Math.round((v.x - v.z * way.x / way.z) * 50)} ${Math.round((v.y - v.z * way.y / way.z) * 50)}`; if (!(front.get(k)?.z > v.z)) front.set(k, v); } const all = [...front.values()]; return { all, bare: all.filter(v => { ray.set(v, way); return !ray.intersectObject(cloth, false).length; }) }; };
test('from the ridge the foot of the blanket hangs down before the shoes, and flat again once the bed is empty', () => {
  const bad = BODIES.flatMap(body => { const s = bedroom(wearing(body)); s.run(3); const list = [-20, 0, 20].flatMap(from => { const { all, bare } = facing(s, from), q = bare[0]; assert.ok(all.length > 40, `${body}: ${all.length} places`); return bare.length > all.length * 0.05 ? [`${body} from ${from}: ${bare.length} of ${all.length} places, first at ${q.toArray().map(n => n.toFixed(2)).join(', ')}`] : []; }); s.pieces.close(); return list; }); assert.deepEqual(bad, []);
  const s = bedroom(wearing('man_slim')); s.run(3); const c = s.pieces.cloths[0], now = () => c.mesh.geometry.attributes.position.array; assert.ok(now().some((v, i) => Math.abs(v - c.rest.P[i]) > 0.1)); s.p.leave(); s.run(6); assert.ok(now().every((v, i) => v === c.rest.P[i])); s.pieces.close();
});
test('whoever died under the blanket still lies under it', () => {
  const bad = ['electrocuted', 'burned', 'crushed'].flatMap(how => ['man_broad', 'woman_bun', 'chef'].flatMap(body => { const s = bedroom(wearing(body)); s.run(3); s.p.die(how, s.t); s.run(3); const all = above(s), out = all.filter(o => o.by > 0.02); s.pieces.close(); return out.length ? [`${body} ${how}: ${out.length} of ${all.length}, ${(out[0].by * 100).toFixed(1)} cm at ${out[0].q.toArray().map(n => n.toFixed(2)).join(', ')}`] : []; })); assert.deepEqual(bad, []);
});
test('across the bed the blanket spans straight from one high place to the next and does not sink between the legs', () => {
  const bad = BODIES.flatMap(body => {
    const s = bedroom(wearing(body)); s.run(3); const { t } = s, cloth = drawn(s), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), out = [];
    for (let z = t.pos.z - 0.35; z < t.pos.z + t.half.z - 0.22; z += 0.04) {
      const row = []; for (let x = t.pos.x - t.half.x + 0.05; x < t.pos.x + t.half.x - 0.05; x += 0.02) { ray.set(new THREE.Vector3(x, 3, z), down); row.push([x, ray.intersectObject(cloth, false)[0].point.y]); }
      const up = row.map(([, y]) => y > 0.78), a = up.indexOf(true), b = up.lastIndexOf(true); let worst = [0]; for (let i = a; i < b; i++) for (let j = i + 2; j <= b; j++) for (let k = i + 1; k < j; k++) { const chord = row[i][1] + (row[j][1] - row[i][1]) * (k - i) / (j - i), dip = chord - row[k][1]; if (dip > worst[0]) worst = [dip, row[k][0], z]; }
      if (worst[0] > 0.03) out.push(worst);
    }
    s.pieces.close(); out.sort((p, q) => q[0] - p[0]); return out.length ? [`${body}: ${out.length} rows, ${(out[0][0] * 100).toFixed(1)} cm at x ${out[0][1].toFixed(2)}, z ${out[0][2].toFixed(2)}`] : [];
  }); assert.deepEqual(bad, []);
});
test('the blanket is green wool that nobody takes for skin, and its black cable stands out from it', () => {
  const { surfaces, geometry, parts } = models.things.electric_blanket, S = geometry.attributes.surf, of = part => { const k = parts.indexOf(part), n = {}; for (let i = 0; i < S.count; i++) if (S.getY(i) === k) { const name = surfaces[S.getX(i)][0]; n[name] = (n[name] ?? 0) + 1; } return n; }, blanket = of('blanket');
  assert.ok(!blanket.pink && blanket.wool > 1000, JSON.stringify(blanket)); const row = name => surfaces.find(s => s[0] === name).slice(1, 4), [r, g, b] = row('wool'), light = c => 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2]; assert.ok(g > 1.5 * r && g > 1.3 * b); assert.ok(light([r, g, b]) * 0.34 > 3 * light(row('black')));
  const k = surfaces.findIndex(s => s[0] === 'wool'), d = models.thingTable.image.data; assert.deepEqual([...d.slice(k * 8, k * 8 + 3)].map(v => +v.toFixed(3)), [r, g, b]);
});
