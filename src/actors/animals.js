import * as THREE from 'three';
import { loadPack } from '../world/pack.js';
import { height } from '../world/landscape.js';
import { INDEX } from '../world/light.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), TAU = Math.PI * 2, X = V(1), LEGS = ['HL', 'HR', 'FL', 'FR'], hidden = 0.001;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (k, dt) => 1 - Math.exp(-k * dt), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const v1 = V(), v2 = V(), v3 = V(), q1 = Q(), q2 = Q(), e1 = new THREE.Euler(), lead = V(), limb = V(), Qi = [Q(), Q(), Q(), Q()], body = { hips: { p: V(), q: Q() }, spine: { p: V(), q: Q() }, chest: { p: V(), q: Q() } };
const kinds = {}, shared = { wrap: m => m, noise: null };
export const BUDGET = { dog: 8000, horse: 8000, goat: 8000, crow: 1500, eagle: 3000, eel: 1000 };
export const triangles = kind => (kinds[kind] ?? eelKind()).geometry.index.count / 3;

const LOOK = {
  dog: { base: [0.300, 0.105, 0.030], white: [0.70, 0.64, 0.54], dark: [0.020, 0.013, 0.010], hair: [0.300, 0.105, 0.030], horn: [0.03, 0.025, 0.02], strap: [0.24, 0.012, 0.012], shag: 1, rag: 0.040, rough: 0.88 },
  horse: { base: [0.330, 0.125, 0.036], white: [0.74, 0.67, 0.56], dark: [0.040, 0.026, 0.021], hair: [0.640, 0.470, 0.270], horn: [0.085, 0.060, 0.042], strap: [0.020, 0.011, 0.008], shag: 0.22, rag: 0.012, rough: 0.58 },
  goat: { base: [0.430, 0.225, 0.095], white: [0.62, 0.54, 0.43], dark: [0.020, 0.014, 0.011], hair: [0.430, 0.225, 0.095], horn: [0.120, 0.090, 0.062], strap: [0.070, 0.028, 0.012], shag: 1, rag: 0.022, rough: 0.86 },
  crow: { base: [0.010, 0.011, 0.015], white: [0.03, 0.03, 0.035], dark: [0.006, 0.006, 0.008], hair: [0, 0, 0], horn: [0.014, 0.013, 0.013], strap: [0, 0, 0], shag: 0.4, rag: 0.004, rough: 0.46, sheen: [0.05, 0.09, 0.22] },
  eagle: { base: [0.155, 0.084, 0.036], white: [0.520, 0.300, 0.105], dark: [0.02, 0.014, 0.01], hair: [0, 0, 0], horn: [0.380, 0.230, 0.040], strap: [0.090, 0.036, 0.014], shag: 0.6, rag: 0.030, rough: 0.70, sheen: [0.05, 0.035, 0.02] },
  eel: { base: [0.050, 0.030, 0.014], white: [0.420, 0.150, 0.030], dark: [0.010, 0.008, 0.006], hair: [0, 0, 0], horn: [0, 0, 0], strap: [0, 0, 0], shag: 0, rag: 0.030, rough: 0.16 }
};

export function registerAnimals(head, attrs) {
  for (const [name, item] of Object.entries(head.items)) {
    const [v0, vn] = item.v, [t0, tn] = item.t, g = new THREE.BufferGeometry(), put = (key, to, size, unit) => g.setAttribute(to, new THREE.BufferAttribute(attrs[key].slice(v0 * size, (v0 + vn) * size), size, unit));
    put('P', 'position', 3, false); put('N', 'normal', 4, true); put('F', 'fur', 4, true); put('J', 'skinIndex', 4, false); put('W', 'skinWeight', 4, true); put('M', 'mark', 4, true); g.setIndex(new THREE.BufferAttribute(attrs.T.slice(t0 * 3, (t0 + tn) * 3), 1)); kinds[name] = { ...item, geometry: g, size: Math.max(...item.hi.map((h, i) => h - item.lo[i])) };
  }
}
export async function loadAnimals({ noise, wrap: to, base = './animals' }) { shared.wrap = to ?? (m => m); shared.noise = noise; const { head, attrs } = await loadPack(base); registerAnimals(head, attrs); }

function eelKind() {
  if (kinds.eel) return kinds.eel; const R = 26, S = 9, L = 1.04, P = [], N = [], F = [], J = [], W = [], M = [], T = [], ring = i => { const t = i / R; return 0.043 * Math.min(1, 0.38 + 1.5 * Math.sqrt(Math.min(1, t * 9)) * 0.42) * (1 - 0.94 * ss(0.42, 1, t) ** 1.25); }, put = (p, n, belly, id, s) => { const z = clamp(s, 0, 1) * 12.999, a = Math.min(12, Math.floor(z)); P.push(...p); N.push(...n); F.push(0, 0, -127, 0); J.push(a, Math.min(13, a + 1), 0, 0); const w = Math.round((z - a) * 255); W.push(255 - w, w, 0, 0); M.push(id, belly, 0, 255); };
  for (let i = 0; i <= R; i++) for (let k = 0; k < S; k++) { const a = k / S * TAU, r = ring(i), s = i / R; put([Math.sin(a) * r * 0.86, Math.cos(a) * r, L * (0.5 - s)], [Math.sin(a) * 127, Math.cos(a) * 127, 0], clamp(Math.round(127 - Math.cos(a) * 120 - 40), 0, 255), 9, s); }
  for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S; T.push(a, a + S, b, b, a + S, b + S); }
  for (const end of [0, R]) { const c = P.length / 3, s = end / R; put([0, end ? 0 : -0.004, L * (0.5 - s) + (end ? -0.02 : 0.022)], [0, 0, end ? -127 : 127], 90, 9, s); for (let k = 0; k < S; k++) { const a = end * S + k, b = end * S + (k + 1) % S; T.push(...(end ? [c, b, a] : [c, a, b])); } }
  for (const side of [1, -1]) { const from = P.length / 3, first = side > 0 ? 6 : 10; for (let i = first; i <= R; i++) { const s = i / R, r = ring(i), z = L * (0.5 - s), tall = r + 0.017 * ss(first, first + 5, i) + 0.004; put([0, side * r * 0.9, z], [127, 0, 0], side > 0 ? 60 : 150, 9, s); put([0, side * tall, z], [127, 0, 0], side > 0 ? 40 : 170, 9, s); } for (let i = 0; i < R - first; i++) { const a = from + i * 2; T.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  for (const side of [1, -1]) { const c = P.length / 3, at = [side * 0.0255, 0.0135, L * 0.5 - 0.030], r = 0.0062; for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) put(at.map((v, i) => v + d[i] * r), d.map(v => v * 127), 0, 2, 0.03); for (const [a, b, e] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) T.push(c + a, c + b, c + e); }
  const g = new THREE.BufferGeometry(), set = (to, A, size, unit) => g.setAttribute(to, new THREE.BufferAttribute(A, size, unit)); set('position', new Float32Array(P), 3, false); set('normal', new Int8Array(N), 3, true); set('fur', new Int8Array(F), 4, true); set('skinIndex', new Uint8Array(J), 4, false); set('skinWeight', new Uint8Array(W), 4, true); set('mark', new Uint8Array(M), 4, true); g.setIndex(T);
  return (kinds.eel = { geometry: g, size: 1.2, length: L, bones: Array.from({ length: 14 }, (_, i) => ({ name: `b${i}`, parent: null, pos: [0, 0, L * (0.5 - i / 13)] })), toes: {} });
}

function coat(kind, uniforms, tint) {
  const look = LOOK[kind], c = (k, m = 1) => ({ value: new THREE.Color(...(look[k] ?? [0, 0, 0]).map(v => v * m)) }), mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, { uNoise: { value: shared.noise }, cBase: c('base', tint), cWhite: c('white'), cDark: c('dark'), cHair: c('hair', 0.5 + tint * 0.5), cHorn: c('horn'), cStrap: c('strap'), cSheen: c('sheen'), uFur: { value: new THREE.Vector3(look.shag, look.rag, look.rough) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fur, mark; uniform vec3 uSway; varying vec4 vF, vM; varying vec3 vB, vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fur; vM=vec4(mark.x*255.,mark.yzw); vB=position; vBN=normal;').replace('#include <project_vertex>', 'if(vM.x<4.5) transformed+=uSway*fur.w*fur.w;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise; uniform vec3 cBase,cWhite,cDark,cHair,cHorn,cStrap,cSheen,uFur; uniform float uShock; varying vec4 vF, vM; varying vec3 vB, vBN; float furR=.8, furM=0., furH=0., furS=.3;
      vec4 tr(vec3 p, vec3 w){ return texture2D(uNoise,p.zy)*w.x+texture2D(uNoise,p.xz)*w.y+texture2D(uNoise,p.xy)*w.z; }`)
      .replace('#include <map_fragment>', `
      float id=floor(vM.x+.5), shag=uFur.x; vec3 w3=pow(abs(vBN),vec3(4.)); w3/=max(w3.x+w3.y+w3.z,1e-5); vec3 fl=normalize(vF.xyz+vec3(0.,0.,-1e-4)), col; vec4 big=tr(vB*2.3,w3); float hair=0., fine=0.;
      for(int i=-3;i<=3;i++){ hair+=tr(vB*1.45+fl*(float(i)*.0125),w3).a; fine+=tr(vB*4.3+fl*(float(i)*.0125)+.37,w3).a; } hair=smoothstep(.34,.66,hair/7.); fine=smoothstep(.32,.68,fine/7.); float sure=smoothstep(.25,.75,length(vF.xyz)); hair=mix(.5,hair,sure); fine=mix(.5,fine,sure); float lock=hair*.65+fine*.35;
      if(id<.5){ float rag=(lock-.5)*uFur.y, wa=(vM.y-.5)*.12+rag, da=(vM.z-.5)*.12+rag*.7, f1=max(fwidth(wa),.0015), f2=max(fwidth(da),.0015); col=cBase*(.80+.42*big.g); col=mix(col,cBase*vec3(.55,.42,.36),smoothstep(.55,.95,big.r)*.35*shag); col=mix(col,cWhite,smoothstep(-f1,f1,wa)); col=mix(col,cDark,smoothstep(-f2,f2,da)); col*=mix(1.,.46+1.0*lock,.28+.72*shag); col*=1.+.35*vF.w*shag; furR=uFur.z-.10*(lock-.5); furH=lock*mix(.0006,.0052,shag); furS=mix(.35,.95,shag); }
      else if(id<1.5){ float pore=tr(vB*9.,w3).a; col=cDark*(1.1+.8*pore); furR=.24+.18*pore; furH=pore*.0010; furS=.1; }
      else if(id<2.5){ col=vec3(.0065,.0036,.0024); furR=.045; furS=0.; }
      else if(id<3.5){ col=cHorn*(.62+.75*lock); furR=.42-.12*fine; furH=lock*.0012; furS=.15; }
      else if(id<4.5){ col=cHair*(.42+.86*lock)*(.80+.35*big.b); furR=.50; furH=lock*.0042; furS=.55; }
      else if(id<5.5){ col=cStrap*(.75+.5*big.a); furR=.34+.20*(fine-.5); furS=.12; }
      else if(id<6.5){ col=vec3(.70,.46,.18)*(.85+.2*big.g); furM=1.; furR=.25+.12*big.a; furS=0.; }
      else if(id<7.5){ col=vec3(.150,.008,.018)*(.8+.4*fine); furR=.95; furS=.6; }
      else if(id<8.5){ float bar=smoothstep(.35,.75,hair); col=cBase*(.66+.6*bar)*(.72+.55*big.g); col=mix(col,cWhite*(.7+.5*lock),smoothstep(-.012,.016,(vM.y-.5)*.12+(lock-.5)*uFur.y)); furR=uFur.z-.14*bar; furH=bar*.0009; furS=.35; }
      else { col=mix(cBase*(.55+.9*big.b),cDark,smoothstep(.55,.72,big.g)*.7); col=mix(col,cWhite,smoothstep(.50,.80,vM.y+(big.a-.5)*.25)); furR=uFur.z; furH=fine*.0004; furS=.5; }
      diffuseColor.rgb=max(col,vec3(0.));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(furR,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=furM;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vM.x<7.5) normal=normalize(vNormal);').replace('#include <normal_fragment_maps>', '{ vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition), r1=cross(vy,normal), r2=cross(normal,vx); float det=dot(vx,r1); vec3 g=sign(det)*(dFdx(furH)*r1+dFdy(furH)*r2), bn=abs(det)*normal-g; float bl=dot(bn,bn); if(bl>1e-24) normal=bn*inversesqrt(bl); }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float ao=clamp(vM.w,0.,1.); ao=ao*ao*.3+ao*.7; reflectedLight.indirectDiffuse*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.5); reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directSpecular*=ao; }')
      .replace('#include <opaque_fragment>', '{ float w=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),2.2); vec3 E=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(vec3(.012),diffuseColor.rgb); outgoingLight+=min(E,vec3(3.))*w*(diffuseColor.rgb*furS+cSheen*(id>7.5&&id<8.5?1.:0.)); outgoingLight+=vec3(.16,.42,1.7)*uShock*(.35+1.3*w+.8*smoothstep(.55,.8,big.b)); }\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'beast1'; return shared.wrap(mat);
}

const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const stain = (color, power, add = false) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { c: { value: new THREE.Color(...color) }, k: { value: power } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform vec3 c; uniform float k; void main(){ float d=dot(u,u), a=${add ? 'pow(max(0.,1.-d),3.)' : 'max(0.,exp(-d*2.6)-.075)'}*k; gl_FragColor=vec4(c,a); }` });

class Rig {
  constructor(kind, tint = 1) {
    const K = kinds[kind] ?? eelKind(), root = (this.root = new THREE.Group()), list = []; this.kind = kind; this.bones = {}; this.rest = {}; this.toes = K.toes; root.rotation.order = 'YXZ'; root.name = kind;
    for (const b of K.bones) { const bone = new THREE.Bone(), at = (this.rest[b.name] = V(...b.pos)); this.bones[b.name] = bone; list.push(bone); bone.position.copy(at); if (b.parent) { bone.position.sub(this.rest[b.parent]); this.bones[b.parent].add(bone); } else root.add(bone); }
    root.updateMatrixWorld(true); this.sway = V(); this.shock = { value: 0 }; const mesh = (this.mesh = new THREE.SkinnedMesh(K.geometry, coat(kind, { uSway: { value: this.sway }, uShock: this.shock }, tint))); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(V(0, K.toes.FL ? K.size * 0.4 : 0, 0), K.size * 0.85); root.add(mesh);
  }
  under(w, l, k) { const m = (this.shade = new THREE.Mesh(plane, stain([0, 0, 0], k))); m.scale.set(w, 1, l); m.position.y = 0.012; m.renderOrder = 1; this.root.add(m); }
  dispose() { this.root.removeFromParent(); this.mesh.skeleton.dispose(); this.mesh.material.dispose(); this.shade?.material.dispose(); }
}

const GAIT = { walk: { off: [0, 0.5, 0.25, 0.75], duty: 0.62 }, trot: { off: [0, 0.5, 0.5, 0], duty: 0.43 }, run: { off: [0, 0.12, 0.42, 0.55], duty: 0.30 } };
const QUAD = {
  dog: { trot: 1.2, run: 3.0, s0: 0.55, s1: 0.31, reach: 0.235, lift: 0.105, heave: 0.036, pitch: 0.12, flex: 0.16, turn: 9, drop: 0.045, slack: 0.045, step: 0.20, glide: 0.045, lies: 0.395, tilt: -0.13, neck: [0.34, 0.10, -0.34], tail: [0.95, 0.20, 0.25], toe: { F: [0.125, 0.600], H: [0.165, -0.105] }, F: { stand: [0.6, -0.5, -0.42], swing: [0.5, -1.1, 1.2], lie: [0, -1.45, -1.45] }, H: { stand: [-0.8, 0.8, -0.35], swing: [-0.9, 0.9, -0.75], lie: [-0.767, 0.568, -1.43] }, shade: [0.62, 1.45] },
  horse: { trot: 2.0, run: 4.6, s0: 1.10, s1: 0.38, reach: 0.44, lift: 0.24, heave: 0.060, pitch: 0.085, flex: 0.07, turn: 6.4, drop: 0.085, slack: 0.07, step: 0.34, glide: 0.085, lies: 0, tilt: 0, neck: [0.34, 0.12, -0.26], tail: [0.75, 0.30, 0.20], toe: { F: [0.15, 0.495], H: [0.15, -0.445] }, F: { stand: [0.6, -0.5, -0.44], swing: [0.55, -1.15, 1.25], lie: [0, 0, 0] }, H: { stand: [-0.8, 0.8, -0.35], swing: [-0.9, 0.95, -0.8], lie: [0, 0, 0] }, shade: [1.15, 2.7] },
  goat: { trot: 1.6, run: 3.4, s0: 0.50, s1: 0.30, reach: 0.235, lift: 0.10, heave: 0.034, pitch: 0.10, flex: 0.08, turn: 9, drop: 0.045, slack: 0.045, step: 0.20, glide: 0.045, lies: 0, tilt: 0, neck: [0.30, 0.20, 0.05], tail: [0.1, 0, 0], toe: { F: [0.09, 0.27], H: [0.09, -0.29] }, F: { stand: [0.6, -0.5, -0.42], swing: [0.5, -1.1, 1.2], lie: [0, 0, 0] }, H: { stand: [-0.8, 0.8, -0.35], swing: [-0.9, 0.9, -0.75], lie: [0, 0, 0] }, shade: [0.55, 1.30] }
};

export class Quad extends Rig {
  constructor(kind, rand, tint) {
    super(kind, tint); const G = (this.G = QUAD[kind]); this.rand = rand; this.yaw = 0; this.rate = 0; this.vx = this.vz = this.v = 0; this.phase = rand(); this.off = [...GAIT.walk.off]; this.duty = 0.62; this.w = { walk: 0, trot: 0, run: 0 }; this.gait = 'stand'; this.lie = 0; this.t = rand() * 60; this.neckAt = { yaw: 0, pitch: 0 }; this.seg = {}; this.feet = {}; this.cur = {}; this.placed = false; this.quirk = 2 + rand() * 4; this.act = null; this.lag = V(); this.lagV = V();
    for (const l of LEGS) { const j = [0, 1, 2, 3].map(i => this.rest[l + i]); this.seg[l] = [j[1].clone().sub(j[0]), j[2].clone().sub(j[1]), j[3].clone().sub(j[2]), V(...this.toes[l]).sub(j[3])]; this.feet[l] = { x: 0, z: 0, y: 0, fx: 0, fz: 0, tx: 0, tz: 0, k: 0, dur: 0.2, step: 1, air: false, far: 0, cyc: -1, swing: 0 }; } this.under(...G.shade, 0.55);
  }
  ease(name, to, rate, dt) { const c = this.cur; return (c[name] = c[name] === undefined || dt === undefined ? to : c[name] + (to - c[name]) * damp(rate, dt)); }
  put(x, y, z, yaw) { this.root.position.set(x, y, z); this.yaw = yaw; this.vx = this.vz = this.v = this.rate = 0; this.gait = 'stand'; this.placed = true; const c = Math.cos(yaw), s = Math.sin(yaw); for (const l of LEGS) { const f = this.feet[l], [nx, nz] = this.home(l); Object.assign(f, { x: x + nx * c + nz * s, z: z - nx * s + nz * c, y: 0, air: false, step: 1, far: 0, swing: 0 }); } }
  home(l) { const n = this.toes[l], [lx, lz] = this.G.toe[l[0]], k = this.lie; return [mix(n[0], lx * Math.sign(n[0]), k), mix(n[2], lz, k)]; }

  update(dt, o) {
    const G = this.G, R = this.root, B = this.bones, at = R.position, face = o.yaw ?? this.yaw; if (o.lie && !this.placed) this.lie = 1; if (!this.placed || Math.hypot(o.x - at.x, o.z - at.z) > 3) this.put(o.x, o.y, o.z, face); const dx = o.x - at.x, dz = o.z - at.z; at.set(o.x, o.y, o.z);
    if (dt > 0) {
      this.t += dt; const k = damp(16, dt); this.vx += (dx / dt - this.vx) * k; this.vz += (dz / dt - this.vz) * k; this.v = Math.min(Math.hypot(this.vx, this.vz), 14); const turn = clamp(wrap(face - this.yaw) * damp(7.5, dt), -G.turn * dt, G.turn * dt); this.yaw = wrap(this.yaw + turn); this.rate += (turn / dt - this.rate) * damp(9, dt);
      const v = this.v, was = this.gait, ease = 0.86; this.gait = v < (was === 'stand' ? 0.35 : 0.22) ? 'stand' : v > G.run * (was === 'run' ? ease : 1) ? 'run' : v > G.trot * (was === 'run' || was === 'trot' ? ease : 1) ? 'trot' : 'walk'; this.lie = clamp(this.lie + (o.lie && this.gait === 'stand' ? dt * 0.8 : -dt * 3.2), 0, 1);
    }
    R.rotation.set(0, this.yaw, 0); const v = this.v, g = this.gait, moving = g !== 'stand', w = this.w, stride = G.s0 + G.s1 * v, set = GAIT[moving ? g : 'walk']; for (const n in w) w[n] += ((n === g ? 1 : 0) - w[n]) * damp(7, dt);
    if (moving) { this.phase += v / stride * dt; for (let i = 0; i < 4; i++) { const d = set.off[i] - this.off[i]; this.off[i] += (d - Math.round(d)) * damp(8, dt); } } this.duty += (Math.min(set.duty, 2 * G.reach / stride) - this.duty) * damp(8, dt);
    const p = this.phase * TAU, L = this.lie * this.lie * (3 - 2 * this.lie), t = this.t, breath = Math.sin(t * (moving ? 7 : 1.7)), run = w.run, trot = w.trot, bob = Math.cos(p - 0.9 * TAU), S = this.rest.chest.z - this.rest.hips.z;
    const pitch = -G.pitch * run * Math.cos(p - 0.12 * TAU) + G.tilt * L, flex = G.flex * run * bob, heave = G.heave * (run * bob + trot * 0.55 * Math.cos(2 * p - 0.92 * TAU) + w.walk * 0.22 * Math.cos(2 * p)) + (1 - L) * breath * 0.0015, down = G.drop * (run + 0.45 * trot) + G.lies * L + (o.sag ?? 0), lean = clamp(-this.rate * v * 0.022, -0.17, 0.17);
    B.hips.position.copy(this.rest.hips); B.hips.position.y += heave - down + (pitch - G.tilt * L) * S * 0.5; B.hips.position.x += lean * -0.10 * this.rest.hips.y; B.hips.rotation.set(pitch, 0, lean + L * 0.11 + (o.rest ? 0.030 * o.rest : 0)); B.spine.rotation.set(flex * 0.5 - pitch * 0.15 * L, clamp(this.rate * 0.025, -0.14, 0.14), -L * 0.05); B.chest.rotation.set(flex * 0.5, clamp(this.rate * 0.03, -0.16, 0.16), -L * 0.05);
    this.head(dt, o, { p, pitch, flex, L, breath, run, trot }); this.tail(dt, o, L, run, trot);
    const H = body.hips, Sp = body.spine, C = body.chest; H.p.copy(B.hips.position); H.q.copy(B.hips.quaternion); Sp.p.copy(B.spine.position).applyQuaternion(H.q).add(H.p); Sp.q.copy(H.q).multiply(B.spine.quaternion); C.p.copy(B.chest.position).applyQuaternion(Sp.q).add(Sp.p); C.q.copy(Sp.q).multiply(B.chest.quaternion);
    const cs = Math.cos(this.yaw), sn = Math.sin(this.yaw); let up = 0; for (const l of LEGS) up += this.feet[l].air ? 1 : 0; for (let i = 0; i < 4; i++) up = this.leg(i, LEGS[i], dt, moving, stride, cs, sn, up, o);
    if (dt > 0) { const want = v1.set(clamp(-this.rate * 0.006 * S, -0.018, 0.018), -heave * 0.5, -Math.min(v * 0.0042, 0.020)); this.lagV.addScaledVector(want.sub(this.lag), 90 * dt).multiplyScalar(Math.exp(-7 * dt)); this.lag.addScaledVector(this.lagV, dt); this.sway.copy(this.lag); this.sway.x += Math.sin(t * 1.3) * 0.006 + Math.sin(t * 2.9) * 0.003; }
    this.mesh.castShadow = v < 1.2; this.shade.material.uniforms.k.value = mix(0.40, 0.72, ss(0.8, 2.5, v)); this.shade.position.y = 0.012;
  }

  head(dt, o, { p, pitch, flex, L, breath, run, trot }) {
    const B = this.bones, G = this.G, a = this.neckAt; let yaw = 0, tip = 0; if (o.look) { const dx = o.look.x - this.root.position.x, dz = o.look.z - this.root.position.z; yaw = clamp(wrap(Math.atan2(dx, dz) - this.yaw), -1.25, 1.25); tip = clamp(-(o.look.y - this.rest.head.y * (1 - 0.3 * L)) / Math.max(1, Math.hypot(dx, dz)), -0.4, 0.5); }
    if (Math.abs(yaw) > 1.2) yaw *= 0.6; if (!o.look) { yaw = 0.16 * Math.sin(this.t * 0.31) + 0.09 * Math.sin(this.t * 0.73 + 1); tip = 0.05 * Math.sin(this.t * 0.47); } yaw *= 1 - run * 0.8; tip *= 1 - run; a.yaw += (yaw - a.yaw) * damp(4.5, dt); a.pitch += (tip - a.pitch) * damp(4.5, dt);
    const mood = o.neck ?? [0, 0, 0], n = [0, 1, 2].map(i => this.ease(`n${i}`, mood[i] * (1 - run), 5, dt)), steady = -(pitch + flex) * 0.55 * (1 - L), nod = trot * 0.03 * Math.cos(2 * p) + this.w.walk * 0.055 * Math.cos(2 * p + 0.8) + run * 0.05 * Math.cos(p - 0.3), turn = a.yaw + clamp(this.rate * 0.05, -0.25, 0.25), jab = o.jab ?? 0;
    B.neck1.rotation.set(G.neck[0] * run + n[0] + steady + nod + a.pitch * 0.3 + breath * 0.008 + jab * 0.5, turn * 0.34, 0); B.neck2.rotation.set(G.neck[1] * run + n[1] + a.pitch * 0.3 + jab * 0.2, turn * 0.33, 0); B.head.rotation.set(G.neck[2] * run + n[2] + a.pitch * 0.4 - nod * 0.6 + jab * 0.3, turn * 0.33, -a.yaw * 0.10 + Math.sin(this.t * 0.23) * 0.02);
    this.quirk -= dt; if (this.quirk < 0) { this.quirk = 1.2 + this.rand() * 4.5; this.flick = { t: 0, side: this.rand() < 0.5 ? 'L' : 'R' }; } if (this.flick) this.flick.t += dt; const f = this.flick && this.flick.t < 0.45 ? Math.sin(this.flick.t / 0.45 * Math.PI) * Math.cos(this.flick.t * 22) : 0, back = this.ease('ears', o.ears ?? 0, 6, dt);
    for (const [s, k] of [['L', 1], ['R', -1]]) { const e = B[`ear${s}`]; if (this.kind === 'dog') e.rotation.set(-0.25 * run + 0.1 * run * Math.sin(p + k), 0, k * (0.10 * run + 0.55 * run * Math.max(0, Math.sin(p + 0.8)) + 0.25 * trot * Math.max(0, Math.sin(2 * p)))); else e.rotation.set(-0.55 * back - 0.25 * run + (this.flick?.side === s ? f * 0.35 : 0), k * (0.25 * back + (this.flick?.side === s ? f * 0.5 : 0)), k * 0.15 * back); }
  }

  tail(dt, o, L, run, trot) {
    const B = this.bones, G = this.G, wag = this.ease('wag', o.wag ?? 0, 5, dt), t = this.t, swish = this.kind === 'horse' ? 0.16 * Math.sin(t * 1.1) + 0.30 * Math.max(0, Math.sin(t * 0.37)) * Math.sin(t * 4.1) : 0.05 * Math.sin(t * 0.9), side = clamp(-this.rate * 0.06, -0.5, 0.5); let i = 0;
    for (const n of ['tail1', 'tail2', 'tail3', 'tail4']) { const b = B[n]; if (!b) break; const k = G.tail[i] ?? 0.12, lag = i * 0.7; b.rotation.set(k * (run + trot * 0.55) + (this.kind === 'dog' ? L * [0.62, 0.50, 0.42][i] : 0) + run * 0.10 * Math.sin(this.phase * TAU - lag), side * 0.5 + (this.kind === 'dog' ? wag * 0.36 * Math.sin(t * 13 - lag) : 0), (1 - run) * swish * (0.5 + i * 0.35) + side * 0.3 + (this.kind === 'dog' ? 0 : wag * 0.4 * Math.sin(t * 16))); i++; }
  }

  leg(i, l, dt, moving, stride, cs, sn, up, o) {
    const G = this.G, f = this.feet[l], S = this.seg[l], at = this.root.position, [nx, nz] = this.home(l), hx = at.x + nx * cs + nz * sn, hz = at.z - nx * sn + nz * cs, v = this.v, half = this.duty * stride * 0.5, q = this.phase - this.off[i], cyc = Math.floor(q), part = q - cyc, ux = v > 0.01 ? this.vx / Math.max(v, 0.01) : 0, uz = v > 0.01 ? this.vz / Math.max(v, 0.01) : 0;
    if (!moving && this.lie > 0.02) { Object.assign(f, { x: hx, z: hz, y: 0, air: false, step: 1, far: 0 }); }
    else if (dt > 0) {
      if (!f.air) { const off = Math.hypot(f.x - hx, f.z - hz), due = moving ? part >= this.duty && part < 0.97 && cyc !== f.cyc : off > G.slack && up < 2, torn = f.far > 0.012 * (1 + this.rest.hips.y) || off > half + G.reach * 1.5; if (due || torn || o.stamp === l && !moving && up < 1) { Object.assign(f, { air: true, k: 0, step: 0, fx: f.x, fz: f.z, cyc, dur: moving ? clamp((torn && !due ? 0.7 : 1) * (1 - this.duty) * stride / Math.max(v, 0.4), 0.09, 0.7) : o.stamp === l ? 0.5 : G.step }); up++; } }
      if (f.air) { f.k += dt / f.dur; const left = Math.max(0, 1 - f.k) * f.dur, ahead = moving ? half : 0; f.tx = hx + this.vx * left + ux * ahead; f.tz = hz + this.vz * left + uz * ahead; if (f.k >= 1) { Object.assign(f, { air: false, step: 1, x: f.tx, z: f.tz, y: 0, far: 0 }); up--; } else { const e = f.k * f.k * (3 - 2 * f.k) * 0.6 + f.k * 0.4; f.step = f.k; f.x = mix(f.fx, f.tx, e); f.z = mix(f.fz, f.tz, e); f.y = G.lift * Math.sin(Math.PI * f.k ** 0.85) * (moving ? 0.45 + 0.55 * Math.min(1, v / G.run) : 0.5); } }
    }
    const dx = f.x - at.x, dz = f.z - at.z, T = v1.set(dx * cs - dz * sn, f.y, dx * sn + dz * cs), behind = (nz - T.z) / G.reach, quick = Math.min(1, v / G.trot), resting = o.rest && l === o.restLeg ? 0.5 * o.rest : 0, bend = f.air ? (0.75 * (1 - ss(0, 0.45, f.k)) + 1.15 * Math.sin(Math.PI * f.k) * (0.35 + 0.65 * quick) - 0.12 * ss(0.7, 1, f.k)) * (moving ? 1 : 0.45) : moving ? 0.78 * ss(0.15, 1.15, behind) * quick : resting; f.bend = (f.bend ?? 0) + (bend - (f.bend ?? 0)) * (dt > 0 ? damp(f.air ? 40 : 26, dt) : 0); f.swing += ((f.air ? 1 : 0) - f.swing) * damp(18, dt);
    const base = l[0] === 'F' ? body.chest : body.hips, b0 = this.bones[`${l}0`], up0 = l[0] === 'F' ? 'chest' : 'hips', W = G[l[0]]; b0.position.copy(this.rest[`${l}0`]).sub(this.rest[up0]); b0.position.z += clamp((T.z - nz) * 0.22, -G.glide, G.glide) * (1 - this.lie); const J0 = v2.copy(b0.position).applyQuaternion(base.q).add(base.p), c = Math.cos(f.bend), s = Math.sin(f.bend); lead.set(T.x - S[3].x, T.y - (S[3].y * c - S[3].z * s), T.z - (S[3].y * s + S[3].z * c)).sub(J0);
    const D = lead.length(), a0 = mix(mix(W.stand[0], W.swing[0], f.swing), W.lie[0], this.lie), a1 = mix(mix(W.stand[1], W.swing[1], f.swing), W.lie[1], this.lie), a2 = mix(mix(W.stand[2], W.swing[2], f.swing), W.lie[2], this.lie), long = u => { let y = 0, z = 0, x = 0; const A = [a0, a1, a2]; for (let j = 0; j < 3; j++) { const cc = Math.cos(A[j] * u), si = Math.sin(A[j] * u); y += S[j].y * cc - S[j].z * si; z += S[j].y * si + S[j].z * cc; x += S[j].x; } limb.set(x, y, z); return limb.length(); };
    let lo = 0, hi = 0, best = 0, most = 0; for (let u = -0.5; u < 2.05 - 0.8 * Math.min(1, this.lie * 2); u += 0.125) { const n = long(u); if (n > most) { most = n; best = u; } if (n >= D) { lo = u; hi = u + 0.125; } } if (most < D) { lo = hi = best; f.far = f.air ? 0 : D - most; } else { f.far = 0; for (let j = 0; j < 9; j++) { const m = (lo + hi) / 2; if (long(m) >= D) lo = m; else hi = m; } }
    const u = lo; long(u); q1.setFromUnitVectors(limb.normalize(), lead.divideScalar(D || 1)); for (const [j, a] of [a0, a1, a2].entries()) Qi[j].copy(q1).multiply(q2.setFromAxisAngle(X, a * u)); Qi[3].setFromAxisAngle(X, f.bend); b0.quaternion.copy(base.q).invert().multiply(Qi[0]); for (let j = 1; j < 4; j++) this.bones[l + j].quaternion.copy(Qi[j - 1]).invert().multiply(Qi[j]); return up;
  }
}

const FLIGHT = { crow: { scale: 1, rate: 4.3, flap: 0.66, stand: -0.52 }, eagle: { scale: 1.75, rate: 2.5, flap: 0.58, stand: -0.80 } };
export class Bird extends Rig {
  constructor(kind, rand) { super(kind); this.F = FLIGHT[kind]; this.rand = rand; this.t = rand() * 20; this.beat = rand() * TAU; this.open = 0; this.yaw = 0; this.bank = 0; this.pitch = 0; this.was = null; this.v = V(); this.glance = { t: 0, yaw: 0, now: 0, tip: 0 }; this.peck = 0; this.under(0.30 * this.F.scale, 0.42 * this.F.scale, 0.45); }
  face(yaw, dt, rate = 6) { const d = wrap(yaw - this.yaw) * damp(rate, dt); this.yaw = wrap(this.yaw + d); return dt > 0 ? d / dt : 0; }
  perch(dt, x, y, z, yaw, { feeds = false, look = null, hood = false, lunge = 0, ground = false } = {}) {
    this.root.position.set(x, y, z); this.face(yaw, dt); this.open += ((lunge > 0 ? 1 : 0) - this.open) * damp(9, dt); this.bank *= 1 - damp(9, dt); this.t += dt; const g = this.glance; g.t -= dt; if (g.t < 0) { g.t = hood ? 2 + this.rand() * 3 : 0.4 + this.rand() * 1.6; g.yaw = (this.rand() - 0.5) * (hood ? 0.5 : 2.0); g.tip = (this.rand() - 0.5) * 0.4; if (feeds && this.rand() < 0.42) this.peck = 1; } this.peck = Math.max(0, this.peck - dt / 0.9);
    const see = look ? clamp(wrap(Math.atan2(look.x - x, look.z - z) - this.yaw), -1.6, 1.6) : g.yaw; g.now += (see - g.now) * damp(hood ? 4 : 16, dt); this.pose(dt, 0.8 * lunge, this.F.stand - 0.25 * lunge, Math.sin(this.peck * Math.PI) ** 2, g.now, g.tip); this.was = null; this.shade.visible = ground; this.shade.position.y = 0.01;
  }
  fly(dt, x, y, z, { flap = 1, floor = 0 } = {}) {
    const p = this.root.position; if (this.was && dt > 0) { this.v.lerp(v1.set(x - this.was.x, y - this.was.y, z - this.was.z).divideScalar(dt), damp(10, dt)); } this.was = { x, y, z }; p.set(x, y, z); const flat = Math.hypot(this.v.x, this.v.z), rate = flat > 0.4 ? this.face(Math.atan2(this.v.x, this.v.z), dt, 7) : 0; this.bank += (clamp(-rate * 0.24, -0.95, 0.95) - this.bank) * damp(6, dt); this.pitch += (clamp(-Math.atan2(this.v.y, Math.max(flat, 1.5)), -0.7, 0.55) - this.pitch) * damp(6, dt); this.open += (1 - this.open) * damp(12, dt); this.t += dt; this.peck = 0; this.glance.now *= 1 - damp(6, dt); this.pose(dt, flap * (this.v.y > 0.6 ? 1.25 : 1), this.pitch * 0.8, 0, this.glance.now, 0); this.shade.visible = y - floor < 3; this.shade.position.y = floor - y + 0.012;
  }
  pose(dt, flap, pitch, peck, look, tip) {
    const B = this.bones, F = this.F, S = F.scale, open = this.open, st = 1 - open; this.beat += dt * TAU * F.rate * (0.75 + 0.35 * flap); const b = this.beat, s = Math.sin(b), A = F.flap * flap, tilt = pitch + peck * 1.15 * st; this.root.rotation.set(0, this.yaw, this.bank * open);
    const g = v1.copy(this.rest.legL), f = v2.set(...this.toes.L), c = Math.cos(tilt), n = Math.sin(tilt); B.body.rotation.set(tilt, 0, 0); B.body.position.set(0, st * -((g.y * c - g.z * n) + f.y - g.y) - open * 0.035 * S * s * flap, st * -((g.y * n + g.z * c) + f.z - g.z)); const legs = mix(-tilt, 1.35 - pitch * 0.5, open); for (const k of ['L', 'R']) { B[`leg${k}`].rotation.x = legs; B[`foot${k}`].rotation.x = open * 0.5; }
    const level = -tilt * (st * 0.92 + open * 0.8); B.neck.rotation.set(level * 0.45 + peck * 0.5 * st, look * 0.35, 0); B.head.rotation.set(level * 0.55 + tip * st * 0.5 + peck * 0.55 * st, look * 0.65, tip * st - this.bank * open * 0.5); B.tail.rotation.set(st * (0.10 + 0.05 * Math.sin(this.t * 2.3)) + open * (0.06 * Math.sin(b + 1) * flap - this.pitch * 0.2), 0, this.bank * open * 0.35); B.tail.scale.set(mix(0.42, 1, open), 1, 1);
    const wide = Math.max(hidden, ss(0.05, 0.55, open)), shut = Math.max(hidden, 1 - ss(0.02, 0.35, open)), lift = Math.max(0, Math.cos(b)) * flap; for (const [k, e] of [['L', 1], ['R', -1]]) { B[`wingA${k}`].scale.setScalar(wide); B[`fold${k}`].scale.setScalar(shut); B[`wingA${k}`].rotation.set(-0.22 * Math.cos(b) * flap, e * (-0.16 * lift + 0.6 * (1 - wide)), e * (0.14 + A * s)); B[`wingB${k}`].rotation.set(0, e * -0.22 * lift, e * (A * 0.42 * Math.sin(b - 0.7) - 0.06)); B[`wingC${k}`].rotation.set(0, e * 0.62 * lift, e * (A * 0.50 * Math.sin(b - 1.25) + 0.05)); }
  }
}

const HOOD = new THREE.SphereGeometry(1, 12, 8, 0, TAU, 0, Math.PI * 0.62);
function seeds(n, rand) { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rand(); return new THREE.BufferAttribute(a, 4); }
const BEES = 340, HOME_BEES = 16;
class Swarm {
  constructor(rand) {
    const g = (this.geometry = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BEES * 3), 3)); g.setAttribute('seed', seeds(BEES, rand)); this.u = { t: { value: rand() * 50 }, spread: { value: V(0.5, 0.4, 0.5) }, vel: { value: V() }, fade: { value: 1 }, px: { value: 900 }, home: { value: 1 }, light: { value: new THREE.Color(1, 1, 1) } };
    this.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 seed; uniform float t, px, home, fade; uniform vec3 spread, vel; varying vec3 vD; varying float vA, vS;
      vec3 way(float q){ vec4 a=seed*6.2832; float r=.18+.82*seed.w*seed.w, k=1.5+2.4*seed.z; vec3 p=vec3(sin(q*k+a.x)*sin(q*k*.37+a.y),sin(q*k*.83+a.z)*.8+.2*sin(q*k*1.9+a.x),cos(q*k*1.13+a.y)*sin(q*k*.29+a.w)); p=p*r+.10*vec3(sin(q*9.+a.w),sin(q*11.+a.x),cos(q*8.+a.z)); float s=fract(q*(.16+.12*seed.x)+seed.y), d=abs(s*2.-1.); vec3 out_=vec3((seed.x-.5)*1.5,.25+.9*seed.z*(1.-d),1.1+seed.w*.9)*(1.-d); vec3 h=out_+.06*vec3(sin(q*7.+a.x),cos(q*6.+a.y),sin(q*5.+a.z)); return mix(p,h,home); }
      void main(){ vec3 a=way(t), b=way(t-.02); float lag=seed.w*seed.w*.16; vec4 m=modelViewMatrix*vec4(a*spread-vel*lag,1.), n=modelViewMatrix*vec4(b*spread-vel*(lag+.02),1.); vec2 d=m.xy-n.xy; vD=vec3(normalize(d+vec2(1e-5,0.)),0.); gl_Position=projectionMatrix*m; float s=.034*px/-m.z; gl_PointSize=clamp(s,2.0,42.); vS=s; vA=fade*clamp(s/2.0,.38,1.); }`,
    fragmentShader: `uniform vec3 light; varying vec3 vD; varying float vA, vS; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; vec2 u=vec2(dot(q,vD.xy),dot(q,vec2(-vD.y,vD.x))); float body=length(u*vec2(1.35,2.9)), wing=length((u-vec2(.08,0.))*vec2(2.8,1.12)); float w=fwidth(body)*.9+.02, in_=1.-smoothstep(1.-w,1.+w,body), wg=(1.-smoothstep(.6,1.1,wing))*.30; float stripe=smoothstep(.35,.65,sin(u.x*11.+.6)*.5+.5); vec3 c=mix(vec3(.66,.33,.040),vec3(.030,.018,.010),vS>7.?stripe:.30); if(vS>10.) c=mix(vec3(.75,.78,.85),c,in_); c*=light; float a=max(in_,vS>10.?wg:0.)*vA; if(a<.02) discard; gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const p = (this.points = new THREE.Points(g, this.material)); p.frustumCulled = false; p.name = 'bees'; p.renderOrder = 3; const size = new THREE.Vector2(); p.onBeforeRender = (r, s, cam) => { this.u.px.value = (r.getRenderTarget()?.height ?? r.getDrawingBufferSize(size).y) * 0.5 * cam.projectionMatrix.elements[5]; };
  }
  dispose() { this.points.removeFromParent(); this.geometry.dispose(); this.material.dispose(); }
}

class Pack {
  constructor(herd, kind, thing, animal) { Object.assign(this, { herd, kind, thing, animal, rigs: [], free: animal ? 0 : -1, rand: herd.rand, over: 0 }); this.room = null; }
  get source() { return this.animal ?? this.thing; }
  add(...rigs) { for (const r of rigs) { this.rigs.push(r); this.group().add(r.root); } }
  group() { this.room = this.source.room; return this.herd.stage.groups[INDEX[this.room.id]]; }
  move() { if (this.room === this.source.room) return; const g = this.group(); for (const r of this.rigs) g.add(r.root); if (this.cloud) g.add(this.cloud); }
  floor(x, z) { const y = this.room.min.y; return this.room.outdoors && !this.room.balcony ? Math.max(y, height(x, z)) : y; }
  show(on) { for (const r of this.rigs) r.root.visible = on; if (this.cloud) this.cloud.visible = on; }
  turned() { const q = this.thing.body.rotation(); return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); }
  upright() { const q = this.thing.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); }
  local(x, z, k) { const p = this.herd.at(this.thing, k), a = this.turned(), c = Math.cos(a), s = Math.sin(a); return { x: p.x + x * c + z * s, z: p.z - x * s + z * c, yaw: a, y: p.y }; }
  let(animal) { this.animal = animal; this.free = 0; this.over = 0; this.gap = null; }
  back() { this.animal = null; this.free = -1; this.over = 0; this.gap = null; }
  update(dt, k) {
    if ((this.animal?.harness || this.animal?.nested) && !this.herd.world.animals.includes(this.animal)) this.back(); if (!this.animal && this.thing.gone) return void this.show(false); this.move(); if (this.animal) { this.free += dt; this.over = this.animal.left <= 0 ? this.over + dt : 0; } this.step(dt, k);
  }
  watch(x, z, far) { let best = null, near = far; for (const p of this.herd.world.people) if (!p.dead && p.room === this.room) { const d = Math.hypot(p.pos.x - x, p.pos.z - z); if (d < near) { near = d; best = p; } } return best && { x: best.pos.x, y: best.pos.y + 1.5, z: best.pos.z, d: near }; }
  clear(spots, half, long) {
    const r = this.thing.room, T = this.thing.pos, a = this.turned(), c = Math.cos(a), s = Math.sin(a), others = [...this.herd.world.things.values()].filter(t => t !== this.thing && !t.gone && t.room === r && t.pos.y - t.half.y < r.min.y + 1.4 && t.type !== 'frozen_lake'); let best = null;
    for (const [x, z, yaw] of spots) { const X0 = T.x + x * c + z * s, Z0 = T.z - x * s + z * c, dir = a + yaw; let bad = 0; for (let i = -2; i <= 2; i++) for (const e of [-1, 0, 1]) { const u = i / 2 * long, px = X0 + Math.sin(dir) * u + Math.cos(dir) * half * e, pz = Z0 + Math.cos(dir) * u - Math.sin(dir) * half * e, out = Math.max(r.min.x + 0.15 - px, px - r.max.x + 0.15, r.min.z + 0.15 - pz, pz - r.max.z + 0.15, 0); bad += out * 60; for (const t of others) if (Math.abs(px - t.pos.x) < t.half.x + 0.18 && Math.abs(pz - t.pos.z) < t.half.z + 0.18) bad += 1; } if (!best || bad < best.bad - 1e-6) best = { x, z, yaw, bad }; } return best;
  }
  dispose() { for (const r of this.rigs) r.dispose(); this.swarm?.dispose(); this.rigs.length = 0; }
}

class DogPack extends Pack {
  constructor(...a) { super(...a); this.dog = new Quad('dog', this.rand); this.add(this.dog); if (!this.animal) { const b = this.clear([[0.05, 1.10, Math.PI / 2], [-0.05, 1.10, -Math.PI / 2], [1.10, 0.05, 0], [-1.10, 0.05, 0], [0, -1.15, Math.PI / 2]], 0.2, 0.62); this.home = { a: Math.atan2(b.x, b.z), r: Math.hypot(b.x, b.z), yaw: b.yaw }; this.at = { a: this.home.a, r: this.home.r }; } this.alone = 9; this.think = 0; }
  host(dt) {
    const g = this.watch(this.thing.pos.x, this.thing.pos.z, 1.95); this.alone = g ? 0 : this.alone + dt; if (!g) return this.alone > 1.5 ? this.home : this.goal; if ((this.think -= dt) > 0 && this.goal !== this.home) return this.goal;
    this.think = 0.7; const p = this.thing.pos, t = Math.atan2(g.x - p.x, g.z - p.z) - this.turned(), spots = [0.88, -0.88].map(e => { const a = t + e, X0 = Math.sin(a) * 1.16, Z0 = Math.cos(a) * 1.16, R = Math.max(0.9, g.d); return [X0, Z0, Math.atan2(Math.sin(t) * R - X0, Math.cos(t) * R - Z0)]; }).sort((a, b) => Math.abs(wrap(Math.atan2(a[0], a[1]) - this.at.a)) - Math.abs(wrap(Math.atan2(b[0], b[1]) - this.at.a))), best = this.clear(spots, 0.2, 0.5); return { a: Math.atan2(best.x, best.z), r: 1.16, yaw: best.yaw, person: g };
  }
  step(dt, k) {
    const D = this.dog; if (!this.animal) {
      const goal = (this.goal = this.host(dt)), at = this.at, left = wrap(goal.a - at.a), go = clamp(left, -dt * 0.95, dt * 0.95), there = Math.abs(left) < 0.03; at.a = wrap(at.a + go); at.r += clamp(goal.r - at.r, -dt * 0.3, dt * 0.3); const p = this.local(Math.sin(at.a) * at.r, Math.cos(at.a) * at.r, k), look = goal.person ? this.watch(p.x, p.z, 4) : this.watch(p.x, p.z, 5), pushed = this.thing.speed > 0.8, lie = goal === this.home && there && !pushed;
      return D.update(dt, { x: p.x, y: this.floor(p.x, p.z), z: p.z, yaw: p.yaw + (there ? goal.yaw : at.a + Math.sign(left) * Math.PI / 2), lie, look, wag: goal.person ? 1 : 0, neck: look || !lie || Math.sin(D.t * 0.21) > -0.35 ? [-0.18, -0.05, 0.16] : [1.28, 0.36, -1.42] });
    }
    const a = this.herd.at(this.animal, k), still = this.over > 1.2, off = this.from(a, D, dt), x = a.x + off.x, z = a.z + off.z; const naps = still && this.animal.asleep; D.update(dt, { x, y: this.floor(x, z), z, yaw: this.heading(D, x, z, dt), lie: still, wag: still && !naps ? 0.4 : 0, neck: naps ? [1.28, 0.36, -1.42] : still ? [-0.18, -0.05, 0.16] : [0, 0, 0], look: still && !naps ? this.watch(x, z, 6) : null });
  }
  heading(D, x, z, dt) { const p = D.root.position, dx = x - p.x, dz = z - p.z; if (dt > 0 && D.placed && Math.hypot(dx, dz) / dt > 0.5) this.dir = Math.atan2(dx, dz); return this.dir ?? D.yaw; }
  from(a, D) { const p = D.root.position; this.gap ??= D.placed ? { x: p.x - a.x, z: p.z - a.z } : { x: 0, z: 0 }; const e = 1 - ss(0, 0.9, this.free); return { x: this.gap.x * e, z: this.gap.z * e }; }
}

const ABREAST = 0.43;
class HorsePack extends Pack {
  constructor(...a) { super(...a); this.pair = [new Quad('horse', this.rand, 1.08), new Quad('horse', this.rand, 0.90)]; this.add(...this.pair); this.yaw = null; this.run = 0; this.stamp = 3 + this.rand() * 4; if (this.thing && !this.animal) this.spot = this.clear([[0, 2.98, 0], [1.72, 0.35, 0], [-1.72, 0.35, 0], [1.72, -0.6, 0], [-1.72, -0.6, 0], [0, -3.2, 0]], ABREAST + 0.30, 1.35); }
  back() { super.back(); this.was = null; this.spot = { x: 0, z: 2.98, yaw: 0 }; }
  step(dt, k) {
    let x, z, want = this.yaw; const loose = this.animal; if (loose) { const a = this.herd.at(loose, k); x = a.x; z = a.z; const w = this.was; if (w) { this.run += Math.hypot(x - w.x, z - w.z); if (dt > 0 && Math.hypot(x - w.x, z - w.z) / dt > 0.5) want = Math.atan2(x - w.x, z - w.z); } this.was = { x, z }; } else { const p = this.local(this.spot.x, this.spot.z, k); x = p.x; z = p.z; want = p.yaw + this.spot.yaw; }
    this.yaw ??= want ?? 0; const turn = clamp(wrap((want ?? this.yaw) - this.yaw) * damp(7.5, dt), -6.4 * dt, 6.4 * dt); this.yaw = wrap(this.yaw + turn); const nervous = !loose && this.thing.spooked, tired = this.over > 1.5, look = loose ? null : this.watch(x, z, 4); this.stamp -= dt; const hoof = this.stamp < 0 && (this.stamp = (nervous ? 0.5 : 5) + this.rand() * (nervous ? 0.9 : 8)) ? { who: this.rand() < 0.5 ? 0 : 1, leg: this.rand() < 0.75 ? 'FL' : 'FR' } : null; if (loose) this.gap ??= this.pair.map(h => (h.placed ? { x: h.root.position.x, z: h.root.position.z } : null));
    this.pair.forEach((h, i) => { const e = i ? -1 : 1, cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), sx = ABREAST * e, sz = loose ? 0.16 * e * Math.sin(this.run * 0.11) : 0.05 * e; let X0 = x + sx * cs + sz * sn, Z0 = z - sx * sn + sz * cs; const g = this.gap?.[i]; if (g) { if (this.free === 0 || !g.off) g.off = { x: g.x - X0, z: g.z - Z0 }; const c = 1 - ss(0, 0.9, this.free); X0 += g.off.x * c; Z0 += g.off.z * c; }
      const doze = !loose && !nervous && !look && Math.sin(h.t * 0.16 + i * 2) > 0.1; h.update(dt, { x: X0, y: this.floor(X0, Z0), z: Z0, yaw: want ?? this.yaw, look: look && look.d < 3.4 ? look : null, neck: nervous ? [-0.16, -0.10, 0.14 + 0.08 * Math.sin(h.t * 5)] : doze ? [0.30, 0.10, -0.10] : tired ? [0.34, 0.16, -0.12] : [0, 0, 0], ears: nervous ? 1 : 0, rest: doze ? 1 : 0, restLeg: i ? 'HR' : 'HL', stamp: hoof?.who === i ? hoof.leg : null }); });
  }
}

const TABLE = [[0.0, 0.745, 0.06, Math.PI / 2], [0.275, 0.318, -0.06, Math.PI / 2 + 0.15], [-0.275, 0.318, 0.05, -Math.PI / 2 - 0.1]];
class CrowPack extends Pack {
  constructor(...a) { super(...a); this.birds = Array.from({ length: 5 }, (_, i) => { const b = new Bird('crow', this.rand), n = this.rand() * TAU; return Object.assign(b, { i, ring: 1.15 + this.rand() * 1.0, spin: (this.rand() < 0.5 ? -1 : 1) * (1.7 + this.rand() * 0.6), turn: n, tall: 1.9 + this.rand() * 1.6, ground: { a: i * 2.3 + this.rand(), r: 0.75 + this.rand() * 0.45, yaw: this.rand() * TAU, wait: 1 + this.rand() * 4 } }); }); this.add(...this.birds); this.mid = null; }
  step(dt, k) { if (this.animal) this.level ??= this.floor(this.animal.pos.x, this.animal.pos.z); for (const b of this.birds) this.animal ? this.wheel(b, dt, k) : this.sit(b, dt, k); if (this.animal) this.follow(dt, k); }
  sit(b, dt, k) {
    const seat = this.upright() > 0.93 && TABLE[b.i]; if (seat) { const p = this.local(seat[0], seat[2], k); b.perch(dt, p.x, p.y + seat[1], p.z, p.yaw + seat[3], { feeds: b.i > 0 }); return; }
    const g = b.ground, near = this.watch(this.thing.pos.x, this.thing.pos.z, 2.4), side = near ? wrap(g.a - Math.atan2(near.x - this.thing.pos.x, near.z - this.thing.pos.z)) : 3, shy = Math.abs(side) < 1.7; if ((g.wait -= dt * (shy ? 12 : 1)) < 0 && !g.to) { g.wait = 1.5 + this.rand() * 5; const a = this.rand() * TAU; g.to = { a: g.a + (shy ? Math.sign(side) * 0.55 : near ? 0 : (this.rand() - 0.5) * 0.5), r: clamp(g.r + (this.rand() - 0.5) * 0.3, 0.7, 1.3) }; g.yaw = a; g.hop = 0; g.was = { a: g.a, r: g.r }; } if (g.to) { g.hop += dt / 0.45; const e = Math.min(1, g.hop); g.a = mix(g.was.a, g.to.a, e); g.r = mix(g.was.r, g.to.r, e); if (e >= 1) g.to = null; }
    const c = this.thing.pos, x = c.x + Math.sin(g.a) * g.r, z = c.z + Math.cos(g.a) * g.r; b.perch(dt, x, this.floor(x, z) + (g.to ? Math.abs(Math.sin(g.hop * TAU)) * 0.05 : 0), z, g.yaw, { feeds: true, ground: !g.to });
  }
  follow(dt, k) { const a = this.herd.at(this.animal, k); this.level += (this.floor(a.x, a.z) - this.level) * damp(3, dt); this.mid ??= { x: a.x, z: a.z }; const e = damp(3.2, dt); this.mid.x += (a.x - this.mid.x) * e; this.mid.z += (a.z - this.mid.z) * e; }
  wheel(b, dt, k) {
    const a = this.herd.at(this.animal, k), m = this.mid ?? a, floor = this.level, T = this.free, first = b.i === 0; b.start ??= { x: b.root.position.x || a.x, y: b.root.position.y, z: b.root.position.z || a.z }; b.turn += b.spin * dt;
    if (this.over > 0.05 + b.i * 0.35) { b.gone ??= { x: b.root.position.x, y: b.root.position.y, z: b.root.position.z, a: (b.i - 2) * 0.22 + (a.x > 0 ? 0.9 : -0.9), t: 0 }; const g = b.gone; g.t += dt; const go = g.t * g.t * 3 / (g.t + 1.2); b.root.visible = g.t < 11; if (b.root.visible) b.fly(dt, g.x + Math.sin(g.a) * go * 3, g.y + go * 1.35, g.z + Math.cos(g.a) * go * 3, { floor }); return; }
    const x = first ? a.x : m.x + Math.sin(b.turn) * b.ring, z = first ? a.z : m.z + Math.cos(b.turn) * b.ring, y = floor + (first ? 1.35 + 0.45 * Math.sin(T * 2.1) : b.tall + 0.55 * Math.sin(T * 1.3 + b.i)), e = ss(b.i * 0.09, b.i * 0.09 + (first ? 0.75 : 1.15), T); if (T < b.i * 0.09) return b.perch(dt, b.start.x, b.start.y, b.start.z, b.yaw); b.fly(dt, mix(b.start.x, x, e), mix(b.start.y, y, Math.sqrt(e)), mix(b.start.z, z, e), { flap: Math.sin(T * 0.9 + b.i * 1.7) > 0.72 ? 0.12 : 1, floor });
  }
}

class BeePack extends Pack {
  constructor(...a) { super(...a); this.swarm = new Swarm(this.rand); this.cloud = this.swarm.points; this.group().add(this.cloud); this.was = null; }
  back() { super.back(); this.was = null; this.level = undefined; this.swarm.u.fade.value = 1; }
  step(dt, k) {
    const u = this.swarm.u; u.t.value += dt; if (!this.animal) { const p = this.local(0, 0.24, k); this.swarm.geometry.setDrawRange(0, HOME_BEES); u.home.value = 1; u.spread.value.set(0.62, 0.55, 0.62); u.vel.value.set(0, 0, 0); this.cloud.position.set(p.x, p.y - 0.24, p.z); this.cloud.rotation.y = p.yaw; return; }
    const a = this.herd.at(this.animal, k), T = this.free, e = ss(0, 0.8, T), base = this.floor(a.x, a.z), y = (this.level = this.level === undefined ? base : this.level + (base - this.level) * damp(3, dt)) + 1.30 + 0.12 * Math.sin(T * 1.7), out = clamp(this.over / 5, 0, 1); this.gap ??= { x: this.cloud.position.x - a.x, y: this.cloud.position.y, z: this.cloud.position.z - a.z, set: this.was !== null || this.cloud.position.lengthSq() > 0 }; const g = this.gap.set ? 1 - e : 0; v2.set(a.x + this.gap.x * g, mix(y, this.gap.y || y, g) + out * out * 7, a.z + this.gap.z * g);
    if (this.was && dt > 0) u.vel.value.lerp(v3.copy(v2).sub(this.was).divideScalar(dt), damp(5, dt)); this.was = (this.was ?? V()).copy(v2); this.cloud.position.copy(v2); this.cloud.rotation.y = 0; this.swarm.geometry.setDrawRange(0, Math.round(mix(HOME_BEES, BEES, ss(0, 0.7, T)))); u.home.value = 0; const pulse = 1 + 0.12 * Math.sin(T * 2.3); u.spread.value.set(mix(0.25, 0.68, e) * pulse, mix(0.2, 0.58, e) * (1.04 - 0.1 * Math.sin(T * 1.9)), mix(0.25, 0.68, e) * pulse).multiplyScalar(1 + out * 4); u.fade.value = 1 - out; this.cloud.visible = out < 1;
  }
}

class EelPack extends Pack {
  constructor(...a) { super(...a); this.eel = new Rig('eel'); this.eel.toes = {}; this.eel.under(0.7, 1.1, 0.4); this.glow = new THREE.Mesh(plane, stain([0.10, 0.34, 1.5], 0, true)); this.glow.scale.set(2.2, 1, 2.2); this.glow.position.y = 0.02; this.glow.renderOrder = 2; this.eel.root.add(this.glow); this.add(this.eel); this.t = this.rand() * 30; this.zap = 0; this.cursor = this.herd.world.events.length; this.head = null; this.out = { x: 0, z: 0 }; this.pts = Array.from({ length: 14 }, () => V()); }
  tank(s, out) { const a = s * TAU; return out.set(0.60 * Math.cos(a) - 0.075, 0.105 + 0.075 * Math.sin(a * 2 + 0.5) + 0.03 * Math.sin(a * 3), 0.045 + 0.165 * Math.sin(a)); }
  spill(a, dt) {
    const t = this.thing, o = this.out; if (!t || t.gone) return o; const p = t.pos, y = this.turned(), c = Math.cos(y), s = Math.sin(y), dx = a.x - p.x, dz = a.z - p.z, lx = dx * c - dz * s, lz = dx * s + dz * c, inside = this.upright() > 0.8 && Math.abs(lx) < t.half.x + 0.12 && Math.abs(lz) < t.half.z + 0.12, push = inside ? t.half.z + 0.34 - lz : 0, e = damp(inside ? 9 : 4.5, dt); o.x += (push * s - o.x) * e; o.z += (push * c - o.z) * e; if (!inside && Math.hypot(o.x, o.z) < 0.004) o.x = o.z = 0; return o;
  }
  step(dt, k) {
    const E = this.eel, P = this.pts, w = this.herd.world, gap = E.rest.b0.z * 2 / 13; this.t += dt; const t = this.t; if (!this.animal) {
      const p = this.local(0, 0, k); E.root.position.set(p.x, p.y, p.z); E.root.rotation.set(0, p.yaw, 0); E.shade.visible = this.glow.visible = false; let s = -t * 0.055; const wet = this.upright(); this.tank(s, P[0]); for (let i = 1; i < 14; i++) { let d = 0, last = v2.copy(P[i - 1]); while (d < gap) { s += 0.0035; this.tank(s, v3); d += v3.distanceTo(last); last.copy(v3); } P[i].copy(v3); } for (let i = 0; i < 14; i++) { P[i].z += 0.014 * Math.sin(i * 0.9 - t * 3.4) * (0.3 + i / 13); if (wet < 0.7) P[i].y -= 0.05; }
    } else {
      const a = this.herd.at(this.animal, k), o = this.spill(a, dt), y = this.floor(a.x, a.z) + (this.thing ? 0.62 * (1 - ss(0, 0.45, this.free)) ** 2 : 0), alive = this.over > 0 ? Math.max(0.12, 1 - this.over / 3) : 1; if (this.head === null) this.head = this.animal.yaw; this.head += wrap(this.animal.yaw - this.head) * damp(1.6, dt); E.root.position.set(a.x + o.x, y, a.z + o.z); E.root.rotation.set(0, this.head, 0); E.shade.visible = true; this.beat = (this.beat ?? 0) + dt * alive * (5.2 + 2.6 * Math.sin(t * 1.1)); const b = this.beat, amp = 0.62 + 0.30 * Math.sin(t * 0.83); v2.set(0, 0, 0); let cx = 0, cz = 0;
      for (let i = 0; i < 14; i++) { const h = amp * Math.sin(i * 0.72 - b) + 0.45 * Math.sin(i * 0.31 + t * 0.7), r = 0.040 * (1 - 0.75 * ss(6, 13, i)); P[i].set(v2.x, r + 0.075 * alive * Math.max(0, Math.sin(i * 0.95 - b * 0.8 + 1)) * (0.4 + 0.6 * Math.sin(t * 1.7) ** 2), v2.z); cx += P[i].x / 14; cz += P[i].z / 14; v2.x -= Math.sin(h) * gap; v2.z -= Math.cos(h) * gap; } for (const p of P) { p.x -= cx; p.z -= cz; }
      for (; this.cursor < w.events.length; this.cursor++) { const e = w.events[this.cursor]; if (e.kind === 'death' && e.how === 'electrocuted' && e.cause === this.animal.cause || e.kind === 'live_puddle' && e.animal === 'eel') this.zap = 0.9; } this.zap = Math.max(0, this.zap - dt);
    }
    for (let i = 0; i < 14; i++) { const b = E.bones[`b${i}`], a = P[Math.max(0, i - 1)], c = P[Math.min(13, i + 1)]; b.position.copy(P[i]); v1.copy(a).sub(c); b.rotation.set(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), Math.atan2(v1.x, v1.z), 0, 'YXZ'); } const z = this.zap > 0 ? this.zap / 0.9 * (Math.sin(t * 71) + Math.sin(t * 113) > -0.3 ? 1 : 0.15) : 0; E.shock.value = z * 1.4; this.glow.visible = z > 0; this.glow.material.uniforms.k.value = z * 0.5;
  }
  dispose() { this.glow.material.dispose(); super.dispose(); }
}

const ghost = (view, names, shade = false) => { for (const n of names) { const i = view.parts.indexOf(n); if (i >= 0) view.state.uHide.value |= 1 << i; } view.mesh.castShadow = shade; };
class Resident extends Pack {
  constructor(herd, kind, thing) { super(herd, kind, thing, null); this.cursor = herd.world.events.length; this.hit = 0; }
  view() { return this.herd.stage.props.views.get(this.thing.id); }
  events(kind) { const E = this.herd.world.events; for (; this.cursor < E.length; this.cursor++) if (E[this.cursor].kind === kind && E[this.cursor].thing === this.thing) this.hit = 1; }
}
class GoatPack extends Resident {
  constructor(...a) { super(...a); this.goat = new Quad('goat', this.rand); this.add(this.goat); }
  step(dt, k) {
    const t = this.thing, G = this.goat, p = this.herd.at(t, k), v = this.view(), act = t.act; if (v) ghost(v, ['bell', 'horns', 'coat']); this.events('butts'); this.hit = Math.max(0, this.hit - dt / 0.45); const chew = act === 'eat' ? 0.06 * Math.sin(G.t * 11) : 0, look = act ? null : this.watch(p.x, p.z, 5);
    G.update(dt, { x: p.x, y: this.floor(p.x, p.z), z: p.z, yaw: this.turned(), look, neck: act === 'eat' ? [0.95, 0.55, -0.35 + chew] : act === 'rest' ? [0.05, 0, 0] : [0, 0, 0], ears: act === 'run' ? 1 : 0, wag: act === 'eat' ? 0.6 : 0, jab: Math.sin(this.hit * Math.PI) });
  }
}
class EaglePack extends Resident {
  constructor(...a) { super(...a); this.eagle = new Bird('eagle', this.rand); this.add(this.eagle); this.hood = new THREE.Mesh(HOOD, shared.wrap(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.16, 0.05, 0.02), roughness: 0.42, side: THREE.DoubleSide }))); this.hood.scale.set(0.054, 0.060, 0.066); this.hood.position.set(0, 0.010, 0.022); this.hood.rotation.x = -0.35; this.eagle.bones.head.add(this.hood); this.seat = null; }
  step(dt, k) {
    const t = this.thing, E = this.eagle, v = this.view(), p = this.herd.at(t, k); if (t.type === 'golden_eagle') { if (v) ghost(v, v.parts); this.hood.visible = t.act === 'blind'; E.fly(dt, p.x, p.y, p.z, { flap: t.act === 'carry' || t.act === 'leave' ? 1.15 : Math.sin(E.t * 0.55) > 0.2 ? 0.10 : 0.8, floor: this.floor(p.x, p.z) }); return; }
    E.root.visible = !t.flown; if (v) ghost(v, ['eagle', 'hood'], true); if (t.flown || !v) return; this.seat ??= perchOf(v); this.events('mobs'); this.hit = Math.max(0, this.hit - dt / 1.1); this.hood.visible = !t.parts.hood.broken; const s = this.seat, q = this.local(s.x, s.z, k), look = this.hood.visible ? null : this.watch(q.x, q.z, 9); E.perch(dt, q.x, q.y + s.y, q.z, q.yaw, { look, hood: this.hood.visible, lunge: Math.sin(this.hit * Math.PI) });
  }
  dispose() { this.hood.material.dispose(); super.dispose(); }
}
function perchOf(view) { const g = view.mesh.geometry, P = g.attributes.position, S = g.attributes.surf, i = view.parts.indexOf('eagle'), b = new THREE.Box3(); for (let n = 0; n < P.count; n++) if (S.getY(n) === i) b.expandByPoint(v1.fromBufferAttribute(P, n)); return { x: (b.min.x + b.max.x) / 2, y: b.min.y + 0.028, z: (b.min.z + b.max.z) / 2 }; }

const PACKS = { dog: DogPack, horses: HorsePack, crows: CrowPack, bees: BeePack, eel: EelPack }, KEPT = { mountain_goat: GoatPack, eagle_perch: EaglePack, golden_eagle: EaglePack };
export class Animals {
  constructor(stage, world) { this.stage = stage; this.world = world; this.packs = []; this.prev = new Map(); this.known = new Set(); this.seen = -1; let s = 0x2f6e2b1; this.rand = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; this.find(); }
  find() { const w = this.world; this.seen = w.things.size; for (const t of w.things.values()) { if (this.known.has(t) || t.gone) continue; const Kept = KEPT[t.type], Kind = PACKS[t.def.animals]; if (Kept) { this.known.add(t); this.packs.push(new Kept(this, t.type, t)); } else if (Kind) { this.known.add(t); if (!t.fled && !w.animals.some(a => a.home === t && !a.harness)) this.packs.push(new Kind(this, t.def.animals, t, null)); } } }
  loose() { for (const a of this.world.animals) { if (this.known.has(a)) continue; this.known.add(a); const Kind = PACKS[a.kind], home = this.packs.find(p => p.kind === a.kind && p.thing && p.thing === a.home && (!p.animal || p.animal.harness)); if (home) home.let(a); else if (Kind) this.packs.push(new Kind(this, a.kind, null, a)); } }
  mark() { for (const p of this.packs) { const o = p.source, at = o.pos, q = this.prev.get(o); if (q) { q.x = at.x; q.y = at.y; q.z = at.z; } else this.prev.set(o, { x: at.x, y: at.y, z: at.z }); } }
  at(o, k) { const p = o.pos, q = this.prev.get(o); return q && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 1 ? { x: mix(q.x, p.x, k), y: mix(q.y, p.y, k), z: mix(q.z, p.z, k) } : { x: p.x, y: p.y, z: p.z }; }
  update(dt, blend) { if (!this.world) return; if (this.world.things.size !== this.seen) this.find(); if (this.world.animals.length) this.loose(); for (const p of this.packs) p.update(Math.min(dt, 0.15), blend); }
  dispose() { for (const p of this.packs) p.dispose(); this.packs.length = 0; this.prev.clear(); this.known.clear(); this.world = null; }
}
