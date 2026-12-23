import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/actors/pack.js';
import { register } from '../src/actors/humanModel.js';
import { castFor, BODIES } from '../src/actors/cast.js';
import { buildProps, PROPS } from '../src/actors/props.js';
import { HELD } from '../src/sim/worn.js';
import { createActor } from '../src/actors/people.js';
import { DT } from '../src/sim/world.js';
import { struck, brushed, zoneOf } from '../src/play/body.js';
import { Aim } from '../src/play/aim.js';
import { touch } from '../src/play/describe.js';
import { at, lab, who, doing } from './bench.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); } buildProps();
const STAFF = ['chef', 'cleaner', 'engineer', 'guard'], NAMES = ['Ottoline', 'Casimir', 'Beatrix', 'Lucian', 'Priya', 'Tobias', 'Ingrid', 'Rafael', 'Mei', 'Augustin', 'Zadie', 'Leopold', 'Noor', 'Bastian', 'Cordelia', 'Emeka', 'Yuki', 'Magnus', 'Delphine', 'Anton', 'Saoirse', 'Farid', 'Hester', 'Milos'].flatMap(a => ['Quill', 'Brandt', 'Szabo'].map(b => `${a} ${b}`));
const wearing = body => (STAFF.includes(body) ? { name: 'Anton Drax', role: body } : { name: NAMES.find(name => castFor({ name, role: 'guest' }).body === body), role: 'guest' });
const stand = (body, o = {}) => { const w = lab(), p = who(w, 0, 0, { ...wearing(body), ...o }), a = createActor(p); a.person = p; const play = s => { for (let i = 0; i < s * 60; i++) { w.step(); a.update(DT, p, w); } a.root.updateMatrixWorld(true); }; play(0.5); assert.equal(a.human.name, body); return { w, p, a, play }; };
const shoot = (a, x, y, from = 0) => { const o = new THREE.Vector3(x, y, 0), d = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), from); return struck(new THREE.Ray(o.addScaledVector(d, -100), d), a); };
const RIDGE = new THREE.Vector3(0.12, -0.07, -1).normalize(), SIDE = new THREE.Vector3().crossVectors(RIDGE, new THREE.Vector3(0, 1, 0)).normalize(), RISE = new THREE.Vector3().crossVectors(SIDE, RIDGE), mix = (a, b, k) => a + (b - a) * k;
const skirt = (p, y, legs, wide) => { const k = THREE.MathUtils.smoothstep(-y, -0.98, -0.86); for (const [A, B, r0, r1] of [[0, 1, 0.088, 0.066], [1, 2, 0.066, 0.054], [3, 4, 0.088, 0.066], [4, 5, 0.066, 0.054]]) { const along = legs[B].clone().sub(legs[A]), d = p.clone().sub(legs[A]), h = THREE.MathUtils.clamp(d.dot(along) / Math.max(along.lengthSq(), 1e-6), 0, 1); d.addScaledVector(along, -h); p.addScaledVector(new THREE.Vector3(d.x + 1e-5, d.y * 0.25 + 1e-5, d.z + 1e-5).normalize(), Math.max(0, wide * mix(r0, r1, h) - d.length()) * k); } };
const silhouette = (human, middle, cell, size) => {
  const m = human.mesh, g = m.geometry, A = g.attributes, I = g.index.array, flat = new Float32Array(A.position.count * 2), known = new Uint8Array(A.position.count), v = new THREE.Vector3(), on = new Uint8Array(size * size); human.root.updateWorldMatrix(true, true);
  const place = i => { if (known[i]) return; known[i] = 1; m.getVertexPosition(i, v); if (A.region.getZ(i) > 127) skirt(v, A.position.getY(i), human.legs, human.opts.outfit === 'gown' ? 1 : 1.24); v.applyMatrix4(m.matrixWorld).sub(middle); flat[i * 2] = v.dot(SIDE) / cell + size / 2; flat[i * 2 + 1] = v.dot(RISE) / cell + size / 2; };
  for (const [from, n] of g.userData.full) for (let i = from; i < from + n; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; place(a); place(b); place(c); const [ax, ay, bx, by, cx, cy] = [a, b, c].flatMap(k => [flat[k * 2], flat[k * 2 + 1]]), whole = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(whole) < 1e-9) continue; for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(size - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(size - 1, Math.max(ax, bx, cx)); x++) { const p = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / whole, q = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / whole; if (p >= 0 && q >= 0 && p + q <= 1) on[y * size + x] = 1; } } return on;
};
const compare = (a, person) => {
  const bare = { human: a.human, person, anim: a.anim, held: new Set(), props: {} }, middle = a.human.bones.hips.getWorldPosition(new THREE.Vector3()), size = 260, cell = 0.01, seen = silhouette(a.human, middle, cell, size), ray = new THREE.Ray(new THREE.Vector3(), RIDGE); let drawn = 0, missed = 0, air = 0, far = 0;
  for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) { ray.origin.copy(middle).addScaledVector(SIDE, (x - size / 2) * cell).addScaledVector(RISE, (y - size / 2) * cell).addScaledVector(RIDGE, -110); const hit = !!struck(ray, bare), on = seen[y * size + x]; if (on) { drawn++; if (!hit) missed++; } else if (hit) { air++; let best = 99; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) if (seen[(y + j) * size + x + i]) best = Math.min(best, Math.hypot(i, j)); far = Math.max(far, best); } }
  return { drawn, through: missed / drawn, air: air / drawn, far };
};

test('a shot from the ridge hits exactly the figure that is drawn, standing, sitting and lying', () => {
  const rows = []; for (const body of BODIES) for (const how of ['standing', 'sitting', 'lying']) {
    const { a, p, w, play } = stand(body); if (how === 'sitting') { const chair = w.add('dining_chair', at(1.6, 0, 0)); assert.ok(doing(w, p, chair, 'sit'), body); play(2); assert.ok(p.using, body); } if (how === 'lying') { p.die('poisoned', null); play(7); assert.ok(a.anim.P.hips.y < 0.5, `${body} is not lying: ${a.anim.P.hips.y}`); }
    rows.push({ body, how, ...compare(a, p) }); a.dispose(); w.physics.free();
  }
  console.log(rows.map(r => `${r.body} ${r.how}: ${r.drawn} rays on the body, ${(r.through * 100).toFixed(2)} percent pass through, ${(r.air * 100).toFixed(2)} percent hit beside it, at most ${r.far.toFixed(1)} cm away`).join('\n')); for (const r of rows) { assert.ok(r.drawn > (r.how === 'lying' ? 300 : 900), `${r.body} ${r.how}: only ${r.drawn} rays`); assert.ok(r.through < 0.03, `${r.body} ${r.how} lets ${r.through} through`); assert.ok(r.far <= 3, `${r.body} ${r.how} is hit ${r.far} cm away`); }
});
test('a chef and an engineer are hit in the hat above the brow and in the head below it, and a lost hat is not there', () => {
  for (const [body, up] of [['chef', 0.27], ['engineer', 0.222]]) { const { a, p } = stand(body), head = a.human.bones.head, y = h => head.localToWorld(new THREE.Vector3(0, h, 0)), top = y(up), brow = y(0.09); assert.equal(shoot(a, top.x, top.y)?.zone, 'hat', body); assert.equal(shoot(a, brow.x, brow.y)?.zone, 'body', body); assert.match(touch({ person: p, ...shoot(a, top.x, top.y) }), /^Hat/); p.hatless = true; assert.equal(shoot(a, y(0.33).x, y(0.33).y), null, body); assert.equal(shoot(a, brow.x, brow.y)?.zone, 'body', body); }
  const { a } = stand('man_broad'), top = a.human.bones.head.localToWorld(new THREE.Vector3(0, 0.27, 0)); assert.equal(shoot(a, top.x, top.y), null);
});
test('the cloth of a gown beside the legs is cloth, the legs are not', () => { for (const body of ['woman_long', 'woman_bun', 'woman_elder']) { const { a, p } = stand(body), foot = a.human.bones.shinL.getWorldPosition(new THREE.Vector3()), found = new Set(); for (let y = 0.12; y < 0.9; y += 0.04) for (let x = -0.45; x < 0.45; x += 0.02) { const h = shoot(a, x, y); if (h) found.add(h.zone); } assert.ok(found.has('hem') && found.has('body'), `${body}: ${[...found]}`); assert.equal(shoot(a, foot.x, foot.y).zone, 'body'); const h = [0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.18, 0.2, 0.22].map(o => shoot(a, foot.x + o, 0.25)).find(h => h?.zone === 'hem'); assert.ok(h, `${body} has no cloth beside the calf`); assert.match(touch({ person: p, ...h }), /^Skirt/); } });
test('men, and staff in trousers, have no skirt', () => { for (const body of BODIES.filter(b => !b.startsWith('woman'))) { const { a } = stand(body); for (let y = 0.1; y < 1; y += 0.05) for (let x = -0.5; x < 0.5; x += 0.04) assert.notEqual(shoot(a, x, y)?.zone, 'hem', body); } });
test('a glass in the hand can be hit and is named, an empty hand counts as the body', () => {
  const { a, p, w, play } = stand('man_broad'), glass = w.add('wine_glass', at(1.5, 0, 0)); assert.ok(doing(w, p, glass, 'drink')); play(1.5); assert.ok(a.held.has('glass'), [...a.held].join()); const spot = new THREE.Box3().setFromObject(a.props.glass).getCenter(new THREE.Vector3()), dirs = [0, 0.6, 1.2, 1.8, 2.4, 3, 3.6, 4.2, 4.8, 5.4], got = dirs.map(k => { const d = new THREE.Vector3(Math.sin(k), 0, Math.cos(k)); return struck(new THREE.Ray(spot.clone().addScaledVector(d, -60), d), a); }), h = got.find(h => h?.what === 'glass'); assert.ok(h, JSON.stringify(got.map(h => h && [h.zone, h.what]))); assert.equal(zoneOf({ person: p, ...h }), 'glass'); assert.match(touch({ person: p, ...h }), /^Glass in hand/);
  const e = stand('man_broad'), hand = e.a.human.bones.handL.getWorldPosition(new THREE.Vector3()), q = shoot(e.a, hand.x, hand.y); e.a.held.clear(); assert.equal(zoneOf({ person: e.p, zone: 'hand', what: null }), 'body'); assert.ok(q); assert.equal(touch({ person: e.p, zone: 'hand', what: null }), null);
});
const wiping = () => { const { a, p, w, play } = stand('cleaner'), thing = w.add('suit_of_armour', at(1.6, 0, 0)); assert.ok(doing(w, p, thing, 'clean')); play(2); assert.ok(a.held.has('cloth'), [...a.held].join()); const cloth = a.props.cloth, mid = new THREE.Box3().setFromObject(cloth).getCenter(new THREE.Vector3()), rays = []; for (let k = 0; k < 8; k++) { const d = new THREE.Vector3(Math.sin(k * 0.785 + 0.2), -0.07, Math.cos(k * 0.785 + 0.2)).normalize(), side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(), rise = new THREE.Vector3().crossVectors(side, d); for (let y = -0.16; y <= 0.16; y += 0.008) for (let x = -0.16; x <= 0.16; x += 0.008) rays.push(new THREE.Ray(mid.clone().addScaledVector(side, x).addScaledVector(rise, y).addScaledVector(d, -60), d)); } return { a, p, cloth, rays }; };
const touches = (ray, prop) => new THREE.Raycaster(ray.origin, ray.direction).intersectObject(prop, true)[0]?.distance ?? Infinity;
test('a cloth in the hand is hit where it is drawn and nowhere beside it', () => {
  const { a, cloth, rays } = wiping(); let on = 0, beside = 0, wide = 0; for (const ray of rays) { const h = struck(ray, a), far = touches(ray, cloth), alone = !struck(ray, { ...a, human: a.human, person: a.person, anim: a.anim, held: new Set(), props: {} }); if (h?.zone === 'carried') { on++; if (far === Infinity) beside++; } else if (alone) { assert.equal(far, Infinity); if (brushed(ray, a)) wide++; } }
  assert.ok(on > 100, `${on} rays on the cloth`); assert.equal(beside, 0); assert.ok(wide > 20, `${wide} rays just beside it`);
});
test('a shot just beside a carried thing takes it, unless the shot meets another object', () => {
  const { a, p, rays } = wiping(), ray = rays.find(r => !struck(r, a) && brushed(r, a)), body = rays.find(r => struck(r, a)?.zone === 'body' && brushed(r, a)?.distance < struck(r, a).distance); assert.ok(ray); let behind = null; const view = { zoom: 4, dir: new THREE.Vector3(), camera: new THREE.PerspectiveCamera() }, stage = { props: { pick: () => behind }, hotel: [], hung: [], world: { things: new Map(), panes: [] } }, aim = new Aim(stage, view, new Map([[p, a]])), cast = r => aim.cast(r.origin, r.direction);
  const free = cast(ray); assert.equal(free.kind, 'person'); assert.equal(free.zone, 'carried'); assert.equal(free.what, 'cloth'); assert.ok(free.point); const thing = { def: {}, parts: {} }; behind = { thing, part: 'breastplate', distance: 60.4, point: ray.at(60.4, new THREE.Vector3()), normal: new THREE.Vector3(0, 0, 1) }; assert.equal(cast(ray).thing, thing); assert.equal(aim.cast(ray.origin, ray.direction, false, false).thing, thing); behind = null; if (body) assert.equal(cast(body).zone, 'carried');
});
test('a corpse has nothing to drop and no label of its own', () => { const { p } = stand('chef'); p.die('crushed', null); assert.equal(touch({ person: p, zone: 'hat', what: null }), null); });
test('everything that can be drawn in a hand can be hit there', () => { for (const n of PROPS) if (!['pole2', 'stool'].includes(n)) assert.ok(HELD.includes(n), n); });
