import * as THREE from 'three';
import { ROOMS } from '../sim/hotel.js';
import { MOON } from './landscape.js';

const W = 192, FIRST = 12, MAX = 24, CELLS = 64, SPLIT = [16, 2, 4], SLOTS = 16, NONE = 31, GRID = 4, TILE = 1024, IN = ROOMS.findIndex(r => r.outdoors), KNEE = 1.6, BEND = 0.6;
const GLASS = { x: -42, wide: 78, high: 9.75, w: 2048, h: 256 }, f = v => v.toFixed(4);
export const INDEX = Object.fromEntries(ROOMS.map((r, i) => [r.id, i])), INDOORS = IN;

const VERT_HEAD = /* glsl */`
flat varying float vRoom, vFig; varying vec3 vWP, vRU; uniform sampler2D uRooms; uniform float uRoom;
float findRoom(vec3 p){ for(int i=0;i<${ROOMS.length};i++){ vec4 a=texelFetch(uRooms,ivec2(8,i),0), b=texelFetch(uRooms,ivec2(9,i),0); if(all(greaterThanEqual(p,a.xyz-vec3(.3,.6,.3)))&&all(lessThanEqual(p,b.xyz+vec3(.3,.6,.3)))) return float(i); } return ${INDEX.terrace}.; }`;
const VERT_BODY = /* glsl */`
{ vec4 wp=vec4(transformed,1.), org=vec4(0.,.05,0.,1.);
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp; org=instanceMatrix*org;
#endif
 vWP=(modelMatrix*wp).xyz; vRoom=uRoom>=0.?uRoom:findRoom((modelMatrix*org).xyz); vec3 a=texelFetch(uRooms,ivec2(8,int(vRoom+.5)),0).xyz, b=texelFetch(uRooms,ivec2(9,int(vRoom+.5)),0).xyz; vRU=(vWP-a)/(b-a);
#ifdef USE_SKINNING
 vFig=1.;
#else
 vFig=0.;
#endif
}`;
const FRAG_HEAD = /* glsl */`
flat varying float vRoom, vFig; varying vec3 vWP, vRU; uniform sampler2D uRooms, uGlass; uniform sampler2DShadow uShadow; uniform float uVale; float roomAO=1., roomCalm=0.;
const vec4 BAY[${IN}]=vec4[${IN}](${ROOMS.slice(0, IN).map(r => `vec4(${[r.min.x, r.max.x, r.min.y, r.max.y].map(f)})`)});
const float LEDGE[${IN}]=float[${IN}](${ROOMS.slice(0, IN).map(r => f(ROOMS.some(b => b.balcony && b.min.x === r.min.x && b.min.y === r.min.y) ? r.min.y + 0.9 : r.min.y))});
float within(vec4 b, vec2 q, vec2 e){ vec2 a=smoothstep(b.xz-e,b.xz+e,q), c=1.-smoothstep(b.yw-e,b.yw+e,q); return a.x*a.y*c.x*c.y; }
float roomShadow(int R, vec3 p){ vec4 c0=texelFetch(uRooms,ivec2(4,R),0); if(c0==vec4(0.)) return 1.; mat4 M=mat4(c0,texelFetch(uRooms,ivec2(5,R),0),texelFetch(uRooms,ivec2(6,R),0),texelFetch(uRooms,ivec2(7,R),0)); vec4 q=M*vec4(p,1.); q.xyz/=max(q.w,1e-4); vec2 u=q.xy*.5+.5; if(any(lessThan(u,vec2(.004)))||any(greaterThan(u,vec2(.996)))) return 1.; float z=q.z*.5+.5-.0009, s=0.; vec2 cell=vec2(float(R%${GRID}),float(R/${GRID})); float an=roomCalm>0.?0.:fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.2832; int N=roomCalm>0.?12:5;
 for(int i=0;i<N;i++){ float r=sqrt((float(i)+.5)/float(N))*3.4/${TILE}., a=an+float(i)*2.39996; s+=texture(uShadow,vec3((cell+clamp(u+vec2(cos(a),sin(a))*r,.002,.998))/${GRID}.,z)); } return s/float(N); }
float moonGate(int R){ return R<${IN}?within(BAY[R],vWP.xy+vec2(${f(MOON.x / MOON.z)},${f(MOON.y / MOON.z)})*max(-vWP.z,0.),vec2(.05)):1.; }
vec3 spill(vec3 p, vec3 n, out vec3 near){
 vec3 s=vec3(0.); near=vec3(0.); float z=max(p.z,0.);
 for(int i=0;i<${IN};i++){
  vec4 b=BAY[i]; float D=11., t=D/(D+z), pen=.45*(1.-t); vec3 P=vec3((b.x+b.y)*.5,b.z+(b.w-b.z)*1.9,-D); vec2 q=mix(P.xy,p.xy,t), o=max(max(b.xz-p.xy,p.xy-b.yw),vec2(0.)); float off=dot(o,o)+z*z;
  if(z>2.3) b.z=LEDGE[i]; bool lit=q.x>b.x-.6&&q.x<b.y+.6&&q.y>b.z-.6&&q.y<b.w+.6; if(!lit&&off>80.) continue;
  vec3 c=texelFetch(uRooms,ivec2(10,i),0).rgb; if(c.r+c.g+c.b<.003) continue;
  if(lit){ vec3 d=P-p; float l2=dot(d,d), nl=dot(n,d)*inversesqrt(l2+1e-4); if(nl>0.) s+=c*(nl*within(b,q,vec2(.03+pen*.6))*textureLod(uGlass,vec2((q.x-(${f(GLASS.x)}))/${f(GLASS.wide)},q.y/${f(GLASS.high)}),log2(max(1.,pen*${f(GLASS.w / GLASS.wide)}))).r*194./(l2+1.)); }
  if(off<80.){ c*=1.-smoothstep(0.,.5,p.y-b.w)*smoothstep(.1,.5,n.y); float a=1./(1.+off*.11)-.102; near+=c*a; s+=c*(a*.30*clamp((.35-n.z)/1.35,0.,1.)*smoothstep(0.,.5,p.z)+.20*exp(-1.5*(o.x+o.y))*(1.-smoothstep(0.,3.2,z))); }
 } return s*smoothstep(-1.5,-.3,p.z); }`;
const LIGHTS = /* glsl */`
{ int R=int(vRoom+.5); bool fig=vFig>.5, inside=R<${IN}; vec4 amb=texelFetch(uRooms,ivec2(0,R),0), flo=texelFetch(uRooms,ivec2(1,R),0), kp=texelFetch(uRooms,ivec2(2,R),0), kc=texelFetch(uRooms,ivec2(3,R),0), look=texelFetch(uRooms,ivec2(10,R),0);
 vec3 nW=inverseTransformDirection(geometryNormal,viewMatrix), vW=inverseTransformDirection(geometryViewDir,viewMatrix), u=clamp(vRU,0.,1.), warm=vec3(0.); IncidentLight rl; rl.visible=true; float ao=roomAO, shade=1.;
 if(fig) shade=inside?1.35:2.6; else if(inside) shade=mix(.42,1.,smoothstep(0.,.24,u.x)*(1.-smoothstep(.76,1.,u.x)))*(1.-.52*smoothstep(.35,1.,u.y));
 vec3 air=amb.rgb*shade; if(inside) air+=vec3(.030,.052,.110)*(look.w*(fig?.6:u.z*u.z));
 RE_IndirectDiffuse(air*mix(flo.rgb,vec3(1.),nW.y*.5+.5)*ao,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
 if(!inside&&uVale>.5){ vec3 c=material.diffuseContribution; float face=clamp(dot(nW,vec3(-.28,.12,.95))*.60+.40,0.,1.), pale=smoothstep(.12,.50,min(c.r,min(c.g,c.b))); vec3 sky=kc.rgb*(face*face*(1.-smoothstep(.45,.92,nW.y))*(1.-.9*pale)*mix(.45,1.,ao)*smoothstep(.3,1.2,vWP.z)*(fig?1.3:1.)); reflectedLight.indirectDiffuse+=sky*RECIPROCAL_PI*(c+.028); }
 radiance*=flo.w*mix(.35,1.,ao)*min(shade,1.); iblIrradiance=vec3(0.);
 if(kp.w>0.){ vec3 d=kp.xyz-vWP; float l2=dot(d,d); vec3 L=d*inversesqrt(l2+1e-6); if(fig||dot(nW,L)>0.){ vec4 pl=texelFetch(uRooms,ivec2(11,R),0); float pool=mix(1.,pl.w,smoothstep(.25,1.,length(vec2((fract(u.x*pl.x)-.5)/pl.x,u.z-kc.w)/pl.yz)));
  rl.direction=normalize((viewMatrix*vec4(L,0.)).xyz); rl.color=kc.rgb*(roomShadow(R,vWP+nW*mix(.03,.07,roomCalm))*pool*kp.w/(l2+1e-4)*mix(.6,1.,ao)); RE_Direct(rl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); } }
 vec3 dif=vec3(0.), spc=vec3(0.); float al=max(material.roughness*material.roughness,.002), a2=al*al, norm=al*4.+2., ao2=mix(.55,1.,ao); ivec3 at=ivec3(min(u*vec3(${SPLIT.map(f)}),vec3(${SPLIT.map(n => f(n - 0.5))}))); vec4 list=texelFetch(uRooms,ivec2(${CELLS}+at.x+${SPLIT[0]}*(at.y+${SPLIT[1]}*at.z),R),0);
 for(int k=0;k<${SLOTS};k++){ int i=(int(list[k>>2])>>(5*(k&3)))&31; if(i==${NONE}) break; vec4 a=texelFetch(uRooms,ivec2(${FIRST}+i*2,R),0); vec3 d=a.xyz-vWP; float l2=dot(d,d), q=l2*a.w; if(q>=1.) continue; vec3 L=d*inversesqrt(l2+1e-6); float nl=dot(nW,L); if(fig) nl=(nl+.25)*.8; if(nl<=0.) continue; vec4 lc=texelFetch(uRooms,ivec2(${FIRST + 1}+i*2,R),0); q=1.-q*q; vec3 ir=lc.rgb*(nl*q*q/(l2+lc.w)); dif+=ir;
  if(lc.w<.5){ vec3 H=normalize(L+vW); float nh=clamp(dot(nW,H),0.,1.), lh=clamp(dot(L,H),0.,1.), g=nh*nh*(a2-1.)+1.0001; spc+=ir*(a2/(g*g*max(.1,lh*lh)*norm)); } }
 if(!inside&&vWP.z>-1.5&&vWP.z<48.&&vWP.y<15.) { dif+=spill(vWP,nW,warm); if(fig) dif+=warm*.12; }
 if(fig){ float m=max(dif.r,max(dif.g,dif.b)), o=max(m-${f(KNEE)},0.); dif*=(min(m,${f(KNEE)})+o/(1.+o*${f(BEND)}))/max(m,1e-4); }
 reflectedLight.directDiffuse+=dif*(ao2*RECIPROCAL_PI)*material.diffuseContribution*(1.-material.specularColor); reflectedLight.directSpecular+=spc*(ao2*RECIPROCAL_PI)*material.specularColor*material.multiScatteringCompensation;
 if(fig){ float rim=1.-abs(dot(nW,vW)); rim=rim*rim*rim; reflectedLight.directSpecular+=rim*(inside?look.rgb*.035+air*.12+vec3(.030,.048,.090)*look.w:warm*(.30*smoothstep(-.6,.5,-nW.z))+directLight.color*(.35*clamp(dot(nW,vec3(${MOON.toArray().map(f)}))+.4,0.,1.))+amb.rgb*.8); }
 vec3 sp=reflectedLight.directSpecular; reflectedLight.directSpecular=sp/(1.+max(sp.r,max(sp.g,sp.b))*.62); }`;
const SUN = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', [BEFORE, AFTER] = THREE.ShaderChunk.lights_fragment_begin.split(SUN);
const BEGIN = `${BEFORE}${SUN}${AFTER.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=texelFetch(uRooms,ivec2(9,int(vRoom+.5)),0).w; directLight.visible=directLight.color.b>.0004; if(directLight.visible) directLight.color*=moonGate(int(vRoom+.5));').replace('RE_Direct( directLight,', 'if(directLight.visible) RE_Direct( directLight,')}`;
const MAPS = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');

const FOG = `#ifdef USE_FOG\n{ vec3 away=max(vec3(-41.,-9.,-14.6)-vWP,0.)/vec3(9.,9.,2.5)+max(vWP-vec3(35.,9.5,2.4),0.)/vec3(9.,13.,16.); float hd=fogDensity*mix(mix(.35,.70,texelFetch(uRooms,ivec2(10,${INDEX.terrace}),0).w),1.,smoothstep(0.,1.,length(away))); { float fogDensity=hd;\n#include <fog_fragment>\n} }\n#endif`;

export const soften = v => Math.min(v, KNEE) + Math.max(v - KNEE, 0) / (1 + Math.max(v - KNEE, 0) * BEND);
export const turn = (cycle, rooms, n) => cycle % 2 ? [] : [...new Set([...rooms.slice(0, 2), (cycle >> 1) % n])];
export const moonTurn = cycle => cycle % 20 === 1;
export function retain(programs, held) { for (const p of programs) if (!/ShaderMaterial$/.test(p.type) && !held.has(p)) { held.add(p); p.usedTimes++; } }
export function casters(groups, level) { groups.forEach((g, i) => { const on = i >= INDOORS || level[i] < 1; for (const c of g.children) c.traverse(o => { if (on ? o.userData.casts : o.castShadow) { o.castShadow = on; o.userData.casts = !on; } }); }); }
export const strength = l => l.base ?? l.power;

export function cellAt(room, p) { return ['x', 'y', 'z'].map((a, k) => Math.min(SPLIT[k] - 1, Math.max(0, Math.floor((p[a] - room.min[a]) / (room.max[a] - room.min[a]) * SPLIT[k])))); }

export function cells(room, lamps, out = new Float32Array(SPLIT[0] * SPLIT[1] * SPLIT[2] * 4)) {
  const axes = ['x', 'y', 'z'], step = axes.map((a, k) => (room.max[a] - room.min[a]) / SPLIT[k]), far = room.outdoors ? 40 : 2, gap = axes.map((a, k) => lamps.map(l => Array.from({ length: SPLIT[k] }, (_, i) => { const lo = room.min[a] + step[k] * i - (i ? 0 : far), hi = room.min[a] + step[k] * (i + 1) + (i < SPLIT[k] - 1 ? 0 : far); return Math.max(lo - l[a], l[a] - hi, 0) ** 2; })));
  for (let z = 0, c = 0; z < SPLIT[2]; z++) for (let y = 0; y < SPLIT[1]; y++) for (let x = 0; x < SPLIT[0]; x++, c += 4) {
    const near = []; lamps.forEach((l, k) => { const d2 = gap[0][k][x] + gap[1][k][y] + gap[2][k][z]; if (d2 < (l.reach + 0.2) ** 2) near.push([k, strength(l) / (d2 + 1)]); }); near.sort((a, b) => b[1] - a[1]);
    for (let j = 0; j < 4; j++) { let v = 0; for (let s = 0; s < 4; s++) v |= (near[j * 4 + s]?.[0] ?? NONE) << (5 * s); out[c + j] = v; }
  } return out;
}

export function glassMap(panes) {
  const { x, wide, high, w, h } = GLASS, d = new Uint8Array(w * h), px = v => Math.round((v - x) / wide * w), py = v => Math.round(v / high * h), bars = (y0, y1) => y1 - y0 > 6 ? [y0 + 3.2, y0 + 6.3] : [y0 + (y1 - y0) * 0.76];
  const fill = (x0, x1, y0, y1, lines = []) => { for (let j = py(y0); j < py(y1); j++) if (!lines.includes(j) && !lines.includes(j - 1)) d.fill(255, j * w + px(x0), j * w + px(x1)); };
  for (const [x0, x1, y0, y1] of panes) { const floor = y0 < 4.9 ? 0 : 5; fill(x0, x1, y0, y1, bars(y0, y1).map(py)); if (y0 - floor > 1) fill(x0 + 0.2, x1 - 0.2, floor + 0.3, y0 - 0.25); }
  const t = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export class Lighting {
  constructor(panes = []) {
    this.data = new Float32Array(W * ROOMS.length * 4); this.tex = new THREE.DataTexture(this.data, W, ROOMS.length, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.placed = ROOMS.map(() => null);
    ROOMS.forEach((r, i) => { this.put(i, 8, r.min.x, r.min.y, r.min.z, 0); this.put(i, 9, r.max.x, r.max.y, r.max.z, r.outdoors ? 1 : 0); this.arrange(i, []); });
    this.target = new THREE.WebGLRenderTarget(TILE * GRID, TILE * GRID, { depthTexture: new THREE.DepthTexture(TILE * GRID, TILE * GRID, THREE.UnsignedIntType), colorSpace: THREE.NoColorSpace }); const depth = this.target.depthTexture; depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.compareFunction = THREE.LessEqualCompare;
    this.uniforms = { uRooms: { value: this.tex }, uShadow: { value: depth }, uGlass: { value: glassMap(panes) } }; this.cams = ROOMS.map((r, i) => this.keyCamera(r, i)); this.turn = 0; this.caster = new THREE.Scene(); this.caster.matrixWorldAutoUpdate = false; this.depth = null;
    this.level = ROOMS.map(() => 1);
  }
  put(room, col, x, y, z, w) { const i = (room * W + col) * 4; this.data[i] = x; this.data[i + 1] = y; this.data[i + 2] = z; this.data[i + 3] = w; }
  keyCamera(r, i) {
    if (r.outdoors) return null; const cx = (r.min.x + r.max.x) / 2, cz = (r.min.z + r.max.z) / 2, h = r.max.y - r.min.y, up = Math.max(h * 0.75, 4), y = r.max.y + up, half = Math.max(r.max.x - r.min.x, r.max.z - r.min.z) / 2 + 0.6, cam = new THREE.PerspectiveCamera(2 * Math.atan(half / (h + up)) * 180 / Math.PI + 1, 1, up * 0.6, (h + up) * 1.35);
    cam.position.set(cx + 1.1, y, cz + 0.9); cam.up.set(0, 0, -1); cam.lookAt(cx, r.min.y, cz); cam.updateMatrixWorld(); const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements; for (let c = 0; c < 4; c++) this.put(i, 4 + c, ...m.slice(c * 4, c * 4 + 4)); return cam;
  }
  wrap(material, { room = -1 } = {}) {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '', u = this.uniforms, own = { uRoom: { value: room }, uVale: { value: room < 0 ? 1 : 0 } }; material.userData.uRoom = own.uRoom;
    material.onBeforeCompile = (s, r) => {
      before?.call(material, s, r); Object.assign(s.uniforms, u, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_HEAD}`).replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_BODY}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}`).replace('#include <lights_fragment_begin>', BEGIN).replace('#include <lights_fragment_maps>', `${MAPS}\n${LIGHTS}`).replace('#include <fog_fragment>', FOG);
    };
    material.customProgramCacheKey = () => `${key}|room`; return material;
  }
  arrange(i, lamps) {
    const was = this.placed[i]; if (was && was.length === lamps.length && lamps.every((l, k) => Math.abs(l.x - was[k].x) + Math.abs(l.y - was[k].y) + Math.abs(l.z - was[k].z) < 0.2 && l.reach === was[k].reach)) return;
    this.placed[i] = lamps.map(({ x, y, z, reach }) => ({ x, y, z, reach })); const at = (i * W + CELLS) * 4; cells(ROOMS[i], lamps, this.data.subarray(at, at + SPLIT[0] * SPLIT[1] * SPLIT[2] * 4));
  }
  set(i, { ambient, floor, env, key = [0, 0, 0], lux = 0, pool = [1, 1, 1, 1], deep = 0.5, look = [0, 0, 0], night = 0, lights }) {
    const cam = this.cams[i], r = ROOMS[i], L = [...lights].sort((a, b) => strength(b) - strength(a)).slice(0, MAX); this.put(i, 0, ...ambient, L.length); this.put(i, 1, ...floor, env); if (cam) this.put(i, 2, cam.position.x, cam.position.y, cam.position.z, lux * (cam.position.y - r.min.y) ** 2); this.put(i, 3, ...key, deep); this.put(i, 10, ...look, night); this.put(i, 11, ...pool); if (cam) this.data[(i * W + 9) * 4 + 3] = night * 3.2; this.arrange(i, L);
    L.forEach((l, k) => { this.put(i, FIRST + k * 2, l.x, l.y, l.z, 1 / (l.reach * l.reach)); this.put(i, FIRST + 1 + k * 2, l.color[0] * l.power, l.color[1] * l.power, l.color[2] * l.power, l.core ?? 0.12); });
  }
  shadows(renderer, groups, order) {
    this.tex.needsUpdate = true; const old = renderer.getRenderTarget(), auto = renderer.autoClear, sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.setRenderTarget(this.target); renderer.autoClear = false; this.target.scissorTest = true; this.caster.overrideMaterial = this.depth;
    for (const i of order) { const cam = this.cams[i]; if (!cam || !groups[i]) continue; const x = (i % GRID) * TILE, y = Math.floor(i / GRID) * TILE; this.target.viewport.set(x, y, TILE, TILE); this.target.scissor.set(x, y, TILE, TILE); renderer.setRenderTarget(this.target); renderer.clear(true, true, false); groups[i].updateMatrixWorld(); this.caster.children = [groups[i]]; renderer.render(this.caster, cam); }
    this.caster.children = []; renderer.setRenderTarget(old); renderer.autoClear = auto; renderer.shadowMap.enabled = sm;
  }
}

export const dying = t => t <= 0 ? 1 : t < 0.05 ? 0.25 : t < 0.12 ? 0.95 : t < 0.17 ? 0.06 : Math.max(0, 0.62 - (t - 0.17) * 3.4);
export const waking = t => t <= 0 ? 0 : t < 0.06 ? 0.7 : t < 0.15 ? 0.05 : t < 0.22 ? 0.8 : t < 0.30 ? 0.25 : Math.min(1, 0.5 + (t - 0.30) * 1.6);
export function stagger(turned) {
  if (turned.length < 2) return turned.map(i => [i, 0]); const source = ROOMS[INDEX.service], far = r => Math.abs((r.min.x + r.max.x - source.min.x - source.max.x) / 2) + r.min.y * 1.3 + (r.outdoors ? 9 : 0);
  return [...turned].sort((a, b) => far(ROOMS[a]) - far(ROOMS[b])).map((i, k) => [i, k * 0.17 + (k * 7 % 3) * 0.05]);
}
