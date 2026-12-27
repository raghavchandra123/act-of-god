import RAPIER from '@dimforge/rapier3d-compat';
import { route } from './nav.js';
import { ROOMS } from './hotel.js';
import { INSIDE } from './uses.js';
import { seatOf } from './seats.js';
import { fright } from './fright.js';

const TAU = Math.PI * 2, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const settled = p => !!p.using && (INSIDE.has(p.using.verb) || !!seatOf(p.using.thing, p.using.verb));
const has = (r, p) => p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WALLS = Object.fromEntries(ROOMS.filter(r => r.solids && !r.balcony).map(r => [r.id, r.solids]));
const KIND = {
  dog: { speed: 4.6, bolt: 6.5, lasts: 2.2, wide: 0.28, nose: 0.45, low: 0.2, high: 0.55, lift: 45, doors: true, wakes: true, shy: 0.75 },
  horses: { speed: 7, bolt: 9, lasts: 3, wide: 0.75, nose: 1.4, low: 0.3, high: 1.2, lift: 200, wakes: true, shy: 0.6 },
  crows: { speed: 4.4, bolt: 6.5, lasts: 1.8, wide: 0.1, nose: 0.3, flies: true, shy: 0.9 },
  bees: { speed: 4.2, bolt: 5, lasts: 1.4, wide: 0.1, nose: 0.3, flies: true, shy: 0.5, cross: true },
  eel: { speed: 0.4, bolt: 0.4, lasts: 0, wide: 0.15, nose: 0.1, shy: 2 }
};
const TRACE = 2.98, SWEET = new Set(['wedding_cake', 'dessert_trolley', 'chocolate_fountain', 'champagne_tower', 'flower_centrepiece']), SOAKING = new Set(['bathe', 'wash', 'relax', 'chill']);
const bathing = p => p.using?.thing.def.bathes && p.using.thing.type !== 'frozen_lake' && SOAKING.has(p.using.verb);
const facing = (p, at) => Math.abs(wrap(toward(p.pos, at) - p.yaw)) < 1.25 && !p.asleep;
const lie = t => { const q = t.body.rotation?.() ?? { x: 0, y: Math.sin(t.yaw / 2), z: 0, w: Math.cos(t.yaw / 2) }; return { yaw: Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)), up: 1 - 2 * (q.x * q.x + q.z * q.z) }; };
const quirk = (w, p, id) => p.target && !!w.evening?.programme?.quirk(id);


export class Animal {
  constructor(world, kind, at, cause) {
    const home = cause?.thing ?? null, room = world.roomAt(at) ?? home?.room, chain = world.chain(cause), loud = e => e !== cause && e.at && !e.who && e.loud >= 0.3, from = chain.findLast(e => e.kind === 'shot' && flat(e.at, at) < 6) ?? chain.findLast(loud), k = KIND[kind];
    Object.assign(this, { world, kind, k, pos: { x: at.x, y: room.min.y, z: at.z }, room, cause, home, inside: home, yaw: home ? lie(home).yaw : 0, left: 40, v: 0, bolt: 0, pause: 0, think: 0, look: 0, path: [], goal: null, routes: 0, born: world.time, charge: world.time + 1.5, did: new Set([cause]), scared: { e: from, s: 99, at: world.time }, met: new Map(), passed: new Map(), eaten: new Set(), tried: new Set(), harness: null, held: null, catcher: null, asleep: false, retreat: false, nested: false });
    const team = world.animals.findIndex(a => a.harness && a.harness === home); if (team >= 0) { const [a] = world.animals.splice(team, 1); Object.assign(this, { pos: { ...a.pos }, room: a.room, yaw: a.yaw }); return void this.start(a.yaw); }
    if (kind === 'horses' && home) { const p = { x: at.x + Math.sin(this.yaw) * TRACE, y: this.pos.y, z: at.z + Math.cos(this.yaw) * TRACE }; if (this.clear(p, k.wide) && !this.ahead(this.yaw, TRACE + 1, 1, t => this.stops(t))) this.pos = p; }
    if (!k.lasts || k.cross) return; this.start(from && flat(from.at, at) > 0.15 ? toward(from.at, at) : this.yaw);
  }

  step(dt) {
    const w = this.world; if (this.left <= 0 || (this.left -= dt) <= 0) return this.harness ? this.unhitch() : undefined;
    if (this.inside && (this.inside.gone || this.inside.gap({ ...this.pos, y: this.inside.pos.y }) > this.k.nose + 0.1)) this.inside = null; if ((this.look -= dt) <= 0) { this.look = 0.2; this.notice(); if (this.left <= 0) return; }
    if (this.kind === 'eel') return this.wriggle(dt); if (this.harness) { this.haul(dt); return this.touch(); }
    if (this.pause > 0) { this.pause -= dt; this.v = 0; } else { if (this.bolt > 0) { if ((this.bolt -= dt) <= 0) this.think = 0; } else if ((this.think -= dt) <= 0) this.plan(); if (this.pause <= 0) this.move(dt, this.bolt > 0 ? this.k.bolt : this.k.speed); }
    this.touch();
  }

  hears(e) {
    const w = this.world, k = this.k; if (this.kind === 'bees' && e.kind === 'spill' && e.fluid === 'water' && this.left > 0 && flat(e.at, this.pos) < e.puddle.r + 2.5) { this.mild = Infinity; this.retreat = true; this.bolt = this.pause = this.think = 0; return; }
    if (this.asleep || this.left <= 0 && !k.wakes) return; if (e.kind === 'whistle' && this.kind === 'dog') return this.heel(e); if (this.kind === 'eel' && (this.charge > w.time || !this.pool())) return; const f = fright(w, e, this, x => this.did.has(x)); if (!f) return; const away = f.yaw; this.cause = w.emit('spooked', { animal: this.kind, at: this.pos, room: this.room, loud: 0.25, cause: this.cause, also: [e] }); this.did.add(this.cause);
    this.slip();
    if (this.kind === 'eel') return this.jolt(); if (this.harness) { this.left = Math.max(this.left, 4); this.yaw = wrap(this.yaw + Math.max(-0.6, Math.min(0.6, wrap(away - this.yaw)))); return; } this.start(away);
  }

  slip() { const p = this.held; this.held = null; if (p && !p.dead && flat(p.pos, this.pos) < 1.6) this.floor(p); }
  heel(e) {
    const w = this.world, room = w.roomAt(e.at); if (e.only || !room || flat(e.at, this.pos) > 25 * (e.carries ?? 1)) return; const path = this.way({ pos: e.at, room }); if (!path) return; this.cause = w.emit('called', { animal: this.kind, at: this.pos, room: this.room, cause: this.cause, also: [e] }); this.did.add(this.cause);
    this.slip(); this.left = Math.max(this.left, 12); this.bolt = this.pause = 0; this.path = path; this.goal = { at: { x: e.at.x, z: e.at.z }, stay: 2.5 };
  }

  start(yaw) { this.yaw = wrap(yaw); this.bolt = this.k.lasts; if (this.k.wakes) this.left = Math.max(this.left, this.k.lasts + 8); this.pause = 0; this.path = []; this.goal = null; if (this.free(this.yaw, 3) < 1) this.turn(this.yaw, 5); }

  reach(p) {
    const r = this.room, k = this.k; if (has(r, p)) return r;
    for (const n of this.world.rooms.values()) { if (n === r || !has(n, p)) continue; const level = Math.abs(n.min.y - r.min.y) < 0.5; if (r.outdoors && n.outdoors ? level || k.flies : k.doors && level && this.world.links.some(l => l.open && !l.end && (l.a === r && l.b === n || l.a === n && l.b === r) && flat(l.at, p) < 0.95)) return n; }
    return null;
  }
  clear(p, m) { this.walls ??= [...this.world.rooms.keys()].flatMap(id => WALLS[id] ?? []); return !!this.reach(p) && SIDES.every(([a, b]) => this.reach({ x: p.x + a * m, z: p.z + b * m })) && (this.k.flies || !this.walls.some(([x0, x1, , , z0, z1]) => p.x > x0 - m && p.x < x1 + m && p.z > z0 - m && p.z < z1 + m)); }
  solid(t) { return !!t && !t.gone && !t.def.opening && t !== this.inside && t !== this.harness && !(this.passed.get(t) > this.world.time); }
  light(t) { return !t.fixed && t.def.mass <= this.k.lift; }
  stops(t) { return this.solid(t) && !this.light(t); }
  ahead(yaw, far, thin, ok) {
    const { k, pos: p, world: w } = this; if (!k.lift || far <= 0) return null; const map = w.byCollider, hit = w.physics.castShape({ x: p.x, y: p.y + (k.low + k.high) / 2, z: p.z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, new RAPIER.Cuboid(k.wide * thin, (k.high - k.low) / 2, 0.05), 0, far, false, undefined, undefined, undefined, undefined, c => ok(map.get(c.handle)));
    return hit && { gap: hit.time_of_impact, thing: map.get(hit.collider.handle) };
  }
  free(yaw, far) { const s = Math.sin(yaw), c = Math.cos(yaw), { x, z } = this.pos, k = this.k; let d = 0; while (d < far + k.nose && this.clear({ x: x + s * (d + 0.4), z: z + c * (d + 0.4) }, k.wide)) d += 0.4; const hit = this.ahead(yaw, d, 1, t => this.stops(t)); return Math.min(d, hit ? hit.gap : d) - k.nose; }
  turn(want, far, spread = Math.PI) {
    if (this.harness) return this.side(want, far, spread); const side = this.world.random() < 0.5 ? 1 : -1; let best = want, top = -1e9, run = 0;
    for (let i = 0; i < 24; i++) { const off = ((i + 1) >> 1) * (i & 1 ? side : -side) * TAU / 24; if (Math.abs(off) > spread + 1e-6) continue; const f = Math.min(this.free(want + off, far), far), v = f - Math.abs(off) * far * 0.15; if (v > top) { top = v; best = want + off; run = f; } }
    this.yaw = wrap(best); if (run <= 0.2) this.pause = 0.3; return run;
  }
  // A team never leaves it to chance, so that a look at the sleigh is enough: it turns to the side on which a straight run gets further from here, and where both are alike one sleigh always turns the same way.
  side(want, far, spread) {
    const way = off => { const run = this.free(want + off, 60), near = Math.min(run, far); return { off, run: near, aside: Math.abs(off) < 1.6 ? run * Math.sin(Math.abs(off)) : 0, v: near - Math.abs(off) * far * 0.15 }; }, on = way(0), best = k => { let out = null, room = 0; for (let n = 1; n * TAU / 24 <= spread + 1e-6; n++) { const t = way(k * n * TAU / 24); room = Math.max(room, t.aside); if (!out || t.v > out.v) out = t; } return { ...out, room }; }, left = best(-1), right = best(1), more = right.room - left.room;
    const to = on.v >= Math.max(left.v, right.v) ? on : (Math.abs(more) > 0.5 ? more > 0 : this.harness.id % 2) ? right : left; this.yaw = wrap(want + to.off); return to.run;
  }

  move(dt, v) {
    const k = this.k, p = this.pos, w = this.world, go = v * dt; let on = false; this.v = v; if (this.bolt <= 0 && !this.harness) { const g = this.path[0] ?? this.mark(); on = this.path.length > 0; if (g) { const d = flat(g, p); if (d <= go + 0.02) { if (on || this.goal) this.enter(g.x, g.z, this.reach(g) ?? this.room); if (on) this.path.shift(); if (!this.path.length) { if (this.goal?.at) { this.pause = this.goal.stay ?? 0; this.goal = null; } this.think = 0; } return; } this.yaw = toward(p, g); } if (this.goal?.thing && this.kind === 'dog' && flat(this.goal.thing.pos, p) < 1.2) { this.path = []; this.think = 0; return; } }
    const hit = this.ahead(this.yaw, k.nose * (on ? 0.3 : 1) + go, on ? 0.45 : 1, t => this.solid(t)); if (hit && !this.bump(hit.thing)) return this.balk();
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), nose = k.nose + go; if (!on && !this.clear({ x: p.x + s * nose, z: p.z + c * nose }, k.wide)) return this.balk(); const x = p.x + s * go, z = p.z + c * go, r = this.reach({ x, z }); if (!r) return this.balk(); this.enter(x, z, r);
    if (k.flies) for (const n of w.rooms.values()) if (n.outdoors && n.min.y > this.room.min.y + 1 && has(n, p) && (this.bolt > 0 || this.goal?.thing?.room === n || this.goal?.who?.room === n)) { this.room = n; p.y = n.min.y; }
  }
  enter(x, z, room) { this.pos.x = x; this.pos.z = z; this.room = room; this.pos.y = room.min.y; }
  mark() { const g = this.goal; return g && (g.who?.pos ?? (g.thing && !g.thing.gone ? g.thing.pos : g.at)); }
  bump(t) {
    const w = this.world; if (this.light(t)) { this.passed.set(t, w.time + 2); w.topple(t, { x: Math.sin(this.yaw), y: 0, z: Math.cos(this.yaw) }, this.cause); return true; }
    if (this.kind === 'horses' && !(this.met.get(t) > w.time)) { this.met.set(t, w.time + 3); w.impact(t, 1400, this.cause); } return false;
  }
  balk() {
    if (this.harness) { if (this.turn(this.yaw, 10, 0.8) < 2) this.left = 0.001; return; } if (this.goal?.stay && flat(this.goal.at, this.pos) < 2.5) this.pause = this.goal.stay; if (this.goal || this.path.length) { if (this.goal?.who) this.met.set(this.goal.who, this.world.time + 3); this.path = []; if (this.goal?.who || this.goal?.at) this.goal = null; this.think = 0; if (this.goal) return; }
    if (this.kind === 'horses' && this.bolt <= 0) this.turn(this.yaw, 40); else this.turn(this.yaw, 6);
  }

  plan() { this.think = 0.5; if (this.kind === 'dog') return this.forage(); if (this.kind === 'crows') return this.flock(); if (this.kind === 'bees') return this.swarm(); this.think = 60; }
  roam(t) { this.goal = null; this.think = t; this.turn(this.yaw + (this.world.random() - 0.5) * 2, 8); }

  forage() {
    const w = this.world, p = this.pos, r = this.room, g = this.goal?.thing; if (g && !this.path.length) { if (!g.gone && g.room === r && flat(g.pos, p) < 1.95) return this.pull(g); this.eaten.add(g); this.goal = null; } if (this.path.length) return;
    const near = n => n === r || w.links.some(l => l.open && !l.end && (l.a === r && l.b === n || l.a === n && l.b === r)), food = w.near(p, 18, t => t.def.dish && !this.eaten.has(t) && near(t.room) && t.pos.y - t.half.y < t.room.min.y + 1.15).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0];
    if (food) { const way = this.way(food); if (way) { this.goal = { thing: food }; this.path = way; return; } this.eaten.add(food); }
    const who = w.people.filter(q => this.fair(q) && flat(q.pos, p) < 12).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0]; if (who && this.free(toward(p, who.pos), 12) > flat(who.pos, p) - 1) { this.goal = { who }; return; } this.roam(1.5);
  }
  fair(q) { return q.able && q !== this.catcher && q.room === this.room && !(this.met.get(q) > this.world.time) && !settled(q); }
  way(t) { this.routes++; const p = this.pos, d = flat(t.pos, p); if (t.room === this.room && this.free(toward(p, t.pos), d) > d - 1.8) return [{ x: t.pos.x, z: t.pos.z }]; const path = route(this.world, { ...p }, this.room, { ...t.pos, y: t.room.min.y }, t.room); return path?.length && !path.some(n => n.stairs) ? path : null; }
  pull(t) {
    const w = this.world, d = flat(t.pos, this.pos) || 1, dir = { x: (this.pos.x - t.pos.x) / d || 0.01, y: 0.2, z: (this.pos.z - t.pos.z) / d }, e = w.emit('food_ruined', { thing: t, animal: this.kind, loud: 0.4, cause: this.cause }); this.did.add(e); this.eaten.add(t); this.goal = null; this.pause = 3; if (t.drowsy) w.after(4, () => { this.left = 0; this.asleep = true; });
    if (t.half.y > 0.3 || t.def.mass > 40) w.topple(t, dir, e); else w.push(t, dir, Math.min(6, 1.6 + d * 2.4), e);
  }

  flock() {
    const w = this.world, p = this.pos, food = [...w.things.values()].filter(t => t.def.dish && !t.gone && t.room.outdoors && flat(t.pos, p) < 30).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0], home = this.home && !this.home.gone ? this.home : null;
    if (food) { if (flat(food.pos, p) < 0.5) { this.pause = 1; return; } this.goal = { thing: food }; return; } if (!home) return this.roam(1.5); if (this.goal) return; const a = w.random() * TAU, d = 1.5 + w.random() * 3; this.goal = { at: { x: home.pos.x + Math.sin(a) * d, z: home.pos.z + Math.cos(a) * d } };
  }

  swarm() {
    const w = this.world, p = this.pos, r = this.room, out = n => n === r || n.outdoors && r.outdoors; this.think = 0.3; if (this.retreat) return this.nest(); if (r.air.smoke / r.volume > 0.02 || w.embers.some(f => !f.small && f.left > 0 && flat(f.at, p) < 2.5) || w.near(p, 2.5, t => t.burning).length) { this.mild = w.time + 1.2; this.pause = 1; this.think = 0; return; }
    const sweet = [...w.puddles.filter(q => (q.fluid === 'champagne' || q.fluid === 'wine') && !q.frozen && out(q.room)).map(q => ({ at: q.at })), ...w.near(p, 12, t => SWEET.has(t.type) && out(t.room)).map(thing => ({ thing, at: thing.pos }))].map(g => ({ g, d: flat(g.at, p) })).filter(o => o.d < 12), prey = w.people.filter(q => q.able && out(q.room) && !bathing(q) && !(this.met.get(q) > w.time)).map(who => ({ g: { who }, d: flat(who.pos, p) })).filter(o => o.d < 25);
    const best = [...sweet.map(o => ({ ...o, d: o.d * 0.6, sweet: true })), ...prey].sort((a, b) => a.d - b.d)[0]; if (!best) return this.roam(1.2); if (best.sweet && best.d < 0.3) { this.goal = null; this.pause = 0.5; return; } this.goal = best.g;
  }

  nest() {
    const w = this.world, h = this.home; if (!h || h.gone) { this.left = 0; return; } this.goal = { thing: h }; if (flat(h.pos, this.pos) > 0.5) return;
    this.nested = true; this.left = 0; h.fled = null; w.animals.splice(w.animals.indexOf(this), 1);
  }

  wriggle(dt) {
    const w = this.world, p = this.pos, wet = this.pool(); if ((this.think -= dt) <= 0) { this.think = 1 + w.random() * 1.5; const near = wet ?? w.puddles.filter(q => q.fluid === 'water' && !q.frozen && q.room === this.room && flat(q.at, p) < q.r + 4)[0]; this.yaw = near && flat(near.at, p) > near.r * 0.6 ? toward(p, near.at) : wrap(w.random() * TAU); }
    const x = p.x + Math.sin(this.yaw) * this.k.speed * dt, z = p.z + Math.cos(this.yaw) * this.k.speed * dt; if (this.clear({ x, z }, 0.4)) this.enter(x, z, this.reach({ x, z })); else this.think = 0;
    if (wet) for (const q of w.people) if (!q.dead && q.room === this.room && flat(q.pos, p) < 0.9 && flat(q.pos, wet.at) < wet.r && q.pos.y < wet.at.y + 0.3) q.electrocute(this.cause);
  }
  pool() { return this.world.puddles.find(q => q.fluid === 'water' && !q.frozen && q.room === this.room && flat(q.at, this.pos) < q.r); }
  jolt() {
    const w = this.world, wet = this.pool(); if (!wet || this.charge > w.time) return; this.charge = w.time + 5; const e = w.emit('live_puddle', { at: this.pos, room: this.room, puddle: wet, animal: 'eel', loud: 0.5, cause: this.cause }); this.did.add(e);
    for (const q of w.people) if (!q.dead && q.room === wet.room && flat(q.pos, wet.at) < wet.r && q.pos.y < wet.at.y + 0.3) q.electrocute(e);
  }

  haul(dt) {
    const s = this.harness, b = s.body; if (s.gone || s.fixed || s.parts.harness.broken) { this.left = 0; return this.unhitch(); } if ((this.spilt ||= this.world.tipping.has(s) || lie(s).up < 0.95)) return this.drag(dt); this.move(dt, Math.min(this.v + 9 * dt, this.left < 0.7 ? Math.max(1, this.left * 9) : 6.5)); const at = s.pos, yaw = toward(at, this.pos), x = this.pos.x - Math.sin(yaw) * TRACE - at.x, z = this.pos.z - Math.cos(yaw) * TRACE - at.z, d = Math.hypot(x, z), f = Math.min(1 / dt, 11 / (d || 1));
    if (d > 1.5) { this.left = 0.001; return; } s.cause = this.cause; const face = (s.yaw += Math.max(-4 * dt, Math.min(4 * dt, wrap(yaw - s.yaw)))); b.setLinvel({ x: x * f, y: b.linvel().y, z: z * f }, true); b.setRotation({ x: 0, y: Math.sin(face / 2), z: 0, w: Math.cos(face / 2) }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  // A sleigh that tips over is no longer held upright. The horses stay ahead of it while it falls, and then pull it along the ground.
  drag(dt) {
    const w = this.world, s = this.harness, b = s.body, v = b.linvel(), falls = w.tipping.has(s), own = Math.hypot(v.x, v.z), far = flat(s.pos, this.pos), pace = Math.max(this.left < 0.7 ? 1 : falls ? 0.6 : 2.4, far < TRACE + 0.2 ? own : 0); this.move(dt, this.v > pace ? Math.max(pace, this.v - 6 * dt) : Math.min(pace, this.v + 3 * dt));
    const x = this.pos.x - s.pos.x, z = this.pos.z - s.pos.z, d = Math.hypot(x, z); if (d > TRACE + 1.5) { this.left = 0.001; return; } if (d <= TRACE || falls) return;
    const dx = x / d * this.v - v.x, dz = z / d * this.v - v.z, k = Math.min(1, 6 * dt / (Math.hypot(dx, dz) || 1)); b.setLinvel({ x: v.x + dx * k, y: v.y, z: v.z + dz * k }, true);
  }
  unhitch() { const w = this.world, i = w.animals.indexOf(this), s = this.harness; if (!s.gone && !s.fixed && !this.spilt) s.body.setLinvel({ x: 0, y: 0, z: 0 }, true); if (i >= 0) w.animals.splice(i, 1); }

  touch() {
    const w = this.world; for (const p of w.people) {
      if (p.dead || p.room !== this.room || this.met.get(p) > w.time) continue; const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 2 || Math.abs(p.pos.y - this.pos.y) > 1.2) continue;
      if (this.kind === 'dog') { if (d > 0.7 || this.v < 2 || !this.fair(p)) continue; this.met.set(p, w.time + 6); if (this.goal?.who === p) this.goal = null; if (p.dodging > w.time || facing(p, this.pos) && !p.goal?.run && p.drunk < 0.5) p.reaction = { kind: 'startle', left: 0.8, at: { ...this.pos } }; else this.floor(p); }
      else if (this.kind === 'horses') { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), along = dx * s + dz * c, side = Math.abs(dx * c - dz * s); if (this.v < 3 || along < -1.2 || along > 1.5 || side > 1.05) continue; this.met.set(p, w.time + 1.2); p.hurt({ energy: side < 0.5 ? 900 : 260, how: 'trampled', cause: this.cause }); }
      else if (this.kind === 'crows') { if (d < 1.5 && p.able) this.flap(p); }
      else if (d < 0.8 && p.able && !bathing(p) && !(this.mild > w.time)) { this.met.set(p, w.time + 6); this.goal = null; if (p.traits.allergy === 'stings') p.die('stung', this.cause); else p.flee({ ...this.pos }, this.cause); }
    }
  }
  floor(p) { const w = this.world; this.met.set(p, w.time + 6); p.trip(w.emit('trips', { at: p.pos, who: p, animal: this.kind, loud: 0.5, cause: this.cause })); }
  flap(p) {
    const w = this.world, at = { ...this.pos }; this.met.set(p, w.time + 5); const e = w.emit('startled', { at: p.pos, who: p, animal: 'crows', cause: this.cause }); p.reaction = { kind: 'startle', left: 1.2, at }; if (this.pause > 0) this.start(toward(p.pos, this.pos));
    if (p.using?.thing.def.climbs) return p.fall(e, 3); if (p.onStairs || w.near({ ...p.pos, y: p.pos.y + 0.5 }, 0.8, t => t.def.guards_drop && t.weak).length) return p.trip(e); if ((p.traits.nervous ?? 0.3) > 0.7) return p.flee(at, e); if (!p.fleeing && !bathing(p)) this.aside(p, toward(at, p.pos), 1.3, e);
  }
  aside(p, yaw, far, cause) { p.goTo({ x: p.pos.x + Math.sin(yaw) * far, y: p.room.min.y, z: p.pos.z + Math.cos(yaw) * far }, { run: true, why: cause }); p.bring(cause, p.room); }

  notice() {
    const w = this.world, k = this.k; for (const p of w.people) {
      if (!p.able || p.fleeing || p.onStairs || p === this.held || p.room !== this.room || !facing(p, this.pos)) continue; const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 14 || !p.sees(this.pos)) continue;
      if (d < 10 && this.scares(p)) { p.flee({ ...this.pos }, this.cause); continue; } if (!k.lift || this.v < 2 || p === this.catcher || settled(p)) continue;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), along = dx * s + dz * c, side = dx * c - dz * s, wide = k.wide + 0.7; if (along < 0 || along > this.v * (k.wide > 0.5 ? 1.4 : 0.6) + 1 || Math.abs(side) > wide || p.dodging > w.time) continue; p.dodging = w.time + 1; this.aside(p, this.yaw + (side < 0 ? -1 : 1) * Math.PI / 2, wide + 0.9 - Math.abs(side), this.cause);
    }
    if (this.kind === 'dog') this.chase();
  }
  scares(p) { return this.kind === 'bees' && p.traits.allergy === 'stings' || quirk(this.world, p, 'beasts') || (p.traits.nervous ?? 0.3) > this.k.shy; }

  chase() {
    const w = this.world, c = this.catcher; if (c) { const d = flat(c.pos, this.pos); if (!c.able || c.fleeing || w.time > this.until) { this.catcher = null; return; } if (d < 1.1 && this.bolt <= 0 && c.room === this.room) { this.catcher = null; this.held = c; this.left = 0; c.leave(); c.idle = 6; c.bring(w.emit('caught', { at: this.pos, who: c, animal: this.kind, cause: this.cause }), this.room); return; } if (w.time > this.again) { this.again = w.time + 0.8; c.goTo({ ...this.pos }, { run: true, why: this.cause }); } return; }
    if (w.time - this.born < 0.6) return; const p = w.people.filter(q => q.able && !q.fleeing && !q.job && !this.tried.has(q) && q.room === this.room && flat(q.pos, this.pos) < 12 && (quirk(w, q, 'dog') || q.role !== 'guest' || q.traits.curious > 0.6) && !this.scares(q) && facing(q, this.pos) && q.sees(this.pos)).sort((a, b) => quirk(w, b, 'dog') - quirk(w, a, 'dog') || flat(a.pos, this.pos) - flat(b.pos, this.pos))[0]; if (!p) return;
    this.catcher = p; this.tried.add(p); this.until = w.time + 12; this.again = w.time + 0.8; p.bring(w.emit('chases', { at: p.pos, who: p, animal: this.kind, cause: this.cause }), this.room); p.goTo({ ...this.pos }, { run: true, why: this.cause });
  }
}

export function hitch(w, sleigh, e) {
  const cause = w.emit('strains', { thing: sleigh, animal: 'horses', loud: 0.25, cause: e }), a = new Animal(w, 'horses', sleigh.pos, cause), { yaw, up } = lie(sleigh), p = sleigh.pos; if (up < 0.8) return;
  a.yaw = sleigh.yaw = yaw; a.enter(p.x, p.z, sleigh.room); a.harness = sleigh; if (a.free(yaw, TRACE + 3) < TRACE + 1 && a.turn(yaw, TRACE + 3, 2.7) < TRACE + 1) return; const x = p.x + Math.sin(a.yaw) * TRACE, z = p.z + Math.cos(a.yaw) * TRACE; a.enter(x, z, a.reach({ x, z })); Object.assign(a, { left: 6, bolt: 0, v: 0 }); w.animals.push(a);
}
