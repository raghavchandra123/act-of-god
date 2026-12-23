import * as THREE from 'three';
import { KIND, TINT } from './sprites.js';
import { fill } from './plan.js';

const MAX = 420, SLICES = 7, KINDS = [['smoke', KIND.soot], ['steam', KIND.steam], ['powder', KIND.powder], ['flour', KIND.flour], ['gas', KIND.gas], ['fumes', KIND.fumes]], WHITE = new Set(['kitchen']);

export class Air {
  constructor(noise) {
    const g = new THREE.InstancedBufferGeometry(), col = name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; this.lo = col('lo'); this.hi = col('hi'); this.more = col('more'); this.hub = col('hub');
    this.uniforms = { uTime: { value: 0 }, uNoise: { value: noise }, uTint: { value: TINT } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 lo, hi, more, hub; varying vec4 vL, vH, vM, vB; varying vec3 vP; void main(){ vL=lo; vH=hi; vM=more; vB=hub; vP=vec3(mix(lo.x,hi.x,position.x),mix(lo.y,hi.y,position.y),lo.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
      fragmentShader: /* glsl */`
uniform float uTime; uniform sampler2D uNoise; uniform vec3 uTint[${TINT.length}]; varying vec4 vL, vH, vM, vB; varying vec3 vP;
vec4 roll(bool gas, float h, float lev, float den, vec3 c){
 float dg=vB.w, o=fract(vL.x*.173+vL.y*.291), tall=gas?1.8:1., L=max(vM.y,.16);
 vec4 A=texture2D(uNoise,vec2(vP.x*.050+vP.z*.008,vP.y*.075*tall+vP.z*.005)+o+vec2(uTime*.010,-uTime*.004));
 vec2 p=vec2(vP.x*.115-vP.z*.015,vP.y*.145*tall+vP.z*.012)+(A.rg-.5)*.22+o*2.3+vec2(-uTime*.013,uTime*.007); vec4 B=texture2D(uNoise,p);
 float b=A.r*.62+B.g*.38, away=vP.x-vB.x, near=mix(1.,mix(.55,1.30,exp(-min(away*away*.06,20.))),vB.y), low=1.-smoothstep(lev*.15,lev+.06,h+(b-.5)*.6), body=smoothstep(.43,.61,b+(near-1.)*.14);
 float fx=vB.z-vP.x, far=1./(1.+fx*fx*.035), side=clamp(.5+(B.g-texture2D(uNoise,p+vec2(clamp(fx*.5,-1.,1.)*vM.z*.045,.050-.035*vM.z)).g)*3.8,0.,1.);
 float a=den*low*near*(gas?.024+.006*dg+(.120+.13*dg)*body:.010+.004*dg+(.12+.22*dg)*body);
 if(!gas){ float y=vP.y-vL.y, top=.95+(A.g-.5)*.9+(b-.5)*.5, k=smoothstep(.38,.56,(lev-.08)/1.07)*(1.-.75*dg), up=(y-top)/.13; a+=den*(1.-smoothstep(top-.16,top+.10,y))*k*(.085+.10*body); L*=1.+.45*k*exp(-min(up*up,20.)); }
 a*=1.+.6*vM.w; if(gas){ float top=h+(b-.5)*.36-lev; a+=den*exp(-min(top*top*260.,40.))*step(lev,1.)*(.03+.08*B.g); }
 c=mix(c*(gas?vec3(.86,1.,.62):mix(vec3(1.),vec3(.68,.55,.38),vM.w))*mix(.30,1.14,side),(gas?vec3(.60,.80,.14):vec3(1.,.58,.22))*mix(.16,1.28,side),dg*.70)*L*mix(1.,.42+.80*far,vM.z);
 c+=vec3(1.,.40,.09)*vM.z*side*(.15+.85*body)*.70*far; c*=1.+.18*dg*sin(uTime*2.2+b*11.); a=.22*(1.-exp(-a/.22)); return vec4(c*a,a);
}
void main(){ int K=int(vL.w+.5); float h=clamp((vP.y-vL.y)/max(vH.y-vL.y,.01),0.,1.), lev=vH.z, den=vH.w, s=vM.x, way=fract(s*3.7)<.5?1.:-1.;
 if(K==${KIND.gas}||K==${KIND.flour}){ gl_FragColor=roll(K==${KIND.gas},h,lev,den,uTint[K]); return; }
 vec4 n=texture2D(uNoise,vP.xy*.072+vec2(s*.37+uTime*.0055*way,s*.71-uTime*.007)), m=texture2D(uNoise,vP.xy*.20+(n.rg-.5)*.20+vec2(s*1.3,-uTime*.019)); float w=n.r*.62+m.g*.38, a;
 bool sinks=K==${KIND.powder}||K==${KIND.fumes}; float cover=sinks?1.-smoothstep(lev-.15,lev+.12,h+(w-.5)*.36):smoothstep(1.-lev-.17,1.-lev+.14,h+(w-.5)*.36); vec3 c=uTint[K]*vM.y;
 if(K==${KIND.soot}){ a=cover*den*(.10+.30*w); c*=.40+.75*m.b; c+=vec3(.95,.27,.045)*vM.z*(1.-h*.55)*(.25+.75*m.g)*.32; }
 else if(K==${KIND.steam}){ vec2 q=vP.xy+vec2(uTime*.11*way,-uTime*.16); vec4 d=texture2D(uNoise,vec2(q.x*.050+s*.61,q.y*.11+s*.23)+(m.rg-.5)*.13); float full=den*den, wisp=smoothstep(.40-.10*full,.74-.06*full,d.r*.55+w*.45), up=smoothstep(1.-lev-.30,1.-lev+.45,h+(w-.5)*.5); a=den*up*(.012+.030*full+.20*wisp*wisp); c*=.42+.62*wisp; }
 else { a=cover*den*(.035+.24*smoothstep(.28,.72,w)); c*=.55+.65*m.b; }
 gl_FragColor=vec4(c*a,a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2.5; this.n = 0;
  }
  begin(time) { this.n = 0; this.uniforms.uTime.value = time; }
  slice(r, z, kind, level, density, seed, lit, fire, from = null, blaze = 0, danger = 0, white = 0) { if (this.n >= MAX) return; const n = this.n++; this.lo.setXYZW(n, r.min.x, r.min.y, z, kind); this.hi.setXYZW(n, r.max.x, r.max.y, level, density); this.more.setXYZW(n, seed, lit, fire, white); this.hub.setXYZW(n, from ?? 0, from === null ? 0 : 1, blaze, danger); }
  room(r, index, lit, fire, from = {}, blaze = 0) { for (let i = 0; i < SLICES; i++) for (const [name, kind] of KINDS) { const f = fill(name, r.air[name] / r.volume); if (f) this.slice(r, r.min.z + (r.max.z - r.min.z) * (i + 0.6) / (SLICES + 0.2), kind, f.level, f.density, index * 1.37 + i * 0.83 + kind * 0.29, lit, fire, from[name] ?? null, blaze, f.danger ?? 0, name === 'flour' && WHITE.has(r.id) ? 1 : 0); } }
  end() { const n = this.n; this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.lo, this.hi, this.more, this.hub]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
}
