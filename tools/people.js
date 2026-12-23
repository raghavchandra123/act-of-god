import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { World, DT } from '/src/sim/world.js';
import { Person } from '/src/sim/person.js';
import { loadPeople, createActor } from '/src/actors/people.js';
import { loadPack } from '/src/actors/pack.js';
import { makeNoise } from '/src/world/noise.js';

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x4a4d55); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
const key = new THREE.DirectionalLight(0xffe2bf, 3.4); key.position.set(-6, 9, 9); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 8, bottom: -8, near: 1, far: 40 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01; scene.add(key, key.target); const rim = new THREE.DirectionalLight(0x9fc0ff, 1.8); rim.position.set(8, 6, -8); scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b655c, roughness: 0.7 })); floor.receiveShadow = true; scene.add(floor);
const camera = new THREE.PerspectiveCamera(8, innerWidth / innerHeight, 1, 300), t0 = performance.now(); await loadPeople({ noise: makeNoise(), wrap: m => m }); const loaded = performance.now() - t0;
const { head, attrs } = await loadPack('/things'), furniture = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), geo = {};
const geometry = name => (geo[name] ??= (() => { const it = head.items[name], [v0, vn] = it.v, [i0, tn] = it.t, P = new Float32Array(vn * 3), C = new Float32Array(vn * 3); for (let i = 0; i < vn; i++) { const s = head.surfaces[attrs.S[(v0 + i) * 4]]; for (let k = 0; k < 3; k++) { P[i * 3 + k] = attrs.P[(v0 + i) * 3 + k] * it.scale; C[i * 3 + k] = s[1 + k]; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(attrs.T.subarray(i0 * 3, (i0 + tn) * 3)), 1)); g.computeVertexNormals(); return g; })());

let world, actors = [], meshes = [];
const lab = window.lab = {
  reset() { for (const a of actors) a.dispose(); for (const m of meshes) scene.remove(m.mesh); actors = []; meshes = []; world = new World({ seed: 5 }); world.addRoom({ id: 'lab', min: { x: -60, y: 0, z: -30 }, max: { x: 60, y: 12, z: 30 } }); world.addRoom({ id: 'under', min: { x: -60, y: -20, z: -30 }, max: { x: 60, y: -14, z: 30 } }); lab.world = world; lab.actors = actors; return lab; },
  person(name, role, x, z = 0, o = {}) { const p = new Person(world, { name, role, at: { x, y: 0, z }, traits: {}, ...o }); p.wander = false; p.yaw = o.yaw ?? 0; world.people.push(p); const a = createActor(p); a.sim = p; a.detail(o.near ?? true); scene.add(a.root); actors.push(a); return p; },
  thing(type, x, y = 0, z = 0) { const t = world.add(type, { x, y, z }, { room: 'lab' }), m = head.items[type] ? new THREE.Mesh(geometry(type), furniture) : new THREE.Mesh(new THREE.BoxGeometry(t.half.x * 2, t.half.y * 2, t.half.z * 2), new THREE.MeshBasicMaterial({ color: 0xff00ff, wireframe: true })); m.castShadow = m.receiveShadow = true; meshes.push({ mesh: m, t }); scene.add(m); return t; },
  run(s) { for (let i = 0; i < Math.round(s * 60); i++) { world.step(); for (const a of actors) a.update(DT, a.sim, world); } lab.draw(); },
  look(x, y, z, width, az = 0, el = 0.1) { const d = 90; camera.position.set(x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d); camera.fov = 2 * Math.atan(width / camera.aspect / 2 / d) * 180 / Math.PI; camera.updateProjectionMatrix(); camera.lookAt(x, y, z); key.position.set(x - 6, 9, z + 9); key.target.position.set(x, 0, z); lab.draw(); },
  draw() { for (const { mesh, t } of meshes) { const p = t.pos, q = t.body.rotation(); mesh.position.set(p.x, p.y, p.z); mesh.quaternion.set(q.x, q.y, q.z, q.w); mesh.visible = !t.gone; } renderer.render(scene, camera); },
  bodies(near = true, turn = 0) { lab.reset(); const L = [['Tobias Quill', 'guest'], ['Lucian Brandt', 'guest'], ['Magnus Szabo', 'guest'], ['Ottoline Quill', 'guest'], ['Zadie Mirza', 'guest'], ['Hester Whitlock', 'guest']]; const found = {}; for (const f of ['Tobias', 'Lucian', 'Magnus', 'Emeka', 'Farid', 'Ottoline', 'Zadie', 'Hester', 'Mei', 'Priya']) for (const l of ['Quill', 'Brandt', 'Szabo', 'Mirza', 'Tanaka', 'Ashdown', 'Whitlock']) { const b = lab.castFor({ name: `${f} ${l}` }).body; found[b] ??= `${f} ${l}`; } const all = [...['man_slim', 'man_broad', 'man_elder', 'woman_long', 'woman_bun', 'woman_elder'].map(b => [found[b], 'guest']), ['Anton Drax', 'chef'], ['Mei Tanaka', 'cleaner'], ['Milos Novikova', 'engineer'], ['Emeka Oyelaran', 'guard']]; all.forEach(([n, r], i) => { const p = lab.person(n, r, (i - 4.5) * 1.0, 0, { near, yaw: turn }); actors.at(-1).cast.carries = false; }); lab.run(0.6); return all.map(a => a.join(':')).join(', '); },
  stage(list, gap = 2.6, near = true) {
    lab.reset(); const names = ['Tobias Quill', 'Zadie Mirza', 'Lucian Brandt', 'Ottoline Brandt', 'Farid Tanaka', 'Mei Ashdown', 'Emeka Szabo', 'Hester Quill', 'Rafael Mirza', 'Priya Brandt']; list.forEach((s, i) => {
      const x = (i - (list.length - 1) / 2) * gap, t = s.on ? lab.thing(s.thing, x, lab.thing(s.on, x).half.y * 2, 0) : s.thing && lab.thing(s.thing, x, s.y ?? 0, 0), at = t && s.verb ? { x: t.pos.x + (s.dx ?? 0), z: t.pos.z + (s.dz ?? t.half.z + 0.55) } : { x, z: 0 }, p = lab.person(s.name ?? names[i % names.length], s.role ?? 'guest', at.x, at.z, { near, yaw: s.yaw ?? 0, target: !!s.target }); if (s.carries !== undefined) actors.at(-1).cast.carries = s.carries;
      if (s.verb) { p.use(t, s.verb); p.using && (p.using.left = 99); p.dead = null; } }); return lab;
  },
  sheet(cols, width, az = 0.4, el = 0.1, y = 0.9) {
    const W = renderer.domElement.width, H = renderer.domElement.height, rows = Math.ceil(actors.length / cols), w = W / cols, h = H / rows, old = camera.aspect; lab.draw(); renderer.setScissorTest(true); camera.aspect = w / h;
    actors.forEach((a, i) => { const q = a.human.bones.hips.getWorldPosition(new THREE.Vector3()); camera.position.set(q.x + Math.sin(az) * 90 * Math.cos(el), y + Math.sin(el) * 90, q.z + Math.cos(az) * 90 * Math.cos(el)); camera.fov = 2 * Math.atan(width / camera.aspect / 180) * 180 / Math.PI; camera.updateProjectionMatrix(); camera.lookAt(q.x, y, q.z); key.position.set(q.x - 6, 9, q.z + 9); key.target.position.copy(q); key.target.updateMatrixWorld(); const x = (i % cols) * w, b = H - (Math.floor(i / cols) + 1) * h; renderer.setViewport(x, b, w, h); renderer.setScissor(x, b, w, h); renderer.render(scene, camera); });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); camera.aspect = old;
  },
  bad(views = 24) {
    const w = 950, h = 320, t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), px = new Uint16Array(w * h * 4); let bad = 0, seen = 0;
    for (let i = 0; i < views; i++) { lab.look((i % 5 - 2) * 2, 1, 0, i % 3 ? 2.5 : 11, i * 0.26, 0.05 + (i % 4) * 0.12); renderer.setRenderTarget(t); renderer.render(scene, camera); renderer.readRenderTargetPixels(t, 0, 0, w, h, px); renderer.setRenderTarget(null); for (const v of px) { if ((v & 0x7c00) === 0x7c00) bad++; seen++; } } t.dispose(); return `${bad} bad of ${seen} values in ${views} views`;
  },
  act(kind, arg) { for (const p of world.people) { if (kind === 'die') p.die(arg, null); } },
  loaded, renderer, scene, camera, THREE
};
lab.castFor = (await import('/src/actors/cast.js')).castFor; lab.reset();
window.game = { frames: 0 }; const tick = () => { window.game.frames++; requestAnimationFrame(tick); }; tick();
