import * as THREE from 'three';
import { loadPack } from '../world/pack.js';
const sources = {}, shared = { wrap: m => m, noise: null, eye: null };
export const FABRIC = { wool: 0, velvet: 1, satin: 2, sequin: 3, cotton: 4 }, FRONT = { none: 0, single: 1, chef: 2, placket: 3, tunic: 4 };

const joined = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

const HAT = { toque: 9, beanie: 5 }, hatStart = (kind, { P, MAT, T }, end) => { while (end > 0 && [1, 2, 3].every(j => MAT[T[end - j] * 4] === HAT[kind] && P[T[end - j] * 3 + 1] > 1.64)) end -= 3; return end; };

export function register(name, head, attrs, tiny = null) {
  sources[name] = model(head, attrs, tiny);
}

function model(head, attrs, tiny) {
  const a = {}, all = {}, size = head.attrs.P.size, first = tiny ? tiny.attrs.P.length / size : 0, skip = tiny ? tiny.attrs.T.length : 0; for (const k of Object.keys(head.attrs)) all[k] = tiny && k !== 'T' ? joined(tiny.attrs[k], attrs[k]) : attrs[k]; if (tiny) { all.T = joined(tiny.attrs.T, attrs.T); for (let i = skip; i < all.T.length; i++) all.T[i] += first; }
  for (const [k, d] of Object.entries(head.attrs)) a[k] = new THREE.BufferAttribute(all[k], d.size, k !== 'JI' && k !== 'MAT' && (d.type.endsWith('int8') || d.type === 'uint16'));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', a.P); g.setAttribute('normal', a.N); g.setAttribute('skinIndex', a.JI); g.setAttribute('skinWeight', a.JW); g.setAttribute('region', a.MAT); g.setAttribute('tint', a.COL); g.setAttribute('cloth', a.UV); g.setIndex(new THREE.BufferAttribute(a.T.array, 1)); g.addGroup(skip, head.hair0, 0); g.addGroup(skip + head.hair0, attrs.T.length - head.hair0, 1);
  const full = g.groups.map(q => [q.start, q.count]); g.userData = { full, tiny: tiny ? [[0, tiny.head.hair0], [tiny.head.hair0, skip - tiny.head.hair0]] : full, cast: tiny ? [[0, skip], [0, 0]] : full };
  if (head.opts.hat) { const at = hatStart(head.opts.hat, attrs, head.hair0), bare = [[skip, at], full[1]], low = tiny && hatStart(head.opts.hat, tiny.attrs, tiny.head.hair0), small = tiny ? [[0, low], [tiny.head.hair0, skip - tiny.head.hair0]] : bare; Object.assign(g.userData, { hat: [skip + at, head.hair0 - at], bare: { full: bare, tiny: small, cast: small } }); }
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6); return { head, geometry: g };
}

export async function loadBodies(names, { noise, wrap, base = './people/', progressive = false, progress }) {
  shared.wrap = wrap ?? (m => m);
  shared.noise = noise;
  shared.eye = eyeMaterial();
  const pending = new Map();
  let loaded = 0;
  await Promise.all(names.map(async name => {
    const [tiny, far, near] = await Promise.all([
      loadPack(base + name + '_tiny'), loadPack(base + name + '_far'),
      progressive ? null : loadPack(base + name)
    ]);
    register(name + '_far', far.head, far.attrs, tiny);
    progress?.(++loaded / names.length);
    if (near) return register(name, near.head, near.attrs, tiny);
    // Same rig, eyes, materials and tiny collision mesh. Keep a stable slot
    // so actors already on stage can switch detail without being rebound.
    const slot = sources[name] = { ...sources[name + '_far'] };
    pending.set(name, { tiny, slot });
  }));
  if (!progressive) return;

  return async (renderer, first) => {
    // Two streams bound both decode work and the number of large unpacked
    // meshes. A missing optional close-up never blocks the rest of the cast.
    const order = [...names].sort((a, b) => Number(b === first) - Number(a === first));
    async function fill() {
      while (order.length) {
        const name = order.shift(), { tiny, slot } = pending.get(name);
        pending.delete(name);
        try {
          const pack = await loadPack(base + name);
          const near = model(pack.head, pack.attrs, tiny);
          await warmBodies(renderer, [near.geometry]);
          slot.geometry = near.geometry;
        } catch (error) {
          console.warn('Using the standard model for ' + name, error);
        }
      }
    }
    await Promise.all([fill(), fill()]);
  };
}

export async function warmBodies(renderer, geometries = new Set(Object.values(sources).map(s => s.geometry))) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), target = new THREE.WebGLRenderTarget(1, 1), flat = new THREE.MeshBasicMaterial(), dot = new THREE.Mesh(undefined, flat); dot.frustumCulled = false; scene.add(dot);
  try {
    for (const g of geometries) {
      const was = renderer.getRenderTarget(), { start, count } = g.drawRange;
      dot.geometry = g;
      try {
        g.setDrawRange(0, 3);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(was);
        g.setDrawRange(start, count);
      }
      await new Promise(r => setTimeout(r, 0));
    }
  } finally { target.dispose(); flat.dispose(); }
}

const PRESS = 'float under=smoothstep(uVeil.z,uVeil.z+.10,dot(transformed.xz,uVeil.xy)); transformed.y=mix(transformed.y,min(transformed.y,uVeil.w),under);';
// The gown mesh ends in shoes, without lower legs under the fabric. During
// a deep fold the thigh weights alone can pull the hem clear of both shoes.
// Rebalance the existing weights towards the shins for both skin and normals.
const FOLD = `
#ifdef USE_SKINNING
  vec4 hemWeight = skinWeight;
  if (uShins.x >= 0. && region.z > 127. && position.y < .47) {
    float low = min(min(uLeg[0].y, uLeg[3].y), min(uLeg[1].y, uLeg[4].y));
    float bend = max(length(uLeg[0]+uLeg[2]-2.*uLeg[1]), length(uLeg[3]+uLeg[5]-2.*uLeg[4]));
    float fold = smoothstep(.37,.63,bend)*(1.-smoothstep(.22,.41,low));
    vec4 shins = skinWeight*(1.-step(.5,min(abs(skinIndex-uShins.x),abs(skinIndex-uShins.y))));
    float weight = dot(shins,vec4(1.));
    if (weight > .001) hemWeight = mix(skinWeight,shins/weight,.8*fold*(1.-smoothstep(.10,.47,position.y)));
  }
#endif`;
// Let the width of the skirt settle over the calves when lying face down.
const DRAPE = `if (uShins.x >= 0.) {
  float calf = max(max(uLeg[1].y,uLeg[2].y),max(uLeg[4].y,uLeg[5].y));
  transformed.y -= .84*max(0.,transformed.y-calf-.07)*(1.-smoothstep(.13,.35,calf))*(1.-smoothstep(.30,.75,position.y));
}`;

function material(noise, look, { opts, bones }, legs, char, water, veil) {
  const shins = opts.outfit === 'gown' ? new THREE.Vector2(bones.findIndex(b => b.name === 'shinL'), bones.findIndex(b => b.name === 'shinR')) : new THREE.Vector2(-1, -1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), c = k => ({ value: new THREE.Color(...look[k]) });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise: { value: noise }, cSkin: c('skin'), cTop: c('top'), cTop2: c('top2'), cLow: c('lower'), cHair: c('hair'), cShoe: c('shoe'), cAccent: c('accent'), cSatin: c('lapel'), cShirt: c('shirt'), cApron: c('apron'), cGear: c('gear'), uLip: c('lips'), cGlove: c('glove'), uKind: { value: FABRIC[look.fabric] }, uLowKind: { value: FABRIC[look.lowFabric] }, uLapelKind: { value: FABRIC[look.lapelFabric] }, uPattern: { value: look.pattern }, uFront: { value: FRONT[look.front] }, uVee: { value: opts.vee ?? 1.13 }, uSash: { value: look.sash ? 1 : 0 }, uGlove: { value: look.gloves ? 1 : 0 }, uPocket: { value: look.pocket ? 1 : 0 }, uPleats: { value: look.pleats ? 1 : 0 }, uScalp: { value: look.scalp ?? 1 }, uStubble: { value: look.stubble ?? 0 }, uLeg: { value: legs }, uChar: char, uWater: water, uVeil: veil, uLegR: { value: opts.outfit === 'gown' ? 1 : 1.24 } });
    s.uniforms.uShins = { value: shins };
    s.vertexShader = s.vertexShader
      .replace('#include <skinnormal_vertex>', FOLD + '\n' + THREE.ShaderChunk.skinnormal_vertex.replaceAll('skinWeight', 'hemWeight'))
      .replace('#include <skinning_vertex>', THREE.ShaderChunk.skinning_vertex.replaceAll('skinWeight', 'hemWeight'));
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 region, tint; attribute vec2 cloth; uniform vec3 uLeg[6]; uniform vec2 uShins; uniform float uLegR; uniform vec4 uVeil; varying vec2 vR, vC; varying vec4 vT; varying vec3 vB, vBN; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=vec2(region.x,region.y/255.); vT=tint; vC=cloth*2.; vB=position; vBN=normal;').replace('#include <project_vertex>', `if(region.z>127.){ ${DRAPE} for(int k=0;k<4;k++){ int i=k<2?k:k+1; vec3 A=uLeg[i], B=uLeg[i+1]-A, d=transformed-A; float h=clamp(dot(d,B)/max(dot(B,B),1e-6),0.,1.), r=uLegR*((k==0||k==2)?mix(.088,.066,h):mix(.066,.054,h)); d-=B*h; float l=length(d); vec3 q=normalize(vec3(d.x,d.y*.25,d.z)+1e-5); transformed+=q*max(0.,r-l)*(1.-smoothstep(.86,.98,position.y)); } }\nvY=transformed.y; ${PRESS}\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise; uniform vec3 cSkin,cTop,cTop2,cLow,cHair,cShoe,cAccent,cSatin,cShirt,cApron,cGear,uLip,cGlove; uniform float uKind,uLowKind,uLapelKind,uPattern,uFront,uVee,uSash,uGlove,uPocket,uPleats,uScalp,uStubble,uChar,uWater; varying float vY; varying vec2 vR, vC; varying vec4 vT; varying vec3 vB, vBN; float bodyR=.8, bodyM=0., bodyH=0., bodyS=.22; vec2 bodyT=vec2(0.);
      vec4 tr(vec3 p){ vec3 w=pow(abs(vBN),vec3(4.)); w/=max(w.x+w.y+w.z,1e-5); return texture2D(uNoise,p.zy)*w.x+texture2D(uNoise,p.xz)*w.y+texture2D(uNoise,p.xy)*w.z; }
      float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float aa(float d){ float w=fwidth(d)*.75+1e-5; return (1.-smoothstep(-w,w,d)); }
      float weave(vec2 u,float p){ vec2 q=u/p; float w=max(length(dFdx(q)),length(dFdy(q))); return .5+.5*sin(q.x*6.2832)*sin(q.y*6.2832)*(1.-smoothstep(.25,.6,w)); }
      vec3 fabric(float k,vec2 u,vec3 a,float n){ float wv=weave(u,.0016);
        if(k<.5){ bodyR=.86; bodyS=.30; bodyH=wv*.0001; return a*(.90+.10*wv+.10*(n-.5)); }
        if(k<1.5){ float nap=texture2D(uNoise,u*2.3).b; bodyR=.92; bodyS=2.6; return a*(.50+.55*nap); }
        if(k<2.5){ bodyR=.43+.12*(n-.5); bodyS=.75; bodyH=(texture2D(uNoise,vec2(u.x*3.1,u.y*.7)).g-.5)*.0030; return a*(.90+.14*(n-.5)); }
        if(k<3.5){ vec2 q=u/.0058; q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q), f=fract(q)-.5; float r=h21(i), far=smoothstep(.22,.75,max(length(dFdx(q)),length(dFdy(q)))); float rim=1.-smoothstep(.40,.50,length(f)); bodyT=(vec2(h21(i+7.),h21(i+19.))-.5)*mix(1.0,.38,far); bodyR=mix(.22,.40,far); bodyM=.65; bodyS=.4; float g=step(.93,h21(i+3.)); return a*mix((.45+1.1*r)*mix(.35,1.,rim),1.05,far)+vec3(g*.5)*(1.-far*.6); }
        bodyR=.88; bodyS=.18; bodyH=wv*.00012; return a*(.93+.08*wv+.06*(n-.5)); }
      float button(vec2 p,float r){ return (1.-smoothstep(r*.88,r,length(p))); }`)
      .replace('#include <map_fragment>', `
      if(vY<uWater) discard; vec3 col; float id=floor(vR.x+.5); vec4 n1=tr(vB*2.1), n2=tr(vB*11.); float ang=atan(vB.x,vB.z+1e-6), ed=vT.x*.05;
      if(id<.5){ float ax=abs(vB.x), pore=texture2D(uNoise,vB.xy*26.).a*.5+tr(vB*31.).a*.5, blot=tr(vB*5.).g; col=cSkin*(.80+.22*n1.b+.16*pore); col=mix(col,cSkin*vec3(1.10,.86,.80),smoothstep(.45,.75,blot)*.35);
        if(vR.y>.5){ col=mix(col,cSkin*vec3(1.18,.70,.62),vT.y*.62); float crease=texture2D(uNoise,vec2(vB.x*38.,vB.y*4.)).a; col=mix(col,cSkin*uLip*(.80+.32*crease),vT.x*.88); col=mix(col,cHair*.55,vT.z*uScalp*(.72+.3*n2.a)); col=mix(col,col*vec3(.70,.74,.80),uStubble*(1.-smoothstep(1.598,1.606,vB.y-max(ax-.03,0.)*1.3))*smoothstep(1.535,1.555,vB.y)*smoothstep(-.01,.02,vB.z)*(1.-vT.x)*(.45+.5*n2.a)); }
        else col=mix(col,cSkin*vec3(1.25,.98,.92)+.05,vT.x*.75);
        if(vR.y>.5) col=mix(col,vec3(.050,.007,.007),1.-smoothstep(.01,.09,vT.w)); float oil=vR.y>.5?max((1.-smoothstep(.004,.016,ax))*step(1.6,vB.y),vT.x*.9):vT.x*1.2; bodyR=.56-.17*oil+.16*(pore-.5); bodyH=pore*.00016*(1.-vT.x*.4);
        if(uGlove>.5&&vR.y<.5&&ax>.20){ float gl=1.-smoothstep(-.002,.002,vB.y-1.265+.012*sin(ang*3.)); vec3 g=fabric(2.,vB.xy,cGlove,n1.b); col=mix(col,g,gl); bodyR=mix(.55,.42,gl); bodyH=mix(bodyH,.0012*sin(vB.y*260.)*smoothstep(1.13,1.18,vB.y)*(1.-smoothstep(1.20,1.24,vB.y)),gl); } }
      else if(id>6.5&&id<7.5){ col=vec3(.62,.57,.47); bodyR=.25; }
      else if(id<1.5){ vec2 u=vC; vec3 b=cTop; if(uPattern>.5&&uPattern<1.5) b=mix(cTop,cTop2,aa(abs(fract(u.x/.021)-.5)-.035)*.55); else if(uPattern>1.5&&uPattern<2.5){ vec2 k=abs(fract(u/.036)-.5); b=mix(cTop,cTop2,(aa(k.x-.13)+aa(k.y-.13))*.42); b=mix(b,cTop2*.4,(aa(abs(k.x-.36)-.02)+aa(abs(k.y-.36)-.02))*.35); } else if(uPattern>2.5) b=mix(cTop,cTop2,smoothstep(.52,.60,tr(vB*3.2+3.).g));
        col=fabric(uKind,u,b,n1.b); float px=vB.x, y=vB.y; bool fr=vB.z>0.&&abs(px)<.11;
        if(uFront>.5&&uFront<1.5&&fr&&y<uVee){ float ln=abs(px+.012); col*=1.-.72*(1.-smoothstep(.0008,.0030,ln))*step(uVee-.36,y); bodyH-=.0012*(1.-smoothstep(.0,.010,px+.012))*step(-.012,px); for(int k=0;k<2;k++) { float bt=button(vec2(px-.012,y-uVee+.022+float(k)*.088),.0088); col=mix(col,cSatin*.8+.012,bt); bodyH+=bt*.0014; bodyR=mix(bodyR,.35,bt); } }
        if(uPocket>.5&&vB.z>0.){ float fl=(1.-smoothstep(.0,.0016,abs(y-.985-.10*(abs(px)-.12))))*step(.070,abs(px))*step(abs(px),.155); col*=1.-.6*fl; vec2 q=vec2(px-.104,y-1.300); float bx=max(abs(q.x)-.024,abs(q.y-.006-.004*sin(q.x*260.))-.010); col=mix(col,cAccent,aa(bx)); bodyH+=.0010*aa(bx); }
        if(uFront>1.5&&uFront<2.5&&vB.z>0.){ float ln=1.-smoothstep(.0006,.0022,abs(px-.082+(1.42-y)*.05)); col*=1.-.40*ln*step(y,1.44); vec2 q=vec2(abs(px)-.056+(1.42-y)*.03,mod(y+.018,.078)-.039); float bt=button(q,.0088)*step(y,1.43)*step(1.06,y); col=mix(col,vec3(.05,.05,.055),bt); bodyR=mix(bodyR,.3,bt); bodyH+=bt*.0016; }
        if(uFront>2.5&&fr&&y<uVee+.01){ float ln=1.-smoothstep(.0003,.0014,abs(abs(px-.004)-.0135)); col*=1.-.3*ln; float bt=button(vec2(px-.004,mod(y,.082)-.041),.0060); col=mix(col,uFront>3.5?cTop2:vec3(.72,.70,.64),bt); bodyR=mix(bodyR,.35,bt); bodyH+=bt*.0014; }
        if(uSash>.5){ float sa=smoothstep(.0,.0012,.030-abs(y-1.088))*step(abs(px),.20); vec3 k=fabric(2.,u,cAccent,n1.b); if(sa>.5){ col=k; bodyM=0.; bodyT=vec2(0.); bodyH=.0016*sin(y*430.+sin(ang*3.)); } }
        col*=1.-.26*step(.35,fract((u.x+u.y)/.0052))*(1.-smoothstep(.0006,.0011,abs(ed-.0165)))*step(uKind,.5); bodyH-=.0005*(1.-smoothstep(.0,.0020,abs(ed-.0180))); }
      else if(id<2.5){ vec2 u=vC; vec3 b=cLow; if(uPattern>.5&&uPattern<1.5) b=mix(cLow,cTop2,aa(abs(fract(u.x/.021)-.5)-.035)*.45); if(uFront>1.5&&uFront<2.5){ vec2 k=step(.5,fract(u/.018)); b=mix(cLow,cTop2,(k.x+k.y)*.5*(1.-.5*smoothstep(.3,1.,fwidth(u.y/.018)))); } col=fabric(uLowKind,u,b,n1.b); float side=abs(abs(ang)-1.5708); if(uLapelKind>1.5&&uPocket>.5&&uFront<1.5){ float lx=abs(vB.x)-.0965; float st=(1.-smoothstep(.0075,.0085,abs(vB.z+.006)))*step(0.,lx); col=mix(col,cSatin,st); bodyR=mix(bodyR,.32,st); }
        if(uFront>2.5&&uFront<3.5){ float pk=max(abs(abs(vB.x)-.0)-.052,abs(vB.y-1.215)-.045); float ln=(1.-smoothstep(.0005,.0016,abs(pk)))*step(0.,vB.z)*step(1.0,vB.y); col*=1.-.35*ln; bodyH-=.0008*ln; float bk=button(vec2(abs(vB.x)-.090,vB.y-1.318),.0105)*step(0.,vB.z); col=mix(col,vec3(.62,.44,.20),bk); bodyM=mix(bodyM,1.,bk); bodyR=mix(bodyR,.3,bk); col=mix(col,col*1.5+.02,.25*smoothstep(.5,.8,n1.g)); } }
      else if(id<3.5){ col=cHair; }
      else if(id<4.5){ col=cShoe*(.85+.3*n1.b); bodyR=.24+.10*n1.a; float ax=abs(vB.x)-.100; float lace=step(.5,fract(vB.z*70.))*(1.-smoothstep(.010,.013,abs(ax)))*smoothstep(.030,.040,vB.z)*(1.-smoothstep(.084,.092,vB.z))*step(.045,vB.y); col*=1.-.5*lace; bodyH=lace*.0014-.0010*(1.-smoothstep(.0,.0015,abs(vB.z-.112+.6*ax*ax*20.))); if(vB.y<.0125){ col=vec3(.018,.014,.012); bodyR=.6; } bodyS=.1; }
      else if(id<5.5){ col=uFront>2.5&&uFront<3.5?fabric(0.,vB.xy,cAccent,n1.b):fabric(2.,vB.xy,cAccent,n1.b); bodyR+=.12; }
      else if(id<6.5){ col=fabric(uLapelKind,vC,cSatin,n1.b); col*=1.-.35*(1.-smoothstep(.0004,.0016,ed)); }
      else if(id<8.5){ col=fabric(4.,vB.xy*1.,cShirt,n1.b); if(uFront>2.5) col*=1.-.15*(1.-smoothstep(.0003,.0014,abs(ed-.006))); if(vT.x>.5&&vT.w>=0.){ float px=vB.x; if(uPleats>.5&&vB.y<1.45&&abs(px)<.07){ float p=fract(px/.0085); bodyH+=.0010*p; col*=.90+.10*p; } if(vB.z>0.&&vB.y<1.455&&uFront<1.5){ float bt=button(vec2(px,mod(vB.y+.01,.075)-.0375),.0048); col=mix(col,vec3(.012),bt*uPleats); bodyR=mix(bodyR,.2,bt); } } }
      else if(id<9.5){ col=fabric(4.,vB.xy,cApron,n1.b); float px=vB.x; col*=1.-.20*(1.-smoothstep(.0005,.0018,abs(ed-.012))); if(vB.y<1.0&&vB.z>.05){ float pk=max(abs(abs(px)-.075)-.055,abs(vB.y-.80)-.055); col*=1.-.22*(1.-smoothstep(.0005,.0018,abs(pk))); } if(vB.y<.9) col=mix(col,col*vec3(.86,.78,.66),smoothstep(.62,.78,n2.g)*.35); bodyS=.12; }
      else { float metal=step(.75,vT.x), gloss=step(.25,vT.x)*(1.-metal); col=mix(cGear*(.7+.6*n1.b),vec3(.50,.51,.53),metal); bodyR=mix(.62,.32,metal); bodyM=metal; if(gloss>.5){ col=vec3(.006); bodyR=.06; } if(metal>.5&&vB.y<1.0&&vB.y>.7) { col=mix(col,vec3(.30,.13,.04),step(vB.y,.985)); if(vB.y<.985){ bodyM=0.; bodyR=.5; } } bodyS=.1; }
      if(uChar>0.){ float bk=uChar*smoothstep(.10,.55,n1.g+n2.a*.35); col=mix(col,vec3(.012,.010,.009)+col*.05,bk); bodyR=mix(bodyR,.95,bk); bodyM*=1.-bk; }
      diffuseColor.rgb=max(col,vec3(0.));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bodyR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=bodyM;')
      .replace('#include <normal_fragment_maps>', `{ vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition); vec3 r1=cross(vy,normal), r2=cross(normal,vx); float det=dot(vx,r1); vec3 g=sign(det)*(dFdx(bodyH)*r1+dFdy(bodyH)*r2); vec3 bn=abs(det)*normal-g; float bl=dot(bn,bn); if(bl>1e-24) normal=bn*inversesqrt(bl); if(bodyT.x!=0.){ vec3 t1=normalize(cross(normal,vec3(.13,.97,.21))+1e-5), t2=cross(normal,t1); normal=normalize(normal+t1*bodyT.x+t2*bodyT.y); } }`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color; float ndl = dot( geometryNormal, directLight.direction ); vec3 soft = clamp( ( vec3( ndl ) + vec3( .42, .16, .09 ) ) / ( 1. + vec3( .42, .16, .09 ) ), 0., 1. ); soft *= soft * .35 + .65; vec3 softIrradiance = ( vR.x < .5 ? soft : vec3( dotNL ) ) * directLight.color;`).replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF', 'reflectedLight.directDiffuse += softIrradiance * diffuseBRDF'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float ao=clamp(vT.w,0.,1.); ao=ao*ao*.35+ao*.65; vec3 tintAO=vR.x<.5?pow(vec3(ao),vec3(.62,1.,1.12)):vec3(ao); reflectedLight.indirectDiffuse*=tintAO; reflectedLight.directDiffuse*=mix(vec3(1.),tintAO,.45); reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directSpecular*=ao; }`)
      .replace('#include <opaque_fragment>', `{ float w=pow(clamp(1.-abs(dot(normalize(vViewPosition),normal)),0.,1.),bodyS>1.?2.:3.); outgoingLight+=(vR.x<.5?cSkin*vec3(1.,.45,.30):diffuseColor.rgb)*w*bodyS*(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(vec3(.05),bodyS>1.?diffuseColor.rgb*3.:vec3(1.)); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'guest2'; return shared.wrap(mat);
}

function hairMaterial(look, water, veil) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.55, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.uniforms.cHair = { value: new THREE.Color(...look.hair) }; s.uniforms.uVeil = veil; s.uniforms.uWater = water;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 region, tint; uniform vec4 uVeil; varying vec3 vTan, vRound, vRest; varying vec2 vS; varying float vFace, vY;').replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>\n vFace=step(.045,position.z)*step(abs(position.x),.053)*step(position.y,1.69); vTan=tint.xyz*2.-1.; vS=vec2(tint.w,region.y/255.); vRest=position; vRound=position-vec3(0.,clamp(position.y,1.30,1.66),-.01);\n #ifdef USE_SKINNING\n vTan=vec4(skinMatrix*vec4(vTan,0.)).xyz; vRound=vec4(skinMatrix*vec4(vRound,0.)).xyz;\n #endif\n vTan=normalize(normalMatrix*vTan+1e-5); vRound=normalize(normalMatrix*vRound+1e-5);`).replace('#include <project_vertex>', `vY=transformed.y; ${PRESS}\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cHair; uniform float uWater; varying vec3 vTan, vRound, vRest; varying vec2 vS; varying float vFace, vY;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat fine=smoothstep(.0014,.0036,length(fwidth(vRest))); normal=normalize(mix(normal,normalize(vRound),fine*.9));')
      .replace('#include <map_fragment>', 'if(vY<uWater) discard; diffuseColor.rgb=cHair*(.40+.75*vS.y)*(.38+.70*smoothstep(0.,.6,vS.x));')
      .replace('#include <opaque_fragment>', `
        { vec3 T=normalize(vTan+1e-5), V=normalize(vViewPosition), L=normalize(V*.6+(viewMatrix*vec4(0.,1.,.1,0.)).xyz), H=normalize(L+V), E=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse*.5)/max(vec3(.004),diffuseColor.rgb);
          float a=dot(normalize(T+normal*(.10+.14*vS.y)),H), b=dot(normalize(T-normal*(.16+.14*vS.y)),H); outgoingLight+=(1.-.9*vFace)*(1.-.45*fine)*min(E,vec3(6.))*((vec3(.012)+diffuseColor.rgb*.35)*pow(max(0.,1.-a*a),70.)+diffuseColor.rgb*.8*pow(max(0.,1.-b*b),14.)); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'guesthair5'; return shared.wrap(mat);
}

const eyeGeo = new THREE.SphereGeometry(1, 14, 10);
function eyeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=normalize(position);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <map_fragment>', `float r=vO.z<0.?9.:length(vO.xy), an=atan(vO.y,vO.x+1e-6); float fib=.72+.30*sin(an*31.+sin(an*7.)*2.)+.22*sin(an*67.+r*30.);
  vec3 iris=mix(vec3(.30,.15,.055),vec3(.085,.036,.014),smoothstep(.20,.44,r))*fib; iris*=1.-.75*smoothstep(.36,.46,r); vec3 white=vec3(.56,.51,.47)*(1.-.35*smoothstep(.55,1.,r))*mix(vec3(1.),vec3(1.,.74,.68),smoothstep(.6,.95,abs(vO.x)));
  diffuseColor.rgb=mix(vec3(.004),iris,smoothstep(.165,.195,r)); diffuseColor.rgb=mix(diffuseColor.rgb,white,smoothstep(.43,.50,r)); float shade=1.-smoothstep(.05,.62,vO.y); diffuseColor.rgb*=.30+.70*shade;`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=.62; reflectedLight.indirectSpecular*=.55;'); };
  m.customProgramCacheKey = () => 'guesteye1'; return shared.wrap(m);
}

export function createHuman(name, look, height = 1) {
  const slot = sources[name], { head } = slot, root = new THREE.Group(), bones = {}, list = [], rest = {}, far = sources[`${name}_far`]?.geometry ?? slot.geometry;
  for (const b of head.bones) { const bone = new THREE.Bone(); rest[b.name] = new THREE.Vector3(...b.pos); bones[b.name] = bone; list.push(bone); bone.position.copy(rest[b.name]); if (b.parent) { bone.position.sub(rest[b.parent]); bones[b.parent].add(bone); } else root.add(bone); }
  root.updateMatrixWorld(true); const legs = Array.from({ length: 6 }, () => new THREE.Vector3()), char = { value: 0 }, water = { value: -99 }, veil = { value: new THREE.Vector4(0, 0, 9, 0) }, mesh = new THREE.SkinnedMesh(far, [material(shared.noise, look, head, legs, char, water, veil), hairMaterial(look, water, veil)]); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); root.add(mesh);
  const h = { level: 1, bare: false }, range = (g, group, set) => { const [start, count] = (h.bare ? g.userData.bare : g.userData)[set][group.materialIndex]; group.start = start; group.count = count; };
  mesh.onBeforeRender = (r, scene, c, g, m, group) => range(g, group, scene.overrideMaterial ? 'cast' : h.level ? 'full' : 'tiny'); mesh.onBeforeShadow = (r, o, c, sc, g, m, group) => range(g, group, 'cast');
  bones.head.scale.setScalar(1.09); const eyes = head.eyes.map(e => { const m = new THREE.Mesh(eyeGeo, shared.eye); m.scale.setScalar(head.eyeR); m.position.set(...e).sub(rest.head); bones.head.add(m); return m; });
  root.scale.setScalar(height); return { root, bones, rest, mesh, legs, lids: [bones.lidL, bones.lidR], eyes, name, height, char, water, veil, opts: head.opts, bare(on) { h.bare = on && !!far.userData.bare; }, detail(on) { h.level = Number(on === true ? 2 : on === false ? 1 : on); const g = h.level === 2 ? slot.geometry : far; if (mesh.geometry !== g) mesh.geometry = g; for (const e of eyes) e.visible = h.level > 0 && veil.value.z > 5; } };
}
export const wrapped = m => shared.wrap(m);

export function createHat(name, look) {
  const { head } = sources[name], { geometry } = sources[`${name}_far`], { position: P, normal: N, tint: C } = geometry.attributes, I = geometry.index.array, [from, count] = geometry.userData.hat, seen = new Map(), at = [], up = [], shade = [], index = []; let rim = 9; for (let i = from; i < from + count; i++) rim = Math.min(rim, P.getY(I[i]));
  for (let i = from; i < from + count; i++) { const j = I[i]; if (!seen.has(j)) { seen.set(j, seen.size); at.push(P.getX(j), P.getY(j), P.getZ(j)); up.push(N.getX(j), N.getY(j), N.getZ(j)); const inside = N.getY(j) < -0.6 && P.getY(j) < rim + 0.05 ? 0.12 : C.getW(j); shade.push(inside, inside, inside); } index.push(seen.get(j)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); g.setIndex(index); g.computeBoundingBox(); const size = g.boundingBox.getSize(new THREE.Vector3()), mid = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-mid.x, -mid.y, -mid.z);
  const mesh = new THREE.Mesh(g, shared.wrap(new THREE.MeshStandardMaterial({ color: new THREE.Color(...(head.opts.hat === 'toque' ? look.apron : look.accent)), roughness: 0.92, vertexColors: true }))), hat = new THREE.Group(); mesh.castShadow = mesh.receiveShadow = true; hat.add(mesh); const joint = head.bones.find(b => b.name === 'head').pos; return { hat, at: mid.sub(new THREE.Vector3(...joint)), wide: Math.max(size.x, size.z) / 2, tall: size.y / 2 };
}
