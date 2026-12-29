import * as THREE from 'three';

// The end cap in blender/perch.py is at -0.775 m along the barrel.
// Emit in the rifle's local frame, then leave the expanding cloud behind
// in the perch frame as the stock recoils and the bolt opens.
export function discharge(noise) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const jets = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    jets.push(i / 10, Math.cos(a), Math.sin(a), (i * .618) % 1);
  }
  g.setAttribute('jet', new THREE.InstancedBufferAttribute(new Float32Array(jets), 4));
  g.instanceCount = jets.length / 4;
  const uniforms = {
    uNoise: { value: noise }, uAge: { value: 0 }, uDrift: { value: 0 },
    uAxis: { value: new THREE.Vector3() }, uSeed: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: /* glsl */`
      uniform float uAge, uDrift, uSeed;
      uniform vec3 uAxis;
      attribute vec4 jet;
      varying vec2 vUV, vTex;
      varying float vOpacity, vHeat;
      void main() {
        float t=max(0.,uAge-.047*jet.x), a=1.-exp(-9.*t);
        vec3 p=uAxis*(a*(.06+.38*jet.x));
        p.xy+=jet.yz*(.008+.065*a)*jet.x;
        p.x+=t*t*uDrift*.25;
        p.y+=t*(.10+.18*jet.w);
        float size=.034+a*(.10+.10*jet.w)+t*.185;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=position.xy*size*length(modelMatrix[0].xyz);
        vUV=uv-.5;
        vTex=vUV*.29+vec2(jet.w+uSeed,t*.083+jet.x);
        vOpacity=step(.047*jet.x,uAge)*(.09+.13*jet.w)*(1.-smoothstep(.06,.55+.42*jet.w,t));
        vHeat=exp(-uAge*48.)*(1.-jet.x);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUV, vTex;
      varying float vOpacity, vHeat;
      void main() {
        vec4 n=texture2D(uNoise,vTex);
        float r=length(vUV)+.22*(n.g-.5)+.10*(n.b-.5);
        float a=(1.-smoothstep(.06,.49,r))*vOpacity*(.28+1.1*n.g);
        vec3 vapour=mix(vec3(.18,.23,.32),vec3(.46,.52,.62),n.g);
        gl_FragColor=vec4(vapour+vec3(24.,8.5,1.7)*vHeat,a);
      }`
  });
  const cloud = new THREE.Mesh(g, material);
  cloud.frustumCulled = false;
  cloud.visible = false;
  cloud.renderOrder = 6;
  return cloud;
}
