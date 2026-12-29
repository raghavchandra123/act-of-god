import * as THREE from 'three';
import { MOON } from '../landscape.js';
import { brightest } from './plan.js';
import { fracture, MAX_TEETH } from './fracture.js';
import panes from '../panes.json' with { type: 'json' };

const SLABS = 600, G = 9.81, o = new THREE.Object3D(), normal = new THREE.Vector3(), up = new THREE.Vector3();
const blend = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const SKY = 'const vec3 MOONWARD=vec3(' + MOON.toArray().map(v => v.toFixed(4)).join() + '); vec3 night(vec3 d){ return mix(vec3(.09,.12,.20),vec3(.018,.030,.070),clamp(d.y*2.+.2,0.,1.)); }';
const triangle = () => new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3);
const attribute = (count, size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);

// The third offset follows from the centroid. Position holds barycentric
// weights, so a one-pixel bevel stays sharp even on a very narrow splinter.
const shardVertex = /* glsl */`
attribute vec4 corners, origin, lamp;
attribute vec3 tone;
varying vec3 vB, vP, vN, vO, vT, vCrack;
varying vec4 vL;
void main(){
  vB=position; vL=lamp; vT=tone;
  vec2 q=corners.xy*(vB.x-vB.z)+corners.zw*(vB.y-vB.z);
  vec4 p=instanceMatrix*vec4(q,0.,1.);
  vP=p.xyz; vO=p.xyz-instanceMatrix[3].xyz; vN=instanceMatrix[2].xyz;
  // Keep the hairline cracks on their original piece as it spins away.
  vCrack=vec3(q+origin.xy-origin.zw,distance(instanceMatrix[3].xyz,vec3(origin.xy,.03)));
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const shardFragment = /* glsl */`
varying vec3 vB, vP, vN, vO, vT, vCrack;
varying vec4 vL;
uniform sampler2D uNoise;
${SKY}
void main(){
  vec4 n=texture2D(uNoise,vCrack.xy*.73);
  float grain=smoothstep(.23,.77,.68*n.b+.32*n.a);
  vec3 px=vB/max(fwidth(vB),vec3(.00001));
  float edge=min(min(px.x,px.y),px.z);
  float rim=(1.-smoothstep(.0,.98,edge))*(.15+.85*grain);
  float free=smoothstep(.025,.26,vCrack.z);

  // Only the impact site is pulverised. Finer branches follow the break
  // and quickly lose their sparkle as the pieces separate.
  float radius=length(vCrack.xy), angle=atan(vCrack.y,vCrack.x+1e-6)*2.7+.35*n.b;
  float width=clamp(fwidth(angle),.01,.26);
  float rays=(1.-smoothstep(0.,width*.8,abs(fract(angle)-.5)))*(1.-smoothstep(.06,.2+.25*n.r,radius));
  float crush=(rays+1.4*exp(-radius*16.))*(1.-free);

  // Vary the reflection across a facet to keep glints local on long pieces.
  vec3 radial=vO/(.48+length(vO));
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN+radial*.18);
  if(dot(N,V)<0.) N=-N;
  float nv=clamp(dot(N,V),0.,1.), F=.04+.70*pow(1.-nv,5.);
  vec3 R=reflect(-V,N), L=vL.xyz-vP;
  float ld=length(L), near=vL.w/(1.+.10*ld*ld); L/=max(ld,.01);
  float s=clamp(dot(N,normalize(L+V+1e-4)),0.,1.), flash=pow(s,350.)*1.5+pow(s,22.)*.075;
  float out1=.5+.5*dot(radial,L), lit=.24+.78*out1*out1;
  // An intact crack scatters light along both edges. Once the pieces
  // separate, the bevel only catches the light when it turns towards us.
  float grazing=(1.-nv)*(1.-nv);
  rim*=mix(1.,.085+.52*grazing+.31*grain*grain,free);
  vec3 warm=vT*near;
  vec3 sky=night(R)+vec3(.16,.23,.32)*free*(.2+.8*grazing);
  vec3 c=mix(sky,warm*.43,1.-smoothstep(-.40,.10,R.z))*F;
  // A narrow band of cool sky reflects off the rotating cut faces.
  float band=1.-smoothstep(.02,.24,abs(R.y-.11));
  c+=vec3(.12,.19,.25)*free*band*(.13+grazing)*smoothstep(-.35,.32,R.z);
  vec3 glint=warm*flash+vec3(.52,.72,.94)*pow(clamp(dot(R,MOONWARD),0.,1.),290.);
  c+=glint/(1.+.8*max(glint.r,glint.b))+(vec3(.16,.22,.27)+warm*.48)*rim*lit+vec3(.18,.22,.25)*crush;
  gl_FragColor=vec4(c,clamp(.03+F*.55+rim*lit*.43+crush*.25+min(1.,flash*near)*.36,0.,1.));
}`;
const rimVertex = /* glsl */`
attribute vec4 base;
attribute vec2 tip;
varying vec2 vB, vP;
varying float vFrame;
void main(){
  vB=position.xy;
  vP=base.xy*position.x+base.zw*position.y+tip*position.z;
  vFrame=position.z*(base.x==base.z ? abs(tip.x-base.x) : abs(tip.y-base.y)*(tip.y>base.y ? .62 : 1.));
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,.03,1.);
}`;
const rimFragment = /* glsl */`
varying vec2 vB, vP;
varying float vFrame;
uniform sampler2D uNoise;
uniform vec4 uAir;
${SKY}
void main(){
  vec2 px=vB/max(fwidth(vB),vec2(.00001));
  float d=min(px.x,px.y);
  vec4 n=texture2D(uNoise,vP*.38);
  float rim=(1.-smoothstep(.1,1.15,d))*(.10+.65*smoothstep(.25,.8,n.b));
  // The remnant keeps the original frost at the frame, even after impact.
  float cold=(1.-uAir.z)*(.5+.5*uAir.w), range=(.05+.19*n.r+.08*n.g)*cold;
  float ice=(1.-smoothstep(0.,max(.001,range),vFrame))*(.25+.75*n.a)*cold;
  float frost=ice*(.19+.24*smoothstep(.2,.7,n.b+.3*n.a))+.11*(1.-smoothstep(.0,.016,vFrame));
  vec3 R=normalize(vec3(vP,.03)-cameraPosition); R.z=-R.z;
  float F=.04+.5*pow(clamp(1.-abs(R.z),0.,1.),4.);
  vec3 c=night(R)*1.4*F+vec3(.40,.53,.60)*(rim+.065*exp(-d*.32))+vec3(.36,.45,.58)*frost;
  gl_FragColor=vec4(c,min(1.,F+.55*rim+frost));
}`;

// Vertical offset of the lowest corner in the current orientation.
function lowest(p) {
  const e = o.matrix.elements, a = e[1] * p.ax + e[5] * p.ay, b = e[1] * p.bx + e[5] * p.by;
  return Math.min(a, b, -a - b);
}
function airborne(p, t) {
  o.position.set(p.x0 + p.vx * t, p.y0 + (p.vy - G * t / 2) * t, p.z0 + p.vz * t);
  o.rotation.set(p.wx * t, p.wy * t, p.wz * t); o.updateMatrix();
  return o.position.y + lowest(p) - p.floor - p.pad;
}
function outside(room, { x, z }) { return x < room.min.x || x > room.max.x || z > room.max.z; }

function touchDown(p, dt, land) {
  // Resolve the first corner to strike the floor, even in a fast-forward frame.
  let lo = Math.max(0, p.age - dt), hi = p.age;
  for (let j = 0; j < 8; j++) { const mid = (lo + hi) / 2; if (airborne(p, mid) > 0) lo = mid; else hi = mid; }
  airborne(p, hi);
  if (p.balcony && outside(p.balcony, o.position)) {
    p.floor = p.below; p.balcony = null;
    if (airborne(p, p.age) <= 0) touchDown(p, dt, land);
    return;
  }
  const q = o.quaternion.clone();
  normal.set(0, 0, 1).applyQuaternion(q);
  const flat = new THREE.Quaternion().setFromUnitVectors(normal, up.set(0, normal.y < 0 ? -1 : 1, 0)).multiply(q);
  const lift = Math.min(1.1, Math.max(0.12, (G * hi - p.vy) * 0.12));
  const { x, z } = o.position;
  p.contact = { x, z, t: hi, q, flat, lift, duration: 2 * lift / G + 0.13 };
  // Spawn the secondary splinters at the corner that touched, not at the centre.
  const m = o.matrix.elements, ay = m[1] * p.ax + m[5] * p.ay, by = m[1] * p.bx + m[5] * p.by;
  const low = Math.min(ay, by, -ay - by);
  const u = low === ay ? p.ax : low === by ? p.bx : -p.ax - p.bx;
  const v = low === ay ? p.ay : low === by ? p.by : -p.ay - p.by;
  land({ x: x + m[0] * u + m[4] * v, y: p.floor + p.pad, z: z + m[2] * u + m[6] * v, floor: p.floor });
}

function settle(p) {
  const h = p.contact, t = Math.min(p.age - h.t, h.duration);
  const slide = 0.075 * (1 - Math.exp(-9 * t)), hop = Math.max(0, (h.lift - G * t / 2) * t);
  o.quaternion.slerpQuaternions(h.q, h.flat, 1 - (1 - t / h.duration) ** 2);
  o.position.set(h.x + p.vx * slide, 0, h.z + p.vz * slide);
  if (p.balcony) o.position.clamp(p.balcony.min, p.balcony.max);
  o.updateMatrix(); o.position.y = p.floor + p.pad + hop - lowest(p); o.matrix.elements[13] = o.position.y;
  p.still = t >= h.duration;
}

export class Glass {
  constructor(scene, noise) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', triangle());
    g.setAttribute('corners', this.corners = attribute(SLABS, 4));
    g.setAttribute('origin', this.origin = attribute(SLABS, 4));
    g.setAttribute('lamp', this.lamp = attribute(SLABS, 4));
    g.setAttribute('tone', this.tone = attribute(SLABS, 3));
    const material = new THREE.ShaderMaterial({ ...blend, uniforms: { uNoise: { value: noise } }, vertexShader: shardVertex, fragmentShader: shardFragment });
    this.slabs = new THREE.InstancedMesh(g, material, SLABS);
    Object.assign(this.slabs, { count: 0, frustumCulled: false, renderOrder: 2.2 });
    const q = new THREE.InstancedBufferGeometry();
    q.setAttribute('position', triangle());
    q.setAttribute('base', this.base = attribute(panes.length * MAX_TEETH, 4));
    q.setAttribute('tip', this.tip = attribute(panes.length * MAX_TEETH, 2));
    this.edge = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...blend, uniforms: { uNoise: { value: noise }, uAir: { value: new THREE.Vector4() } }, vertexShader: rimVertex, fragmentShader: rimFragment }));
    Object.assign(this.edge, { frustumCulled: false, renderOrder: 2.1 });
    scene.add(this.slabs, this.edge); this.mesh = null; this.reset();
  }
  glaze(mesh) {
    this.mesh = mesh;
    if (mesh.material.uniforms?.uAir) this.edge.material.uniforms.uAir = mesh.material.uniforms.uAir;
  }
  reset() { if (this.mesh && this.open.size) for (const i of this.open.keys()) this.shape(i, true); this.open = new Map(); this.falling = []; this.next = 0; this.lamps = []; this.slabs.count = 0; this.edge.geometry.instanceCount = 0; this.edge.visible = false; }
  shape(i, whole) { const P = this.mesh.geometry.attributes.position, [x0, x1, y0, y1] = panes[i]; [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], k) => P.setXY(i * 4 + k, whole ? x : x0, whole ? y : y0)); P.needsUpdate = true; }
  gone(at) { for (const i of this.open.keys()) { const [x0, x1, y0, y1] = panes[i]; if (at.x > x0 && at.x < x1 && at.y > y0 && at.y < y1) return true; } return false; }
  within(i, at) { const [x0, x1, y0, y1] = panes[i]; return at.x >= x0 && at.x <= x1 && at.y >= y0 && at.y <= y1; }
  smash(i, hit, floors) {
    if (this.open.has(i)) return;
    const [x0, x1, y0, y1] = panes[i], { shards, rim } = fracture({ x0, x1, y0, y1 }, hit, floors);
    this.open.set(i, this.open.size); if (this.mesh) this.shape(i, false);
    for (const { a, b, tip } of rim) {
      const slot = this.edge.geometry.instanceCount++;
      this.base.setXYZW(slot, a.x, a.y, b.x, b.y); this.tip.setXY(slot, tip.x, tip.y);
    }
    this.base.needsUpdate = this.tip.needsUpdate = true; this.edge.visible = true;
    for (const p of shards) {
      const slot = this.next; this.next = (this.next + 1) % SLABS;
      Object.assign(p, { x0: p.x, y0: p.y, z0: p.z, age: -p.wait, still: false, contact: null,
        pad: 0.003 + (slot % 7) * 0.0006, balcony: p.vz > 0 && floors.balcony, below: floors.below ?? 0 });
      this.falling[slot] = p; this.hold(slot);
      this.corners.setXYZW(slot, p.ax, p.ay, p.bx, p.by);
      this.origin.setXYZW(slot, p.x, p.y, hit.at.x, hit.at.y);
      this.slabs.setMatrixAt(slot, o.matrix.makeTranslation(p.x, p.y, p.z));
      this.slabs.count = Math.max(this.slabs.count, slot + 1);
    }
    this.slabs.instanceMatrix.needsUpdate = this.corners.needsUpdate = this.origin.needsUpdate = this.lamp.needsUpdate = this.tone.needsUpdate = true;
  }
  light(lamps) { this.lamps = lamps; this.falling.forEach((p, i) => this.hold(i)); this.lamp.needsUpdate = this.tone.needsUpdate = true; }
  hold(i) { const l = brightest(this.falling[i], this.lamps); if (l) { this.lamp.setXYZW(i, l.x, l.y, l.z, l.power); this.tone.setXYZ(i, ...l.color); } else this.lamp.setXYZW(i, 0, 0, 0, 0); }
  step(dt, land) {
    if (dt <= 0) return;
    let changed = false;
    this.falling.forEach((p, i) => {
      if (p.still || (p.age += dt) <= 0) return;
      if (!p.contact && airborne(p, p.age) <= 0) touchDown(p, dt, land);
      if (p.contact) settle(p);
      p.x = o.position.x; p.y = o.position.y; p.z = o.position.z;
      this.slabs.setMatrixAt(i, o.matrix); changed = true;
    });
    if (changed) this.slabs.instanceMatrix.needsUpdate = true;
  }
  warm(at) {
    this.corners.setXYZW(0, -0.005, -0.005, 0.005, -0.005);
    this.slabs.setMatrixAt(0, o.matrix.makeTranslation(at.x, at.y, at.z)); this.slabs.count = 1;
    this.base.setXYZW(0, at.x, at.y, at.x + 0.01, at.y); this.tip.setXY(0, at.x + 0.005, at.y + 0.01);
    this.edge.geometry.instanceCount = 1; this.edge.visible = true;
  }
}
