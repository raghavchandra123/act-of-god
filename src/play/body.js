import * as THREE from 'three';
import { hatOf } from '../sim/worn.js';
import { holding } from '../sim/uses.js';

const HAT = { toque: 9, beanie: 5 }, SKULL = { y: 0.11, r: 0.095 }, LEG = [0.088, 0.066, 0.054], FOOT = 0.05, plans = new WeakMap(), poses = new WeakMap(), boxes = new Map();
const m = new THREE.Matrix4(), inverse = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3(), near = new THREE.Vector3(), plain = new THREE.Ray(), local = new THREE.Ray(), reach = new THREE.Raycaster(), hits = [], ease = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const called = n => n && (n === 'pole2' ? 'pole' : n);

function plan(g) {
  let q = plans.get(g); if (q) return q; const I = g.index.array, A = g.attributes, ids = new Map(), tris = []; for (const [from, n] of g.userData.tiny) for (let i = from; i < from + n; i++) { const k = I[i]; if (!ids.has(k)) ids.set(k, ids.size); tris.push(ids.get(k)); }
  const n = ids.size; q = { n, tris: Uint16Array.from(tris), P: new Float32Array(n * 3), J: new Uint8Array(n * 4), W: new Float32Array(n * 4), region: new Uint8Array(n), drapes: new Uint8Array(n), bone: new Uint8Array(n) };
  for (const [k, i] of ids) { let top = 0; for (let e = 0; e < 3; e++) q.P[i * 3 + e] = A.position.getComponent(k, e); for (let e = 0; e < 4; e++) { q.J[i * 4 + e] = A.skinIndex.getComponent(k, e); const w = (q.W[i * 4 + e] = A.skinWeight.getComponent(k, e)); if (w > q.W[i * 4 + top]) top = e; } q.bone[i] = q.J[i * 4 + top]; q.region[i] = A.region.getX(k); q.drapes[i] = A.region.getZ(k) > 127; }
  plans.set(g, q); return q;
}

function drape(V, i, y, legs, wide) {
  const soft = ease((0.98 - y) / 0.12); if (!soft) return;
  for (const k of [0, 1, 3, 4]) { const A = legs[k], B = legs[k + 1], bx = B.x - A.x, by = B.y - A.y, bz = B.z - A.z; let x = V[i] - A.x, u = V[i + 1] - A.y, z = V[i + 2] - A.z; const h = Math.min(1, Math.max(0, (x * bx + u * by + z * bz) / Math.max(bx * bx + by * by + bz * bz, 1e-6))), upper = k === 0 || k === 3, r = wide * (upper ? LEG[0] + (LEG[1] - LEG[0]) * h : LEG[1] + (LEG[2] - LEG[1]) * h); x -= bx * h; u -= by * h; z -= bz * h; const push = Math.max(0, r - Math.hypot(x, u, z)) * soft, l = Math.hypot(x, u * 0.25, z) || 1; V[i] += x / l * push; V[i + 1] += u * 0.25 / l * push; V[i + 2] += z / l * push; }
}

function pose(human) {
  const { mesh, bones, root } = human, g = mesh.geometry, L = mesh.skeleton; root.updateWorldMatrix(true, true); const key = [g.id, ...[root, bones.hips, bones.head, bones.handL, bones.handR, bones.footL, bones.footR, bones.shinL].flatMap(q => [q.matrixWorld.elements[12], q.matrixWorld.elements[13], q.matrixWorld.elements[14]]), ...human.veil.value]; let s = poses.get(human); if (s && s.key.every((k, i) => k === key[i])) return s;
  const q = plan(g), { n, P, J, W } = q, M = new Float32Array(L.bones.length * 12), V = s?.V.length === n * 3 ? s.V : new Float32Array(n * 3), inv = mesh.matrixWorld.clone().invert(), wide = human.opts.outfit === 'gown' ? 1 : 1.24, under = human.veil.value;
  L.bones.forEach((bone, i) => { const e = m.multiplyMatrices(inv, bone.matrixWorld).multiply(L.boneInverses[i]).elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) M[i * 12 + r * 4 + k] = e[k * 4 + r]; });
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let X = 0, Y = 0, Z = 0; for (let e = 0; e < 4; e++) { const w = W[i * 4 + e]; if (!w) continue; const j = J[i * 4 + e] * 12; X += w * (M[j] * x + M[j + 1] * y + M[j + 2] * z + M[j + 3]); Y += w * (M[j + 4] * x + M[j + 5] * y + M[j + 6] * z + M[j + 7]); Z += w * (M[j + 8] * x + M[j + 9] * y + M[j + 10] * z + M[j + 11]); } V[i * 3] = X; V[i * 3 + 1] = Y; V[i * 3 + 2] = Z; if (q.drapes[i]) drape(V, i * 3, y, human.legs, wide); if (under.z < 5) V[i * 3 + 1] += Math.min(0, under.w - V[i * 3 + 1]) * ease((V[i * 3] * under.x + V[i * 3 + 2] * under.y - under.z) / 0.1); }
  s = { key, plan: q, V, inv, bounds: new THREE.Box3().setFromArray(V) }; poses.set(human, s); return s;
}

function skin(s, human, bare) {
  const { plan: q, V } = s, T = q.tris, low = human.water.value, head = human.mesh.skeleton.bones.indexOf(human.bones.head); let best = Infinity, corner = -1;
  for (let i = 0; i < T.length; i += 3) {
    const A = T[i] * 3, B = T[i + 1] * 3, C = T[i + 2] * 3, x = V[A], y = V[A + 1], z = V[A + 2], ex = V[B] - x, ey = V[B + 1] - y, ez = V[B + 2] - z, fx = V[C] - x, fy = V[C + 1] - y, fz = V[C + 2] - z, px = d.y * fz - d.z * fy, py = d.z * fx - d.x * fz, pz = d.x * fy - d.y * fx, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-12) continue;
    const sx = o.x - x, sy = o.y - y, sz = o.z - z, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, w = (d.x * qx + d.y * qy + d.z * qz) / det; if (w < 0 || u + w > 1) continue; const t = (fx * qx + fy * qy + fz * qz) / det; if (t <= 0 || t >= best || o.y + d.y * t < low) continue;
    const k = u >= w && u >= 1 - u - w ? T[i + 1] : w >= 1 - u - w ? T[i + 2] : T[i]; if (bare && q.region[k] === bare && q.bone[k] === head) continue; best = t; corner = k;
  } return corner < 0 ? null : { t: best, corner };
}

const spot = (s, bone, to) => to.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(s.inv);
const passes = (from, to, r0, r1) => { const q = plain.distanceSqToSegment(from, to, at, near), k = near.distanceTo(from) / (from.distanceTo(to) || 1), r = r0 + (r1 - r0) * k; return q < r * r; };

function beneath(s, { bones: B }) {
  for (const n of ['L', 'R']) if (passes(spot(s, B[`foot${n}`], a), spot(s, B[`toe${n}`], b), FOOT, FOOT)) return 'heel';
  for (const n of ['L', 'R']) { spot(s, B[`thigh${n}`], a); spot(s, B[`shin${n}`], b); spot(s, B[`foot${n}`], c); if (passes(a, b, LEG[0], LEG[1]) || passes(b, c, LEG[1], LEG[2])) return 'body'; } return 'hem';
}

function box(name, prop) { let q = boxes.get(name); if (!q) { const copy = prop.clone(); copy.position.set(0, 0, 0); copy.quaternion.identity(); copy.scale.setScalar(1); boxes.set(name, q = new THREE.Box3().setFromObject(copy).expandByScalar(0.014)); } return q; }

function close(ray, actor) { const out = []; for (const name of actor.held) { const g = actor.props[name]; if (!g?.visible || name === 'stool') continue; local.copy(ray).applyMatrix4(inverse.copy(g.matrixWorld).invert()); if (local.intersectBox(box(name, g), at)) out.push({ name, g, far: g.localToWorld(at).distanceTo(ray.origin) }); } return out; }

export const zoneOf = h => h.what ?? (h.zone === 'hand' && !holding(h.person) ? 'body' : h.zone);

export function struck(ray, actor) {
  const { human, person } = actor, s = pose(human), out = actor.anim.out, wears = HAT[human.opts.hat]; o.copy(ray.origin).applyMatrix4(s.inv); d.copy(ray.direction).applyMatrix3(new THREE.Matrix3().setFromMatrix4(s.inv)); plain.origin.copy(o); plain.direction.copy(d).normalize(); const on = plain.intersectsBox(s.bounds) ? skin(s, human, person.hatless ? wears : 0) : null; let best = null;
  if (on) {
    const { region, bone, drapes } = s.plan, k = on.corner, name = human.mesh.skeleton.bones[bone[k]], part = Object.keys(human.bones).find(n => human.bones[n] === name); let zone = 'body', what = null;
    if (/^(hand|fing)/.test(part)) { const held = part.endsWith('L') ? out.propL : out.prop; zone = 'hand'; if (actor.held.has(held)) what = called(held); } else if (/^(foot|toe)/.test(part)) zone = 'heel'; else if (part === 'head' && region[k] === wears && hatOf(person)) { human.bones.head.localToWorld(a.set(0, SKULL.y, 0)).applyMatrix4(s.inv); if (plain.distanceSqToPoint(a) > SKULL.r ** 2) zone = 'hat'; } else if (drapes[k] && human.opts.outfit === 'gown' && part !== 'hips') zone = beneath(s, human);
    best = { distance: on.t, zone, what };
  }
  for (const { name, g } of close(ray, actor)) { reach.ray.copy(ray); hits.length = 0; const far = reach.intersectObject(g, true, hits)[0]?.distance; if (far === undefined || best && far >= best.distance + 0.02) continue; best = { distance: best ? Math.min(far, best.distance) : far, zone: 'carried', what: called(name) }; } return best;
}

export function brushed(ray, actor) { let best = null; for (const { name, far } of close(ray, actor)) if (!best || far < best.distance) best = { distance: far, zone: 'carried', what: called(name) }; return best; }
