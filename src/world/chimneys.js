import * as THREE from 'three';

// Match the twin flues and the lower service roof in blender/hotel.py.
const stacks = [[-24, 15.95, -7], [-11, 16.35, -4.5], [17, 15.95, -7], [28, 16.35, -4.5]];
const vents = [...stacks.flatMap(([x, y, z]) => [[x - 0.28, y, z], [x + 0.28, y, z]]), [-36.5, 9.1, -7.4]];
const PUFFS = 16;

export function chimneys(noise, sky, snow) {
  // The particles share a clock with the snow. No per-frame spawning, even
  // after a fast-forward, and stopping time freezes the whole plume.
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const start = [];
  vents.forEach(([x, y, z], i) => {
    for (let j = 0; j < PUFFS; j++) start.push(x, y, z, (j + i * 0.61) / PUFFS);
  });
  g.setAttribute('vent', new THREE.InstancedBufferAttribute(new Float32Array(start), 4));
  g.instanceCount = start.length / 4;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNoise: { value: noise }, uTime: sky.uniforms.uTime, uWind: snow.uniforms.uWind, uSky: sky.uniforms.uSky },
    vertexShader: /* glsl */`
      uniform float uTime, uWind;
      attribute vec4 vent;
      varying vec2 vUv, vFlow;
      varying float vAlpha;
      void main() {
        float seed=vent.x*.37, duration=6.8-.7*uWind;
        float age=fract(uTime/duration+vent.w), t=age*duration;
        float gust=1.+.25*sin(uTime*.83-t*.56+seed);
        float push=uWind*gust*t*(1.-exp(-t*.82));
        vec3 centre=vent.xyz+vec3(push, t*(1.65-.18*uWind)*(1.-.25*age), .25*push);
        centre.x+=sin(seed+uTime*1.23-t*1.5)*(.04+.55*age);
        centre.y+=.25*age*cos(seed+t*1.7);
        float size=.46+age*(4.8+uWind);
        vec4 eye=viewMatrix*vec4(centre,1.);
        eye.xy+=position.xy*vec2(size,size*1.1);
        vUv=uv-.5;
        vFlow=vUv*(.22+.11*age)+vec2(vent.x+vent.w*.25,uTime*.021+vent.w*.21);
        vAlpha=.24*smoothstep(0.,.038,age)*(1.-smoothstep(.10,1.,age))/(1.+age*1.8);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv, vFlow;
      varying float vAlpha;
      uniform float uSky;
      uniform sampler2D uNoise;
      void main() {
        vec3 n=texture2D(uNoise,vFlow).rgb;
        float edge=length(vUv)+.20*(n.g-.5)+.08*(n.b-.5);
        float a=(1.-smoothstep(.07,.48,edge))*vAlpha*(.50+n.r);
        vec3 c=vec3(.30,.38,.49)*uSky*(.80+.36*n.b-.32*vUv.x);
        gl_FragColor=vec4(c,a);
      }`
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}
