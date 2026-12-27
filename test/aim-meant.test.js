import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import * as THREE from 'three'; import { Aim } from '../src/play/aim.js'; import { loadModels, withBVH } from '../src/world/props.js'; import { THINGS } from '../src/sim/things.js';
globalThis.fetch = async path => new Response(readFileSync(`public/${path}`)); const models = (await loadModels()).things, EYE = new THREE.Vector3(3, 9, 105), EACH = 14;

function range(type, zoom, hung = []) {
  const m = models[type], def = THINGS[type], mesh = new THREE.Mesh(m.geometry), thing = { type, def, parts: Object.fromEntries(def.parts.map(p => [p.name, { ...p }])) }, view = { thing, mesh, parts: m.parts, bulk: m.bulk, hidden: new Set() }, camera = new THREE.PerspectiveCamera(34 / zoom, 16 / 9, 0.5, 900); withBVH(m.geometry); mesh.updateMatrixWorld(true); camera.position.copy(EYE); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
  const pick = ray => { ray.firstHitOnly = true; const list = []; mesh.raycast(ray, list); const h = list[0]; return h ? { distance: h.distance, point: h.point.clone(), normal: h.face.normal.clone(), thing, part: m.parts[m.geometry.attributes.surf.getY(h.face.a)], view } : null; };
  const wall = new THREE.Mesh(new THREE.BoxGeometry(60, 40, 0.4).translate(0, 0, -8)), aim = new Aim({ hotel: [wall], hung: hung.map(r => ({ thing, ...r })), props: { pick }, world: { things: new Map(), panes: [], people: [] } }, { zoom, camera }, new Map()); aim.lake = aim.ground = () => null; const to = p => p.clone().sub(EYE).normalize(); return { m, thing, aim, seen: p => pick(new THREE.Raycaster(EYE, to(p))), at: p => aim.cast(EYE.clone(), to(p), true, false) };
}
function spots(type, part) {
  const { geometry: g, parts } = models[type], P = g.attributes.position, S = g.attributes.surf, I = g.index, k = parts.indexOf(part), faces = []; for (let i = 0; i < I.count; i += 3) if (S.getY(I.getX(i)) === k) faces.push(i); const v = [0, 1, 2].map(() => new THREE.Vector3());
  return faces.filter((_, i) => i % Math.max(1, Math.floor(faces.length / 160)) === 0).map(i => { v.forEach((p, j) => p.fromBufferAttribute(P, I.getX(i + j))); return v[0].clone().add(v[1]).add(v[2]).divideScalar(3); });
}
const largest = (type, part) => { const { parts, bulk } = models[type]; return bulk[parts.indexOf(part)] === Math.max(...bulk); };

test('with the crosshair on a part of anything in the hotel the bullet hits that part, not a smaller one beside it', () => {
  const stolen = []; let tried = 0; for (const type of Object.keys(THINGS).filter(t => models[t])) for (const { name, role } of THINGS[type].parts) {
    if (role === 'body' || largest(type, name) || !models[type].parts.includes(name)) continue; const R = range(type, 5), on = spots(type, name).filter(p => R.seen(p)?.part === name).slice(0, EACH); for (const p of on) { tried++; const h = R.at(p); if (h?.part !== name) { stolen.push(`${type} ${name}: ${h?.part}`); break; } }
  } assert.ok(tried > 1500, `${tried}`); assert.deepEqual(stolen, []);
});
test('a rope is still found from beside it, and in front of whatever hangs or stands behind it', () => {
  const R = range('chandelier', 5, [{ part: 'chain', x: 0, z: 0, y0: 0.87, y1: 4 }]); for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) for (const y of [1.3, 2, 3.5]) assert.equal(R.at(new THREE.Vector3(x, y, 0))?.part, 'chain', `${x} ${y}`);
  const rope = { parts: { rope: {} } }; let n = 0; for (const type of ['grandfather_clock', 'water_heater', 'telescope']) { const B = range(type, 5, [{ thing: rope, part: 'rope', x: 0, z: 1, y0: -3, y1: 5 }]); for (const { name } of THINGS[type].parts) for (const p of spots(type, name)) { const h = B.seen(p); if (Math.abs(p.x) > 0.05 || !h || !B.aim.meant(h) || B.aim.small(h)) continue; n++; assert.equal(B.at(p).part, 'rope', `${type} ${name}`); } } assert.ok(n > 5, `${n}`);
});
