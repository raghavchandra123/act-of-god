import * as THREE from 'three';

const o = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, f = d => ['fill', d], s = (d, w = 2.6) => ['line', d, w], cut = (d, w = 0) => ['cut', d, w];
const ART = {
  falls: [f('M8 3h16v10H8z'), s('M16 17v11M10 22.5l6 6 6-6', 3)],
  fire: [f('M17 2c1 6 8.5 9 8.5 17.5a9.5 9.5 0 0 1-19 0c0-4.500 2.200-6.500 3-10 2 1 3 2.600 3.200 4.400C15.500 11.500 17.500 7.500 17 2z'), cut('M16.200 17c.6 3 3.800 4 3.800 7a4 4 0 0 1-8 0c0-2.800 3.400-3.800 4.200-7z')],
  shock: [f('M19 2 6.500 18H14l-3 12L25.500 13H18z')],
  blast: [f(o(13.5, 19.5, 9.8)), f('M16.500 7.500l7.500 5.300-3 4.200-7.500-5.300z'), s('M22 9.500c1.200-2.800 2.800-3.600 4.300-3.200', 2.6), f('M27.500 0.500l1.200 3.200 3.300-.3-2.200 2.600 2 2.700-3.300-.3-1.200 3.100-1-3.200-3.200 0 2.200-2.500-1.800-2.700 3.100.6z')],
  blade: [f('M28 3 12.500 14.500l5 5z'), s('M10 13l9 9', 3), s('M12.500 19.500 5.500 26.500', 4.4)],
  drop: [s('M-1 15.500h4v16', 4), f(o(24, 26.500, 4.8)), s('M21 19 18.500 12', 7.4), s('M18 11 12 3M19 11l5.500-9', 4.4)],
  water: [f(o(16, 9, 4)), s('M3 19c3.200-3.500 5.400-3.500 8.700 0s5.400 3.500 8.700 0 5.400-3.500 8.700 0M3 26c3.200-3.500 5.400-3.500 8.700 0s5.400 3.500 8.700 0 5.400-3.500 8.700 0', 2.8)],
  gas: [f('M16 2c-7.500 0-11.500 5-11 11.500.4 5 3.500 8 6.500 10h9c3-2 6.100-5 6.500-10 .5-6.500-3.500-11.500-11-11.500z'), cut(o(11, 11.5, 3.8)), cut(o(21, 11.5, 3.8)), cut(o(8, 23.5, 7.6)), cut(o(24, 23.5, 7.6)), f(o(8, 23.5, 6)), f(o(24, 23.5, 6)), cut(o(8, 23.5, 2)), cut(o(24, 23.5, 2))],
  hot: [f('M14.500 5 27 .500 31.500 12.500 19 17z'), s('M15.500 7.800c-4 0-6 2-6 5.200', 5), f(o(9.500, 22, 4)), f('M1 32c0-4 3-4.800 8.500-4.800s8.500.8 8.500 4.800z')],
  slides: [f('M1.500 7h13.500v13H1.500z'), f(o(4.8, 24.500, 2.9)), f(o(11.8, 24.500, 2.9)), s('M18.500 13.500h11M24 7.500l6 6-6 6', 3.4)],
  food: [f('M13 3h6v6l4.500 5.500V27a2.500 2.500 0 0 1-2.500 2.500H11A2.500 2.500 0 0 1 8.500 27V14.500L13 9z'), cut('M12.500 17l7 7M19.500 17l-7 7', 2.4)],
  sip: [f('M8 4h16l-1.500 8.500a6.500 6.500 0 0 1-13 0z'), s('M16 18v9M10 28h12')],
  eat: [s('M7 4v6.500a4 4 0 0 0 8 0V4M11 4v24', 2.4), s('M23 28V4c-4 3-4.500 9-3.500 13H23')],
  sit: [s('M9 3v26M9 17h13v12', 3.4)],
  sleep: [f('M20 3a13 13 0 1 0 9 18A11 11 0 0 1 20 3z')],
  bath: [f('M3 15h26c0 8-3 11.500-8 11.500H11c-5 0-8-3.500-8-11.500z'), s('M7 15V7.500a3.500 3.500 0 0 1 7 0')],
  look: [s('M3 16c7-10.500 19-10.500 26 0-7 10.500-19 10.500-26 0z'), f(o(16, 16, 4.2))],
  hand: [f('M12.500 29 6 19.500c-1.500-2.300 1.500-4.500 3.300-2.500l2.700 3V6a2.500 2.500 0 0 1 5 0v8.500l7 1.600c2 .5 3 2 2.700 4.200L25.500 29z')],
  music: [s('M12 24V7l14-3.500V20'), f(o(8.8, 24, 3.8)), f(o(22.8, 20.5, 3.8))],
  smoke: [s('M3 25h19', 4.4), s('M27 25h1.500', 4.4), s('M26 18c0-4.500-5-3.500-5-8 0-3 3-3.500 3-7', 2.2)],
  ride: [s(o(16, 16, 12), 3), f(o(16, 16, 3)), s('M16 4v24M4 16h24', 2)],
  call: [f('M8 3C2 8 8 20 14.500 25.500c5.500 4.500 11 4 13.500 0l-6-5.500-4 2.500c-3-2-5-5-6-8.500l3.500-3z')],
  walk: [f(o(18, 5, 3.2)), s('M17 11l-2 8 5 4 1 6M15 19l-2 5-4 5M9 17l3-5 5-1 3 5 5 1.500', 2.8)],
  ask: [s('M9 11.500c0-9.500 14-9.500 14 0 0 5-7 5-7 10', 4.6), f(o(16, 27.6, 2.8))],
  warn: [s('M16 4v14.500', 6), f(o(16, 27, 3.4))],
  arrow: [s('M3 16h24M18 7l9.500 9-9.500 9', 3.4)],
  target: [s('M5 9l11 12L27 9', 4.4)],
  gathering: [f(o(7, 11, 3.200)), f(o(16, 8, 3.600)), f(o(25, 11, 3.200)), s('M2 27c0-8 2-10 5-10M30 27c0-8-2-10-5-10M9.500 28c0-10 2-13 6.500-13s6.500 3 6.500 13', 2.8)],
  fury: [f(o(16, 16, 14)), cut('M6 9.500l8 4.800M26 9.500l-8 4.800', 3.6), cut(o(11, 17, 2.1)), cut(o(21, 17, 2.1)), cut('M10 25.500c2-4.600 10-4.600 12 0', 3)],
  shot: [f(o(16, 16, 10))],
  spare: [s(o(16, 16, 9), 3.6)],
  slips: [f(o(7, 9, 3.6)), s('M10 13.500l7.500 7 9-7M17.500 20.500l9 2.500M11 15l-4.500 6', 3.2), s('M3 28.500h26', 2.4)],
  hurt: [f('M11.500 3h9v8.500H29v9h-8.500V29h-9v-8.500H3v-9h8.500z')],
  dead: [f('M16 3a11.500 11.500 0 0 0-7 20.600V29h14v-5.400A11.500 11.500 0 0 0 16 3z'), cut(o(11.6, 15, 2.8)), cut(o(20.4, 15, 2.8)), cut('M16 18.500l1.800 3.500h-3.600z'), cut('M13.800 26v3.500M18.200 26v3.500', 1.4)],
  lock: [f('M6 14h20v15H6z'), s('M10 14V9.500a6 6 0 0 1 12 0V14', 3.4), cut(o(16, 20.4, 2.3)), cut('M16 21v4', 2.2)],
  seasoning: [f('M9.500 12h13l2.500 17.500H7z'), f('M9.500 10a6.500 6.500 0 0 1 13 0z'), cut(o(13.2, 7.8, 1)), cut(o(18.8, 7.8, 1)), cut(o(16, 5.9, 1))],
  eye: [s('M2.500 16c5.500-11 21.500-11 27 0-5.500 11-21.500 11-27 0z', 3), f(o(16, 16, 5))],
  caught: [f('M1.500 9.500h12.500v12H1.500zM15 14.500l6.500-4v10l-6.500-4z'), s('M26.500 8.500v8', 4.6), f(o(26.5, 23, 2.6))],
  winch: [s('M21 10v12a5 5 0 1 1-10 1', 3.8), f(o(21, 7.500, 4)), s('M21 4V.500', 2.8)],
  thumb: [f('M8 15h16v15H8z'), cut(o(16, 22.5, 4.4)), f(o(16, 22.5, 2.2)), s('M10.500 11a8 8 0 0 1 11 0M6.500 6.500a13.500 13.500 0 0 1 19 0', 2.8)],
  frost: [f('M2 20h14c5 0 8 2 11 4-3 2-6 4-11 4H2z'), s('M20 1v15M13.500 4.700l13 7.600M26.500 4.700l-13 7.600', 2.6)],
  match: [f('M2 20h14c5 0 8 2 11 4-3 2-6 4-11 4H2z'), f('M18 0c1 4 6 5.500 6 10.500a6 6 0 0 1-12 0c0-2.600 1.300-3.900 1.800-6 1.300.6 2 1.500 2.100 2.600C17.400 5.500 18.600 3 18 0z')],
  thunder: [f('M16 1l3 7 6.500-4-1.500 7.500 7 .500-5.500 5 5.500 5-7.500.500 2 7.500-6.500-4-3 6.500-3-6.500-6.500 4 2-7.500-7.500-.500 5.500-5-5.500-5 7-.500-1.500-7.500 6.500 4z'), cut('M17 9 11.500 17h3.500l-1.500 6 6.500-8.500h-4z')]
};
export const ICONS = Object.keys(ART);
const ACROSS = 6, DOWN = Math.ceil(ICONS.length / ACROSS), CELL = 128;

export function paint() {
  const c = document.createElement('canvas'); c.width = ACROSS * CELL; c.height = DOWN * CELL; const g = c.getContext('2d'), k = CELL / 40; g.lineCap = g.lineJoin = 'round'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  ICONS.forEach((name, i) => { g.setTransform(k, 0, 0, k, (i % ACROSS) * CELL + 4 * k, Math.floor(i / ACROSS) * CELL + 4 * k); const ops = ART[name].map(([how, d, w = 0]) => [how, new Path2D(d), w]);
    for (const [how, d, w] of ops) if (how !== 'cut') { g.strokeStyle = g.fillStyle = '#0f0'; g.lineWidth = w + 5; g.stroke(d); }
    for (const [how, d, w] of ops) { g.strokeStyle = g.fillStyle = how === 'cut' ? '#0f0' : '#ff0'; g.lineWidth = w; if (w) g.stroke(d); else g.fill(d); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

const INDOORS = -0.4, YARD = 19, LOOK = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const HEAD = /* glsl */`
uniform float uUnit, uTime; const float ACROSS=${ACROSS}.,DOWN=${DOWN}.;
vec4 clip(vec3 p){ vec4 c=projectionMatrix*viewMatrix*vec4(p,1.); vec3 e=cameraPosition, q=e+(p-e)*(e.z-(p.z<${INDOORS.toFixed(1)}?${INDOORS.toFixed(1)}:max(${YARD.toFixed(1)},p.z+4.)))/(e.z-p.z); vec4 d=projectionMatrix*viewMatrix*vec4(q,1.); c.z=d.z/d.w*c.w; return c; }`;

class Batch {
  constructor(geometry, max, columns, uniforms, vertexShader, fragmentShader, order) {
    this.max = max; this.n = 0; this.wanted = 0; this.uniforms = { uUnit: { value: 1 / 450 }, uTime: { value: 0 }, ...uniforms }; this.cols = columns.map(name => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; }); geometry.instanceCount = 0;
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...LOOK, uniforms: this.uniforms, vertexShader: HEAD + vertexShader, fragmentShader })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  begin(time) { this.n = this.wanted = 0; this.uniforms.uTime.value = time; }
  put(...rows) { this.wanted++; if (this.n < this.max) { const n = this.n++; rows.forEach((r, i) => this.cols[i].setXYZW(n, r[0], r[1], r[2], r[3])); } }
  end() { const n = this.n; this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of this.cols) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
}

export const DARK = 'vec3(.004,.009,.030)', DISC = 0.86;
const BADGE = 0, LINE = 1, DOT = 2, SIGN = 3;
export class Sprites extends Batch {
  constructor(max, art) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    super(g, max, ['at', 'to', 'info', 'tint'], { uArt: { value: art }, uAspect: { value: 1.78 } }, /* glsl */`
attribute vec4 at, to, info, tint; uniform float uAspect; varying vec2 vU; varying vec4 vI, vT; varying float vS;
void main(){ vI=info; vT=tint; vS=at.w; vU=position.xy; vec2 wide=vec2(1./uAspect,1.); float half_=at.w*.5+1.5; vec4 a=to.w>.5?vec4(at.xy,0.,1.):clip(at.xyz);
 if(info.x>.5&&info.x<1.5){ vec4 b=to.w>.5?vec4(to.xy,0.,1.):clip(to.xyz); vec2 p=a.xy/a.w/wide, q=b.xy/b.w/wide, d=q-p; float L=length(d); d=L>1e-5?d/L:vec2(0.,1.); float e=position.x*.5+.5; vS=at.w; vU=vec2(e*L/uUnit,position.y*half_); gl_Position=vec4((mix(p,q,e)+vec2(-d.y,d.x)*position.y*half_*uUnit)*wide,mix(a.z/a.w,b.z/b.w,e),1.); return; }
 vU*=half_; float c=cos(tint.w), s=sin(tint.w); vec2 off=info.x>2.5?mat2(c,s,-s,c)*vU:vU; gl_Position=vec4(a.xy/a.w+(off+(info.x>1.5&&info.x<2.5?vec2(0.):to.xy))*uUnit*wide,info.x>1.5&&info.x<2.5?a.z/a.w:-.99995,1.); }`, /* glsl */`
uniform sampler2D uArt; varying vec2 vU; varying vec4 vI, vT; varying float vS; const float ACROSS=${ACROSS}.,DOWN=${DOWN}.;
vec2 art(vec2 u){ if(max(abs(u.x),abs(u.y))>1.) return vec2(0.); float i=vI.y; vec2 cell=vec2(mod(i,ACROSS),floor(i/ACROSS)), p=u*vec2(.5,-.5)+.5; return texture2D(uArt,vec2((cell.x+p.x)/ACROSS,1.-(cell.y+p.y)/DOWN),-.6).rg; }
void main(){ int K=int(vI.x+.5); float A=vI.z, half_=vS*.5, px=max(fwidth(vU.y),1e-4); vec3 col=vT.rgb;
 if(K==${LINE}){ float a=1.-smoothstep(half_-px*.5,half_+px*.5,abs(vU.y)); if(vI.w>0.) a*=smoothstep(0.,1.2,vI.w*.5-abs(mod(vU.x,vI.w)-vI.w*.5)-vI.w*.18); gl_FragColor=vec4(col*a*A,a*A); return; }
 float r=length(vU);
 if(K==${DOT}){ float a=1.-smoothstep(half_-px,half_+px*.3,r), h=1.-smoothstep(half_,half_+1.5,r); gl_FragColor=vec4((col*a+${DARK}*(h-a)*.5)*A,(a+(h-a)*.5)*A); return; }
 if(K==${SIGN}){ vec2 t=art(vU/half_); float g=smoothstep(.35,.65,t.x), h=max(g,smoothstep(.1,.6,t.y)*.82); gl_FragColor=vec4((col*g+${DARK}*(h-g))*A,h*A); return; }
 float edge=half_-1., disc=1.-smoothstep(edge-px*.5,edge+px*.8,r), rim=1.-smoothstep(.55,.55+px,abs(r-edge+.7)); if(vI.w>.5) rim*=.15+.85*smoothstep(-.25,.25,sin(atan(vU.y,vU.x)*9.));
 float g=smoothstep(.35,.65,art(vU/(edge*.96)).x), ink=max(g,rim); float a=max(disc*${DISC},ink); gl_FragColor=vec4((col*ink+${DARK}*(a-ink))*A,a*A); }`, 61);
    this.index = new Map(ICONS.map((n, i) => [n, i])); this.mesh.onBeforeRender = (r, _, camera) => { this.uniforms.uAspect.value = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0]; };
  }
  badge(p, icon, w, c, alpha, { up = 0, right = 0, dashed = false, flat = 0 } = {}) { this.put([p.x, p.y, p.z ?? 0, w], [right, up, 0, flat], [BADGE, this.index.get(icon), alpha, dashed ? 1 : 0], [c.r, c.g, c.b, 0]); }
  sign(p, icon, w, c, alpha, { up = 0, right = 0, turn = 0, flat = 0 } = {}) { this.put([p.x, p.y, p.z ?? 0, w], [right, up, 0, flat], [SIGN, this.index.get(icon), alpha, 0], [c.r, c.g, c.b, turn]); }
  line(a, b, w, c, alpha, dash = 0) { this.put([a.x, a.y, a.z, w + 2.2], [b.x, b.y, b.z, 0], [LINE, 0, alpha * 0.5, 0], [0.004, 0.009, 0.03, 0]); this.put([a.x, a.y, a.z, w], [b.x, b.y, b.z, 0], [LINE, 0, alpha, dash], [c.r, c.g, c.b, 0]); }
  tick(a, b, w, c, alpha) { this.put([a.x, a.y, 0, w + 2.2], [b.x, b.y, 0, 1], [LINE, 0, alpha * 0.5, 0], [0.004, 0.009, 0.03, 0]); this.put([a.x, a.y, 0, w], [b.x, b.y, 0, 1], [LINE, 0, alpha, 0], [c.r, c.g, c.b, 0]); }
  dot(p, w, c, alpha) { this.put([p.x, p.y, p.z, w], [0, 0, 0, 0], [DOT, 0, alpha, 0], [c.r, c.g, c.b, 0]); }
}

const on = ({ min, max }, p) => p.x >= min.x && p.x <= max.x && p.z >= min.z && p.z <= max.z && p.y < min.y + 1.5;
export class Rings extends Batch {
  constructor(max) {
    const N = 40, v = [], index = [], g = new THREE.InstancedBufferGeometry(); for (const side of [1, -1]) for (let i = 0; i <= N; i++) for (const up of [0, 1]) v.push((side > 0 ? -0.5 : 0.5) * Math.PI + i / N * Math.PI, up, side); v.push(...v.slice(0, 6)); for (let i = 0; i < v.length / 6 - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(index);
    super(g, max, ['at', 'lane', 'box', 'tint'], {}, /* glsl */`
attribute vec4 at, lane, box, tint; varying float vH, vL, vTall, vN; varying vec4 vC; varying vec2 vD;
void main(){ float L=length(lane.xy); vec2 X=L>1e-3?lane.xy/L:vec2(1.,0.), Z=vec2(-X.y,X.x); float a=position.x; vec2 q=at.xz+X*(cos(a)*at.w+position.z*L)+Z*sin(a)*at.w; q=clamp(q,box.xz,box.yw); float deep=-(viewMatrix*vec4(at.xyz,1.)).z, unit=uUnit*deep/projectionMatrix[1][1]; vN=unit; vTall=max(lane.w,unit*7.); vH=mix(-3.*unit,vTall,position.y); vL=(a+1.5708)*at.w+(position.z<0.?2.*L:0.); vC=tint; vD=vec2(lane.z,uTime); gl_Position=clip(vec3(q.x,at.y+.03+vH,q.y)); }`, /* glsl */`
varying float vH, vL, vTall, vN; varying vec4 vC; varying vec2 vD;
void main(){ float px=max(fwidth(vH),1e-5), lit=max(vD.x,0.), thick=mix(.85,1.5,lit)*vN, line=1.-smoothstep(thick-px*.6,thick+px*.6,abs(vH)); if(vD.x<0.) line*=smoothstep(-.3,.1,sin(vL*13.)); float up=clamp(vH/vTall,0.,1.), veil=step(0.,vH)*mix(pow(1.-up,2.2)*.16,(1.-smoothstep(.30,1.,up))*(.13+.04*sin(vD.y*7.)),lit); float a=max(line,veil)*vC.a; gl_FragColor=vec4(vC.rgb*mix(1.,1.7,lit*line)*a,a*mix(1.,.75,lit)); }`, 60);
  }
  hoop(d, c, alpha, { tall = 0.35, lit = false, dashed = false } = {}) { const b = d.room && on(d.room, d.spot) ? d.room : null; this.put([d.spot.x, d.spot.y, d.spot.z, d.r], [d.span.x, d.span.z, lit ? 1 : dashed ? -1 : 0, tall], b ? [b.min.x, b.max.x, b.min.z, b.max.z] : [-999, 999, -999, 999], [c.r, c.g, c.b, alpha]); }
}
