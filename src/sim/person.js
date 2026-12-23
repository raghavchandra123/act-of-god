import { FLUIDS } from './materials.js';
import { route, vacant } from './nav.js';
import { Animal } from './animals.js';
import { rules } from './hazards.js';
import { shuns, upsets } from './upsets.js';
import { graze } from './worn.js';
import { HOLD, ONLY, INSIDE, WORK, places, spent, cloth, enfold, during, stepRides, stepTrapped, sink, dose, relight, thinIce } from './uses.js';
import { duel, pinned, remedy, underfoot } from './habits-public.js';
import { heed, keen, may, mayEat, stepBackrooms } from './habits-backrooms.js';
import { stepOutside, postAt } from './habits-outside.js';

const WALK = 1.35, RUN = 3.8;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const DANGER = new Set(['ignite', 'explosion', 'alarm', 'eruption', 'pressure_burst', 'slide', 'guard_fires']);
const JOBS = {
  engineer: new Set(['dark', 'fuse_trips', 'leak', 'short', 'stuck', 'runaway', 'live_end', 'switched_off', 'feedback_howl', 'snap', 'swing', 'weaken', 'trapped', 'banging', 'springs', 'unbalanced', 'hisses']),
  cleaner: new Set(['spill', 'shatter', 'pane_breaks', 'scatter', 'askew', 'topple', 'food_ruined', 'burst_open', 'knocked_off', 'fumbles', 'overflows']),
  guard: new Set(['opened', 'explosion', 'body_found', 'argument', 'fall', 'crash', 'blade_flies', 'bang', 'launch']),
  chef: new Set(['food_ruined', 'boiling', 'eruption', 'flame_out'])
};
const GLANCE = new Set(['snap', 'swing', 'fall']), RELIGHT = new Set(['flame_out']);

export class Person {
  constructor(world, { name, role = 'guest', traits = {}, at, target = false, allowed = null }) {
    this.world = world; this.id = world.nextId++; this.name = name; this.role = role; this.traits = traits; this.target = target; this.allowed = allowed;
    this.pos = { x: at.x, y: at.y ?? 0, z: at.z }; this.room = world.roomAt(this.pos); this.yaw = 0; this.path = []; this.goal = null; this.speed = 0; this.state = 'idle'; this.idle = world.random() * 3; this.wander = true;
    this.dead = null; this.freeze = 0; this.down = 0; this.fleeing = null; this.wet = 0; this.drunk = 0; this.alert = 0; this.panic = 0; this.exposure = 0; this.feelings = new Map(); this.seen = new Set(); this.recent = []; this.reaction = null; this.glance = null; this.heldBy = null; this.using = null; this.moves = [];
  }

  get able() { return !this.dead && this.down <= 0 && !this.trapped && !this.falling; }

  goTo(at, { run = false, then = null, why = null } = {}) {
    if (pinned(this)) return false;
    const room = this.world.roomAt(at) ?? this.room, step = this.onStairs && this.stair, path = route(this.world, step || this.pos, step ? landing(step) : this.room, at, room); if (step) path?.unshift(step);
    if (!path) this.world.lost = (this.world.lost ?? 0) + 1; else this.world.routes = (this.world.routes ?? 0) + 1;
    this.leave(); this.path = path ?? []; this.goal = { at, room, run, then, why }; this.state = path ? (run ? 'run' : 'walk') : 'idle'; if (!path) this.goal = null; return !!path;
  }

  goUse(thing, verb, opts = {}) {
    if (!opts.why && !WORK.has(verb) && spent(thing, verb)) return false; const go = at => { const going = this.goTo(at, { ...opts, then: () => this.use(thing, verb) }); if (going) this.goal.use = thing; return going; }, post = postAt(thing, verb); if (!post && !WORK.has(verb) && !INSIDE.has(verb)) for (const at of places(this.world, this, thing)) if (go(at)) return true;
    const reach = Math.max(thing.half.x, thing.half.z) + 0.55, p = thing.pos, a = Math.atan2(this.pos.x - p.x, this.pos.z - p.z), onIt = INSIDE.has(verb) || (verb === 'relax' && !!(thing.def.bathes || thing.def.traps));
    let at = { x: p.x + Math.sin(a) * (onIt ? 0 : reach), y: thing.room.min.y, z: p.z + Math.cos(a) * (onIt ? 0 : reach) }; const r = thing.room;
    if (thing.def.guards_drop || onIt) at = { x: p.x, y: r.min.y, z: p.z }; at = post ?? at; at.x = Math.min(r.max.x - 0.3, Math.max(r.min.x + 0.3, at.x)); at.z = Math.min(r.max.z - 0.3, Math.max(r.min.z + 0.3, at.z));
    return go(at);
  }

  bring(event, room) { this.moves = [...this.moves.slice(-3), { event, room: room ?? this.room }]; }
  leave() { this.held = 0; this.using = null; this.goal = null; this.path = []; if (this.state !== 'down') this.state = 'idle'; }

  use(thing, verb) {
    const w = this.world; if (thing.gone) return; const e = w.emit('uses', { thing, at: this.pos, who: this, verb, cause: thing.cause });
    this.using = { thing, verb, left: (HOLD[verb] ?? 6) * (0.7 + w.random() * 0.6), cause: e }; this.state = 'use'; const p = thing.pos; if (flat(p, this.pos) > 0.3) this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.recent.push(thing); if (this.recent.length > 10) this.recent.shift(); this.stay = thing.room === this.lastRoom ? (this.stay ?? 0) + 1 : 1; this.lastRoom = thing.room; if (this.tour?.at(-1) !== thing.room) this.tour = [...(this.tour ?? []), thing.room].slice(-3);
    if (thing.scorching && !['admire', 'look', 'warm'].includes(verb)) { w.emit('burnt_hand', { at: this.pos, who: this, loud: 0.6, cause: thing.scorching }); this.leave(); this.reaction = { kind: 'yelp', left: 1.5 }; return; }
    if (thing.charged || (thing.live && w.powered(thing))) return this.electrocute((thing.charged ?? thing.live).cause);
    if (verb === 'lean' && thing.weak) { const f = w.emit('gives_way', { thing, loud: 0.8, who: this, cause: w.events.findLast(x => x.thing === thing && x.kind === 'weaken') ?? thing.cause, also: this.shoved && w.time - this.shoved.time < 1 ? [this.shoved] : [] }); w.release(thing, f); return this.fall(f); }
    if (verb === 'smoke' || verb === 'light') { w.embers.push({ at: { x: this.pos.x, y: this.pos.y + 1.4, z: this.pos.z }, r: 0.15, heat: 40, left: 2, small: true, cause: e }); }
    if (verb === 'eat' || verb === 'drink') this.swallow(thing, e); if (['eat', 'drink', 'use'].includes(verb)) dose(w, this, thing); if (verb === 'light') relight(w, thing, this, e);
    if (verb === 'repair' && this.job) w.after(this.using.left * 0.9, () => { if (this.using?.thing === thing && this.able) mend(w, thing, this, e); });
    if (verb === 'clean' && this.job) w.after(this.using.left * 0.9, () => { if (this.using?.thing === thing && this.able) tidy(w, thing.pos, this, e); });
  }

  swallow(thing, e) {
    const allergen = thing.tainted ?? thing.def.allergen;
    if (allergen && allergen === this.traits.allergy) this.world.after(6, () => { if (this.dead) return; const s = this.world.emit('allergic', { at: this.pos, who: this, loud: 0.6, cause: thing.taintCause ?? e }); this.down = 99; this.state = 'down'; this.world.after(25, () => this.treated || this.die('allergic reaction', s)); });
    if (thing.poison) this.world.after(12, () => this.die('poisoned', thing.poison)); if (['champagne', 'wine', 'spirits'].includes(thing.def.holds?.fluid)) { thing.litres = Math.max(0, thing.litres - 0.15); this.drunk = Math.min(1, this.drunk + 0.18); } if (thing.drowsy) this.world.after(12, () => this.doze(thing.drowsy));
  }

  options() {
    const w = this.world; return [...w.things.values()].filter(t => !t.gone && !this.recent.includes(t) && !shuns(this, t) && (!this.allowed || this.allowed.has(t.room.id)) && mayEat(this, t) && !t.burning && !w.people.some(p => p !== this && p.using?.thing === t && t.def.seats))
      .flatMap(t => t.def.draws.filter(v => HOLD[v] && (!(v in ONLY) || ONLY[v] === this.role) && (v !== 'light' || !t.lit) && !(t.ride && v === 'ride') && (v !== 'smoke' || this.traits.smoker) && (WORK.has(v) || !spent(t, v)) && may(w, this, t, v)).map(verb => ({ thing: t, verb, score: (1 + (this.traits.likes?.includes(verb) ? 3 : 0) + (ONLY[verb] === this.role ? 3 : 0)) * (DULL.has(verb) ? 0.45 : keen(this, verb)) * (t.room === this.room ? (this.stay >= (this.target ? 1 : 2) ? 0.1 : 2) : this.tour?.includes(t.room) ? 0.3 : 1) * (0.3 + w.random()) / (1 + flat(t.pos, this.pos) * 0.05) })));
  }

  cover(thing, cause) { if (this.dead || this.under === thing) return; this.under = thing; this.knock(9, this.world.emit('covered', { thing, at: this.pos, who: this, loud: 0.3, cause })); }
  hurt({ energy, how, cause, thing }) {
    if (how === 'crushed' && cloth(thing)) return this.cover(thing, cause);
    if (this.dead) return; const lethal = how === 'stabbed' ? 90 : how.startsWith('shot') ? 10 : 350;
    if (energy >= lethal) this.die(how, cause, thing); else if (energy > 45 && !(this.world.time - this.hurtAt < 0.25)) { this.hurtAt = this.world.time; this.knock(4 + energy / 60, this.world.emit('hurt', { at: this.pos, who: this, how, loud: 0.5, cause })); }
  }
  scorch(f, dt) { this.exposure += dt; if (this.exposure > 0.4 && !this.fleeing) this.flee(f.at, f.cause); if (this.exposure > 3.5) this.die('burned', f.cause); }
  trip(cause, { skip = null } = {}) { if (this.dead) return; if (this.onStairs) return this.tumble(cause); const w = this.world, rail = w.near({ ...this.pos, y: this.pos.y + 0.5 }, 0.8, t => t.def.guards_drop && t.weak)[0]; if (rail) { w.release(rail, cause); return this.fall(cause); } const hard = this.goal?.run && w.near({ ...this.pos, y: this.pos.y + 0.5 }, 0.8, t => t !== skip && t.def.mass > 60 && !t.def.soft)[0]; if (hard) return this.die('cracked their head', cause, hard); this.knock(3.5, cause); }
  shot(zone, cause) { if (zone === 'heel') return this.trip(this.world.emit('heel_snaps', { at: this.pos, who: this, loud: 0.3, cause })); if (!graze(this.world, this, zone, cause)) this.die('shot', cause); }
  electrocute(cause) { this.die('electrocuted', cause); }
  doze(cause) { if (!this.able) return; const u = this.using; this.asleep = true; const e = this.world.emit('dozes_off', { at: this.pos, who: this, cause }); this.knock(45, e, u); }
  knock(seconds, cause, u = this.using) { if (this.dead) return; sink(this.world, this, u, cause); this.leave(); this.down = Math.max(this.down, seconds); this.state = 'down'; this.downCause = cause; }

  tumble(cause) {
    if (this.tumbling) return; const l = this.stair?.link, foot = !l ? { ...this.pos, y: this.room.min.y } : l.at.y <= l.end.y ? l.at : l.end, room = !l ? this.room : foot === l.at ? l.a : l.b, run = !!this.goal?.run, e = this.world.emit('tumbles', { at: this.pos, who: this, loud: 0.6, cause });
    this.leave(); this.down = 99; this.state = 'down'; this.downCause = e; this.tumbling = { foot, room, run, from: this.pos.y - foot.y, cause: e };
  }

  roll(dt) {
    const { foot, room, run, from, cause } = this.tumbling, w = this.world, dx = foot.x - this.pos.x, dy = foot.y - this.pos.y, dz = foot.z - this.pos.z, d = Math.hypot(dx, dy, dz), v = 4.2 * dt; if (d > v) { this.pos = { x: this.pos.x + dx / d * v, y: this.pos.y + dy / d * v, z: this.pos.z + dz / d * v }; return; }
    this.pos = { x: foot.x, y: foot.y, z: foot.z }; this.room = room; this.onStairs = false; this.stair = this.tumbling = null; this.down = 14;
    const hard = w.near({ ...foot, y: foot.y + 0.5 }, 0.9, t => t.def.mass > 60 && !t.def.soft)[0], glass = [...w.things.values()].find(t => t.shards?.sharp && t.room === room && flat(t.pos, foot) < t.shards.r + 0.5), wet = w.puddles.find(q => q.room === room && flat(q.at, foot) < q.r + 0.3), dark = !room.lamps && room.darkBy;
    const worse = [from > 3, run, this.drunk > 0.5, hard, glass, wet, dark, cause.cause?.kind !== 'heel_snaps'].filter(Boolean).length, e = w.emit('thud', { at: foot, room, who: this, loud: 0.8, cause, also: [hard?.cause, glass?.shards.cause, wet?.cause, dark].filter(Boolean) }); if (worse >= 2) this.die('fell', e, hard ?? null);
  }

  fall(cause, height = null) {
    const w = this.world, out = this.pos.z + 1.4, below = [...w.rooms.values()].filter(r => r.min.y < this.pos.y - 1 && this.pos.x >= r.min.x && this.pos.x <= r.max.x && out >= r.min.z && out <= r.max.z).sort((a, b) => b.min.y - a.min.y)[0], drop = height ?? (below ? this.pos.y - below.min.y : this.pos.y);
    this.leave(); if (below && height === null) { this.pos = { x: this.pos.x, y: below.min.y, z: Math.min(Math.max(this.pos.z + 1.4, below.min.z + 0.3), below.max.z - 0.3) }; this.room = below; }
    const soft = w.near(this.pos, 0.8, t => t.def.soft || t.type === 'roof_snow').length > 0; w.emit('thud', { at: this.pos, who: this, loud: 0.8, cause });
    if (drop > 4.5 && !soft) this.die('fell', cause); else this.knock(3 + drop * 3, cause);
  }

  die(how, cause, thing = null) {
    if (this.dead) return; const down = this.down, buried = thing?.def.mount === 'roof' && thing.def.slides; this.leave(); this.down = down; this.state = 'dead'; const w = this.world, witnesses = w.people.filter(p => p !== this && p.able && p.room === this.room && p.sees(this.pos));
    const also = [this.moves.findLast(m => m.room === this.room && w.time - m.event.time > 2 && w.time - m.event.time < 90)?.event, this.down > 0 && this.downCause].filter(Boolean), event = w.emit('death', { also, at: this.pos, room: this.room, thing, who: this, how, loud: 0.5, cause, witnesses }); this.dead = { how, event, time: w.time, witnesses, found: false, hidden: !!buried };
  }

  flee(from, cause) {
    const w = this.world; if (this.fleeing || this.dead) return; const rooms = w.links.filter(l => l.open && (l.a === this.room || l.b === this.room)).map(l => (l.a === this.room ? l.b : l.a)).filter(r => !w.puddles.some(q => q.burning && q.room === r)); const to = rooms.sort((a, b) => mid(b, from) - mid(a, from))[0] ?? this.room;
    this.fleeing = { cause, left: 14 }; this.panic = 1; const away = Math.atan2(this.pos.x - from.x, this.pos.z - from.z), r = to; const at = to === this.room ? { x: clamp(this.pos.x + Math.sin(away) * 6, r.min.x + 0.5, r.max.x - 0.5), y: r.min.y, z: clamp(this.pos.z + Math.cos(away) * 6, r.min.z + 0.5, r.max.z - 0.5) } : { x: (r.min.x + r.max.x) / 2, y: r.min.y, z: (r.min.z + r.max.z) / 2 };
    this.fleeing.to = at; this.goTo(at, { run: true, why: cause }); this.bring(w.emit('flees', { at: this.pos, who: this, loud: 0.5, cause }), r);
  }

  sees(at) { if (this.world.roomAt(at) !== this.room) return false; const a = Math.atan2(at.x - this.pos.x, at.z - this.pos.z), d = Math.abs(((a - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI), far = (this.room.lamps || this.room.outdoors ? 14 : 6) * (this.room.sight ?? 1); return flat(at, this.pos) < 2.5 || (d < 1.25 && flat(at, this.pos) < far); }

  step(dt) {
    if (this.dead || this.falling) return; const w = this.world; if (this.trapped) return stepTrapped(w, this, dt); if (this.glance && (this.glance.left -= dt) <= 0) this.glance = null; this.reaction && (this.reaction.left -= dt) <= 0 && (this.reaction = null); this.panic = Math.max(0, this.panic - dt * 0.05); this.exposure = Math.max(0, this.exposure - dt * 0.3); if (this.fleeing && (this.fleeing.left -= dt) <= 0) this.fleeing = null;
    if (this.tumbling) return this.roll(dt); if (this.down > 0) { if (this.down < 90) this.down -= dt; if (this.down <= 0) { this.state = 'idle'; this.asleep = false; const f = this.fleeing; if (f) this.goTo(f.to, { run: true, why: f.cause }); } this.ground(dt); return; }
    if (this.freeze > 0 && !this.fleeing) { this.freeze -= dt; this.speed = 0; this.ground(dt); return; }
    if (this.path.length) this.walk(dt); else if (this.goal) { const g = this.goal; this.goal = null; this.state = 'idle'; g.then?.(); } else if (this.using) { this.using.left -= dt; if (during(w, this, dt) || !this.using) { this.ground(dt); return; } if (this.using.thing.gone || this.using.left <= 0) this.leave(); else if (this.using.thing.charged) this.electrocute(this.using.thing.charged.cause); else if (this.using.thing.weak && this.using.verb === 'lean') this.use(this.using.thing, 'lean'); } else if ((this.idle -= dt) <= 0) { this.idle = 2 + w.random() * 5; if (this.wander) { const o = this.options().sort((a, b) => b.score - a.score)[0]; if (o) this.goUse(o.thing, o.verb); } }
    this.ground(dt);
  }

  walk(dt) {
    const n = this.path[0], dx = n.x - this.pos.x, dy = n.y - this.pos.y, dz = n.z - this.pos.z, d = Math.hypot(dx, dy, dz), v = (this.goal?.run || this.hurry ? RUN : WALK) * (1 - this.drunk * 0.25); this.speed = v;
    if (d <= v * dt + 0.02) { this.pos = { x: n.x, y: n.y, z: n.z }; this.path.shift(); const r = n.link ? landing(n) : this.world.roomAt(this.path[0] ?? n); if (n.link) this.onStairs = false; if (r) this.room = r; if (!this.path.length) this.speed = 0; return; }
    this.onStairs = !!n.stairs; this.stair = n.stairs ? n : null; this.pos = { x: this.pos.x + (dx / d) * v * dt, y: this.pos.y + (dy / d) * v * dt, z: this.pos.z + (dz / d) * v * dt }; this.yaw = Math.atan2(dx, dz); const r = this.world.roomAt(this.pos); if (r && !n.stairs && Math.abs(r.min.y - this.pos.y) < 1) this.room = r;
  }

  ground(dt) {
    const w = this.world; for (const q of w.puddles) {
      if (q.room !== this.room || flat(q.at, this.pos) > q.r || this.pos.y > q.at.y + 0.3) continue; if (q.live && !q.frozen) return this.electrocute(q.shock ?? q.live.cause); if (q.burning) { this.scorch({ at: q.at, cause: q.burning.cause }, dt * 3); if (this.dead) return; } if (this.path.length && this.down <= 0) this.slip(q.frozen ? 0.9 : FLUIDS[q.fluid].slip, q.cause, dt, q.frozen ? 'ice' : q.fluid);
    }
    if (!this.path.length || this.down > 0) return; if (underfoot(w, this)) return; for (const q of w.wires) { if (q.left <= 0 || (this.wired ?? -9) > w.time - 2) continue; const dx = q.b.x - q.a.x, dz = q.b.z - q.a.z, k = Math.min(1, Math.max(0, ((this.pos.x - q.a.x) * dx + (this.pos.z - q.a.z) * dz) / (dx * dx + dz * dz || 1))), y = q.a.y + (q.b.y - q.a.y) * k - this.pos.y; if (y < 0 || y > 1.7 || Math.hypot(q.a.x + dx * k - this.pos.x, q.a.z + dz * k - this.pos.z) > 0.25) continue; q.left--; this.wired = w.time; return this.trip(w.emit('trips', { at: this.pos, who: this, loud: 0.5, cause: q.cause })); }
    for (const t of w.things.values()) { if (t.gone || t.room !== this.room) continue; if (t.scattered && flat(t.pos, this.pos) < t.scattered.r) this.slip(t.scattered.slip, t.scattered.cause, dt, t.def.scatters); if (t.cause && t.def.trips && t.half.y < 0.5 && t.gap({ ...this.pos, y: t.pos.y }) < 0.25) this.slip(0.6, t.cause, dt, t.type); if (this.dead || this.down > 0) return; }
  }

  dodge(e) {
    const w = this.world, t = e.thing, d = e.toward, n = { x: d.z, z: -d.x }, p = this.pos, r = this.room, next = this.path[0]; if (!next || this.onStairs) return false;
    const dx = p.x - t.pos.x, dz = p.z - t.pos.z, off = dx * n.x + dz * n.z, ahead = dx * d.x + dz * d.z, half = Math.abs(n.x) * t.half.x + Math.abs(n.z) * t.half.z + 0.5, on = ((next.x - p.x) * n.x + (next.z - p.z) * n.z) / (flat(next, p) || 1), outside = Math.abs(off) > half; if (ahead < 0 || ahead > t.half.y * 2 + 0.6 || outside && (on * off > 0 || Math.abs(off) > half + 2)) return false;
    const side = off + on * 0.4 < 0 ? -1 : 1, out = !outside && [side, -side].map(s => ({ x: p.x + n.x * (s * half - off), y: p.y, z: p.z + n.z * (s * half - off) })).find(q => q.x > r.min.x + 0.2 && q.x < r.max.x - 0.2 && q.z > r.min.z + 0.2 && q.z < r.max.z - 0.2 && vacant(w, r, q)); if (!out && !outside) return false;
    const stop = () => { this.hurry = false; if (this.able && !this.fleeing) this.freeze = Math.max(this.freeze, 1.2); }; this.dodged = { thing: t, time: w.time }; this.reaction = { kind: 'startle', left: 1.2, at: { ...t.pos } }; w.emit('startled', { at: p, who: this, cause: e });
    if (out) { this.path.unshift(out); this.hurry = true; this.freeze = 0; w.after(flat(out, p) / RUN + 0.05, stop); } else stop(); return true;
  }

  slip(grip, cause, dt, on = null) {
    if (this.careful > this.world.time) return; const run = this.goal?.run, odds = grip * (run ? 3.6 : 1.8) * (1 + this.drunk * 2 + (this.traits.clumsy ?? 0)) * dt; if (this.world.random() > odds) return; const w = this.world, e = w.emit('slipped', { at: this.pos, who: this, on, loud: 0.6, cause }), hard = w.near({ ...this.pos, y: this.pos.y + 0.5 }, 0.7, t => t.def.mass > 60 && !t.def.soft)[0];
    if (this.onStairs) return this.tumble(e); if (run && hard) return this.die('cracked their head', e, hard); this.knock(run ? 6 : 3, e); this.careful = this.world.time + this.down + 3;
  }
}

const DULL = new Set(['use', 'open', 'carry', 'walk', 'hide', 'smell', 'feed', 'pet', 'look']);
const landing = n => (flat(n, n.link.at) < 0.1 ? n.link.a : n.link.b);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mid = (r, p) => Math.hypot((r.min.x + r.max.x) / 2 - p.x, (r.min.z + r.max.z) / 2 - p.z);

function mend(w, thing, who, cause) {
  thing.leak = 0; thing.venting = null; thing.live = null; thing.cut = false; thing.dark = false; thing.weak = false; thing.runaway = false; thing.surprise = false; thing.jammed = false; thing.askew = false; for (const p of Object.values(thing.parts)) if (['light', 'switch', 'valve', 'cable', 'breaker', 'latch', 'grab', 'brake', 'step'].includes(p.role) || p.role === 'support' && thing.fixed) p.broken = false; if (thing.def.power) thing.on = thing.def.power.on;
  remedy(thing); if (thing.type === 'fuse_box') for (const c of w.circuits.values()) Object.assign(c, { on: true, fused: true, trip: null }); w.emit('repaired', { thing, who, cause });
}
function tidy(w, at, who, cause) { w.puddles = w.puddles.filter(q => flat(q.at, at) > q.r + 1.2 || q.burning); for (const t of w.near(at, 1.5)) { t.shards = null; t.scattered = null; t.askew = false; } w.emit('cleaned', { at, who, cause }); }

export class Crowd {
  constructor(world) { this.world = world; this.jobs = []; this.tick = 0; world.drips = []; }

  hear(e) {
    const w = this.world; upsets(w, e); if (e.kind === 'fall' && e.thing?.def.drapes && e.thing.def.mount === 'ceiling') enfold(w, e); rules(w, e); heed(w, e); if (e.kind === 'animal_loose') return void w.animals.push(new Animal(w, e.animal, e.thing.pos, e)); if (['uses', 'flees', 'shot', 'startled', 'investigates', 'answers', 'dozes_off', 'freed', 'gadget', 'paged', 'seasoned', 'strung'].includes(e.kind) || FLUIDS[e.fluid]?.unnoticed || !e.at && !e.room) return;
    if (e.kind === 'alarm') return void w.after(1, () => { for (const p of w.people) if (p.able) { p.goTo({ ...(w.exit ?? { x: 0, y: 0, z: 0 }), x: (w.exit?.x ?? 0) + (w.random() - 0.5) * 4 }, { run: p.traits.nervous > 0.5, why: e }); p.idle = 30; p.bring(e, w.roomAt(p.goal?.at ?? p.pos)); } });
    const at = e.at ?? { x: (e.room.min.x + e.room.max.x) / 2, y: e.room.min.y, z: (e.room.min.z + e.room.max.z) / 2 };
    const aware = w.people.filter(p => p.able && p !== e.who && (e.loud * 12 * (w.carry ?? 1) * (w.joins(p.room, e.room) ? 1 : 0.45) > flat(p.pos, at) && Math.abs(p.pos.y - at.y) < 6 || (e.at && p.sees(at))));
    w.after(0.35, () => this.react(e, at, aware.filter(p => p.able)));
  }

  react(e, at, aware) {
    const w = this.world, sudden = e.loud >= 1.1, spooky = e.thing?.def.startling && ['ping', 'tear', 'topple', 'bang', 'launch'].includes(e.kind);
    for (const p of aware) {
      if (e.toward && !p.fleeing && p.dodge(e) || p.dodged?.thing === e.thing && w.time - p.dodged.time < 2) continue; const near = flat(p.pos, at); if ((['snap', 'swing', 'fall', 'grip_lost'].includes(e.kind) || e.falls) && near < 3 && at.y > p.pos.y + 1.2) { p.freeze = 1.3; p.reaction = { kind: 'look_up', left: 1.3, at }; continue; } if (GLANCE.has(e.kind) && p.room === e.room && !p.fleeing) p.glance ??= { at, left: 0.9 + p.id % 4 * 0.2 }; if (p.traits.jumpy > 0.6 && p.role === 'guard' && sudden && near < 12 && !p.fired) { p.fired = true; this.guardFires(p, at, e); continue; } if ((sudden || spooky) && !p.fleeing) { p.reaction = { kind: 'startle', left: 1.2, at }; p.freeze = Math.max(p.freeze, 0.7); w.emit('startled', { at: p.pos, who: p, cause: e }); }
      if ((spooky || sudden) && (p.traits.nervous ?? 0.3) > 0.7) { p.flee(at, e); continue; } if (DANGER.has(e.kind) && e.kind !== 'guard_fires' && near < (e.kind === 'ignite' ? 7 : 12)) { if (e.kind !== 'ignite' || p.sees(at)) p.flee(at, e); continue; } if (e.kind === 'death' || e.kind === 'body_found') { p.panic = 1; if (p.role !== 'guard') p.flee(at, e); }
    }
    const role = Object.keys(JOBS).find(r => JOBS[r].has(e.kind) && w.people.some(p => p.role === r && !p.dead)); if (role && !this.jobs.some(j => j.role === role && flat(j.at, at) < 1.5 && Math.abs(j.at.y - at.y) < 2)) this.jobs.push({ role, at, thing: e.thing, room: e.room, cause: e, since: w.time });
    if (e.kind === 'ping' && e.thing?.type === 'telephone' || e.thing?.type === 'telephone' && e.kind === 'switched_on') { const who = e.thing.owner?.able ? e.thing.owner : aware.sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0]; if (who) { e.thing.claimed = w.time + 15; who.goUse(e.thing, 'answer', { why: e }); who.bring(w.emit('answers', { at: who.pos, who, cause: e }), e.thing.room); } return; }
    if (e.loud >= 0.3 && !DANGER.has(e.kind) && e.kind !== 'death' && !(e.thing?.claimed > w.time)) { const c = aware.filter(p => !p.fleeing && !p.goal?.why && !p.job && !(p.dodged?.thing === e.thing && w.time - p.dodged.time < 2) && !(e.thing && (p.using?.thing === e.thing || p.goal?.use === e.thing)) && (p.traits.curious ?? 0.4) > 0.25).sort((a, b) => (b.traits.curious ?? 0.4) - (a.traits.curious ?? 0.4) || flat(a.pos, at) - flat(b.pos, at))[0]; if (c && !(this.lastLook > w.time - 1.5)) { this.lastLook = w.time; if (e.thing) e.thing.claimed = w.time + 4; const a = Math.atan2(c.pos.x - at.x, c.pos.z - at.z), r = (e.thing ? Math.max(e.thing.half.x, e.thing.half.z) : 0) + 0.8; c.bring(w.emit('investigates', { at: c.pos, who: c, cause: e }), e.room); c.goTo({ x: at.x + Math.sin(a) * r, y: e.room?.min.y ?? at.y, z: at.z + Math.cos(a) * r }, { why: e }); c.wasIdle = c.idle = 5; } }
    const owner = e.thing?.owner; if (owner?.able && ['burst_open', 'shatter', 'topple', 'fall', 'food_ruined'].includes(e.kind) && owner !== e.who) { const near = w.people.filter(p => p !== owner && p.able && p.room === e.room && flat(p.pos, at) < 3.5).sort((a, b) => (owner.feelings.get(a) ?? 0) - (owner.feelings.get(b) ?? 0) || flat(a.pos, at) - flat(b.pos, at))[0]; if (near) this.argue(owner, near, e); }
  }

  argue(a, b, cause) { const w = this.world; a.goTo({ x: b.pos.x + 0.7, y: b.pos.y, z: b.pos.z }, { why: cause, then: () => { if (b.dead) return; if (!b.able) return void w.after(Math.max(b.down, 1) + 0.5, () => a.able && !b.dead && this.argue(a, b, cause)); const was = a.feelings.get(b) ?? 0, now = was - 0.35; a.feelings.set(b, now); b.feelings.set(a, (b.feelings.get(a) ?? 0) - 0.25); const e = w.emit('argument', { at: a.pos, who: a, with: b, loud: 0.7, cause }); if (now < -0.55 && duel(w, a, b, e)) return; b.leave(); if (now < -0.7) { b.shoved = w.emit('shove', { at: b.pos, who: a, with: b, loud: 0.4, cause: e }); const rail = w.near({ ...b.pos, y: b.pos.y + 0.5 }, 1, t => t.def.guards_drop)[0]; if (rail?.weak) b.use(rail, 'lean'); else b.knock(4, e); } } }); }

  guardFires(p, at, cause) { const w = this.world, a = Math.atan2(at.x - p.pos.x, at.z - p.pos.z); p.yaw = a; p.leave(); p.reaction = { kind: 'aim', left: 2 }; w.after(0.5, () => { if (!p.able || w.time - p.disarmed < 60) return; const e = w.emit('guard_fires', { at: p.pos, who: p, loud: 1.8, cause }); w.strike({ x: p.pos.x + Math.sin(a) * 0.6, y: p.pos.y + 1.3, z: p.pos.z + Math.cos(a) * 0.6 }, { x: Math.sin(a), y: -0.03, z: Math.cos(a) }, 500, e); const v = w.people.find(q => q.dead?.event.cause === e); if (v) v.dead.how = v.dead.event.how = 'shot by a guard'; }); }

  step(dt) {
    const w = this.world; stepRides(w, dt); stepBackrooms(w, dt); stepOutside(w, dt); if (this.tick % 6 === 0) thinIce(w); for (const p of w.people) p.step?.(dt); for (const a of w.animals) a.step(dt); if (++this.tick % 12) return;
    for (const p of w.people) { if (!p.able || !p.sees) continue; const r = p.room, thick = (r.air.gas + r.air.flour * 0.2) / r.volume; if (thick > 0.04 && !p.traits.noNose && !p.fleeing) { const e = w.emit('smells_gas', { at: p.pos, who: p, cause: w.events.findLast(x => x.kind === 'leak' && x.fluid === 'gas') }); p.flee(p.pos, e); } if (r.air.smoke / r.volume > 0.02 && !p.fleeing) p.flee(p.pos, w.events.findLast(x => x.kind === 'ignite')); if (r.air.smoke / r.volume > 0.12) { p.exposure += 0.25; if (p.exposure > 8) p.die('smoke', w.events.findLast(x => x.kind === 'ignite')); }
      for (const d of w.people) if (d.dead && !d.dead.found && !d.dead.hidden && d !== p && p.sees(d.pos)) { d.dead.found = true; d.dead.foundBy = p; w.emit('body_found', { at: d.pos, who: p, body: d, loud: 1, cause: d.dead.event }); } }
    for (const j of this.jobs) { if (j.who?.able && j.who.job === j) { if (!j.who.goal && !j.who.using) { j.done = true; j.who.job = null; } continue; } const who = w.people.filter(p => p.role === j.role && p.able && !p.job && !p.fleeing && !p.carrying).sort((a, b) => flat(a.pos, j.at) - flat(b.pos, j.at))[0]; if (!who) continue; j.who = who; who.job = j; const verb = j.role === 'engineer' ? 'repair' : j.role === 'guard' ? 'look' : RELIGHT.has(j.cause.kind) ? 'light' : 'clean'; const box = j.cause.kind === 'fuse_trips' && [...w.things.values()].find(t => t.type === 'fuse_box' && !t.gone), thing = box || j.thing; if (thing && !thing.gone) who.goUse(thing, verb, { why: j.cause }); else who.goTo({ ...j.at, y: j.room?.min.y ?? j.at.y }, { why: j.cause, then: () => { who.using = null; w.after(5, () => who.able && j.role === 'cleaner' && tidy(w, j.at, who, j.cause)); } }); }
    this.jobs = this.jobs.filter(j => !j.done && w.time - j.since < 90);
  }
}
