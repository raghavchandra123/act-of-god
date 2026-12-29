import * as THREE from 'three';
import { discharge } from './discharge.js';
import { loadPack } from './pack.js';

export const SIZE = 2, FOLLOW = 0.86, CASES = 6, EJECT = 0.42, LAND = 0.46, RELOAD = 0.86;
export const cycleScale = reload => Math.min(1, (reload ?? 0.9) / 0.9);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (k, dt) => 1 - Math.exp(-k * dt), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const cycle = t => ({ lift: ease(0.20, 0.31, t) - ease(0.72, 0.84, t), back: ease(0.31, 0.44, t) - ease(0.56, 0.70, t) });
export const tilt = pitch => { const p = pitch + 0.012; return p * (p > 0 ? 0.36 : 0.25); };

const HEAD_V = /* glsl */`
attribute vec3 rest; attribute vec4 tone, lit, kind; varying vec3 vQ, vQN, vUp; varying vec4 vTone, vLit; flat varying vec4 vKind;`;
const BODY_V = /* glsl */`
vQ=rest; vQN=normal; vTone=tone; vLit=lit; vKind=kind; vUp=normalize(mat3(modelMatrix)*normal);`;
const HEAD_F = /* glsl */`
uniform sampler2D uNoise; uniform vec3 uHotel; varying vec3 vQ, vQN, vUp; varying vec4 vTone, vLit; flat varying vec4 vKind; float sRough=.6, sMetal=0., sH=0.; vec3 sGlow=vec3(0.);
vec4 tri(vec3 p){ vec3 w=pow(abs(vQN),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(uNoise,p.zy)*w.x+texture2D(uNoise,p.xz)*w.y+texture2D(uNoise,p.xy)*w.z; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rule(float d,float w){ float f=fwidth(d)+1e-6; return (1.-smoothstep(w-f*.5,w+f*.8,abs(d)))*min(1.,w*2.2/f); }
float weave(vec2 p,float s){ vec2 q=p*s; float k=.5+.5*sin(q.x*6.2832)*sin(q.y*6.2832); return mix(k,.5,smoothstep(.18,.5,max(fwidth(q.x),fwidth(q.y)))); }
vec2 hatch(vec2 p,float s){ vec2 q=vec2(p.x+p.y,p.x-p.y)*s, f=abs(fract(q)-.5)*2.; float far=smoothstep(.2,.55,max(fwidth(q.x),fwidth(q.y))); return vec2(mix(smoothstep(.0,.5,min(f.x,f.y)),.75,far),far); }`;
const MAP = /* glsl */`
{ vec3 c=vTone.rgb*vTone.rgb; sRough=vTone.a; sMetal=vKind.z; int K=int(vKind.x+.5); bool alt=vKind.y>.5; vec4 a=tri(vQ*2.1), b=tri(vQ*9.7), d=tri(vQ*31.);
if(K==0){ c*=.9+.2*b.g; sRough=clamp(sRough+(b.a-.5)*.14,.04,1.); sH=d.b*.00012*step(.3,sRough); }
else if(K==1){ vec2 u=alt?vQ.xy:vec2(vQ.y+vQ.x*.55,vQ.z); float w=texture2D(uNoise,u*vec2(3.7,.75)).r, v=texture2D(uNoise,u*vec2(11.,1.3)+.37).g, p=texture2D(uNoise,u*vec2(44.,2.3)).a, r=.5+.5*sin(u.x*150.+w*26.+v*9.);
 c*=vec3(1.24,.76,.46)*mix(.50,1.42,r*.55+p*.45); c=mix(c,vec3(.030,.013,.008),smoothstep(.52,.78,w*.6+v*.45)*.72); sRough=clamp(sRough*(.72+.6*p),.12,1.); sH=p*.00010;
 if(!alt){ float fore=smoothstep(-.236,-.234,vQ.z)*(1.-smoothstep(-.088,-.086,vQ.z))*(1.-smoothstep(-.0155,-.0135,vQ.y)), grip=smoothstep(.222,.224,vQ.z)*(1.-smoothstep(.301,.303,vQ.z))*(1.-smoothstep(-.039,-.036,vQ.y)), m=max(fore,grip); vec2 h=hatch(vec2(vQ.y*1.25,vQ.z*.62),230.); c*=mix(1.,mix(.42,1.05,h.x),m); sRough=mix(sRough,.6,m*.8); sH+=m*h.x*.00035*(1.-h.y); } }
else if(K==2){ float worn=smoothstep(.40,.95,vLit.w*.95+(b.g-.5)*.75), s=smoothstep(.80,.93,texture2D(uNoise,vec2(vQ.z*3.+vQ.x*9.,(vQ.y+vQ.x)*70.)).a)*.35; if(alt){ bool dial=abs(vQ.z-.045)<.0205; vec2 k=abs(vQ.x)>.1?vec2(vQ.x+vQ.y,vQ.z):vQ.y>.15?vec2(atan(vQ.x,vQ.z)*.0228,vQ.y):dial&&vQ.y>.069&&vQ.x>-.0145?vec2(atan(vQ.x,vQ.z-.045)*.0158,vQ.y):dial?vec2(atan(vQ.y-.054,vQ.z-.045)*.0158,vQ.x):vec2(atan(vQ.x,vQ.y-(vQ.z<-.3?0.:.054))*.0232,vQ.z), h=hatch(k,260.); c*=mix(.45,1.25,h.x); sH+=h.x*.00030*(1.-h.y); worn=max(worn,smoothstep(.75,1.,h.x)*.28*(1.-h.y)); }
 c=mix(c,vec3(.40,.41,.43),clamp(worn*.8+s,0.,1.)); c*=.82+.36*a.g; sRough=clamp(mix(sRough,.30,worn)+(b.b-.5)*.24+(d.r-.5)*.08,.10,1.); }
else if(K==3){ bool turned=vKind.w<.5; float s=texture2D(uNoise,turned?vec2(vQ.y*52.,(vQ.x+vQ.z)*.6):vec2(dot(vQ,vec3(.9,34.,31.)),dot(vQ,vec3(1.7,.2,.3)))).b; c*=turned?.94+.10*s:.80+.28*s; if(turned) sMetal=.55; c*=mix(1.,.45,smoothstep(.62,.80,a.r*.5+b.g*.5)*.5); sRough=clamp(sRough+(s-.5)*.22+(a.g-.5)*.16,.09,1.); sH=s*.00004; }
else if(K==4){ float g=smoothstep(.30,.70,d.b), k=smoothstep(.55,.75,b.r); c*=mix(.62,1.12,g)*(.82+.36*a.r); c=mix(c,c*1.7+vec3(.02,.01,.006),smoothstep(.45,.95,vLit.w+(b.g-.5)*.6)*.6); sRough=clamp(sRough+(1.-g)*.22-k*.10,.2,1.); sH=g*.00022;
 float e=vQ.z>.3?min(abs(vQ.z-.3795),abs(vQ.z-.5585)):min(abs(vQ.y-.0345),abs(vQ.y-.1250)), an=vQ.z>.3?atan(vQ.x,vQ.y+.06)*.045:atan(vQ.x,vQ.z)*.0366, st=alt?0.:rule(e,.00065)*smoothstep(.30,.42,abs(fract(an/.0046)-.5)*2.); c=mix(c,vec3(.52,.44,.30),st*.85); sH+=(st*.0004-(alt?0.:rule(e,.0014))*.0003); }
else if(K==5){ vec4 q=texture2D(uNoise,vQ.xz*.9), e=tri(vQ*5.3); c*=(.86+.18*q.r)*(.94+.10*e.g); sH=q.b*.006+e.b*.0016+d.a*.0005; vec2 g=floor(vQ.xz*420.+vQ.y*300.); float r=hash(g), gl=step(.986,r)*pow(max(0.,.5+.5*sin(r*4e4+dot(normalize(vViewPosition),vec3(41.,67.,53.))*(3.+r*5.))),14.); sGlow+=vec3(.55,.72,1.)*gl*.55*vLit.y; }
else if(K==6){ float w=weave(vQ.xz,300.); c*=.78+.34*w; vec2 f=vec2(abs(mod(vQ.x+1.5,.22)-.11),abs(mod(vQ.z+3.,.20)-.10)); float fold=max(rule(f.x,.0016),rule(f.y,.0016)); c=mix(c,c*2.1+vec3(.010,.012,.010),fold*.55+smoothstep(.55,.85,a.r)*.22); vec2 lo=vec2(vQ.x+1.11,vQ.z+2.026), hi=vec2(-.35-vQ.x,-1.47-vQ.z); float e=min(min(lo.x,hi.x),min(lo.y,hi.y)), st=rule(e-.044,.0008)*step(.4,fract((e==lo.x||e==hi.x?vQ.z:vQ.x)/.0075)); c=mix(c,vec3(.24,.25,.20),st*.7); sH=w*.00016+rule(e-.044,.003)*-.0004; sRough=clamp(.62+.25*a.g-fold*.1,.3,1.);
 float dust=smoothstep(.50,.80,b.r*.55+a.g*.35+(1.-smoothstep(.0,.10,e))*.42); c=mix(c,vec3(.60,.68,.80),dust*.8); sRough=mix(sRough,.85,dust); sH+=dust*.0008; }
else if(K==7){ vec2 u=vQ.xy; vec3 ink=vec3(.016,.041,.275); c*=.94+.08*b.g; float x=1.-smoothstep(.0945,.0950,abs(u.x)), l=0.; l=max(l,rule(u.y-.2360,.0008)); l=max(l,rule(u.y-.2335,.0004)); for(int i=0;i<2;i++) l=max(l,rule(u.y-(.2145-float(i)*.0170),.00045)); l=max(l,rule(u.y-.1885,.00045)); l=max(l,rule(u.y-.0880,.00045)); l=max(l,rule(u.y-.0330,.0005)*step(0.,u.x)); l=max(l,rule(u.x-.0050,.00045)*step(.0880,u.y)*step(u.y,.1885)); for(int i=0;i<4;i++) l=max(l,rule(u.y-(.1720-float(i)*.0190),.0004)*step(.0050,u.x)); c=mix(c,ink,l*x*.85);
 float row=floor((u.y+.0018)/.0190), v=fract((u.y+.0018)/.0190)*.0190, wr=(texture2D(uNoise,vec2(u.x*3.1+row*.37,row*.21)).a-.5)*.0085+.0060, word=step(.36,texture2D(uNoise,vec2(floor(u.x*62.)*.043,row*.31)).r); float hand=rule(v-wr,.00045)*step(.0120,u.x)*step(u.x,.0900)*step(.1000,u.y)*step(u.y,.1850)*word; c=mix(c,vec3(.010,.012,.020),hand*.8); sRough=.8; }
else if(K==8){ float w=weave(vQ.xz,430.), e=.0590-max(abs(vQ.x),abs(vQ.z)); c*=.88+.14*w; c=mix(c,vec3(.020,.035,.105),max(rule(e-.0100,.0013),rule(e-.0135,.0004))*step(.5,vQN.y)*.9); c*=1.-.35*rule(e-.0050,.0004)*step(.5,fract((vQ.x+vQ.z)/.0030)); sH=w*.00006; }
else if(K==9){ c=mix(c*.9,c*2.8+vec3(.004,.022,.018),vLit.w); c=mix(c,vec3(.34,.42,.50),smoothstep(.62,.95,vLit.w)*.40); }
else if(K==10){ vec2 q=vQ.xy-vec2(0.,.054); float r=length(q)/.0195; c=vec3(.006,.008,.016); sRough=.05; sGlow+=vec3(.020,.012,.045)*smoothstep(.2,1.,r)*(1.-smoothstep(.86,1.,r))+uHotel*.10*(1.-smoothstep(.0,.34,length(q/.0195-vec2(-.22,.18)))); }
else if(K==11){ c*=.8+.5*smoothstep(.7,1.,length(vQ.xz)/.0317); }
if(vKind.w>.5){ float up=smoothstep(-.1,.95,vUp.y), away=mix(.34,1.,1.-smoothstep(-.42,.26,vQ.z)), f=smoothstep(.60,.96,up*.52*away+b.r*.40+d.g*.26*away-(1.-away)*.10)*step(vQ.z,.36); f*=(.55+.45*d.b)*(K==1?.06:1.); c=mix(c,vec3(.56,.65,.78),f*.86); sMetal*=1.-f*.92; sRough=mix(sRough,.80,f); sH+=f*(.00010+.00016*d.a); }
roomAO=mix(1.,smoothstep(.02,.92,vLit.x),.94); sH*=${SIZE.toFixed(1)}; diffuseColor.rgb=c; }`;
const BUMP = /* glsl */`{ vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition), r1=cross(vy,normal), r2=cross(normal,vx); float det=dot(vx,r1); vec3 bent=abs(det)*normal-sign(det)*(dFdx(sH)*r1+dFdy(sH)*r2); if(dot(bent,bent)>1e-24) normal=normalize(bent); }`;
const GLOW = /* glsl */`{ vec3 nW=inverseTransformDirection(geometryNormal,viewMatrix), vW=inverseTransformDirection(geometryViewDir,viewMatrix), hW=normalize(vec3(0.,.24,-1.)); float edge=pow(1.-clamp(dot(nW,vW),0.,1.),2.6), wrapped=clamp((dot(nW,hW)+.42)/1.42,0.,1.); vec3 warm=uHotel*vLit.z; IncidentLight hl; hl.visible=true; hl.direction=normalize((viewMatrix*vec4(hW,0.)).xyz); hl.color=warm*mix(.07,.34,sMetal); RE_Direct(hl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); reflectedLight.directDiffuse+=warm*wrapped*edge*(abs(vKind.x-5.)<.5?.34:abs(vKind.x-9.)<.5?.10:abs(vKind.x-1.)<.5?.42:.62)*material.diffuseContribution; }
#include <lights_fragment_end>`;

function makeMaterial({ noise, lighting, envs }, hotel) {
  const m = lighting.wrap(new THREE.MeshStandardMaterial({ envMap: envs.night, envMapIntensity: 2.2, side: THREE.DoubleSide }), { room: 13 }), go = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    go(s, r); Object.assign(s.uniforms, { uNoise: { value: noise }, uHotel: { value: hotel } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${BODY_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD_F}`).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sMetal;').replace('#include <normal_fragment_maps>', BUMP).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=sGlow;').replace('directLight.color*=texelFetch', 'directLight.color*=vLit.y*1.6*texelFetch').replace('#include <lights_fragment_end>', GLOW);
  };
  m.customProgramCacheKey = () => 'perch'; return m;
}

function steam(noise, seed) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNoise: { value: noise }, uTime: { value: 0 }, uAmount: { value: 0 }, uBend: { value: 0 }, uSeed: { value: seed } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform sampler2D uNoise; uniform float uTime,uAmount,uBend,uSeed;
    void main(){ float y=clamp(vU.y,0.,1.), t=uTime; vec2 w=texture2D(uNoise,vec2(uSeed,y*.22-t*.055)).rg-.5; float x=vU.x-.5-(w.x*.34+w.y*.12+uBend)*y; float n=texture2D(uNoise,vec2(x*.55+uSeed,y*.30-t*.085)).g*.6+texture2D(uNoise,vec2(x*1.5-uSeed,y*.62-t*.15)).b*.4; float body=1.-smoothstep(0.,mix(.085,.27,y),abs(x)), a=body*smoothstep(.40,.78,n)*smoothstep(0.,.10,y)*pow(1.-y,1.35); gl_FragColor=vec4(vec3(.34,.42,.56),a*uAmount); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), m); mesh.renderOrder = 6; mesh.visible = false; return mesh;
}

function geometry({ head, attrs: A }, name) {
  const { v: [v0, n], t: [t0, k] } = head.items[name], part = (a, w) => a.slice(v0 * w, (v0 + n) * w), g = new THREE.BufferGeometry(), S = part(A.S, 4), H = part(A.H, 1), lit = new Uint8Array(n * 4), kind = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const b = S[i * 4]; lit.set([S[i * 4 + 2], S[i * 4 + 3], H[i], S[i * 4 + 1]], i * 4); kind.set([b & 31, (b >> 5) & 1, (b >> 6) & 1, b >> 7], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(part(A.P, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(part(A.N, 3), 3)); g.setAttribute('rest', new THREE.BufferAttribute(part(A.Q, 3), 3)); g.setAttribute('tone', new THREE.BufferAttribute(part(A.C, 4), 4, true)); g.setAttribute('lit', new THREE.BufferAttribute(lit, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 4)); g.setIndex(new THREE.BufferAttribute(A.T.slice(t0 * 3, (t0 + k) * 3), 1)); return g;
}

const at = new THREE.Vector3(), back = new THREE.Vector3();

export class Perch {
  constructor(pack, stage) {
    this.stage = stage; this.head = pack.head; this.shown = true; this.warm = new THREE.Vector3(); const m = (this.material = makeMaterial(stage, this.warm)), mesh = name => { const q = new THREE.Mesh(geometry(pack, name), m); q.frustumCulled = false; q.name = name; return q; };
    this.root = new THREE.Group(); this.root.name = 'perch'; this.root.scale.setScalar(SIZE); this.root.rotation.order = 'YXZ'; this.rifle = new THREE.Group(); this.rifle.rotation.order = 'YXZ'; const inner = new THREE.Group(); inner.position.fromArray(pack.head.rest.pivot).negate(); this.bolt = mesh('bolt'); inner.add(mesh('rifle'), this.bolt); this.rifle.add(inner); this.root.add(mesh('still'), this.rifle);
    const shell = mesh('case'); this.cases = Array.from({ length: CASES }, () => { const q = shell.clone(); q.visible = false; this.root.add(q); return { mesh: q, age: Infinity, from: new THREE.Vector3(), to: null, spin: 0 }; }); this.tea = steam(stage.noise, 0.13); this.tea.position.fromArray(pack.head.cup); this.tea.scale.set(0.15, 0.24, 1); this.puff = steam(stage.noise, 0.61); this.puff.scale.set(0.11, 0.15, 1); this.gas = discharge(stage.noise);
    this.root.add(this.tea, this.puff, this.gas); this.reset(null);
  }
  reset(world) { this.world = world; this.time = 0; this.since = Infinity; this.scale = 1; this.kick = 0; this.recoil = this.push = this.slide = 0; this.x = this.yaw = this.pitch = null; this.next = 0; this.spent = false; this.gas.visible = false; for (const c of this.cases) { c.age = Infinity; c.mesh.visible = false; } }
  fire(reload) {
    this.since = 0; this.scale = cycleScale(reload); this.spent = true; this.push += 1.25;
    if (!this.root.visible) return;
    this.rifle.updateMatrix();
    const u = this.gas.material.uniforms;
    this.gas.position.set(0, 0, -.775).sub(back.fromArray(this.head.rest.pivot)).applyMatrix4(this.rifle.matrix);
    u.uAxis.value.set(0, 0, -1).transformDirection(this.rifle.matrix);
    u.uSeed.value = (this.next * .618) % 1;
    u.uDrift.value = this.stage.weather?.wind ?? .3;
    this.gas.visible = true;
  }
  eject() {
    const c = this.cases[this.next % CASES], i = this.next++; this.rifle.updateMatrix(); c.from.fromArray(this.head.port).sub(back.fromArray(this.head.rest.pivot)).applyMatrix4(this.rifle.matrix); c.to = this.head.spots[i % this.head.spots.length]; c.age = 0; c.spin = (i * 0.618) % 1; c.mesh.visible = true; this.hot = c;
  }
  update(dt, view, reload) {
    const { stage, rifle, root, head: { rest } } = this; if (stage.world !== this.world) this.reset(stage.world); if (view.kick > this.kick + 0.25) this.fire(reload); this.kick = view.kick; this.time += dt; this.since += dt;
    const elapsed = this.since / this.scale;
    // Integrate the damped spring exactly so the kick has the same height on
    // a slow frame as on a high-refresh display.
    const w = Math.sqrt(250 - 12 * 12), decay = Math.exp(-12 * dt);
    const cs = Math.cos(w * dt), sn = Math.sin(w * dt) / w, { recoil, push } = this;
    this.recoil = decay * (cs * recoil + sn * (push + 12 * recoil));
    this.push = decay * (cs * push - sn * (250 * recoil + 12 * push));
    if (this.x === null || Math.abs(view.x - this.x) > 3 || view.k > 0.9) { this.x = view.x; this.yaw = view.yaw; this.pitch = view.pitch; this.slide = 0; }
    const speed = dt > 0 ? (view.x - this.x) / dt : 0; this.x = view.x; this.slide += (clamp(speed * 0.011, -0.10, 0.10) - this.slide) * damp(8, dt); this.yaw += (view.yaw - this.yaw) * damp(11, dt); this.pitch += (view.pitch - this.pitch) * damp(11, dt);
    root.visible = this.shown && view.k < 0.9;
    if (this.gas.visible) {
      this.gas.visible = root.visible && this.since < 1;
      this.gas.material.uniforms.uAge.value = this.since;
    }
    if (this.spent && elapsed >= EJECT) {
      this.spent = false; this.eject();
      // Only the portion of the frame after the bolt opens is flight time.
      this.hot.age = this.since - EJECT * this.scale - dt;
    }
    this.fly(dt); if (!root.visible) return;
    const lagY = clamp(view.yaw - this.yaw, -0.07, 0.07), lagP = clamp(view.pitch - this.pitch, -0.05, 0.05), T = this.time, calm = view.steady ?? 1, drop = ease(0, 0.9, view.k) * 0.45, lit = stage.lighting.level; this.warm.set(1, 0.56, 0.27).multiplyScalar(0.62 * lit.slice(0, 10).reduce((s, v) => s + v, 0) / 10);
    root.position.copy(view.camera.position); root.position.y -= (drop + Math.abs(this.slide) * 0.30) * SIZE; root.rotation.set(0, view.yaw * FOLLOW - lagY * 0.45, this.slide * 0.22); root.translateX(-this.slide * SIZE);
    rifle.rotation.set(rest.pitch + tilt(view.pitch) - lagP * 0.6 + (Math.sin(T * 1.1) * 0.0022 + Math.sin(T * 2.7) * 0.0008) * calm + this.recoil * 1.7, rest.yaw + view.yaw * (1 - FOLLOW) - lagY * 0.85 + Math.sin(T * 0.73 + 1) * 0.0020 * calm, -lagY * 0.5 - this.slide * 0.5 - this.recoil * 0.8); rifle.position.fromArray(rest.at).add(at.set(0, 0, this.recoil).applyEuler(rifle.rotation)); rifle.position.y += Math.sin(T * 1.1 + 0.6) * 0.0009 * calm;
    const b = cycle(elapsed); this.bolt.position.z = b.back * 0.082; this.bolt.rotation.z = -b.lift * 1.12;
    const bend = (stage.weather?.wind ?? 0.3) * 0.12 - this.slide * 3; this.tea.visible = true; this.tea.material.uniforms.uTime.value = this.puff.material.uniforms.uTime.value = T; this.tea.material.uniforms.uAmount.value = 0.75; this.tea.material.uniforms.uBend.value = this.puff.material.uniforms.uBend.value = clamp(bend, -0.4, 0.4); root.updateMatrixWorld(true);
  }
  fly(dt) {
    for (const c of this.cases) {
      if (c.age === Infinity) continue; c.age += dt; const t = Math.min(1, c.age / LAND), q = c.mesh, [x, y, z] = c.to, s = c.spin * 6.283, over = ease(LAND, LAND + 0.16, c.age); q.position.set(c.from.x + (x - c.from.x) * t, c.from.y + (y - c.from.y) * t * t + 0.25 * t * (1 - t) + 0.004 - over * 0.0015, c.from.z + (z - c.from.z) * t); q.rotation.set(0.12 + (1 - t) * 17, s + (1 - t) * 5, (1 - t) * 6);
    }
    const h = this.hot, age = h ? h.age - LAND : -1; this.puff.visible = age > 0 && age < 3.4 && h.age !== Infinity; if (this.puff.visible) { this.puff.position.set(h.to[0], h.to[1] + 0.004, h.to[2]); this.puff.material.uniforms.uAmount.value = ease(0, 0.12, age) * (1 - ease(0.7, 3.4, age)) * 0.95; }
  }
}

export async function loadPerch(stage) { const p = new Perch(await loadPack('./perch'), stage); stage.scene.add(p.root); return p; }
