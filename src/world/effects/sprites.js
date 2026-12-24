import * as THREE from 'three';

export const KIND = { soot: 0, steam: 1, dust: 2, gas: 3, snow: 4, powder: 5, flour: 6, mist: 7, fumes: 8, pepper: 9 };
export const TINT = [[0.125, 0.112, 0.104], [0.74, 0.77, 0.82], [0.60, 0.54, 0.45], [0.70, 0.69, 0.43], [0.66, 0.75, 0.90], [0.92, 0.94, 0.97], [0.86, 0.78, 0.60], [0.52, 0.60, 0.68], [0.70, 0.76, 0.22], [0.15, 0.10, 0.06]].map(c => new THREE.Vector3(...c));
const size = new THREE.Vector2();

const HEAD_V = /* glsl */`
attribute vec4 at, info, more; uniform float uPx; varying vec2 vU; varying vec4 vI, vM; varying float vS, vY;
float reach(vec3 p){ return uPx*projectionMatrix[1][1]/max(-(viewMatrix*vec4(p,1.)).z,.1); }
vec3 across(){ return vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); }
void place(vec3 p, float lift){ gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); vec4 q=projectionMatrix*viewMatrix*vec4(p+normalize(cameraPosition-p)*lift,1.); gl_Position.z=q.z/q.w*gl_Position.w; }`;
const HEAD_F = /* glsl */`
uniform float uTime; uniform sampler2D uNoise; uniform vec3 uTint[${TINT.length}]; varying vec2 vU; varying vec4 vI, vM; varying float vS, vY;
vec3 burn(float h){ h=clamp(h,0.,1.); return mix(mix(vec3(.34,.030,.002),vec3(1.75,.40,.032),smoothstep(0.,.5,h)),vec3(3.3,1.75,.42),smoothstep(.5,1.,h)); }`;

export class Sprites {
  constructor(max, { vertex, fragment, noise, additive = false, order }) {
    const g = new THREE.InstancedBufferGeometry(), col = name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    this.max = max; this.n = 0; this.at = col('at'); this.info = col('info'); this.more = col('more'); this.uniforms = { uTime: { value: 0 }, uPx: { value: 450 }, uNoise: { value: noise }, uTint: { value: TINT } };
    const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, vertexShader: HEAD_V + vertex, fragmentShader: HEAD_F + fragment });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.onBeforeRender = r => { this.uniforms.uPx.value = r.getDrawingBufferSize(size).y / 2; };
  }
  begin(time) { this.n = 0; this.uniforms.uTime.value = time; }
  put(x, y, z, s, a, b, c, d, e = 0, f = 0, g = 0, h = 0) { if (this.n >= this.max) return; const n = this.n++; this.at.setXYZW(n, x, y, z, s); this.info.setXYZW(n, a, b, c, d); this.more.setXYZW(n, e, f, g, h); }
  end() { const n = this.n; this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.at, this.info, this.more]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
}

export const BILLOW = {
  vertex: /* glsl */`
void main(){ vU=position.xy*2.; vI=info; vM=more; vS=at.w; vec3 X=across(); float wide=info.x<0.?mix(1.,-info.x,abs(dot(X,vec3(sin(more.w),0.,cos(more.w))))):1.; vec3 p=at.xyz+(X*position.x*wide+vec3(0.,max(info.x,step(info.x,0.))*position.y,0.))*at.w; vY=p.y-more.y; place(p,at.w*.25); }`,
  fragment: /* glsl */`
void main(){ float r=length(vU); if(r>1.) discard; int K=int(vI.w+.5); float jet=step(vI.x,0.), c=cos(vM.w), s=sin(vM.w), T=uTime*.045; vec2 q=mix(mat2(c,-s,s,c)*vU,vU*vec2(.8,1.6),jet);
 vec4 n=texture2D(uNoise,q*.17+vI.y*.73+vec2(0.,-T)), m=texture2D(uNoise,q*.45+vI.y*1.91+(n.rg-.5)*.17+vec2(0.,-T*1.6));
 float d=(1.-r)*mix(1.75,1.45,jet)+(n.r-.5)*mix(1.5,2.2,jet)+(m.g-.5)*mix(.85,1.5,jet)-.36, a=smoothstep(0.,.55,d)*(1.-smoothstep(.70,1.,r))*smoothstep(0.,max(.05,vS*.30),vY);
 if(K==3) a*=.25+.60*smoothstep(.35,.72,n.r*.6+m.g*.4);
 float up=clamp(.5+vU.y*.40+(n.g-.5)*1.15+(m.b-.5)*.55,0.,1.), H=vM.x, h=H*(1.30-.6*r)+(m.g-.5)*1.5*H-(1.-H)*.12, f=smoothstep(.06,.42,h)*step(.004,H);
 vec3 body=uTint[K]*mix(.30,1.25,up)*vM.z; float A=a*vI.z; gl_FragColor=vec4(body*A*(1.-f*.9)+burn(h)*f*a*min(1.,vI.z*1.5),A*(1.-f*.30)); }`
};

export const FLAME = {
  vertex: /* glsl */`
varying vec2 vO; void main(){ vI=info; vM=more; float k=1., px=reach(at.xyz); if(info.w>.5) k=clamp(3.2/max(px*at.w*.40,.02),1.,9.); vS=at.w; vO=vec2(dot(across(),at.xyz),at.y)*step(.001,more.w); float H=at.w*info.x; vU=vec2(position.x*2.,position.y+.5); vY=1./k; float low=info.w>.5?-.22:-.04; vec3 p=at.xyz+(across()*(position.x*at.w+more.y*vU.y*vU.y*at.w)+vec3(0.,(vU.y+low)*H,0.))*k; place(p,info.w>.5?.02:.08*at.w); }`,
  fragment: /* glsl */`
varying vec2 vO; void main(){ vec2 u=vU; float seed=vI.y, gain=vI.z;
 if(vI.w>.5){ vec2 p=vec2(u.x*1.0,u.y*1.7-.374); float fl=texture2D(uNoise,vec2(uTime*.19+seed*.31,seed*.71)).r-.5, y=clamp(p.y,0.,1.); p.x+=fl*.55*y*y; p.y/=1.+fl*.35; y=clamp(p.y,0.,1.); float w=.40*pow(y+.002,.55)*pow(1.-y+.0005,.85), e=w-abs(p.x), aa=max(fwidth(p.x),.03), cov=smoothstep(0.,aa*1.6,e)*step(0.,p.y)*step(p.y,1.), core=clamp(e/max(w,.02),0.,1.);
  vec3 hot=vI.w>1.5?mix(vec3(.05,.20,1.10),vec3(.30,.75,2.2),(1.-smoothstep(.05,.55,y))*core):mix(vec3(.10,.17,.75),mix(vec3(2.2,.75,.10),vec3(3.4,2.15,.72),core),smoothstep(.04,.34,y)); hot*=1.-.45*core*(1.-smoothstep(.06,.30,y));
  vec2 g=vec2(u.x,(p.y-.45)*1.05); float halo=exp(-dot(g,g)*5.5)*(1.-smoothstep(.65,1.,abs(u.x)))*smoothstep(0.,.16,u.y)*(1.-smoothstep(.84,1.,u.y)); vec3 glow=(vI.w>1.5?vec3(.03,.08,.30):vec3(.55,.21,.045))*halo*.34; float D=vY*vY*.6+vY*.4; gl_FragColor=vec4((hot*cov+glow)*gain*max(D,.35),cov*.75*gain); return; }
 float R=vM.w, held=step(.001,R), big=mix(vS,R,held), T=uTime*sqrt(max(big,.05))*1.15, k=1./clamp(big*1.15,.2,1.5); vec2 o=vec2(u.x*.5,u.y*vI.x)*vS*k, p=o+vO*k; float sway=texture2D(uNoise,vec2(seed*.37+p.x*.16*held,T*.06*k+p.y*.09)).r-.5; p.x+=sway*o.y*.55; float x=u.x+sway*u.y*.9;
 float a=texture2D(uNoise,vec2(p.x*.62+seed,p.y*.21-T*.30*k)).g, b=texture2D(uNoise,vec2(p.x*.95-seed*1.3+(a-.5)*.14,p.y*.40-T*.56*k)).b, n=a*.60+b*.40;
 float side=clamp(1.-x*x,0.,1.), d=side*1.02-u.y*1.22+(n-.5)*(1.25+u.y*2.0)-.05-2.2*smoothstep(.66,1.,u.y)+held*(sway*u.y*1.3-(1.-smoothstep(0.,.40,u.y))*(.10+.8*x*x+(b-.5)*.9)), foot=mix(smoothstep(0.,.10,u.y),smoothstep(.02,.34,u.y+(a-.5)*.26-.05*x*x),held), cov=smoothstep(0.,mix(.24,.34,held),d)*foot*smoothstep(0.,.16,1.-abs(u.x)), heat=clamp(d*.95+(.42-u.y)*.30+(b-.5)*.35,0.,1.);
 float soot=vM.x*smoothstep(.34,.80,u.y)*(1.-smoothstep(.80,1.,u.y))*smoothstep(-.55,.02,d)*(1.-cov)*smoothstep(.0,.3,1.-abs(u.x))*(.35+.65*b);
 vec3 c=burn(heat); c+=vec3(.02,.05,.28)*(1.-smoothstep(.0,.13,u.y))*side; gl_FragColor=vec4(c*cov*gain+vec3(.022,.018,.016)*vM.z*soot,cov*gain*mix(.80,.26+.58*heat,held)+soot*.62); }`
};

export const GLINT = {
  vertex: /* glsl */`
void main(){ vI=info; vM=more; vec4 c=viewMatrix*vec4(at.xyz,1.); vec3 v=mat3(viewMatrix)*more.xyz; float L=length(v.xy); vec2 d=L>1e-3?v.xy/L:vec2(0.,1.), e=vec2(-d.y,d.x); float px=uPx*projectionMatrix[1][1]/max(-c.z,.1), s=max(at.w,1.9/px); vS=clamp(at.w/s,.2,1.); vU=position.xy*2.; vY=0.; c.xy+=e*position.x*s+d*position.y*(s+L*info.x); gl_Position=projectionMatrix*c; }`,
  fragment: /* glsl */`
void main(){ float r=length(vU), d=clamp(1.-r,0.,1.); int K=int(vI.y+.5);
 if(K==3){ float x=(r-.84)/.07; gl_FragColor=vec4(vec3(.75,.82,1.)*exp(-x*x)*vI.z*(1.-smoothstep(.92,1.,r)),1.); return; }
 if(K==4){ float a=abs(vU.x), b=abs(vU.y), star=clamp(1.-a,0.,1.)*clamp(.05/(b+.02)-.05,0.,1.)*.35; gl_FragColor=vec4(vec3(5.5,3.9,2.5)*(d*d*d*2.2+d*star)*vI.z,1.); return; }
 vec3 c=K==0?mix(vec3(1.9,.26,.02),vec3(6.,3.1,1.),vM.w):K==1?vec3(1.7,3.4,8.5):vec3(.50,.57,.66)*vM.w; gl_FragColor=vec4(c*(d*d*1.4+.25*d)*vI.z*vS,1.); }`
};
