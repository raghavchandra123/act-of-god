import * as THREE from 'three';
import { THINGS } from '../sim/things.js';
import { FLUIDS } from '../sim/materials.js';
import { INDEX } from './light.js';
import { Sprites, BILLOW, FLAME, GLINT, KIND } from './effects/sprites.js';
import { Air } from './effects/air.js';
import { Streams, THICK } from './effects/streams.js';
import { Rings } from './effects/rings.js';
import { Marks, WIDE, seat } from './effects/marks.js';
import { fragment, tumble } from './effects/debris.js';
import { Glass } from './effects/glass.js';
import { Ice } from './effects/ice.js';
import { climb } from '../sim/nav.js';
import { facing, streams } from '../sim/falls.js';
import { pool, place, dress, reflect, licks, over, EDGE } from './effects/puddles.js';
import { rind, seats, tongues } from './effects/flames.js';
import { spread, flight, extent, blaze, look, dustOf, markOf, escape, wicks, tuck, cloudOf, BLOWN, gale, metered, airborne, strikes, clearRun, crown, trail, toward } from './effects/plan.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), o = new THREE.Object3D(), c1 = new THREE.Color(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), v1 = V(), v2 = V(), FRONT = V(0, 0, 1), NONE = new THREE.Matrix4().makeScale(0, 0, 0), BITS = 2600, HOLES = 240, NIGHT = 0.30, LUMPS = 24, BODY = { x: 0.25, y: 0.85, z: 0.2 };
const SHARD = { plaster: [0.72, 0.67, 0.59], steel: [0.26, 0.29, 0.33], brass: [0.55, 0.34, 0.11], glass: [0.6, 0.72, 0.75], crystal: [0.9, 0.92, 0.95], ceramic: [0.75, 0.74, 0.72], ice: [0.6, 0.75, 0.85], wood: [0.16, 0.08, 0.035], paper: [0.7, 0.66, 0.58], food: [0.45, 0.24, 0.1], stone: [0.4, 0.38, 0.36], fabric: [0.35, 0.05, 0.07], plant: [0.05, 0.16, 0.05], fur: [0.12, 0.07, 0.03], snow: [0.85, 0.9, 0.96], wax: [0.85, 0.8, 0.68] };
const JET = { steam: { kind: KIND.steam, speed: 3.4, rise: 0.9, life: 1.5, dense: 0.62 }, smoke: { kind: KIND.soot, speed: 1.1, rise: 1.3, life: 2.4, dense: 0.60 }, gas: { kind: KIND.gas, speed: 2.4, rise: 0.4, life: 1.8, dense: 0.42 }, powder: { kind: KIND.powder, speed: 4.2, rise: 0.1, life: 1.6, dense: 0.85 }, flour: { kind: KIND.flour, speed: 0.5, rise: -1.3, life: 1.5, dense: 0.75 }, coolant: { kind: KIND.mist, speed: 1.6, rise: -0.7, life: 1.9, dense: 0.50 }, monoxide: { kind: KIND.soot, speed: 0.35, rise: 0.5, life: 2.2, dense: 0.10 } };
const SETS = new Set(['cheese']), TIERS = [[0.40, 0.075, 0.24, 0.130], [0.22, 0.135, 0.03, 0.190], [0.0, 0.195, -0.18, 0.215]], BRITTLE = ['glass', 'crystal', 'ceramic', 'ice'], ELECTRIC = ['spark', 'short', 'charged', 'live_puddle', 'live_bath', 'live_end', 'fuse_trips', 'dark'];
const away = (view, k) => view.hidden.has(k) && !view.kept?.has(k), rnd = (a = 1) => (Math.random() - 0.5) * 2 * a, often = (rate, dt) => Math.floor(rate * dt + Math.random()), outward = () => { const a = Math.random() * 6.283, y = rnd(), r = Math.sqrt(Math.max(0, 1 - y * y)); return { x: Math.cos(a) * r, y, z: Math.sin(a) * r }; };

export class Effects {
  constructor(scene, noise, lighting, envs) {
    this.scene = scene; this.lighting = lighting; this.time = 0; this.clock = { value: 0 }; this.kit = { noise, lighting, envs, time: this.clock }; this.world = null; this.models = null; this.hotel = []; this.known = new Map(); this.rinds = new Map(); this.puddles = new Map(); this.warmth = new Map(); this.clear();
    this.fire = new Sprites(900, { ...FLAME, noise, order: 3 }); this.smoke = new Sprites(1300, { ...BILLOW, noise, order: 4 }); this.glint = new Sprites(1200, { ...GLINT, noise, additive: true, order: 6 }); this.air = new Air(noise); this.streams = new Streams(noise); this.rings = new Rings(noise); this.sheets = [this.fire, this.smoke, this.glint, this.air, this.streams, this.rings]; for (const s of this.sheets) scene.add(s.mesh);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.4, 0.55, 0, -0.25, 0.05, 0, 0.6, 0, 0.15, 0], 3)); tri.setIndex([0, 1, 2, 0, 3, 1, 1, 3, 2, 2, 3, 0]); const facets = tri.toNonIndexed(); facets.computeVertexNormals(); this.bits = new THREE.InstancedMesh(facets, lighting.wrap(new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, envMap: envs.inside, side: THREE.DoubleSide })), BITS); this.bits.count = 0; this.bits.frustumCulled = false; this.bits.castShadow = false; this.bits.receiveShadow = true; this.bits.setColorAt(0, c1.set(1, 1, 1)); scene.add(this.bits); this.next = 0;
    this.scars = new Marks(HOLES, noise, lighting, envs); this.holeMesh = this.scars.mesh; this.holeN = -1; scene.add(this.holeMesh); this.glass = new Glass(scene, noise); this.ice = new Ice(scene, this.kit);
  }
  clear() { for (const r of this.ripples ?? []) this.still(r); this.ripples = []; this.crowns = []; this.lumps = []; this.opened = new Set(); this.relit = 0; this.pieces = []; this.puffs = []; this.sparks = []; this.marks = []; this.flashes = []; this.blasts = []; this.trails = []; this.gushes = []; this.blowing = new Map(); this.warmth.clear(); this.glow = new Map(); this.origin = new Map(); this.hearth = new Map(); this.fires = new Map(); this.seats = new Map(); this.bonfires = []; }
  begin(world) { this.world = world; this.clear(); this.glass.reset(); this.ice.clear(); }
  know(models, hotel) { this.models = models; this.hotel = hotel; for (const [type, m] of Object.entries(models.things)) { if (!THINGS[type]) continue; const w = wicks(m, THINGS[type]); tuck(m.geometry, w.hide); this.known.set(type, w); } }
  glaze(mesh) { this.glass.glaze(mesh); }

  warm(room, at) {
    this.spare = dress(pool(this.kit, { id: 0, fluid: 'water', room }), 'water'); const m = this.spare.mesh; m.position.copy(at); m.scale.setScalar(0.01); m.frustumCulled = false; this.scene.add(m); for (const s of this.sheets) s.begin(0); const { x, y, z } = at;
    this.fire.put(x, y, z, 0.01, 1, 0, 1, 0); this.fire.put(x, y, z, 0.01, 1, 0, 1, 1); this.smoke.put(x, y, z, 0.01, 1, 0, 0.5, 0, 0.5, y - 1, 1); this.glint.put(x, y, z, 0.01, 0, 0, 1, 0, 0, 1, 0, 1); this.air.slice({ min: at, max: { x: x + 0.01, y: y + 0.01 } }, z, 0, 1, 1, 0, 1, 0); this.streams.put(at, V(0, 0, 0.1), 0.1, 0.01, 'water', 1, 0); this.rings.put({ x, y, z, yaw: 0, rx: 0.01, rz: 0.01, high: 0.01, flare: 0 }, 0.2, 'water', 1, 0, { x: 0, z: 0 }); for (const s of this.sheets) s.end();
    this.hole(at, FRONT); this.shatter(at, V(), 'glass', 1); this.glass.warm(at); this.ice.warm(room, at);
  }
  cool() { this.scene.remove(this.spare.mesh); this.pieces = []; this.bits.count = 0; this.marks = []; this.holeMesh.count = 0; this.holeN = -1; this.next = 0; this.glass.reset(); this.ice.clear(); for (const s of this.sheets) { s.begin(0); s.end(); } }

  touch(mesh, table, at) {
    const g = mesh.geometry, hit = g.boundsTree.closestPointToPoint(v1.copy(at).applyMatrix4(m1.copy(mesh.matrixWorld).invert()), {}, 0, 0.12); if (!hit) return null; const f = hit.faceIndex * 3, I = g.index, N = g.attributes.normal, n = V(); for (let k = 0; k < 3; k++) n.add(v2.fromBufferAttribute(N, I.getX(f + k)));
    return { on: mesh, gap: hit.distance, surface: table[g.attributes.surf.getX(I.getX(f))][0], normal: n.transformDirection(mesh.matrixWorld) };
  }
  struck(at, view, k) { let best = null; for (const m of view ? view.kept?.get(k) ?? [view.mesh] : this.hotel) { const t = this.touch(m, (view ? this.models.things[view.thing.type] : this.models.hotel[m.name]).surfaces, at); if (t && (!best || t.gap < best.gap)) best = t; } return best ?? (view ? null : { surface: 'snow' }); }
  seat(list, local) { let best = null; v1.setFromMatrixPosition(local); for (const m of list) { if (m.userData.limp) continue; const t = m.geometry.boundsTree.closestPointToPoint(v1, {}, 0, 0.03); if (t && (!best || t.distance < best.gap)) best = { on: m, gap: t.distance }; } return best?.on ?? null; }
  hole(at, normal, glass = false, view = null, part = null, shooter = FRONT) {
    const k = view ? view.parts.indexOf(part) : -1; if (view && away(view, k) || glass && this.glass.gone(at)) return; const hit = glass || !this.models ? null : this.struck(at, view, k), on = hit?.on ?? view?.mesh; if (view?.kept?.has(k) && !(hit?.gap < 0.03)) return; const kind = glass ? 'glass' : hit ? markOf(hit.surface) : 'plaster', n = hit?.normal ?? normal, i = this.holeN = (this.holeN + 1) % HOLES; if (n !== normal && n.dot(normal) < 0) n.negate();
    const { size, point, n: up } = hit?.on ? seat(hit.on, at, n, WIDE[kind], shooter) : { size: WIDE[kind], point: at, n }; o.position.copy(point).addScaledVector(up, 0.005); o.quaternion.setFromUnitVectors(FRONT, up); if (kind !== 'wood') o.rotateZ(Math.random() * 6.283); o.scale.setScalar(size); o.updateMatrix(); this.scars.set(i, o.matrix, kind, Math.random() * 17);
    this.marks[i] = view ? { view, k, on, local: on.matrixWorld.clone().invert().multiply(o.matrix) } : glass ? { pane: V().copy(at) } : null; this.holeMesh.count = Math.max(this.holeMesh.count, i + 1);
    if (this.world && size > 0.045 && ['wood', 'plaster', 'stone', 'ice'].includes(kind)) {
      const room = view?.thing.room ?? this.world.roomAt(v1.copy(point).addScaledVector(up, 0.08)) ?? this.world.roomAt(point);
      if (room) this.shatter(point, { x: 0, y: 0, z: 0 }, kind, 7, 2.2, room.min.y, up);
    }
  }
  shatter(at, half, material, n = 40, push = 1.6, floor = 0, normal = null) {
    const tinted = Array.isArray(material), col = tinted ? material : SHARD[material] ?? SHARD.wood;
    for (let i = 0; i < n; i++) {
      const slot = this.next, p = this.pieces[slot] = fragment(at, half, tinted ? null : material, push, floor, normal);
      this.pose(slot, p);
      this.bits.setColorAt(slot, c1.setRGB(...col).multiplyScalar(0.7 + Math.random() * 0.6));
      this.bits.count = Math.max(this.bits.count, slot + 1); this.next = (slot + 1) % BITS;
    }
    this.bits.instanceColor.needsUpdate = true;
  }
  pose(i, p) { o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, 0, 'YXZ'); o.scale.set(p.sx, p.sy, p.sz); o.updateMatrix(); this.bits.setMatrixAt(i, o.matrix); this.bits.instanceMatrix.needsUpdate = true; }
  bounds(at) { const r = this.world?.roomAt(at); return { room: r, floor: r ? r.min.y : at.y - 0.03, ceil: r && !r.outdoors ? r.max.y : 99 }; }
  waft(p) { this.puffs.push({ vx: 0, vy: 0, vz: 0, rise: 0, drag: 1.5, grow: 1.6, life: 1.6, dense: 0.4, heat: 0, cool: 1, quick: 8, t: 0, seed: Math.random() * 9, spin: Math.random() * 6.283, turn: rnd(0.3), ...p }); }
  dusting(at, kind, r, life, dense = 0.5) { const b = this.bounds(at), n = Math.round(12 + r * 9), drag = 2.4; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(0.3), v = r * Math.sqrt((i + 1) / n) * drag; this.waft({ ...b, kind, x: at.x, y: at.y, z: at.z, vx: Math.sin(a) * v, vy: 0.4 + Math.random() * 1.6, vz: Math.cos(a) * v, drag, rise: -0.05, size: 0.28 + Math.random() * 0.22, grow: 2, life: life * (0.8 + Math.random() * 0.3), dense, quick: 14 }); } }
  puff(at, kind, n = 8, size = 0.4, life = 1.6, rise = 0.5, wide = 0.4) { const b = this.bounds(at); for (let i = 0; i < n; i++) this.waft({ ...b, kind, x: at.x + rnd(wide / 2), y: at.y + rnd(wide / 2), z: at.z + rnd(wide / 2), vx: rnd(wide / 2), vy: rise * (0.4 + Math.random()), vz: rnd(wide / 2), rise: rise * 0.5, size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.8) }); }
  spark(at, n = 24, speed = 4, blue = 0) { const floor = at.floor ?? this.bounds(at).floor; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.6 - 0.3, v = speed * (0.3 + Math.random()); this.sparks.push({ x: at.x, y: at.y, z: at.z, vx: Math.sin(a) * v, vy: e * v, vz: Math.cos(a) * v, t: 0, life: 0.3 + Math.random() * 0.7, kind: blue ? 1 : 0, floor }); } }
  drops(at, floor, n, speed, lit) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.2 + Math.random()); this.sparks.push({ x: at.x, y: at.y, z: at.z, vx: Math.sin(a) * v * 0.6, vy: v * (0.4 + Math.random()), vz: Math.cos(a) * v * 0.6, t: 0, life: 1.4, kind: 2, lit, floor }); } }
  flash(at, power, color, life = 0.35) { this.flashes.push({ x: at.x, y: at.y, z: at.z, power, color, t: 0, life }); }

  blast(at, power, room, steamy = false) {
    const ledge = room?.outdoors && room.min.y > 2, R = 0.55 + Math.sqrt(power) * 0.24, floor = room?.min.y ?? 0, ceil = room && !room.outdoors ? room.max.y : 99, c = { x: at.x, y: Math.max(at.y, floor + 0.45), z: at.z, floor }, b = { room, floor, ceil }, ground = { ...b, kind: room && !room.outdoors ? KIND.dust : KIND.snow };
    this.blasts.push({ ...c, R, power, t: 0, room, steamy });
    for (const p of this.puffs) if (p.kind === KIND.gas && Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < R * 3) p.t = p.life;
    // The long-lived cloud from a ruptured tank is drawn by plume(). This
    // faster layer follows the pressure front, with no combustion of its own.
    for (let i = 0; i < 26; i++) {
      const d = outward(), far = R * Math.cbrt(Math.random()) * 0.95;
      this.waft({
        ...b, ...c, kind: steamy ? KIND.steam : KIND.soot,
        vx: d.x * far * 13, vy: (d.y * 0.7 + 0.3) * far * 13, vz: d.z * far * 13,
        drag: 13, rise: 0.9 + Math.random() * 1.1, size: R * (0.42 + Math.random() * 0.3),
        grow: 1.1, life: steamy ? 0.65 + Math.random() * 0.6 : 1.7 + Math.random() * 1.4,
        dense: steamy ? 0.72 : 0.92, heat: steamy ? 0 : 1.15, cool: 0.38 + Math.random() * 0.5, quick: 60
      });
    }
    if (!steamy) for (let i = 0; i < 18; i++) { const d = outward(), far = R * (0.5 + Math.random() * 0.8); this.waft({ ...b, ...c, kind: KIND.soot, vx: d.x * far * 7, vy: Math.abs(d.y) * far * 6, vz: d.z * far * 7, drag: 7, rise: 0.8 + Math.random() * 0.9, size: R * 0.5, grow: 2.2, life: 3.4 + Math.random() * 2.6, dense: 0.72, heat: 0.35, cool: 0.5, quick: 14, wait: 0.05 + Math.random() * 0.2 }); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + rnd(0.2), v = R * (4.5 + Math.random() * 2.5) * (ledge ? 0.45 : 1); this.waft({ ...ground, x: c.x + Math.sin(a) * 0.4, y: floor + 0.25, z: c.z + Math.cos(a) * 0.4, vx: Math.sin(a) * v, vy: 0.4, vz: Math.cos(a) * v, drag: 3.2, rise: 0.15, size: R * 0.34, grow: 2.6, life: 1.6 + Math.random() * 1.2, dense: 0.72, quick: 30, ...(ledge && { floor: 0, rise: -1.6, drag: 1.8 }) }); }
    if (room && !room.outdoors) for (let i = 0; i < 12; i++) { const front = { x: c.x + rnd(R * 1.4), y: Math.max(floor, 0) + 0.3, z: 0.7 + Math.random() }; this.waft({ ...this.bounds(front), ...front, kind: KIND.snow, vx: rnd(1.4), vy: 1.2, vz: 3 + Math.random() * 3, drag: 2.4, rise: -0.1, size: 0.5, grow: 2.6, life: 1.4 + Math.random(), dense: 0.5, wait: 0.05 + Math.random() * 0.1 }); }
    const push = 4 + Math.sqrt(power) * 0.5, half = { x: 0.3, y: 0.3, z: 0.3 };
    if (steamy) {
      this.drops(c, floor, 72, push, room ? this.shine(room) : NIGHT);
      this.shatter(c, half, 'steel', 16, push, floor);
      return;
    }
    this.spark(c, 90, 8 + Math.sqrt(power) * 0.6);
    for (const p of this.sparks.slice(-90)) p.size = 0.02 + Math.random() * 0.03;
    this.rising(c.x, c.y + R * 0.4, c.z, R * 0.8, 46);
    for (const p of this.sparks.slice(-46)) Object.assign(p, { size: 0.022 + Math.random() * 0.02, vx: rnd(3.5), vy: 1.5 + Math.random() * 4, vz: rnd(2.5), life: 1.4 + Math.random() * 2.2 });
    this.shatter(c, half, 'stone', 24, push, floor);
    this.shatter(c, half, 'wood', 30, push, floor);
  }
  plume(at, litres) {
    const { reach: R, puffs, life } = cloudOf(litres), b = this.bounds(at), r = b.room, inside = r && !r.outdoors, size = R * 1.25, side = size * 0.42, keep = x => inside ? Math.min(r.max.x - side, Math.max(r.min.x + side, x)) : x, tall = Math.max(0.3, Math.min(R * 1.1, b.ceil - b.floor - size * 0.75));
    for (let i = 0; i < puffs; i++) { const a = Math.random() * 6.283, d = R * Math.sqrt((i + 0.5) / puffs), y = b.floor + 0.3 + tall * ((i * 0.618) % 1); this.waft({ ...b, kind: KIND.steam, x: at.x, y: at.y, z: at.z, vx: (keep(at.x + Math.sin(a) * d) - at.x) * 6, vy: (y - at.y) * 6, vz: (Math.min(inside ? r.max.z - 0.4 : 99, at.z + 0.5 + Math.abs(Math.cos(a)) * d) - at.z) * 6, drag: 6, rise: 0.10 + Math.random() * 0.12, size: size * (0.8 + Math.random() * 0.4), grow: 0.35, life: life * (0.8 + Math.random() * 0.5), dense: 1.9, quick: 18, wait: Math.random() * 0.12 }); }
  }
  engulf(at, r) { const b = { room: r, floor: r.min.y, ceil: r.max.y }; for (let i = 0; i < 20; i++) { const x = r.min.x + (r.max.x - r.min.x) * (0.06 + 0.88 * ((i * 0.618) % 1)), y = r.min.y + (r.max.y - r.min.y) * (0.12 + 0.7 * ((i * 0.755) % 1)), z = r.min.z + (r.max.z - r.min.z) * (0.1 + 0.85 * ((i * 0.57) % 1)); this.waft({ ...b, x, y, z, kind: KIND.soot, vx: rnd(1.5), vz: rnd(1.5), rise: 1.4, size: 1.5 + Math.random(), grow: 0.9, life: 1 + Math.random() * 0.6, dense: 0.7, heat: 1.1, cool: 0.34 + Math.random() * 0.3, quick: 30, wait: Math.hypot(x - at.x, y - at.y, z - at.z) / 22 }); } this.flash(at, 500, [1, 0.58, 0.24], 0.7); }
  burst(at, half, name, n = 40) { const j = JET[name], b = this.bounds(at); for (let i = 0; i < n; i++) { const d = outward(), v = 2 + Math.random() * 3.2; this.waft({ ...b, kind: j.kind, x: at.x + d.x * half.x, y: at.y + d.y * half.y, z: at.z + d.z * half.z, vx: d.x * v, vy: Math.abs(d.y) * v * 0.7, vz: d.z * v, drag: 2.6, rise: j.rise * 0.3, size: 0.30 + Math.random() * 0.25, grow: 2.8, life: 1.8 + Math.random() * 1.8, dense: Math.min(0.92, j.dense * 1.15), quick: 24 }); } }

  on(e, world) {
    if (world !== this.world) this.begin(world); const t = e.thing, at = e.at, kind = e.kind, floor = e.room?.min.y ?? 0, half = t?.half ?? { x: 0.1, y: 0.1, z: 0.1 }; if (!at) return; const here = { x: at.x, y: at.y, z: at.z, floor }, lit = e.room ? this.shine(e.room) : NIGHT;
    const mat = e.material ?? (t && e.part && t.parts[e.part]?.material) ?? Object.values(t?.parts ?? {}).find(p => BRITTLE.includes(p.material))?.material;
    if (kind === 'shatter' || kind === 'burst_open' || kind === 'crumples') this.shatter(at, half, mat, Math.min(130, 24 + half.x * half.y * 260 + half.z * 60), 1.7, floor);
    else if (kind === 'crash') { if (e.energy > 120) this.puff({ x: at.x, y: at.y - half.y + 0.1, z: at.z }, dustOf(t) === 'snow' || e.room?.outdoors ? KIND.snow : KIND.dust, 7, 0.4, 1.2, 0.25, half.x * 2 + 0.3); if (e.energy > 600) this.shatter(at, half, mat ?? 'wood', 22, 2, floor); }
    else if (kind === 'explosion') this.blast(at, e.power, e.room, e.cause?.kind === 'pressure_burst');
    else if (kind === 'pressure_burst') this.plume(at, t.def.holds.litres);
    else if (kind === 'flash' && e.fuel) this.engulf(at, e.room);
    else if (ELECTRIC.includes(kind)) { this.spark(here, 38, 4.5, 1); this.flash(here, 22, [0.45, 0.7, 1.4], 0.22); }
    else if (kind === 'eruption') { for (let i = 0; i < 16; i++) this.waft({ ...this.bounds(at), ...here, kind: KIND.soot, vx: rnd(1.6), vy: 3 + Math.random() * 4, vz: rnd(1.6), drag: 3, rise: 1.2, size: 0.45, grow: 2, life: 1.4 + Math.random(), dense: 0.85, heat: 1.15, cool: 0.5 + Math.random() * 0.5, quick: 40, wait: Math.random() * 0.15 }); this.burst(at, half, 'steam', 14); this.spark(here, 50, 6); this.flash(here, 120, [1, 0.6, 0.25], 0.8); }
    else if (kind === 'launch') { this.flash(here, 40, [1, 0.8, 0.5], 0.14); if (e.what === 'itself') { const f = t.def.holds.fluid, name = t.fluid.airborne ? f : 'steam'; if (f !== 'gas') this.burst(at, half, name, f === 'powder' ? 46 : 30); this.trails.push({ thing: t, name, hot: f === 'gas', left: 1.8 }); } else this.puff({ ...here, y: at.y + half.y }, KIND.steam, 7, 0.28, 1.1, 0.5, 0.25); if (e.what === 'rocket') this.spark({ ...here, y: at.y + half.y }, 30, 5); }
    else if (kind === 'bang' || kind === 'guard_fires' || kind === 'flash') { const y = at.y + (kind === 'guard_fires' ? 1.3 : 0); this.flash({ ...here, y }, 40, [1, 0.8, 0.5], 0.14); this.puff({ ...here, y }, KIND.steam, 6, 0.24, 1.2, 0.4, 0.3); }
    else if (kind === 'dusts') t.def.sneezes ? this.dusting(here, KIND.pepper, e.r, e.lasts, 0.9) : this.dusting(here, KIND.dust, e.r, e.lasts);
    else if (kind === 'cloud') { if (e.room) this.origin.set(`${e.room.id} ${e.fluid}`, at.x); this.burst(at, half, e.fluid, 26); }
    else if (kind === 'slide') { if (dustOf(t) === 'snow') { const b = this.bounds(at), wide = t ? half.x : 2; for (let i = 0; i < 26; i++) this.waft({ ...b, floor, kind: KIND.snow, x: at.x + rnd(wide), y: at.y + rnd(0.2), z: at.z + rnd(0.5), vx: rnd(0.6), vy: -0.5 - Math.random(), vz: 0.5 + Math.random(), rise: -0.7, size: 0.5 + Math.random() * 0.6, life: 1.8 + Math.random() * 1.6, dense: 0.5 }); } else this.puff({ ...here, y: at.y - half.y + 0.1 }, KIND.dust, 4, 0.22, 0.9, 0.2, half.x + 0.2); }
    else if (kind === 'ricochet' || kind === 'ping') this.spark(here, 14, 5);
    else if (kind === 'seasoned') { const p = e.cause.at; this.puff({ x: p.x, y: p.y + 0.05, z: p.z + 0.1, floor }, KIND.flour, 10, 0.26, 1.1, 0.3, 0.25); }
    else if (kind === 'flame_out' || kind === 'fire_out') this.puff({ ...here, y: at.y + half.y * 0.6 }, KIND.steam, kind === 'fire_out' ? 16 : 7, kind === 'fire_out' ? 0.4 : 0.10, 2, 0.8, kind === 'fire_out' ? half.x + 0.3 : 0.08);
    else if (kind === 'embers') { this.spark(here, 46, 3.2); this.puff(here, KIND.soot, 6, 0.3, 1.8, 0.8, 0.5); }
    else if (kind === 'tear') this.shatter(at, half, 'fabric', 10, 0.6, floor);
    else if (kind === 'melting' || kind === 'boiling') this.puff({ ...here, y: at.y + half.y }, KIND.steam, 6, 0.3, 2, 0.6, half.x * 1.4);
    else if (kind === 'drenched') { this.drops({ ...here, y: at.y + 0.9 }, floor, 34, 2.4, lit); this.puff({ ...here, y: at.y + 0.8 }, KIND.mist, 5, 0.3, 0.7, 0.2, 0.5); }
    else if (kind === 'spill') { const from = e.cause?.thing; if (from && e.puddle && !['leak', 'drips', 'dunked'].includes(e.cause.kind) && from.pos.y - floor > 0.12) { const p = from.pos, q = e.puddle; this.gushes.push({ x: p.x, y: p.y, z: p.z, half: from.half, fluid: look(q), room: e.room, floor, n: Math.min(34, Math.round(6 + Math.sqrt(q.litres) * 2.2)), t: 0, life: Math.min(1.4, 0.35 + q.litres / 260), seed: Math.random() * 9 }); } }
    else if (kind === 'arcs') { for (let i = 0; i < 9; i++) { const k = i / 8; this.spark({ x: at.x + (e.to.x - at.x) * k + rnd(0.05), y: at.y + (e.to.y - at.y) * k + rnd(0.05), z: at.z + (e.to.z - at.z) * k, floor }, 5, 0.8, 1); } this.flash(here, e.loud > 1 ? 60 : 14, [0.45, 0.7, 1.4], 0.2); }
    else if (kind === 'pistol_fires') { const y = at.y + (t ? half.y : 1.3); this.flash({ ...here, y }, 40, [1, 0.8, 0.5], 0.14); this.puff({ ...here, y }, KIND.steam, 9, 0.35, 1.8, 0.4, 0.3); }
    else if (kind === 'jackpot') this.spark(here, 70, 3.2);
    else if (kind === 'flings') this.shatter({ ...at, y: at.y + half.y }, half, 'ceramic', 60, 4, floor);
    else if (kind === 'frosted') this.puff(here, KIND.mist, 6, 0.4, 2, 0.1, half.x * 2);
    else if (kind === 'pane_breaks') this.smash(e, world);
    else if (kind === 'dunked') this.dunked(e, lit);
  }
  dunked({ thing, who, into: o, fluid, basin: B, room, over }, lit) {
    if (!fluid) return; const t = thing ? { pos: thing.pos, half: thing.half, mass: thing.def.mass } : { pos: who.pos, half: BODY, mass: 75 }, c = crown(t, o, B, fluid, Math.random, over), mid = B.at ?? o.pos, lamps = this.lampsIn(room, [...this.world.things.values()].filter(q => !q.gone)), lamp = toward(lamps, mid), at = { x: c.wall.x, y: c.wall.y, z: c.wall.z }, sticky = THICK.has(fluid);
    for (const a of c.arcs) { a.shine = 0.75 + 0.75 * Math.max(0, a.ox * lamp.x + a.oz * lamp.z); if (sticky && a.over) this.lands(a, o); } this.crowns.push({ ...c, lamp, fluid, room, floor: c.low, t: 0, seed: Math.random() * 7 });
    if (!sticky) this.drops({ ...at, y: at.y + 0.02 }, at.y, Math.round(20 + 60 * c.force), 1.2 + 2.4 * c.force, lit); if (fluid === 'water') this.puff({ ...at, y: at.y + c.wall.high * 0.6 }, KIND.mist, Math.round(1 + 5 * c.force), 0.10 + 0.22 * c.force, 0.7, 0.9 * c.force, 0.5 * c.wall.rx + 0.1); if (fluid === 'oil') this.puff({ ...at, y: at.y + 0.1 }, KIND.steam, 12, 0.22, 1.7, 1.3, 0.25);
    const v = dress(pool(this.kit, { id: o.id, room }), look({ fluid })), deep = B.rim - B.level; v.u.uR.value = v.r = Math.sqrt(B.x * B.z); v.mesh.position.set(mid.x + B.off * Math.sin(o.yaw), (B.at ? c.low : at.y) + 0.006, mid.z + B.off * Math.cos(o.yaw)); v.mesh.scale.set(B.x * 1.08, 1, B.z * 1.08); reflect(v, v.mesh.position, lamps); this.scene.add(v.mesh); this.ripples.push({ v, t: 0, yaw: o.yaw, sway: sticky || B.at ? 0 : c.force * Math.min(0.16, (deep + 0.05) / B.x), cover: v.u.uLook.value.x, shine: v.u.uLook.value.y });
  }
  lands(a, o) {
    const n = 14, P = this.world.physics; let p = { x: a.x, y: a.y, z: a.z }; for (let i = 1; i <= n; i++) { const t = a.T * i / n, q = { x: a.x + a.vx * t, y: a.y + a.vy * t - 4.905 * t * t, z: a.z + a.vz * t }, far = Math.max(1e-4, Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)), hit = P.castRayAndGetNormal({ origin: p, dir: { x: (q.x - p.x) / far, y: (q.y - p.y) / far, z: (q.z - p.z) / far } }, far, true, undefined, undefined, o.collider); if (hit) { a.T *= (i - 1 + hit.timeOfImpact / far) / n; a.flat = hit.normal.y > 0.6; a.on = this.world.byCollider.get(hit.collider.handle) ?? null; a.nx = hit.normal.x; a.nz = hit.normal.z; return; } p = q; } a.flat = true; a.on = null; a.nx = a.nz = 0;
  }
  still(r) { this.scene.remove(r.v.mesh); r.v.mesh.material.dispose(); }
  waves(dt) {
    for (const c of this.crowns) {
      c.t += dt; const lit = this.shine(c.room), sticky = THICK.has(c.fluid); this.rings.put(c.wall, c.t / c.wall.last, c.fluid, lit * 1.15, c.seed, c.lamp);
      c.arcs.forEach((a, i) => { const s = (c.t - a.wait) / a.T; if (s > 0 && s < a.gone) this.streams.put(a, v2.set(a.vx, a.vy, a.vz), a.T, a.thick * Math.min(1, 0.25 + (a.gone === 1 ? 1 : (a.gone - s) * 5)), c.fluid, lit * a.shine, i * 0.7, { from: s, to: Math.min(1, s + trail(a, s)), shape: 'drop' }); if (s < a.gone || a.down) return; a.down = true; if (!a.over || a.gone < 1) return; const x = a.x + a.vx * a.T, z = a.z + a.vz * a.T; if (sticky) this.lumps.push({ x: x + a.nx * 0.01, y: a.y + a.vy * a.T - 4.905 * a.T * a.T + (a.flat ? a.thick * 0.5 : 0), z: z + a.nz * 0.01, r: a.thick, flat: a.flat, on: a.on, was: a.on && { ...a.on.pos }, fluid: c.fluid, room: c.room, t: 0 }); else if (a.thick > 0.012) this.splash(x, c.floor, z, a.thick > 0.03 ? 6 : 2, lit, c.room); });
      c.runs.forEach((a, i) => { const s = (c.t - a.wait) / a.T, tail = (c.t - a.wait - a.span) / a.T; if (s <= 0 || tail >= 1) return; this.streams.put(a, v2.set(a.vx, a.vy, a.vz), a.T, a.thick, c.fluid, lit, i * 0.9, { from: Math.max(0, tail), to: Math.min(1, s), torn: 0.6 }); if (s > 1 && often(9, dt)) this.splash(a.x + a.vx * a.T, c.floor, a.z + a.vz * a.T, 2, lit, c.room); });
    } this.crowns = this.crowns.filter(c => c.t < c.wall.last || c.arcs.some(a => !a.down) || c.runs.some(a => c.t < a.wait + a.span + a.T));
    this.lumps = this.lumps.filter(l => !l.on || !l.on.gone && Math.hypot(l.on.pos.x - l.was.x, l.on.pos.y - l.was.y, l.on.pos.z - l.was.z) < 0.03).slice(-LUMPS); this.lumps.forEach((l, i) => { l.t += dt; const run = l.flat ? 0 : 1 - Math.exp(-l.t * 0.5), long = l.r * (2.5 + 2.5 * run); this.streams.put({ x: l.x, y: l.y - run * l.r, z: l.z }, v2.set(0, -1, 0), long, l.r, l.fluid, this.shine(l.room), i * 0.7, { shape: 'drop' }); });
    for (const r of this.ripples) { r.t += dt; const k = Math.min(1, r.t * 12) * Math.exp(-r.t * 0.9) * Math.max(0, Math.min(1, (3.6 - r.t) / 0.8)); Object.assign(r.v.u.uLook.value, { x: r.cover * 0.6 * Math.min(1, k * 1.6), y: r.shine * Math.min(1, k * 1.6) }); r.v.u.uStir.value = k; r.v.mesh.rotation.set(0, r.yaw, r.sway * k * Math.sin(r.t * 3.5), 'YXZ'); if (r.t >= 3.6) this.still(r); } this.ripples = this.ripples.filter(r => r.t < 3.6);
  }
  glisten(world) { this.relit = 0.4; const things = [...world.things.values()].filter(t => !t.gone); this.glass.light([...this.opened].flatMap(r => this.lampsIn(r, things))); }
  smash(e, world) {
    const terrace = world.rooms.get('terrace');
    const [inside, outside] = [-1, 0.8].map(z => world.roomAt({ x: e.at.x, y: e.at.y, z }) ?? terrace);
    for (const room of [inside, outside]) if (room) this.opened.add(room);
    this.glisten(world);
    const floors = { inside: inside?.min.y ?? 0, outside: outside?.min.y ?? 0, balcony: outside?.balcony ? outside : null, below: terrace?.min.y ?? 0 };
    this.glass.smash(e.pane, e, floors);
    const direction = e.dir < 0 ? -1 : 1;
    this.shatter(e.at, { x: 0.08, y: 0.08, z: 0.01 }, 'glass', 36, 1.6, direction < 0 ? floors.inside : floors.outside, v2.set(0, 0, direction));
    this.marks.forEach((q, i) => { if (q?.pane && this.glass.within(e.pane, q.pane)) { this.holeMesh.setMatrixAt(i, NONE); this.marks[i] = null; this.holeMesh.instanceMatrix.needsUpdate = true; } });
  }

  hearthOf(room) { const f = this.hearth.get(room.id); return f?.power > 0 ? f.x / f.power : (room.min.x + room.max.x) / 2; }
  shine(room) { return Math.min(1.1, (room.outdoors ? NIGHT : 0.06 + 0.52 * this.lighting.level[INDEX[room.id]]) + Math.min(0.5, (this.warmth.get(room.id) ?? 0) / 120)); }
  lamp(room, x, y, z, reach, power, color, core = 0.12) { this.lights.push({ room, x, y, z, reach, power, color, core }); this.glow.set(room.id, (this.glow.get(room.id) ?? 0) + power * (color[0] > 0.8 ? 1 : 0.2)); if (color[0] > 0.8) { const f = this.fires.get(room.id) ?? { x: 0, power: 0 }; f.x += x * power; f.power += power; this.fires.set(room.id, f); } }
  flicker(seed) { const T = this.time; return 0.86 + 0.09 * Math.sin(T * 11 + seed) + 0.07 * Math.sin(T * 17.3 + seed * 2.7) + 0.05 * Math.sin(T * 4.1 + seed * 1.3); }
  rising(x, y, z, wide, n) { for (let i = 0; i < n; i++) this.sparks.push({ x: x + rnd(wide), y, z: z + rnd(0.15), vx: rnd(0.35), vy: 1.1 + Math.random() * 1.6, vz: rnd(0.3), t: 0, life: 0.8 + Math.random() * 1.5, kind: 0, lift: true, floor: -99 }); }
  spot(t, name) { const k = this.known.get(t.type)?.parts[name], p = t.pos, h = t.half; if (!k) return { x: p.x, y: p.y, z: p.z + h.z, dx: 0, dz: 1, wide: 0.05 }; const r = t.body.rotation(); v1.set(k.x, k.y, k.z).applyQuaternion(q1.set(r.x, r.y, r.z, r.w)); return { x: p.x + v1.x, y: p.y + v1.y, z: p.z + v1.z, ...facing(v1, h), wide: Math.min(0.4, k.hx * 0.8) }; }

  burn(t, others, dt) {
    const p = t.pos, h = extent(t), b = t.burning; if (h.y > 0.5 && this.ablaze(t, h, others, dt)) return; const grow = Math.min(1, (b.total - b.left) * 0.3 + 0.12) * Math.min(1, b.left * 0.5 + 0.15), f = blaze(h, { grow, others }), lit = this.shine(t.room), wind = t.room.outdoors ? 0.16 : 0.02, top = p.y + h.y, box = { room: t.room, floor: t.room.min.y, ceil: t.room.outdoors ? 99 : t.room.max.y };
    for (const s of f.sheets) this.fire.put(p.x + s.x, p.y + s.y, p.z + s.z, s.w, s.tall, s.seed + t.id * 0.61, 0.95, 0, 0.75, wind, lit, f.tall * 0.62);
    for (let i = often((4 + f.tall * 3) * grow, dt); i > 0; i--) this.waft({ ...box, kind: KIND.soot, x: p.x + rnd(h.x * 0.8), y: top + f.tall * 0.45, z: p.z + rnd(h.z * 0.6), vx: rnd(0.3) + wind, vy: 1.6, vz: rnd(0.25), rise: 1.1, size: 0.35 + f.tall * 0.22, grow: 2.2, life: 3 + Math.random() * 1.5, dense: 0.42, heat: 0.22, cool: 0.6 });
    this.rising(p.x, top + f.tall * 0.3, p.z, h.x, often((2 + f.tall * 5) * grow, dt)); this.lamp(t.room, p.x, top + 0.35, p.z + 0.25, 7 + f.tall * 1.6, (8 + f.tall * 9) * grow * this.flicker(t.id), [1, 0.46, 0.14], 0.5);
  }
  blazing(p, dt) {
    const at = p.pos, lit = this.shine(p.room), low = p.dead ? 0.3 : 1; for (let i = 0; i < 10; i++) { const a = i * 2.399 + p.id, r = p.dead ? 0.42 : 0.17; this.fire.put(at.x + Math.sin(a) * r, at.y + (0.06 + i / 10 * 1.22) * low, at.z + Math.cos(a) * r * 0.8, 0.30 + (i * 7 % 5) * 0.05, 1.55, (i * 0.37 + p.id * 0.61) % 5, 0.9, 0, 0.5, 0.05, lit); }
    const top = at.y + 1.6 * low; for (let i = often(9, dt); i > 0; i--) this.waft({ room: p.room, floor: p.room.min.y, ceil: p.room.outdoors ? 99 : p.room.max.y, kind: KIND.soot, x: at.x + rnd(0.2), y: top, z: at.z + rnd(0.2), vx: rnd(0.3), vy: 1.5, vz: rnd(0.25), rise: 1.1, size: 0.3, grow: 2, life: 2.2 + Math.random(), dense: 0.4, heat: 0.22, cool: 0.6 }); this.rising(at.x, top, at.z, 0.2, often(7, dt)); this.lamp(p.room, at.x, at.y + 1.1 * low, at.z + 0.35, 7, 13 * this.flicker(p.id), [1, 0.46, 0.14], 0.5);
  }
  seated(t, h) {
    const m = this.models?.things[t.type]; if (!m) return null; const q = t.body.rotation(), gone = new Set(m.parts.flatMap((n, i) => (t.parts[n]?.broken ? [i] : []))), key = [...gone].join(), was = this.seats.get(t.id); if (was && was.key === key && Math.abs(was.q.x * q.x + was.q.y * q.y + was.q.z * q.z + was.q.w * q.w) > 0.9975) return was.set;
    if (!this.rinds.has(t.type)) this.rinds.set(t.type, rind(m, THINGS[t.type])); const set = seats(this.rinds.get(t.type), q, gone, blaze(h).sheets.length); this.seats.set(t.id, { key, q: { x: q.x, y: q.y, z: q.z, w: q.w }, set }); return set;
  }
  ablaze(t, h, others, dt) {
    const s = this.seated(t, h); if (!s) return false; const p = t.pos, b = t.burning, grow = Math.min(1, (b.total - b.left) * 0.36 / Math.max(1.2, s.high) + 0.12), fade = Math.min(1, b.left * 0.4 + 0.1), lit = this.shine(t.room), wind = t.room.outdoors ? 0.16 : 0.02, box = { room: t.room, floor: t.room.min.y, ceil: t.room.outdoors ? 99 : t.room.max.y }, F = tongues(s, { grow, fade, others }), up = p.y + s.y0 + s.high * Math.min(1, grow * 1.3), k = grow * fade, x = p.x + s.x, z = p.z + s.front, high = s.high * (0.35 + 0.65 * k);
    for (const f of F) this.fire.put(p.x + f.x, p.y + f.y, p.z + f.z + 0.03, f.w, f.tall, f.seed + t.id * 0.61, 0.95, 0, 0.75, wind, lit, s.size);
    for (let i = often((4 + s.size * 5) * k, dt); i > 0; i--) this.waft({ ...box, kind: KIND.soot, x: x + rnd(s.wide * 0.35), y: up + s.size * 0.5, z: p.z + rnd(h.z * 0.5), vx: rnd(0.3) + wind, vy: 1.7, vz: rnd(0.25), rise: 1.1, size: 0.4 + s.size * 0.36, grow: 2.3, life: 3.2 + Math.random() * 1.6, dense: 0.46, heat: 0.22, cool: 0.6 });
    this.rising(x, up + s.size * 0.3, p.z, s.wide * 0.4, often((3 + s.size * 6) * k, dt)); this.lamp(t.room, x, p.y + s.y0 + s.high * 0.45, z + 0.7, 8 + s.size * 3, (10 + s.size * 15) * k * this.flicker(t.id), [1, 0.46, 0.14], 0.8); this.bonfires.push({ x, z: p.z + h.z * 0.5, wide: s.wide * 0.5 + 0.2, high: high + s.size * 0.6, power: k * this.flicker(t.id), room: t.room }); return true;
  }
  wick(t, dt) {
    const w = this.known.get(t.type); if (!w || !w.flames.length && !w.stars.length) return; const p = t.pos, r = t.body.rotation(), lit = this.shine(t.room); q1.set(r.x, r.y, r.z, r.w); const place = f => v1.set(f.x, f.y, f.z).applyQuaternion(q1).add(p), blue = t.type === 'gas_hob' ? 2 : 1;
    w.flames.forEach((f, i) => { if (t.parts[f.part].broken) return; place(f); const seed = (i * 1.37 + t.id * 0.61) % 9; if (f.h < 0.16) this.fire.put(v1.x, v1.y, v1.z, f.h * 2.1, 0.85, seed, 1, blue); else { this.fire.put(v1.x, v1.y - 0.03, v1.z - 0.05, f.h * 1.15, 1.55, seed + 3.1, 0.9, 0, 0.35, 0, lit); this.fire.put(v1.x + (i % 2 ? 0.05 : -0.05), v1.y - 0.03, v1.z + 0.03, f.h * 0.85, 1.35, seed, 0.95, 0, 0.2, 0, lit); if (often(0.5, dt)) this.rising(v1.x, v1.y + f.h * 0.6, v1.z, 0.08, 1); } });
    if (w.stars.length && !Object.values(t.parts).some(q => q.role === 'flame' && q.broken)) for (const s of w.stars) { place(s); this.glint.put(v1.x, v1.y, v1.z, 0.16 + Math.random() * 0.08, 0, 4, 0.55 + Math.random() * 0.4, 0); for (let i = often(46, dt); i > 0; i--) { const d = outward(); this.sparks.push({ x: v1.x, y: v1.y, z: v1.z, vx: d.x * 1.5, vy: d.y * 1.5, vz: d.z * 1.5, t: 0, life: 0.1 + Math.random() * 0.2, kind: 0, size: 0.008, floor: -99 }); } }
  }
  vent(t, out, dt) {
    if (out.fluid === 'gas' && (t.burning || this.blasts.length)) return; const a = this.spot(t, out.part), jet = JET[out.fluid], room = this.world.roomAt(a) ?? t.room, floor = room.min.y, lit = this.shine(room); if (t.type === 'fireplace') Object.assign(a, { y: t.pos.y - 0.05, z: t.pos.z + t.half.z, dx: 0, dz: 1, wide: 0.45 });
    if (jet) { this.origin.set(`${t.room.id} ${out.fluid}`, a.x); for (let i = often(30, dt); i > 0; i--) { const v = jet.speed * (0.7 + Math.random() * 0.6); this.waft({ room, floor, ceil: room.outdoors ? 99 : room.max.y, kind: jet.kind, x: a.x + rnd(a.wide), y: a.y, z: a.z, vx: a.dx * v + rnd(0.3), vy: rnd(0.3) + v * 0.12, vz: a.dz * v + rnd(0.2), drag: 2.2, rise: jet.rise, size: 0.12 + Math.random() * 0.08, grow: 5.5, life: jet.life * (0.7 + Math.random() * 0.6), dense: jet.dense, quick: 18 }); } return; }
    const wide = t.type === 'sprinkler', all = streams(t, a), v = Math.hypot(all[0].x, all[0].z), w = wide ? 0.011 : 0.010 + Math.min(0.045, Math.sqrt(t.leak) * 0.014), T = flight(a.y - floor, all[0].y); if (T <= 0) return;
    for (const [i, s] of all.entries()) { v2.set(s.x, s.y, s.z); this.streams.put(a, v2, T, w, look({ fluid: out.fluid, cause: { thing: t } }), lit, i * 0.7 + t.id, { torn: wide ? 1 : 0.8 }); if (often(wide ? 3 : 26, dt)) this.splash(a.x + v2.x * T, floor, a.z + v2.z * T, 2, lit, room); }
    if (out.fluid === 'water') this.scald(room, t.fluidTemp, Math.min(1, t.leak), dt, () => { const k = Math.random() * T; return [a.x + a.dx * v * k, a.y - 4.905 * k * k, a.z + a.dz * v * k]; });
  }
  scald(room, temp, much, dt, at) { const hot = Math.min(1, (temp - 50) / 35) * much; if (hot > 0) for (let i = often(26 * hot, dt); i > 0; i--) { const [x, y, z] = at(); this.waft({ room, floor: room.min.y, ceil: room.outdoors ? 99 : room.max.y, kind: KIND.steam, x, y, z, vx: rnd(0.4), vy: 0.5, vz: rnd(0.4), rise: 0.8, size: 0.16, grow: 4.5, life: 1.4 + Math.random() * 1.2, dense: 0.40 }); } }
  splash(x, floor, z, n, lit, room) { this.drops({ x, y: floor + 0.03, z }, floor, n, 1.5, lit); if (Math.random() < 0.35) this.waft({ room, floor: floor - 0.05, ceil: 99, kind: KIND.mist, x, y: floor + 0.08, z, vy: 0.5, size: 0.12, grow: 1.6, life: 0.4, dense: 0.3 }); for (const v of this.puddles.values()) if (v.room === room && Math.hypot(v.mesh.position.x - x, v.mesh.position.z - z) < v.r + 0.3) v.stir = 1; }
  pour(t) { const p = t.pos, lit = this.shine(t.room); for (const [y0, r0, y1, r1] of TIERS) { const T = flight(y0 - y1, 0.12); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + y0 * 3, s = (r1 - r0) / T; v1.set(p.x + Math.cos(a) * r0, p.y + y0, p.z + Math.sin(a) * r0); this.streams.put(v1, v2.set(Math.cos(a) * s, 0.12, Math.sin(a) * s), T, r1 * 0.36, 'chocolate', lit, i + y0 * 7, { torn: 0 }); } } }
  cannon(t, dt) {
    const d = { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }, r = t.room, at = { x: t.pos.x + d.x * (t.half.z + 0.1), y: this.spot(t, 'fan').y, z: t.pos.z + d.z * (t.half.z + 0.1) }, had = this.blowing.get(t.id) ?? {}, next = {}, n = {}, run = clearRun(at, d, r), life = airborne(run) * (run < BLOWN.reach ? 1 : 1.35), level = this.lighting.level, lit = Math.min(1.1, this.shine(r) + (r.outdoors ? 0.25 * level.reduce((s, v) => s + v, 0) / level.length : 0));
    for (const [k, rate] of Object.entries(gale(t.litres, t.blew))) { const m = metered(rate, dt, had[k]); n[k] = m.n; next[k] = m.carry; } this.blowing.set(t.id, next);
    const ahead = p => (p.x - at.x) * d.x + (p.z - at.z) * d.z, aside = p => (p.x - at.x) * d.z - (p.z - at.z) * d.x, men = this.world.people.filter(p => p.room && !p.gone && (p.room === r || p.room.outdoors && r.outdoors) && Math.abs(p.pos.y - r.min.y) < 1.5).map(p => ({ k: ahead(p.pos) - 0.22, side: aside(p.pos), top: p.pos.y + (p.dead || p.down > 0 ? 0.5 : 1.8) })).filter(m => m.k > 0 && m.k < run && Math.abs(m.side) < 0.9 + m.k * 0.12);
    const throwOut = (k, side, y, v, flat, wide, tall, more) => this.waft({ room: r, floor: r.min.y, ceil: r.outdoors ? 99 : r.max.y, kind: KIND.snow, drag: BLOWN.drag, lit, jet: t.id, from: at, k: -1, yaw: t.yaw, x: at.x + d.z * side * flat + d.x * k, y: at.y + y * tall, z: at.z - d.x * side * flat + d.z * k, vx: d.x * v + d.z * side * v * wide, vy: y * v * 0.05, vz: d.z * v - d.x * side * v * wide, ...more });
    for (let i = 0; i < n.core; i++) throwOut(-BLOWN.speed * Math.random() * dt, rnd(), rnd(), BLOWN.speed, 0.28, 0.05, 0.2, { size: 0.42, grow: 2, life: Math.min(life, 0.13 + Math.random() * 0.07), dense: 0.5, quick: 400 });
    for (let i = 0; i < n.puffs; i++) { const v = BLOWN.speed * (0.85 + Math.random() * 0.15); throwOut(-v * Math.random() * dt, rnd(), rnd(), v, 0.36, 0.06, 0.24, { rise: -0.5, size: 0.48, grow: 3, life: life * (0.85 + Math.random() * 0.15), dense: 0.62, quick: 60 }); }
    for (const p of this.puffs) { if (p.jet !== t.id || p.t >= p.life) continue; const was = p.k, side = aside(p); p.k = ahead(p); const m = men.find(m => strikes(was, p.k, side, p.y, m)); if (!m) continue; const back = m.k - p.k - 0.1, s = side - m.side < 0 ? -1 : 1, f = 1.5 + Math.random() * 3; Object.assign(p, { jet: 0, x: p.x + d.x * back, z: p.z + d.z * back, vx: d.x * 1.2 + d.z * s * f, vy: 0.6 + rnd(2.4), vz: d.z * 1.2 - d.x * s * f, drag: 4.5, rise: -1.2, size: 0.3, grow: 2.4, t: 0, life: 0.3 + Math.random() * 0.35, dense: 0.6, quick: 400 }); for (let i = 0; i < 2; i++) this.sparks.push({ x: p.x, y: p.y, z: p.z, vx: p.vx * (0.6 + Math.random()), vy: 0.5 + Math.random() * 2.5, vz: p.vz * (0.6 + Math.random()), t: 0, life: 0.7, kind: 2, lit: 1, size: 0.018, floor: r.min.y }); }
    const fly = (v, far, more = {}) => { const u = rnd(), h = rnd(0.3), m = men.find(m => Math.abs(u * (0.4 + 0.12 * m.k) - m.side) < 0.3 && at.y + h < m.top); this.sparks.push({ x: at.x + d.z * u * 0.4, y: at.y + h, z: at.z - d.x * u * 0.4, vx: d.x * v + d.z * u * v * 0.12, vy: rnd(0.7) - 0.4, vz: d.z * v - d.x * u * v * 0.12, t: 0, life: Math.min(far, m ? m.k : far) / v, kind: 2, lit: 1, lift: true, size: 0.022, floor: r.min.y, ...more }); };
    for (let i = 0; i < n.streaks; i++) fly(20 + Math.random() * 6, Math.min(run, 1.5 + Math.random() * 3)); for (let i = 0; i < n.flakes; i++) fly(12 + Math.random() * 9, run);
    for (let i = 0; i < n.grains; i++) { const k = Math.random() * Math.min(...men.map(m => m.k), run) * 0.9, u = rnd(0.5 + 0.08 * k), v = 3 + 10 * (1 - k / 11); this.sparks.push({ x: at.x + d.x * k + d.z * u, y: at.y - 0.15 - 0.03 * k, z: at.z + d.z * k - d.x * u, vx: d.x * v, vy: -0.4, vz: d.z * v, t: 0, life: Math.min(0.8, (run - k) / v), kind: 2, lit: 1, size: 0.018, floor: r.min.y }); }
  }
  simmer(t, dt) { const p = t.pos; for (let i = often(7, dt); i > 0; i--) this.waft({ room: t.room, floor: t.room.min.y, ceil: t.room.max.y, kind: KIND.steam, x: p.x + rnd(t.half.x * 0.6), y: p.y + t.half.y, z: p.z + rnd(t.half.z * 0.6), vx: rnd(0.15), vy: 0.7, rise: 0.6, size: 0.18, grow: 3, life: 2, dense: 0.36 }); }

  lampsIn(room, things) {
    const out = []; for (const t of things) { if (t.room !== room && !(room.outdoors && t.room.outdoors)) continue; const p = t.pos, on = t.def.power && !t.dark && this.world.powered(t) && Object.values(t.parts).some(q => q.role === 'light' && !q.broken); if (t.burning) out.push({ x: p.x, y: p.y + t.half.y, z: p.z, power: 1.7, color: [1.5, 0.62, 0.17] }); else if (on) out.push({ x: p.x, y: p.y, z: p.z, power: Math.min(1.6, 0.5 + t.def.power.watts / 300), color: [1.25, 0.88, 0.50] }); else if (t.lit) out.push({ x: p.x, y: p.y + t.half.y * 0.4, z: p.z, power: t.half.x > 0.4 ? 1.3 : 0.5, color: [1.4, 0.66, 0.24] }); } return out;
  }
  pools(world, things, dt) {
    const alive = new Set(), level = this.lighting.level, mean = level.reduce((s, v) => s + v, 0) / level.length; for (const q of world.puddles) {
      alive.add(q.id); const name = look(q); let v = this.puddles.get(q.id); if (v && v.name !== name) dress(v, name); if (!v) { v = dress(pool(this.kit, q), name); this.puddles.set(q.id, v); this.scene.add(v.mesh); } if (q.r > v.r + 0.002) v.stir = Math.max(v.stir, 0.6); v.r = spread(v.r, q.r, dt); place(v, q, q.flight ? 0 : over(q, things));
      v.stir = Math.max(0, v.stir - dt * 0.8); v.u.uR.value = v.r; v.u.uFz.value += ((q.frozen && !SETS.has(q.fluid) ? 1 : 0) - v.u.uFz.value) * Math.min(1, dt * 1.2); v.u.uSnow.value += ((name === 'snow' ? 1 : 0) - v.u.uSnow.value) * Math.min(1, dt * 1.2); v.u.uStir.value = v.stir; const live = q.live && !q.frozen; v.u.uLive.value = live ? 1 : 0; v.u.uGlow.value = mean; if ((v.next -= dt) <= 0) { v.next = 0.3; reflect(v, q.at, this.lampsIn(q.room, things)); }
      if (q.burning) this.lake(q, v, dt); else if (q.fluid === 'water' && !q.frozen) this.scald(q.room, q.temp, Math.min(0.8, v.r * 0.25), dt, () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * v.r * 0.9; return [q.at.x + Math.sin(a) * r, v.floor + 0.05, q.at.z + Math.cos(a) * r]; }); if (live) this.crawl(q, v, dt);
    } for (const [id, v] of this.puddles) if (!alive.has(id)) { v.r -= dt * 0.8; if (v.flight) { v.u.uR.value = Math.max(v.r, 0.01); v.u.uRun.value.z = Math.min(v.u.uRun.value.z, v.r * 7); } else v.mesh.scale.setScalar(Math.max(v.r * EDGE.disc, 0.01)); if (v.r <= 0.02) { this.scene.remove(v.mesh); v.mesh.material.dispose(); this.puddles.delete(id); } }
  }
  lake(q, v, dt) {
    const fade = Math.min(1, q.burning.left * 0.5 + 0.1), H = (0.42 + 0.5 * Math.min(v.r, 2.6)) * fade, n = Math.min(34, Math.round(5 + v.r * v.r * 8)), lit = this.shine(q.room), at = []; for (let i = 0; i < n; i++) { const a = i * 2.399 + q.id, r = Math.sqrt((i + 0.5) / n) * v.r * 0.86; at.push([q.at.x + Math.sin(a) * r, q.at.z + Math.cos(a) * r, (i * 0.53 + q.id) % 5, 0.75 + 0.5 * ((i * 7) % 5) / 4]); } if (v.flight) at.push(...licks(v, q)); at.sort((a, b) => a[1] - b[1]);
    for (const [x, z, seed, k] of at) this.fire.put(x, v.flight ? climb(v.flight, z) : v.floor, z, Math.max(H * 0.62 * k, 0.9 * v.r / Math.sqrt(n)), 1.6, seed, 0.92, 0, 0.7, q.room.outdoors ? 0.16 : 0.02, lit);
    for (let i = often(3 + v.r * 3, dt); i > 0; i--) this.waft({ room: q.room, floor: v.floor, ceil: q.room.outdoors ? 99 : q.room.max.y, kind: KIND.soot, x: q.at.x + rnd(v.r * 0.6), y: v.floor + H, z: q.at.z + rnd(v.r * 0.6), vx: rnd(0.3), vy: 1.6, vz: rnd(0.3), rise: 1.1, size: 0.4 + H * 0.3, grow: 2.2, life: 3 + Math.random() * 1.5, dense: 0.40, heat: 0.22, cool: 0.6 }); this.rising(q.at.x, v.floor + H * 0.5, q.at.z, v.r * 0.7, often(3 + v.r * 5, dt)); this.lamp(q.room, q.at.x, v.floor + 0.6 + H * 0.3, q.at.z, 9, (9 + v.r * 9) * fade * this.flicker(q.id), [1, 0.45, 0.13], 0.5);
  }
  crawl(q, v, dt) {
    const T = this.time, y = v.floor + 0.035; for (let i = 0; i < 6; i++) { const g = T * (0.7 + i * 0.13) + i * 2.1, r = v.r * 0.8 * Math.abs(Math.sin(g * 0.9 + i)), a = g * 1.7 + Math.sin(g * 2.3) * 1.2; if (Math.sin(T * 23 + i * 5) > 0.1) this.glint.put(q.at.x + Math.sin(a) * r, y, q.at.z + Math.cos(a) * r, 0.05, 0.05, 1, 0.8, 0, Math.cos(a) * 1.6, 0.1, -Math.sin(a) * 1.6, 1); }
    if (often(5, dt)) { const a = Math.random() * 6.283, r = Math.random() * v.r * 0.8; this.spark({ x: q.at.x + Math.sin(a) * r, y, z: q.at.z + Math.cos(a) * r, floor: v.floor }, 5, 1.8, 1); } this.lamp(q.room, q.at.x, v.floor + 0.35, q.at.z, 4.5, 3.5 * (0.4 + Math.random()), [0.35, 0.6, 1.5]);
  }
  drip(d, i, dt) {
    const floor = d.room.min.y, T = flight(d.at.y - floor, 0); if (T <= 0) return; const lit = this.shine(d.room), fluid = look({ fluid: d.fluid, cause: d.event }), n = Math.min(9, 2 + Math.round(d.rate * 8));
    for (let k = 0; k < n; k++) { const every = T + 0.35, phase = (this.time + (k * 0.618) % 1 * every + i * 0.37) % every; if (phase < T) this.streams.put({ x: d.at.x + ((k * 0.37) % 1 - 0.5) * 0.35, y: d.at.y, z: d.at.z + ((k * 0.71) % 1 - 0.5) * 0.25 }, v1.set(0, 0, 0), T, 0.006 + (k % 3) * 0.0025, fluid, lit, k, { from: Math.max(0, phase / T * (k % 2 ? 0.93 : 0.84)), to: phase / T, torn: 0 }); else if (phase - dt < T) this.splash(d.at.x + ((k * 0.37) % 1 - 0.5) * 0.35, floor, d.at.z + ((k * 0.71) % 1 - 0.5) * 0.25, 5, lit, d.room); }
  }
  ember(e) {
    if (e.spark) { if (Math.random() < 0.7) this.glint.put(e.at.x + rnd(0.05), e.at.y + rnd(0.05), e.at.z + 0.05, 0.14 + Math.random() * 0.12, 0, 1, 1, 0, 0, 0, 0, 1); return; } if (e.small) { this.glint.put(e.at.x, e.at.y, e.at.z, 0.022, 0, 0, 0.6 * this.flicker(e.left), 0, 0, 0, 0, 0.35); return; }
    const k = Math.min(1, e.left * 0.7), s = e.at.x * 7 + e.at.z; for (let i = 0; i < 7; i++) { const a = i * 2.4 + s, r = e.r * 0.28 * Math.sqrt(i / 7); this.glint.put(e.at.x + Math.sin(a) * r, e.at.y + 0.01 + (i % 3) * 0.02, e.at.z + Math.cos(a) * r, 0.045, 0, 0, 0.55 * k * this.flicker(i * 3 + s), 0, 0, 0, 0, 0.3); } for (let i = 0; i < 3; i++) this.fire.put(e.at.x + (i - 1) * 0.07, e.at.y - 0.02, e.at.z + (i % 2) * 0.05, 0.17 * k + 0.03, 1.7, s + i * 1.7, 0.9, 0, 0.3, 0, 0.3);
  }

  step(world, dt, lights) {
    if (world !== this.world) this.begin(world); this.time += dt; const T = this.clock.value = this.time; this.lights = lights; this.warmth = this.glow; this.glow = new Map(); this.hearth = this.fires; this.fires = new Map(); this.bonfires = []; for (const s of this.sheets) s.begin(T);
    const things = [...world.things.values()].filter(t => !t.gone), alight = new Map(); for (const t of things) if (t.burning) alight.set(t.room, (alight.get(t.room) ?? -1) + 1);
    for (const t of things) { if (t.burning) this.burn(t, alight.get(t.room), dt); if (t.lit) this.wick(t, dt); const out = escape(t); if (out) this.vent(t, out, dt); if (t.type === 'chocolate_fountain' && t.litres > 0 && !t.parts.pump.broken && world.powered(t)) this.pour(t); if (t.boiling && t.litres > 0 && t.fluidTemp > FLUIDS[t.def.holds.fluid].boil) this.simmer(t, dt); if (t.def.blows && t.def.aims && t.blew > 0) this.cannon(t, dt); }
    for (const p of world.people) if (p.alight && !(p.dead && world.time - p.dead.time > 5)) this.blazing(p, dt); this.pools(world, things, dt); this.ice.step(things, dt); if (world.drips) world.drips.forEach((d, i) => this.drip(d, i, dt)); for (const e of world.embers) this.ember(e); for (const r of world.rooms.values()) if (!r.outdoors) this.air.room(r, INDEX[r.id], this.shine(r), Math.min(1, (this.warmth.get(r.id) ?? 0) / 40), { flour: this.origin.get(`${r.id} flour`), gas: this.origin.get(`${r.id} gas`) }, this.hearthOf(r));
    this.after(world, dt); this.drift(dt); this.scatter(dt); this.waves(dt); if (this.opened.size && (this.relit -= dt) <= 0) this.glisten(world); this.glass.step(dt, p => this.shatter(p, { x: 0.05, y: 0, z: 0.05 }, 'glass', 2, 0.9, p.floor)); this.stick();
    for (const f of this.flashes) { f.t += dt; const k = 1 - f.t / f.life; if (k > 0) this.lamp(world.roomAt(f) ?? world.rooms.get('terrace'), f.x, f.y + 0.3, f.z, 16, f.power * k * k, f.color); } this.flashes = this.flashes.filter(f => f.t < f.life); for (const s of this.sheets) s.end();
  }
  after(world, dt) {
    for (const b of this.blasts) {
      // Use the same instant as the particles. A 5x step can be longer
      // than the flash, which otherwise washes out an already cool cloud.
      b.t += dt;
      const t = b.t;
      if (t > 0.03 && t < 0.2) this.glint.put(b.x, b.y, b.z, 2 * (b.R * 0.6 + t * 30), 0, 3, 0.07 * (1 - t / 0.2), 0);
      if (b.steamy) continue;
      if (t < 0.12) this.glint.put(b.x, b.y, b.z, b.R * 3.8, 0, 4, 1.5 * (1 - t / 0.12), 0);
      if (t < 1) this.glint.put(b.x, b.y + b.R * t * 0.6, b.z, b.R * 5, 0, 4, 0.075 * (1 - t) ** 2, 0);
      const k = t < 0.08 ? 1 : 0.6 * Math.exp(-(t - 0.08) * 8) + 0.4 * Math.exp(-(t - 0.08) * 2.4), hot = Math.min(1, t * 9), color = [1, 0.86 - 0.32 * hot, 0.68 - 0.48 * hot], P = (170 + b.power * 3.2) * k; if (b.room) this.lamp(b.room, b.x, b.y + 0.3, b.z, 18, P, color, 0.8); if (!b.room?.outdoors) this.lamp(world.rooms.get('terrace'), b.x, b.y + 0.8, Math.max(b.z, 2.4), 24, P * 1.2, color, 0.8);
    } this.blasts = this.blasts.filter(b => b.t < 1.8);
    for (const r of this.trails) { r.left -= dt; const p = r.thing.pos, j = JET[r.name]; if (r.thing.gone) r.left = 0; const b = this.bounds(p); for (let i = often(60, dt); i > 0; i--) this.waft({ ...b, kind: r.hot ? KIND.soot : j.kind, x: p.x + rnd(0.06), y: p.y + rnd(0.06), z: p.z + rnd(0.06), vx: rnd(0.8), vy: rnd(0.6), vz: rnd(0.8), rise: r.hot ? 0.9 : 0.1, size: 0.20, grow: 3.2, life: 1.1 + Math.random() * 0.8, dense: r.hot ? 0.6 : Math.min(0.9, j.dense * 1.1), heat: r.hot ? 1.1 : 0, cool: 0.35, quick: 30 }); if (r.hot) this.lamp(r.thing.room, p.x, p.y, p.z + 0.2, 8, 22 * this.flicker(1), [1, 0.5, 0.18], 0.4); } this.trails = this.trails.filter(r => r.left > 0);
    let longest; for (const g of this.gushes) { g.t += dt; longest = 0; const lit = this.shine(g.room); for (let i = 0; i < g.n; i++) { const across = (i + 0.5) / g.n * 2 - 1, k = ((i * 0.618 + g.seed) % 1), y = g.y + g.half.y * (i % 4 ? 0.62 - k * 0.14 : 0.2 - k * 0.7), T = flight(y - g.floor, 0); if (T <= 0) continue; longest = Math.max(longest, T); const v = 0.35 + (1 - k) * 0.5 + k * 0.9; this.streams.put({ x: g.x + across * g.half.x, y, z: g.z + g.half.z }, v2.set(across * v * 0.5, 0, v), T, 0.03 + 2.7 * g.half.x / g.n, g.fluid, lit, i + g.seed, { from: Math.max(0, (g.t - g.life) / T), to: Math.min(1, g.t / T), torn: 0.8 }); if (g.t > T && g.t < g.life + T && often(14, dt)) this.splash(g.x + across * (g.half.x + v * 0.5 * T), g.floor, g.z + g.half.z + v * T, 2, lit, g.room); } g.over = g.t > g.life + longest; } this.gushes = this.gushes.filter(g => !g.over);
  }
  drift(frame) {
    for (const p of this.puffs) {
      let dt = frame;
      if (p.wait > 0) {
        if (p.wait >= dt) { p.wait -= dt; continue; }
        dt -= p.wait; p.wait = 0;
      }
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) continue;
      // Integrate drag over the step. At 5x, using just the slowed end
      // velocity loses nearly all of the first burst's outward travel.
      const decay = Math.exp(-dt * p.drag), travel = p.drag ? (1 - decay) / p.drag : dt;
      p.x += p.vx * travel;
      p.y += p.rise * dt + (p.vy - p.rise) * travel;
      p.z += p.vz * travel;
      p.vx *= decay; p.vz *= decay;
      p.vy = p.rise + (p.vy - p.rise) * decay;
      const s = p.size * (1 + p.grow * (1 - Math.exp(-k * 2.6))), high = p.ceil - s * 0.32, low = p.floor + s * 0.10; if (p.y > high) { p.y = Math.max(high, low); p.vx += (p.seed - 4.5) * 0.22 * dt; p.vz += 0.5 * dt; } else if (p.y < low) p.y = low;
      this.smoke.put(p.x, p.y, p.z, s, p.jet ? -Math.min(1 + Math.hypot(p.vx, p.vz) * 0.11, 2 * (Math.hypot(p.x - p.from.x, p.z - p.from.z) + 0.12) / s) : 1, p.seed, Math.min(0.94, p.dense * Math.min(1, p.t * p.quick) * Math.pow(1 - k, 1.25)), p.kind, p.heat ? Math.max(0, p.heat * (1 - p.t / p.cool)) : 0, p.floor, p.lit ?? (p.room ? this.shine(p.room) : NIGHT), p.jet ? p.yaw : p.spin + p.turn * p.t);
    } this.puffs = this.puffs.filter(p => p.t < p.life).slice(-900).sort((a, b) => a.z - b.z);
  }
  scatter(dt) {
    for (const p of this.sparks) { p.t += dt; if (p.t >= p.life) continue; if (p.lift) { p.vx += rnd(2.4) * dt; p.vy += rnd(1.5) * dt; } else p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor + 0.01) { if (p.kind === 2) { p.t = p.life; continue; } p.y = p.floor + 0.01; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; } const k = 1 - p.t / p.life; this.glint.put(p.x, p.y, p.z, p.size ?? (p.kind === 2 ? 0.013 : p.lift ? 0.014 : 0.018), p.kind === 2 ? 0.02 : 0.030, p.kind, p.kind === 2 ? 0.8 : Math.min(1, k * 1.6), 0, p.vx, p.vy, p.vz, p.kind === 2 ? p.lit : k); } this.sparks = this.sparks.filter(p => p.t < p.life).slice(-800);
    if (dt > 0) this.pieces.forEach((p, i) => { if (!p.still) { tumble(p, dt); this.pose(i, p); } });
  }
  stick() { this.marks.forEach((q, i) => { if (!q?.view) return; const held = q.view.kept?.get(q.k), moved = held ? !held.includes(q.on) : q.on !== q.view.mesh; if (moved) q.on = held ? this.seat(held, q.local) : q.view.mesh; const lost = !q.on || !q.view.mesh.visible || away(q.view, q.k); if (q.view.still && !lost && !moved) return; this.holeMesh.setMatrixAt(i, lost ? NONE : m1.multiplyMatrices(q.on.matrixWorld, q.local)); if (lost) this.marks[i] = null; this.holeMesh.instanceMatrix.needsUpdate = true; }); }
}
