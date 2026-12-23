import * as THREE from 'three';

export const MARKS = ['plaster', 'wood', 'metal', 'stone', 'snow', 'cloth', 'ice', 'glass'];
export const WIDE = { plaster: 0.27, wood: 0.23, metal: 0.18, stone: 0.30, snow: 0.55, cloth: 0.14, ice: 0.60, glass: 0.55 };

const SHAPE = /* glsl */`
{ int K=int(vMark.x+.5); vec2 u=vMU; float r=length(u), an=atan(u.y,u.x+1e-5), sd=vMark.y; vec4 n=texture2D(uNoise,u*.75+sd), m=texture2D(uNoise,u*2.6+sd*1.9); vec2 dir=u/max(r,1e-3); vec3 c=vec3(.7); float a=0., tip=0., hole=0.; mRough=.85;
 float lump=(texture2D(uNoise,dir*.13+sd).r-.5);
 if(K==0){ float R=.205+lump*.16+(m.g-.5)*.05, inR=.092+(m.r-.5)*.03; hole=1.-smoothstep(inR-.012,inR+.012,r); float chip=1.-smoothstep(R-.014,R+.014,r), ray=pow(clamp(1.-abs(fract(an*.955+sd+(n.g-.5)*.9)-.5)*2.,0.,1.),26.)*(1.-smoothstep(.16,.30+.16*n.b,r)); c=mix(vec3(.80,.76,.69)*(.80+.35*m.b),vec3(.20,.17,.14),ray*(1.-chip)); a=max(chip,max(ray*.55,(1.-smoothstep(.20,.40,r))*.05)); tip=chip*(1.-smoothstep(inR,R+.02,r)*.4)*1.15; }
 else if(K==1){ vec2 s=vec2(u.x,u.y*.62); float grain=texture2D(uNoise,vec2(u.x*3.1+sd,u.y*.22)).b, q=length(s)+(grain-.5)*.16, w=length(s*vec2(1.,.8)); hole=1.-smoothstep(.070,.092,w+(m.r-.5)*.03); float chip=1.-smoothstep(.115,.140,q); c=vec3(.30,.245,.185)*(.45+.85*grain); a=max(chip,(1.-smoothstep(.15,.34,q))*.20*step(.45,grain)); tip=chip*.9; dir=normalize(vec2(u.x,u.y*.2)+1e-4); }
 else if(K==2){ float R=.30+lump*.06; float in1=1.-smoothstep(.12,.30,r), rim=exp(-(r-.27)*(r-.27)*420.); c=mix(vec3(.62,.61,.60),vec3(.17,.165,.16),in1*.85)+rim*.35; a=max(1.-smoothstep(R,R+.05,r),pow(clamp(1.-abs(fract(an*1.27+sd)-.5)*2.,0.,1.),18.)*(1.-smoothstep(.30,.48,r))*.7); tip=smoothstep(.02,.24,r)*(1.-smoothstep(.27,.33,r))*1.5; mRough=.26; }
 else if(K==3){ float R=.19+lump*.24+(m.g-.5)*.05, chip=1.-smoothstep(R-.012,R+.012,r); hole=(1.-smoothstep(.030,.060,r))*.75; float ray=pow(clamp(1.-abs(fract(an*.64+sd+(n.g-.5)*.7)-.5)*2.,0.,1.),30.)*(1.-smoothstep(.20,.44,r)); c=mix(vec3(.66,.64,.60)*(.65+.6*m.b),vec3(.10),ray*(1.-chip)); a=max(chip,max(ray*.6,(1.-smoothstep(.18,.42,r))*.12)); tip=chip*.75*(.6+.8*n.g); }
 else if(K==4){ float R=.24+lump*.10, in1=1.-smoothstep(R*.25,R,r), rim=exp(-(r-R-.03)*(r-R-.03)*260.); c=mix(vec3(.86,.90,.96),vec3(.34,.42,.58),in1); a=max(in1,rim*.85)*(1.-smoothstep(.42,.5,r)); tip=in1*1.3-rim*.6; }
 else if(K==5){ float R=.17+(texture2D(uNoise,dir*.30+sd).b-.5)*.22; hole=1.-smoothstep(R-.03,R,r); c=vec3(.30,.27,.24); a=max(hole,(1.-smoothstep(R,R+.10,r))*.42); }
 else { float px=length(vec2(length(dFdx(u)),length(dFdy(u))))*.71, s=an*2.23+sd, i=floor(s), f=fract(s)-.5, h1=fract(sin(i*12.99+sd)*4375.8), h2=fract(sin((i+3.)*78.2+sd)*4375.8), len=.12+.36*h2*h2+.10*h1, far=clamp(.03/max(px,1e-4),.12,1.);
  float ray=(1.-smoothstep(px*.35,px*1.15,abs(f+(h1-.5)*.6)/2.23*r-.0010))*(1.-smoothstep(len*.55,len,r))*smoothstep(.012,.03,r), rr=.085+.05*h1, r2=.19+.06*h2, ring=(1.-smoothstep(px*.35,px*1.15,abs(r-rr)-.0008))*step(.45,h2)+.7*(1.-smoothstep(px*.35,px*1.15,abs(r-r2)-.0006))*step(.72,h1);
  hole=K==7?1.-smoothstep(.019,.019+max(px,.004),r):0.; float crush=(1.-smoothstep(.024,.052+.03*n.g,r))*(.45+.5*m.b); a=clamp(ray*(.38+.55*h1)*far+ring*.40*far+crush*.72+(K==6?(1.-smoothstep(.08,.30,r))*.16:0.),0.,1.); vec3 am=texelFetch(uRooms,ivec2(0,int(vRoom+.5)),0).rgb; float day=K==6?.42:mix(.17,.60,clamp((am.r+am.g+am.b)*.6,0.,1.)); c=vec3(.80,.90,1.)*day*(.62+.60*ray*h2+.25*m.b); mBare=1.; }
 if(a<.004&&hole<.004) discard; diffuseColor=vec4(mix(c,vec3(.010,.009,.008),hole),max(a,hole)*vMark.z); mLean=dir*tip*(1.-hole); }`;

export class Marks {
  constructor(max, noise, lighting, envs) {
    const g = new THREE.PlaneGeometry(1, 1), mark = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('mark', mark); this.mark = mark; const m = lighting.wrap(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMap: envs.inside })), was = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => { was(s, r); s.uniforms.uNoise = { value: noise }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mark; varying vec4 vMark; varying vec2 vMU; varying vec3 vMT, vMB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark=mark; vMU=position.xy; vMT=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(1.,0.,0.)); vMB=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(0.,1.,0.));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; varying vec4 vMark; varying vec2 vMU; varying vec3 vMT, vMB; vec2 mLean=vec2(0.); float mRough=.8, mBare=0.;').replace('#include <map_fragment>', SHAPE).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mRough;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(vMT*mLean.x+vMB*mLean.y));').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(mBare>.5) gl_FragColor=vec4(diffuseColor.rgb,diffuseColor.a);'); }; m.customProgramCacheKey = () => `${key}|mark`;
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = false; this.mesh.renderOrder = 1;
  }
  set(i, matrix, kind, seed) { this.mesh.setMatrixAt(i, matrix); this.mark.setXYZW(i, MARKS.indexOf(kind), seed, 1, 0); this.mesh.instanceMatrix.needsUpdate = this.mark.needsUpdate = true; }
}
