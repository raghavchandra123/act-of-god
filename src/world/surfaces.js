import * as THREE from 'three';

export const PATTERN = { walnut: 1, oak: 1, ebony: 1, pine: 1, panel: 1, cedar: 20, timber: 1, timber_light: 1, brass: 2, gold: 2, steel: 2, iron: 2, copper: 2, chrome: 2, marble: 3, parquet: 4, checker: 5, tile: 6, stone: 7, rubble: 8, slab: 32, carpet: 9, carpet_blue: 9, damask_green: 10, damask_red: 10, damask_blue: 10, damask_gold: 10, velvet: 11, red: 11, green: 11, navy: 11, linen: 12, cream: 12, canvas: 12, leather: 13, fur: 14, snow: 15, leaf: 16, needle: 16, petal: 16, ember: 17, bulb: 18, tube_red: 18, tube_amber: 18, tube_green: 18, tube_blue: 18, neon: 18, uv: 18, led: 18, screen: 19, slate: 21, flag: 22, ice: 23, crystal: 24, mirror: 25, plaster: 26, ceiling: 26, stucco: 26, panel_white: 27, meat: 28, bread: 28, cheese: 28, choc: 28, paper: 26, bone: 28, bottle: 29, pane: 30, readout: 31, porcelain: 33, paint_red: 34, paint_green: 34, paint_navy: 34, paint_cream: 34, wool: 35 };
const GLOW = { bulb: 9.5, tube_red: 3.4, tube_amber: 3.4, tube_green: 2.6, tube_blue: 3.4, neon: 4, uv: 3, led: 3, readout: .7 };
export const GLASSY = new Set(['glass']);
export const LIT = new Set(['ember']);

export function surfaceTable(list) {
  const d = new Float32Array(list.length * 8); list.forEach(([name, r, g, b, rough, metal], i) => d.set([r, g, b, rough, metal, PATTERN[name] ?? 0, GLOW[name] ?? 0, 0], i * 8));
  const t = new THREE.DataTexture(d, 2, list.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

const HEAD_V = /* glsl */`
attribute vec4 surf; uniform sampler2D uTable; uniform int uHide; uniform vec2 uGlow; uniform float uTime, uSeed; uniform vec4 uSlide; uniform int uBuck; uniform vec4 uBend; flat varying vec4 vA; flat varying vec4 vS; varying vec3 vB, vBN; varying float vAO;`;
const BODY_V = /* glsl */`
vA=texelFetch(uTable,ivec2(0,int(surf.x+.5)),0); vS=texelFetch(uTable,ivec2(1,int(surf.x+.5)),0); vB=position; vBN=normal; vAO=surf.z/255.;
if(((uHide>>int(surf.y+.5))&1)==1) transformed*=0.;
if(uSlide.w>=0.&&((int(uSlide.w+.5)>>int(surf.y+.5))&1)==1) transformed+=uSlide.xyz;
if(((uBuck>>int(surf.y+.5))&1)==1){ float s=sin(uBend.y), c=cos(uBend.y); vec3 q=transformed-vec3(0.,uBend.z,uBend.w); q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c); s=sin(uBend.x); c=cos(uBend.x); transformed=vec3(q.x*c+q.z*s,q.y+uBend.z,q.z*c-q.x*s+uBend.w); }
if(vS.y>16.5&&vS.y<17.5){ if(uGlow.y<.02) transformed*=0.; else { float t=uTime*7.+uSeed*9.+position.x*23.+position.z*19.; transformed.x+=sin(t+position.y*9.)*.012*uGlow.y; transformed.y+=sin(t*1.31)*.010*uGlow.y; } }`;
const HEAD_F = /* glsl */`
uniform sampler2D uNoise; uniform float uTime, uChar, uWet, uSeed; uniform vec2 uGlow, uSpan; flat varying vec4 vA; flat varying vec4 vS; varying vec3 vB, vBN; varying float vAO; float sRough=.6, sMetal=0., sH=0., sSoft=0.; vec3 sGlow=vec3(0.);
vec4 tri(vec3 p){ vec3 w=pow(abs(vBN),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(uNoise,p.zy)*w.x+texture2D(uNoise,p.xz)*w.y+texture2D(uNoise,p.xy)*w.z; }
vec2 face(vec3 p){ vec3 a=abs(vBN); return a.y>a.x&&a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float seam(vec2 f,vec2 s,float w,vec2 p){ vec2 d=min(f,1.-f)*s, e=p*.75+1e-5, k=max(vec2(0.),min(vec2(w),d+e)-max(vec2(-w),d-e))/(2.*e); k=mix(k,2.*w/s,smoothstep(vec2(.3),vec2(.8),p/s)); return k.x+k.y-k.x*k.y; }
float clear(vec2 s,vec2 p){ vec2 k=p/s; return 1.-smoothstep(.3,.8,max(k.x,k.y)); }
#define facing() min(1.,abs(dot(normalize(vViewPosition),normalize(vNormal))))
vec3 ogee(vec2 q){ vec2 p=abs(fract(q+.5)-.5); float e=p.x+p.y-.5-.0796*sin(12.566*p.y); return e>0.?vec3(.5-p.x,fract(q.y)-.5,e):vec3(p.x,fract(q.y+.5)-.5,-e); }
vec3 wood(vec3 c,vec2 u){ float a=texture2D(uNoise,vec2(u.x*1.3,u.y*.11)).r, b=smoothstep(.25,.75,texture2D(uNoise,vec2(u.x*1.7,u.y*.045)).a), h=u.x*26.+a*19., r=mix(.5,.5+.5*sin(h),1.-smoothstep(1.2,3.,fwidth(h))); sH=b*.0004; return c*mix(vec3(.76,.70,.65),vec3(1.14,1.13,1.10),r*.26+b*.74); }`;
const MAP = /* glsl */`
{ vec3 c=vA.rgb; sRough=vA.w; sMetal=vS.x; int P=int(vS.y+.5); vec2 u=face(vB), px=fwidth(u); vec4 n=tri(vB*.9), m=tri(vB*5.3); float worn=smoothstep(.02,.7,vAO), pm=max(px.x,px.y);
if(P==0){ c*=.94+.08*n.g+.04*m.g; sRough=clamp(sRough+(m.a-.5)*.06,.04,1.); }
else if(P==1){ c=wood(c,abs(vBN.y)>.6?u.yx:u); sRough=clamp(sRough*(.82+.30*m.b),.08,1.); }
else if(P==20){ float w=.14, i=floor(u.y/w), s=fract(u.y/w), x=u.x/2.6+hash(vec2(i,7.)); c=wood(c*vec3(1.18,.96,.74)*(.86+.28*mix(.5,hash(vec2(i,floor(x))),clear(vec2(w),px.yy))),vec2(u.y+i*.37,u.x+i*3.7)); float g=seam(vec2(fract(x),s),vec2(2.6,w),.0035,px); c*=1.-.62*g; sH-=g*.003; sRough=clamp(sRough*(.80+.35*m.b),.1,1.); }
else if(P==2){ c*=mix(vec3(.50,.43,.38),vec3(1.),worn)*(.94+.09*n.g); sRough=clamp(sRough+(n.g-.5)*.10+(m.b-.45)*.07,.05,1.); }
else if(P==3){ float v=texture2D(uNoise,u*.21).r+n.g*.30, k=1.-abs(fract(v*3.)-.5)*2.; c=mix(c*(.90+.13*n.r),vec3(.40,.385,.375),.55*pow(k,16.)+.16*pow(k,4.)); }
else if(P==4){ vec2 q=u/.62, i=floor(q), f=fract(q); bool o=mod(i.x+i.y,2.)<1.; vec2 g=o?f:f.yx, p=o?px:px.yx; float k=floor(g.x*5.), s=fract(g.x*5.); c=wood(c*(.80+.36*mix(.5,hash(i*7.+k),clear(vec2(.124,.62),p)))*mix(1.,o?.90:1.10,clear(vec2(.62),px)),vec2(g.x*.62+k*2.3+i.x,g.y*.62+i.y*3.1)); float e=max(seam(vec2(s,.5),vec2(.124,9.),.0014,p),seam(vec2(.5,g.y),vec2(9.,.62),.0018,p)); c*=1.-.6*e; sH-=e*.0012; sRough=mix(.20,.38,n.r); }
else if(P==5){ vec2 q=u/.9, i=floor(q), f=fract(q), w=px/.9+.002, x=2.*(abs(fract((q-.5*w)*.5)-.5)-abs(fract((q+.5*w)*.5)-.5))/w; float o=clamp(.5-.5*x.x*x.y,0.,1.), v=texture2D(uNoise,u*.23+hash(i)).r+n.g*.26, k=1.-abs(fract(v*2.6)-.5)*2.; c=mix(mix(vec3(.63,.605,.555)*(.93+.10*n.r),vec3(.36,.33,.30),.40*pow(k,14.)+.10*pow(k,3.)),mix(vec3(.016,.017,.019),vec3(.26,.25,.235),.42*pow(k,20.)),o); float e=seam(f,vec2(.9),.0025,px); c*=1.-.5*e; sRough=mix(.07,.15,n.r); }
else if(P==6){ bool fl=vBN.y>.6; vec2 s=fl?vec2(.30):vec2(.30,.15), q=u/s; if(!fl) q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q), f=fract(q); float t=mix(.5,hash(i),clear(s,px)), e=seam(f,s,fl?.005:.0028,px); if(fl) c=vec3(.30,.185,.130)*(.80+.40*t)*(.86+.28*n.g); else { c=i.y==0.?vec3(.022,.050,.150)*(.8+.4*t):c*vec3(1.14,1.13,1.06)*(.95+.10*t); vec2 b=(f-.5)*2.; sH+=.0012*(1.-max(b.x*b.x*b.x*b.x*b.x*b.x*b.x*b.x,b.y*b.y*b.y*b.y)); } c=mix(c,fl?vec3(.12,.105,.095):vec3(.33,.32,.295),e*(fl?.8:.9)); sRough=mix(fl?.30+.25*n.r:.10+.08*t,.75,e); sH-=e*.0015; }
else if(P==7){ c*=(.80+.36*n.r)*(.90+.20*m.g); sH=m.b*.002; sRough=clamp(sRough*(.8+.4*n.g),.1,1.); }
else if(P==32){ bool fl=abs(vBN.y)>.6; vec2 s=vec2(1.2,1.2), q=u/s; q.x+=.5*mod(floor(q.y),2.); float t=mix(.5,hash(floor(q)),clear(s,px)), e=fl?seam(fract(q),s,.004,px):0.; c*=vec3(1.10,1.02,.90)*(.84+.26*t)*(.84+.32*n.r)*(.95+.10*m.g); c*=1.-.55*e; sRough=clamp(mix(.26,.58,n.g)+.3*e,.1,1.); sH=-e*.002; }
else if(P==8){ vec2 s=vec2(.62,.30), q=u/s; float row=floor(q.y); q.x+=hash(vec2(row,1.))*3.+.10*n.r; vec2 i=vec2(floor(q.x),row), f=fract(q); if(hash(i+9.)>.55){ f.x=f.x*2.; i.x+=.5*floor(f.x); f.x=fract(f.x); s.x=.31; } vec2 g=min(f,1.-f)*s; float k=clear(vec2(.3),px), e=mix(.16,1.-smoothstep(.005,.024,min(g.x,g.y)+(m.g-.5)*.014),k), h=mix(.5,hash(i+.7),k); c*=(.70+.56*h)*(.78+.40*n.g)*mix(vec3(1.14,.98,.80),vec3(.92,.98,1.08),mix(.5,hash(i+3.1),k)); c=mix(c,vec3(.115,.105,.095),e*.75); sH=(1.-e)*.008+m.b*.004; }
else if(P==9){ vec2 s=vec2(.92,2.6); vec3 g=ogee(u/s); vec2 p=g.xy*s; float w=max(px.x/s.x,px.y/s.y)*.8+.004, w2=max(px.x/.17,px.y/.48)*.8+.02, r=length(p/vec2(.17,.48))*(1.+.12*cos(6.*atan(p.x*2.8,p.y+1e-5))), z=1.-smoothstep(.35,.9,max(px.x/.3,px.y/.8)); vec3 gd=vec3(.27,.165,.065)*.8+vA.rgb*.35, dk=vA.rgb*.42; float fr=1.-smoothstep(.034-w,.034+w,abs(g.z-.050)); c=mix(c,gd,fr*.55); c=mix(c,dk,(1.-smoothstep(1.-w2,1.+w2,r))*.8); c=mix(c,gd,((1.-smoothstep(.16-w2,.16+w2,abs(r-.80)))*.55+(1.-smoothstep(.34-w2,.34+w2,r))*.6)); c=mix(vA.rgb*1.05+gd*.10,c,z); c*=.86+.24*m.a+.06*n.g; sH=m.a*.003; }
else if(P==10){ vec2 s=vec2(.34,.52); vec3 g=ogee(u/s); vec2 p=abs(g.xy*s), d=vec2(max(p.x,p.y),min(p.x,p.y)), q=vec2(d.x+d.y,d.x-d.y)*.7071; float w=pm*.8+.0016, r=length(p), k=min(length((d-vec2(.043,0.))*vec2(1.,2.5))-.035,length((q-vec2(.036,0.))*vec2(1.,2.7))-.027); k=min(max(k,.0205-r),min(r-.0125,length((p-vec2(0.,.128))*vec2(1.6,1.))-.012)); float a=max(1.-smoothstep(-w,w,min(k,abs(g.z-.050)*.28-.0042)),.7*(1.-smoothstep(-w,w,abs(g.z-.095)*.28-.0016))); a=mix(a,.34,smoothstep(.010,.034,pm)); vec3 y=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.10)*(.90+.16*n.g); c=mix(y*.94,y*1.42+vec3(.006,.005,.003),a*.62); sRough=mix(.78,.46,a); sH=a*.0002; }
else if(P==11){ float f=facing(); c*=.62+.34*m.a+.24*n.g; c+=vA.rgb*pow(1.-f,2.4)*.75; sRough=.95; }
else if(P==12){ float pale=smoothstep(.60,.76,vA.g), up=smoothstep(.55,.95,vBN.y), sat=.5+.5*sin(u.x*90.), z=1.-smoothstep(.004,.016,pm); vec2 q=abs(fract(u/vec2(.56,.44)+.5)-.5)*vec2(.56,.44); float ir=(1.-smoothstep(.001,.007+pm,min(q.x,q.y)))*z; c*=(.90+.10*m.g+.04*n.g)*mix(1.,mix(.70,.50,up)*(1.-up*(.09*smoothstep(.35,.65,sat)*z+.10*ir)),pale); sH=m.a*.0004-ir*.0006*pale; }
else if(P==13){ float k=smoothstep(.30,.68,m.b); c*=(.78+.30*k)*mix(.6,1.,worn); sH=k*.0010; sRough=clamp(sRough-.06+(1.-k)*.22+(n.g-.5)*.16,.14,1.); }
else if(P==14){ float s=smoothstep(.22,.80,texture2D(uNoise,vec2(u.x*1.9,u.y*.55)).a); c*=mix(.70,1.22,s)*(.80+.40*n.g)*mix(.55,1.,worn); sH=s*.007; c+=vA.rgb*pow(1.-facing(),2.)*.75; }
else if(P==15){
  // Wind-carved ridges run across the roof. Use the same broad contour for
  // the shadowed lip and the surface normal so it reads at either zoom.
  vec4 d=texture2D(uNoise,u*.11);
  vec2 flow=vec2(u.x,u.y+.58*d.r+.18*d.g+u.x*.055);
  vec4 drift=texture2D(uNoise,flow*vec2(.042,.205));
  float ridge=drift.g*.65+drift.r*.35, lip=smoothstep(.42,.57,ridge)-smoothstep(.56,.73,ridge);
  float leeward=smoothstep(.30,.43,ridge)-smoothstep(.43,.55,ridge);
  float snow=smoothstep(.35,.90,vBN.y)*smoothstep(5.,10.,vWP.y);
  c*=.90+.12*d.r;
  c*=1.+snow*(.105*lip-.095*leeward+.30*(d.r-.5)+.08*(d.b-.5));
  sH=m.b*.003+n.g*.004+d.b*.05+snow*(ridge*.055+lip*.009);
  sRough=.80-.16*snow*lip;
  sSoft=1.5*smoothstep(0.,3.,vWP.z);
  vec3 g=vWP*22., i=floor(g); float z=1.-smoothstep(.20,.65,pm*22.); if(z>0.){ float h=fract(sin(dot(i,vec3(127.1,311.7,74.7)))*43758.5453); sGlow+=vec3(.55,.70,1.)*(step(.972,h)*z*(1.-smoothstep(.05,.40,length(g-i-.5)))*.22*fract(h*571.)); } }
else if(P==16){ c*=.66+.60*m.g; sRough=.50; sGlow+=c*.02; }
else if(P==17){ float h=fract(vB.y*3.+.3); sGlow=mix(vec3(9.,2.6,.35),vec3(13.,7.,1.8),n.g)*uGlow.y*(.8+.2*sin(uTime*11.+uSeed*7.+vB.x*30.)); c=vec3(.02); }
else if(P==18){ float f=facing(); sGlow=vA.rgb*vA.rgb*(vS.z*uGlow.x*(vS.z>9.?1.:.55+.75*f*f)); c=mix(vA.rgb*.45+.12,c,uGlow.x); sRough=.22; }
else if(P==19){ vec2 q=vec2(vB.x/.64,(vB.y-.023)/.32); float T=uTime*.25+uSeed*31., w=max(px.x/.64,px.y/.32)*.8+.006, k=smoothstep(-.12,.12,sin(T)); vec3 a, b;
 { float far=.20+.17*sin(q.x*2.1+.6)+.07*sin(q.x*5.7+1.), near=-.20-.36*q.x+.05*sin(q.x*3.1+2.), sx=fract(uTime*.07+uSeed)*3.-1.5, sy=-.20-.36*sx+.05*sin(sx*3.1+2.)+.13; vec2 d=(q-vec2(sx,sy))*vec2(2.,1.); a=mix(vec3(.55,.54,.50),vec3(.20,.25,.33),smoothstep(-.1,1.1,q.y)); a=mix(a,mix(vec3(.25,.29,.36),vec3(.62,.64,.66),smoothstep(-.05,.42,q.y-.3*sin(q.x*7.)*.2)),1.-smoothstep(-w,w,q.y-far)); a=mix(a,vec3(.70,.72,.74)-.10*(1.-smoothstep(-.9,0.,q.y-near)),1.-smoothstep(-w,w,q.y-near)); a=mix(a,vec3(.42,.05,.045),1.-smoothstep(-w,w,length(d*vec2(1.,.62)-vec2(d.y*.25,0.))-.058)); a=mix(a,vec3(.05),1.-smoothstep(-w,w,length((d-vec2(.02,.12)))-.034)); }
 { float land=length(q*vec2(1.05,.85)-vec2(-.12,-.08))-.62-.13*sin(q.x*4.6+1.)*sin(q.y*3.7)-.05*sin(q.x*11.+q.y*7.), h=(sin(q.x*2.2+T*.35)+.8*sin(q.y*2.6-q.x*1.3+T*.22))*1.6, lw=fwidth(h)*.9+1e-5; b=mix(vec3(.24,.30,.17),vec3(.06,.13,.24),smoothstep(-w,w,land)); b=mix(b,vec3(.55,.60,.62),.45*(1.-smoothstep(0.,lw,abs(fract(h)-.5)))); vec2 e=(q-vec2(.42+.10*sin(T*.5),.30))*vec2(2.,1.); b=mix(b,vec3(.80,.55,.16),1.-smoothstep(-w,w,length(e)-.15)); e=(q-vec2(-.45+.12*sin(T*.4+1.),.22))*vec2(2.,1.); b=mix(b,vec3(.72,.75,.78),1.-smoothstep(-w,w,min(length(e*vec2(.62,1.))-.12,length(e-vec2(.05,.09))-.12))); b=mix(b,vec3(.035,.06,.13),smoothstep(-w,w,q.y-.76)); }
 vec2 r=abs(q); sGlow=mix(a,b,k)*(1.05-.28*dot(q,q)*.5)*(.97+.03*sin(uTime*21.))*uGlow.x*(1.-smoothstep(.97,1.02,max(r.x,r.y))); c=vec3(.010); sRough=.08; }
else if(P==21){ vec2 s=vec2(.28,.36), q=u/s; q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q), f=fract(q); float k=clear(s,px); c*=.74+.52*mix(.5,hash(i),k); float e=(1.-smoothstep(.0,.10,f.y))*k; c*=1.-.6*e; sH=(1.-f.y)*.010*k; }
else if(P==22){ vec2 z=vec2(1.1,.8), q=u/z; q.x+=.4*mod(floor(q.y),3.); float t=mix(.5,hash(floor(q)),clear(z,px)), e=seam(fract(q),z,.006,px); c*=(.78+.40*t)*(.82+.32*n.g)*vec3(1.03,1.,.96); c*=1.-.5*e; float s=smoothstep(.40,.62,texture2D(uNoise,u*.06).r+m.g*.2-.12); c=mix(c,vec3(.72,.77,.84),s*.92); sRough=mix(mix(.35,.8,n.r),.85,s); sH=s*.012-e*.003; }
else if(P==23){ float f=facing(), k=1.-abs(fract(texture2D(uNoise,u*.35).r*3.)-.5)*2.; c=mix(c*vec3(.62,.78,.86),vec3(.86,.92,.95),clamp(.42*pow(k,14.)+.22*smoothstep(.30,.80,n.g)+.35*smoothstep(.5,1.,vBN.y),0.,1.)); sRough=mix(.04,.26,m.r); sGlow+=vec3(.045,.085,.105)*pow(1.-f,2.); }
else if(P==24){ c=vec3(.75,.78,.82); sRough=.03; sMetal=.35; float f=hash(floor(vBN.xy*9.)+floor(vBN.z*9.)); sGlow+=vec3(1.6,1.25,.85)*pow(max(0.,f),7.)*uGlow.x*.9; }
else if(P==25){ int R=int(vRoom+.5); vec3 am=texelFetch(uRooms,ivec2(0,R),0).rgb, ky=texelFetch(uRooms,ivec2(3,R),0).rgb*step(.01,texelFetch(uRooms,ivec2(2,R),0).w); vec2 q=u+vec2((cameraPosition.x-vWP.x)*.005,0.); float wl=smoothstep(-.30,-.22,q.y), pil=smoothstep(.36,.44,abs(fract(q.x*1.15+.2)-.5)); vec3 rf=am*mix(.10,.21+.10*q.y,wl)*(1.-.5*pil*wl)*(.9+.2*n.g); vec2 a=q-vec2(.15,.40), b=q-vec2(-.24,.28); rf+=ky*(1.5*exp(-dot(a,a)*60.)+.9*exp(-dot(b,b)*130.)+.10*exp(-dot(a,a)*7.)); rf*=1.+.35*(1.-smoothstep(0.,.05,abs(fract((u.x+u.y)*.7)-.5)-.06)); c=vec3(.03); sRough=.05; sMetal=0.; sGlow+=max(rf,vec3(0.)); }
else if(P==26){ c*=.92+.11*n.g+.04*(m.b-.5); sH=m.a*.0005; }
else if(P==27){ c*=(.95+.06*n.r)*mix(vec3(.80,.77,.72),vec3(1.),worn); sRough=mix(.30,.46,m.g); }
else if(P==28){ c*=.76+.44*m.g; sH=m.b*.0016; sRough=clamp(sRough+(m.a-.5)*.25,.1,1.); }
else if(P==29){ float f=facing(); c=mix(vA.rgb*.30,vA.rgb*3.4,pow(1.-f,2.6)); sRough=.05; }
else if(P==30){ float d=fract((u.x+u.y*.55)*1.7+.30); c=mix(vA.rgb*(.8+.3*n.g),vA.rgb+vec3(.050,.058,.066),smoothstep(.26,.34,d)*(1.-smoothstep(.54,.62,d))+.6*smoothstep(.69,.73,d)*(1.-smoothstep(.77,.81,d))); sRough=.05; }
else if(P==31){ sGlow=vA.rgb*(vS.z*uGlow.x*(.9+.2*n.g)); c=vec3(.012); sRough=.14; }
else if(P==33){ c*=.97+.04*n.g; c*=mix(vec3(.84,.83,.80),vec3(1.),worn); sRough=.07+.05*n.r; }
else if(P==34){ c*=(.90+.14*n.g)*mix(vec3(.58,.54,.50),vec3(1.),worn); sRough=clamp(sRough+(n.r-.5)*.14+(m.g-.5)*.06,.12,1.); sH=m.b*.0002; }
else if(P==35){ vec2 q=vec2(vB.x,vB.z-vB.y), p=fwidth(q), w=p*.8+.001, f=fract(q/.24), e=abs(f-.5)*.24, d=1.-smoothstep(.055-w,.055+w,e); float z=1.-smoothstep(.0015,.004,pm); c*=(1.-.42*d.x)*(1.-.42*d.y); c=mix(c,vec3(.55,.46,.33),.7*seam(f,vec2(.24),.004,p)); c*=(.90+.14*m.g)*mix(1.,.80+.40*(.5+.5*sin((q.x+q.y)*900.)),z); sRough=.95; sH=m.a*.0004; roomCalm=1.; }
if(uChar>0.){ vec2 s=vec2(vB.x+vB.z*.73,vB.y+vB.z*.31)+uSeed*7.; vec4 a=texture2D(uNoise,s*.21+s.yx*.06), b=texture2D(uNoise,s*.57+s.yx*vec2(-.19,.23)); float q=uChar*2.05-clamp((vB.y-uSpan.x)/max(uSpan.y,.1),0.,1.)*.7-(a.r*.6+b.g*.4)*.95, k=smoothstep(0.,.18,q), on=1.-step(.98,uChar);
  c=mix(c*(1.-.72*smoothstep(-.16,.01,q)),vec3(.012,.010,.009)*(.6+m.g),k); sRough=mix(sRough,.95,k); sMetal*=1.-k*.8; sGlow+=on*(vec3(2.6,.44,.035)*smoothstep(0.,.025,q)*(1.-smoothstep(.03,.085,q))*(.4+m.a)+vec3(.70,.08,.008)*smoothstep(.5,.8,b.a)*smoothstep(.5,.66,a.b)*smoothstep(.08,.2,q)*(1.-smoothstep(.3,.9,q))); }
if(uWet>0.){ c*=1.-.35*uWet*(1.-sMetal); sRough=mix(sRough,.10,uWet*.75); }
roomAO=mix(1.,smoothstep(-.05,.85,vAO),.88); diffuseColor.rgb=c; }`;
const BUMP = /* glsl */`{ vec3 vx=dFdx(-vViewPosition), vy=dFdy(-vViewPosition); vec3 r1=cross(vy,normal), r2=cross(normal,vx); float det=dot(vx,r1); vec3 g=sign(det)*(dFdx(sH)*r1+dFdy(sH)*r2); float far=length(vx)+length(vy); normal=normalize(abs(det)*normal-g*(1.-smoothstep(.004,.05,far))); if(sSoft>0.){ vec3 a=inverseTransformDirection(normal,viewMatrix); normal=normalize((viewMatrix*vec4(a+vec3(0.,.55,-.75)*(sSoft*smoothstep(-.35,.55,a.y)*(1.-a.y)),0.)).xyz); } }`;

export function patch(material, shared) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared.uniforms, material.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${BODY_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD_F}`).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sMetal;').replace('#include <normal_fragment_maps>', BUMP).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=sGlow;');
  };
  material.customProgramCacheKey = () => 'surface'; return material;
}

export class Surfaces {
  constructor(noise, lighting, envs) { this.lighting = lighting; this.envs = envs; this.uniforms = { uNoise: { value: noise }, uTime: { value: 0 } }; this.tables = new Map(); }
  state(geometry) { if (geometry && !geometry.boundingBox) geometry.computeBoundingBox(); const b = geometry?.boundingBox; return { uSpan: { value: b ? new THREE.Vector2(b.min.y, b.max.y - b.min.y) : new THREE.Vector2(0, 1) }, uHide: { value: 0 }, uGlow: { value: new THREE.Vector2(1, 1) }, uChar: { value: 0 }, uWet: { value: 0 }, uSeed: { value: Math.random() }, uSlide: { value: new THREE.Vector4(0, 0, 0, -1) }, uBuck: { value: 0 }, uBend: { value: new THREE.Vector4() } }; }
  solid(table, state, { room = -1, outdoors = false } = {}) {
    const m = new THREE.MeshStandardMaterial({ envMap: outdoors ? this.envs.night : this.envs.inside, side: THREE.DoubleSide }); m.userData.u = { uTable: { value: table }, ...state }; return this.lighting.wrap(patch(m, this), { room });
  }
  glass(table, state, { room = -1, outdoors = false } = {}) {
    const m = new THREE.MeshPhysicalMaterial({ envMap: outdoors ? this.envs.night : this.envs.inside, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.03, clearcoat: 0 }); m.userData.u = { uTable: { value: table }, ...state };
    this.lighting.wrap(patch(m, this), { room }); const go = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { go(s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ totalSpecular*=min(1.,.2/max(max(totalSpecular.r,totalSpecular.g),max(totalSpecular.b,1e-4))); float rim=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),2.5); diffuseColor.a=clamp(.10+.55*rim+dot(totalSpecular,vec3(.5)),0.,.92); outgoingLight=diffuseColor.rgb*totalDiffuse*.15+totalSpecular*1.3+totalEmissiveRadiance; }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'surface-glass'; return m;
  }
}

