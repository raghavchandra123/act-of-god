import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, Effect, BlendFunction, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing';
import { height } from '../world/landscape.js';
import { keep } from './swing.js';

export const SCOPE = 1.34;
class ScopeEffect extends Effect {
  constructor() { super('Scope', `uniform float k, ratio; float away(vec2 uv){ return length((uv-.5)*vec2(ratio,1.))*${(2 / SCOPE).toFixed(4)}; } void mainUv(inout vec2 uv){ uv=.5+(uv-.5)*(1.-k*.027*smoothstep(.55,1.05,away(uv))); } void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ float r=away(uv), glass=(1.-smoothstep(.972,.992,r))*mix(1.,.30,smoothstep(.72,1.,r)), rim=smoothstep(.992,1.,r)*(1.-smoothstep(1.004,1.016,r)); o=vec4(c.rgb*mix(1.,glass,k)+k*rim*vec3(.0030,.0034,.0040),c.a); }`, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['k', new THREE.Uniform(0)], ['ratio', new THREE.Uniform(1.78)]]) }); }
}
function blinds() {
  const m = new THREE.ShaderMaterial({ uniforms: { ratio: { value: 1.78 } }, side: THREE.DoubleSide, toneMapped: false, vertexShader: `uniform float ratio; void main(){ gl_Position=vec4(position.xy*${SCOPE.toFixed(4)}/vec2(ratio,1.),-.9999,1.); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(0.,0.,0.,1.); }' });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(1.035, 6, 96), m); mesh.frustumCulled = false; mesh.renderOrder = -20; mesh.visible = false; return mesh;
}

export const BASE = 34, LANE = { min: -36, max: 36, z: 103 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (k, dt) => 1 - Math.exp(-k * dt), tall = x => Math.max(height(x, LANE.z), 8.2) + 2.1;

export class View {
  constructor(renderer, stage) {
    this.renderer = renderer; this.stage = stage; this.camera = new THREE.PerspectiveCamera(BASE, 1, 0.5, 2200); this.camera.layers.enable(1); this.x = this.wantX = -2; this.far = LANE.z; this.yaw = 0; this.pitch = -0.012; this.zoom = 1; this.mag = 5; this.scoped = false; this.k = 0; this.kick = 0; this.t = this.drift = 0; this.steady = 0; this.dir = new THREE.Vector3(); this.blinds = blinds(); stage.scene.add(this.blinds);
    const c = (this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 })); c.addPass(new RenderPass(stage.scene, this.camera));
    this.bloom = new BloomEffect({ mipmapBlur: true, intensity: 0.85, luminanceThreshold: 1.1, luminanceSmoothing: 0.4, radius: 0.72 }); this.scope = new ScopeEffect(); this.vignette = new VignetteEffect({ darkness: 0.52, offset: 0.28 }); this.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX }); this.exposure = 1.3;
    c.addPass(new EffectPass(this.camera, this.bloom, this.tone, new HueSaturationEffect({ saturation: 0.24 }), new BrightnessContrastEffect({ contrast: 0.2, brightness: 0.02 }), this.vignette, this.scope));
  }
  resize(w, h) { this.camera.aspect = w / h; this.composer.setSize(w, h); this.scope.uniforms.get('ratio').value = this.blinds.material.uniforms.ratio.value = w / h; this.stage.snow.uniforms.uScale.value = h * this.renderer.getPixelRatio() * 1.4; }
  look(dx, dy) { const s = 0.0016 * (this.camera.fov / BASE) ** 0.9; this.yaw = clamp(this.yaw - dx * s, -0.75, 0.75); this.pitch = clamp(this.pitch - dy * s, -0.30, 0.30); }
  update(dt, { still = false, stopped = false, sway: loose = 1 } = {}) {
    this.t += dt; if (!stopped) this.drift += dt; const t = this.drift, from = this.x; this.x += (this.wantX - this.x) * damp(3.2, dt); if (this.scoped && this.x !== from) Object.assign(this, keep(this, this.x - from, tall(this.x) - tall(from), this.far)); this.k += ((this.scoped ? 1 : 0) - this.k) * damp(15, dt); this.zoom += ((this.scoped ? this.mag : 1) - this.zoom) * damp(13, dt); this.kick *= 1 - damp(7, dt); this.steady += ((still ? 0.12 : 1) - this.steady) * damp(6, dt);
    const c = this.camera, y = tall(this.x), sway = 0.00055 * this.steady * loose; c.position.set(this.x, y, LANE.z); c.rotation.set(this.pitch + Math.sin(t * 0.9) * sway + Math.sin(t * 2.3) * sway * 0.35 + this.kick * 0.020 / Math.max(1, this.zoom * 0.3), this.yaw + Math.sin(t * 0.63 + 1) * sway + Math.sin(t * 1.7) * sway * 0.3, this.kick * 0.012, 'YXZ'); c.fov = 2 * Math.atan(Math.tan(BASE * Math.PI / 360) / this.zoom) * 180 / Math.PI; c.near = 1; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.getWorldDirection(this.dir); if (this.stage.weather) this.stage.scene.fog.density = this.stage.weather.haze * (1 - 0.6 * this.k); this.bloom.intensity = 0.85 - 0.32 * this.k; this.scope.uniforms.get('k').value = this.k; this.blinds.visible = this.k > 0.985; this.vignette.darkness = 0.52 * (1 - this.k); this.stage.snow.uniforms.uEye.value.copy(c.position); this.stage.snow.uniforms.uScale.value = this.renderer.domElement.height * this.zoom * 1.5; this.renderer.toneMappingExposure = this.exposure;
  }
  eye(x) { return new THREE.Vector3(x, tall(x), LANE.z); }
  aimAt(p, mag) { const c = this.camera.position, d = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z }; this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); if (mag) { this.scoped = true; this.mag = mag; this.k = 1; this.zoom = mag; } else { this.scoped = false; this.k = 0; this.zoom = 1; } }
  warm() { this.blinds.visible = true; this.stage.forest.userData.close(true); this.composer.render(0); this.blinds.visible = false; }
  render(dt) { this.stage.forest.userData.close(this.zoom > 2.5); this.composer.render(dt); }
}
