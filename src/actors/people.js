import * as THREE from 'three';
import { loadBodies, createHuman, createHat, warmBodies } from './humanModel.js';
import { castFor, BODIES } from './cast.js';
import { HumanAnimator } from './humanAnim.js';
import { Ragdoll } from './ragdoll.js';
import { VERB, REACTION, deathFor } from './poses.js';
import { buildProps, createProp, createPool, place, FALLS, LONG } from './props.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), ACROSS = V(1, 0, 0), v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), box = new THREE.Box3(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (k, dt) => 1 - Math.exp(-k * dt), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const LYING = new Set(['lie', 'sleep', 'recline', 'bathe', 'scrub', 'struggle', 'drown', 'thrash', 'jolt', 'seize']), LOOKS = new Set(['admire', 'look', 'repair', 'clean', 'warm', 'use', 'open', 'carry', 'feed', 'water', 'cook', 'light']), GETUP = 1.4, TOUCH = new Set(['lean', 'repair', 'clean', 'use', 'cook', 'carry', 'open', 'light', 'decorate', 'water', 'answer']), CLOSE = 0.30, STEP = 0.45;

export const SEATS = {
  dining_chair: { kind: 'chair', seat: 0.50, yaw: 0 }, leather_armchair: { kind: 'chair', seat: 0.47, back: -0.10, yaw: 0 }, bar_stool: { kind: 'stool', seat: 0.79, back: 0, yaw: 0 }, sleigh: { kind: 'chair', seat: 0.78, z: -0.86, yaw: 0 },
  four_poster_bed: { kind: 'bed', seat: 0.655, yaw: 0, z: 0.02, sit: { kind: 'ledge', seat: 0.68, z: 0.98, yaw: 0 } }, electric_blanket: { kind: 'bed', top: true, yaw: 0 }, massage_table: { kind: 'bed', seat: 0.74, yaw: Math.PI, z: 0.02 }, sun_bed: { kind: 'bed', seat: 0.32, yaw: Math.PI / 2, z: 0.05 },
  bathtub: { kind: 'bathtub', water: 0.45, yaw: Math.PI / 2 }, flotation_tank: { kind: 'bathtub', water: 0.56, yaw: Math.PI / 2, hx: 0.95, hz: 0.45 }, mud_bath: { kind: 'bathtub', water: 0.74, yaw: Math.PI / 2, hx: 0.72, hz: 0.32 }, wall_bed: { kind: 'bed', seat: 0.50, yaw: 0, z: 0.02 }, shower_cabin: { kind: 'shower', yaw: 0.5, z: -0.04, step: 0.075, only: 'wash' }, belt_massager: { kind: 'massager', yaw: Math.PI, z: 0.24, step: 0.08, only: 'jiggle' }, hot_tub: { kind: 'pool', water: 0.84, z: -0.62, yaw: 0, hx: 1.02, hz: 0.86 }, plunge_pool: { kind: 'pool', water: 1.06, z: -0.12, yaw: 0, hx: 1.18, hz: 0.55 },
  snowmobile: { kind: 'saddle', seat: 0.64, z: -0.52, yaw: 0, only: 'ride' }, treadmill: { kind: 'treadmill', z: 0.12, yaw: Math.PI, only: 'exercise', step: 0.217 }, barbell: { kind: 'barbell', z: -0.30, yaw: 0, only: 'exercise' },
  writing_desk: { kind: 'ledge', seat: 0.80, z: 0.34, yaw: 0 }, banquet_table: { kind: 'ledge', seat: 0.80, z: 0.64, yaw: 0 }, dressing_table: { kind: 'ledge', seat: 0.76, z: 0.20, yaw: 0 }, grand_piano: { kind: 'grand_piano', seat: 0.50, z: 1.54, yaw: Math.PI, only: 'play' }, cello: { kind: 'cello', seat: 0.45, z: -0.27, yaw: 0, only: 'play' }, fire_pit: { kind: 'edge', x: 1.02, yaw: -Math.PI / 2, only: 'sit', pose: 'warm' }, parasol: { kind: 'edge', x: 0.55, yaw: 0.3, only: 'sit', pose: 'mingle' },
  mechanical_bull: { kind: 'saddle', seat: 1.12, z: -0.05, yaw: 0, only: 'ride' }, trick_guillotine: { kind: 'stocks', z: 0.62, yaw: Math.PI, only: 'volunteer' },
  ice_yacht: { kind: 'chair', seat: 0.46, x: -0.9, yaw: Math.PI / 2, only: 'ride' }, fishing_hut: { kind: 'chair', seat: 0.44, x: -0.45, z: 0.1, yaw: 0, only: 'fish' }, spruce_log: { kind: 'ledge', seat: 0.37, z: 0, yaw: 0 }
};

export async function loadPeople({ noise, wrap, base, bodies = BODIES }) { await loadBodies(bodies, { noise, wrap, base }); buildProps(); }
export const warmPeople = renderer => warmBodies(renderer);
export const createActor = person => new Actor(person);
export function bulgesUnder(actors) { let all = null; for (const a of actors) if (a.bulges.length) { all ??= new Map(); const id = a.wrap.id; all.set(id, [...all.get(id) ?? [], ...a.bulges]); } return all; }

export class Actor {
  constructor(person) {
    this.cast = castFor(person); this.human = createHuman(this.cast.body, this.cast.look, this.cast.height); this.root = this.human.root; this.root.name = person.name; this.root.rotation.order = 'YXZ'; let s = Math.floor(this.cast.seed * 1e9) | 0; this.rand = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.anim = new HumanAnimator(this.human, { r: this.rand, stride: this.cast.woman ? 0.92 : 1 }); this.props = {}; this.held = new Set(); this.loose = []; this.offset = V(); this.step = V(); this.bulges = []; this.at = V(person.pos.x, person.pos.y, person.pos.z); this.last = this.at.clone(); this.yaw = person.yaw; this.root.position.copy(this.at); this.root.rotation.y = this.yaw; this.mount = { k: 0, pos: V(), yaw: 0, on: null };
    this.body = null; this.rise = null; this.dying = null; this.cursor = -1; this.scene = null; this.mate = null; this.mateT = this.rand(); this.pool = null; this.look = V(); this.mode = 'idle'; this.spilt = false; this.let = this.gust = this.hat = null; this.anim.update(0, 0);
  }
  get carries() { return this.cast.carries && !this.spilt; }
  detail(near) { this.human.detail(near); }
  dispose() { this.root.removeFromParent(); for (const l of this.loose) l.g.removeFromParent(); if (this.hat) { this.hat.g.removeFromParent(); this.hat.g.children[0].geometry.dispose(); this.hat.g.children[0].material.dispose(); } this.human.mesh.skeleton.dispose(); for (const m of this.human.mesh.material) m.dispose(); }

  update(dt, p, world) {
    this.root.rotation.x = 0; dt = Math.min(dt, 0.1); const H = this.human.height; this.listen(p, world); const jump = this.last.y - p.pos.y, fell = jump > 1.4 && !p.onStairs && dt > 0; this.moved = v1.copy(p.pos).sub(this.last).length(); if (fell) this.lift = v1.copy(this.root.position).sub(p.pos).clone(); this.last.copy(p.pos);
    this.root.visible = !p.dead?.hidden && !p.trapped?.hidden; const napping = p.state === 'down' && p.asleep && !this.body && (this.napping || this.mount.k > 0.4); if (!napping) this.napping = false;
    if (p.dead) this.die(dt, p, world); else if (p.state === 'down' && p.down < 90 && !napping) this.floor(dt, p, world); else { if (this.body && !this.rise) this.startRise(p); this.live(dt, p, world); }
    this.lift = null; const w = this.mount.on && SEATS[this.mount.on.type]?.water, wet = this.body ? this.body.pool : this.mount.k > 0.85; this.human.water.value = this.sunk ? this.sunk / H : w && wet ? (w - 0.02) / H : -99; this.human.mesh.boundingSphere.center.copy(this.anim.P.hips); this.carry(dt, H, p); this.human.bare(!!p.hatless); if (this.gust) this.hatOff(p); if (this.hat && !this.hat.still) this.hatStep(dt); this.puddle(dt, p);
  }

  listen(p, world) {
    const E = world.events; if (this.cursor < 0 || this.cursor > E.length) this.cursor = Math.max(0, E.length - 40); for (; this.cursor < E.length; this.cursor++) { const e = E[this.cursor]; if (e.kind === 'argument' && (e.who === p || e.with === p)) this.scene = { pose: e.who === p ? 'argue' : 'argue', other: e.who === p ? e.with : e.who, left: 3.2, since: 0 }; else if (e.kind === 'shove' && e.who === p) this.scene = { pose: 'shove', other: e.with, left: 1, since: 0 }; else if (e.kind === 'dropped' && e.who === p) this.let = e; else if (e.kind === 'hat_off' && e.who === p) this.gust = e; }
  }

  neighbour(p, world, dt) {
    if ((this.mateT -= dt) < 0) { this.mateT = 0.5 + this.rand() * 0.3; this.mate = null; let best = 2.1; for (const o of world.people) { if (o === p || !o.able || o.room !== p.room || o.path.length || o.fleeing) continue; const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d < best && d > 0.3) { best = d; this.mate = o; } } } return this.mate?.able && !this.mate.path.length ? this.mate : null;
  }

  live(dt, p, world) {
    const A = this.anim, c = A.ctx, H = this.human.height, moving = p.path.length > 0 && p.freeze <= 0, speed = moving ? p.speed / H : 0, floor = p.room?.min.y ?? p.pos.y; let run_ = 0, nearer = null, pose = 'idle', yaw = p.yaw, seat = null, look = null; c.glass = false; c.seat = c.water = c.back = undefined;
    if (this.scene && ((this.scene.left -= dt) <= 0 || moving && this.scene.pose !== 'shove')) this.scene = null; if (this.scene) this.scene.since += dt;
    const lying = p.trapped && ['bed', 'bathtub'].includes(SEATS[p.trapped.thing.type]?.kind), act = p.using ?? (lying ? { thing: p.trapped.thing, verb: 'relax' } : p.state === 'down' && p.asleep && this.mount.on ? { thing: this.mount.on, verb: 'sleep' } : null);
    if (p.sinking) { pose = 'flail'; this.sunk = Math.min(2.2, (this.sunk ?? 0) + dt * 0.55); if (this.sunk > 1.3 && !this.props.glove && this.root.parent) { const g = (this.props.glove = createProp('glove')); this.root.add(g); g.position.copy(A.P.handL); this.root.parent.attach(g); g.rotation.set(0, this.rand() * 6, 0); this.loose.push({ g, n: 'glove', v: V(), spin: 0, floor: p.pos.y + 0.012, rest: 0 }); } }
    else if (p.state === 'down' && !act) { this.sick = (this.sick ?? 0) + dt; pose = this.sick < 2.6 ? 'choke' : 'kneel'; }
    else if (p.reaction && REACTION[p.reaction.kind]) { pose = REACTION[p.reaction.kind]; if (p.reaction.at) look = this.look.set(p.reaction.at.x, p.reaction.at.y + (pose === 'startled' ? 1.2 : 0), p.reaction.at.z); if (pose === 'dazzle' && look) { yaw = Math.atan2(look.x - p.pos.x, look.z - p.pos.z); look = null; } }
    else if (p.gasping && !(p.trapped && (p.winded ?? 0) < 10)) { pose = 'gasp'; c.short = clamp((p.winded ?? 0) / 16, 0, 1); c.moving = moving; }
    else if (p.blind > world.time && !act && !moving) pose = 'blinded';
    else if (p.freeze > 0 && !p.fleeing) pose = 'freeze';
    else if (this.scene) { pose = this.scene.pose; c.since = this.scene.since; const o = this.scene.other; look = this.look.set(o.pos.x, o.pos.y + 1.55, o.pos.z); if (!moving) yaw = Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z); }
    else if (moving) pose = p.carrying ? 'bear' : p.fleeing && (p.traits.nervous ?? 0.3) > 0.35 ? 'panic' : this.carries && !p.goal?.run && !p.fleeing ? 'mingle' : 'idle';
    else if (p.trapped && !lying) { pose = 'bang'; const o = p.trapped.thing.pos; if (Math.hypot(o.x - p.pos.x, o.z - p.pos.z) > 0.5) yaw = Math.atan2(o.x - p.pos.x, o.z - p.pos.z); }
    else if (act && !act.thing.gone) {
      const t = act.thing, verb = act.verb; if (verb === 'drink') this.spilt = false; if (p.asleep) this.napping = true; let s = SEATS[t.type]; if (s?.sit && verb === 'sit') s = s.sit; if (s?.only && s.only !== verb || s?.kind === 'ledge' && verb !== 'sit' || s?.kind === 'bed' && !['sleep', 'relax'].includes(verb) || t.type === 'plunge_pool' && !['bathe', 'chill'].includes(verb) || s && ['repair', 'clean', 'look', 'admire', 'use', 'carry', 'fear'].includes(verb)) s = null; const kind = s?.kind ?? t.type; pose = s?.pose ?? VERB[verb]?.(kind) ?? 'look';
      const base = t.pos.y - t.half.y - floor; c.top = (t.pos.y + t.half.y - floor) / H; c.work = clamp(t.half.y > 0.6 ? base + Math.min(1.1, t.half.y * 1.2) : t.pos.y - floor, 0.12, 1.6) / H; c.gap = clamp(t.gap({ x: p.pos.x, y: t.pos.y, z: p.pos.z }), 0.18, 0.9) / H;
      if (s) { seat = { on: t, s }; c.seat = s.top ? c.top : s.seat && (s.seat + Math.max(base, 0)) / H; c.back = s.back; c.water = s.water && (s.water + Math.max(base, 0)) / H; yaw = t.yaw + s.yaw; if (kind === 'grand_piano') c.gap = (s.z - 1.11) / H; if (kind === 'treadmill') run_ = 2.7; if (kind === 'barbell') c.work = (t.pos.y - floor) / H; if (p.held > 0.2) pose = 'drown'; if (lying || act.burn > 2) pose = kind === 'bathtub' ? 'stuck' : 'struggle'; }
      if (!s && TOUCH.has(verb)) { const q = t.pos, h = t.half, dx = clamp(p.pos.x, q.x - h.x, q.x + h.x) - p.pos.x, dz = clamp(p.pos.z, q.z - h.z, q.z + h.z) - p.pos.z, d = Math.hypot(dx, dz); if (d > CLOSE) nearer = v2.set(dx, 0, dz).multiplyScalar(Math.min(STEP, d - CLOSE) / d); c.gap = Math.max(0.18, c.gap - this.step.length() / H); }
      if (LOOKS.has(verb)) look = this.look.set(t.pos.x, clamp(t.pos.y, floor + 0.3, floor + 3.2), t.pos.z);
    } else { const mate = this.neighbour(p, world, dt); if (mate && !p.goal) { const busy = mate.using; pose = 'chat'; c.glass = this.carries; look = this.look.set(mate.pos.x, mate.pos.y + (busy && VERB[busy.verb] ? 1.3 : 1.55), mate.pos.z); yaw = Math.atan2(mate.pos.x - p.pos.x, mate.pos.z - p.pos.z); } else if (this.carries) pose = 'mingle'; }
    if (p.glance && p.state !== 'down') look = this.look.set(p.glance.at.x, p.glance.at.y, p.glance.at.z);
    if (p.state !== 'down') this.sick = 0;
    const m = this.mount; if (seat) { const { on, s } = seat, sn = Math.sin(on.yaw), cs = Math.cos(on.yaw), lx = s.x ?? 0, lz = s.z ?? 0; m.pos.set(on.pos.x + lx * cs + lz * sn, floor + (s.step ?? 0), on.pos.z - lx * sn + lz * cs); m.on = on; m.k = Math.min(1, m.k + dt / 0.6); } else m.k = Math.max(0, m.k - dt / (moving ? 0.35 : 0.5));
    const e = m.k * m.k * (3 - 2 * m.k); this.at.copy(p.pos); const back = this.offset.length(); if (!this.rise && back > 1e-4) { const go = Math.min(back, 1.1 * dt); if (!moving && back > 0.2) yaw = Math.atan2(-this.offset.x, -this.offset.z); if (!moving && go > 0.2 * dt) run_ = go / Math.max(dt, 1e-4) / H; this.offset.multiplyScalar(1 - go / back); } const gone = v1.copy(nearer ?? v1.set(0, 0, 0)).sub(this.step), far = gone.length(), go = Math.min(far, 1.1 * dt); if (far > 1e-4) this.step.addScaledVector(gone, go / far); if (!moving && go > 0.2 * dt) run_ = Math.max(run_, go / Math.max(dt, 1e-4) / H); this.root.position.copy(this.at).add(this.step).lerp(m.pos, e).add(this.offset); this.yaw += wrapA(yaw - this.yaw) * damp(moving ? 11 : 6, dt); this.root.rotation.y = this.yaw; const jolt = seat?.on.buck; this.root.rotation.x = jolt ? jolt.pitch * e : 0; if (jolt) { const y = seat.on.pos.y + seat.on.def.bucks.y - floor, k = -Math.sin(jolt.pitch) * y * e, h = seat.on.yaw + jolt.yaw; this.root.position.x += Math.sin(h) * k; this.root.position.z += Math.cos(h) * k; this.root.position.y += (1 - Math.cos(jolt.pitch)) * y * e; this.root.rotation.y += jolt.yaw * e; }
    const n = p.path?.[0], run = n ? Math.hypot(n.x - p.pos.x, n.z - p.pos.z) : 0; A.slope += ((moving && p.onStairs && run > 0.15 ? clamp((n.y - p.pos.y) / run, -0.9, 0.9) : 0) - A.slope) * damp(7, dt);
    if (this.rise && this.rise.t < 0.45) pose = 'getup'; this.mode = pose; A.pose = pose; A.lookAt = look; if (this.sunk) this.root.position.y -= this.sunk; A.way = moving && Math.cos(this.yaw - p.yaw) < 0 ? -1 : 1; A.update(dt, this.rise ? 0 : speed || run_); if (this.rise) this.riseStep(dt, p);
  }

  impulse(p, world, def, cause, thing) {
    const E = p.dead?.event, src = thing ?? E?.thing ?? cause?.thing ?? null, from = cause?.kind === 'explosion' ? cause.at : cause?.kind === 'guard_fires' || cause?.kind === 'shove' ? cause.who?.pos : src?.pos ?? cause?.at, d = V(); if (def.how === 'shot') d.set(0.15, 0, -1); else if (from) d.set(p.pos.x - from.x, 0, p.pos.z - from.z); if (d.lengthSq() < 0.01) d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(this.rand() < 0.5 ? 1 : -1); d.normalize(); const kick = cause?.kind === 'explosion' ? 5.5 : def.kick ?? 1; return { d, kick };
  }

  fallDown(p, world, def, cause, thing) {
    const A = this.anim, H = this.human.height, { d, kick } = this.impulse(p, world, def, cause, thing), toLocal = v => v.applyAxisAngle(UP, -this.yaw).divideScalar(H), wasMoving = clamp(A.speed, 0, 4); d.applyAxisAngle(UP, -this.yaw); const slip = def.slip || cause?.kind === 'slipped', velocity = d.clone().multiplyScalar(kick / H), spin = V(); let pivot = true; velocity.z += wasMoving * 0.8; velocity.y -= def.down ?? 0;
    if (slip) { pivot = false; velocity.set(0, 0.9, wasMoving * 0.6 + 0.5); spin.set(-5.2, 0, (this.rand() - 0.5) * 2); } const lift = this.lift ? toLocal(this.lift.clone()) : null; if (lift) { pivot = false; velocity.set(lift.x * -1.1, -0.2, lift.z * -1.1); spin.set(2.6, 0, (this.rand() - 0.5) * 1.5); }
    const floor = ((p.room && !p.onStairs ? Math.min(p.room.min.y, p.pos.y) : p.pos.y) - p.pos.y) / H, boxes = [], M = this.mount; let pool = null; if (!lift && M.k > 0.5 && M.on && SEATS[M.on.type]?.water) { const s = SEATS[M.on.type], t = M.on, o = toLocal(v1.set(t.pos.x, 0, t.pos.z).sub(this.root.position).clone()), turned = Math.abs(Math.sin(t.yaw - this.yaw)) > 0.7, hx = (s.hx ?? 0.68) / H, hz = (s.hz ?? 0.27) / H; pool = { x: o.x, z: o.z, hx: turned ? hz : hx, hz: turned ? hx : hz, level: (s.water + Math.max(0, t.pos.y - t.half.y - (p.room?.min.y ?? 0))) / H, deep: (s.kind === 'bathtub' ? 0.22 : 0.70) / H }; if (s.kind === 'bathtub') { const near = toLocal(v1.set(0, 0, 1)).x < 0 ? -1 : 1, S = near < 0 ? 'R' : 'L', rim = pool.level + 0.10 / H, put = (x, y, z) => V(o.x + near * x / H, rim + y / H, o.z + z / H); pool.over = { ['shin' + S]: put(0.19, 0.09, 0.06), ['foot' + S]: put(0.52, 0.035, 0.30), ['toe' + S]: put(0.62, -0.03, 0.36), ['hand' + S]: put(0.365, 0.035, -0.08), ['fing' + S]: put(0.44, 0.005, -0.07) }; } }
    if (!pool) for (const t of world.near({ x: p.pos.x, y: p.pos.y + 0.5, z: p.pos.z }, 1.7)) { if (t.half.y * 2 < 0.12 || ['ceiling', 'wall', 'roof', 'held', 'table'].includes(t.def.mount) && t.pos.y > p.pos.y + 1.3 || t.type === 'parasol' || t === thing && !t.fixed || lift && t.def.guards_drop) continue; const o = v1.set(t.pos.x, t.pos.y, t.pos.z).sub(this.root.position); if (lift) o.set(t.pos.x - p.pos.x, t.pos.y - p.pos.y, t.pos.z - p.pos.z); toLocal(o); const a = t.yaw - this.yaw; boxes.push({ x: o.x, y: o.y, z: o.z, hx: t.half.x * 0.94 / H, hy: (SEATS[t.type]?.seat ? Math.min(t.half.y, SEATS[t.type].seat / 2) : t.half.y) / H, hz: t.half.z * 0.94 / H, c: Math.cos(a), s: Math.sin(a) }); const b = boxes.at(-1); if (SEATS[t.type]?.seat) b.y = (t.pos.y - t.half.y - this.root.position.y) / H + b.hy; if (SEATS[t.type]?.kind === 'chair') { const z = (SEATS[t.type].z ?? 0) - (t.type === 'sleigh' ? 0.46 : t.half.z - 0.07); boxes.push({ ...b, x: b.x + b.s * z / H, y: b.y - b.hy + t.half.y / H, z: b.z + b.c * z / H, hy: t.half.y / H, hz: 0.07 / H }); } }
    if (!pool && !lift && !p.onStairs) for (const l of world.links) { if (!l.end || l.a !== p.room && l.b !== p.room || Math.abs(l.end.z - l.at.z) < 1) continue; const long = l.end.z - Math.sign(l.end.z - l.at.z) * 0.9 - l.at.z; for (let i = 0; i < 6; i++) { const hy = (l.end.y - l.at.y) * (i + 0.7) / 12, z = l.at.z + long * (i + 0.5) / 6; if (Math.hypot(l.at.x - p.pos.x, z - p.pos.z) > 2.6) continue; const o = toLocal(v1.set(l.at.x, l.at.y + hy, z).sub(this.root.position)); boxes.push({ x: o.x, y: o.y, z: o.z, hx: 0.72 / H, hy: hy / H, hz: Math.abs(long) / 12 / H, c: Math.cos(this.yaw), s: -Math.sin(this.yaw) }); } }
    if (lift) { this.root.position.copy(p.pos); this.mount.k = 0; this.offset.set(0, 0, 0); } if (pool && def.how !== 'explosion') { pivot = false; velocity.multiplyScalar(0.2); if (pool.deep > 0.4) spin.set(1.4, 0, (this.rand() - 0.5) * 0.6); } this.body = new Ragdoll(A, { velocity, spin, floor, boxes, pool, plank: def.plank ?? 0, lift, pivot }); this.rise = null; this.anchor = this.root.position.clone().sub(p.pos); this.step.set(0, 0, 0); this.mode = 'ragdoll';
  }

  floor(dt, p, world) {
    const A = this.anim; if (p.under && p.downCause?.kind === 'covered' && !this.rise && this.clear !== p.under) { if (p.down >= GETUP) return this.struggle(dt, p, world); if (this.wrap) { this.anchor = this.root.position.clone().sub(p.pos); this.unwrap(); this.startRise(p); } } if (this.mode === 'swoon' || p.downCause?.kind === 'faints' && !this.body && !this.rise && this.mount.k < 0.4) { if (p.down >= GETUP) { if (this.mode !== 'swoon') { this.mode = A.pose = 'swoon'; this.swoon = 0; this.scene = null; A.lookAt = null; } this.swoon += dt; A.ctx.since = this.swoon; A.update(dt, 0); return; } this.startRise(p); this.mode = 'getup'; }
    if (!this.body && !this.rise || this.rise && p.down > GETUP || this.lift) this.fallDown(p, world, {}, p.downCause, p.downCause?.thing); if (p.down < GETUP && !this.rise) this.startRise(p); if (this.rise) { this.live(dt, { ...p, pos: p.pos, state: 'idle', path: [], goal: null, using: null, reaction: null, freeze: 0, room: p.room, traits: p.traits, able: true }, world); return; } this.body.step(dt); this.body.apply(); const B = A.h.bones; if (this.body.done) B.chest.quaternion.multiply(q1.setFromAxisAngle(ACROSS, 0.035 * Math.sin(A.t * 1.9))); A.t += dt; this.root.position.copy(p.pos).add(this.anchor);
  }

  unwrap() { this.wrap = null; this.bulges.length = 0; this.human.veil.value.set(0, 0, 9, 0); }
  way(p) {
    const t = p.under, q = t.body.rotation(), turn = q1.set(q.x, q.y, q.z, q.w), R = p.room, sides = []; let high = 0;
    for (const n of ['x', 'y', 'z']) { const a = V(n === 'x' ? 1 : 0, n === 'y' ? 1 : 0, n === 'z' ? 1 : 0).applyQuaternion(turn), h = t.half[n]; high += Math.abs(a.y) * h; if (Math.abs(a.y) > 0.7) continue; a.y = 0; a.normalize(); const off = (p.pos.x - t.pos.x) * a.x + (p.pos.z - t.pos.z) * a.z; for (const s of [-1, 1]) { const left = Math.max(0, h - off * s), x = p.pos.x + a.x * s * (left + 0.75), z = p.pos.z + a.z * s * (left + 0.75); if (x > R.min.x + 0.3 && x < R.max.x - 0.3 && z > R.min.z + 0.3 && z < R.max.z - 0.3) sides.push({ x: a.x * s, z: a.z * s, left }); } }
    sides.sort((a, b) => a.left - b.left); return { flat: t.pos.y + high - p.pos.y < 0.8 && sides.length > 0, side: sides[0] };
  }

  struggle(dt, p, world) {
    const A = this.anim, H = this.human.height, W = (this.wrap ??= { id: p.under.id, t: 0, far: 0, hid: false, side: null, seed: this.rand() * 9 }), way = p.under.gone ? { flat: false } : this.way(p); W.t += dt; if (!W.hid && !way.flat && W.t > 1.6) { this.unwrap(); this.clear = p.under; this.fallDown(p, world, {}, p.downCause, p.under); return; }
    this.body = this.scene = null; A.lookAt = null; if (way.flat && !W.far) { W.hid = true; W.side = way.side; } const { side } = W, need = side ? side.left + 0.75 : 0, go = W.hid && p.down - GETUP < need / 0.75; if (go) W.far = Math.min(need, W.far + 0.75 * dt); this.mode = A.pose = W.hid ? 'crawl' : 'cower'; A.ctx.far = W.far / H;
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z); if (W.hid) { this.yaw = Math.atan2(side.x, side.z); this.root.position.x += side.x * W.far; this.root.position.z += side.z * W.far; } this.root.rotation.y = this.yaw; A.update(dt, 0); this.bulges.length = 0; if (!W.hid) return;
    const edge = (side.left - W.far) / H; this.human.veil.value.set(0, -1, edge > -0.95 ? -edge : 9, 0.02); if (edge < -0.95) return;
    const t = W.t + W.seed, add = (x, y, z, r) => { const q = v1.set(x, y, z).multiplyScalar(H).applyAxisAngle(UP, this.yaw).add(this.root.position); this.bulges.push({ x: q.x, y: q.y, z: q.z, r: r * H }); }; if (go) { for (const [n, r] of [['hips', 0.17], ['chest', 0.17], ['head', 0.13], ['shinL', 0.08], ['shinR', 0.08]]) { const q = A.P[n]; if (q.z < edge) add(q.x, q.y, q.z, r); } return; }
    const push = k => Math.max(0, Math.sin(t * 1.15 + k)) ** 2, on = Math.min(1, Math.max(0, (W.t - 0.8) / 1.2)); add(0, 0.17 + 0.10 * on * push(0.6), -0.05, 0.18); add(0.10 * Math.sin(t * 0.7), 0.16 + 0.16 * on * push(1.4), 0.38, 0.13); add(-0.24, 0.10 + 0.48 * on * push(0), 0.50 + 0.10 * Math.sin(t * 0.5), 0.08); add(0.24, 0.10 + 0.48 * on * push(2.6), 0.46 + 0.10 * Math.sin(t * 0.6 + 2), 0.08); add(-0.16, 0.10 + 0.20 * on * push(3.6), -0.45, 0.09); add(0.16, 0.10 + 0.20 * on * push(5.0), -0.42, 0.09);
  }

  startRise(p) {
    const A = this.anim, from = {}; for (const n in A.h.bones) from[n] = A.h.bones[n].quaternion.clone(); const hip = A.h.bones.hips.position.clone(), H = this.human.height, chest = v2.copy(A.P.neck).sub(A.P.hips); chest.y = 0; const lying = Math.atan2(chest.x, chest.z), up = v1.set(0, 0, 1).applyQuaternion(A.Q.hips).y > 0, turn = up ? lying + Math.PI : lying; for (const f of ['L', 'R']) A.feet[f].at = null;
    this.offset.set(hip.x, 0, hip.z).multiplyScalar(H).applyAxisAngle(UP, this.yaw).add(this.anchor ?? V()); this.yaw += turn; this.root.rotation.y = this.yaw; q1.setFromAxisAngle(UP, -turn); from.hips.premultiply(q1); this.rise = { t: 0, from, hip: V(0, hip.y, 0) }; this.body = null; this.mount.k = 0; this.anchor = null; A.yaw = null; A.cur.sit = 1; A.cur.hip.set(0, 0.48, -0.12); A.speed = 0;
  }
  riseStep(dt, p) {
    const R = this.rise, B = this.human.bones; R.t += dt; const e = clamp(R.t / 0.55, 0, 1), k = e * e * (3 - 2 * e); if (k < 1) { for (const n in B) if (R.from[n]) B[n].quaternion.copy(q1.copy(R.from[n]).slerp(B[n].quaternion, k)); B.hips.position.lerpVectors(R.hip, v1.copy(B.hips.position), k); } if (R.t > 1.25 && !(p.down > 0)) this.rise = null;
  }

  die(dt, p, world) {
    const how = p.dead.how; if (!this.dying) { const def = { ...deathFor(how), how }; this.dying = { def, t: 0, x: 0 }; if (this.body || this.rise && this.rise.t < 0.6) def.hold = 0; if (this.mode === 'swoon') { def.hold = 0; def.lies = how === 'frozen'; } if (this.wrap?.hid && this.wrap.far < this.wrap.side.left) { def.hold = 0; def.lies = true; this.human.veil.value.set(0, 0, -1, 0.02); for (const b of this.bulges) b.y = p.pos.y + 0.12; } else if (this.wrap) this.unwrap(); if (this.lift) { def.hold = 0; this.body = null; } }
    const D = this.dying, { def } = D; D.t += dt; if (how === 'burned' || how === 'explosion') this.human.char.value = Math.min(how === 'burned' ? 1 : 0.45, D.t / 2);
    if (def.lies && !this.lift) return;
    if (!this.body && D.t < (def.hold ?? 0)) {
      const A = this.anim, wet = this.mount.k > 0.5 && this.mount.on; this.scene = null; A.way = 1; this.mode = A.pose = def.pose; A.lookAt = null; if (def.pose === 'flail' && how === 'burned') { D.x += dt; const a = D.x * def.speed / def.circle; this.root.position.set(p.pos.x + def.circle * (Math.cos(a) - 1), p.pos.y, p.pos.z + def.circle * Math.sin(a) * 0.8); this.yaw += wrapA(Math.atan2(-Math.sin(a), Math.cos(a)) - this.yaw) * damp(12, dt); this.root.rotation.y = this.yaw; A.update(dt, def.speed); return; }
      if (wet && LYING.has(this.wasPose)) { const kind = SEATS[wet.type]?.kind; A.ctx.tub = kind === 'bathtub'; A.pose = (kind === 'pool' ? def.wet : kind === 'bathtub' ? def.tub ?? def.wet : def.bed) ?? this.wasPose; } A.update(dt, 0); return;
    }
    if (!this.body) this.fallDown(p, world, def, p.dead.event.cause, p.dead.event.thing); if (this.lift) this.fallDown(p, world, def, p.dead.event.cause); this.body.step(dt); this.body.apply(); if (this.anchor) this.root.position.copy(p.pos).add(this.anchor);
  }

  carry(dt, H, p) {
    const A = this.anim, o = this.body ? {} : A.out, want = {}; if (o.prop && !(this.rise && this.rise.t < 1)) want[o.prop] = 'R'; if (o.propL) want[o.propL] = 'L'; if (o.under && this.mount.k > 0.35 || this.held.has('stool') && (this.body || this.dying)) want.stool = 'S'; if (!this.body && !this.dying) this.wasPose = this.mode;
    const gone = this.let; this.let = null; const hit = n => gone && (gone.what === 'pole' ? n.startsWith('pole') : n === (gone.what === 'cigar' ? 'cigarette' : gone.what));
    for (const n of [...this.held]) if (!want[n] || hit(n)) { delete want[n]; this.held.delete(n); const g = this.props[n]; if (hit(n) ? !gone.thing && this.root.parent : this.root.parent && FALLS.has(n) && (this.body || ['startled', 'dazzle', 'look_up', 'yelp', 'choke', 'shock', 'flail', 'freeze'].includes(this.mode))) { this.root.parent.attach(g); this.loose.push({ g, n, v: V((this.rand() - 0.5) * 0.8, 0.4, 0.5).applyAxisAngle(UP, this.yaw), spin: 4 + this.rand() * 5, floor: p.pos.y + 0.02, rest: 0 }); if (n === 'glass') this.spilt = true; } else g.visible = false; }
    for (const n in want) { const g = (this.props[n] ??= createProp(n)); if (g.parent !== this.root) { this.root.add(g); g.scale.setScalar(1); } if (!this.held.has(n)) { this.held.add(n); this.loose = this.loose.filter(l => l.g !== g); g.visible = true; } if (n !== 'stool' || !this.body && !this.dying) place(g, n, A, want[n]); }
    for (const l of this.loose) { if (l.rest) continue; l.v.y -= 9.8 * dt; l.g.position.addScaledVector(l.v, dt); l.g.rotateX(l.spin * dt); if (l.g.position.y < l.floor) { l.g.position.y = l.floor; l.rest = 1; if (l.n === 'glass') l.g.visible = false; else { v1.set(0, 0, 1).applyQuaternion(l.g.quaternion); l.g.rotation.set(LONG.has(l.n) ? Math.PI / 2 : 0, Math.atan2(v1.x, v1.z), l.n === 'pistol' ? Math.PI / 2 : 0, 'YXZ'); l.g.updateWorldMatrix(true, true); l.g.position.y += l.floor - 0.018 - box.setFromObject(l.g).min.y; } } } this.loose = this.loose.filter(l => l.g.visible || !l.g.removeFromParent());
  }

  hatOff(p) {
    const c = this.gust.cause, home = this.root.parent; this.gust = null; if (this.hat || !home) return; const { hat: g, at, wide, tall } = createHat(this.cast.body, this.cast.look), head = this.human.bones.head, away = c?.dir ? V(c.dir.x, 0, c.dir.z) : c?.at ? V(p.pos.x - c.at.x, 0, p.pos.z - c.at.z) : V(); if (away.lengthSq() < 0.01) away.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); away.normalize();
    head.add(g); g.position.copy(at); home.attach(g); const k = g.scale.x; this.hat = { g, v: away.clone().multiplyScalar(1.7).setY(1.9), axis: V(away.z, 0, -away.x), spin: 7 + this.rand() * 3, floor: p.pos.y, wide: wide * k, tall: tall * k, laid: false, still: false };
  }

  hatStep(dt) {
    const h = this.hat, { g, v } = h; if (!h.laid) { v.y -= 9.8 * dt; v.multiplyScalar(1 - 1.3 * dt); g.position.addScaledVector(v, dt); g.quaternion.premultiply(q1.setFromAxisAngle(h.axis, h.spin * dt)); } const up = v1.set(0, 1, 0).applyQuaternion(g.quaternion);
    if (h.laid) { const to = v2.set(up.x, 0, up.z); if (Math.abs(up.y) > 0.6) to.set(0, Math.sign(up.y), 0); to.normalize(); h.still = up.dot(to) > 0.9998; g.quaternion.premultiply(q1.setFromUnitVectors(up, to).slerp(q2.identity(), 1 - damp(9, dt))); up.set(0, 1, 0).applyQuaternion(g.quaternion); }
    const low = h.floor + Math.abs(up.y) * h.tall + Math.sqrt(Math.max(0, 1 - up.y * up.y)) * h.wide; if (h.laid) g.position.y = low; else if (g.position.y < low) { g.position.y = low; if (v.y < -0.9) { v.y *= -0.32; v.x *= 0.6; v.z *= 0.6; h.spin *= 0.45; } else h.laid = true; }
  }

  puddle(dt, p) {
    const D = this.dying; if (!D?.def.blood || !this.body || this.body.pool) return; if (!this.pool) { if (this.body.age < 1.2) return; this.pool = createPool(); this.root.add(this.pool); this.pool.at = 0; this.pool.rotation.y = this.rand() * 6; } this.pool.at += dt; const A = this.anim, at = ['cracked their head', 'fell', 'crushed'].includes(D.def.how) ? A.P.head : A.P.chest; if (this.pool.at < 1) this.pool.position.set(at.x, this.body.floor + 0.006, at.z); const k = 1 - Math.exp(-this.pool.at / 3.5); this.pool.scale.set(0.27 * D.def.blood * k + 0.01, 1, 0.23 * D.def.blood * k + 0.01);
  }
}
