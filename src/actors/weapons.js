import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), at = (g, surface, x = 0, y = 0, z = 0) => [g.translate(x, y, z), surface], box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), lathe = (p, n = 20) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
const blade = (O, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(O.map(p => new THREE.Vector2(...p))), { depth: thick, bevelEnabled: false, steps: 1 }).translate(0, 0, -thick / 2).rotateY(-Math.PI / 2);
// The fist closes at the origin and the point goes up; FLAT lays that on its side, STOOD puts the bottle on its foot.
const SHAPES = {
  knife: () => [at(blade([[-0.004, 0.055], [0.020, 0.062], [0.020, 0.120], [0.013, 0.205], [-0.004, 0.262]], 0.003), 'edge'), at(box(0.018, 0.115, 0.024), 'black'), at(box(0.022, 0.012, 0.030), 'steel', 0, 0.056)],
  sword: () => [at(blade([[-0.015, 0.08], [0.015, 0.08], [0.011, 0.86], [0, 0.93], [-0.011, 0.86]], 0.006), 'edge'), at(cyl(0.012, 0.012, 0.13, 10), 'leather'), at(box(0.026, 0.016, 0.19), 'brass', 0, 0.075), at(new THREE.SphereGeometry(0.021, 12, 8), 'brass', 0, -0.080)],
  razor: () => [at(box(0.012, 0.115, 0.016), 'black', 0, -0.035), at(cyl(0.006, 0.006, 0.014, 8).rotateZ(Math.PI / 2), 'brass', 0, 0.026), at(box(0.003, 0.090, 0.020), 'edge', 0, 0.072, 0.003)],
  bottle: () => [at(lathe([[0.013, -0.055], [0.0135, 0.030], [0.017, 0.055], [0.036, 0.105], [0.038, 0.250], [0.032, 0.258], [0, 0.250]]), 'bottle'), at(lathe([[0.0385, 0.140], [0.0385, 0.215]]), 'paper'), at(cyl(0.0145, 0.0145, 0.018), 'brass', 0, -0.050)]
}, FLAT = new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)), STOOD = new THREE.Matrix4().makeRotationX(Math.PI), PART = { knife: 'blade', sword: 'blade', razor: 'blade', bottle: 'glass' };

const made = Object.fromEntries(Object.entries(SHAPES).map(([name, shape]) => {
  const M = name === 'bottle' ? STOOD : FLAT, of = shape().map(([g, surface]) => [(g.index ? g.toNonIndexed() : g).applyMatrix4(M), surface]), b = new THREE.Box3(); for (const [g] of of) b.expandByObject(new THREE.Mesh(g)); const c = b.getCenter(V(0, 0, 0)), axis = V(0, 1, 0).transformDirection(M), size = b.getSize(V(0, 0, 0)); for (const [g] of of) g.translate(-c.x, -c.y, -c.z);
  const hand = c.clone().negate(), tip = Math.max(size.x, size.y, size.z) / 2 - hand.dot(axis); return [name, { of, hilt: { at: hand, axis, side: V(1, 0, 0).transformDirection(M), long: tip } }];
}));
export const HILT = Object.fromEntries(Object.entries(made).map(([name, { hilt }]) => [name, hilt]));

export const EDGE = ['edge', 0.64, 0.67, 0.71, 0.4, 0.2];
export function weapons(surfaces) {
  return Object.fromEntries(Object.entries(made).map(([name, { of }]) => {
    const n = of.reduce((s, [g]) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Int8Array(n * 4), S = new Uint8Array(n * 4), g = new THREE.BufferGeometry(); let v = 0;
    for (const [q, surface] of of) { const { position: p, normal: m } = q.attributes, id = surfaces.findIndex(s => s[0] === surface); P.set(p.array, v * 3); for (let i = 0; i < p.count; i++, v++) { N[v * 4] = Math.round(m.getX(i) * 127); N[v * 4 + 1] = Math.round(m.getY(i) * 127); N[v * 4 + 2] = Math.round(m.getZ(i) * 127); S[v * 4] = id; S[v * 4 + 2] = 255; } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('surf', new THREE.BufferAttribute(S, 4)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from({ length: n }, (_, i) => i), 1)); g.addGroup(0, n, 0); g.computeBoundingSphere(); g.computeBoundingBox(); return [name, { geometry: g, parts: [PART[name]], bulk: [1], surfaces }];
  }));
}
