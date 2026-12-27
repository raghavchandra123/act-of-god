import RAPIER from '@dimforge/rapier3d-compat';
import { MATERIALS, FLUIDS, ROLLS } from './materials.js';
import { THINGS } from './things.js';
import { ROLES } from './roles.js';
import { stepFields } from './fields.js';
import { Crowd } from './person.js';
import { stepPublic } from './habits-public.js';
import PANES from '../world/panes.json' with { type: 'json' };
import GRIPS from './grips.json' with { type: 'json' };
import { patch } from './falls.js';
import { dodge, roams, singe } from './habits-outside.js';
import { answer } from './held.js';
import { WIDEST, bent, restart, swung } from './swing.js';
import { STEPS, climb, flightAt } from './nav.js';
import { aboard, along, body, chest, head, seated } from './seats.js';

await RAPIER.init();

export const DT = 1 / 60;
const ALL = 0xffffffff, CEILING = 0x0002ffff, HANGING = 0xfffffffd; // A thing on its last hook does not grind against the ceiling it hangs from.
const FIXED = new Set(['ceiling', 'wall', 'roof', 'cable', 'fixed', 'bolted']), FEET = new Set(['floor', 'table', 'held', 'bolted']);
export const DOOR = { half: 0.75, high: 2.45 };
const G = 9.81, BODY = 0.25, PANE_BREAKS = 60, PANE_COSTS = 40, PIERCES = 100, CANOPY_BEARS = 10, OUTWEIGHS = 3, SWINGS = 2, DRUMS = { revolving_door: { r: 1.17, post: 0.1, ring: 0.35 } }, CROOKED = new Set(['hook', 'wire', 'strap']), SWAYS = /chain|cable|rope|hook|hanger/;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const times = (v, k) => ({ x: v.x * k, y: v.y * k, z: v.z * k }), dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), plus = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }), minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const turned = (q, v) => { const t = times(cross(q, v), 2); return plus(plus(v, times(t, q.w)), cross(q, t)); }, unturned = (q, v) => turned({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v);
const upright = yaw => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sorted = (a, b) => (a < b ? [a, b] : [b, a]);
const unit = v => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Thing {
  constructor(world, id, type, body, room, half) {
    this.world = world; this.id = id; this.type = type; this.def = THINGS[type]; this.body = body; this.room = room; this.half = half;
    this.parts = Object.fromEntries(this.def.parts.map(p => [p.name, { ...p, broken: false }]));
    this.temp = room.temp; this.spot = 0; this.wet = 0; this.burning = null; this.burned = 0; this.gone = false; this.cause = null;
    this.on = this.def.power?.on ?? false; this.lit = !!this.def.flame; this.cut = false; this.runaway = false; this.live = null;
    this.litres = this.def.holds?.litres ?? 0; this.fluidTemp = this.def.holds?.temp ?? room.temp; this.leak = 0; this.ice = 1;
    this.yaw = 0; this.open = false; this.jammed = false; this.weak = false; this.joint = null; this.anchor = null; this.blow = null; this.speed = 0; this.rolling = false; this.frozen = false;
    this.turn = null; this.toppled = -9; this.push = 0; this.peak = 0; this.reach = Math.hypot(half.x, half.y, half.z);
  }
  get pos() { return this.body.translation(); }
  get fixed() { return this.body.isFixed(); }
  get skin() { return this.temp + this.spot; }
  cool(to, share) { this.temp += (to - this.temp) * share; this.spot *= 1 - share; }
  quench(to) { this.temp = Math.min(this.temp, to); this.spot = 0; }
  get fluid() { return this.def.holds ? FLUIDS[this.def.holds.fluid] : null; }
  materials() { return Object.values(this.parts).map(p => [p, MATERIALS[p.material]]).filter(([p, m]) => !(p.broken && m.shards)).map(([, m]) => m); }
  supports() { return Object.values(this.parts).filter(p => p.role === 'support' && !p.broken); }
  has(role) { return Object.values(this.parts).some(p => p.role === role && !p.broken); }
  nearest(p) { const c = this.pos, h = this.half, q = this.turn, d = q ? unturned(q, minus(p, c)) : minus(p, c), e = { x: clamp(d.x, -h.x, h.x), y: clamp(d.y, -h.y, h.y), z: clamp(d.z, -h.z, h.z) }; return plus(c, q ? turned(q, e) : e); }
  gap(p) { if (this.turn) return dist(this.nearest(p), p); const c = this.pos, h = this.half; let x = p.x - c.x, z = p.z - c.z; if (this.yaw) { const k = Math.cos(this.yaw), s = Math.sin(this.yaw); [x, z] = [x * k - z * s, x * s + z * k]; } return Math.hypot(Math.max(Math.abs(x) - h.x, 0), Math.max(Math.abs(p.y - c.y) - h.y, 0), Math.max(Math.abs(z) - h.z, 0)); }
  // Where a support holds this thing on the ceiling or the wall, as the model has it.
  grip(name) { const [x, y, z] = GRIPS[this.type][name]; return plus(this.pos, turned(this.turn ?? upright(this.yaw), { x, y, z })); }
  get up() { return this.turn ? 1 - 2 * (this.turn.x ** 2 + this.turn.z ** 2) : 1; }
  face(yaw) { this.yaw = yaw; this.turn = upright(yaw); this.body.setRotation(this.turn, true); }
  spin(w) { const a = this.turn ? unturned(this.turn, w) : w, h = this.half; return ((h.y ** 2 + h.z ** 2) * a.x ** 2 + (h.x ** 2 + h.z ** 2) * a.y ** 2 + (h.x ** 2 + h.y ** 2) * a.z ** 2) / 3; }
  pace(v, w) { return Math.sqrt(dot(v, v) + this.spin(w)); }
}

// Something light gives way to whatever falls or tips onto it: pushed aside, or else crushed.
// Rooms in groups whose flat floors touch at the same height.
function level(rooms) {
  const beside = (a, b) => { const x = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x), z = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z); return !a.slope && !b.slope && Math.abs(a.min.y - b.min.y) < 0.001 && Math.min(x, z) > -0.001 && Math.max(x, z) > 0.01; };
  const groups = []; for (const r of rooms) { const met = groups.filter(g => g.some(o => beside(o, r))); for (const g of met) groups.splice(groups.indexOf(g), 1); groups.push([...met.flat(), r]); } return groups;
}
// The share of its speed that a thing keeps when it breaks n panes at once.
export const keeps = (mass, v, n) => Math.sqrt(Math.max(0.2, 1 - PANE_COSTS * n / (0.5 * mass * v ** 2)));
export const yields = (o, t) => !o.fixed && o.def.mass * OUTWEIGHS < t.def.mass && !o.def.frees && !o.def.animals && !o.def.beast && !roams(o);

export class World {
  constructor({ seed = 1 } = {}) {
    this.random = rng(seed); this.time = 0; this.ticks = 0; this.nextId = 1;
    this.physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.physics.timestep = DT;
    this.rooms = new Map(); this.links = []; this.things = new Map(); this.byCollider = new Map(); this.people = [];
    this.puddles = []; this.embers = []; this.timers = []; this.events = []; this.circuits = new Map(); this.animals = []; this.rides = []; this.kit = {}; this.later = []; this.wires = []; this.flights = []; this.alarm = null; this.crowd = new Crowd(this); this.looks = []; this.listeners = [e => this.crowd.hear(e), e => answer(this, e)];
    this.unbuilt = false; this.shell = []; this.built = { boxes: [], panes: [] }; this.walls = new Set(); this.byPane = new Map(); this.draughts = []; this.thrown = new Map(); this.moving = new Map(); this.swaying = new Map(); this.tipping = new Map();
  }

  addRoom({ id, name = id, min, max, outdoors = false, temp = outdoors ? -8 : 20, circuit = id, slope = 0, solids = [] }) {
    const room = { id, name, min, max, outdoors, temp, circuit, slope, solids, air: { gas: 0, flour: 0, smoke: 0, steam: 0, powder: 0, coolant: 0, monoxide: 0, fumes: 0 }, lamps: 0, volume: (max.x - min.x) * (max.y - min.y) * (max.z - min.z) };
    this.rooms.set(id, room);
    if (!this.circuits.has(circuit)) this.circuits.set(circuit, { on: true, fused: true, trip: null });
    this.unbuilt = true; return room;
  }

  link(a, b, at, { open = true, width = 1.2 } = {}) { const l = { a: this.rooms.get(a), b: this.rooms.get(b), at, open, width }; this.links.push(l); this.unbuilt = true; return l; }

  get boxes() { if (this.unbuilt) this.raise(); return this.built.boxes; }
  get panes() { if (this.unbuilt) this.raise(); return this.built.panes; }

  // Built on the first step or the first question, when every room and doorway is known.
  raise() {
    this.unbuilt = false; for (const c of this.shell) this.physics.removeCollider(c, false); this.shell = []; this.built = { boxes: [], panes: [] }; this.walls.clear(); this.byPane.clear(); const rooms = [...this.rooms.values()];
    const met = (r, [x0, x1, y0, y1, z0, z1]) => rooms.filter(o => o !== r && o.min.x < x1 - 0.05 && o.max.x > x0 + 0.05 && o.min.y < y1 - 0.05 && o.max.y > y0 + 0.05 && o.min.z < z1 - 0.05 && o.max.z > z0 + 0.05);
    const over = r => met(r, [r.min.x, r.max.x, r.min.y - 1, r.min.y, r.min.z, r.max.z]).length > 0, slab = ({ min: a, max: b }, over) => [a.x, b.x, a.y - (over ? 0.2 : 0.8), a.y, a.z, b.z]; for (const g of level(rooms)) g.length > 1 ? this.floor(g.map(r => slab(r, over(r)))) : this.block(slab(g[0], over(g[0])), g[0].slope);
    for (const r of rooms) {
      const { min: a, max: b } = r; for (const s of r.solids) this.block(s);
      if (r.outdoors) { if (!over(r)) for (const [axis, at, out] of [['x', a.x, -1], ['x', b.x, 1], ['z', a.z, -1], ['z', b.z, 1]]) this.bank(r, axis, at, out, met); continue; }
      this.block([a.x, b.x, b.y, b.y + 0.15, a.z, b.z]).setCollisionGroups(CEILING); const front = PANES.map((p, i) => [p, i]).filter(([p]) => Math.abs(b.z) < 0.01 && p[0] > a.x - 0.2 && p[1] < b.x + 0.2 && p[2] > a.y - 0.2 && p[3] < b.y + 0.2);
      this.wall(r, 'x', a.x, -1, met); this.wall(r, 'x', b.x, 1, met); this.wall(r, 'z', a.z, -1, met); if (front.length) for (const [p, i] of front) this.glaze(r, p, i); else this.wall(r, 'z', b.z, 1, met);
    }
    for (const l of this.links) if (l.end?.top) this.flight(l);
  }

  collider([x0, x1, y0, y1, z0, z1], slope = 0) { return this.physics.createCollider(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).setRotation({ x: 0, y: 0, z: Math.sin(-slope / 2), w: Math.cos(slope / 2) }).setFriction(0.8)); }
  // Floors that lie level side by side are one body, so nothing that slides catches on the cut between them.
  floor(slabs) {
    const cuts = (i, j) => [...new Set(slabs.flatMap(b => [b[i], b[j]]))].sort((p, q) => p - q), xs = cuts(0, 1), zs = cuts(4, 5), top = slabs[0][3], low = Math.max(...slabs.map(b => b[2])), V = [], I = [], known = new Map();
    const inside = (i, j) => { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; return slabs.some(b => x > b[0] && x < b[1] && z > b[4] && z < b[5]); };
    const at = (i, j, y) => { const k = `${i} ${j} ${y}`; if (!known.has(k)) { known.set(k, V.length / 3); V.push(xs[i], y, zs[j]); } return known.get(k); }, quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      if (!inside(i, j)) continue; quad(at(i, j, top), at(i, j + 1, top), at(i + 1, j + 1, top), at(i + 1, j, top)); quad(at(i, j, low), at(i + 1, j, low), at(i + 1, j + 1, low), at(i, j + 1, low));
      for (const [di, dj, a, b] of [[-1, 0, [i, j], [i, j + 1]], [1, 0, [i + 1, j + 1], [i + 1, j]], [0, -1, [i + 1, j], [i, j]], [0, 1, [i, j + 1], [i + 1, j + 1]]]) if (!inside(i + di, j + dj)) quad(at(...a, low), at(...b, low), at(...b, top), at(...a, top));
    }
    const c = this.physics.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(V), new Uint32Array(I), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0.8)); this.shell.push(c); this.boxes.push(...slabs); this.walls.add(c.handle);
  }
  block(box, slope) { const c = this.collider(box, slope); this.shell.push(c); this.boxes.push(box); this.walls.add(c.handle); return c; }

  wall(r, axis, at, out, met) {
    const run = axis === 'x' ? 'z' : 'x', a = r.min[run], b = r.max[run], box = (p, q, lo, hi, d) => { const s = sorted(at, at + out * d); return axis === 'x' ? [...s, lo, hi, p, q] : [p, q, lo, hi, ...s]; }, thick = met(r, box(a, b, r.min.y, r.max.y, 0.3)).length ? 0.06 : 0.3;
    const doors = this.links.filter(l => l.a === r || l.b === r).flatMap(l => [l.at, l.end]).filter(p => p && Math.abs(p[axis] - at) < 0.12 && p.y > r.min.y - 0.1 && p.y < r.max.y).sort((p, q) => p.y - q.y), cuts = [a, b, ...doors.flatMap(p => [p[run] - DOOR.half, p[run] + DOOR.half])].map(v => clamp(v, a, b)).sort((p, q) => p - q);
    for (let i = 1; i < cuts.length; i++) {
      const p = cuts[i - 1], q = cuts[i]; if (q - p < 0.01) continue; let y = r.min.y;
      for (const d of doors) if (Math.abs(d[run] - (p + q) / 2) < DOOR.half) { if (d.y - y > 0.01) this.block(box(p, q, y, d.y, thick)); y = d.y + DOOR.high; }
      if (r.max.y - y > 0.01) this.block(box(p, q, y, r.max.y, thick));
    }
  }

  bank(r, axis, at, out, met) {
    const run = axis === 'x' ? 'z' : 'x', a = r.min[run], b = r.max[run], y = r.min.y, box = (p, q) => { const s = sorted(at, at + out); return axis === 'x' ? [...s, y - 0.8, y + 1.2, p, q] : [p, q, y - 0.8, y + 1.2, ...s]; }, cuts = [a, b, ...met(r, box(a, b)).flatMap(o => [o.min[run], o.max[run]])].map(v => clamp(v, a, b)).sort((p, q) => p - q);
    for (let i = 1; i < cuts.length; i++) if (cuts[i] - cuts[i - 1] > 0.11 && !met(r, box(cuts[i - 1], cuts[i])).length) this.block(box(cuts[i - 1], cuts[i]));
  }

  glaze(room, [x0, x1, y0, y1], index) {
    const { min: a, max: b } = room, c = this.collider([Math.max(x0 - 0.08, a.x), Math.min(x1 + 0.08, b.x), y0 - a.y > 0.5 ? y0 : a.y, b.y, b.z - 0.02, b.z + 0.04]), pane = { index, room, collider: c, x0, x1, y0, y1, z: b.z, broken: null };
    c.setRestitution(0.4); this.shell.push(c); this.byPane.set(c.handle, pane); this.panes.push(pane);
  }

  flight({ a, b, at, end }) {
    const way = Math.sign(end.z - at.z), top = end.top, dz = (top - at.z) / STEPS, dy = (end.y - at.y) / STEPS, x0 = at.x - 0.72, x1 = at.x + 0.72, below = a.min.y < b.min.y ? a : b;
    for (let i = 0; i < STEPS; i++) this.block([x0, x1, at.y + dy * i - 0.07, at.y + dy * (i + 1), ...sorted(at.z + dz * i, at.z + dz * (i + 1))]);
    if (below.max.y > end.y + 1) this.block([Math.min(x0, end.x), Math.max(x1, end.x), end.y - 0.2, end.y, ...sorted(top, end.z + way * 0.7)]);
  }

  addWall(center, half) { return this.physics.createCollider(RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z)); }

  roomAt(p) {
    let best = null, near = 0.6; for (const r of this.rooms.values()) { if (p.x < r.min.x || p.x > r.max.x || p.z < r.min.z || p.z > r.max.z) continue; const off = Math.max(r.min.y - 0.1 - p.y, p.y - r.max.y, 0); if (off < near || off === near && (!best || r.min.y > best.min.y)) { best = r; near = off; } }
    return best;
  }

  add(type, base, { yaw = 0, room = null, on = null } = {}) {
    const def = THINGS[type]; if (!def) throw new Error(`Unknown thing ${type}`);
    const half = { x: def.size[0] / 2, y: def.size[1] / 2, z: def.size[2] / 2 }, at = { x: base.x, y: base.y + half.y, z: base.z };
    const where = room ? this.rooms.get(room) : this.roomAt(at); if (!where) throw new Error(`${type} is not inside any room`);
    const desc = (FIXED.has(def.mount) ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()).setLinearDamping(0.15).setAngularDamping(0.4).setCcdEnabled(true);
    const body = this.physics.createRigidBody(desc.setTranslation(at.x, at.y, at.z).setRotation(upright(yaw)));
    const drum = DRUMS[type], collider = this.physics.createCollider((drum ? RAPIER.ColliderDesc.cylinder(half.y, drum.r) : RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)).setMass(def.mass).setFriction(0.7).setRestitution(0.1), body);
    const thing = new Thing(this, this.nextId++, type, body, where, half); thing.berth = at.y; thing.yaw = yaw; if (yaw) thing.turn = upright(yaw); thing.collider = collider; if (on !== null) thing.on = on;
    this.things.set(thing.id, thing); this.byCollider.set(collider.handle, thing); return thing;
  }

  emit(kind, { thing = null, at = thing?.pos, room = thing?.room ?? (at && this.roomAt(at)), loud = 0, cause = null, ...rest } = {}) {
    const e = { id: this.nextId++, kind, time: this.time, thing, at: at && { x: at.x, y: at.y, z: at.z }, room, loud, cause, ...rest };
    this.events.push(e); if (loud > 0) this.noise(e); for (const f of this.listeners) f(e); return e;
  }

  noise(e) {
    if (e.loud >= 0.5) for (const t of this.things.values()) if (t.type === 'sleigh' && !t.gone && !t.spooked && (e.thing === t || e.loud >= 1.2 && t.gap(e.at) < 9)) t.spooked = e;
    if (e.loud < 1.4) return;
    for (const t of this.near(e.at, e.kind === 'thunderclap' ? Infinity : 14 * e.loud, t => t.def.slides && t.def.mount === 'roof' && t.fixed)) this.after(0.6, () => { if (t.fixed) this.release(t, e, 'slide'); });
  }

  after(seconds, run) { this.timers.push({ at: this.time + seconds, run }); }
  near(p, r, ok = () => true) { return [...this.things.values()].filter(t => !t.gone && t.gap(p) <= r && ok(t)); }

  shoot(thing, partName, dir = { x: 0, y: 0, z: -1 }, cause = null, at = null, bounces = false) {
    const part = thing.parts[partName], d = unit(dir), shot = this.emit('shot', { thing, part: partName, cause, at: at ?? thing.pos, dir: d });
    if (thing.gone || !part) return shot;
    this.breakPart(thing, part, { dir: d, cause: shot, how: 'bullet', bounces }); return shot;
  }

  shootPerson(person, zone = 'body', cause = null) { const shot = this.emit('shot', { at: person.pos, who: person, part: zone, cause }); person.shot(zone, shot); return shot; }

  breakPart(thing, part, ctx) {
    if (part.broken && part.role !== 'body' && part.role !== 'chime') { this.emit('ping', { thing, loud: 0.3 + MATERIALS[part.material].loud * 0.4, cause: ctx.cause }); return; }
    ROLES[part.role](this, thing, part, ctx);
  }

  push(thing, dir, speed, cause, high = false) {
    if (thing.gone) return false;
    if (thing.fixed) { this.jolt(thing, dir, speed, cause); return false; }
    const d = unit(dir), m = thing.def.mass * speed, p = thing.pos, at = { x: p.x, y: p.y + (high ? thing.half.y * 0.95 : 0), z: p.z };
    thing.cause = cause; thing.body.applyImpulseAtPoint({ x: d.x * m, y: d.y * m, z: d.z * m }, at, true); return true;
  }

  // How far above its top edge the hook is that a thing swings from. A curtain, a lift, and what hangs under the open sky turn about their own top edge.
  rope(t) { return t.def.mount !== 'ceiling' || t.def.drapes || t.def.sways || t.room.outdoors ? 0 : Math.max(0, t.room.max.y - (this.swaying.get(t)?.home ?? t.pos).y - t.half.y); }
  long(t) { return t.half.y + (this.rope(t) || 1.2); }

  // What hangs flat on one hook is left crooked; what hangs on a chain or a cable sways and comes to rest upright.
  jolt(thing, dir, speed, cause, most = 0.2) {
    const { mount, mass } = thing.def, hooks = thing.supports().map(p => p.name), n = Math.hypot(dir.x, dir.z);
    if (mount === 'wall' && hooks.length === 1 && CROOKED.has(hooks[0]) && mass < 30 && !thing.askew) { thing.askew = true; this.emit('askew', { thing, loud: 0.15, cause }); }
    if ((mount === 'ceiling' || mount === 'cable') && n && hooks.some(h => SWAYS.test(h))) this.swing(thing, dir.x / n, dir.z / n, clamp(speed / Math.sqrt(G * this.long(thing)), 0.015, most));
  }

  // A push in the middle of a swing adds to it.
  swing(t, x, z, by) {
    const s = this.swaying.get(t) ?? { home: { ...t.pos }, rope: this.rope(t), hooks: t.supports().length > 1 ? t.supports().map(p => ({ part: p.name, at: { ...t.grip(p.name), y: t.room.max.y } })) : [], rate: Math.sqrt(G / this.long(t)), a: { x: 0, z: 0 }, b: { x: 0, z: 0 }, from: this.time };
    restart(s, this.time, bent(s, this.time)); s.b.x += x * by; s.b.z += z * by; const room = Math.sqrt(Math.max(0, WIDEST ** 2 - s.a.x ** 2 - s.a.z ** 2)), k = Math.min(1, room / (Math.hypot(s.b.x, s.b.z) || 1)); s.b.x *= k; s.b.z *= k; this.swaying.set(t, s);
  }

  sway() {
    for (const [t, s] of this.swaying) {
      if (t.gone || !t.fixed) { this.swaying.delete(t); continue; } const m = bent(s, this.time); if (m.left < 0.002) { this.calm(t); continue; } const q = swung(t, m.a, s.home, s.rope);
      if (s.rope) { const { min, max } = t.room; let hit = false; for (const k of ['x', 'z']) { const wide = Math.abs(turned(q.turn, { x: t.half.x, y: 0, z: 0 })[k]) + Math.abs(turned(q.turn, { x: 0, y: t.half.y, z: 0 })[k]) + Math.abs(turned(q.turn, { x: 0, y: 0, z: t.half.z })[k]); if (q.pos[k] + wide > max[k] && m.v[k] > 0 || q.pos[k] - wide < min[k] && m.v[k] < 0) { m.v[k] *= -0.3; hit = true; } } if (hit) restart(s, this.time, m); }
      t.turn = q.turn; t.body.setRotation(q.turn, false); if (t.def.mount === 'ceiling') t.body.setTranslation(q.pos, false);
    }
  }

  // Where a hanging thing is on its swing a moment from now, and how fast: it takes that along when the rope goes.
  motion(t, ahead = 0) {
    const s = this.swaying.get(t); if (s?.rope) { const m = bent(s, this.time + ahead), { pos } = swung(t, m.a, s.home, s.rope), w = { x: -m.v.z, y: 0, z: m.v.x }; return { pos, w, v: cross(w, minus(pos, { ...s.home, y: s.home.y + t.half.y + s.rope })) }; }
    if (!t.joint) return null; const v = t.body.linvel(), pin = t.joint.body2().translation(), r = minus(t.pos, pin), k = r.y < -0.1 ? G / r.y : 0; if (Math.hypot(v.x, v.y, v.z, r.x, r.z) < 0.1) return null; return { pos: plus(t.pos, times(v, ahead)), w: t.body.angvel(), v: plus(v, { x: r.x * k * ahead, y: 0, z: r.z * k * ahead }) };
  }

  calm(thing) { const s = this.swaying.get(thing); if (!s) return; this.swaying.delete(thing); thing.turn = thing.yaw ? upright(thing.yaw) : null; thing.body.setRotation(upright(thing.yaw), false); if (thing.def.mount === 'ceiling') thing.body.setTranslation(s.home, false); }

  // Rapier keeps the old friction on contacts that already exist, so the collider has to be replaced.
  roll(thing) {
    if (thing.gone) return; const h = thing.half; thing.rolling = true; this.byCollider.delete(thing.collider.handle); this.physics.removeCollider(thing.collider, true);
    thing.collider = this.physics.createCollider(RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z).setMass(thing.def.mass).setFriction(ROLLS.grip).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0.2), thing.body);
    this.byCollider.set(thing.collider.handle, thing); thing.body.recomputeMassPropertiesFromColliders(); thing.body.setLinearDamping(ROLLS.drag);
  }

  // Lying on its side it no longer rolls.
  settle(thing) {
    if (thing.gone) return; const h = thing.half; thing.rolling = false; this.byCollider.delete(thing.collider.handle); this.physics.removeCollider(thing.collider, true);
    thing.collider = this.physics.createCollider(RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z).setMass(thing.def.mass).setFriction(0.7).setRestitution(0.1), thing.body); this.byCollider.set(thing.collider.handle, thing); thing.body.recomputeMassPropertiesFromColliders(); thing.body.setLinearDamping(0.15);
  }

  top(thing) { return thing.pos.y + thing.half.y - (thing.sunk ?? 0); }

  // Its top comes down by so much, or goes up again, with whatever lies on it.
  sink(thing, by) {
    const h = thing.half, was = thing.sunk ?? 0; if (thing.gone || was === by) return; const on = this.near(thing.pos, 0.1, o => o !== thing && !o.fixed && o.pos.y > this.top(thing) - 0.1 && this.touching(thing).some(({ c }) => c.handle === o.collider.handle)); thing.sunk = by;
    this.byCollider.delete(thing.collider.handle); this.physics.removeCollider(thing.collider, true); thing.collider = this.physics.createCollider(RAPIER.ColliderDesc.cuboid(h.x, h.y - by / 2, h.z).setTranslation(0, -by / 2, 0).setMass(thing.def.mass).setFriction(0.7).setRestitution(0.1), thing.body); this.byCollider.set(thing.collider.handle, thing); thing.body.recomputeMassPropertiesFromColliders();
    for (const o of on) { if (by < was) o.body.setTranslation({ x: o.pos.x, y: o.pos.y + was - by, z: o.pos.z }, true); else o.body.wakeUp(); }
  }

  release(thing, cause, kind = 'fall') {
    if (thing.gone) return cause; if (roams(thing)) return dodge(this, thing, { x: 0, z: 1 }, cause); const go = this.leave(thing), hung = (thing.fixed || thing.joint) && thing.def.mount, still = thing.fixed; thing.cause = cause;
    if (thing.joint) { this.physics.removeImpulseJoint(thing.joint, true); thing.joint = null; this.after(0.3, () => { if (!thing.gone) thing.collider.setCollisionGroups(ALL); }); }
    if (thing.fixed) thing.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); if (go?.v) this.keepGoing(thing, go);
    if (hung === 'cable' && still && !thing.room.outdoors) { thing.body.lockRotations(true, true); thing.body.setEnabledTranslations(false, true, false, true); }
    if (kind === 'slide' && hung === 'roof') this.shed(thing); else if (hung === 'wall') this.tip(thing); else if (thing.def.guards_drop && still) this.swingOut(thing); else if (hung === 'ceiling' && still) this.tilt(thing);
    return (thing.cause = this.emit(kind, { thing, loud: 0.2, cause, ...(go?.by ? { also: [go.by] } : {}) }));
  }

  leave(t) { const s = this.swaying.get(t), go = s?.rope ? { ...this.motion(t), by: s.by } : t.joint ? { by: this.web(t.cause).find(e => e.kind === 'swings') } : null; if (s?.rope) this.swaying.delete(t); else this.calm(t); return go; }
  keepGoing(t, { v, w }) { t.body.setLinvel(v, true); t.body.setAngvel(w, true); }

  // Snow leaves the roof without friction and grips again when it lands.
  shed(thing) {
    const c = thing.collider, grip = (f, rule) => { c.setFriction(f); c.setFrictionCombineRule(RAPIER.CoefficientCombineRule[rule]); }; grip(0, 'Min'); thing.shed = true; thing.blow = null; thing.body.setLinvel({ x: 0, y: -1.5, z: 1.1 }, true); this.after(1, () => { if (!thing.gone && thing.collider === c) grip(0.7, 'Average'); });
  }

  // Off the wall: the foot stays where it was and the top comes forward, so it lands a step in front, and a tall one falls on its face. What hangs above people's heads comes down on whoever is under it.
  tip(thing) {
    const h = thing.half, u = thing.turn ? unturned(thing.turn, { x: 0, y: 1, z: 0 }) : { x: 0, y: 1, z: 0 }, high = Math.abs(u.x) * h.x + Math.abs(u.y) * h.y + Math.abs(u.z) * h.z, drop = Math.max(thing.pos.y - high - thing.room.min.y, 0.3), over = drop > 1.9 ? 0.25 / Math.sqrt(2 * (drop - 1.6) / G) : Infinity, w = Math.min(1.3 / Math.sqrt(2 * drop / G), 1.3 / high, over / high), out = Math.min(w * high + 0.4 * Math.max(0, 1 - high), over), s = Math.sin(thing.yaw), c = Math.cos(thing.yaw);
    thing.body.setAngvel(plus(thing.body.angvel(), { x: w * c, y: 0, z: -w * s }), true); thing.body.setLinvel(plus(thing.body.linvel(), { x: s * out, y: -w * h.z, z: c * out }), true);
  }

  // A railing goes over outwards, away from the middle of its balcony, and its foot leaves the edge last.
  swingOut(thing) {
    const { min, max } = thing.room, h = thing.half, s = Math.sin(thing.yaw), c = Math.cos(thing.yaw), out = Math.sign((2 * thing.pos.x - min.x - max.x) * s + (2 * thing.pos.z - min.z - max.z) * c) || 1, d = { x: s * out, z: c * out }, v = thing.body.linvel(), w = thing.body.angvel();
    thing.body.setLinvel(plus(v, { x: d.x * SWINGS * h.y, y: SWINGS * h.z, z: d.z * SWINGS * h.y }), true); thing.body.setAngvel(plus(w, { x: d.z * SWINGS, y: 0, z: -d.x * SWINGS }), true); thing.toppled = this.time; thing.peak = thing.pos.y; thing.push = thing.pace(thing.body.linvel(), thing.body.angvel()) ** 2 - thing.pace(v, w) ** 2;
  }

  tilt(thing) {
    const h = thing.half, w = (Math.min(h.x, h.z) < h.y * 0.35 ? 0.7 : 0.25) * (thing.id % 2 ? 1 : -1), s = Math.sin(thing.yaw), c = Math.cos(thing.yaw); thing.body.setAngvel(plus(thing.body.angvel(), h.x > h.z ? { x: w * c, y: 0, z: -w * s } : { x: w * s, y: 0, z: w * c }), true);
  }

  // What lies on the roof cannot swing down through it: it stays where it is, held by what is left.
  hangFrom(thing, name, cause) {
    if (thing.gone) return cause; const go = this.leave(thing); if (thing.def.mount === 'roof') return (thing.cause = this.emit('weaken', { thing, loud: 0.2, cause })); thing.blow = null; thing.collider.setCollisionGroups(HANGING);
    const { x, y, z } = thing.grip(name), local = unturned(thing.turn ?? upright(thing.yaw), minus({ x, y, z }, thing.pos)); thing.cause = cause; thing.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); if (go?.v) this.keepGoing(thing, go);
    const anchor = this.physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    thing.joint = this.physics.createImpulseJoint(RAPIER.JointData.spherical(local, { x: 0, y: 0, z: 0 }), thing.body, anchor, true);
    return (thing.cause = this.emit('swing', { thing, loud: 0.6, cause, ...(go?.by ? { also: [go.by] } : {}) }));
  }

  // On its last hook a thing rubs and rattles, and fallen snow settles bit by bit: the first blow counts, and after that only a real new one.
  fresh(t, m) { if (!t.joint && !t.shed) return true; if (t.blow !== null && (m.dv < 2.5 || this.time - t.blow < 1)) return false; t.blow = this.time; return true; }

  // A carpet has no feet to lose and nothing to tip over.
  lies(thing) { return thing.half.y < 0.1 * Math.min(thing.half.x, thing.half.z); }

  stands(thing) { return !thing.gone && !thing.flat && !this.lies(thing) && FEET.has(thing.def.mount) && thing.up > 0.9 && this.time - thing.toppled > 1 && (thing.fixed || Math.abs(thing.body.linvel().y) < 1); }

  // How far the base reaches towards d, and the spin that just carries the thing over that edge.
  edge(thing, d) { const l = thing.turn ? unturned(thing.turn, { x: d.x, y: 0, z: d.z }) : d, h = thing.half, a = Math.abs(l.x) * h.x + Math.abs(l.z) * h.z, R2 = a * a + h.y * h.y; return { a, R2, w: Math.sqrt(1.5 * G * (Math.sqrt(R2) - h.y) / R2) }; }

  // Pressed flat where it lies, along whichever of its sides is upright, and everything in it breaks.
  crumple(thing, by, cause) {
    if (thing.gone || thing.flat || thing.joint || thing.ring) return false; const q = thing.turn, h = thing.half, up = q ? unturned(q, { x: 0, y: 1, z: 0 }) : { x: 0, y: 1, z: 0 }, axis = ['x', 'y', 'z'].reduce((a, b) => (Math.abs(up[b]) > Math.abs(up[a]) ? b : a)), high = l => Math.abs(up.x) * l.x + Math.abs(up.y) * l.y + Math.abs(up.z) * l.z; if (h[axis] < 0.18) return false;
    const to = { ...h, [axis]: Math.max(0.04, h[axis] * 0.15) }, p = thing.pos, e = this.emit('crumples', { thing, by, loud: 0.8, cause }); thing.cause = e; thing.flat = { axis, k: to[axis] / h[axis], since: this.time }; thing.body.setTranslation({ x: p.x, y: p.y - high(h) + high(to), z: p.z }, true); thing.half = to; thing.reach = Math.hypot(to.x, to.y, to.z);
    this.byCollider.delete(thing.collider.handle); this.physics.removeCollider(thing.collider, true); thing.collider = this.physics.createCollider(RAPIER.ColliderDesc.cuboid(to.x, to.y, to.z).setMass(thing.def.mass).setFriction(0.7).setRestitution(0.1), thing.body); this.byCollider.set(thing.collider.handle, thing); thing.body.recomputeMassPropertiesFromColliders(); this.tipping.delete(thing);
    for (const p of this.people) if (p.using?.thing === thing) p.leave(); this.impact(thing, 900, e); return true;
  }

  topple(thing, dir, cause) {
    if (roams(thing)) return dodge(this, thing, dir, cause);
    if (this.lies(thing) && cause?.kind === 'snap' && cause.thing === thing) return (thing.cause = this.emit('weaken', { thing, loud: 0.1, cause }));
    if (!this.stands(thing)) return cause; const n = Math.hypot(dir.x, dir.z), h = thing.half.y; let d = n ? { x: dir.x / n, z: dir.z / n } : { x: Math.sin(thing.yaw), z: Math.cos(thing.yaw) }; if (this.edge(thing, d).a > h) d = this.over(thing, d);
    const { a, R2, w } = this.edge(thing, d), e = this.emit('topple', { thing, loud: 0.3, cause }); if (thing.fixed) this.release(thing, e); if (thing.rolling) this.settle(thing); thing.toppled = this.time; thing.peak = thing.pos.y; thing.cause = e; const spin = Math.min(Math.max(w * 1.25, 0.5 / Math.sqrt(R2)), 2.8 / Math.sqrt(R2)), v = thing.body.linvel(), s = thing.body.angvel();
    thing.body.setLinvel({ x: v.x + d.x * spin * h, y: v.y + spin * a, z: v.z + d.z * spin * h }, true); thing.body.setAngvel({ x: s.x + d.z * spin, y: s.y, z: s.z - d.x * spin }, true); thing.push = thing.pace(thing.body.linvel(), thing.body.angvel()) ** 2 - thing.pace(v, s) ** 2; this.tipping.set(thing, { d, R: Math.sqrt(R2), edge: Math.atan2(a, h), floor: thing.pos.y - h, from: this.time, best: 0, stuck: 0, last: 0, slow: 0, drift: v.x * d.z - v.z * d.x }); return e;
  }

  // Carries a toppled thing past its tipping point, even with something heavy lying on it, unless a wall is in the way or it has left the floor. What it leans on goes over too if it is slender and not much heavier: dominoes.
  heave() {
    for (const [t, s] of this.tipping) {
      if (t.gone || this.time - s.from > 3) { this.tipping.delete(t); continue; } if (t.up < 0.5) { if (t.speed < 0.3) this.press(t, s); continue; } const lean = Math.acos(clamp(t.up, -1, 1)), left = s.edge - lean, { x, z } = s.d; if (t.pos.y - s.floor > s.R * Math.cos(left) + 0.1 && !this.press(t, s)) { this.tipping.delete(t); continue; }
      for (const { c, at } of this.touching(t)) { const o = this.byCollider.get(c.handle); if (o && !o.fixed && o.half.y >= 0.6 && at.y > o.pos.y - o.half.y * 0.3 && this.stands(o) && this.edge(o, s.d).a * o.def.mass < 0.55 * t.half.y * t.def.mass) this.topple(o, s.d, t.cause); }
      let w = t.body.angvel(); const aside = 0.8 * (w.x * x + w.z * z), straight = { x: w.x - aside * x, y: w.y, z: w.z - aside * z }, had = t.spin(w); t.body.setAngvel(w = times(straight, Math.min(1, Math.sqrt(had / (t.spin(straight) || 1)))), true); const go = t.body.linvel(), across = go.x * z - go.z * x; s.drift = clamp(across, Math.min(s.drift, 0), Math.max(s.drift, 0)); const slide = 0.8 * (across - s.drift); t.body.setLinvel({ x: go.x - slide * z, y: go.y, z: go.z + slide * x }, true); if (lean < s.best + 0.002) s.stuck++; else { s.best = lean; s.stuck = 0; } s.slow = lean - s.last < 0.01 ? s.slow + 1 : 0; s.last = lean; if (s.slow > 4 && this.press(t, s)) s.slow = s.stuck = 0; if (left <= 0 || s.stuck > 20) continue;
      const v = t.body.linvel(), need = 1.1 * Math.sqrt(1.5 * G * (1 - Math.cos(left)) / s.R) + 0.1, more = Math.max(0, need - w.x * z + w.z * x), c = Math.cos(left), k = Math.max(0, need * s.R - (v.x * x + v.z * z) * c - v.y * Math.sin(left)), was = t.pace(v, w) ** 2;
      if (more) t.body.setAngvel({ x: w.x + z * more, y: w.y, z: w.z - x * more }, true); if (k) t.body.setLinvel({ x: v.x + x * k * c, y: v.y + k * Math.sin(left), z: v.z + z * k * c }, true); if (more || k) t.push += t.pace(t.body.linvel(), t.body.angvel()) ** 2 - was;
    }
  }

  press(t, s) { let gave = false; for (const { c, at } of this.touching(t)) { const o = this.byCollider.get(c.handle); if (o && yields(o, t) && at.y > s.floor + 0.05 && (at.x - t.pos.x) * s.d.x + (at.z - t.pos.z) * s.d.z > 0) gave = this.crumple(o, t, t.cause) || gave; } return gave; }

  // Something long and low goes over its long side, whichever end it was pushed at.
  over(thing, d) { const l = thing.turn ? unturned(thing.turn, { x: d.x, y: 0, z: d.z }) : d, k = thing.half.x < thing.half.z ? { x: Math.sign(l.x) || 1, y: 0, z: 0 } : { x: 0, y: 0, z: Math.sign(l.z) || 1 }, g = thing.turn ? turned(thing.turn, k) : k; return unit({ x: g.x, y: 0, z: g.z }); }

  tips(thing, d, at, momentum) { const { R2, w } = this.edge(thing, d); return momentum * clamp(at.y - thing.pos.y + thing.half.y, 0.1, thing.half.y * 2) > thing.def.mass * R2 * w; }

  impact(thing, energy, cause) {
    if (thing.gone || energy < 2) return;
    const hard = Math.max(...thing.materials().map(m => m.loud), 0.1);
    if (energy > 40 && !(thing.rattled > this.time - 0.3)) { thing.rattled = this.time; cause = this.emit('rattle', { thing, loud: Math.min(1, hard * (0.2 + energy / 2500)), cause }); }
    if (thing.fixed && thing.def.mount !== 'fixed') {
      thing.strain = (thing.strain ?? 0) + energy; const s = thing.supports();
      if (s.length && thing.strain > 900 + thing.def.mass * 12) { thing.strain = 0; this.breakPart(thing, s[0], { dir: { x: 0.01, y: -1, z: 0 }, cause, how: 'strain' }); }
    }
    if (thing.fixed && thing.def.guards_drop && energy > (thing.weak ? 150 : 700)) { let e = cause; for (const p of thing.supports()) { p.broken = true; e = this.emit('snap', { thing, part: p.name, loud: 0.5, cause: e }); } this.release(thing, e); }
    for (const part of Object.values(thing.parts)) {
      const m = MATERIALS[part.material]; if (part.broken || energy < m.breakEnergy * (part.role === 'body' ? 3 : 1)) continue;
      this.breakPart(thing, part, { dir: { x: 0, y: -1, z: 0 }, cause, how: 'impact' });
    }
  }

  shielded(from, to) { const d = minus(to, from), far = Math.hypot(d.x, d.y, d.z); return far > 0.2 && !!this.physics.castRay(new RAPIER.Ray(from, unit(d)), far - 0.1, true, undefined, undefined, undefined, undefined, c => this.walls.has(c.handle)); }

  explode(at, power, cause) {
    const e = this.emit('explosion', { at, loud: 2 + power / 50, cause, power }), r = 2 + Math.sqrt(power) * 0.6, heart = { ...at, y: Math.max(at.y, (this.roomAt(at)?.min.y ?? -99) + 0.1) };
    for (const t of this.near(at, r)) {
      const p = t.pos, f = (1 - t.gap(at) / r) * (this.shielded(heart, p) ? 0.1 : 1), away = { x: p.x - at.x, y: 0.6, z: p.z - at.z };
      t.temp += 500 * f; if (!t.fixed) this.push(t, away, 9 * f * Math.min(1, 60 / t.def.mass + 0.15), e);
      this.impact(t, power * 40 * f, e);
      if (t.fixed && t.supports().length && power * f > 25) for (const s of t.supports()) this.breakPart(t, s, { dir: unit(away), cause: e, how: 'blast' });
    }
    for (const person of this.people) { const gap = dist(person.pos, at); if (gap >= r) continue; const force = power * 60 * (1 - gap / r) * (this.shielded(heart, chest(person)) ? 0.03 : 1); person.hurt?.({ energy: force, how: 'explosion', cause: e }); if (person.dead || person.down > 0) this.hurl(person, { x: person.pos.x - at.x, z: person.pos.z - at.z }, Math.sqrt(force / 75) * 0.7, e); }
    for (const g of this.panes) { const q = { x: clamp(at.x, g.x0, g.x1), y: clamp(at.y, g.y0, g.y1), z: g.z }, f = 1 - dist(q, at) / r; if (!g.broken && power * f > 12 && !this.shielded(heart, q)) this.breakPane(g, null, Math.sign(g.z - at.z) || 1, e, q, 14 * f); }
    return e;
  }

  trace(from, dir, energy, { reach = 25, skip = null, spare = null } = {}) {
    const d = unit(dir), hit = this.physics.castRay(new RAPIER.Ray(from, d), reach, true, undefined, undefined, skip?.collider, undefined, energy >= PIERCES ? c => !this.byPane.has(c.handle) : undefined), thing = (hit && this.byCollider.get(hit.collider.handle)) ?? null, far = hit ? hit.timeOfImpact - (thing ? 0 : 0.03) : reach;
    const person = this.people.find(p => p !== spare && !(skip && aboard(p, skip)) && along(p, from, d, far) !== null) ?? null, end = person ? along(person, from, d, far) : far; return { thing: person ? null : thing, person, end, at: plus(from, times(d, end)) };
  }
  strike(from, dir, energy, cause, { reach = 25, skip = null, spare = null, sharp = false, seek = 0 } = {}) {
    let d = unit(dir); if (seek) { const mark = this.people.filter(p => p !== spare).map(p => { const to = unit(minus(chest(p, 1), from)); return { to, gap: dist(p.pos, from), off: Math.acos(Math.min(1, (to.x * d.x + to.z * d.z) / ((Math.hypot(to.x, to.z) || 1) * (Math.hypot(d.x, d.z) || 1)))) }; }).filter(m => m.off < seek && m.gap < reach).sort((a, b) => a.off - b.off)[0]; if (mark) d = mark.to; }
    const heavy = energy >= PIERCES, { thing, person, end, at } = this.trace(from, d, energy, { reach, skip, spare });
    if (heavy && sharp) for (const g of this.panes) { const k = (g.z - from.z) / d.z, q = plus(from, times(d, k)); if (!g.broken && k > 0 && k < end && q.x > g.x0 && q.x < g.x1 && q.y > g.y0 && q.y < g.y1) this.breakPane(g, null, Math.sign(d.z), cause, q, 20); }
    if (cause) cause.flew = { from: { ...from }, to: person ? chest(person, 1) : at, who: person, thing };
    if (person) { person.hurt?.({ energy, how: sharp ? 'stabbed' : 'struck', cause }); return { person }; }
    if (thing) { this.push(thing, d, Math.min(energy / 60 / thing.def.mass, 4), cause, true); this.impact(thing, energy, cause); }
    return { at, thing };
  }

  breakPane(pane, thing, dir, cause, at, speed, who = null) {
    const e = this.emit('pane_breaks', { thing, who, at, room: pane.room, pane: pane.index, dir, speed, loud: 1.3, cause }), x = (pane.x0 + pane.x1) / 2, floor = this.roomAt({ x, y: pane.y0 + 0.5, z: pane.z + dir * 0.6 })?.min.y ?? 0; pane.broken = e; this.byPane.delete(pane.collider.handle); this.shell.splice(this.shell.indexOf(pane.collider), 1); this.physics.removeCollider(pane.collider, true); this.letIn(pane.room, { x, y: (pane.y0 + pane.y1) / 2, z: pane.z }, e);
    const out = this.draughts.findLast(d => d.room === pane.room && d.cause.pane === pane.index)?.out; if (out && pane.y0 - pane.room.min.y < 0.5 && Math.abs(out.min.y - pane.room.min.y) < 0.5) this.links.push({ a: pane.room, b: out, at: { x, y: pane.room.min.y, z: pane.z }, open: true, width: pane.x1 - pane.x0, pane: pane.index });
    this.after(0.45, () => { for (const p of this.people) { const under = body(p).some(q => q.x > pane.x0 - 0.3 && q.x < pane.x1 + 0.3 && (q.z - pane.z) * dir > -0.4 && (q.z - pane.z) * dir < 1.2); if (under && Math.abs(p.pos.y - floor) < 0.5) p.hurt?.({ energy: 3 * G * Math.max(pane.y1 - head(p).y - 0.1, 0), how: 'stabbed', cause: e }); } }); return e;
  }

  letIn(room, at, cause) {
    const out = room.outdoors ? null : [[0, 0.8], [0, -0.8], [0.8, 0], [-0.8, 0]].map(([x, z]) => this.roomAt({ x: at.x + x, y: at.y, z: at.z + z })).find(r => r?.outdoors); if (!out) return null;
    const e = this.emit('draught', { room, at, loud: 0.1, pane: cause?.pane, cause }); this.draughts.push({ room, out, at, cause: e });
    for (const t of this.things.values()) if (!t.gone && t.lit && t.room === room && t.def.mount !== 'fixed' && flat(t.pos, at) < 3 && Object.values(t.parts).some(p => p.role === 'flame' && ['wax', 'plant'].includes(p.material))) { t.lit = false; this.emit('flame_out', { thing: t, loud: 0.1, cause: e }); } return e;
  }

  // Rooms share their air and their noise once the glass between them is gone.
  joins(a, b) { return a === b || this.draughts.some(d => d.room === a && d.out === b || d.room === b && d.out === a); }

  // Whoever is thrown slides along the floor: through a pane, but not through a wall, a railing or anything heavy.
  hurl(person, dir, speed, cause) { const n = Math.hypot(dir.x, dir.z); if (n > 0.01 && speed > 1 && !person.falling && !person.onStairs && !person.trapped && person.room) this.thrown.set(person, { d: { x: dir.x / n, y: 0, z: dir.z / n }, v: Math.min(speed, 6), cause }); }

  fly() {
    for (const [p, m] of this.thrown) {
      const from = { x: p.pos.x, y: p.pos.y + 0.9, z: p.pos.z }, far = m.v * DT, hit = this.physics.castRay(new RAPIER.Ray(from, m.d), far + 0.25, true, undefined, undefined, undefined, undefined, c => { const t = this.byCollider.get(c.handle); return !t || t.def.mass > 40 && t !== p.using?.thing; }), pane = hit && this.byPane.get(hit.collider.handle);
      if (pane && 37 * m.v * m.v > PANE_BREAKS) { m.cause = this.breakPane(pane, null, Math.sign(m.d.z), m.cause, plus(from, times(m.d, hit.timeOfImpact)), m.v, p); p.hurt?.({ energy: 60, how: 'stabbed', cause: m.cause }); m.v *= 0.85; } else if (hit) { this.thrown.delete(p); continue; }
      const to = { x: p.pos.x + m.d.x * far, y: p.pos.y, z: p.pos.z + m.d.z * far }, room = this.roomAt(to); if (!room) { this.thrown.delete(p); continue; }
      p.pos = to; if (room.min.y < to.y - 0.6) { this.thrown.delete(p); p.fall?.(m.cause, null, { dir: m.d, speed: m.v }); continue; } p.room = room; if ((m.v -= 7 * DT) < 0.5) this.thrown.delete(p);
    }
  }

  blow(dt) { for (const { room, out } of this.draughts) { room.temp += (out.temp - room.temp) * 0.02 * dt; for (const k in room.air) { const n = room.air[k] * Math.min(1, 40 * dt / room.volume); room.air[k] -= n; out.air[k] += n; } } }

  spill(thing, litres, cause) {
    const amount = Math.min(litres, thing.litres), kind = thing.def.holds?.fluid; if (!(amount > 0)) return null;
    thing.litres -= amount;
    if (thing.fluid.airborne) { thing.room.air[kind] += amount; return this.emit('cloud', { thing, fluid: kind, amount, cause }); }
    return this.pour(kind, amount, thing.pos, thing.fluidTemp, cause, thing.room);
  }

  runDown(q) {
    const { at, end } = q.flight, way = Math.sign(at.z - end.z), z = q.from + way * q.r * 0.7; q.at = { x: at.x + Math.max(-1, Math.min(1, (q.at.x - at.x) / 0.72)) * Math.max(0, 0.72 - q.r), y: 0, z: (z - at.z) * way > 0 ? at.z : z }; q.at.y = climb(q.flight, q.at.z);
  }

  // From a puddle on a flight it runs on over the edges of the next three to six steps, within a second.
  spread(dt) { for (const q of this.puddles) if (q.flight && !q.frozen) { const far = 3 + Math.min(3, q.litres); q.run = Math.min(far, q.run + far * dt); } }

  pour(fluid, litres, at, temp, cause, room = this.roomAt(at), wide = 0) {
    if (!room) return null;
    const flight = flightAt(this.links.filter(l => l.a === room), at) ?? null, p = { x: at.x, y: room.min.y, z: at.z }, old = this.puddles.find(q => q.fluid === fluid && q.room === room && q.flight === flight && flat(q.at, p) < q.r + 0.2);
    if (old) { old.litres += litres; old.temp = (old.temp + temp) / 2; old.cause = cause; if (wide && !flight) { const q = patch(old, { ...p, r: wide }); old.at = q.at; old.wide = q.r; } old.r = Math.min(Math.max(Math.sqrt(old.litres * 0.2), old.wide), 5); if (flight) this.runDown(old); return old; }
    const puddle = { id: this.nextId++, fluid, litres, at: p, r: Math.min(Math.max(Math.sqrt(litres * 0.2), flight ? 0 : wide), 5), wide: flight ? 0 : wide, temp, room, flight, from: at.z, run: 0, frozen: false, burning: null, live: null, cause };
    if (flight) this.runDown(puddle); this.puddles.push(puddle); this.emit('spill', { at: puddle.at, room, fluid, puddle, loud: 0.15, cause }); return puddle;
  }

  ignite(thing, cause) {
    if (thing.burning || thing.gone || thing.wet > 0.3 || thing.def.beast && singe(this, thing, cause)) return;
    const ms = thing.materials().filter(m => m.burnTime); if (!ms.length) return;
    thing.spot = 0; thing.burning = { cause: this.emit('ignite', { thing, loud: 0.1, cause }), left: Math.max(...ms.map(m => m.burnTime)), total: Math.max(...ms.map(m => m.burnTime)) };
  }

  powered(thing) { const c = this.circuits.get(thing.room.circuit); return !!thing.def.power && thing.on && !thing.cut && !thing.gone && c.on; }

  step() {
    if (this.unbuilt) this.raise(); this.time += DT; this.ticks++;
    const due = this.timers.filter(t => t.at <= this.time); if (due.length) { this.timers = this.timers.filter(t => t.at > this.time); for (const t of due) t.run(); }
    if (this.swaying.size) this.sway(); if (this.tipping.size) this.heave(); if (this.thrown.size) this.fly(); const moving = (this.moving = new Map()), hits = []; for (const t of this.things.values()) if (!t.gone && !t.fixed && !t.body.isSleeping()) { const v = t.body.linvel(), w = t.body.angvel(); moving.set(t, { v, w, was: t.pace(v, w) }); }
    this.physics.step();
    for (const [t, m] of moving) {
      const now = t.body.linvel(), q = t.body.rotation(), dv = minus(now, m.v); t.speed = Math.hypot(now.x, now.y, now.z); m.jolt = Math.hypot(dv.x, dv.y, dv.z); m.dv = t.pace(dv, minus(t.body.angvel(), m.w)); t.turn = Math.abs(q.w) > 0.99999 ? null : q; if (t.rolling && t.up < 0.7) this.settle(t);
      if (this.ticks % 6 === 0) t.room = this.roomAt(t.pos) ?? t.room; if (m.was > 0.3 && !this.smash(t, m) && (m.was > 1 && m.dv > 1.2 || m.was > 0.6 && t.def.mass * m.dv * m.dv > 120) && this.fresh(t, m)) hits.push([t, m]);
    }
    hits.sort((a, b) => b[1].was - a[1].was); for (const [t, m] of hits) if (!t.gone) this.collide(t, m);
    for (const [t, m] of moving) { t.peak = Math.max(t.peak, t.pos.y); if (!t.gone && m.was > 1) for (const p of this.people) this.crush(t, m, p); if (!t.gone && t.pos.y < -60) this.remove(t); }
    if (this.ticks % 6 === 0) { stepFields(this, DT * 6); this.blow(DT * 6); this.spread(DT * 6); }
    this.crowd.step(DT); stepPublic(this, DT);
  }

  touching(t) {
    const near = [], out = []; this.physics.contactPairsWith(t.collider, c => { if (c) near.push(c); });
    for (const c of near) { let at = null; this.physics.contactPair(t.collider, c, m => { if (!at && m.numSolverContacts()) at = m.solverContactPoint(0); }); if (at) out.push({ c, at }); } return out;
  }

  collide(t, m) {
    const energy = 0.5 * t.def.mass * m.dv * m.dv, loud = Math.min(1.6, Math.max(...Object.values(t.parts).map(p => MATERIALS[p.material].loud)) * (0.5 + energy / 900)), pace = o => this.moving.get(o)?.was ?? 0;
    const mates = this.touching(t).map(({ c, at }) => [this.byCollider.get(c.handle), at]).filter(([o]) => o), first = [t, ...mates.map(([o]) => o)].sort((a, b) => pace(b) - pace(a)).find(o => o.cause), e = this.emit('crash', { thing: t, loud, energy, cause: first?.cause ?? null }); t.cause ??= e;
    for (const [o, at] of mates) {
      const r = minus(at, t.pos); if (energy > 100 && yields(o, t) && m.v.y + m.w.z * r.x - m.w.x * r.z < -1 && at.y > o.pos.y && this.crumple(o, t, e)) { t.body.setLinvel(times(m.v, 0.8), true); t.body.setAngvel(times(m.w, 0.8), true); continue; }
      const rail = o.fixed && o.def.guards_drop; if (o.def.canopy && o.has('support') && t.def.mass >= CANOPY_BEARS && at.y > this.top(o) - 0.1 && t.pos.y > at.y) { for (const s of o.supports()) this.breakPart(o, s, { dir: { x: 0, y: -1, z: 0 }, cause: e, how: 'load' }); t.body.setLinvel({ x: m.v.x, y: 0, z: m.v.z }, true); } this.impact(o, energy * 0.5, e); if (rail && !o.fixed && !t.gone) { t.body.setLinvel(times(m.v, 0.8), true); o.body.setLinvel(times(m.v, 0.6), true); } if (o.gone || o.fixed || m.was <= 1.5) continue;
      if (e.cause && pace(o) < 0.5) o.cause = e; else o.cause ??= e; if (o.half.y < 0.6) continue; const p = t.pos, q = o.pos, d = unit({ x: q.x - p.x + m.v.x * 0.3, y: 0, z: q.z - p.z + m.v.z * 0.3 }); if (this.tips(o, d, at, t.def.mass * m.jolt)) this.topple(o, d, e);
    }
    this.impact(t, energy * (mates.length ? 0.5 : 1), e);
  }

  smash(t, m) {
    if (!this.byPane.size || Math.abs(t.pos.z - this.panes[0].z) > t.reach + 0.1) return false; const p = t.pos, h = t.half, broke = [];
    for (const { c, at } of this.touching(t)) {
      const pane = this.byPane.get(c.handle); if (!pane) continue; const r = minus(at, p), v = m.v.z + m.w.x * r.y - m.w.y * r.x, side = Math.sign(p.z - pane.z) || -Math.sign(v); if (v * side >= 0) continue;
      const arm = { x: r.y, y: -r.x, z: 0 }, a = t.turn ? unturned(t.turn, arm) : arm, light = (1 + 3 * (a.x ** 2 / (h.y ** 2 + h.z ** 2) + a.y ** 2 / (h.x ** 2 + h.z ** 2) + a.z ** 2 / (h.x ** 2 + h.y ** 2))) / t.def.mass; if (v * v / (2 * light) > PANE_BREAKS) broke.push([pane, -side, at, Math.abs(v)]);
    }
    if (!broke.length) return false; const keep = keeps(t.def.mass, m.was, broke.length); let e = null; for (const [pane, dir, at, v] of broke) e = this.breakPane(pane, t, dir, t.cause, at, v); if (t.gone) return true;
    t.body.setLinvel(times(m.v, keep), true); t.body.setAngvel(times(m.w, keep), true); this.impact(t, PANE_COSTS, e); return true;
  }

  // The push that tips a thing over is the game's and kills nobody: what counts is the speed it had before, and how far it has fallen. Whoever is in its way once it leans is at least knocked down.
  crush(t, m, p) {
    const c = t.pos; if (p.falling || Math.abs(p.pos.x - c.x) > t.reach + 0.6 || Math.abs(p.pos.z - c.z) > t.reach + 0.6) return; let gap = 9, at = null, hit = null;
    for (const q of body(p)) { const n = t.nearest(q), g = dist(n, q); if (g < gap) { gap = g; at = n; hit = q; } }
    const roof = p.using?.thing, mine = seated(p)?.t === t; if (roof?.def.canopy && roof !== t && at.y > this.top(roof) - 0.1) return; if (gap >= (p.down > 0 ? 0.6 : mine ? 0.3 : BODY)) return; const v = plus(m.v, cross(m.w, minus(at, c))), pace = Math.hypot(v.x, v.y, v.z), way = gap > 0.01 ? minus(hit, at) : mine ? minus(hit, c) : v, near = dot(v, way) / (Math.hypot(way.x, way.y, way.z) || 1);
    if (mine || gap >= BODY ? near < 0.8 : pace < 0.8 || near < -0.3 * pace) return; if (mine && v.y > -1 && aboard(p, t)) return;
    const full = m.was ** 2, tips = this.time - t.toppled < 3, energy = Math.max(0.5 * t.def.mass * (tips ? Math.min(full, Math.max(0, full - t.push) + 2 * G * (t.peak - c.y)) : full), tips && !mine && t.up < 0.9 ? Math.min(60, 0.5 * t.def.mass * pace * pace) : 0); if (this.lies(t) && Object.values(t.parts)[0].material === 'fabric') { if (energy > 45) p.cover?.(t, t.cause); return; }
    if (t.def.round && energy < 350 && Math.abs(m.v.y) < 1 && Math.hypot(m.v.x, m.v.z) >= 1.5) return;
    p.hurt?.({ energy, how: t.def.sharp ? 'stabbed' : 'crushed', thing: t, cause: t.cause });
  }

  // Once its glass is gone, only the middle post and the low ring of a revolving door are left.
  hollow(thing) {
    const { r, post, ring } = DRUMS[thing.type] ?? {}, h = thing.half.y, sides = 16, wide = r * Math.tan(Math.PI / sides); if (!r || thing.gone || thing.ring) return; this.byCollider.delete(thing.collider.handle); this.physics.removeCollider(thing.collider, true); const add = d => { const c = this.physics.createCollider(d.setFriction(0.7).setRestitution(0.1), thing.body); this.byCollider.set(c.handle, thing); return c; };
    thing.collider = add(RAPIER.ColliderDesc.cylinder(h, post)); thing.ring = [...Array(sides).keys()].map(i => { const a = i * 2 * Math.PI / sides; return add(RAPIER.ColliderDesc.cuboid(wide, ring / 2, 0.03).setTranslation(Math.sin(a) * (r - 0.03), ring / 2 - h, Math.cos(a) * (r - 0.03)).setRotation(upright(a))); });
  }

  remove(thing) { if (thing.gone) return; thing.last = { ...thing.pos }; thing.gone = true; if (thing.joint) this.physics.removeImpulseJoint(thing.joint, true); for (const c of [thing.collider, ...(thing.ring ?? [])]) this.byCollider.delete(c.handle); this.physics.removeRigidBody(thing.body); thing.body = { translation: () => thing.last, isFixed: () => true, linvel: () => ({ x: 0, y: 0, z: 0 }), angvel: () => ({ x: 0, y: 0, z: 0 }), rotation: () => ({ x: 0, y: 0, z: 0, w: 1 }), isSleeping: () => true }; }

  run(seconds) { for (let i = Math.round(seconds / DT); i > 0; i--) this.step(); return this; }

  web(event) { const seen = new Set(), mine = e => this.chain(e).some(c => c.kind === 'shot' || c.kind === 'gadget'), go = e => { for (; e && !seen.has(e); e = e.cause) { seen.add(e); for (const a of e.also ?? []) if (a && mine(a)) go(a); } }; go(event); return [...seen].sort((a, b) => a.id - b.id); }
  chain(event) { const out = []; for (let e = event; e; e = e.cause) out.unshift(e); return out; }
}
