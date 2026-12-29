import * as THREE from 'three';
import { ROOMS } from '../sim/hotel.js';

// The fracture renderer closes a pane by collapsing its four vertices. Keep
// the corners in pane order and let the surface disappear with the glass.
export function windows(panes, noise, sky, lighting) {
  const points = [], frames = [], rooms = [], faces = [];
  for (const [x0, x1, y0, y1] of panes) {
    const i = points.length / 3, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const room = ROOMS.findIndex(r => !r.outdoors && cx >= r.min.x && cx <= r.max.x && cy >= r.min.y && cy <= r.max.y);
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      points.push(x, y, 0.03);
      frames.push(x - x0, y - y0, x1 - x, y1 - y);
      rooms.push(room);
    }
    faces.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('frame', new THREE.Float32BufferAttribute(frames, 4));
  g.setAttribute('room', new THREE.Float32BufferAttribute(rooms, 1));
  g.setIndex(faces);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNoise: { value: noise }, uWindowLight: lighting.uniforms.uRooms, uAir: sky.uniforms.uCloud, uTime: sky.uniforms.uTime },
    vertexShader: /* glsl */`
      attribute vec4 frame;
      attribute float room;
      uniform sampler2D uWindowLight;
      varying vec3 vP, vLight;
      varying vec4 vFrame;
      void main() {
        vP=position;
        vFrame=frame;
        vec3 light=texelFetch(uWindowLight,ivec2(10,int(room)),0).rgb;
        vLight=light/(light+vec3(4.));
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      uniform vec4 uAir;
      uniform float uTime;
      varying vec3 vP, vLight;
      varying vec4 vFrame;
      void main() {
        vec3 ray=normalize(vP-cameraPosition);
        vec4 n=texture2D(uNoise,vP.xy*.38);
        float side=min(vFrame.x,vFrame.z), top=vFrame.w, sill=vFrame.y;
        // Ice spreads from the cold frame and builds up along the sill.
        // Use distances in metres so tall panes have the same fringe.
        float cold=(1.-uAir.z)*(.50+.50*uAir.w);
        float edge=min(side,min(top,sill*.62));
        float range=(.05+.19*n.r+.08*n.g)*cold;
        float ice=(1.-smoothstep(.0,max(.001,range),edge))*(.25+.75*n.a)*cold;
        float rime=smoothstep(.20,.70,n.b+.3*n.a)*ice;
        float streak=0.;
        if(uAir.z>.0) {
          vec2 slide=vec2(vP.x*2.8,vP.y*.095+uTime*.042);
          vec2 film=texture2D(uNoise,slide).gb;
          streak=smoothstep(.64,.90,film.x*.73+film.y*.27)*uAir.z;
        }
        // A faint moving reflection of the dark ridge and a warm diffuse
        // edge catching light from this room. The centre stays transparent.
        float horizon=smoothstep(-.075,.015,ray.y+(n.r-.5)*.018);
        float fresnel=.036+.48*pow(1.-abs(ray.z),4.);
        vec3 sky=mix(vec3(.014,.028,.061),vec3(.090,.148,.234),horizon);
        vec3 rim=vec3(.25,.38,.54)+vLight*vec3(.65,.45,.27);
        float bevel=1.-smoothstep(.0,.016,edge);
        float frost=.19*ice+.24*rime+.09*streak+.11*bevel;
        float a=fresnel+frost;
        gl_FragColor=vec4((sky*fresnel+rim*frost)/a,a);
      }`
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 2;
  return mesh;
}
