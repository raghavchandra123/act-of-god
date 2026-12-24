import * as THREE from 'three';
import { INDEX } from '../light.js';
import { BASINS } from '../../sim/dunk.js';

// The outline of the water in each basin, in metres: square ones have rounded corners (r), the others are ovals (e, 1 is an ellipse).
export const SHEETS = { bathtub: { x: 0.735, z: 0.30, e: 0.86 }, hot_tub: { x: 1.02, z: 0.85, r: 0.27 }, plunge_pool: { x: 1.21, z: 0.59, r: 0.1 }, stock_pot: { x: 0.2, z: 0.2, e: 1 }, mud_bath: { x: 0.878, z: 0.378, e: 0.8 }, flotation_tank: { x: 1.057, z: 0.557, e: 0.72 } };
const ROUND = 64, RINGS = 6, GROWS = 0.7, MELTS = 2.5, RISE = 0.035, SWELLS = 0.05, APART = 0.1, hash = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

export function outline({ x, z, r, e }) {
  return Array.from({ length: ROUND }, (_, i) => {
    const a = i / ROUND * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); if (e) return [Math.sign(s) * Math.abs(s) ** e * x, Math.sign(c) * Math.abs(c) ** e * z];
    const q = i % (ROUND / 4) / (ROUND / 4 - 1) * Math.PI / 2, k = Math.floor(i / (ROUND / 4)), b = k * Math.PI / 2 + q, sx = k < 2 ? 1 : -1, sz = k === 0 || k === 3 ? 1 : -1; return [sx * (x - r) + Math.sin(b) * r, sz * (z - r) + Math.cos(b) * r];
  });
}

// Points at even distances along the rim.
export function along(rim, n) {
  const next = i => rim[(i + 1) % rim.length], long = rim.map((p, i) => Math.hypot(next(i)[0] - p[0], next(i)[1] - p[1])), whole = long.reduce((a, b) => a + b), out = []; let i = 0, done = 0;
  for (let k = 0; k < n; k++) { const want = whole * k / n; while (done + long[i] < want) done += long[i++]; const f = (want - done) / (long[i] || 1); out.push([rim[i][0] + (next(i)[0] - rim[i][0]) * f, rim[i][1] + (next(i)[1] - rim[i][1]) * f]); } return out;
}

function sheet(type) {
  const rim = outline(SHEETS[type]), at = [0, RISE, 0], deep = [1, 0], index = [], bump = (i, j) => (j === RINGS ? 0 : 0.006 * Math.sin(i * 5.3 + j * 2.1) * Math.cos(i * 1.9 - j * 4.7));
  for (let j = 1; j <= RINGS; j++) for (let i = 0; i < ROUND; i++) { const k = j / RINGS; at.push(rim[i][0] * k, RISE * (1 - k ** 4) + bump(i, j), rim[i][1] * k); deep.push(1 - k, 0); }
  for (let i = 0; i < ROUND; i++) { const n = (i + 1) % ROUND; index.push(0, 1 + i, 1 + n); for (let j = 0; j < RINGS - 1; j++) { const a = 1 + j * ROUND + i, b = 1 + j * ROUND + n; index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND); } }
  // From the ridge the sheet itself is seen nearly edge-on; what tells that it is ice are the crystals standing up along its rim.
  const big = Math.min(1, 0.45 + SHEETS[type].z * 0.7), many = Math.max(16, Math.round(4 * (SHEETS[type].x + SHEETS[type].z) / APART)); for (const [i, [px, pz]] of along(rim, many).entries()) {
    const k = 0.97 - 0.13 * hash(i, 2), n = Math.hypot(px, pz), x = px * k, z = pz * k, h = (0.05 + 0.17 * hash(i, 3) ** 1.6) * big, r = h * (0.20 + 0.12 * hash(i, 4)), out = h * (0.7 * hash(i, 5) - 0.35), side = h * (hash(i, 6) - 0.5) * 0.8, tip = [x + px / n * out - pz / n * side, h, z + pz / n * out + px / n * side];
    for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + hash(i, 7) * 3, b = a + Math.PI / 2, m = at.length / 3; at.push(x + Math.sin(a) * r, 0, z + Math.cos(a) * r, x + Math.sin(b) * r, 0, z + Math.cos(b) * r, ...tip); deep.push(0, 0.15, 0, 0.15, 0, 1); index.push(m, m + 1, m + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(deep, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}

const FROST = /* glsl */`
{ vec4 n1=texture2D(uNoise,vWP.xz*.42+uSd), n2=texture2D(uNoise,vWP.xz*1.7-uSd); if(vIn>uK*1.35+(n2.r-.5)*.3-.12) discard; float crack=pow(clamp(1.-abs(fract(n1.r*3.4+n1.g*.6)-.5)*2.,0.,1.),22.), frost=clamp(.30+.45*smoothstep(.4,.7,n1.g)+.55*(1.-smoothstep(0.,.22,vIn)),0.,1.);
 diffuseColor.rgb=mix(mix(vec3(.16,.44,.64),vec3(.80,.91,.98),frost),vec3(.97),crack*.85); if(vUp>0.) diffuseColor.rgb=mix(vec3(.13,.42,.64),vec3(.74,.91,1.),vUp*vUp); }`;

export class Ice {
  constructor(scene, { noise, lighting, envs }) { this.scene = scene; this.noise = noise; this.lighting = lighting; this.envs = envs; this.shapes = new Map(); this.shown = new Map(); }
  lay(type, room, seed) {
    if (!this.shapes.has(type)) this.shapes.set(type, sheet(type)); const m = this.lighting.wrap(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, envMap: room.outdoors ? this.envs.night : this.envs.inside }), { room: INDEX[room.id] }), u = { uNoise: { value: this.noise }, uK: { value: 0 }, uSd: { value: seed * 0.377 % 7 } }, was = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vIn, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn=uv.x; vUp=uv.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIn, vUp; uniform sampler2D uNoise; uniform float uK, uSd;').replace('#include <map_fragment>', FROST); };
    m.customProgramCacheKey = () => `${key}|ice`; const mesh = new THREE.Mesh(this.shapes.get(type), m); mesh.receiveShadow = true; this.scene.add(mesh); return { mesh, u, k: 0 };
  }
  step(things, dt) {
    for (const t of things) if (t.set?.kind === 'frosted' && !this.shown.has(t.id)) this.shown.set(t.id, { thing: t, ...this.lay(t.type, t.room, t.id) });
    for (const [id, v] of this.shown) {
      const { thing: t, mesh } = v, on = t.set?.kind === 'frosted' && !t.gone; v.k = on ? Math.min(1, v.k + dt / GROWS) : v.k - dt / MELTS; if (v.k <= 0 || t.gone) { this.lift(v); this.shown.delete(id); continue; }
      const B = BASINS[t.type], c = Math.cos(t.yaw), s = Math.sin(t.yaw); v.u.uK.value = v.k; mesh.position.set(t.pos.x + s * B.off, t.pos.y - t.half.y + B.level + SWELLS, t.pos.z + c * B.off); mesh.rotation.y = t.yaw; mesh.scale.y = 0.15 + 0.85 * v.k;
    }
  }
  lift({ mesh }) { this.scene.remove(mesh); mesh.material.dispose(); }
  clear() { for (const v of this.shown.values()) this.lift(v); this.shown.clear(); }
  warm(room, at) { const v = this.lay('stock_pot', room, 0); v.u.uK.value = 1; v.mesh.position.copy(at); v.mesh.scale.setScalar(0.01); v.mesh.frustumCulled = false; this.shown.set('warm', { ...v, thing: { gone: true } }); }
}
