import * as THREE from 'three';
import { INDEX } from '../light.js';

export const LIQUID = {
  water: { tint: [0.030, 0.045, 0.055], cover: 0.38, shine: 1, brim: 0.07 }, champagne: { tint: [0.44, 0.28, 0.085], cover: 0.46, shine: 0.9, brim: 0.07, foam: 1 }, wine: { tint: [0.125, 0.003, 0.015], cover: 0.88, shine: 0.8, brim: 0.07 }, spirits: { tint: [0.36, 0.155, 0.03], cover: 0.50, shine: 0.9, brim: 0.06 },
  oil: { tint: [0.32, 0.20, 0.022], cover: 0.66, shine: 1.05, brim: 0.13 }, fuel: { tint: [0.055, 0.045, 0.05], cover: 0.52, shine: 0.9, brim: 0.06, film: 1 }, cheese: { tint: [0.76, 0.48, 0.10], cover: 0.98, shine: 0.28, brim: 0.17 }, chocolate: { tint: [0.090, 0.034, 0.014], cover: 0.99, shine: 0.42, brim: 0.16 },
  beeswax: { tint: [0.46, 0.36, 0.15], cover: 0.55, shine: 1.15, brim: 0.09 }, nitrogen: { tint: [0.40, 0.52, 0.62], cover: 0.60, shine: 0.7, brim: 0.10, foam: 1 },
  bleach: { tint: [0.34, 0.38, 0.22], cover: 0.42, shine: 1, brim: 0.07 }, acid: { tint: [0.46, 0.44, 0.05], cover: 0.60, shine: 1.05, brim: 0.09 }, mud: { tint: [0.070, 0.046, 0.030], cover: 0.99, shine: 0.34, brim: 0.18 }, cream: { tint: [0.86, 0.79, 0.64], cover: 0.99, shine: 0.30, brim: 0.20 },
  cocoa: { tint: [0.125, 0.052, 0.022], cover: 0.96, shine: 0.55, brim: 0.10 }, lather: { tint: [0.80, 0.83, 0.84], cover: 0.90, shine: 0.40, brim: 0.16 }, lacquer: { tint: [0.34, 0.25, 0.12], cover: 0.46, shine: 1.1, brim: 0.06 }, polish: { tint: [0.014, 0.010, 0.008], cover: 0.98, shine: 0.95, brim: 0.13 },
  snow: { tint: [0.78, 0.84, 0.91], cover: 1, shine: 0.06, brim: 0.30 }
};
const N = 4, disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), mound = new THREE.RingGeometry(0.001, 1, 64, 22).rotateX(-Math.PI / 2);
const HEAP = /* glsl */`
uniform sampler2D uNoise; uniform float uSd, uR, uSnow;
float brink(vec2 q){ return length(q)+(texture2D(uNoise,q*.21+uSd).r-.5)*.46+(texture2D(uNoise,q*uR*.23+uSd*1.7).g-.5)*.17/max(uR,.5); }
float hs(float n){ return fract(sin(n*12.9898+uSd*78.233)*43758.5453); }
float lobe(vec2 q, vec2 c, vec2 r){ vec2 d=(q-c)/r; float k=clamp(1.-dot(d,d),0.,1.); return k*k*(3.-2.*k); }
float heap(vec2 q){ vec2 p=q+(vec2(textureLod(uNoise,q*.23+uSd,4.).r,textureLod(uNoise,q*.23-uSd,4.).g)-.5)*.42; float a=hs(1.), way=a<.5?-1.:1.;
 float m=lobe(p,vec2((hs(2.)-.5)*.34,-.10-.16*hs(3.)),vec2(mix(.36,.78,hs(4.)),mix(.34,.60,hs(5.))))*mix(.42,1.30,hs(6.)), o=lobe(p,vec2(way*mix(.34,.58,hs(7.)),mix(-.25,.12,hs(8.))),vec2(mix(.18,.36,hs(9.)),mix(.17,.30,hs(10.))))*mix(.20,.75,hs(11.)), h=m+o*(1.-.5*min(m,1.));
 for(int i=0;i<3;i++){ float n=float(i)*3.+12., r=mix(.055,.13,hs(n+2.)); h+=lobe(p,vec2((hs(n)-.5)*1.3,mix(.36,.74,hs(n+1.))),vec2(r*1.35,r))*r*2.4; }
 return uSnow*.25*min(1.,uR*1.1)*h*smoothstep(1.,.86,length(q)); }`;

const HEAD = /* glsl */`
varying vec2 vQ; uniform float uTime, uFz, uLive, uStir, uOut, uBack; uniform vec4 uLook, uLamp[${N}]; uniform vec3 uTintP, uLampC[${N}]; uniform float uFilm, uGlow; float pCover=0., pFrost=0., pDeep=0.;`;
const BODY = /* glsl */`
{ float e=brink(vQ), W=uR*1.16, D=(.865-e)*W, dl=.02, K=clamp(D/max(mix(uLook.z,.30,uSnow),.01),0.,1.); vec2 out2=vec2(brink(vQ+vec2(dl,0.))-e,brink(vQ+vec2(0.,dl))-e); out2/=max(length(out2),1e-4); vec2 w=vWP.xz;
 vec4 ic=texture2D(uNoise,w*.42+uSd); float hp=uSnow>.01?heap(vQ):0.; pCover=mix(smoothstep(0.,.16,K),smoothstep(.001,.022,hp+(texture2D(uNoise,w*.61-uSd).g-.5)*.012),uSnow); K=mix(K,clamp(hp/.10,0.,1.),uSnow); if(pCover<.004) discard; pDeep=K; float slope=(1.-K)*(1.-K)*1.25;
 vec4 r1=texture2D(uNoise,w*.33+uTime*vec2(.010,.007)), r2=texture2D(uNoise,w*.71-uTime*vec2(.013,.009)); vec2 rp=(vec2(r1.g,r1.b)-.5+vec2(r2.b,r2.g)-.5)*.050; float d=length(vQ)*W, ring=cos(d*21.-uTime*11.)*exp(-d*1.6)*uStir; rp+=vQ/max(length(vQ),1e-3)*ring*.16; rp*=1.-uFz;
 float crack=pow(clamp(1.-abs(fract(ic.r*3.4+ic.g*.6)-.5)*2.,0.,1.),22.); pFrost=uFz*clamp(.30*smoothstep(.45,.75,ic.g)+crack*.9+(1.-K)*(1.-K)*.8,0.,1.);
 vec3 c=uTintP; if(uLook.w>.5){ float b=smoothstep(.66,.86,texture2D(uNoise,w*1.35+uSd+uTime*.004).a+(1.-K)*.20)*(1.-uFz); c=mix(c,vec3(.92,.85,.66),b*.85); pCover*=mix(1.,1.25,b); }
 diffuseColor.rgb=mix(c,mix(mix(c,vec3(.24,.44,.58),.80),vec3(.80,.90,.97),pFrost),uFz); pN=normalize(vec3(out2.x*slope+rp.x+(ic.b-.5)*.10*uFz,1.,out2.y*slope+rp.y+(ic.a-.5)*.10*uFz));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.78,.86,.98),vec3(.96,.98,1.),clamp(.20+K*.70+(ic.g-.5)*.4,0.,1.)),uSnow);
 if(uSnow>.01){ float dq=.05; vec2 g=(vec2(heap(vQ+vec2(dq,0.)),heap(vQ+vec2(0.,dq)))-hp)/(dq*W); pN=normalize(mix(pN,normalize(vec3(-g.x*.80+(ic.b-.5)*.06,1.,-g.y*.80+(ic.a-.5)*.06)),uSnow)); } }`;
const SHADE = /* glsl */`
{ vec3 V=normalize(cameraPosition-vWP); float nv=clamp(dot(pN,V),0.,1.), F=(.035+.36*pow(clamp(1.-nv,0.,1.),4.))*uLook.y*mix(1.,.55,uFz), body=clamp(mix(uLook.x*mix(.55,1.,pDeep),.46+.50*pFrost,uFz),0.,1.);
 F*=1.-.92*uSnow; body=mix(body,1.,uSnow); int R=int(vRoom+.5); vec3 am=texelFetch(uRooms,ivec2(0,R),0).rgb, M=reflect(-V,pN); float tz=(vWP.z-uBack)/max(-M.z,.08), hy=max(M.y,0.)*tz, hx=vWP.x+M.x*tz, post=abs(fract(hx*uOut+.21)-.5)*2.;
 vec3 wall=uOut>.6?mix(vec3(.15,.115,.085),vec3(.29,.27,.23),smoothstep(.95,1.10,hy))*mix(.55,1.,smoothstep(.06,.16,post))*(am*1.25+.004):mix(vec3(.030,.045,.080),vec3(.42,.26,.13)*uGlow,smoothstep(.06,.12,post)*smoothstep(.08,.30,hy)*(1.-smoothstep(3.7,4.3,hy)))+am*.6;
 vec2 away=normalize(vWP.xz-cameraPosition.xz+vec2(1e-4,0.)); float ev=atan(V.y,length(V.xz)); vec3 lamp=vec3(0.); float br=texture2D(uNoise,vWP.xz*vec2(.9,2.6)+uTime*.012).b-.5;
 for(int i=0;i<${N};i++){ if(uLamp[i].w<=0.) continue; vec3 L=uLamp[i].xyz-vWP; float al=dot(away,L.xz), la=away.x*L.z-away.y*L.x, el=atan(max(L.y,0.),max(al,.02)), tilt=(el-ev)*.5, wd=.018+.013*max(al,0.); la+=br*wd*2.2+pN.x*al*.8; float q=la/wd; lamp+=uLampC[i]*(exp(-q*q*2.2)+.06*exp(-abs(q)*.9))*exp(-tilt*tilt*9.)*smoothstep(-.3,.6,al)*uLamp[i].w/(1.+.10*dot(L,L)); }
 vec3 film=(.5+.5*cos(6.2832*((texture2D(uNoise,vWP.xz*.27+uTime*.004).r*2.3+nv*2.)*vec3(1.,1.18,1.36)+vec3(0.,.33,.67))))*uFilm*(1.-uFz);
 vec3 sheen=wall*F*(1.+film*1.6)+film*.05*(am+.02)+lamp*uLook.y*mix(1.,.45,uFz)*(.55+1.2*F)+totalSpecular*(.5+.5*uLook.y)*(1.-.9*uSnow); vec3 arc=vec3(0.);
 if(uLive>0.){ float t=floor(uTime*13.), g=fract(sin(t*12.99)*43758.5), k=fract(sin(t*78.23+1.)*24634.6); float f1=texture2D(uNoise,vWP.xz*.48+vec2(g,k)*3.).r, f2=texture2D(uNoise,vWP.xz*.80+vec2(k,-g)*2.).g, on=smoothstep(.53,.62,texture2D(uNoise,vWP.xz*.52+vec2(uTime*.21,-uTime*.17)).g)*step(.25,k); arc=vec3(.50,1.35,4.4)*((1.-smoothstep(.4,1.3,abs(f1-.5)/max(fwidth(f1),1e-4)))+.5*(1.-smoothstep(.4,1.2,abs(f2-.5)/max(fwidth(f2),1e-4))))*on*uLive+vec3(.006,.020,.075)*uLive*(.5+.5*g); }
 vec3 lay=totalDiffuse; if(uSnow>.01){ const vec3 LUM=vec3(.21,.72,.07); lay*=1.+.50*uSnow; float cool=uSnow*smoothstep(0.,.45,(lay.b-lay.r)/max(lay.b,1e-4)), open=uOut>.6?0.:smoothstep(6.,20.,vWP.z)*smoothstep(52.,34.,vWP.z); lay=mix(lay,dot(lay,LUM)*vec3(.92,1.,1.13),.60*cool)*(1.+.85*cool); lay+=dot(lay,LUM)*vec3(1.15,.58,.20)*(uGlow*open*uSnow*clamp(.32-pN.z*.9,0.,1.)); lay*=mix(1.,mix(.74,1.,pDeep),uSnow); }
 vec3 shell=lay*body*(1.-F*.8)+sheen+arc; float a=1.-(1.-body)*(1.-clamp(F,0.,1.)*.85); gl_FragColor=vec4(shell*pCover,a*pCover); }`;

export function pool({ noise, lighting, envs, time }, q) {
  const room = q.room, m = lighting.wrap(new THREE.MeshStandardMaterial({ roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, fog: false, envMap: room.outdoors ? envs.night : envs.inside, envMapIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), { room: INDEX[room.id] });
  const u = { uNoise: { value: noise }, uTime: time, uFz: { value: q.frozen ? 1 : 0 }, uSnow: { value: q.snow && q.frozen ? 1 : 0 }, uSd: { value: (q.id * 0.377) % 7 }, uR: { value: 0.05 }, uLive: { value: 0 }, uStir: { value: 1 }, uOut: { value: room.outdoors ? 0.43 : 0.8 }, uBack: { value: room.outdoors ? 0 : room.min.z }, uLook: { value: new THREE.Vector4() }, uTintP: { value: new THREE.Vector3() }, uFilm: { value: 0 }, uGlow: { value: 1 }, uLamp: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: N }, () => new THREE.Vector3()) } }, was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ;${HEAP}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz; transformed.y+=heap(vQ)/max(uR*1.16,.05);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAP}\n${HEAD}\nvec3 pN=vec3(0.,1.,0.);`).replace('#include <map_fragment>', BODY).replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(pN,0.)).xyz);').replace('#include <opaque_fragment>', SHADE).replace('#include <fog_fragment>', ''); };
  m.customProgramCacheKey = () => `${key}|pool`; const mesh = new THREE.Mesh(disc, m); mesh.receiveShadow = true; mesh.renderOrder = 1; return { mesh, u, r: 0.05, floor: room.min.y, room, stir: 1, next: 0 };
}

export function dress(v, name) { const L = LIQUID[name]; if (!L) throw new Error(`No look for ${name}`); v.u.uLook.value.set(L.cover, L.shine, L.brim, L.foam ?? 0); v.u.uTintP.value.set(...L.tint); v.u.uFilm.value = L.film ?? 0; v.name = name; if (name === 'snow') v.mesh.geometry = mound; return v; }

export function reflect(v, at, lamps) {
  const near = lamps.map(l => [l, Math.hypot(l.x - at.x, (l.z - at.z) * 0.5)]).filter(([l, d]) => d < 9 && l.z < at.z + 1.5).sort((a, b) => b[0].power / (4 + b[1] ** 2) - a[0].power / (4 + a[1] ** 2)).slice(0, N);
  for (let i = 0; i < N; i++) { const l = near[i]?.[0]; if (l) { v.u.uLamp.value[i].set(l.x, l.y, l.z, l.power); v.u.uLampC.value[i].set(...l.color); } else v.u.uLamp.value[i].w = 0; }
}
