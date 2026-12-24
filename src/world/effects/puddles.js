import * as THREE from 'three';
import { INDEX } from '../light.js';
import { STEPS, rung } from '../../sim/nav.js';

export const LIQUID = {
  water: { tint: [0.030, 0.045, 0.055], cover: 0.38, shine: 1, brim: 0.07 }, champagne: { tint: [0.44, 0.28, 0.085], cover: 0.46, shine: 0.9, brim: 0.07, foam: 1 }, wine: { tint: [0.125, 0.003, 0.015], cover: 0.88, shine: 0.8, brim: 0.07 }, spirits: { tint: [0.36, 0.155, 0.03], cover: 0.50, shine: 0.9, brim: 0.06 },
  oil: { tint: [0.32, 0.20, 0.022], cover: 0.66, shine: 1.05, brim: 0.13 }, fuel: { tint: [0.055, 0.045, 0.05], cover: 0.52, shine: 0.9, brim: 0.06, film: 1 }, cheese: { tint: [0.76, 0.48, 0.10], cover: 0.98, shine: 0.28, brim: 0.17 }, chocolate: { tint: [0.090, 0.034, 0.014], cover: 0.99, shine: 0.42, brim: 0.16 },
  beeswax: { tint: [0.46, 0.36, 0.15], cover: 0.55, shine: 1.15, brim: 0.09 }, nitrogen: { tint: [0.40, 0.52, 0.62], cover: 0.60, shine: 0.7, brim: 0.10, foam: 1 },
  bleach: { tint: [0.34, 0.38, 0.22], cover: 0.42, shine: 1, brim: 0.07 }, acid: { tint: [0.46, 0.44, 0.05], cover: 0.60, shine: 1.05, brim: 0.09 }, mud: { tint: [0.070, 0.046, 0.030], cover: 0.99, shine: 0.34, brim: 0.18 }, cream: { tint: [0.86, 0.79, 0.64], cover: 0.99, shine: 0.30, brim: 0.20 },
  cocoa: { tint: [0.125, 0.052, 0.022], cover: 0.96, shine: 0.55, brim: 0.10 }, lather: { tint: [0.80, 0.83, 0.84], cover: 0.90, shine: 0.40, brim: 0.16 }, lacquer: { tint: [0.34, 0.25, 0.12], cover: 0.46, shine: 1.1, brim: 0.06 }, polish: { tint: [0.014, 0.010, 0.008], cover: 0.98, shine: 0.95, brim: 0.13 },
  snow: { tint: [0.78, 0.84, 0.91], cover: 1, shine: 0.06, brim: 0.30 }
};
// Seen from the ridge a flight is nearly all step fronts, and hall stairs are red: there a spill has to be dark and shining.
const STEEP = { oil: { tint: [0.010, 0.007, 0.004], cover: 0.97, shine: 1 }, wine: { tint: [0.030, 0.0008, 0.004], cover: 0.96, shine: 0.95 }, water: { tint: [0.010, 0.012, 0.015], cover: 0.84, shine: 1 }, fuel: { tint: [0.016, 0.013, 0.015], cover: 0.80, shine: 0.95 }, champagne: { tint: [0.034, 0.020, 0.007], cover: 0.84, shine: 1 }, spirits: { tint: [0.036, 0.013, 0.003], cover: 0.84, shine: 1 }, mud: { tint: [0.020, 0.014, 0.009], cover: 0.99, shine: 0.5 }, cocoa: { tint: [0.030, 0.012, 0.005], cover: 0.98, shine: 0.75 }, chocolate: { tint: [0.024, 0.009, 0.004], cover: 0.99, shine: 0.75 } };
// On a floor too: a smooth reflection gives back just what the wet takes, and from the ridge nothing is left to see.
const FLAT = { wine: { tint: [0.085, 0.0012, 0.009], cover: 0.95, shine: 0.85 }, fuel: { tint: [0.016, 0.013, 0.015], cover: 0.80, shine: 0.95 }, spirits: { tint: [0.11, 0.042, 0.008], cover: 0.66, shine: 0.95 }, water: { tint: [0.010, 0.012, 0.015], cover: 0.76 }, oil: { tint: [0.014, 0.009, 0.003], cover: 0.92, shine: 1 }, champagne: { tint: [0.10, 0.058, 0.016], cover: 0.70 }, bleach: { tint: [0.050, 0.058, 0.034], cover: 0.70 }, acid: { tint: [0.15, 0.15, 0.012], cover: 0.80 }, lacquer: { tint: [0.090, 0.062, 0.026], cover: 0.72 } };
// The rule is a circle; the drawn edge wanders this much around it. disc: size of the drawn disc, at: where on it the edge lies, both in radii.
export const EDGE = { disc: 1.16, at: 0.865, wide: 0.14, fine: 0.06 };
const N = 4, disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), mound = new THREE.RingGeometry(0.001, 1, 96, 32).rotateX(-Math.PI / 2);
const HEAP = /* glsl */`
uniform sampler2D uNoise; uniform float uSd, uR, uSnow;
float brink(vec2 q){ return length(q)+(texture2D(uNoise,q*.21+uSd).r-.5)*${EDGE.wide.toFixed(3)}+(texture2D(uNoise,q*uR*.23+uSd*1.7).g-.5)*${EDGE.fine.toFixed(3)}/max(uR,.5); }
float hs(float n){ return fract(sin(n*12.9898+uSd*78.233)*43758.5453); }
float lobe(vec2 q, vec2 c, vec2 r){ vec2 d=(q-c)/r; float k=clamp(1.-dot(d,d),0.,1.); return k*k*(3.-2.*k); }
float heap(vec2 q){ vec2 p=q+(vec2(textureLod(uNoise,q*.23+uSd,4.).r,textureLod(uNoise,q*.23-uSd,4.).g)-.5)*.42; float a=hs(1.), way=a<.5?-1.:1.;
 float m=lobe(p,vec2((hs(2.)-.5)*.34,-.10-.16*hs(3.)),vec2(mix(.36,.78,hs(4.)),mix(.34,.60,hs(5.))))*mix(.42,1.30,hs(6.)), o=lobe(p,vec2(way*mix(.34,.58,hs(7.)),mix(-.25,.12,hs(8.))),vec2(mix(.18,.36,hs(9.)),mix(.17,.30,hs(10.))))*mix(.20,.75,hs(11.)), h=m+o*(1.-.5*min(m,1.));
 for(int i=0;i<3;i++){ float n=float(i)*3.+12., r=mix(.095,.17,hs(n+2.)); h+=lobe(p,vec2((hs(n)-.5)*1.2,mix(.38,.68,hs(n+1.))),vec2(r*1.4,r))*r*2.1; }
 return uSnow*.25*min(1.,uR*1.1)*h*(1.-smoothstep(.86,1.,length(q))); }`;

// On stairs a puddle is cut to the steps: one flat piece on every tread, one on the landing and one on the floor in front.
const NOSE = 0.02, FILM = 0.012, WIDE = 0.69, DRAWN = { kitchen: 4.98 };
export function treads({ a, at, end }) {
  const way = Math.sign(at.z - end.z), dz = (at.z - end.top) / STEPS, dy = ((DRAWN[a.id] ?? end.y) - at.y) / STEPS, nose = i => at.z - dz * i + way * NOSE, out = [{ x0: Math.max(at.x - 1.6, a.min.x), x1: Math.min(at.x + 1.6, a.max.x), y: at.y + FILM, z0: nose(0) + way * 1.7, z1: nose(0) + way * 0.008 }];
  for (let i = 0; i < STEPS; i++) out.push({ x0: at.x - WIDE, x1: at.x + WIDE, y: at.y + dy * (i + 1) + FILM, z0: nose(i), z1: i < STEPS - 1 ? nose(i + 1) + way * 0.008 : end.z - way * 0.68 }); return out;
}
// The front of every step between two of those pieces, just before the carpet and behind the rods: here it runs down.
export function risers({ a, at, end }) {
  const way = Math.sign(at.z - end.z), dz = (at.z - end.top) / STEPS, dy = ((DRAWN[a.id] ?? end.y) - at.y) / STEPS;
  return Array.from({ length: STEPS }, (_, i) => ({ x0: at.x - WIDE, x1: at.x + WIDE, z: at.z - dz * i + way * 0.034, y0: at.y + dy * i + (i ? FILM : 0), y1: at.y + dy * (i + 1) + FILM }));
}
// Flames for the part that runs down, on the steps under the puddle.
export const licks = (v, q) => { const { at, end } = v.flight, way = Math.sign(at.z - end.z), dz = Math.abs(end.top - at.z) / STEPS; return Array.from({ length: Math.round(q.run * 2) }, (_, i) => { const p = (i + 0.5) / 2; return [q.at.x + (((i * 0.618 + q.id * 0.37) % 1) * 2 - 1) * v.r * 0.75 * (1 - 0.6 * p / Math.max(q.run, 1)), q.at.z + way * (v.r + p * dz), (i * 0.71 + q.id) % 5, 0.75 - 0.35 * p / Math.max(q.run, 1)]; }).filter(([, z]) => (z - at.z) * way < 0); };
const draped = new Map();
function drape(l) {
  const key = `${l.at.x} ${l.at.z}`; if (draped.has(key)) return draped.get(key); const at = [], up = [], run = [], index = [], way = Math.sign(l.at.z - l.end.z), quad = (corners, normal, marks) => { const n = at.length / 3; for (const c of corners) at.push(...c); for (const m of marks) { up.push(...normal); run.push(...m); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const [i, { x0, x1, y, z0, z1 }] of treads(l).entries()) quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], [i ? i - 0.5 : -9, i ? i - 0.5 : -9, i ? i : -9, i ? i : -9].map(c => [c, 0, 0]));
  for (const [i, { x0, x1, z, y0, y1 }] of risers(l).entries()) quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, way], [[i, 1, 1], [i, 1, 1], [i + 0.5, 1, 0], [i + 0.5, 1, 0]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); g.setAttribute('run', new THREE.Float32BufferAttribute(run, 3)); g.setIndex(index); g.computeBoundingSphere(); draped.set(key, g); return g;
}

const HEAD = /* glsl */`
varying vec2 vQ; varying vec3 vS; uniform vec3 uCut; uniform vec4 uRun; uniform float uTime, uFz, uLive, uStir, uOut, uBack; uniform vec4 uLook, uLamp[${N}]; uniform vec3 uTintP, uLampC[${N}]; uniform float uFilm, uGlow; uniform vec4 uBox; uniform float uFlat, uPale; uniform vec2 uGleam; float pCover=0., pFrost=0., pDeep=0., pBend=0., pEdge=-1., pIn=0.;
// How far inside a run this place lies, in metres: a skirt under the puddle, then uneven tongues that thin out downwards. pBend tells left from right on the rounded tongue.
float ran(float s, float c){ float W=max(uR,.05), k=uRun.x-uRun.y*sqrt(max(1.-s*s/(W*W),0.)), m=floor(k)+.5+fract(k)*.5, p=m-c, best=-1.; if(p<-uRun.y||abs(s)>W) return -1.; p=max(p,0.);
 float n1=texture2D(uNoise,vec2(s*.55+uSd,uSd*.37)).r, n2=texture2D(uNoise,vec2(s*1.3-uSd,uSd*.61)).g, skirt=min((.45+1.5*n1)*min(uRun.z*.5,1.)-p*.9,1.)*.10; best=min(skirt,(W-abs(s))*.7); pBend=(n2-.5)*2.6;
 for(int i=0;i<8;i++){ float n=float(i)*4.+30., L=max(uRun.z,.01)*(i==0?1.:mix(.34,.94,hs(n+1.))), t=p/L; if(t>1.) continue; float x=(i==0?(hs(n)-.5)*.5:(float(i)-4.+(hs(n)-.5)*.9)*.235)*W+(texture2D(uNoise,vec2(p*.045+hs(n+3.),uSd)).r-.5)*.13*min(p,1.6), h=mix(.040,.078,hs(n+2.))*min(1.,W*1.6)*(i==0?1.25:1.)*(1.-.42*t)*sqrt(clamp((1.-t)*L*2.4,0.,1.)), d=h-abs(s-x); if(d>best){ best=d; pBend=(s-x)/max(h,.004); } }
 pEdge=best; return best; }`;
const BODY = /* glsl */`
{ if(uFlat>.5&&(vWP.x<uBox.x||vWP.z<uBox.y||vWP.x>uBox.z||vWP.z>uBox.w)) discard; float e=brink(vQ), W=uR*${EDGE.disc}, D=(${EDGE.at}-e)*W, dl=.02, K=clamp(D/max(mix(uLook.z,.30,uSnow),.01),0.,1.); bool steep=uCut.z>.5&&vS.y>.5; if(uCut.z>.5&&uSnow<.01&&vS.x>-1.){ float T=ran(vQ.x*W,vS.x); K=max(K,clamp(T/.022,0.,1.)); } vec2 out2=vec2(brink(vQ+vec2(dl,0.))-e,brink(vQ+vec2(0.,dl))-e); out2/=max(length(out2),1e-4); vec2 w=vWP.xz;
 vec4 ic=texture2D(uNoise,w*.42+uSd); float hp=uSnow>.01?heap(vQ):0.; pCover=mix(smoothstep(0.,.16,K),smoothstep(.001,.022,hp+(texture2D(uNoise,w*.61-uSd).g-.5)*.012),uSnow); K=mix(K,clamp(hp/.10,0.,1.),uSnow); if(pCover<.004) discard; pDeep=K; pIn=D; float slope=(1.-K)*(1.-K)*1.25;
 vec4 r1=texture2D(uNoise,w*.33+uTime*vec2(.010,.007)), r2=texture2D(uNoise,w*.71-uTime*vec2(.013,.009)); vec2 rp=(vec2(r1.g,r1.b)-.5+vec2(r2.b,r2.g)-.5)*.050; float d=length(vQ)*W, ring=cos(d*21.-uTime*11.)*exp(-d*1.6)*uStir; rp+=vQ/max(length(vQ),1e-3)*ring*.16; rp*=1.-uFz;
 float crack=pow(clamp(1.-abs(fract(ic.r*3.4+ic.g*.6)-.5)*2.,0.,1.),22.); pFrost=uFz*clamp(.30*smoothstep(.45,.75,ic.g)+crack*.9+(1.-K)*(1.-K)*.8,0.,1.);
 vec3 c=uTintP; if(uLook.w>.5){ float b=smoothstep(.66,.86,texture2D(uNoise,w*1.35+uSd+uTime*.004).a+(1.-K)*.20)*(1.-uFz); c=mix(c,vec3(.92,.85,.66),b*.85); pCover*=mix(1.,1.25,b); }
 if(uFlat>.5&&uSnow<.5&&uPale<.5) pFrost=uFz*clamp(.10*smoothstep(.45,.75,ic.g)+crack*.55,0.,1.);
 diffuseColor.rgb=mix(c,mix(mix(c,uFlat>.5&&uPale<.5?vec3(.030,.062,.088):vec3(.24,.44,.58),.80),vec3(.80,.90,.97),pFrost),uFz); pN=normalize(vec3(out2.x*slope+rp.x+(ic.b-.5)*.10*uFz,1.,out2.y*slope+rp.y+(ic.a-.5)*.10*uFz));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.78,.86,.98),vec3(.96,.98,1.),clamp(.20+K*.70+(ic.g-.5)*.4,0.,1.)),uSnow);
 if(uSnow>.01){ float dq=.05; vec2 g=(vec2(heap(vQ+vec2(dq,0.)),heap(vQ+vec2(0.,dq)))-hp)/(dq*W); g*=int(vRoom+.5)==${INDEX.lake}?.80:.42; pN=normalize(mix(pN,normalize(vec3(-g.x+(ic.b-.5)*.06,1.,-g.y+(ic.a-.5)*.06)),uSnow)); }
 if(steep) pN=normalize(vec3(pBend*abs(pBend)*.75+rp.x,.10+.30*exp(-vS.z*4.)+rp.y,uRun.w)); }`;
const SHADE = /* glsl */`
{ vec3 V=normalize(cameraPosition-vWP); float nv=clamp(dot(pN,V),0.,1.), F=(.035+.36*pow(clamp(1.-nv,0.,1.),4.))*uLook.y*mix(1.,.55,uFz), body=clamp(mix(uLook.x*mix(.55,1.,pDeep),.46+.50*pFrost,uFz),0.,1.);
 F*=1.-.92*uSnow; body=mix(body,1.,uSnow); int R=int(vRoom+.5); vec3 am=texelFetch(uRooms,ivec2(0,R),0).rgb, M=reflect(-V,pN); float tz=(vWP.z-uBack)/max(-M.z,.08), hy=max(M.y,0.)*tz, hx=vWP.x+M.x*tz, post=abs(fract(hx*uOut+.21)-.5)*2.;
 vec3 wall=uOut>.6?mix(vec3(.15,.115,.085),vec3(.29,.27,.23),smoothstep(.95,1.10,hy))*mix(.55,1.,smoothstep(.06,.16,post))*(am*1.25+.004):mix(vec3(.030,.045,.080),vec3(.42,.26,.13)*uGlow,smoothstep(.06,.12,post)*smoothstep(.08,.30,hy)*(1.-smoothstep(3.7,4.3,hy)))+am*.6;
 vec2 away=normalize(vWP.xz-cameraPosition.xz+vec2(1e-4,0.)); float ev=atan(V.y,length(V.xz)); vec3 lamp=vec3(0.); float br=texture2D(uNoise,vWP.xz*vec2(.9,2.6)+uTime*.012).b-.5;
 for(int i=0;i<${N};i++){ if(uLamp[i].w<=0.) continue; vec3 L=uLamp[i].xyz-vWP; float al=dot(away,L.xz), la=away.x*L.z-away.y*L.x, el=atan(max(L.y,0.),max(al,.02)), tilt=(el-ev)*.5, wd=.018+.013*max(al,0.); la+=br*wd*2.2+pN.x*al*.8; float q=la/wd; lamp+=uLampC[i]*(exp(-q*q*2.2)+.06*exp(-abs(q)*.9))*exp(-tilt*tilt*9.)*smoothstep(-.3,.6,al)*uLamp[i].w/(1.+.10*dot(L,L)); }
 vec3 film=(.5+.5*cos(6.2832*((texture2D(uNoise,vWP.xz*.27+uTime*.004).r*2.3+nv*2.)*vec3(1.,1.18,1.36)+vec3(0.,.33,.67))))*uFilm*(1.-uFz);
 vec3 sheen=wall*F*(1.+film*1.6)+film*.05*(am+.02)+lamp*uLook.y*mix(1.,.45,uFz)*(.55+1.2*F)+totalSpecular*(.5+.5*uLook.y)*(1.-.9*uSnow); vec3 arc=vec3(0.);
 if(uLive>0.){ float t=floor(uTime*13.), g=fract(sin(t*12.99)*43758.5), k=fract(sin(t*78.23+1.)*24634.6); float f1=texture2D(uNoise,vWP.xz*.48+vec2(g,k)*3.).r, f2=texture2D(uNoise,vWP.xz*.80+vec2(k,-g)*2.).g, on=smoothstep(.53,.62,texture2D(uNoise,vWP.xz*.52+vec2(uTime*.21,-uTime*.17)).g)*step(.25,k); arc=vec3(.50,1.35,4.4)*((1.-smoothstep(.4,1.3,abs(f1-.5)/max(fwidth(f1),1e-4)))+.5*(1.-smoothstep(.4,1.2,abs(f2-.5)/max(fwidth(f2),1e-4))))*on*uLive+vec3(.006,.020,.075)*uLive*(.5+.5*g); }
 vec3 lay=totalDiffuse; if(uSnow>.01){ const vec3 LUM=vec3(.21,.72,.07); lay*=1.+.50*uSnow; float lake=R==${INDEX.lake}?1.:0., cool=lake*uSnow*smoothstep(0.,.45,(lay.b-lay.r)/max(lay.b,1e-4)), open=lake*(1.-smoothstep(34.,52.,vWP.z)); lay=mix(lay,dot(lay,LUM)*vec3(.92,1.,1.13),.60*cool)*(1.+.85*cool); lay+=dot(lay,LUM)*vec3(1.15,.58,.20)*(uGlow*open*uSnow*clamp(.32-pN.z*.9,0.,1.)); lay*=mix(1.,mix(.74,1.,pDeep),uSnow); }
 if(uCut.z>.5&&vS.x>-1.){ vec3 pale=totalDiffuse/max(diffuseColor.rgb,vec3(1e-3))*.5*uLook.y*mix(1.,.5,uFz); float s=vQ.x*uR*${EDGE.disc}, nose=smoothstep(.50,.62,texture2D(uNoise,vec2(s*1.7-uSd,floor(vS.x)*.37)).r);
  if(vS.y<.5) sheen=min(sheen,pale)*nose; else { float w=max(.0045,length(fwidth(vWP.xy))*.5), edge=(pEdge-.012)/w, lip=(vS.z*.178-.008)/w; sheen=pale*min(exp(-edge*edge)*smoothstep(.1,.55,pBend)*smoothstep(.47,.60,texture2D(uNoise,vec2(s*.8+uSd,vWP.y*1.9)).g)+exp(-lip*lip)*nose,1.)*(.0045/w); } }
 if(uFlat>.5&&uSnow<.5&&!(uPale>.5&&uFz>.5)){ vec3 pale=totalDiffuse/max(diffuseColor.rgb,vec3(1e-3))*.5*uLook.y*mix(1.,.5,uFz); body=mix(uLook.x*mix(.86,1.,pDeep),max(body,.86),uFz); float w=max(.010,fwidth(pIn)*.5), rim=(pIn-.020)/w, bars=texture2D(uNoise,vec2(vWP.x*.55+uSd+pN.x*.10,vWP.z*.030-uSd*.7+uTime*.0015)).g;
  sheen=pale*min(uGleam.x*smoothstep(uGleam.y,uGleam.y+.20,bars)*mix(.35,1.,pDeep)+.60*exp(-rim*rim)*(.010/w)*(1.-smoothstep(-.20,.12,pN.z))*smoothstep(.40,.54,texture2D(uNoise,vWP.xz*.8+uSd).r),1.)+film*.05*(am+.02)+lamp*uLook.y*mix(1.,.45,uFz)*.8; F*=.2; }
 vec3 shell=lay*body*(1.-F*.8)+sheen+arc; float a=1.-(1.-body)*(1.-clamp(F,0.,1.)*.85); gl_FragColor=vec4(shell*pCover,a*pCover); }`;

export function pool({ noise, lighting, envs, time }, q) {
  const room = q.room, flat = !!q.at && !q.flight, m = lighting.wrap(new THREE.MeshStandardMaterial({ roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, fog: false, envMap: room.outdoors ? envs.night : envs.inside, envMapIntensity: 0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), { room: INDEX[room.id] });
  const u = { uBox: { value: new THREE.Vector4(-1e3, -1e3, 1e3, 1e3) }, uFlat: { value: flat ? 1 : 0 }, uPale: { value: room.id === 'lake' || room.id.startsWith('balcony') ? 1 : 0 }, uGleam: { value: room.id.startsWith('suite') ? new THREE.Vector2(0.62, 0.45) : new THREE.Vector2(0.25, 0.49) }, uNoise: { value: noise }, uTime: time, uFz: { value: q.frozen ? 1 : 0 }, uSnow: { value: q.snow && q.frozen ? 1 : 0 }, uSd: { value: (q.id * 0.377) % 7 }, uR: { value: 0.05 }, uLive: { value: 0 }, uStir: { value: 1 }, uOut: { value: room.outdoors ? 0.43 : 0.8 }, uBack: { value: room.outdoors ? 0 : room.min.z }, uCut: { value: new THREE.Vector3(0, 0, q.flight ? 1 : 0) }, uRun: { value: new THREE.Vector4(0, 0, 0, 1) }, uLook: { value: new THREE.Vector4() }, uTintP: { value: new THREE.Vector3() }, uFilm: { value: 0 }, uGlow: { value: 1 }, uLamp: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uLampC: { value: Array.from({ length: N }, () => new THREE.Vector3()) } }, was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 run; varying vec2 vQ; varying vec3 vS; uniform vec3 uCut;${HEAP}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvS=run; if(uCut.z>.5) vQ=(position.xz-uCut.xy)/max(uR*${EDGE.disc},.05); else { vQ=position.xz; transformed.y+=heap(vQ)/max(uR*${EDGE.disc},.05); }`); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAP}\n${HEAD}\nvec3 pN=vec3(0.,1.,0.);`).replace('#include <map_fragment>', BODY).replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(pN,0.)).xyz);').replace('#include <opaque_fragment>', SHADE).replace('#include <fog_fragment>', ''); };
  m.customProgramCacheKey = () => `${key}|pool`; const mesh = new THREE.Mesh(q.flight ? drape(q.flight) : disc, m); mesh.receiveShadow = true; mesh.renderOrder = 1; return { mesh, u, r: 0.05, flight: q.flight, floor: room.min.y, room, stir: 1, next: 0 };
}

export function dress(v, name) { if (!LIQUID[name]) throw new Error(`No look for ${name}`); const L = { ...LIQUID[name], ...(v.flight ? STEEP : v.u.uFlat.value ? FLAT : {})[name] }; v.u.uLook.value.set(L.cover, L.shine, L.brim, L.foam ?? 0); v.u.uTintP.value.set(...L.tint); v.u.uFilm.value = L.film ?? 0; v.name = name; if (name === 'snow' && !v.flight) v.mesh.geometry = mound; return v; }
// How high a rug lifts it.
export const over = (q, things) => { let top = 0; for (const t of things) { if (t.gone || t.room !== q.room || t.def.mount !== 'floor' || t.half.y > 0.06) continue; const y = t.pos.y + t.half.y - q.at.y, dx = q.at.x - t.pos.x, dz = q.at.z - t.pos.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); if (y > 0.13 || Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - t.half.x), Math.max(0, Math.abs(dx * s + dz * c) - t.half.z)) > q.r) continue; top = Math.max(top, y); } return top; };
export function place(v, q, lift = 0) {
  if (!v.flight) { const { min, max } = v.room; v.u.uBox.value.set(min.x, min.z, max.x, max.z); v.mesh.position.set(q.at.x, v.floor + lift + 0.012 + (q.id % 7) * 0.0006, q.at.z); v.mesh.scale.setScalar(v.r * EDGE.disc); return; }
  v.floor = q.at.y; v.u.uCut.value.set(q.at.x, q.at.z, 1); const { at, end } = v.flight; v.u.uRun.value.set(rung(v.flight, q.at.z), v.r * STEPS / Math.abs(end.top - at.z), q.run, Math.sign(at.z - end.z)); v.mesh.position.y = (q.id % 7) * 0.0006;
}

export function reflect(v, at, lamps) {
  const near = lamps.map(l => [l, Math.hypot(l.x - at.x, (l.z - at.z) * 0.5)]).filter(([l, d]) => d < 9 && l.z < at.z + 1.5).sort((a, b) => b[0].power / (4 + b[1] ** 2) - a[0].power / (4 + a[1] ** 2)).slice(0, N);
  for (let i = 0; i < N; i++) { const l = near[i]?.[0]; if (l) { v.u.uLamp.value[i].set(l.x, l.y, l.z, l.power); v.u.uLampC.value[i].set(...l.color); } else v.u.uLamp.value[i].w = 0; }
}
