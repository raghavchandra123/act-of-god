import * as THREE from 'three';
import { MOON } from '../landscape.js';
import { shardsOf, brightest } from './plan.js';
import panes from '../panes.json' with { type: 'json' };

const SLABS = 600, o = new THREE.Object3D(), m1 = new THREE.Matrix4(), blend = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const SKY = 'const vec3 MOONWARD=vec3(' + MOON.toArray().map(v => v.toFixed(4)).join() + '); vec3 night(vec3 d){ return mix(vec3(.09,.12,.20),vec3(.018,.030,.070),clamp(d.y*2.+.2,0.,1.)); }';

export class Glass {
  constructor(scene, noise) {
    const g = new THREE.BufferGeometry(), rim = [[-0.52, -0.38], [0.44, -0.5], [0.55, 0.16], [0.08, 0.56], [-0.34, 0.3]], P = [], E = [], T = []; for (let i = 0; i < 5; i++) { const a = rim[i], b = rim[(i + 1) % 5], n = P.length / 3; P.push(0, 0, 0, a[0], a[1], 0, b[0], b[1], 0); E.push(0, 1, 1); T.push(n, n + 1, n + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(T);
    this.lamp = new THREE.InstancedBufferAttribute(new Float32Array(SLABS * 4), 4); this.tone = new THREE.InstancedBufferAttribute(new Float32Array(SLABS * 3), 3); g.setAttribute('lamp', this.lamp); g.setAttribute('tone', this.tone);
    this.slabs = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...blend, vertexShader: `attribute float edge; attribute vec4 lamp; attribute vec3 tone; varying float vE; varying vec3 vP, vN, vO, vT; varying vec4 vL;
void main(){ vE=edge; vL=lamp; vT=tone; float h=fract(sin(dot(position.xy,vec2(12.99,78.23))+float(gl_InstanceID)*3.71)*43758.5453); vec3 q=vec3(position.xy*mix(1.,mix(.40,1.15,h),edge),0.); mat3 T=mat3(instanceMatrix); vec4 p=instanceMatrix*vec4(q,1.); vP=p.xyz; vO=T*q; vN=normalize(T*vec3(q.xy*.40,1.)+1e-5); gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: /* glsl */`varying float vE; varying vec3 vP, vN, vO, vT; varying vec4 vL; ${SKY}
void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.), F=.04+.70*pow(clamp(1.-nv,0.,1.),5.); vec3 R=reflect(-V,N), L=vL.xyz-vP; float ld=length(L), near=vL.w/(1.+.10*ld*ld); L/=max(ld,.01);
 float s=clamp(dot(N,normalize(L+V+1e-4)),0.,1.), flash=pow(s,110.)*7.+pow(s,16.)*.22, mo=clamp(dot(R,MOONWARD),0.,1.), rim=1.-smoothstep(0.,max(fwidth(vE)*1.5,.025),1.-vE), out1=.5+.5*dot(vO/max(length(vO),1e-4),L), lit=.22+.78*out1*out1;
 vec3 warm=vT*near, c=mix(night(R),warm*.55,1.-smoothstep(-.40,.10,R.z))*F+warm*flash+vec3(1.6,1.9,2.4)*pow(mo,90.)+(vec3(.16,.22,.25)+warm*.75)*rim*lit; float a=clamp(.03+F*.55+rim*lit*.45+min(1.,flash*near)*.5,0.,1.); gl_FragColor=vec4(c,a); }` }), SLABS); Object.assign(this.slabs, { count: 0, frustumCulled: false, renderOrder: 2.2 }); scene.add(this.slabs);
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.box = new THREE.InstancedBufferAttribute(new Float32Array(panes.length * 4), 4); this.hit = new THREE.InstancedBufferAttribute(new Float32Array(panes.length * 4), 4); q.setAttribute('box', this.box); q.setAttribute('hit', this.hit); q.instanceCount = 0;
    this.edge = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...blend, uniforms: { uNoise: { value: noise } }, vertexShader: 'attribute vec4 box, hit; varying vec4 vB, vH; varying vec3 vP; void main(){ vB=box; vH=hit; vP=vec3(mix(box.xz,box.yw,position.xy),.03); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
      fragmentShader: /* glsl */`varying vec4 vB, vH; varying vec3 vP; uniform sampler2D uNoise; ${SKY}
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
float tooth(float u, float d, float step, float tall, float s){ float i=floor(u/step), b=-9.; for(int k=-1;k<=1;k++){ float j=i+float(k), c=(j+.5+(h(j+s)-.5)*.7)*step, H=tall*(.12+h(j*1.7+s)*h(j*2.3+s+3.)*1.7), W=step*(.55+.5*h(j*3.1+s)), lean=(h(j*5.3+s)-.5)*step*1.3; b=max(b,(1.-d/max(H,.01))*W-abs(u-c-lean*d/max(H,.01))); } return b; }
void main(){ vec2 p=vP.xy; float s=vH.z; float b=max(max(tooth(p.x,p.y-vB.z,.30,.62,s),tooth(p.x,vB.w-p.y,.34,.42,s+11.)),max(tooth(p.y,p.x-vB.x,.36,.40,s+23.),tooth(p.y,vB.y-p.x,.36,.40,s+37.)));
 float aa=max(fwidth(b),.0008), keep=smoothstep(0.,aa*1.4,b); if(keep<.01) discard; vec4 gn=texture2D(uNoise,p*.55+s); float line=(1.-smoothstep(aa*.5,aa*1.7+.004,b))*mix(.10,1.,smoothstep(.40,.72,gn.r*.6+gn.g*.4)), bevel=exp(-b*26.)*.10; vec2 r=p-vH.xy; float an=atan(r.y,r.x+1e-5), crack=(1.-smoothstep(.0,max(fwidth(an),.004)*1.4,abs(fract(an*2.4+s)-.5)/2.4))*.5*step(length(r),2.6);
 vec3 d=normalize(vP-cameraPosition); d.z=-d.z; float f=.04+.5*pow(clamp(1.-abs(d.z),0.,1.),4.); vec3 c=night(d)*1.4*f+vec3(.62,.72,.74)*(line*.52+bevel+crack*.30); gl_FragColor=vec4(c*keep,clamp(f+line*.5+bevel*1.2+crack*.3,0.,1.)*keep); }` })); Object.assign(this.edge, { frustumCulled: false, renderOrder: 2.1, visible: false }); scene.add(this.edge); this.mesh = null; this.reset();
  }
  glaze(mesh) { this.mesh = mesh; }
  reset() { if (this.mesh && this.open.size) for (const i of this.open.keys()) this.shape(i, true); this.open = new Map(); this.falling = []; this.next = 0; this.lamps = []; this.slabs.count = 0; this.edge.geometry.instanceCount = 0; this.edge.visible = false; }
  shape(i, whole) { const P = this.mesh.geometry.attributes.position, [x0, x1, y0, y1] = panes[i]; [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], k) => P.setXY(i * 4 + k, whole ? x : x0, whole ? y : y0)); P.needsUpdate = true; }
  gone(at) { for (const i of this.open.keys()) { const [x0, x1, y0, y1] = panes[i]; if (at.x > x0 && at.x < x1 && at.y > y0 && at.y < y1) return true; } return false; }
  within(i, at) { const [x0, x1, y0, y1] = panes[i]; return at.x >= x0 && at.x <= x1 && at.y >= y0 && at.y <= y1; }
  smash(i, { at, dir, speed }, floors) {
    if (this.open.has(i)) return; const [x0, x1, y0, y1] = panes[i], n = this.open.size; this.open.set(i, n); if (this.mesh) this.shape(i, false);
    this.box.setXYZW(n, x0, x1, y0, y1); this.hit.setXYZW(n, at.x, at.y, (i * 7.31) % 19, 0); this.box.needsUpdate = this.hit.needsUpdate = true; this.edge.geometry.instanceCount = n + 1; this.edge.visible = true;
    for (const s of shardsOf({ x0, x1, y0, y1, z: 0 }, { at, dir, speed }, floors)) { const slot = this.next; this.next = (this.next + 1) % SLABS; this.falling[slot] = { ...s, rx: Math.random() * 0.4, ry: Math.random() * 0.4, rz: Math.random() * 6, wx: (Math.random() - 0.5) * (s.s < 0.1 ? 17 : 9), wy: (Math.random() - 0.5) * (s.s < 0.1 ? 13 : 7), long: 0.55 + Math.random() * 0.9, still: false }; this.slabs.count = Math.max(this.slabs.count, slot + 1); this.hold(slot); }
    this.lamp.needsUpdate = this.tone.needsUpdate = true;
  }
  light(lamps) { this.lamps = lamps; this.falling.forEach((p, i) => this.hold(i)); this.lamp.needsUpdate = this.tone.needsUpdate = true; }
  hold(i) { const l = brightest(this.falling[i], this.lamps); if (l) { this.lamp.setXYZW(i, l.x, l.y, l.z, l.power); this.tone.setXYZ(i, ...l.color); } else this.lamp.setXYZW(i, 0, 0, 0, 0); }
  step(dt, land) {
    this.falling.forEach((p, i) => {
      if (p.still) return; if (p.wait > 0) p.wait -= dt; else { p.vy -= 9.81 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; }
      if (p.y < p.floor + 0.015) { land(p); p.y = p.floor + 0.012 + (i % 9) * 0.0008; p.still = true; p.rx = -Math.PI / 2 + (Math.random() - 0.5) * 0.12; p.ry = 0; p.s *= 0.62; } o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, p.rz, 'XYZ'); o.scale.set(p.s, p.s * p.long, p.s); o.updateMatrix(); this.slabs.setMatrixAt(i, o.matrix); this.slabs.instanceMatrix.needsUpdate = true;
    });
  }
  warm(at) { this.slabs.setMatrixAt(0, m1.makeScale(0.001, 0.001, 0.001).setPosition(at)); this.slabs.count = 1; this.box.setXYZW(0, at.x, at.x + 0.01, at.y, at.y + 0.01); this.edge.geometry.instanceCount = 1; this.edge.visible = true; }
}
