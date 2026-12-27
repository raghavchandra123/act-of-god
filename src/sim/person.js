import { FLUIDS } from './materials.js';
import { climb, closed, flightAt, flightOf, inDoor, mouth, route, steps, stretch, vacant } from './nav.js';
import { detour, pass, queued, stepDoors } from './doors.js';
import { Animal } from './animals.js';
import { rules } from './hazards.js';
import { mishaps, setup, drawn, land, minded, gawks, balks, blazes, barred, dreads, looks, FIREMEN, reveal, readSecret, rehang, stepHoists, giveWay } from './mishaps.js';
import { byPlayer, jump, shuns, upsets } from './upsets.js';
import { graze } from './worn.js';
import { HOLD, ONLY, INSIDE, WORK, doorOf, places, rim, spent, cloth, enfold, during, dropped, stepRides, stepTrapped, harmed, holding, tucked, inside, onBelt, sink, dose, relight, spillHand, strides, thinIce, thrown, treads } from './uses.js';
import { duel, pinned, remedy, underfoot } from './habits-public.js';
import { coveredBy, heed, keen, may, mayEat, stepBackrooms } from './habits-backrooms.js';
import { stepOutside, postAt } from './habits-outside.js';
import { answered, callable, looker, lure, rattle, settle, stepLure, vantage } from './lure.js';
import { feet, getUp, seatOf, spotOn, wired } from './seats.js';
import { mendLeg, pullUp } from './stools.js';
import { DANGER, haven, notices, pace, scares, spooky, sudden } from './flight.js';
import { fright, learn, letGo, lies, takes, visible } from './mess.js';
import { culprit, own, unfinished } from './faults.js';
import { defies, quarrels, rage, stepQuarrels } from './quarrel.js';
import { alarms, stepNerves } from './panic.js';
import { comeDown, overEdge } from './plunge.js';
import { attend, stepAttention } from './attention.js';
import { drift, drowse, touched } from './specials-people.js';

export const WALK = 1.35; const RUN = 3.8, HURRIES = 2.4;
const reeks = r => (r.air.gas + r.air.flour * 0.2) / r.volume > 0.04, smoky = r => r.air.smoke / r.volume > 0.02, choking = r => reeks(r) || smoky(r);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const JOBS = {
  engineer: new Set(['dark', 'fuse_trips', 'leak', 'short', 'stuck', 'runaway', 'live_end', 'switched_off', 'feedback_howl', 'snap', 'swing', 'weaken', 'trapped', 'banging', 'springs', 'unbalanced', 'hisses', 'comes_back']),
  cleaner: new Set(['spill', 'shatter', 'pane_breaks', 'scatter', 'askew', 'topple', 'food_ruined', 'burst_open', 'knocked_off', 'comes_off', 'fumbles', 'overflows']),
  guard: new Set(['opened', 'explosion', 'body_found', 'argument', 'fall', 'crash', 'blade_flies', 'bang', 'launch']),
  chef: new Set(['food_ruined', 'boiling', 'eruption', 'flame_out'])
};
const OUT = { x: 0, z: 1 }, GLANCE = new Set(['snap', 'swing', 'fall']), RELIGHT = new Set(['flame_out']);
export const HANDS_OFF = new Set(['look', 'admire', 'listen', 'dance', 'read', 'warm']);

export class Person {
  constructor(world, { name, role = 'guest', traits = {}, at, target = false, allowed = null }) {
    this.world = world; this.id = world.nextId++; this.name = name; this.role = role; this.traits = traits; this.target = target; this.allowed = allowed;
    this.pos = { x: at.x, y: at.y ?? 0, z: at.z }; this.room = world.roomAt(this.pos); this.yaw = 0; this.path = []; this.goal = null; this.speed = 0; this.state = 'idle'; this.idle = world.random() * 3; this.wander = true;
    this.dead = null; this.freeze = 0; this.down = 0; this.fleeing = null; this.wet = null; this.doused = null; this.drunk = 0; this.alert = 0; this.panic = 0; this.exposure = 0; this.feelings = new Map(); this.seen = new Set(); this.recent = []; this.reaction = null; this.glance = null; this.heldBy = null; this.plunge = null; this.wields = null; this.reels = null; this.using = null; this.moves = []; this.sent = []; this.minds = new Set();
  }

  get able() { return !this.dead && this.down <= 0 && !this.trapped && !this.falling; }

  goTo(at, { run = false, then = null, why = null } = {}) {
    if (pinned(this) || this.aboard || this.sleepwalks && this.sleepwalks !== why) return false;
    const room = this.world.roomAt(at) ?? this.room; if (!run && barred(this.world, this).has(room)) return false; const way = spots => this.wayTo(at, room, spots), wet = minded(this.world, this, at, { run, then, why }), looks = wet.length && gawks({ then, why }); if (looks && wet.some(m => m.room === this.room && flat(m.at, this.pos) <= m.r)) return false; const path = way(wet) ?? (wet.length && !looks ? way(run ? [] : wet.filter(m => m.flight)) : null); if (looks && !path) return false;
    if (!path) this.world.lost = (this.world.lost ?? 0) + 1; else this.world.routes = (this.world.routes ?? 0) + 1;
    this.leave(); if (!why) this.sent = []; this.path = path ?? []; this.goal = { at, room, run, then, why }; this.state = path ? (run ? 'run' : 'walk') : 'idle'; if (!path) this.goal = null; return !!path;
  }

  wayTo(at, room, spots) { const step = this.onStairs && this.stair, path = route(this.world, step || this.pos, step ? landing(step) : this.room, at, room, spots); if (step) path?.unshift(step); return path; }
  follow(path, goal) { this.leave(); this.path = path; this.goal = goal; this.state = goal.run ? 'run' : 'walk'; }

  touches(verb) { return !['admire', 'look', 'warm'].includes(verb) && !(verb === 'repair' && this.job); }
  burn(thing, cause) { (this.burnt ??= new Set()).add(thing); this.world.emit('burnt_hand', { at: this.pos, who: this, loud: 0.6, cause }); this.leave(); this.reaction = { kind: 'yelp', left: 1.5 }; }
  sore(thing, verb) { if (!this.burnt?.has(thing)) return false; if (thing.scorching || thing.def.bathes && thing.fluidTemp > 45) return this.touches(verb); this.burnt.delete(thing); return false; }

  goUse(thing, verb, opts = {}) {
    const bed = coveredBy(thing); if (bed && ['sleep', 'warm'].includes(verb)) return this.goUse(bed, 'sleep', opts);
    if (this.sore(thing, verb)) return false; if (!opts.why && !WORK.has(verb) && spent(thing, verb)) return false; const go = at => { const going = this.goTo(at, { ...opts, then: () => this.use(thing, verb) }); if (going) { this.goal.use = thing; this.goal.verb = verb; } return going; }; return this.spots(thing, verb, !!opts.why).some(go);
  }

  spots(thing, verb, sure) {
    const seat = seatOf(thing, verb), post = postAt(thing, verb) ?? (seat ? spotOn(thing, seat) : verb === 'ride' ? doorOf(this.world, this, thing) : thing.def.jams ? mouth(thing, this.pos) : null), near = !post && !WORK.has(verb) && !INSIDE.has(verb) ? places(this.world, this, thing, sure) : [];
    const p = thing.pos, onIt = INSIDE.has(verb) || (verb === 'relax' && !!(thing.def.bathes || thing.def.traps));
    const r = thing.room, at = post ?? (thing.def.guards_drop || onIt ? { x: p.x, y: r.min.y, z: p.z } : rim(thing, this.pos)); at.x = Math.min(r.max.x - 0.3, Math.max(r.min.x + 0.3, at.x)); at.z = Math.min(r.max.z - 0.3, Math.max(r.min.z + 0.3, at.z));
    return [...near, at];
  }

  bring(event, room) { if (this.sleepwalks && this.sleepwalks !== event) return; this.moves = [...this.moves.slice(-3), { event, room: room ?? this.room }]; this.sent = [...this.sent.slice(-3), event]; }
  brought(cause) { const w = this.world, age = e => w.time - e.time, root = e => e && w.chain(e)[0]; return this.sent.findLast(e => age(e) < 90 && root(e) !== root(cause)) ?? this.moves.findLast(m => m.room === this.room && age(m.event) > 2 && age(m.event) < 90)?.event; }
  leave() { const door = this.using?.door; if (door && vacant(this.world, this.room, door)) this.beside = { ...door, from: this.pos }; this.reels = null; this.held = 0; this.slot = null; this.using = null; this.goal = null; this.path = []; if (this.state !== 'down') this.state = 'idle'; }

  use(thing, verb) {
    const w = this.world; if (thing.gone) return; const e = w.emit('uses', { thing, at: this.pos, who: this, verb, cause: thing.cause });
    this.using = { thing, verb, left: (HOLD[verb] ?? 6) * (0.7 + w.random() * 0.6), cause: e, had: new Set() }; this.state = 'use'; const p = thing.pos; if (flat(p, this.pos) > 0.3) this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.recent.push(thing); if (this.recent.length > 10) this.recent.shift(); this.stay = thing.room === this.lastRoom ? (this.stay ?? 0) + 1 : 1; this.lastRoom = thing.room; if (this.tour?.at(-1) !== thing.room) this.tour = [...(this.tour ?? []), thing.room].slice(-3);
    if (thing.charged || (thing.live && w.powered(thing) && !(verb === 'repair' && this.job))) return this.electrocute((thing.charged ?? thing.live).cause);
    const touched = this.touches(verb); if (touched && thing.live && this.wet && w.circuits.get(thing.room.circuit).on) return this.die('electrocuted', thing.live.cause, null, [this.wet.cause]);
    if (thing.scorching && touched) return this.burn(thing, thing.scorching);
    if (verb === 'lean' && thing.weak) return giveWay(w, this, thing);
    if (verb === 'smoke' || verb === 'light') { w.embers.push({ at: { x: this.pos.x, y: this.pos.y + 1.4, z: this.pos.z }, r: 0.15, heat: 40, left: 2, small: true, tiny: true, cause: e }); }
    if (verb === 'eat' || verb === 'drink') this.swallow(thing, e, this.using.had); if (['eat', 'drink', 'use'].includes(verb)) dose(w, this, thing, this.using.had); if (verb === 'light') relight(w, thing, this, e); if (verb === 'read' && thing.exposed) readSecret(w, thing, this); if (['smoke', 'light'].includes(verb) && this.doused) { const { cause } = this.doused; w.after(1, () => this.die('burned', cause)); }
    const inside = verb === 'repair' && w.people.find(q => q.trapped?.thing === thing); if (inside) w.emit('unlocks', { thing, at: this.pos, who: this, with: inside, loud: 0, cause: inside.trapped.cause });
    if (verb === 'play' && thing.stool) pullUp(w, thing);
    if (verb === 'repair' && this.job) w.after(this.using.left * 0.9, () => { if (this.using?.thing === thing && this.able) mend(w, thing, this, e); });
    if (verb === 'clean' && this.job) w.after(this.using.left * 0.9, () => { if (this.using?.thing === thing && this.able) tidy(w, thing.pos, this, e); });
  }

  // Whatever is in it by the time somebody is at it reaches them, but only once a sitting.
  swallow(thing, e, had = new Set()) {
    const once = k => !had.has(k) && !!had.add(k), allergen = thing.tainted ?? thing.def.allergen; if (allergen && allergen === this.traits.allergy && once('allergen')) this.swell(6, thing.taintCause ?? this.world.misread ?? e);
    if (thing.poison && once('poison')) this.world.after(12, () => this.die('poisoned', thing.poison)); if (['champagne', 'wine', 'spirits'].includes(thing.def.holds?.fluid) && once('glass')) { thing.litres = Math.max(0, thing.litres - 0.15); this.drunk = Math.min(1, this.drunk + 0.18); } if (thing.drowsy && once('drowsy')) drowse(this.world, this, thing);
  }

  swell(delay, cause) { if (this.swelling) return; this.swelling = true; const w = this.world; w.after(delay, () => { if (this.dead) return; const s = w.emit('allergic', { at: this.pos, who: this, loud: 0.6, cause }); this.letGo(s); this.leave(); this.down = 99; this.state = 'down'; w.after(25, () => this.treated || this.die('allergic reaction', s)); }); }

  douse(fluid, temp, litres, cause) {
    if (this.dead) return; const w = this.world, f = FLUIDS[fluid]; if (f.ignite < 100) this.doused = { until: w.time + 60, cause }; else if (f.puts_out) this.wet = { until: w.time + 90, cause };
    if (temp > 65 && litres * (temp - 50) > 400) return this.die('scalded', cause); if (temp > 55) this.knock(4, w.emit('hurt', { at: this.pos, who: this, how: 'scalded', loud: 0.6, cause }));
  }
  soak(thing, cause) { const w = this.world; if (this.wet?.by !== thing) this.wet = { by: thing, cause: w.emit('drenched', { thing, at: this.pos, who: this, fluid: 'water', loud: 0.1, cause }) }; this.wet.until = w.time + 90; }
  scald(dt, cause) { if (this.dead) return; this.steamed = (this.steamed ?? 0) + dt; if (this.steamed > 1.5) return this.die('scalded', cause); if (this.down <= 0) this.knock(3, this.world.emit('hurt', { at: this.pos, who: this, how: 'scalded', loud: 0.6, cause })); }

  options() {
    const w = this.world, shut = barred(w, this); return [...w.things.values()].filter(t => !t.gone && !t.def.belongs && !coveredBy(t) && !shut.has(t.room) && !this.recent.includes(t) && !shuns(this, t) && (!this.allowed || this.allowed.has(t.room.id)) && (mayEat(this, t) || w.misread && t.def.allergen === this.traits.allergy) && !t.burning && !w.people.some(p => p !== this && p.using?.thing === t && t.def.seats))
      .flatMap(t => t.def.draws.filter(v => HOLD[v] && (!(v in ONLY) || ONLY[v] === this.role) && (v !== 'light' || !t.lit) && !((t.ride || t.unfit) && v === 'ride') && (v !== 'smoke' || this.traits.smoker) && (WORK.has(v) || !spent(t, v)) && !this.sore(t, v) && may(w, this, t, v)).map(verb => ({ thing: t, verb, score: (1 + (this.traits.likes?.includes(verb) ? 3 : 0) + (ONLY[verb] === this.role ? 3 : 0) + (this.wet && verb === 'warm' ? 8 : 0)) * (DULL.has(verb) ? 0.45 : keen(this, verb)) * (t.room === this.room ? (this.stay >= (this.target ? 1 : 2) ? 0.1 : 2) : this.tour?.includes(t.room) ? 0.3 : 1) * (0.3 + w.random()) / (1 + flat(t.pos, this.pos) * 0.05) })));
  }

  cover(thing, cause) { if (this.dead || this.under === thing) return; this.under = thing; this.knock(9, this.world.emit('covered', { thing, at: this.pos, who: this, loud: 0.3, cause })); }
  hurt({ energy, how, cause, thing }) {
    if (how === 'crushed' && cloth(thing)) return this.cover(thing, cause);
    if (this.dead) return; if (thing?.def.sharp) energy *= Math.max(1, 36 / thing.def.mass); const lethal = how === 'stabbed' ? 90 : how.startsWith('shot') ? 10 : 350;
    const spared = how === 'stabbed' && !this.target && ['pane_breaks', 'shatter'].includes(cause?.kind) && drawn(this.world, this, cause); if (energy >= lethal && !spared) this.die(how, cause, thing); else if (energy > 45 && !(thing && this.again(thing, energy)) && !(this.world.time - this.hurtAt < 0.25)) { this.hurtAt = this.world.time; this.knock(4 + energy / 60, this.world.emit('hurt', { at: this.pos, who: this, how, loud: 0.5, cause })); }
  }
  // One pass of the same thing is one blow, unless it comes twice as hard.
  again(thing, energy) { const m = (this.blows ??= new Map()), was = m.get(thing), now = this.world.time, same = !!was && now - was.at < 3; m.set(thing, { at: now, energy: same ? Math.max(was.energy, energy) : energy }); return same && energy < 2 * was.energy; }
  scorch(f, dt) { this.exposure += dt; if (this.exposure > 0.4 && !this.fleeing) this.flee(f.at, f.cause); const d = this.doused; if (this.exposure > (d ? 0.2 : 3.5)) this.die('burned', d?.cause ?? f.cause); }
  trip(cause, how = {}) { if (this.dead) return; if (this.onStairs) return this.tumble(cause); const w = this.world, rail = w.near({ ...this.pos, y: this.pos.y + 0.5 }, 0.8, t => t.def.guards_drop && t.weak)[0]; if (rail) { w.release(rail, cause); return this.fall(cause); } if (!land(w, this, cause, { run: this.goal?.run, ...how })) this.knock(how.high ? 9 : how.shoved ? 4.5 : 3.5, cause); }
  shot(zone, cause) { if (zone === 'heel') return this.trip(this.world.emit('heel_snaps', { at: this.pos, who: this, loud: 0.3, cause })); if (!graze(this.world, this, zone, cause)) this.die('shot', cause); }
  jolted() { const { thing: t, verb } = this.using ?? {}, by = t && (t.charged ?? (t.live && this.world.powered(t) && !HANDS_OFF.has(verb) && !this.job ? t.live : null)); if (by) this.electrocute(by.cause); return !!by; }
  electrocute(cause) { this.die('electrocuted', cause); }
  doze(cause) { if (this.dead || !this.able && !this.sleepwalks) return; const u = this.using; this.asleep = true; this.sleepwalks = null; const e = this.world.emit('dozes_off', { at: this.pos, who: this, cause }); this.knock(45, e, u); }
  letGo(cause) { if (this.using && holding(this)) spillHand(this.world, this, cause); }
  knock(seconds, cause, u = this.using) { if (this.dead) return; this.letGo(cause); sink(this.world, this, u, cause); this.leave(); this.felled = this.down > 0 ? this.felled ?? this.downCause : null; if (this.down <= 90) this.downCause = cause; this.down = Math.max(this.down, seconds); this.state = 'down'; }

  tumble(cause) {
    if (this.tumbling) return; const l = this.stair?.link, foot = !l ? { ...this.pos, y: this.room.min.y } : l.at.y <= l.end.y ? l.at : l.end, room = !l ? this.room : foot === l.at ? l.a : l.b, run = !!this.goal?.run, e = this.world.emit('tumbles', { at: this.pos, who: this, loud: 0.6, cause });
    this.leave(); this.down = 99; this.state = 'down'; this.downCause = e; this.tumbling = { foot, room, run, link: l, from: this.pos.y - foot.y, cause: e };
  }

  roll(dt) {
    const { foot, room, run, link, from, cause } = this.tumbling, w = this.world, heavy = t => t.def.mass > 60 && !t.def.soft, cuts = at => t => t.shards?.sharp && t.room === room && flat(t.pos, at) < t.shards.r + 0.5;
    if (link?.end.top) { this.tumbling.struck ??= w.near({ ...this.pos, y: this.pos.y + 0.5 }, 0.9, t => heavy(t) && flightAt([link], t.pos))[0]; this.tumbling.cut ??= [...w.things.values()].filter(cuts(this.pos)).find(t => flightAt([link], t.pos)); } const dx = foot.x - this.pos.x, dy = foot.y - this.pos.y, dz = foot.z - this.pos.z, d = Math.hypot(dx, dy, dz), v = 4.2 * dt; if (d > v) { const z = this.pos.z + dz / d * v; this.pos = { x: this.pos.x + dx / d * v, y: link?.end.top ? climb(link, z) : this.pos.y + dy / d * v, z }; return; }
    const hard = this.tumbling.struck ?? w.near({ ...foot, y: foot.y + 0.5 }, 0.9, heavy)[0], glass = this.tumbling.cut ?? [...w.things.values()].find(cuts(foot)), dark = !room.lamps && room.darkBy; this.pos = { x: foot.x, y: foot.y, z: foot.z }; this.room = room; this.onStairs = false; this.stair = this.tumbling = null;
    const e = w.emit('thud', { at: foot, room, who: this, loud: 0.8, cause, also: [hard?.cause, glass?.shards.cause, dark].filter(Boolean) }); if (from >= 1 && (hard || glass) || from > 3 && (cause.cause?.kind !== 'heel_snaps' || run || this.drunk > 0.5 || dark)) return this.die('fell', e, hard ?? null);
    this.down = 0; if (!land(w, this, e, { run })) this.knock(from < 1 ? 3.5 : 14, e);
  }

  fall(cause, height = null, { shaft = false, hidden = false, dir = OUT, speed = 0 } = {}) {
    const w = this.world, { pos, room } = this, over = height === null && overEdge(this, dir, speed, hidden ? 0 : undefined), drop = height ?? (over ? pos.y - over.at.y : pos.y);
    const land = () => {
      if (shaft) this.pos = pos; const soft = !shaft && w.near(this.pos, 0.8, t => t.def.soft || t.type === 'roof_snow').length > 0; w.emit('thud', { at: this.pos, who: this, loud: 0.8, cause });
      if (drop > 4.5 && !soft) this.die('fell', cause); else this.knock(3 + drop * 3, cause); if (this.dead && (shaft || hidden)) this.dead.hidden = true;
    };
    if (over) comeDown(w, this, over.at, { cause, room: over.room, dir, edge: over.edge, hidden, land }); else if (shaft) comeDown(w, this, { ...pos, y: pos.y - height }, { cause, room, land }); else { this.leave(); land(); }
  }

  die(how, cause, thing = null, by = []) {
    if (this.dead) return; const down = this.down, buried = thing?.def.mount === 'roof' && thing.def.slides; this.leave(); this.down = down; this.state = 'dead'; const w = this.world, witnesses = w.people.filter(p => p !== this && p.able && p.room === this.room && p.sees(this.pos));
    const also = [this.brought(cause), this.down > 0 && this.downCause, this.down > 0 && this.felled, this.trapped?.cause !== cause && this.trapped?.cause, ...by].filter(Boolean), event = w.emit('death', { also, at: this.pos, room: this.room, thing, who: this, how, loud: 0.5, cause, witnesses }); this.dead = { how, event, time: w.time, witnesses, found: false, hidden: !!buried || !!this.trapped?.hidden };
  }

  flee(from, cause) {
    if (tucked(this) || this.sleepwalks) return;
    const w = this.world; if (this.fleeing || this.dead || defies(this, from)) return; const { room, at } = haven(w, this, from);
    this.fleeing = { cause, left: fright(w, this, cause), from: { ...from } }; this.panic = 1;
    this.fleeing.to = at; this.goTo(at, { run: true, why: cause }); this.beside = null; this.bring(w.emit('flees', { at: this.pos, who: this, loud: 0.5, cause }), room);
  }

  get sight() { return visible(this.room); }
  faces(at) { return Math.abs(((Math.atan2(at.x - this.pos.x, at.z - this.pos.z) - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 1.25; }
  sees(at) { return !this.sleepwalks && this.world.roomAt(at) === this.room && (flat(at, this.pos) < 2.5 || this.faces(at) && flat(at, this.pos) < this.sight); }

  step(dt) {
    if (this.dead || this.falling) return; const w = this.world; if (this.sleepwalks) drift(w, this); stepLure(w, this, dt); if (this.trapped) return stepTrapped(w, this, dt); if (this.glance && (this.glance.left -= dt) <= 0) this.glance = null; this.reaction && (this.reaction.left -= dt) <= 0 && (this.reaction = null); this.panic = Math.max(0, this.panic - dt * 0.05); this.exposure = Math.max(0, this.exposure - dt * 0.3); if (this.fleeing && (this.fleeing.left -= dt) <= 0) { rattle(w, this); this.fleeing = null; }
    if (this.tumbling) return this.roll(dt); if (this.down > 0) { const bed = inside(this)?.thing; if (bed && harmed(w, this, bed, dt)) return; if (this.down < 90) this.down -= dt; if (this.down <= 0) { this.state = 'idle'; this.asleep = false; this.felled = null; const f = this.fleeing; if (f) this.goTo(f.to, { run: true, why: f.cause }); } this.ground(dt); return; }
    if (this.fleeing && !this.fleeing.there && !this.path.length && !choking(this.room)) { this.fleeing.there = true; settle(w, this); }
    if (this.beside) getUp(this, dt); if (this.freeze > 0 && !this.fleeing) { if (this.using && dropped(w, this)) return; if (this.jolted()) return; this.freeze -= dt; this.speed = 0; this.ground(dt); return; }
    if (this.path.length && balks(w, this)) { this.path = []; this.speed = 0; }
    if (this.path.length) this.walk(dt); else if (this.goal) { const g = this.goal; this.goal = null; this.state = 'idle'; g.then?.(); } else if (this.using) { this.using.left -= dt; if (during(w, this, dt) || !this.using) { this.ground(dt); return; } if (this.using.thing.gone || this.using.left <= 0) this.leave(); else if (this.jolted()) return; else if (this.using.thing.weak && this.using.verb === 'lean') this.use(this.using.thing, 'lean'); } else if ((this.idle -= dt) <= 0) { this.idle = 2 + w.random() * 5; if (this.wander) { const o = this.options().sort((a, b) => b.score - a.score)[0]; if (o) this.goUse(o.thing, o.verb); } }
    this.ground(dt);
  }

  walk(dt) {
    const n = this.path[0], l = n.stairs && n.link, dx = n.x - this.pos.x, dy = l ? n.y - this.pos.y : 0, dz = n.z - this.pos.z, d = Math.hypot(dx, dy, dz), v = (this.goal?.run || this.hurry ? RUN : this.goal?.pace ?? WALK) * (1 - this.drunk * 0.25) * pace(this, dx, dz, dt); if (n.through) { if (closed(n.door) && !inDoor(n.door, this.pos)) detour(this); else if (pass(this, n, v, dt)) this.path[0] = { x: n.x, y: n.y, z: n.z }; return; } if (queued(this)) { this.speed = 0; return; } this.speed = v;
    if (d <= v * dt + (l ? 0.02 : 0)) { this.pos = { x: n.x, y: l ? n.y : this.room.min.y, z: n.z }; this.path.shift(); if (n.back) { this.stair = n.back; this.speed = 0; return; } const next = this.path[0], r = l ? landing(n) : this.world.roomAt(next ?? n); if (r && (l || next?.stairs || Math.abs(r.min.y - this.pos.y) < 1)) this.room = r; this.onStairs = !!next?.stairs; this.stair = next?.stairs ? next.back ?? next : null; if (!next) this.speed = 0; return; }
    const z = this.pos.z + (dz / d) * v * dt; this.onStairs = !!l; this.stair = l ? n.back ?? n : null; this.pos = { x: this.pos.x + (dx / d) * v * dt, y: !l ? this.room.min.y : l.end.top ? climb(l, z) : this.pos.y + (dy / d) * v * dt, z }; this.yaw = Math.atan2(dx, dz); const r = this.world.roomAt(this.pos); if (r && !n.stairs && Math.abs(r.min.y - this.pos.y) < 1) this.room = r;
  }

  ground(dt) {
    const w = this.world, on = w.puddles.length ? feet(this) : null, box = w.puddles.length ? wired(this) : null, walks = this.path.length > 0, moves = walks || strides(this.using), belt = !on && !walks && moves ? this.using.thing : null; if (on || box || belt) for (const q of w.puddles) {
      if (box && q.live && !q.frozen && !q.flight && q.room === box.room && box.pos.y - box.half.y < q.at.y + 0.1 && box.gap({ x: q.at.x, y: box.pos.y, z: q.at.z }) < q.r) return this.electrocute(q.shock ?? q.live.cause); if (!on && !(belt && onBelt(q, belt))) continue;
      if (!steps(q, on === this.pos ? this : { pos: on ?? this.pos, room: this.room })) continue; if (q.live && !q.frozen) return this.electrocute(q.shock ?? q.live.cause); if (q.burning) { this.scorch({ at: q.at, cause: q.burning.cause }, dt * 3); if (this.dead) return; } if (moves && this.down <= 0 && !this.trapped && !(q.frozen && this.using?.verb === 'skate')) this.slip((q.frozen ? 0.9 : FLUIDS[q.fluid].slip) * (q.cause && w.time - q.cause.time < 3 ? 2.2 : 1), q.cause, dt, q.frozen ? 'ice' : q.fluid);
    }
    if (underfoot(w, this) || !moves || this.down > 0 || this.trapped) return; if (walks) for (const q of w.wires) { if (q.left <= 0 || (this.wired ?? -9) > w.time - 2) continue; const dx = q.b.x - q.a.x, dz = q.b.z - q.a.z, k = Math.min(1, Math.max(0, ((this.pos.x - q.a.x) * dx + (this.pos.z - q.a.z) * dz) / (dx * dx + dz * dz || 1))), y = q.a.y + (q.b.y - q.a.y) * k - this.pos.y; if (y < 0 || y > 1.7 || Math.hypot(q.a.x + dx * k - this.pos.x, q.a.z + dz * k - this.pos.z) > 0.25) continue; q.left--; this.wired = w.time; return this.trip(w.emit('trips', { at: this.pos, who: this, loud: 0.5, cause: q.cause })); }
    for (const t of w.things.values()) { if (t.gone || t.room !== this.room) continue; if (t.scattered && flat(t.pos, this.pos) < t.scattered.r) this.slip(t.scattered.slip, t.scattered.cause, dt, t.def.scatters); if (t.cause && t.def.trips && t.half.y < 0.5 && !(t.def.size[1] < 0.12 && t.cause.kind === 'crash') && t.gap({ ...this.pos, y: t.pos.y }) < 0.25) this.slip(0.6, t.cause, dt, t.type); if (this.dead || this.down > 0) return; }
  }

  dodge(e) {
    const w = this.world, t = e.thing, d = e.toward, n = { x: d.z, z: -d.x }, p = this.pos, r = this.room, next = this.path[0]; if (!next || this.onStairs) return false;
    const dx = p.x - t.pos.x, dz = p.z - t.pos.z, off = dx * n.x + dz * n.z, ahead = dx * d.x + dz * d.z, half = Math.abs(n.x) * t.half.x + Math.abs(n.z) * t.half.z + 0.5, on = ((next.x - p.x) * n.x + (next.z - p.z) * n.z) / (flat(next, p) || 1), outside = Math.abs(off) > half; if (ahead < 0 || ahead > t.half.y * 2 + 0.6 || outside && (on * off > 0 || Math.abs(off) > half + 2)) return false;
    const side = off + on * 0.4 < 0 ? -1 : 1, out = !outside && [side, -side].map(s => ({ x: p.x + n.x * (s * half - off), y: p.y, z: p.z + n.z * (s * half - off) })).find(q => q.x > r.min.x + 0.2 && q.x < r.max.x - 0.2 && q.z > r.min.z + 0.2 && q.z < r.max.z - 0.2 && vacant(w, r, q)); if (!out && !outside) return false;
    const stop = () => { this.hurry = false; if (this.able && !this.fleeing) this.freeze = Math.max(this.freeze, 1.2); }; this.dodged = { thing: t, time: w.time }; this.reaction = { kind: 'startle', left: 1.2, at: { ...t.pos } }; w.emit('startled', { at: p, who: this, cause: e });
    if (out) { this.path.unshift(out); this.hurry = true; this.freeze = 0; w.after(flat(out, p) / RUN + 0.07, stop); } else stop(); return true;
  }

  slip(grip, cause, dt, on = null) {
    if (this.careful > this.world.time) return; const belt = !this.path.length && !!this.using && treads(this.using) && this.world.powered(this.using.thing), run = this.goal?.run || belt, odds = grip * (run ? 3.6 : 1.8) * (1 + this.drunk * 2 + (this.traits.clumsy ?? 0)) * dt; if (this.world.random() > odds) return; const w = this.world, e = w.emit('slipped', { at: this.pos, who: this, on, loud: 0.6, cause });
    if (this.onStairs) return this.tumble(e); if (belt) { this.careful = w.time + 6; return thrown(w, this, this.using.thing, e, 0); } if (!land(w, this, e, { run })) this.knock(run ? 6 : 3, e); this.careful = this.world.time + this.down + 3;
  }
}

const DULL = new Set(['use', 'open', 'carry', 'walk', 'hide', 'smell', 'feed', 'pet', 'look']);
const landing = n => (flat(n, n.link.at) < 0.1 ? n.link.a : n.link.b);

function mend(w, thing, who, cause) {
  rehang(w, thing); mendLeg(w, thing); thing.leak = 0; thing.venting = null; thing.live = null; thing.frayed = null; thing.cut = false; thing.dark = false; thing.weak = false; thing.runaway = false; thing.surprise = false; thing.jammed = false; thing.askew = false; thing.unfit = false; for (const p of Object.values(thing.parts)) if (['light', 'switch', 'valve', 'cable', 'breaker', 'latch', 'grab', 'brake', 'step'].includes(p.role) || p.role === 'support' && (thing.fixed || thing.def.traps && p.name === 'hinge')) p.broken = false; if (who.job) who.job.fixed = thing; if (thing.def.power) thing.on = thing.def.power.on && who.job?.first !== thing;
  remedy(thing); if (thing.type === 'fuse_box') for (const c of w.circuits.values()) Object.assign(c, { on: true, fused: true, trip: null }); w.emit('repaired', { thing, who, cause });
}
const endOf = (w, p, at) => { const l = flightAt(w.links, at); return l && (p.room.min.y > l.at.y + 1 ? { x: l.end.x, y: l.end.y, z: l.end.z } : { ...l.at }); };
const REACH = 1.8, WIPING = 5, SHORT = 0.35, messOn = (w, at) => { const l = flightAt(w.links, at); return l && at.y < climb(l, at.z) + 1 ? l : null; }, wetOn = (w, l, at) => w.puddles.find(q => flightOf(w.links, q) === l && flat(q.at, at) < q.r + 0.2);
const fromAbove = (w, who, l) => { const step = who.onStairs && who.stair, at = step || who.pos, room = step ? landing(step) : who.room, over = room.min.y > l.at.y + 1, crosses = (over ? route(w, at, room, { ...l.end }, l.b) : route(w, at, room, { ...l.at }, l.a))?.some(n => n.link === l); return over !== !!crosses; };
const inReach = (q, { x, y, z }) => { if (!q.flight) return Math.hypot(q.at.x - x, q.at.z - z) < q.r + REACH && Math.abs(q.at.y - y) < 1; const { way, up, down } = stretch(q.flight, q); return Math.abs(x - q.flight.at.x) < REACH && (z - up) * way > -REACH && (z - down) * way < REACH && Math.abs(y - climb(q.flight, z)) < 0.6; };
// Nobody wipes what is out of reach: a mess on the stairs is walked up to from the end they come to, as far as its edge.
function climbTo(w, who, l, j) {
  const at = j.thing && !j.thing.gone ? { ...j.thing.pos } : j.at, q = wetOn(w, l, at) ?? { at, r: 0.3, run: 0 }, high = fromAbove(w, who, l), end = high ? l.end : l.at, r = high ? l.b : l.a, { way, up, down } = stretch(l, { ...q, run: q.flight && !q.frozen ? 6 : 0 });
  const z = high ? Math.max(way * l.end.top, way * up - SHORT) * way : Math.min(way * l.at.z, way * down + SHORT) * way, back = { x: end.x, y: end.y, z: end.z, stairs: true, link: l }, off = { x: Math.min(r.max.x - 0.3, Math.max(r.min.x + 0.3, end.x)), y: r.min.y, z: Math.min(r.max.z - 0.3, Math.max(r.min.z + 0.3, end.z)) };
  if (!who.goTo(off, { why: j.cause, then: () => wipe(w, who, j, at, off) })) return false; if (high && (up - end.z) * way < SHORT) return true; if (flat(off, end) > 0.1) who.path.push({ x: end.x, y: end.y, z: end.z }); if (Math.abs(z - end.z) > 0.1 && (high ? z !== l.end.top : true)) who.path.push({ x: l.at.x, y: climb(l, z), z, stairs: true, link: l, back }); return true;
}
// On the floor the way there ends where the wet begins.
export function stopAt(from, path, q) {
  const r = q.r + SHORT; for (let i = 0; i < path.length; i++) {
    const n = path[i], x = n.x - from.x, z = n.z - from.z, a = x * x + z * z, px = from.x - q.at.x, pz = from.z - q.at.z, b = px * x + pz * z, c = px * px + pz * pz - r * r; if (n.stairs || n.through || Math.abs(n.y - q.at.y) > 0.5) { from = n; continue; }
    if (c <= 0) return path.slice(0, i); const d = b * b - a * c, k = d > 0 && a > 0 ? (-b - Math.sqrt(d)) / a : -1; if (k >= 0 && k <= 1) return [...path.slice(0, i), { x: from.x + x * k, y: n.y, z: from.z + z * k }]; from = n;
  } return path;
}
function wipe(w, who, j, at, off = null) {
  who.using = null; const q = w.puddles.find(q => q.live && !q.frozen && flat(q.at, at) <= q.r + 1.2 && inReach(q, who.pos)); if (q) return who.electrocute(q.shock ?? q.live.cause); j.busy = w.time + WIPING + 0.1; who.idle = WIPING + 0.2;
  w.after(WIPING, () => { if (!who.able || who.job !== j || who.path.length) return; tidy(w, at, who, j.cause); j.done = true; who.job = null; if (who.onStairs) who.goTo(off); });
}
function tidy(w, at, who, cause) { w.puddles = w.puddles.filter(q => flat(q.at, at) > q.r + 1.2 || q.burning || !inReach(q, who.pos)); for (const t of w.near(at, 1.5)) { t.shards = null; t.scattered = null; t.askew = false; } w.emit('cleaned', { at, who, cause }); }

export class Crowd {
  constructor(world) { this.world = world; this.jobs = []; this.fallen = []; this.tick = 0; setup(world); }

  hear(e) {
    const w = this.world; if (['slipped', 'trips'].includes(e.kind) && e.who) this.fallen.push(e); attend(w, e); upsets(w, e); touched(w, e); quarrels(w, e); alarms(w, e); if (e.kind === 'fall' && e.thing?.def.drapes && e.thing.def.mount === 'ceiling') enfold(w, e); rules(w, e); mishaps(w, e); heed(w, e); if (e.kind === 'shot' || e.kind === 'whistle' || e.kind === 'switched_on' && e.thing.type === 'telephone' && e.cause?.kind === 'gadget') lure(w, e); if (e.kind === 'animal_loose') return void w.animals.push(new Animal(w, e.animal, e.thing.pos, e)); if (['uses', 'flees', 'shot', 'startled', 'investigates', 'answers', 'dozes_off', 'sleepwalks', 'freed', 'gadget', 'paged', 'seasoned', 'strung', 'lured', 'alarmed', 'tells', 'shouts', 'noticed', 'escapes', 'away'].includes(e.kind) || e.only || FLUIDS[e.fluid]?.unnoticed || !e.at && !e.room) return;
    if (e.kind === 'alarm') return void w.after(1, () => { for (const p of w.people) if (p.able) { p.goTo({ ...(w.exit ?? { x: 0, y: 0, z: 0 }), x: (w.exit?.x ?? 0) + (w.random() - 0.5) * 4 }, { run: p.traits.nervous > 0.5, why: e }); p.idle = 30; p.bring(e, w.roomAt(p.goal?.at ?? p.pos)); } });
    const at = e.at ?? { x: (e.room.min.x + e.room.max.x) / 2, y: e.room.min.y, z: (e.room.min.z + e.room.max.z) / 2 };
    const aware = w.people.filter(p => p.able && p !== e.who && notices(w, p, e, at));
    w.after(0.35, () => this.react(e, at, aware.filter(p => p.able)));
  }

  react(e, at, aware) {
    const w = this.world;
    for (const p of aware) {
      if (e.toward && !p.fleeing && p.dodge(e) || p.dodged?.thing === e.thing && w.time - p.dodged.time < 2) continue; const near = flat(p.pos, at); if ((['snap', 'swing', 'fall', 'grip_lost'].includes(e.kind) || e.falls) && near < 3 && at.y > p.pos.y + 1.2) { p.freeze = 1.3; p.reaction = { kind: 'look_up', left: 1.3, at }; continue; } if (GLANCE.has(e.kind) && p.room === e.room && !p.fleeing) p.glance ??= { at, left: 0.9 + p.id % 4 * 0.2 }; if (p.drawn?.cause === e || p.fired === e) continue; if ((sudden(e) || spooky(e)) && !p.fleeing) jump(w, p, at, e);
      if (scares(p, e, at)) { p.flee(at, e); continue; } if (e.kind === 'death' || e.kind === 'body_found') { p.panic = 1; if (p.role !== 'guard') p.flee(at, e); }
    }
    const told = reveal(w, e, aware); if (e.kind === 'arrives') { const who = aware.filter(p => p.able && !p.fleeing && !p.job).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0]; if (who) { e.thing.claimed = w.time + 15; who.goUse(e.thing, 'open', { why: e }); } return; }
    const role = Object.keys(JOBS).find(r => JOBS[r].has(e.kind) && (r === 'cleaner' || w.people.some(p => p.role === r && !p.dead))); if (role && !this.jobs.some(j => j.role === role && flat(j.at, at) < 1.5 && Math.abs(j.at.y - at.y) < 2)) this.jobs.push({ role, at, thing: e.thing, room: e.room, cause: e, since: w.time, knows: new Set(), tried: new Set(), fell: new Map(), scared: new Map() });
    if (e.kind === 'ping' && e.thing?.type === 'telephone' || e.thing?.type === 'telephone' && e.kind === 'switched_on') { const due = w.chain(e)[0].answer, who = [due?.who, e.thing.owner, ...aware.sort((a, b) => flat(a.pos, at) - flat(b.pos, at))].find(p => p && callable(w, p, e.thing)); if (who) { e.thing.claimed = w.time + 15; if (who === due?.who && who.goTo(due.walk, { why: e, then: () => who.use(e.thing, 'answer') })) Object.assign(who.goal, { use: e.thing, verb: 'answer' }); else who.goUse(e.thing, 'answer', { why: e }); if (who === e.thing.owner && who.goal?.use === e.thing) who.goal.pace = HURRIES; who.bring(w.emit('answers', { at: who.pos, who, cause: e }), e.thing.room); } return; }
    const led = byPlayer(w, e), root = e.thing && led && answered(w, e) && w.chain(e)[0]; if (root?.drew) looks(w, root.drew, e.thing); if (!told && e.loud >= 0.3 && !DANGER.has(e.kind) && e.kind !== 'death' && !(e.thing?.claimed > w.time) && !(led && answered(w, e))) { const c = looker(w, e, at, aware, led); if (c && !(this.lastLook > w.time - 1.5)) { this.lastLook = w.time; if (e.thing) { e.thing.claimed = w.time + 4; looks(w, c, e.thing); } const { rail, to } = vantage(w, c, e, at); c.bring(w.emit('investigates', { at: c.pos, who: c, cause: e }), e.room); if (rail) c.goUse(rail, 'lean', { why: e }); else c.goTo(to, { why: e }); c.wasIdle = c.idle = 5; } }
  }

  argue(a, b, cause) { rage(a, b, cause, { off: true, patience: 30 }); }

  step(dt) {
    const w = this.world; stepRides(w, dt); stepDoors(w, dt); stepHoists(w, dt); stepBackrooms(w, dt); stepOutside(w, dt); stepQuarrels(w); stepNerves(w); if (this.tick % 6 === 0) thinIce(w); for (const p of w.people) p.step?.(dt); for (const a of w.animals) a.step(dt); if (this.tick % 6 === 0) stepAttention(w); if (++this.tick % 12) return;
    const fires = blazes(w); for (const p of w.people) { if (p.dead || !p.sees) continue; const r = p.room; if (r.air.smoke / r.volume > 0.12) { p.exposure += 0.25; if (p.exposure > 8) p.die('smoke', r.smokeBy); } p.stifled = r.air.gas / r.volume > 0.12 ? (p.stifled ?? 0) + (p.able ? 0.05 : 0.2) : 0; if (p.stifled > 12) p.die('poisoned', w.events.findLast(x => x.kind === 'leak' && x.fluid === 'gas')); if (!p.able || p.sleepwalks) continue; if (reeks(r) && !p.traits.noNose && !p.fleeing) { const e = w.emit('smells_gas', { at: p.pos, who: p, cause: w.events.findLast(x => x.kind === 'leak' && x.fluid === 'gas') }); p.flee(p.pos, e); } if (smoky(r) && !p.fleeing) p.flee(p.pos, r.smokeBy); const f = !p.fleeing && dreads(w, p, fires); if (f) p.flee(f.at, f.cause);
      for (const d of w.people) if (d.dead && !d.dead.found && !d.dead.hidden && d !== p && p.sees(d.pos)) { d.dead.found = true; d.dead.foundBy = p; w.emit('body_found', { at: d.pos, who: p, body: d, loud: 1, cause: d.dead.event }); } }
    learn(w, this);
    for (const j of this.jobs) { if (j.done) continue; if (j.who?.job === j && (j.who.able || j.role === 'cleaner')) { if (j.who.using?.verb === 'clean') j.begun = true; if (j.who.able && (j.who.goal || j.who.using || j.busy > w.time)) continue; if (j.role === 'cleaner' && !(j.begun && j.who.able && !j.who.fleeing)) letGo(j); else { const more = unfinished(w, j); j.who.job = null; if (more) j.who = null; else j.done = true; } continue; } const who = w.people.filter(p => p.role === j.role && takes(w, j, p) && p.able && (FIREMEN.has(j.role) || !barred(w, p).has(j.room)) && !p.job && !p.fleeing && !p.carrying).sort((a, b) => flat(a.pos, j.at) - flat(b.pos, j.at))[0]; if (!who) continue; if (j.who?.job === j) j.who.job = null; j.who = who; who.job = j; const verb = j.role === 'engineer' ? 'repair' : j.role === 'guard' ? 'look' : RELIGHT.has(j.cause.kind) ? 'light' : 'clean'; j.first = j.role === 'engineer' ? culprit(w, who, own(w, j), j.cause) : null; const thing = j.first ?? own(w, j), on = !!thing && !thing.gone, where = on ? thing.pos : j.at, stairs = verb === 'clean' && (messOn(w, where) ?? (w.puddles.includes(j.cause.puddle) && flightOf(w.links, j.cause.puddle))), wet = stairs && wetOn(w, stairs, where), flight = !!stairs && !(wet && !wet.flight && fromAbove(w, who, stairs)) && stairs, went = flight ? climbTo(w, who, flight, j) : on ? who.goUse(thing, verb, { why: j.cause }) : who.goTo(endOf(w, who, j.at) ?? { ...j.at, y: j.room?.min.y ?? j.at.y }, { why: j.cause, then: () => (verb === 'clean' ? wipe(w, who, j, j.at) : who.using = null) }); if (!went) j.tried.add(who); else if (!flight && !on && verb === 'clean' && w.puddles.includes(j.cause.puddle)) who.path = stopAt(who.pos, who.path, j.cause.puddle); }
    this.jobs = this.jobs.filter(j => !j.done && lies(w, j) && (j.role === 'cleaner' || j.who?.job === j || w.time - j.since < 90));
  }
}
