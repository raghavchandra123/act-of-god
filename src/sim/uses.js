import { duringPublic, hurl, immured, pinned } from './habits-public.js';
import { coverOf, fumble, habit, ordeal } from './habits-backrooms.js';
import { outside, shutIn } from './habits-outside.js';
import { plunge } from './dunk.js';
import { goRound } from './doors.js';
import { comeDown, outOf } from './plunge.js';
import { headOf, land } from './mishaps.js';
import { sneeze } from './upsets.js';

export const HOLD = { sit: 14, eat: 9, drink: 8, smoke: 14, lean: 12, admire: 7, read: 12, play: 16, bathe: 22, relax: 16, warm: 12, look: 7, repair: 11, clean: 8, answer: 9, sleep: 25, dance: 14, ride: 18, skate: 26, listen: 10, use: 6, cook: 12, walk: 4, guard: 14, carry: 5, hide: 9, light: 3, open: 5, feed: 6, smell: 5, wash: 20, exercise: 16, pet: 6, decorate: 8, water: 6, chill: 12, ski: 6, volunteer: 9, consult: 7, gamble: 12, deliver: 3, shave: 12, spray: 4, shine: 9, jiggle: 14, pose: 14, shoot: 17, blow: 13, fish: 26, curl: 12 };
export const ONLY = { repair: 'engineer', clean: 'cleaner', cook: 'chef', guard: 'guard', decorate: 'cleaner', water: 'cleaner', light: 'chef', answer: null, deliver: 'cleaner' };
export const INSIDE = new Set(['bathe', 'skate', 'ride', 'sit', 'sleep', 'exercise', 'wash', 'chill', 'fish']);
import { shut, vacant, wayOut } from './nav.js';
import { abed, seatOf, settle } from './seats.js';
import { legless, seatless } from './stools.js';
export const WORK = new Set(['repair', 'light', 'cook', 'clean']);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const why = (w, t, ...kinds) => w.events.findLast(e => e.thing === t && kinds.includes(e.kind)) ?? t.cause;
const inWater = u => u && u.thing.def.bathes && u.thing.type !== 'frozen_lake' && u.thing.litres > 40 && ['bathe', 'wash', 'relax', 'chill'].includes(u.verb);

const RIDES = { lift: { length: 18, floor: 0.05, path: k => ({ x: 0, y: 5 * Math.min(1, Math.sin(k * Math.PI) * 1.6), z: 0 }) }, cable_car: { length: 44, floor: 0.255, path: k => { const s = Math.sin(k * Math.PI); return { x: 0, y: 7.5 * Math.min(1, s * 1.5), z: 40 * s }; } } };

const PATIENCE = 25, RETURNS = 15, level = t => Math.abs(t.pos.y - t.berth) < 0.1, runs = (w, t) => t.fixed && !t.jammed && !t.gone && w.powered(t), comes = (w, t) => runs(w, t) && level(t) && !t.unfit, doorway = (t, x = 0) => ({ x: clear(t.pos.x + x, t.room.min.x, t.room.max.x), y: t.room.min.y, z: clear(t.pos.z + t.half.z + 0.55, t.room.min.z, t.room.max.z) });

export function doorOf(w, p, t) { if (!RIDES[t.type]) return null; const others = w.people.filter(q => q !== p && !q.dead).map(q => q.goal?.at ?? q.pos), spots = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].map(x => doorway(t, x)); return spots.find(q => vacant(w, t.room, q) && !others.some(o => flat(o, q) < 0.55)) ?? spots[0]; }

const carry = (t, r) => { const o = RIDES[t.type].path(Math.min(r.k, 1)); t.body.setTranslation({ x: r.at.x + o.x, y: r.at.y + o.y, z: r.at.z + o.z }, true); };

function off(t) { const p = t.ride.rider; t.ride = null; if (p.aboard === t && !p.dead) p.aboard = null; }

function getOut(p, t) { p.pos = { x: t.pos.x, y: p.room.min.y, z: t.pos.z }; if (!p.able) return; p.leave(); p.path = [doorway(t)]; p.state = 'walk'; }

function board(w, p, t) {
  const at = { ...t.pos }, { length } = RIDES[t.type], { cause } = p.using, step = { x: at.x, y: p.room.min.y, z: at.z }, ride = (t.ride = { rider: p, at, k: 0, length }); w.rides.push(t); p.leave(); p.path = [step]; p.state = 'walk';
  p.goal = ride.goal = { at: step, room: p.room, run: false, why: null, use: t, verb: 'ride', then: () => { if (t.ride !== ride) return; ride.in = true; p.aboard = t; seat(p, t, cause); } };
}
const seat = (p, t, cause) => { p.using = { thing: t, verb: 'ride', left: t.ride.length + 1, cause }; p.state = 'use'; };

function queue(w, p, t, u) {
  if (!t.ride && comes(w, t)) { board(w, p, t); return true; }
  u.verb = 'wait'; u.left = Math.max(u.left, 1); if (u.t < PATIENCE) return false; p.leave(); p.idle = 1; return true;
}

function comeBack(w, t, dt) {
  const r = t.ride; if (!t.fixed || t.gone) return void (t.ride = null); if (w.time < r.from || t.burning || !runs(w, t)) return;
  r.k += dt / r.length; carry(t, r); if (r.k < 1) return; t.body.setTranslation(r.at, true); t.ride = null; if (t.unfit) w.emit('comes_back', { thing: t, loud: 0.2, cause: r.cause });
}

export function stepRides(w, dt) {
  for (const t of w.rides) {
    if (!t.ride.rider) { comeBack(w, t, dt); continue; } const r = t.ride, p = r.rider, up = t.pos.y - t.half.y - p.room.min.y;
    if (!r.in) { if (p.goal === r.goal && comes(w, t)) continue; off(t); if (p.goal === r.goal) { p.leave(); p.idle = 1; } continue; }
    if (!t.fixed) { const cause = t.cause; off(t); if (p.dead) continue; comeDown(w, p, { ...p.pos, y: p.room.min.y }, { cause, land() { if (up > 1.6) p.die(t.type === 'lift' ? 'crushed' : 'fell', cause, t); else p.knock(6, cause); } }); continue; }
    if (p.dead) { off(t); continue; }
    const pulled = t.type === 'lift' && t.runaway && t.supports().length > 0; if (!pulled && (t.jammed || !w.powered(t)) || !t.has('brake') && t.type === 'lift' && !t.supports().length) { if (!p.trapped && up > 0.4) trap(w, p, t, why(w, t, 'stuck', 'switched_off', 'snap') ?? w.events.findLast(e => ['dark', 'fuse_trips'].includes(e.kind))); if (up <= 0.4) { off(t); getOut(p, t); } continue; }
    if (p.trapped && !pulled) { const { cause } = p.trapped; p.trapped = null; seat(p, t, cause); w.emit('freed', { thing: t, who: p, by: opener(w, t), cause }); }
    if (t.runaway && r.k > 0.5) r.k = 1 - r.k; const fast = t.runaway ? 5 : 1; r.k += dt * fast / r.length;
    if (t.runaway && r.k > 0.4) { t.runaway = false; const e = w.emit('hits_the_top', { thing: t, loud: 1.2, cause: why(w, t, 'brake_gone') }); off(t); t.jammed = true; p.pos = { ...t.pos, y: p.room.min.y }; p.die('crushed', e, t); continue; }
    carry(t, r); p.pos = { x: t.pos.x, y: t.pos.y - t.half.y + RIDES[t.type].floor, z: t.pos.z };
    if (t.open && t.type === 'cable_car' && up > 4.6 && w.random() < dt * 0.25) { const e = w.emit('falls_out', { thing: t, who: p, loud: 0.6, cause: why(w, t, 'opened') }); off(t); t.unfit = true; t.ride = { rider: null, at: r.at, k: Math.max(r.k, 1 - r.k), length: r.length, from: w.time + RETURNS, cause: e }; const { at, ...way } = outOf(t, p); comeDown(w, p, { ...at, y: p.room.min.y }, { cause: e, ...way, land: () => p.die('fell', e) }); continue; }
    if (r.k >= 1) { t.body.setTranslation(r.at, true); off(t); getOut(p, t); continue; }
    if (p.using) p.using.left = Math.max(p.using.left, 1);
  }
  w.rides = w.rides.filter(t => t.ride);
}

export const opener = (w, t) => (t.gone ? null : w.events.findLast(e => e.kind === 'repaired' && e.thing === t && w.time - e.time < 2)?.who ?? null);
const lies = p => { const s = p.down > 0 ? p.slumped : null, t = s?.thing; return t && !t.gone && t.gap({ ...p.pos, y: t.pos.y }) < 0.8 ? s : null; };
export const inside = p => p.using ?? p.trapped ?? lies(p);
export function trap(w, p, t, cause) { if (p.trapped || p.dead) return; const verb = [p.using, p.slumped].find(u => u?.thing === t)?.verb ?? null; p.leave(); p.state = 'trapped'; p.trapped = { thing: t, verb, cause: w.emit('trapped', { thing: t, who: p, loud: 0.5, cause }), t: 0, knock: 4 }; }

function shocked(w, p, t) { const by = t.charged ?? (t.live && w.powered(t) ? t.live : null); if (by) p.electrocute(by.cause); return !!by; }
function roasted(w, p, t, dt) { const r = p.roast?.thing === t && w.time - p.roast.at < 1 ? p.roast : (p.roast = { thing: t, for: 0 }); r.at = w.time; r.for += dt; if (p.using) p.using.burn = r.for; if (r.for <= 10) return false; p.die('burned', why(w, t, 'runaway'), t); return true; }
export const bites = (w, c) => c.charged ?? (c.live && (w.powered(c) || c.cut && w.circuits.get(c.room.circuit).on) ? c.live : null);
const faulty = (w, t) => { const c = coverOf(t); return c && (c.burning || c.runaway && w.powered(c)) ? c : null; }, stung = (w, p, t) => { const c = coverOf(t), by = c && abed(t, p) && bites(w, c); if (by) p.electrocute(by.cause); return !!by; };
// Whoever sleeps under a blanket that has gone wrong does not get out from under it.
export const tucked = p => { const u = inside(p); return !!u && !u.thing.gone && (u.verb === 'sleep' || p.asleep) && !!faulty(p.world, u.thing) && abed(u.thing, p); };
export const harmed = (w, p, t, dt) => shocked(w, p, t) || t.def.traps && t.runaway && w.powered(t) && t.def.power.heat > 0 && !t.def.holds && roasted(w, p, t, dt) || stung(w, p, t);

export function stepTrapped(w, p, dt) {
  if (immured(w, p, dt)) return;
  const c = p.trapped, t = c.thing; c.t += dt; if (t.gone || (t.def.jams ? !shut(t) : !t.jammed) && !t.ride && !(t.type === 'sun_bed' && t.runaway)) { p.trapped = null; p.state = 'idle'; if (t.def.jams) p.path = [{ ...wayOut(t, p.pos).at, door: t, through: true }]; if (!p.dead) w.emit('freed', { thing: t, who: p, by: c.by ?? opener(w, t), cause: c.cause }); return; }
  if (harmed(w, p, t, dt)) return; p.ground(dt); if (p.dead) return;
  if ((c.knock -= dt) <= 0) { c.knock = 7; w.emit('banging', { thing: t, who: p, loud: 0.6, cause: c.cause }); }
  if (t.def.chills && !t.parts.compressor.broken && c.t > 22) p.die('frozen', c.cause, t);
  else if (t.type === 'sauna_door' && c.t > (w.near(t.pos, 8, o => o.type === 'sauna_stove' && o.runaway && w.powered(o)).length ? 12 : 60) && w.near(t.pos, 8, o => o.type === 'sauna_stove' && o.lit).length) p.die('overheated', c.cause, t);
  else if (t.type === 'cable_car' && p.room.temp < -2 && c.t > 55) p.die('frozen', c.cause, t); else shutIn(w, p, t, c, dt);
  ordeal(w, p, dt);
}

const sabotaged = (w, t) => w.powered(t) && (t.def.bathes ? Object.values(t.parts).some(p => p.role === 'grab' && p.broken) : t.runaway || t.surprise);

const PERCHED = new Set(['sit', 'sleep', 'relax', 'lean', 'bathe', 'wash', 'exercise']);
export const upright = t => { const q = t.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); };

const HUNG = new Set(['ceiling', 'roof', 'wall', 'cable', 'bolted']), SHOWN = new Set(['shatter', 'blade', 'dish', 'scatter']), broken = t => Object.values(t.parts).filter(p => p.broken && SHOWN.has(p.role)).length, harm = t => broken(t) + (t.lost ?? 0), clear = (v, a, b) => Math.min(b - 0.3, Math.max(a + 0.3, v));
export const spent = (t, verb) => verb === 'play' && seatless(t) || verb === 'sit' && legless(t) || (HUNG.has(t.def.mount) ? !t.fixed && !t.joint : t.def.mount === 'floor' && t.def.size[1] > 0.5 && upright(t) < 0.5) || !!t.flat || !!t.def.canopy && !t.has('support') || ['admire', 'look'].includes(verb) && broken(t) > 0;

export function places(w, p, t, sure = false) {
  const c = t.pos, r = t.room, cos = Math.cos(t.yaw), sin = Math.sin(t.yaw), h = t.half, spots = [], cloth = t.def.drapes && t.def.mount === 'ceiling', over = ['ceiling', 'roof', 'wall'].includes(t.def.mount) && !cloth && t.fixed && c.y - h.y > r.min.y + 1.9, faced = !over && !t.def.flame && !r.outdoors && (cloth || (t.def.mount === 'wall' ? t.fixed : t.def.mount === 'floor' && h.y > 0.7) && c.z - h.z - r.min.z < 0.4), side = c.z - r.min.z < 1 || p.pos.z > c.z && r.max.z - c.z > 1 ? 1 : -1; if (!over && !faced) return spots;
  const place = (x, z) => ({ x: clear(c.x + x * cos + z * sin, r.min.x, r.max.x), y: r.min.y, z: clear(c.z - x * sin + z * cos, r.min.z, r.max.z) }), any = () => (sure ? 0 : (w.random() * 2 - 1) * 0.6), want = faced ? { x: clear(c.x + any() * h.x, r.min.x, r.max.x), y: r.min.y, z: clear(c.z + side * (h.z + (cloth ? 0.4 : 0.6)), r.min.z, r.max.z) } : place(any() * h.x, any() * h.z), along = h => { const n = Math.ceil(h / 0.4); return [...Array(2 * n + 1).keys()].map(i => (i - n) * h / n); };
  if (faced) for (const x of along(h.x)) spots.push({ ...want, x: clear(c.x + x, r.min.x, r.max.x) }); else for (const x of along(h.x + 0.15)) for (const z of along(h.z + 0.15)) spots.push(place(x, z)); const others = w.people.filter(q => q !== p && !q.dead && q.room === r).map(q => q.goal?.at ?? q.pos);
  return [want, ...spots.sort((a, b) => flat(a, want) - flat(b, want))].filter(q => vacant(w, r, q) && !others.some(o => flat(o, q) < 0.55)).slice(0, 4);
}

export function rim(t, q, out = 0.55) {
  const s = Math.sin(t.yaw), c = Math.cos(t.yaw), lain = t.up < 0.9 && Math.max(t.half.x, t.half.y, t.half.z), hx = lain || t.half.x, hz = lain || t.half.z, dx = q.x - t.pos.x, dz = q.z - t.pos.z, x = dx * c - dz * s, z = dx * s + dz * c || 0.01, k = Math.min((hx + out) / Math.abs(x), (hz + out) / Math.abs(z)); return { x: t.pos.x + (x * c + z * s) * k, y: t.room.min.y, z: t.pos.z + (z * c - x * s) * k };
}

export const cloth = t => !!t && !!t.def.drapes && ['ceiling', 'wall'].includes(t.def.mount);
export function enfold(w, e) {
  const t = e.thing, high = Math.max(t.pos.y + t.half.y - t.room.min.y - 1.6, 0.2); w.after(Math.sqrt(2 * high / 9.81), () => { for (const p of [...w.people]) if (p.cover && p.room === t.room && t.gap({ x: p.pos.x, y: t.pos.y, z: p.pos.z }) < 0.6) p.cover(t, e); });
}

function lost(w, p, u) {
  const t = u.thing, now = t.pos; if (t.ride || PERCHED.has(u.verb) || INSIDE.has(u.verb) || ['hide', 'walk', 'carry', 'ski'].includes(u.verb)) return false;
  u.from ??= { x: now.x, y: now.y, z: now.z }; u.stood ??= upright(t); u.whole ??= harm(t); if (!t.fixed && !t.joint && t.body.linvel().y < -0.5 && now.y - t.half.y > p.pos.y + 1.2) return false;
  const moved = Math.hypot(now.x - u.from.x, now.y - u.from.y, now.z - u.from.z) > 1; if (!moved && upright(t) > u.stood - 0.5 && harm(t) <= u.whole || t.loosed > w.time) return false;
  const at = { x: now.x, y: now.y, z: now.z }, r = p.room, a = Math.atan2(p.pos.x - at.x, p.pos.z - at.z); p.leave(); p.idle = 4; p.glance = { at, left: 3 }; if (Math.min(t.gap({ x: p.pos.x, y: now.y, z: p.pos.z }), flat(p.pos, u.from) - Math.max(t.half.x, t.half.z)) > 1.5) { p.yaw = a + Math.PI; return true; }
  p.reaction = { kind: 'startle', left: 1.2, at }; p.freeze = Math.max(p.freeze, 0.5); w.emit('startled', { at: p.pos, who: p, cause: why(w, t, 'shatter', 'comes_off', 'blade_flies', 'food_ruined', 'scatter', 'topple', 'fall', 'swing', 'slide') });
  p.goTo({ x: clear(p.pos.x + Math.sin(a) * 1.4, r.min.x, r.max.x), y: r.min.y, z: clear(p.pos.z + Math.cos(a) * 1.4, r.min.z, r.max.z) }, { then: () => { p.yaw = Math.atan2(at.x - p.pos.x, at.z - p.pos.z); p.glance = { at, left: 2.5 }; p.idle = 3; } }); return true;
}

function ousted(w, p, u) {
  const t = u.verb === 'play' && u.thing.stool || u.thing, up = t.def.climbs && !['look', 'admire'].includes(u.verb); if (t.gone || !up && t === u.thing && !PERCHED.has(u.verb) || t.def.guards_drop) return false; if (t.pulled) return false;
  const now = t.pos, was = (u.at ??= { x: now.x, y: now.y, z: now.z }), tilt = upright(t); u.up ??= tilt; if (!(up && t.weak) && Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) < 0.3 && tilt > u.up - 0.2 && !(legless(t) && w.time - t.toppled > 0.25)) return false;
  if (up) p.fall(w.emit('gives_way', { thing: t, loud: 0.5, who: p, cause: t.weak ? why(w, t, 'weaken') : t.cause }), 3); else { const e = w.emit('tipped_out', { thing: t, at: p.pos, who: p, loud: 0.4, cause: t.cause }); p.leave(); p.trip(e, { skip: t, high: headOf(u.thing, u.verb) }); } return true;
}

export const dropped = (w, p, u = p.using) => !pinned(p) && ousted(w, p, u);

const MOUTH = new Set(['eat', 'drink']), STRIDES = new Set(['dance', 'skate', 'jiggle']);
export const treads = u => seatOf(u.thing, u.verb)?.kind === 'treadmill';
export const strides = u => !!u && (STRIDES.has(u.verb) || treads(u));
// What is poured over a machine lies on the belt its user runs on; what only spreads across the floor beside it does not.
export const onBelt = (q, t) => t.gap({ x: q.at.x, y: t.pos.y, z: q.at.z }) < 0.05 || q.wide > 0 && flat(q.at, t.pos) < q.wide;

export function during(w, p, dt) {
  const u = p.using, t = u.thing; u.t = (u.t ?? 0) + dt; if (MOUTH.has(u.verb)) { p.swallow(t, u.cause, (u.had ??= new Set())); dose(w, p, t, u.had); } const out = outside(w, p, u, dt); if (out !== undefined) return out; if (habit(w, p, dt)) return true; if (dropped(w, p, u) || !pinned(p) && lost(w, p, u)) return true; settle(p, u, dt);
  const own = duringPublic(w, p, u, t, dt); if (own !== undefined) return own;
  if (RIDES[t.type] && ['ride', 'wait'].includes(u.verb)) return p.aboard === t ? false : queue(w, p, t, u);
  if (u.verb === 'ride') {
    if (t.type === 'sleigh' && (t.spooked || t.open)) return thrown(w, p, t, w.emit('bolts', { thing: t, who: p, loud: 0.9, cause: t.spooked ?? why(w, t, 'opened') }), 8);
    if (t.type === 'snowmobile' && (t.runaway || !t.has('brake'))) return thrown(w, p, t, w.emit('bolts', { thing: t, who: p, loud: 0.9, cause: why(w, t, 'speed_up', 'brake_gone') }), 9);
  }
  if (u.verb === 'skate') { u.angle = (u.angle ?? Math.atan2(p.pos.x - t.pos.x, p.pos.z - t.pos.z)) + dt * 0.22; const R = u.radius ??= 0.35 + w.random() * 0.45, r = p.room, to = { x: t.pos.x + Math.sin(u.angle) * t.half.x * R, z: t.pos.z + Math.cos(u.angle) * t.half.z * R }, dx = to.x - p.pos.x, dz = to.z - p.pos.z, d = Math.hypot(dx, dz) || 1, v = Math.min(3.2, d * 2); p.speed = v; p.yaw = Math.atan2(dx, dz); p.pos = { x: Math.min(r.max.x - 0.4, Math.max(r.min.x + 0.4, p.pos.x + dx / d * v * dt)), y: p.pos.y, z: Math.min(r.max.z - 0.4, Math.max(r.min.z + 0.4, p.pos.z + dz / d * v * dt)) }; return false; }
  if (t.def.traps && t.jammed && ['open', 'hide', 'relax', 'use', 'chill', 'cook', 'look'].includes(u.verb) && !t.def.drops) { if (t.def.grabs) { p.die('caught in the machinery', why(w, t, 'stuck'), t); return true; } trap(w, p, t, why(w, t, 'stuck')); return true; }
  if (t.def.jams && u.verb === 'walk') return goRound(p, u, dt);
  if (t.def.drops && t.open && ['open', 'use'].includes(u.verb) && u.t > 1) { const e = w.emit('tumbles_in', { thing: t, who: p, loud: 0.5, cause: why(w, t, 'opened', 'stuck') }); p.fall(e, null, { hidden: true }); return true; }
  if (t.def.grabs && sabotaged(w, t) && !['look', 'admire', 'repair'].includes(u.verb) && t.type !== 'ceiling_fan') {
    u.caught = (u.caught ?? 0) + dt; if (u.caught < 0.7) return false; const cause = why(w, t, 'snagging', 'speed_up', 'switched_on', 'runaway');
    if (t.def.bathes) { if (!p.held) plunge(w, p, t, cause); p.held = (p.held ?? 0) + dt; if (p.held > 3) { p.die('drowned', cause, t); return true; } return false; } if (t.type === 'treadmill') return thrown(w, p, t, cause, 0); p.die('caught in the machinery', cause, t); return true;
  }
  if (t.type === 'barbell' && u.verb === 'exercise' && (t.parts['rack pin'].broken || t.parts.collar.broken) && u.t > 0.6) { p.die('crushed', why(w, t, 'snap', 'knocked_off', 'topple'), t); return true; }
  if (t.def.traps && t.runaway && w.powered(t) && u.verb === 'relax') { u.left = Math.max(u.left, 1); if (roasted(w, p, t, dt)) return true; }
  if (['sleep', 'sit'].includes(u.verb) && stung(w, p, t)) return true; if (tucked(p)) u.left = Math.max(u.left, 1);
  if (inWater(u) && t.fluidTemp > 45) { const cause = why(w, t, 'runaway', 'boiling'); if (p.drunk < 0.5 && !p.asleep) { p.burn(t, cause); return true; } if (t.fluidTemp > 60) { p.die('scalded', cause, t); return true; } }
  return false;
}

export function thrown(w, p, t, cause, speed) {
  if (speed && !t.fixed) { w.roll(t); w.push(t, { x: Math.sin(t.yaw), y: 0, z: Math.cos(t.yaw) }, speed, cause); } const way = speed ? t.yaw + 2.2 : t.type === 'treadmill' ? t.yaw : p.yaw + Math.PI; p.leave(); const e = w.emit('thrown', { thing: t, who: p, at: p.pos, loud: 0.8, cause }), hard = w.near({ ...p.pos, y: p.pos.y + 0.5 }, speed ? 3 : 1.6, o => o !== t && o.def.mass > 60 && !o.def.soft && !o.def.bathes && !o.lit)[0];
  if (hard) { p.die('cracked their head', e, hard); return true; } const lands = () => !p.dead && !p.slumped && land(w, p, e, { skip: t, yaw: way });
  hurl(w, p, { x: Math.sin(way), y: 0, z: Math.cos(way) }, speed ? 2.2 : 1.3, e, { skip: t, then: lands }); return true;
}

const LAIN = new Set(['sit', 'sleep', 'relax', 'bathe', 'wash', 'chill']);
export function sink(w, p, u, cause) { p.slumped = u && (inWater(u) || LAIN.has(u.verb)) ? { thing: u.thing, verb: u.verb } : null; if (!inWater(u)) return; plunge(w, p, u.thing, cause); w.after(4, () => { if (p.down > 0 && !p.dead) p.die('drowned', cause, u.thing); }); }

export function dose(w, p, t, had = new Set()) {
  const once = k => !had.has(k) && !!had.add(k); if (t.def.medicine && t.parts.label?.broken && once('label')) w.after(10, () => p.die('poisoned', why(w, t, 'message_changed'), t));
  if (t.def.spoils && Object.values(t.parts).some(q => q.broken && q.role === 'shatter') && once('spoilt')) w.after(14, () => { if (p.able) p.knock(12, w.emit('food_poisoning', { at: p.pos, who: p, loud: 0.5, cause: why(w, t, 'shatter') })); });
  if (t.spiked && once('spiked')) w.after(8, () => { if (p.able) p.knock(14, w.emit('food_poisoning', { at: p.pos, who: p, loud: 0.5, cause: t.spiked })); });
  if (t.def.sneezes && Object.values(t.parts).some(q => q.broken) && once('sneeze')) sneeze(w, p, t.pos, why(w, t, 'dusts'));
}

export function relight(w, t, p, e) { const f = Object.values(t.parts).find(q => q.role === 'flame'); if (!t.def.flame || t.lit) return; if (f) f.broken = false; t.lit = true; t.leak = t.parts['gas pipe']?.broken || t.parts.hose?.broken ? t.leak : 0; w.emit('lit', { thing: t, who: p, cause: e }); }

export function thinIce(w) {
  for (const l of w.things.values()) { if (l.type !== 'frozen_lake' || !l.holes?.length) continue; for (const p of w.people) { if (p.dead || p.sinking || p.pos.y > l.pos.y + l.half.y + 0.6 || Math.abs(p.pos.x - l.pos.x) > l.half.x || Math.abs(p.pos.z - l.pos.z) > l.half.z) continue; const near = l.holes.filter(h => flat(h.at, p.pos) < 2.6); if (near.reduce((s, h) => s + h.size, 0) < 2) continue; p.sinking = true; p.leave(); p.down = 99; p.state = 'sinking'; const e = w.emit('falls_through', { at: p.pos, who: p, loud: 0.9, cause: near.at(-1).cause }); plunge(w, p, l, e); w.after(3, () => { p.die('drowned', e); if (!p.dead) return; p.dead.hidden = true; w.after(4, () => { const { at } = near.sort((a, b) => flat(a.at, p.pos) - flat(b.at, p.pos))[0]; p.pos = { x: at.x, y: p.pos.y, z: at.z }; p.sinking = false; Object.assign(p.dead, { hidden: false, afloat: true }); w.emit('surfaces', { at: p.pos, who: p, loud: 0.2, cause: p.dead.event }); }); }); } }
}

const HANDFUL = { smoke: 'cigar', drink: 'glass', eat: 'plate', read: 'book', carry: 'load' }, SMOULDERS = new Set(['cigar', 'cigarette', 'lighter']), BREAKS = new Set(['glass', 'plate', 'bauble']), QUIET = new Set(['cloth', 'canape', 'cigar', 'cigarette', 'lighter', 'book']);
const flying = t => { const v = t.body.linvel(); return Math.hypot(v.x, v.y, v.z) > 2; };
const PIECE = { knife: 'knife', knives: 'knife', blades: 'sword', razor: 'razor', bottles: 'bottle' };
export const holding = p => (p.wields?.held ? { thing: p.wields.thing, what: PIECE[p.wields.part] ?? 'load' } : p.carrying ? { thing: p.carrying, what: 'load' } : p.using && HANDFUL[p.using.verb] ? { thing: p.using.thing, what: HANDFUL[p.using.verb] } : null);

// `shown` is what the picture has put in the hand that was hit; it wins over what the rules know.
export function spillHand(w, p, cause, shown = null) {
  if (p.carrying) return fumble(w, p, cause); const has = holding(p), what = shown ?? has?.what; if (!what) return w.emit('near_miss', { at: p.pos, who: p, loud: 0.6, cause }); const t = has && (!shown || shown === has.what) ? has.thing : null, own = t && !t.gone && !t.fixed && !flying(t) && (what === 'load' ? t.def.mass <= 25 : ['glass', 'plate'].includes(what) && t.def.mass < 2 && Math.max(t.half.x, t.half.z) < 0.25);
  const e = w.emit('dropped', { ...(own ? { thing: t } : {}), at: p.pos, who: p, what, loud: BREAKS.has(what) ? 0.7 : QUIET.has(what) ? 0.1 : 0.4, cause }), s = Math.sin(p.yaw), c = Math.cos(p.yaw), feet = { x: p.pos.x + s * 0.3, y: p.pos.y, z: p.pos.z + c * 0.3 };
  if (SMOULDERS.has(what)) w.embers.push({ at: { ...p.pos, y: p.pos.y + 0.05 }, r: 0.5, heat: 160, left: 6, small: true, tiny: true, cause: e }); if (p.using) { p.leave(); p.idle = 2.5; }
  const wet = t?.fluid && !t.fluid.airborne; if (what === 'glass') w.pour(wet ? t.def.holds.fluid : 'champagne', wet ? 0.4 : 0.25, feet, wet ? Math.min(t.fluidTemp, 95) : 12, e, p.room); else if (what === 'can') w.pour('water', 2, feet, 12, e, p.room);
  const out = own && 0.35 + Math.max(t.half.x, t.half.z); if (own) letFall(w, t, { x: p.pos.x + s * out, y: p.pos.y + 1 + t.half.y, z: p.pos.z + c * out }, e); return e;
}
function letFall(w, t, from, e) {
  const r = t.room; t.cause = e; t.body.setTranslation({ x: clear(from.x, r.min.x, r.max.x), y: from.y, z: clear(from.z, r.min.z, r.max.z) }, true); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  w.after(0.45, () => { if (t.gone) return; for (const p of Object.values(t.parts)) if (!p.broken && (p.role === 'vessel' && !['steel', 'wood'].includes(p.material) || ['shatter', 'dish'].includes(p.role))) w.breakPart(t, p, { dir: { x: 0.01, y: -1, z: 0 }, cause: e, how: 'dropped' }); });
}
