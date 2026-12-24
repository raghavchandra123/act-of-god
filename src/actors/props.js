import * as THREE from 'three';
import { wrapped } from './humanModel.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let kit = null;

function build() {
  const std = (color, roughness, metalness = 0, more = {}) => wrapped(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more })), M = {
    glass: std(0xdfeaf0, 0.05, 0, { transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }), wine: std(0xd9a441, 0.15, 0, { transparent: true, opacity: 0.85 }), paper: std(0xe9e4d6, 0.9), ember: std(0x331008, 0.9, 0, { emissive: 0xff5a14, emissiveIntensity: 4 }), leather: std(0x4a1712, 0.55), page: std(0xe6dcc2, 0.95), black: std(0x0b0b0d, 0.35), brass: std(0xb98a3c, 0.3, 1), steel: std(0x9a9da2, 0.35, 1), edge: std(0xd2d6db, 0.4, 0.2), gun: std(0x15161a, 0.38, 0.8), cloth: std(0xd8d3c4, 0.95, 0, { side: THREE.DoubleSide }), china: std(0xeceae4, 0.2), bottle: std(0x14301d, 0.12), food: std(0xb4552d, 0.6), wood: std(0xa8743d, 0.4), gild: std(0xc02026, 0.18, 0.3), copper: std(0xb0623a, 0.35, 0.9), blood: std(0x2a0204, 0.12, 0, { transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
  };
  const mesh = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, M[m]); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = m !== 'glass'; return o; }, group = (...a) => { const g = new THREE.Group(); g.add(...a); return g; }, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), lathe = (p, n = 20) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
  const blade = (O, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(O.map(p => new THREE.Vector2(...p))), { depth: thick, bevelEnabled: false, steps: 1 }).translate(0, 0, -thick / 2);
  const violin = () => { const O = [[0, 0], [0.078, 0.012], [0.100, 0.060], [0.088, 0.115], [0.056, 0.150], [0.054, 0.190], [0.076, 0.215], [0.082, 0.270], [0.056, 0.330], [0, 0.348]], S = new THREE.Shape(); S.moveTo(0, 0); S.splineThru([...O.slice(1), ...O.slice(1, -1).reverse().map(([x, y]) => [-x, y]), [0, 0]].map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(S, { depth: 0.024, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(0, -0.006, -0.110); };
  const page = box(0.125, 0.018, 0.185), tip = mesh(new THREE.SphereGeometry(0.0062, 8, 6), 'ember', 0, 0, 0.078);
  return {
    M, glass: group(mesh(lathe([[0.030, -0.085], [0.028, -0.082], [0.004, -0.078], [0.0035, -0.004], [0.012, 0.004], [0.026, 0.030], [0.029, 0.070], [0.025, 0.105]]), 'glass'), mesh(lathe([[0, 0.006], [0.012, 0.007], [0.0245, 0.031], [0.0272, 0.068], [0, 0.068]]), 'wine')),
    cigarette: group(mesh(cyl(0.0042, 0.0042, 0.075, 8), 'paper', 0, 0, 0.040, Math.PI / 2), tip),
    book: group(mesh(box(0.140, 0.006, 0.200), 'leather', -0.072, -0.012, 0, 0, 0, -0.22), mesh(box(0.140, 0.006, 0.200), 'leather', 0.072, -0.012, 0, 0, 0, 0.22), mesh(page, 'page', -0.066, 0, 0, 0, 0, -0.22), mesh(page, 'page', 0.066, 0, 0, 0, 0, 0.22)),
    handset: group(mesh(cyl(0.011, 0.011, 0.150, 10), 'black'), mesh(cyl(0.026, 0.021, 0.026, 14), 'black', 0.014, 0.080, 0, 0, 0, Math.PI / 2), mesh(cyl(0.026, 0.021, 0.026, 14), 'black', 0.014, -0.080, 0, 0, 0, Math.PI / 2)),
    spanner: group(mesh(box(0.016, 0.200, 0.008), 'steel', 0, 0.060, 0), mesh(new THREE.TorusGeometry(0.020, 0.0085, 6, 12, 4.6), 'steel', 0, 0.180, 0, 0, 0, 2.4)),
    cloth: group(mesh(new THREE.PlaneGeometry(0.20, 0.17, 6, 5), 'cloth')), canape: group(mesh(cyl(0.019, 0.017, 0.010, 10), 'page'), mesh(new THREE.SphereGeometry(0.014, 8, 6), 'food', 0, 0.010, 0)),
    plate: group(mesh(lathe([[0, 0], [0.060, 0.001], [0.085, 0.012], [0.084, 0.015], [0.058, 0.005], [0, 0.004]], 24), 'china'), mesh(new THREE.SphereGeometry(0.016, 8, 6), 'food', 0.020, 0.014, 0.010), mesh(new THREE.SphereGeometry(0.015, 8, 6), 'food', -0.022, 0.014, -0.012)),
    pistol: group(mesh(box(0.024, 0.034, 0.175), 'gun', 0, 0.042, 0.055), mesh(box(0.022, 0.095, 0.040), 'gun', 0, -0.012, -0.008, -0.20), mesh(new THREE.TorusGeometry(0.018, 0.003, 5, 10), 'gun', 0, 0.012, 0.034, 0, Math.PI / 2)),
    ladle: group(mesh(cyl(0.006, 0.006, 0.30, 8), 'steel', 0, -0.07, 0), mesh(new THREE.SphereGeometry(0.032, 12, 6, 0, 6.3, 1.57, 1.57), 'steel', 0, -0.21, 0.02)),
    lighter: group(mesh(box(0.016, 0.044, 0.010), 'brass'), mesh(new THREE.ConeGeometry(0.007, 0.030, 8), 'ember', 0, 0.040, 0)), bauble: group(mesh(new THREE.SphereGeometry(0.034, 16, 12), 'gild'), mesh(cyl(0.006, 0.006, 0.012, 8), 'steel', 0, 0.038, 0)),
    can: group(mesh(cyl(0.070, 0.080, 0.150, 20), 'copper', 0, -0.10, 0.03), mesh(cyl(0.008, 0.013, 0.22, 8), 'copper', 0, -0.05, 0.17, 0.95), mesh(new THREE.TorusGeometry(0.055, 0.007, 6, 16, 3.3), 'copper', 0, -0.03, 0.02, 0, Math.PI / 2)),
    pole: group(mesh(cyl(0.007, 0.005, 1.10, 8), 'steel', 0, -0.46, 0), mesh(cyl(0.015, 0.013, 0.12, 8), 'black'), mesh(cyl(0.045, 0.045, 0.006, 12), 'black', 0, -0.94, 0)),
    stool: group(mesh(cyl(0.185, 0.190, 0.065, 24), 'leather', 0, -0.032, 0), mesh(cyl(0.170, 0.160, 0.030, 24), 'black', 0, -0.080, 0), ...[0, 1, 2, 3].map(i => mesh(cyl(0.015, 0.011, 0.42, 8), 'black', Math.sin(i * 1.571 + 0.785) * 0.130, -0.300, Math.cos(i * 1.571 + 0.785) * 0.130))),
    bow: group(mesh(cyl(0.0035, 0.0045, 0.70, 6), 'wood', 0, 0.012, 0.28, Math.PI / 2), mesh(box(0.008, 0.0015, 0.66), 'paper', 0, -0.006, 0.28), mesh(box(0.012, 0.020, 0.030), 'black', 0, 0.002, -0.050)),
    violin: group(mesh(violin(), 'wood', 0, 0, 0), mesh(box(0.022, 0.012, 0.25), 'black', 0, 0.026, -0.115), mesh(box(0.016, 0.020, 0.125), 'wood', 0, 0.012, -0.055), mesh(new THREE.SphereGeometry(0.013, 10, 8), 'wood', 0, 0.012, 0.020)),
    glove: group(mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.043, 0.014, 0.052), 'cloth'), ...[-1.5, -0.5, 0.5, 1.5].map(i => mesh(cyl(0.0085, 0.0095, 0.085 - Math.abs(i) * 0.012, 6), 'cloth', i * 0.021, 0, 0.082, Math.PI / 2, 0, -i * 0.10)), mesh(cyl(0.0085, 0.010, 0.060, 6), 'cloth', 0.055, 0, 0.016, Math.PI / 2, 0, -0.85), mesh(cyl(0.030, 0.036, 0.16, 10).scale(1, 1, 0.35), 'cloth', 0, 0, -0.115, Math.PI / 2)),
    cue: group(mesh(cyl(0.0055, 0.014, 1.42, 10), 'wood', 0, 0, 0.30, Math.PI / 2)),
    spraycan: group(mesh(cyl(0.024, 0.024, 0.150, 16), 'gild', 0, -0.03, 0), mesh(lathe([[0.024, 0.045], [0.020, 0.056], [0.010, 0.060]], 16), 'steel'), mesh(cyl(0.009, 0.010, 0.014, 10), 'page', 0, 0.066, 0)),
    knife: group(mesh(blade([[-0.004, 0.055], [0.020, 0.062], [0.020, 0.120], [0.013, 0.205], [-0.004, 0.262]], 0.003), 'edge', 0, 0, 0, 0, -Math.PI / 2), mesh(box(0.018, 0.115, 0.024), 'black'), mesh(box(0.022, 0.012, 0.030), 'steel', 0, 0.056, 0)),
    sword: group(mesh(blade([[-0.015, 0.08], [0.015, 0.08], [0.011, 0.86], [0, 0.93], [-0.011, 0.86]], 0.006), 'edge', 0, 0, 0, 0, -Math.PI / 2), mesh(cyl(0.012, 0.012, 0.13, 10), 'leather'), mesh(box(0.026, 0.016, 0.19), 'brass', 0, 0.075, 0), mesh(new THREE.SphereGeometry(0.021, 12, 8), 'brass', 0, -0.080, 0)),
    bottle: group(mesh(lathe([[0.013, -0.055], [0.0135, 0.030], [0.017, 0.055], [0.036, 0.105], [0.038, 0.250], [0.032, 0.258], [0, 0.250]], 20), 'bottle'), mesh(lathe([[0.0385, 0.140], [0.0385, 0.215]], 20), 'paper'), mesh(cyl(0.0145, 0.0145, 0.018, 12), 'brass', 0, -0.050, 0)),
    razor: group(mesh(box(0.012, 0.115, 0.016), 'black', 0, -0.035, 0), mesh(cyl(0.006, 0.006, 0.014, 8), 'brass', 0, 0.026, 0, 0, 0, Math.PI / 2), mesh(box(0.003, 0.090, 0.020), 'edge', 0, 0.072, 0.003))
  };
}
export const buildProps = () => { kit = build(); kit.pole2 = kit.pole; };
export const PROPS = ['glass', 'cigarette', 'book', 'handset', 'spanner', 'cloth', 'canape', 'plate', 'pistol', 'cue', 'ladle', 'lighter', 'bauble', 'can', 'pole', 'pole2', 'spraycan', 'razor', 'stool', 'bow', 'violin'], WEAPONS = new Set(['knife', 'sword', 'razor', 'bottle']), LONG = new Set(['bauble', 'spanner', 'handset', 'ladle', 'lighter', 'pole', 'pole2', 'spraycan', 'razor', 'knife', 'sword', 'bottle']), FALLS = new Set(['glass', 'book', 'plate', 'spanner', 'handset', 'canape', 'cigarette', 'cue', 'ladle', 'lighter', 'bauble', 'can', 'pole', 'pole2', 'spraycan', 'razor', 'knife', 'sword', 'bottle', 'bow', 'violin']);
export const createProp = name => { const o = kit[name].clone(); if (name === 'cigarette') { o.children[1].material = kit.M.ember.clone(); o.ember = o.children[1].material; } return o; };
const pool = new THREE.CircleGeometry(1, 40); { const p = pool.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.10 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } pool.rotateX(-Math.PI / 2); }
export const createPool = () => { const m = new THREE.Mesh(pool, kit.M.blood); m.receiveShadow = true; m.scale.setScalar(0.001); return m; };

const a = V(), b = V(), c = V(), q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4();
export function grip(anim, side, out) { const h = `hand${side}`; a.copy(anim.r[`fing${side}`]).sub(anim.r[h]); b.set(side === 'L' ? -1 : 1, 0, 0).addScaledVector(a, -a.x * (side === 'L' ? -1 : 1) / a.lengthSq()).normalize(); return out.copy(a).multiplyScalar(0.92).addScaledVector(b, 0.030).applyQuaternion(anim.Q[h]).add(anim.P[h]); }
const YUP = V(0, 1, 0), wide = V(), far = V(), near = V(), turn = new THREE.Matrix4(), base = new THREE.Matrix4();
const frame = (out, axis) => { near.copy(axis).normalize(); wide.set(1, 0, 0); if (Math.abs(near.x) > 0.8) wide.set(0, 0, 1); far.crossVectors(wide, near).normalize(); wide.crossVectors(near, far); return out.makeBasis(wide, near, far); };
export const aimed = (out, axis, way) => out.setFromRotationMatrix(frame(turn, way).multiply(frame(base, axis).transpose()));
const HILTS = { champagne_bottle: [0, 0.105, 0, 0, -1, 0], candelabra: [0, -0.23, 0, 0, 1, 0], absinthe_drip: [0, -0.06, 0, 0, 1, 0], desk_lamp: [0.10, -0.12, 0, 0, 1, 0] };
export function hilt(t) {
  const h = HILTS[t.type], [x, y, z] = t.def.size; if (h) return { at: V(h[0], h[1], h[2]), axis: V(h[3], h[4], h[5]), long: h[4] < 0 ? h[1] + y / 2 : y / 2 - h[1] };
  if (y >= Math.max(x, z) * 0.9) return { at: V(0, y * 0.32, 0), axis: V(0, -1, 0), long: y * 0.82 }; const side = x >= z; return { at: side ? V(-x * 0.40, 0, 0) : V(0, 0, -z * 0.40), axis: side ? V(1, 0, 0) : V(0, 0, 1), long: Math.max(x, z) * 0.9 };
}
export const LENGTH = { knife: 0.262, sword: 0.93, razor: 0.117, bottle: 0.25 };
export function place(o, name, anim, side) {
  if (name === 'stool') { o.position.set(anim.P.hips.x, anim.ctx.seat, anim.P.hips.z); return; } const p = grip(anim, side, o.position), k = anim.cur;
  if (anim.point && WEAPONS.has(name)) aimed(o.quaternion, YUP, anim.point);
  else if (name === 'glass') { p.y += 0.045; o.quaternion.setFromEuler(e.set(-1.05 * k.tipG, 0, 0)); }
  else if (name === 'plate') { p.y += 0.022; o.quaternion.identity(); }
  else if (name === 'canape') { p.addScaledVector(a.set(0, 0, 1).applyQuaternion(anim.Q[`hand${side}`]), 0.012); o.quaternion.identity(); }
  else if (name === 'cigarette') { a.copy(anim.r[`fing${side}`]).sub(anim.r[`hand${side}`]).multiplyScalar(1.42).applyQuaternion(anim.Q[`hand${side}`]).add(anim.P[`hand${side}`]); p.copy(a); o.quaternion.copy(anim.Q.chest).multiply(q.setFromEuler(e.set(-0.15, side === 'R' ? -0.35 : 0.35, 0))); if (o.ember) o.ember.emissiveIntensity = 2.5 + 10 * k.drag; }
  else if (name === 'book') { grip(anim, 'L', c).add(p).multiplyScalar(0.5); p.copy(c); p.y += 0.02; o.quaternion.copy(anim.Q.chest).multiply(q.setFromEuler(e.set(0.62, 0, 0))); }
  else if (name === 'bow') { const at = anim.out.string; if (at) c.set(at[0], at[1], at[2]); else grip(anim, 'L', c).add(a.copy(anim.P.neck).sub(c).multiplyScalar(0.55)); a.subVectors(c, p).normalize(); o.quaternion.setFromUnitVectors(b.set(0, 0, 1), a); }
  else if (name === 'violin') { a.set(0.075, 1.425, 0.060).sub(anim.r.chest).applyQuaternion(anim.Q.chest).add(anim.P.chest); b.subVectors(p, a).normalize(); c.set(0.25, 1, 0.1).applyQuaternion(anim.Q.chest); a.crossVectors(c, b).normalize(); c.crossVectors(b, a); o.quaternion.setFromRotationMatrix(m.makeBasis(a, c, b)); }
  else if (name === 'handset') { p.set(side === 'L' ? 0.083 : -0.083, 0.068, 0.034).multiplyScalar(1.09).applyQuaternion(anim.Q.head).add(anim.P.head); o.quaternion.copy(anim.Q.head).multiply(q.setFromEuler(e.set(-0.62, 0, side === 'R' ? -0.22 : 0.22))); if (side === 'L') o.scale.x = -1; }
  else if (name === 'pistol') { o.quaternion.copy(anim.Q.chest); p.y += 0.012; }
  else if (name === 'ladle') o.quaternion.setFromEuler(e.set(-0.25, 0, 0.12));
  else if (['lighter', 'bauble'].includes(name)) { p.y += name === 'lighter' ? 0.03 : -0.03; o.quaternion.identity(); }
  else if (name === 'spraycan') { p.y += 0.01; o.quaternion.setFromEuler(e.set(-0.2, 0, -0.35)); }
  else if (name === 'can') { p.y -= 0.01; o.quaternion.setFromEuler(e.set(0.45, 0, 0)); }
  else if (name.startsWith('pole')) o.quaternion.setFromEuler(e.set(0.55, 0, side === 'R' ? 0.10 : -0.10));
  else if (name === 'cloth') { o.quaternion.copy(anim.Q.chest); p.z += 0.018; }
  else if (name === 'cue') { grip(anim, 'L', c); a.subVectors(c, p).normalize(); o.quaternion.setFromUnitVectors(b.set(0, 0, 1), a); }
  else { a.copy(anim.r[`fing${side}`]).sub(anim.r[`hand${side}`]).normalize().applyQuaternion(anim.Q[`hand${side}`]); b.set(0, 0, 1).applyQuaternion(anim.Q[`hand${side}`]); c.crossVectors(a, b).normalize(); b.crossVectors(c, a); o.quaternion.setFromRotationMatrix(m.makeBasis(a, b, c)); }
}
