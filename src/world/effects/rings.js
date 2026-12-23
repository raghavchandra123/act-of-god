import * as THREE from 'three';
import { TINT, THICK } from './streams.js';

const MAX = 6, ROUND = 72, UP = 10;

export class Rings {
  constructor(noise) {
    const g = new THREE.InstancedBufferGeometry(), P = [], T = [], col = name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    for (let i = 0; i <= ROUND; i++) for (let j = 0; j <= UP; j++) { P.push(i / ROUND, j / UP, 0); if (i && j) { const a = i * (UP + 1) + j, b = a - UP - 1; T.push(b - 1, a - 1, b, b, a - 1, a); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(T); g.instanceCount = 0; this.at = col('at'); this.size = col('size'); this.look = col('look'); this.more = col('more'); this.n = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNoise: { value: noise } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
attribute vec4 at, size, look, more; uniform sampler2D uNoise; varying vec4 vLook, vMore, vQ; varying vec3 vN, vP;
void main(){ float a=position.x*6.283185, v=position.y, k=look.w; vec2 d=vec2(sin(a),cos(a)), s=vec2(more.x,-more.x); float grow=1.-(1.-clamp(k/.20,0.,1.))*(1.-clamp(k/.20,0.,1.)), sink=clamp((k-.30)/.70,0.,1.);
 float rag=clamp(.46+.75*textureLod(uNoise,d*.10+s,0.).r+.75*(textureLod(uNoise,d*.32-s,0.).g-.5),.30,1.25), open=size.w*(.30+.70*clamp(k/.45,0.,1.)); vec2 r=d*(size.xy*(.80+.20*grow)+open*rag*pow(max(v,1e-4),1.6)); float y=size.z*grow*(1.-sink*sink)*rag*sin(v*1.45)*1.0073, c=cos(at.w), q=sin(at.w);
 vec2 n=normalize(d/max(size.xy,vec2(.01))); vN=vec3(n.x*c+n.y*q,-.45,n.y*c-n.x*q); vP=at.xyz+vec3(r.x*c+r.y*q,y,r.y*c-r.x*q); vLook=look; vMore=more; vQ=vec4(d,v,rag); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: /* glsl */`
uniform sampler2D uNoise; varying vec4 vLook, vMore, vQ; varying vec3 vN, vP;
void main(){ float v=vQ.z, k=vLook.w, thick=vMore.w; vec4 n=texture2D(uNoise,vQ.xy*.66+vec2(vMore.x,v*.10-k*.22)), m=texture2D(uNoise,vQ.xy*1.7+vec2(v*.34-k*.5,vMore.x)); float level=n.g*.55+m.r*.45+.34*(1.-v)+.10*thick, holes=mix(.24,.98,smoothstep(.18,1.,k))+.26*smoothstep(.70,1.,v), body=smoothstep(holes,holes+.07,level); if(body<.01) discard;
 float torn=1.-smoothstep(holes+.05,holes+.20,level), ridge=smoothstep(.40,.72,n.r*.6+m.g*.4), lip=max(torn,smoothstep(.72,.96,v)), foam=1.-smoothstep(0.,.24,v); vec3 N=normalize(vN), V=normalize(cameraPosition-vP); float edge=1.-abs(dot(N,V)), side=.55+.75*max(dot(N.xz,vMore.yz),0.);
 float a=body*clamp(mix(.20+.30*ridge+.45*lip+.40*edge*edge+.30*foam,.96,thick),0.,1.); vec3 c=vLook.rgb*mix(.50+.95*ridge+1.15*lip+.55*edge+.5*foam,.70+.45*ridge+.55*lip,thick)*side; gl_FragColor=vec4(c*a*1.25,a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3.3;
  }
  begin() { this.n = 0; }
  put(w, k, fluid, lit, seed, lamp) { if (this.n >= MAX || k <= 0 || k >= 1) return; const n = this.n++, c = TINT[fluid]; if (!c) throw new Error(`No stream colour for ${fluid}`); this.at.setXYZW(n, w.x, w.y, w.z, w.yaw); this.size.setXYZW(n, w.rx, w.rz, w.high, w.flare); this.look.setXYZW(n, c[0] * lit, c[1] * lit, c[2] * lit, k); this.more.setXYZW(n, seed, lamp.x, lamp.z, THICK.has(fluid) ? 1 : fluid === 'oil' ? 0.45 : 0); }
  end() { const n = this.n; this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.at, this.size, this.look, this.more]) a.needsUpdate = true; }
}
