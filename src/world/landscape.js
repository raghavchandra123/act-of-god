import * as THREE from 'three';
import { ROOMS } from '../sim/hotel.js';

const air = (cover, veil, wet, fresh, tint, bank = 0, moon = [-0.075, 0.232, -0.97]) => Object.assign(new THREE.Vector4(cover, veil, wet, fresh), { tint: new THREE.Color(...tint), bank, moon: new THREE.Vector3(...moon).normalize() });
export const WEATHER = {
  clear: { haze: 0.0005, flakes: 0, wind: 0.3, moon: 0.62, sky: 1, cloud: air(0.12, 0, 0, 0, [0.78, 0.90, 1.08]) }, snow: { haze: 0.0018, flakes: 0.7, wind: 0.7, moon: 0.42, sky: 0.85, cloud: air(0.9, 1, 0, 1, [1.24, 1.12, 0.90]) }, storm: { haze: 0.0027, flakes: 1, wind: 3.2, moon: 0.26, sky: 0.6, cloud: air(1, 1, 0, 0.8, [0.76, 0.70, 0.57], 0.8) },
  fog: { haze: 0.0036, flakes: 0.02, wind: 0.15, moon: 0.34, sky: 0.8, cloud: air(0.4, 1, 0, 0.2, [1.30, 1.20, 0.98], 1) }, thaw: { haze: 0.0011, flakes: 0.03, wind: 0.5, moon: 0.55, sky: 0.95, cloud: air(0.62, 0.35, 1, 0, [0.92, 0.92, 0.88], 0, [0.262, 0.236, -0.93]) }
};
export const MOON = new THREE.Vector3(-0.52, 0.62, 0.59).normalize();
const uAir = { value: air(0.3, 0, 0, 0, [1, 1, 1]) }, uTint = { value: uAir.value.tint }, uTime = { value: 0 }, uWind = { value: 0.3 }, uNoise = { value: null };
export function setWeather(stage, id) { stage.weather = WEATHER[id] ?? WEATHER.clear; const w = stage.weather; stage.scene.fog.density = w.haze; stage.sky.uniforms.uCloud.value = w.cloud; stage.sky.uniforms.uSky.value = w.sky; stage.moon.intensity = w.moon; stage.snow.amount(w.flakes); stage.snow.uniforms.uWind.value = w.wind; }
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const AIRLIGHT = /* glsl */`
vec3 airlight(vec3 d, vec3 tint){ float y=max(d.y,0.); return tint*(mix(vec3(.050,.082,.155),vec3(.008,.016,.044),smoothstep(0.,.52,y))+vec3(.09,.07,.055)*exp(-y*13.)+vec3(.045,.060,.090)*pow(max(dot(d,vec3(-.0750,.2320,-.9698)),0.),8.)); }`;
const BLOW = /* glsl */`
float gale=smoothstep(1.5,3.,uWind), gust=.5+.28*sin(uTime*.31)+.22*sin(uTime*.113+2.), blow=uWind*(1.+.5*uWind), blown=blow*(.45*uTime+1.1*(.5*uTime-.9032*cos(uTime*.31)-1.9469*cos(uTime*.113+2.)));`;

export function makeSky(noise) {
  uNoise.value = noise; const uniforms = { uCloud: uAir, uSky: { value: 1 }, uTime, uNoise, uTint, uDisc: { value: 1 }, uMoon: { value: uAir.value.moon } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww; }', fragmentShader: `uniform vec4 uCloud; uniform float uTime, uDisc; uniform vec3 uTint, uMoon; uniform sampler2D uNoise; varying vec3 vD; ${AIRLIGHT}
    float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
    void main(){ vec3 d=normalize(vD), c=airlight(d,uTint); float m=max(dot(d,uMoon),0.), cl=0., tex=.5, seen=1.-uCloud.y;
      if(d.y>.01){ vec2 p=d.xz/(d.y+.18)+vec2(uTime*(.0014+.012*uCloud.x*uCloud.w),0.); tex=texture2D(uNoise,p*.09).r*.65+texture2D(uNoise,p*.31+.37).g*.35; cl=smoothstep(.72-.62*uCloud.x,1.02-.50*uCloud.x,tex)*smoothstep(.015,.15,d.y); }
      float open=(1.-cl)*seen*uDisc; if(open>0.){ vec3 g=d*260., i=floor(g), f=fract(g)-.5; float s=h(i); if(s>.982) c+=vec3(.80,.90,1.)*(1.-smoothstep(.0,.30,length(f-(vec3(h(i+1.),h(i+2.),h(i+3.))-.5)*.5)))*(.10+1.3*pow((s-.982)*55.5,6.))*(.7+.3*sin(uTime*2.+s*4e4))*smoothstep(.03,.22,d.y)*open; }
      vec3 cloud=mix(uTint*(vec3(.036,.050,.078)+(tex-.45)*vec3(.075,.088,.11))+vec3(.09,.11,.14)*pow(m,26.)+vec3(.30,.33,.36)*cl*(1.-cl)*pow(m,60.),airlight(d,uTint)*(.96+1.1*(tex-.5)),uCloud.y); c=mix(c,cloud,cl*.9);
      vec3 rt=normalize(vec3(-uMoon.z,0.,uMoon.x)); vec2 q=vec2(dot(d,rt),dot(d,cross(rt,uMoon)))/.0108; float r=length(q), w=fwidth(r)+1e-4, vis=seen*(1.-cl*.72)*uDisc; if(vis>0.){ c+=(vec3(.050,.066,.092)*pow(m,700.)+vec3(.034,.043,.060)*pow(m,50.))*vis*(1.+uCloud.z*.9);
        if(r<1.2&&m>.9){ float lit=smoothstep(-.12,.50,dot(vec3(q,sqrt(max(0.,1.-r*r))),vec3(-.60,.32,.73))), sea=textureLod(uNoise,q*.085+.21,0.).r*.62+textureLod(uNoise,q*.23+.6,0.).g*.38; c+=vec3(.46,.475,.45)*mix(.34,1.,smoothstep(.38,.62,sea))*lit*(1.-smoothstep(1.-w,1.+w,r))*vis; } }
      gl_FragColor=vec4(c,1.); }` }));
  mesh.onBeforeRender = (r, scene) => { const a = uAir.value; uTint.value = a.tint; uniforms.uMoon.value = a.moon; scene.fog?.color.copy(a.tint); }; mesh.frustumCulled = false; mesh.renderOrder = 10; return { mesh, uniforms };
}

export function haze(sky, dens) {
  const u = { uHaze: { value: dens } };
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vHz;\n#endif'; THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vHz=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; varying vec3 vHz; ${AIRLIGHT}\n#endif`;
  THREE.ShaderChunk.fog_fragment = /* glsl */`
    #ifdef USE_FOG
      {
        float L=length(vHz), k=vHz.y*.12, low=abs(k)<.01?1.:(1.-exp(-k))/k;
        float depth=L*fogDensity*(1.+fogDensity*170.*exp(-cameraPosition.y*.12)*low);
        // A cold layer of air separates the far ridge from the near firs.
        // It starts beyond the hotel and thins as the existing weather closes in.
        vec3 d=vHz/L;
        float farBank=smoothstep(158.,490.,L)*(1.-smoothstep(.0008,.0028,fogDensity));
        float glimmer=pow(max(0.,dot(d,vec3(-.075,.232,-.9698))),28.);
        vec3 veil=fogColor*vec3(.092,.15,.25)*(.72+.4*glimmer);
        vec3 rock=mix(gl_FragColor.rgb,veil,farBank*(.18+.095*glimmer));
        gl_FragColor.rgb=mix(airlight(d,fogColor),rock,exp(-depth));
      }
    #endif`;

  return u;
}

export function environments(renderer, sky) {
  const p = new THREE.PMREMGenerator(renderer), out = {}; { const s = new THREE.Scene(); sky.uniforms.uDisc.value = 0; s.add(sky.mesh); const snow = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2).translate(0, -1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.07, 0.11) })); s.add(snow); out.night = p.fromScene(s, 0.02, 0.1, 20).texture; sky.uniforms.uDisc.value = 1; s.remove(sky.mesh); }
  { const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, side = THREE.FrontSide) => s.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side }))); box(12, 5, 12, 0, 0.6, 0, [0.16, 0.095, 0.05], THREE.BackSide); box(11, 0.1, 11, 0, -1.8, 0, [0.12, 0.06, 0.03]); box(11, 3.6, 0.1, 0, 0.6, 5.9, [0.012, 0.022, 0.05]);
    for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) { const a = i / 7 * 6.28 + k; box(0.12, 0.2, 0.12, Math.sin(a) * (0.7 + k * 1.3), 2.1 + k * 0.1, Math.cos(a) * (0.7 + k * 1.3), [34, 21, 10]); } for (const x of [-5.8, 5.8]) for (const z of [-4, 0, 4]) box(0.16, 0.5, 0.3, x, 0.9, z, [16, 9, 4]); box(1.8, 0.9, 0.1, 2, -0.9, -5.8, [9, 3, 0.7]); out.inside = p.fromScene(s, 0.015, 0.1, 30).texture; }
  p.dispose(); return out;
}

const N = (() => { const g = new Float32Array(4096); let s = 7; for (let i = 0; i < 4096; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; } return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (i, j) => g[(((i % 64) + 64) % 64) * 64 + (((j % 64) + 64) % 64)]; return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - v) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * v; }; })();
const fbm = (x, y, o = 5) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * N(x, y); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= 0.5; } return s; };
const ridge = (x, y, o = 6) => { let a = 0.5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(N(x, y) * 2 - 1); n *= n * w; w = Math.min(1, n * 2); s += a * n; x = x * 2.07 + 3.1; y = y * 2.07 + 8.7; a *= 0.5; } return s; };

export const ICE_LEVEL = -0.005;
export function height(x, z, shaped = true) {
  const lake = ss(1.12, 0.94, Math.hypot((x + 5) / 27, (z - 32.5) / 17.5)), plat = ss(58, 44, Math.abs(x - 1)) * ss(-34, -14, z) * ss(20, 15.5, z); let h = 1.1 + fbm(x * 0.035, z * 0.035) * 2.2 - 1.2;
  h = h * (1 - lake) - 0.32 * lake; const near = ss(52, 108, z); h += near * 8.2 + ss(70, 100, z) * (fbm(x * 0.09, z * 0.09, 3) - 0.5) * 1.6; h = Math.max(h, z > 60 ? -1 : -9); h += ss(50, 170, Math.abs(x)) * (6 + 22 * fbm(x * 0.012, z * 0.012)) + ss(-16, -120, z) * (2 + 17 * fbm(x * 0.011 + 4, z * 0.011));
  if (shaped && z > 52 && z < 101) { const along = x * 0.9 + z * 0.43, across = z * 0.9 - x * 0.43; h += ss(52, 62, z) * ss(101, 92, z) * ((1 - Math.abs(2 * N(along * 0.024 + 3, across * 0.105) - 1)) ** 1.7 * 0.75 + N(along * 0.07, across * 0.3) * 0.22 - 0.4); }
  const far = ss(-110, -560, z) + ss(170, 480, Math.abs(x)) * 0.5; let rise = far * (ridge(x * 0.0030 + 3.4, z * 0.0030 + 1.2) * 270 - 24); if (shaped && rise > 16) { const bend = (N(x * 0.013 + 2, z * 0.013) - 0.5) * 9; rise -= ss(16, 60, rise) * ss(7, 20, Math.hypot(x - 42.8, z + 290)) * ss(14, 34, Math.hypot(x - 40, z + 348)) * (5.2 * Math.sin(rise / 44 * 6.283 + bend) + 8.6 * Math.sin(rise / 98 * 6.283 + bend * 0.6)); } h += rise; if (shaped) h += (59.8 - h) * ss(17, 9.5, Math.abs(z + 290)) * ss(10, 3.5, Math.abs(x - 42.8)); const lane = ss(5.4, 3, Math.abs(x - 40)) * ss(17, 19, z) * ss(48, 44, z); return (h * (1 - plat) - 0.16 * plat) * (1 - lane);
}

const DRIFT = /* glsl */`
float drift(vec2 p, vec4 a, vec4 b, out vec2 w){ float al=p.x*.90+p.y*.43, ac=p.y*.90-p.x*.43, ph=6.283*(al*.55+ac*.06+(a.r-.5)*3.2+(b.r-.5)*.22); w=vec2(.5+.5*sin(ph+.8*sin(ph)),smoothstep(.36,.62,a.g)); return a.b*.12+b.b*.014+w.x*.016*w.y; }`;
const GROUND = /* glsl */`
{ vec3 N0=normalize(vN2); vec4 a=texture2D(uNoise,vWP.xz*.045); vec3 sn=vec3(.72,.78,.88)*(.84+.2*a.r)*mix(vec3(1.),vec3(1.18,1.04,.88),uAir.y), rk=vec3(0.); float mt=smoothstep(14.,34.,vWP.y), px=length(dFdx(vWP)), bare=0.;
if(mt<1.){ vec4 b=texture2D(uNoise,vWP.xz*.6); vec2 w; gh=drift(vWP.xz,a,b,w)*(1.-mt); sn*=mix(1.,.95+.09*w.x,w.y*(1.-mt)*(1.-smoothstep(.08,.5,px))); }
vec3 X=dFdx(vWP), Y=dFdy(vWP); if(mt>0.){ bool turn=abs(N0.x)>abs(N0.z)*(.5+1.1*a.g); vec2 w=turn?vWP.zy:vWP.xy, lean=vec2(0.,turn?-.7*sign(N0.x):-.7*sign(N0.z)), W=w+lean*(turn?vWP.x:vWP.z), wx=turn?X.zy+lean*X.x:X.xy+lean*X.z, wy=turn?Y.zy+lean*Y.x:Y.xy+lean*Y.z; vec4 g1=textureGrad(uNoise,W*vec2(.0052,.0040),wx*.005,wy*.005), g2=textureGrad(uNoise,W*vec2(.023,.030),wx*.026,wy*.026), g3=textureGrad(uNoise,W*vec2(.050,.0085),wx*vec2(.05,.0085),wy*vec2(.05,.0085));
 float bed=w.y+w.x*.14+(g1.r-.5)*46.+(g2.g-.5)*8., l1=bed/21., f1=saw(l1,px*.14), f2=saw(bed/5.6+g1.b*3.,px*.5), crack=pow(1.-abs(g3.r-.5)*2.,9.), shelf=(1.-smoothstep(0.,.62,f1))*.34+(1.-smoothstep(0.,.7,f2))*.16*(1.-smoothstep(.4,1.6,px));
 bare=(1.-smoothstep(.70,.80,N0.y+shelf+(g1.g-.5)*.34+(g2.r-.5)*.30+(g3.b-.5)*.22+uAir.w*.05-uAir.z*.09))*mt;
 rk=mix(vec3(.070,.078,.098),vec3(.150,.148,.152),(.5+.5*sin(l1*2.1+g1.a*5.))*.5+g2.b*.5)*(.55+.75*g2.a)*(1.-.6*crack)*mix(.62,1.12,f1); gh+=(g2.b*3.2+g2.a*.9-crack*1.1+f1*1.6)*bare*.65+a.b*.10*mt*(1.-bare); }
if(uAir.z>0.){ float wet=uAir.z*smoothstep(.30,.80,a.g+(a.b-.5)*.5)*(1.-bare); vec3 V=normalize(cameraPosition-vWP); sn=mix(sn*.90,vec3(.40,.45,.53),wet*.55); gr=mix(.62,.26,wet); ge=vec3(.060,.080,.115)*(.25+wet)*pow(1.-max(dot(V,N0),0.),4.); rk*=.7; }
else if(vWP.z>46.&&uAir.y<1.){ float cs=exp2(ceil(log2(px*1.7+1e-4))), s=fract(sin(dot(mod(floor(vWP.xz/cs),977.),vec2(127.1,311.7)))*43758.5453); ge=vec3(.50,.66,1.)*step(.9975,s)*max(0.,sin(uTime*1.4+s*9e4))*smoothstep(46.,56.,vWP.z)*(1.-uAir.y); }
diffuseColor.rgb=mix(sn,rk,bare); }`;

export function makeTerrain(noise, lighting) {
  const g = new THREE.PlaneGeometry(1, 1, 420, 360).rotateX(-Math.PI / 2), p = g.attributes.position, warp = (t, near, far) => { const s = Math.sign(t), a = Math.abs(t) * 2; return s * (a * near + (far - near) * a ** 4.2); };
  for (let i = 0; i < p.count; i++) { const x = warp(p.getX(i), 95, 900), v = p.getZ(i), z = v > 0 ? 20 + v * 2 * 112 : 20 + warp(v, 95, 900); p.setXYZ(i, x, height(x, z), z); } g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uNoise, uAir, uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN2=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform vec4 uAir; uniform float uTime; varying vec3 vN2; float gh=0., gr=.85; vec3 ge=vec3(0.); float saw(float v, float w){ v=fract(v); w=clamp(w,.12,.5); return smoothstep(0.,1.,min(v/(1.-w),(1.-v)/w)); }' + DRIFT).replace('#include <map_fragment>', GROUND).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gr;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=ge;').replace('#include <normal_fragment_maps>', '{ vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition); vec3 r1=cross(vy,normal), r2=cross(normal,vx); float det=dot(vx,r1); vec3 g=sign(det)*(dFdx(gh)*r1+dFdy(gh)*r2); normal=normalize(abs(det)*normal-g*(1.-smoothstep(.02,.6,length(vx)))); }'); };
  m.customProgramCacheKey = () => 'terrain'; lighting.wrap(m, { room: 13 }); const group = new THREE.Group(), NX = 420, NZ = 360, CX = 14, CZ = 6, sx = NX / CX, sz = NZ / CZ, box = new THREE.Box3(), v = new THREE.Vector3();
  for (let cz = 0; cz < CZ; cz++) for (let cx = 0; cx < CX; cx++) { const T = []; box.makeEmpty(); for (let j = cz * sz; j < (cz + 1) * sz; j++) for (let i = cx * sx; i < (cx + 1) * sx; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; T.push(a, b, a + 1, b, b + 1, a + 1); for (const k of [a, b, a + 1, b + 1]) box.expandByPoint(v.fromBufferAttribute(p, k)); } const c = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) c.setAttribute(n, g.attributes[n]); c.setIndex(new THREE.BufferAttribute(Uint32Array.from(T), 1)); c.boundingBox = box.clone(); c.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(c, m); mesh.receiveShadow = true; group.add(mesh); } return group;
}

function firGeometry(seed, tight = 0.022, spread = 0.055, full = 13) {
  let s = seed * 7919 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, needles = full > 7, P = [], NN = [], C = [], LF = [], tri = (a, b, c, col, n, leaf) => { P.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) { NN.push(...(needles && leaf ? n[k] : leaf ? n[3] : n)); C.push(...col[k]); LF.push(...(leaf ? leaf[k] : [0, -1, 0])); } };
  const trunk = [0.05, 0.03, 0.02], bare = 0.07 + r() * 0.05, stout = 0.19 + r() * 0.05; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = (i + 1) / 5 * 6.283; tri([Math.sin(a) * 0.016, 0, Math.cos(a) * 0.016], [Math.sin(b) * 0.016, 0, Math.cos(b) * 0.016], [0, 0.9, 0], [trunk, trunk, trunk], [Math.sin(a), 0.1, Math.cos(a)]); }
  for (let left = 1 - bare, l = 0, gap; left > 0.03; left -= gap, l++) {
    gap = tight + spread * left; const y = 1 - left, R = stout * left ** 0.9 * (0.88 + r() * 0.24), n = Math.max(needles ? 5 : 4, Math.round(full * (0.45 + 0.55 * left)));
    for (let i = 0; i < n; i++) {
      const a = (i + r() * 0.8) / n * 6.283 + l * 1.7, len = R * (0.68 + r() * 0.52), w = 3.6 / n * (0.75 + r() * 0.4), dr = Math.max(gap * 1.3, len * (0.42 + r() * 0.30)), lift = gap * 0.5, sx = Math.sin(a), cz = Math.cos(a), g = 0.6 + r() * 0.7, green = [0.012 * g, 0.034 * g, 0.026 * g], snowy = r() < 0.72, sn = snowy ? [0.50, 0.56, 0.66] : green, flat = [sx * 0.66, 0.75, cz * 0.66], id = (l * 0.618 + i * 0.755 + (snowy ? 0 : 0.31)) % 1 * 0.99 + (snowy ? 1 : 0);
      const dim = snowy ? [0.20, 0.24, 0.30] : green.map(c => c * 0.5), top = [0, y + lift, 0], L = [Math.sin(a - w) * len * 0.58, y - dr * 0.62, Math.cos(a - w) * len * 0.58], Q = [Math.sin(a + w) * len * 0.58, y - dr * 0.62, Math.cos(a + w) * len * 0.58], tip = [sx * len, y - dr, cz * len], nt = [sx * 0.35, 0.95, cz * 0.35], nl = [flat[0] - cz * 0.6, 0.7, flat[2] + sx * 0.6], nq = [flat[0] + cz * 0.6, 0.7, flat[2] - sx * 0.6], np = [sx * 0.95, 0.4, cz * 0.95];
      tri(top, L, tip, [dim, r() < 0.5 ? sn : green, sn], [nt, nl, np, flat], [[0, 0, id], [-1, 0.6, id], [0, 1, id]]); tri(top, tip, Q, [dim, sn, r() < 0.5 ? sn : green], [nt, np, nq, flat], [[0, 0, id], [0, 1, id], [1, 0.6, id]]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (needles) g.setAttribute('leaf', new THREE.Float32BufferAttribute(LF, 3)); return g;
}

const NEEDLES = /* glsl */`
if(vLf.y>=0.){ float v=vLf.y, side=abs(vLf.x), snowy=step(1.,vLf.z), id=fract(vLf.z*7.31), q=side/max(min(v/.6,(1.-v)/.4),.02); vec4 n=texture2D(uNoise,vec2(vLf.x*.10,v*.16)+vec2(id,fract(id*5.7)));
 float fw=fwidth(v*44.), twig=abs(fract(v*(6.+3.*id)-side*2.1+id*5.+(n.b-.5)*1.1+(n.a-.5)*.30)-.5)*2., leaf_=mix(abs(fract(v*44.-side*15.)-.5)*2.,.5,clamp(fw*1.3-.35,0.,1.)), edge=1.-q-(.10+.86*v)*(twig*.74+leaf_*.26); diffuseColor.a=clamp(edge/max(fwidth(edge),1e-3)+.5,0.,1.);
 float load=smoothstep(.30,.56,n.r*.90+(1.-q)*.28+n.a*.58-twig*.20-leaf_*.14-.29-(1.-snowy)*.30-uAir.z*.42+uAir.w*.06); vec3 green=vec3(.013,.036,.027)*(.55+.9*id)*(.45+1.1*leaf_); diffuseColor.rgb=mix(green,vec3(.50,.56,.66)*(.80+.30*n.g),load)*mix(.32,1.,smoothstep(.02,.50,v)); }
else diffuseColor*=vColor;`;
const SWAY = 'transformed.x+=pow(max(position.y,0.),1.7)*uWind*(.0035+.0030*sin(uTime*1.3+instanceMatrix[3].x*.15+instanceMatrix[3].z*.11)+.0014*sin(uTime*3.1+instanceMatrix[3].x*.4));';

export function makeForest(lighting) {
  const group = new THREE.Group(), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), fine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, alphaToCoverage: true });
  plain.onBeforeCompile = s => { Object.assign(s.uniforms, { uAir, uTime, uWind }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uAir; uniform float uTime, uWind;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb=mix(vColor.rgb,vec3(.014,.036,.028),uAir.z*.72);').replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY}`); }; plain.customProgramCacheKey = () => 'fir';
  fine.onBeforeCompile = s => { Object.assign(s.uniforms, { uAir, uTime, uWind, uNoise }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 leaf; varying vec3 vLf; uniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLf=leaf; ${SWAY}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLf; uniform vec4 uAir; uniform sampler2D uNoise;').replace('#include <color_fragment>', NEEDLES); }; fine.customProgramCacheKey = () => 'needles';
  const skins = [fine, plain].map(m => lighting.wrap(m, { room: 13 })), kinds = [1, 2, 3].map(k => [firGeometry(k), firGeometry(k, 0.026, 0.070, 5)]), sets = kinds.map(() => []), o = new THREE.Object3D(); let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let count = 0; for (let i = 0; i < 16000 && count < 3600; i++) {
    const far = r() < 0.72, x = (r() - 0.5) * (far ? 560 : 260), z = far ? -20 - r() ** 1.5 * 300 : 20 + r() * 110, y = height(x, z, false); if (Math.abs(x) < 60 && z > -24 && z < 22 || Math.hypot((x + 5) / 31, (z - 32.5) / 21) < 1 || z > 0 && Math.abs(x) < 52 + (z - 60) * 0.1 || z > 60 && Math.abs(x) < 64) continue; if (y > 96 + r() * 40 || N(x * 0.03 + 9, z * 0.03) < 0.36) continue;
    const h = (7 + r() * 9) * (y > 60 ? 0.7 : 1); o.position.set(x, height(x, z) - 0.3, z); o.rotation.set((r() - 0.5) * 0.06, r() * 6.28, (r() - 0.5) * 0.06); o.scale.set(h * (0.9 + r() * 0.35), h, h * (0.9 + r() * 0.35)); o.updateMatrix(); count++; if (z < 0 && Math.abs(x - 41) < 3.6) continue; sets[i % 3].push(o.matrix.clone());
  }
  const batches = [0, 1].map(lod => kinds.map((pair, i) => {
    const batch = grove(pair[lod], skins[lod], sets[i]);
    batch.mesh.visible = !lod; group.add(batch.mesh);
    return batch;
  }));
  group.userData.close = (close, frustum) => {
    const active = close ? 0 : 1;
    for (const batch of batches[1 - active]) batch.mesh.visible = false;
    for (const batch of batches[active]) batch.show(frustum);
  };
  return group;
}

// A single strip of firs can span hundreds of metres in depth. Its bounding
// sphere still intersects a 16x scope even when every fir is out of frame.
// Keep one fixed buffer per species and LOD, packing only the trees in view.
function grove(geometry, material, trees) {
  const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  geometry.computeBoundingBox();
  const local = geometry.boundingBox.clone();
  // Include the maximum vertex displacement in SWAY, before model rotation.
  local.expandByVector(new THREE.Vector3(.03, 0, 0));
  const slots = new Int32Array(trees.length);
  const boxes = trees.map((matrix, i) => {
    mesh.setMatrixAt(i, matrix);
    slots[i] = i;
    return local.clone().applyMatrix4(matrix);
  });
  function show(frustum) {
    let count = 0, dirty = false;
    for (let i = 0; i < boxes.length; i++) {
      if (frustum && !frustum.intersectsBox(boxes[i])) continue;
      if (slots[count] !== i) {
        mesh.setMatrixAt(count, trees[i]);
        slots[count] = i;
        dirty = true;
      }
      count++;
    }
    mesh.count = count; mesh.visible = count > 0;
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, show };
}

function makeBanks() {
  const P = [], I = [], T = [], n = 28; for (const [z, tall, strength] of [[-165, 54, 0.60], [-96, 34, 0.55], [-52, 23, 0.52], [-21, 15, 0.50], [21, 2.6, 0.26], [54, 3.6, 0.28]]) { const wide = 60 + (103 - z) * 1.35, k = 40 / (60 + 103 - z); for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * wide, y = height(x, z), j = P.length / 3; P.push(x, y, z, x, y + tall, z); I.push(0, strength, k, z * 0.37, 1, strength, k, z * 0.37); if (i) T.push(j - 2, j, j - 1, j - 1, j, j + 1); } }
  const g = new THREE.BufferGeometry(), uBank = { value: 0 }; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(I, 4)); g.setIndex(T);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime, uWind, uNoise, uTint, uBank }, vertexShader: `attribute vec4 info; uniform float uTime, uWind, uBank; uniform vec3 uTint; varying vec4 vI; varying vec3 vC; varying vec2 vQ; varying float vG; ${AIRLIGHT}
    void main(){ ${BLOW} vI=info; vG=uBank*mix(1.,.25+1.2*gust,gale); vQ=vec2((position.x-blown*mix(.9,1.6,gale))*mix(1.,.42,gale),position.y*1.5+position.x*.22*gale)*info.z+info.w; float inn=exp(-abs(position.z+4.)*.05)*smoothstep(-62.,-30.,position.x)*(1.-smoothstep(24.,56.,position.x)); vC=airlight(normalize(position-cameraPosition),uTint)*mix(1.22,1.45,gale)+vec3(.085,.052,.026)*inn*(1.-.6*gale); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D uNoise; varying vec4 vI; varying vec3 vC; varying vec2 vQ; varying float vG;
    void main(){ float n=texture2D(uNoise,vQ*.036).r*.62+texture2D(uNoise,vQ*vec2(.085,.12)+vI.w).g*.38, v=vI.x; gl_FragColor=vec4(vC*(.88+.24*n),smoothstep(0.,.20,v)*(1.-smoothstep(.30,1.,v+(n-.5)*.9))*smoothstep(.30,.68,n)*vI.y*vG); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; return { mesh, uBank };
}

const FLAKE = /* glsl */`
attribute vec4 seed; uniform float uTime, uWind, uScale; uniform vec4 uAir; uniform vec3 uEye; varying float vA, vR, vS, vE; varying vec2 vD; varying vec3 vC;
void main(){ ${BLOW} float r2=fract(seed.w*57.), close=step(.95,seed.w), f=.8+.4*seed.y, fall=mix(.95,2.8,gale)*(.75+.5*r2), size=mix(.013+.017*r2,mix(.030+.045*r2,.012+.012*r2,gale),close); vec3 p, v; vC=mix(vec3(.50,.58,.72),vec3(.40,.46,.56),gale); vA=mix(mix(.70,.74,gale),mix(.40,.36,gale),close)*(.5+.5*seed.y);
 if(uAir.z>.5){ bool low=seed.x>.82; float span=low?(seed.x-.82)/.18:seed.x/.82*48.2, x=low?mix(-40.,-30.5,span):span<25.6?span-30.:span-14.2, t=mod(uTime+seed.z*7.,1.5+2.4*seed.y); p=vec3(x,(low?4.35:8.72)-4.9*t*t,low?1.12:1.74); v=vec3(0.,-9.8*t,0.); size=.014+.008*r2; vC=vec3(.95,.84,.66); vA=p.y<(low||x<-17.?0.:5.)?0.:.9; close=0.; }
 else { vec3 box=close>.5?vec3(34.,18.,24.):vec3(110.,34.,118.), o=close>.5?uEye-vec3(17.,11.,25.):vec3(uEye.x-55.,-1.,3.); p=mod(seed.xyz*box+vec3(blown*f,-fall*uTime,blown*.25*f)-o,box)+o; p.x+=sin(uTime*(.6+r2)+seed.x*50.)*.35; p.z+=cos(uTime*(.5+seed.x)+seed.y*40.)*.25; v=vec3(blow*(.45+1.1*gust)*f,-fall,blow*.25*(.45+1.1*gust)*f); float sheet=.5+.5*sin(p.x*.10+p.y*.07-blown*.17+sin(p.z*.08)*1.5); vA*=mix(1.,.30+1.15*sheet*sheet,gale); vC=mix(vC,vec3(1.,.70,.40),.62*exp(-p.z*.09)*smoothstep(-46.,-34.,p.x)*(1.-smoothstep(28.,40.,p.x))*(1.-smoothstep(6.,13.,p.y))); }
 vec4 q=viewMatrix*vec4(p,1.), e=q-viewMatrix*vec4(v*mix(.016,.050,gale),0.); float d=max(-q.z,.3), px=uScale*1.09, lens=smoothstep(1.,3.,projectionMatrix[1][1]/3.2709), r=px*size/d, blur=.020*px*abs(1./d-.0097)*lens; vR=max(sqrt(r*r+blur*blur),.75); vA*=min(1.,pow(r/.75,1.4))*r*r/(r*r+blur*blur)*smoothstep(.8,3.5,d)*(1.-.4*min(1.,d/130.));
 vD=px*(q.xy/d-e.xy/max(-e.z,.3))*.5; float h=length(vD); if(h>48.){ vD*=48./h; h=48.; } vR=min(vR,59.-h); vA*=sqrt(vR/(vR+h*.8)); vE=close>.5?-.35:.15; vS=min(2.*(vR+h)+2.,120.); gl_PointSize=vA<.004?0.:vS; gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*q; }`;

export function makeSnowfall() {
  const n = 22000, a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uniforms = { uTime, uWind, uAir, uScale: { value: 900 }, uEye: { value: new THREE.Vector3() } }, banks = makeBanks();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: FLAKE, fragmentShader: 'varying float vA, vR, vS, vE; varying vec2 vD; varying vec3 vC; void main(){ vec2 c=(gl_PointCoord-.5)*vS; c.y=-c.y; c-=clamp(dot(c,vD)/max(dot(vD,vD),1e-4),-1.,1.)*vD; gl_FragColor=vec4(vC,(1.-smoothstep(vR*vE,vR,length(c)))*vA); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; pts.add(banks.mesh); return { pts, uniforms, amount(k) { pts.visible = k > 0; g.setDrawRange(0, Math.floor(n * k)); banks.uBank.value = uAir.value.bank; banks.mesh.visible = uAir.value.bank > 0; } };
}

const WALL = { service: [0.24, 0.24, 0.25, 4], kitchen: [0.52, 0.54, 0.54, 5], dining: [0.46, 0.31, 0.13, 6], hall: [0.055, 0.19, 0.105, 6], bar: [0.34, 0.040, 0.035, 4], spa: [0.40, 0.33, 0.24, 5], library: [0.085, 0.155, 0.075, 6], suite_w: [0.20, 0.26, 0.38, 6], suite_e: [0.46, 0.33, 0.14, 5], suite_r: [0.38, 0.050, 0.055, 5] }, INDOORS = ROOMS.filter(r => !r.outdoors), vec4s = l => `vec4[${l.length}](${l.map(v => `vec4(${v.map(q => q.toFixed(3)).join()})`).join()})`;
const MIRROR = /* glsl */`
uniform sampler2D uNoise; uniform vec4 uAir, uHoles[8], uBlaze[6]; float lr=.1, lh=0., lsn=0., dull=0., deep=0.; vec3 lift=vec3(0.);
const vec4 PANE[${INDOORS.length}]=${vec4s(INDOORS.map(r => [r.min.x + 0.08, r.max.x - 0.08, r.min.y + 0.1, r.max.y - 0.14]))}, WALL[${INDOORS.length}]=${vec4s(INDOORS.map(r => WALL[r.id]))};
float hair(float v, float w){ float f=fwidth(v)+1e-4; return (1.-smoothstep(w,w+f*1.2,abs(fract(v)-.5)))*min(1.,2.4*w/f); }
vec3 mirrored(vec3 p, vec3 r){ if(r.z>-.03) return vec3(0.); float t=(.03-p.z)/r.z; vec2 q=p.xy+r.xy*t, w=vec2(.05+t*(.0045+.010*dull),.30+t*(.030+.050*dull)); if(q.y>10.) return vec3(0.); vec3 c=vec3(0.);
 for(int i=0;i<${INDOORS.length};i++){ vec4 b=PANE[i]; vec4 s=smoothstep(vec4(b.x-w.x,-b.y-w.x,b.z-w.y,-b.w-w.y),vec4(b.x+w.x,-b.y+w.x,b.z+w.y,-b.w+w.y),vec4(q.x,-q.x,q.y,-q.y)); float in_=s.x*s.y*s.z*s.w; if(in_<=0.) continue; float pitch=(b.y-b.x)/WALL[i].w, d=abs(fract((q.x-b.x)/pitch+.5)-.5)*pitch, bar=(1.-smoothstep(max(0.,.11-w.x*.5),.11+w.x,d))*min(1.,.34/(w.x+.2)); vec4 amb=texelFetch(uRooms,ivec2(0,i),0), kp=texelFetch(uRooms,ivec2(2,i),0), k=texelFetch(uRooms,ivec2(3,i),0); float up=kp.y-b.z; c+=in_*(1.-bar*.9)*WALL[i].rgb*(amb.rgb*.45+k.rgb*kp.w/(up*up)*.085)*.50*mix(.55,1.3,smoothstep(b.z,b.w,q.y)); }
 return mix(vec3(dot(c,vec3(.30,.55,.15))),c,.72)*mix(.3,1.,smoothstep(.7,1.2,p.y+r.y*(16.2-p.z)/r.z)); }`;
const EMBERS = /* glsl */`
vec3 embers(vec3 p, vec3 r, float n){ vec3 c=vec3(0.); if(r.z>-.03) return c; for(int i=0;i<3;i++){ vec4 a=uBlaze[i*2], b=uBlaze[i*2+1]; if(b.x<=0.) continue; float t=(a.z-p.z)/r.z; if(t<=0.) continue; vec2 q=p.xy+r.xy*t; float w=a.w+t*.03, u=(q.x-a.x+(n-.5)*.7*q.y)/w, v=(q.y-a.y)/max(b.y,.1); if(abs(u)>2.2||v>1.6) continue; c+=mix(vec3(3.0,1.5,.36),vec3(1.7,.42,.05),clamp(v*.8+abs(u)*.4,0.,1.))*(b.x*exp(-u*u*1.6)*(1.-smoothstep(.25,1.45,v+(n-.5)*.9))); } return c; }`;
const ICE = /* glsl */`
{ vec2 P=vWP.xz; vec4 a=texture2D(uNoise,P*.021), b=texture2D(uNoise,P*.19), c=texture2D(uNoise,P*vec2(.045,.05)), s=texture2D(uNoise,P*vec2(.013,.085)+.31); float px=length(dFdx(P)), e=length((P-vec2(-5.,32.5))/vec2(27.,17.5)), wet=uAir.z, fresh=uAir.w; vec4 ga=texture2D(uNoise,P*.045), gb=texture2D(uNoise,P*.6); vec2 w; float h=drift(P,ga,gb,w);
 float sn=max(smoothstep(.70,1.0,e+(a.r-.5)*.42+(b.g-.5)*.10+fresh*.06-wet*.04),smoothstep(.56,.88,s.r+(b.r-.5)*.22+fresh*.06-wet*.25)*.7);
 float k=hair(P.x*.040+P.y*.095+a.r*1.7+c.r*.10,.005)*smoothstep(.46,.62,a.b), cut=hair(length(P-vec2(6.,58.))*.42+a.b*.25,.009)*smoothstep(.50,.62,c.b)+hair(length(P-vec2(-34.,24.))*.38+a.g*.25,.008)*smoothstep(.50,.62,a.a)+hair(length(P-vec2(3.,30.))*.6+a.r*.25,.010)*smoothstep(.54,.64,c.r)+hair(length(P-vec2(-14.,36.))*.7+a.a*.25,.010)*smoothstep(.54,.64,c.g); cut=min(cut,1.)*(1.-wet*.6);
 vec3 ice=mix(vec3(.010,.018,.027)*(.6+.8*b.r),vec3(.045,.068,.082),wet*smoothstep(.4,.7,a.g))+vec3(.15,.20,.24)*k+vec3(.19,.245,.30)*cut+fresh*.02; dull=clamp(.22+(a.b-.4)*.5+cut*.5+fresh*.25-wet*.4,0.,1.); diffuseColor.rgb=mix(ice,vec3(.72,.78,.88)*(.84+.2*ga.r)*mix(1.,.95+.09*w.x,w.y*(1.-smoothstep(.08,.5,px)))*mix(vec3(1.),vec3(1.18,1.04,.88),uAir.y),sn); lr=mix(.10+.12*dull,.85,sn); lh=sn*(.02+h)+b.b*.0025; lsn=sn;
 for(int i=0;i<8;i++){ vec4 H=uHoles[i]; if(H.w<=0.) continue; vec2 d=P-H.xy; float r=length(d); bool open=H.w>1.5; if(r>H.z*3.6) continue; float an=atan(d.y,d.x), wob=textureLod(uNoise,P*.6,0.).r, ray=pow(1.-abs(fract(an*1.43+H.x+wob*.55)-.5)*2.,14.), ring=pow(1.-abs(fract(r*.62-wob*.5)-.5)*2.,18.)*.6, R=H.z*(.55+.5*wob), o=open?1.-smoothstep(-.04,.06,r-R):1.-smoothstep(.10,.15,r), lip=open?1.-smoothstep(.03,.20,abs(r-R-.08)):1.-smoothstep(.25,.75,r+wob*.35), near_=1.-smoothstep(.035,.12,px);
  float white=max(max(clamp(ray+ring,0.,1.)*mix(.35,1.,near_)*(1.-smoothstep(.2,H.z*3.5,r)),(1.-smoothstep(H.z*.5,H.z*2.1,r))*(.25+.6*b.b)),lip); diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.76,.85,.94),white),vec3(.002,.005,.008),o); lr=mix(mix(lr,.5,white),.05,o); lh*=1.-o; lsn=mix(max(lsn,white*.9),0.,o); lift=mix(max(lift,vec3(.045,.062,.085)*white),vec3(0.),o); deep=max(deep,o); } }`;
const GLOSS = /* glsl */`
totalEmissiveRadiance+=lift; if(lsn<.99){ vec3 v=normalize(vWP-cameraPosition); vec4 w=texture2D(uNoise,vWP.xz*vec2(.40,.045)); vec3 n=normalize(vec3((w.r-.5)*.010,1.,(w.g-.5)*.022)), r=reflect(v,n); totalEmissiveRadiance+=(mirrored(vWP,r)*1.05+embers(vWP,r,texture2D(uNoise,vWP.xz*vec2(.55,.09)).g)+vec3(.014,.022,.040))*(.03+.97*pow(1.-max(dot(-v,n),0.),5.))*(1.-lsn)*(1.-.88*deep); }`;

export function makeLake(noise, lighting) {
  const holes = { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, blaze = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) };
  const g = new THREE.RingGeometry(0, 1, 96, 3).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 97; i < p.count; i++) { const row = Math.floor(i / 97), k = [0, 0.90, 0.93, 1][row] * 3 / row; p.setXYZ(i, p.getX(i) * k, row === 3 ? -0.35 : 0, p.getZ(i) * k); }
  g.scale(30.2, 1, 19.6).translate(-5, ICE_LEVEL, 32.5); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uNoise, uAir, uHoles: holes, uBlaze: blaze }); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${MIRROR}${DRIFT}\n${EMBERS}`).replace('#include <map_fragment>', ICE).replace('#include <emissivemap_fragment>', GLOSS).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=lr;').replace('#include <normal_fragment_maps>', '{ vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition); vec3 r1=cross(vy,normal), r2=cross(normal,vx); float det=dot(vx,r1); vec3 g=sign(det)*(dFdx(lh)*r1+dFdy(lh)*r2); normal=normalize(abs(det)*normal-g*(1.-smoothstep(.02,.5,length(vx)))); }'); };
  m.customProgramCacheKey = () => 'lake'; const mesh = new THREE.Mesh(g, lighting.wrap(m, { room: 14 })); mesh.receiveShadow = true; mesh.userData.holes = holes.value; mesh.userData.blaze = blaze.value; return mesh;
}
