import * as THREE from 'three';
import { ROOMS } from '../sim/hotel.js';
import { makeNoise } from './noise.js';
import { Lighting, INDEX, INDOORS, turn, moonTurn, casters, retain, stagger, dying, waking } from './light.js';
import { Surfaces } from './surfaces.js';
import { setWeather, MOON, makeSky, haze, environments, makeTerrain, makeForest, makeSnowfall, makeLake } from './landscape.js';
import { loadModels, Props, buildHotel, lanterns, WIRED, withBVH } from './props.js';
import { Effects } from './effects.js';
import { Pieces } from './pieces.js';
import { cords } from '../sim/habits-outside.js';
import { flexes } from '../sim/habits-backrooms.js';
import { loadPerch } from './perch.js';
import panes from './panes.json';

const MOOD = {
  service: { air: [0.22, 0.25, 0.27], key: [1, 0.86, 0.62], lux: 3.6, pool: [2, 0.24, 0.62, 0.16], deep: 0.50 }, kitchen: { air: [0.70, 0.74, 0.78], key: [0.96, 0.98, 1], lux: 4.4, pool: [2, 0.30, 0.75, 0.42], deep: 0.50 }, dining: { air: [0.54, 0.35, 0.20], key: [1, 0.73, 0.44], lux: 5.8, pool: [2, 0.25, 0.60, 0.20], deep: 0.50 }, hall: { air: [0.50, 0.34, 0.21], key: [1, 0.72, 0.44], lux: 4.6, pool: [1, 0.46, 0.62, 0.18], deep: 0.52 }, bar: { air: [0.36, 0.16, 0.09], key: [1, 0.56, 0.28], lux: 3.6, pool: [1, 0.40, 0.55, 0.12], deep: 0.42 },
  spa: { air: [0.24, 0.42, 0.46], key: [0.66, 0.93, 1], lux: 3.9, pool: [2, 0.25, 0.60, 0.20], deep: 0.50 }, library: { air: [0.42, 0.26, 0.14], key: [1, 0.68, 0.38], lux: 4.8, pool: [1, 0.42, 0.60, 0.18], deep: 0.50 }, suite_w: { air: [0.40, 0.32, 0.34], key: [1, 0.74, 0.54], lux: 4.3, pool: [1, 0.42, 0.60, 0.16], deep: 0.48 }, suite_e: { air: [0.46, 0.36, 0.22], key: [1, 0.80, 0.50], lux: 4.3, pool: [1, 0.42, 0.60, 0.16], deep: 0.48 }, suite_r: { air: [0.48, 0.25, 0.18], key: [1, 0.64, 0.42], lux: 4.2, pool: [1, 0.42, 0.60, 0.16], deep: 0.48 }
};
const WARM = [1, 0.70, 0.40], FLAME = [1, 0.50, 0.19], FRONT = [0.26, 0.30, 0.38], LAMP = {
  chandelier: { power: 30, reach: 11 }, double_chandelier: { power: 34, reach: 11, split: ['x', 2], glows: true }, spotlight: { power: 20, reach: 9 }, christmas_tree: { power: 16, reach: 7, split: ['y', 2], out: 0.9 }, string_lights: { power: 15, reach: 7, split: ['x', 3], out: 0.2 }, hotel_sign: { power: 13, reach: 7, split: ['x', 2], out: 0.6, color: [1, 0.72, 0.46] }, ceiling_fan: { power: 13, reach: 8, glows: true }, lift: { power: 3.6, reach: 4, at: [0, 0.54, 0], out: 0.6, core: 0.6, glows: true }, desk_lamp: { power: 8, reach: 6, out: 0.15 },
  aquarium: { power: 7, reach: 6, color: [0.42, 0.72, 1], out: 0.4 }, plunge_pool: { power: 8, reach: 6, color: [0.30, 0.86, 1], rise: 1 }, sun_bed: { power: 8, reach: 6, color: [0.46, 0.50, 1], out: 0.5 }, jukebox: { power: 6, reach: 5, color: [1, 0.52, 0.24], out: 0.4, glows: true }, television: { power: 6, reach: 6, color: [0.42, 0.62, 1], out: 0.4, glows: true }, cable_car: { power: 3.2, reach: 7, at: [0, 0.30, 0.45], core: 0.6, glows: true },
  fireplace: { power: 24, reach: 11, out: 0.62, rise: 0.30, core: 0.7 }, fire_pit: { power: 17, reach: 10, rise: 0.35, core: 0.4 }, patio_heater: { power: 13, reach: 8, color: [1, 0.46, 0.16] }, gala_balloon: { power: 16, reach: 11, rise: 0.4, core: 0.4 }, candelabra: { power: 4.6, reach: 5 }, floor_candle: { power: 3.4, reach: 5 }, wedding_cake: { power: 4, reach: 5, color: [1, 0.72, 0.42] }, gas_hob: { power: 4, reach: 4, color: [0.35, 0.55, 1] }, absinthe_drip: { power: 1.6, reach: 3, color: [0.4, 0.9, 0.5] }, sauna_stove: { power: 8, reach: 6, color: [1, 0.36, 0.10], out: 0.4 }, boiler: { power: 9, reach: 7, out: 0.35 },
  tiled_stove: { power: 9, reach: 6, out: 0.45, core: 0.3 }, fortune_teller: { power: 4, reach: 4.5, color: [0.72, 0.58, 1], out: 0.35 }, fruit_machine: { power: 5, reach: 5, out: 0.9, glows: true }
};
const FAINT = { ashtray: true, incense_burner: true, security_camera: true }, GLOWS = ['bulb', 'ember', 'screen'], TUBES = new Set(['tube_red', 'tube_amber', 'tube_green', 'tube_blue', 'neon', 'uv']);

function sources({ geometry: g, surfaces }, type, flame) {
  if (LAMP[type]?.at) return [new THREE.Vector3(...LAMP[type].at)]; const [axis, n] = LAMP[type]?.split ?? ['x', 1], P = g.attributes.position, S = g.attributes.surf, by = {}; for (let i = 0; i < P.count; i++) { const made = surfaces[S.getX(i)][0], name = TUBES.has(made) ? 'bulb' : made; if (GLOWS.includes(name)) (by[name] ??= []).push(new THREE.Vector3().fromBufferAttribute(P, i)); }
  const list = by[(flame ? ['ember', 'bulb', 'screen'] : ['bulb', 'screen', 'ember']).find(k => by[k])]; if (!list) return [new THREE.Vector3(0, g.boundingBox.max.y * 0.6, 0)]; const v = list.map(p => p[axis]), lo = Math.min(...v), step = (Math.max(...v) - lo) / n || 1;
  return Array.from({ length: n }, (_, k) => list.filter(p => Math.min(n - 1, Math.floor((p[axis] - lo) / step)) === k)).filter(q => q.length).map(q => q.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(q.length));
}
const skins = root => { const out = []; root.traverse(o => { if (o.isSkinnedMesh || o === root && o.isMesh) for (const m of [o.material].flat()) if (m.userData.uRoom) out.push(m.userData.uRoom); }); return out; };
const RODS = 96, at = new THREE.Vector3(), probe = new THREE.Object3D(), wireGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), wireMat = new THREE.MeshBasicMaterial({ color: 0xaab4c4 }), mainsMat = new THREE.MeshBasicMaterial({ color: 0xa8541a }), leadMat = new THREE.MeshBasicMaterial({ color: 0x16151a });

export class Stage {
  constructor(renderer) { this.renderer = renderer; this.scene = new THREE.Scene(); this.time = 0; this.held = new Set(); }
  async load(progress = () => {}) {
    const { renderer, scene } = this; this.noise = makeNoise(); this.lighting = new Lighting(panes);
    // Warm-up draws lit materials before the first room shadow pass. A
    // sampler2DShadow needs an allocated comparison texture even on that draw.
    renderer.initRenderTarget(this.lighting.target);
    this.sources = new Map(); this.sky = makeSky(this.noise); haze(this.sky, 0.002); scene.fog = new THREE.FogExp2(0x0a1020, 0.002); scene.add(this.sky.mesh); this.envs = environments(renderer, this.sky); scene.add(this.sky.mesh); progress(0.2);
    this.surfaces = new Surfaces(this.noise, this.lighting, this.envs); this.models = await loadModels(); progress(0.6); this.groups = ROOMS.map(r => { const g = new THREE.Group(); g.name = r.id; scene.add(g); return g; });
    this.hotel = buildHotel(this.models, this.surfaces, this.groups, scene); this.terrain = makeTerrain(this.noise, this.lighting); scene.add(this.terrain); this.forest = makeForest(this.lighting); scene.add(this.forest, (this.lake = makeLake(this.noise, this.lighting))); this.snow = makeSnowfall(); scene.add(this.snow.pts); progress(0.85);
    const moon = (this.moon = new THREE.DirectionalLight(0x9fb8e8, 1)); moon.position.copy(MOON).multiplyScalar(90); moon.target.position.set(-2, 0, 6); moon.castShadow = true; Object.assign(moon.shadow.camera, { left: -52, right: 52, top: 40, bottom: -34, near: 10, far: 190 }); moon.shadow.mapSize.set(4096, 4096); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05; scene.add(moon, moon.target);
    const depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uHide: { value: 0 } }, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nattribute vec4 surf; uniform int uHide; void main(){ vec3 transformed=position;\n#include <skinbase_vertex>\n#include <skinning_vertex>\nif(uHide!=0&&((uHide>>int(surf.y+.5))&1)==1) transformed*=0.; gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' }); depth.userData.hides = true; for (const m of Object.values(this.models.things)) withBVH(m.geometry); this.lighting.depth = depth; this.effects = new Effects(scene, this.noise, this.lighting, this.envs); this.effects.know(this.models, this.hotel); this.pieces = new Pieces(this); this.rods = new THREE.InstancedMesh(wireGeo, this.lighting.wrap(new THREE.MeshStandardMaterial({ color: 0x5d4a2c, metalness: 0.7, roughness: 0.4 })), RODS); this.rods.frustumCulled = false; this.rods.count = 0; scene.add(this.rods); this.glazing(); this.perch = await loadPerch(this); progress(1);
  }
  glazing() {
    const P = [], N = [], T = []; for (const [x0, x1, y0, y1] of panes) { const i = P.length / 3; P.push(x0, y0, 0.03, x1, y0, 0.03, x1, y1, 0.03, x0, y1, 0.03); N.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1); T.push(i, i + 1, i + 2, i, i + 2, i + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(T);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNoise: { value: this.noise } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vP; uniform sampler2D uNoise; void main(){ vec3 d=normalize(vP-cameraPosition); d.z=-d.z; float f=.035+.5*pow(1.-abs(d.z),4.); float n=texture2D(uNoise,vP.xy*.05).r; vec3 c=mix(vec3(.05,.08,.16),vec3(.012,.022,.055),clamp(d.y*2.+.2,0.,1.)); float s=smoothstep(.47,.53,fract((vP.x+vP.y*.6)*.09+n*.05))*.02; float frost=smoothstep(.55,.9,n); gl_FragColor=vec4(c*1.6+vec3(.12,.15,.2)*s,f+s+frost*.02); }' }); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; this.scene.add(mesh); this.effects.glaze(mesh);
  }
  open(world) {
    this.close(); this.world = world; this.props = new Props(this.models, this.surfaces, this.groups); for (const t of world.things.values()) if (t.type !== 'frozen_lake') this.props.add(t); this.pieces.open(world); setWeather(this, world.weather);
    this.ice = null; this.hung = []; this.hear = e => this.onEvent(e); world.listeners.push(this.hear); this.cycle = 0; this.fresh = true; this.fade = ROOMS.map(() => 1); this.power = ROOMS.map(() => ({ on: true, at: -99 })); this.full = ROOMS.map(() => 0);
  }
  close() { if (!this.world) return; this.pieces.close(); this.world.listeners = this.world.listeners.filter(f => f !== this.hear); for (const g of this.groups) for (const c of [...g.children]) { g.remove(c); if (c.userData.thing) c.material.forEach?.(m => m.dispose()); } for (const v of this.effects.puddles.values()) this.scene.remove(v.mesh); this.effects.puddles.clear(); this.effects.pieces = []; this.effects.puffs = []; this.effects.sparks = []; this.effects.flashes = []; this.effects.marks = []; this.effects.next = 0; this.effects.bits.count = 0; this.effects.holeMesh.count = 0; this.effects.holeN = -1; this.world = null; }
  onEvent(e) {
    if (e.kind === 'appears') this.props.add(e.thing);
    const v = e.thing && this.props.views.get(e.thing.id); if (v) v.still = false; this.pieces.hear(e, v); this.effects.on(e, this.world);
  }
  lamps(t, per) {
    const w = this.world, v = this.props.views.get(t.id), spec = LAMP[t.type], T = this.time; if (!v || FAINT[t.type]) return; const bulbs = Object.values(t.parts).filter(q => q.role === 'light'), fade = this.fade[v.room], mains = fade > 0 && this.fed(t) && (bulbs.length ? bulbs.some(q => !q.broken) : !!spec?.glows); if (!mains && !t.lit) return;
    const { power, reach, color = mains ? WARM : FLAME, out = t.def.mount === 'wall' ? 0.3 : 0.05, rise = 0, core = 0.12 } = spec ?? (mains ? { power: Math.min(12, 2 + t.def.power.watts * 0.02), reach: 6 } : { power: 2.6, reach: 4.5 }), k = mains ? fade * (t.live ? 0.4 + Math.random() : 1) : 0.86 + 0.14 * Math.sin(T * 9 + t.id) * Math.sin(T * 5.3 + t.id * 2);
    const id = `${t.type}|${mains}`; if (!this.sources.has(id)) this.sources.set(id, sources(this.models.things[t.type], t.type, !mains)); const list = this.sources.get(id); for (const p of list) { at.copy(p).applyMatrix4(v.mesh.matrixWorld); per[v.room].push({ x: at.x, y: at.y + rise, z: at.z + out, reach, power: power * k / list.length, base: power / list.length, color, core, mains }); }
  }
  fed(t) { return !!t.def.power && t.on && !t.cut && !t.dark && !t.gone; }
  mains() {
    const w = this.world, T = this.time, turned = []; ROOMS.forEach((r, i) => { const on = w.circuits.get(w.rooms.get(r.id).circuit).on; if (on !== this.power[i].on) { this.power[i].on = on; turned.push(i); } }); for (const [i, wait] of stagger(turned)) this.power[i].at = T + wait;
    ROOMS.forEach((r, i) => { const p = this.power[i]; this.fade[i] = this.lighting.level[i] = p.on ? waking(T - p.at) : dying(T - p.at); }); for (const v of this.props.views.values()) if ((v.thing.def.power || WIRED.has(v.thing.type)) && (this.fade[v.room] < 1 || !this.power[v.room].on)) v.state.uGlow.value.x = WIRED.has(v.thing.type) || this.fed(v.thing) ? this.fade[v.room] : 0; lanterns(this.hotel, this.fade);
    this.groups.forEach((g, i) => { for (const c of g.children) for (const u of (c.userData.skins ??= skins(c))) u.value = i; });
  }
  roomIndex(id) { return INDEX[id]; }
  lines(session) {
    const L = (this.wires ??= []), w = this.world, want = w.wires.filter(q => q.left > 0).map(q => [q.a, q.b, q.mains]).concat(cords(w), flexes(w).map(([a, b, , thick]) => [a, b, leadMat, thick])); if (w.line && w.time < w.line.until && !w.line.thing.gone) want.push([w.line.thing.pos, w.line.to]); if (session?.first && session.hover) want.push([session.first.at, session.hover.at]);
    while (L.length < want.length) { const m = new THREE.Mesh(wireGeo, wireMat); m.frustumCulled = false; this.scene.add(m); L.push(m); } L.forEach((m, i) => { const q = want[i]; m.visible = !!q; if (!q) return; m.material = q[2]?.isMaterial ? q[2] : q[2] ? mainsMat : wireMat; m.position.set(q[0].x, q[0].y, q[0].z); m.lookAt(q[1].x, q[1].y, q[1].z); m.scale.set(q[3] ?? 1, q[3] ?? 1, Math.max(0.01, Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y, q[1].z - q[0].z))); });
  }
  hangings() {
    const H = (this.hung = []), rails = []; for (const t of this.world.things.values()) {
      const shaft = t.def.mount === 'cable', v = this.props.views.get(t.id); if (!shaft && t.def.mount !== 'ceiling' || t.room.outdoors || !v) continue; if (shaft) { const q = (v.shaft ??= { x: t.pos.x, z: t.pos.z, room: t.room }); for (const s of [-1, 1]) rails.push({ x: q.x + s * (t.half.x + 0.07), z: q.z, y0: q.room.min.y, y1: q.room.max.y, thick: 2.2 }); }
      if (t.gone || !(t.fixed || t.joint)) continue; const swing = this.world.swaying.get(t), pin = t.joint?.body2().translation(), N = t.def.parts.filter(q => q.role === 'support'), top = shaft || t.pivot || swing ? at.copy(t.eye ?? { x: 0, y: t.half.y, z: 0 }).applyMatrix4(v.mesh.matrixWorld) : { x: (pin ?? t.pos).x, y: pin ? pin.y : t.pos.y + t.half.y, z: (pin ?? t.pos).z }; if (t.room.max.y - top.y < 0.05) continue;
      for (let i = 0; i < Math.max(1, N.length); i++) if (!N[i] || !t.parts[N[i].name].broken) { const q = N.length > 1 && !pin ? t.grip(N[i].name) : top; H.push({ thing: t, part: N[i]?.name, x: q.x, z: q.z, y0: q.y - 0.03, y1: t.room.max.y, thick: shaft ? 2 : 1, to: t.pivot ?? (swing?.rope ? N.length > 1 ? swing.hooks.find(h => h.part === N[i].name).at : { x: swing.home.x, y: t.room.max.y, z: swing.home.z } : null) }); }
    }
    const all = [...rails, ...H].slice(0, RODS); all.forEach((r, i) => { probe.position.set(r.x, r.y0, r.z); probe.rotation.set(-Math.PI / 2, 0, 0); probe.scale.set(r.thick, r.thick, r.y1 - r.y0); if (r.to) { probe.lookAt(r.to.x, r.to.y, r.to.z); probe.scale.z = probe.position.distanceTo(r.to); } probe.updateMatrix(); this.rods.setMatrixAt(i, probe.matrix); }); this.rods.count = all.length; this.rods.instanceMatrix.needsUpdate = true;
    const lake = (this.ice ??= [...this.world.things.values()].find(t => t.type === 'frozen_lake')), holes = this.lake.userData.holes; holes.forEach((h, i) => { const q = lake?.holes?.at(-1 - i); if (q) h.set(q.at.x, q.at.z, q.size * 1.1, lake.holes.reduce((s, o) => s + (Math.hypot(o.at.x - q.at.x, o.at.z - q.at.z) < 2.6 ? o.size : 0), 0) >= 2 ? 2 : 1); else h.w = 0; });
  }
  update(dt, session = null) {
    const { world: w, lighting: L } = this; if (!w) return; retain(this.renderer.info.programs, this.held); this.lines(session); this.time += dt; const T = this.time; this.surfaces.uniforms.uTime.value = this.sky.uniforms.uTime.value = this.snow.uniforms.uTime.value = T; this.props.update(w, T); this.pieces.update(dt); this.hangings(); const list = []; this.effects.step(w, dt, list); this.reflections(); const per = ROOMS.map(() => []); for (const l of list) per[INDEX[l.room.id]]?.push({ base: Math.max(l.reach, l.power / 10), ...l });
    this.mains(); for (const t of w.things.values()) if (!t.gone) this.lamps(t, per); const sky = this.sky.uniforms.uSky.value, open = ROOMS.flatMap((r, i) => r.outdoors ? per[i] : []);
    const dusk = 1 - this.fade.slice(0, INDOORS).reduce((s, f) => s + f, 0) / INDOORS;
    ROOMS.forEach((r, i) => {
      if (i >= INDOORS) return L.set(i, { ambient: [0.020 * sky, 0.032 * sky, 0.066 * sky], floor: [0.8, 0.85, 1], env: 0.8, key: FRONT.map(c => c * (0.35 + 0.65 * sky)), night: dusk, lights: open.filter(l => ['x', 'y', 'z'].reduce((s, a) => s + Math.max(r.min[a] - l[a], l[a] - r.max[a], 0) ** 2, 0) < l.reach ** 2) });
      const m = MOOD[r.id], f = this.fade[i], lamps = per[i].reduce((s, l) => s + (l.mains ? l.base : 0), 0), fire = per[i].reduce((s, l) => s + (l.mains ? 0 : l.power), 0); this.full[i] = Math.max(this.full[i], lamps); const lux = m.lux * f * (this.full[i] ? 0.5 + 0.5 * lamps / this.full[i] : 1), glow = Math.min(0.32, fire * 0.007), wash = Math.min(0.20, lamps * f * 0.004);
      L.set(i, { ambient: m.air.map((c, k) => c * f + m.key[k] * wash + [0.9, 0.5, 0.25][k] * glow + [0.010, 0.016, 0.032][k]), floor: [0.62, 0.48, 0.38], env: 0.10 + 0.65 * f + glow * 0.5, key: m.key, lux, pool: m.pool, deep: m.deep, look: m.key.map((c, k) => c * lux * 1.1 + FLAME[k] * Math.min(1.4, fire * 0.035)), night: 1 - f, lights: per[i] });
    });
  }
  reflections() { const B = this.lake.userData.blaze, F = this.effects.bonfires.filter(f => f.room.id === 'lake').sort((a, b) => b.power * b.high - a.power * a.high); for (let i = 0; i < 3; i++) { const f = F[i]; if (f) B[i * 2].set(f.x, 0, f.z, f.wide); B[i * 2 + 1].set(f ? f.power : 0, f ? f.high : 0, 0, 0); } }
  shadows(rooms) {
    const level = this.lighting.level, dark = level.reduce((s, f, i) => i < INDOORS && f < 1 ? s | 1 << i : s, 0); this.moon.shadow.autoUpdate = false; if (this.fresh || moonTurn(++this.cycle) || (dark !== this.dark && this.cycle % 2)) { this.dark = dark; casters(this.groups, level); this.moon.shadow.needsUpdate = true; }
    const order = this.fresh ? ROOMS.map((_, i) => i) : turn(this.cycle, rooms ?? [], ROOMS.length); this.fresh = false; this.lighting.shadows(this.renderer, this.groups, order);
  }
}
