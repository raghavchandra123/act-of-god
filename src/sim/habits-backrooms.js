import RAPIER from '@dimforge/rapier3d-compat';
import { FLUIDS } from './materials.js';
import { soak } from './fields.js';
import { trap, thrown, spent } from './uses.js';
import { whenFed } from './mishaps.js';
import { isWoman } from './names.js';
import { steps } from './nav.js';
import { chest, spotOn, COVER } from './seats.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const why = (w, t, ...kinds) => w.events.findLast(e => e.thing === t && kinds.includes(e.kind)) ?? t.cause;
const broken = (t, role) => Object.values(t.parts).some(p => p.role === role && p.broken);
const food = t => t.def.dish || t.def.draws.some(v => v === 'eat' || v === 'drink');
const inBath = u => u.thing.def.bathes && u.thing.litres > 40 && ['bathe', 'relax', 'chill', 'wash'].includes(u.verb);
export const helpless = p => p.asleep || p.drunk > 0.5 || p.using?.verb === 'sleep';
const over = (t, p, pad = 0.1) => Math.abs(p.x - t.pos.x) < t.half.x + pad && Math.abs(p.z - t.pos.z) < t.half.z + pad;
const others = (w, t) => [...w.things.values()].filter(o => o !== t && !o.gone && o.room === t.room);
const BEDS = { four_poster_bed: 0.66, wall_bed: 0.5 }, HANDS_OFF = new Set(['look', 'admire', 'repair', 'clean', 'deliver', 'guard']);

export const BACKROOM_ROLES = {
  clog(w, t, p, c) { p.broken = true; t.blocked = w.emit('blocked', { thing: t, part: p.name, loud: 0.2, cause: c.cause }); if (t.def.pressurised?.squeezed) t.fault = t.blocked; return t.blocked; },
  dust(w, t, p, c) {
    p.broken = true; const { does, r } = t.def.dusts, e = w.emit('dusts', { thing: t, part: p.name, r, lasts: 2, loud: 0.2, cause: c.cause });
    for (const o of w.near(t.pos, r, o => o.room === t.room && food(o) && !o[does])) o[does] = w.emit('dusted', { thing: o, by: t, cause: e }); return e;
  },
  fault(w, t, p, c) { p.broken = true; return (t.fault = w.emit('cracked', { thing: t, part: p.name, loud: 0.15, cause: c.cause })); },
  spring(w, t, p, c) { p.broken = true; const e = w.emit('springs', { thing: t, part: p.name, loud: 0.9, cause: c.cause }); SPRINGS[t.def.springs](w, t, e); return e; },
  ballast(w, t, p, c) { p.broken = true; const e = w.emit('unbalanced', { thing: t, part: p.name, loud: 0.8, cause: c.cause }); if (t.folded) slam(w, t, e); return e; },
  waft(w, t, p, c) { return whenFed(w, t, p, c, cause => { t.wafted = 0; return (t.wafting = w.emit('wafts', { thing: t, loud: 0.2, cause })); }); },
  doser(w, t, p, c) { p.broken = true; return (t.misdosed = w.emit('misdosed', { thing: t, loud: 0.2, cause: c.cause })); },
  jug(w, t, p, c) { p.broken = true; const e = w.emit('burst_open', { thing: t, part: p.name, loud: 0.5, cause: c.cause }); empty(w, t, p.name, e); return e; },
  calls(w, t, p, c) { const to = w.rooms.get(t.def.calls[p.name]) ?? null, e = w.emit('rings', { thing: t, part: p.name, to, loud: 0.8, cause: c.cause }); if (to) send(w, t, to, e); return e; }
};

const SPRINGS = {
  shuts(w, t, e) { const inside = w.people.filter(p => p.using?.thing === t && inBath(p.using)); t.shut = t.jammed = true; t.shape = `${t.type}_shut`; for (const p of inside) enclose(w, p, t, e, true); },
  flings(w, t, e) { for (const p of w.people) if (p.using?.thing === t && !HANDS_OFF.has(p.using.verb)) thrown(w, p, t, e, 0); },
  folds(w, t, e) {
    if (t.folded) return; const inside = w.people.filter(p => !p.dead && (p.using?.thing === t && !HANDS_OFF.has(p.using.verb) || (p.asleep || p.down > 0 && p.slumped?.thing === t) && p.room === t.room && over(t, p.pos, 0.7))), lying = others(w, t).filter(o => (!o.fixed || o.resting) && over(t, o.pos) && o.pos.y < t.room.min.y + 1.4), { half } = t, pos = { ...t.pos };
    t.folded = t.jammed = true; t.flat = { pos, half }; const up = { x: pos.x, y: pos.y - half.y + half.z + 0.05, z: pos.z - half.z + half.y };
    turn(w, t, up, -Math.PI / 2, 0.35, () => { t.half = { x: half.x, y: half.z, z: half.y }; for (const o of others(w, t)) if (['x', 'y', 'z'].every(k => Math.abs(o.pos[k] - up[k]) < o.half[k] + t.half[k])) w.impact(o, 300, e); if (broken(t, 'ballast')) slam(w, t, why(w, t, 'unbalanced')); });
    for (const p of inside) { p.down = 0; p.asleep = false; enclose(w, p, t, e, true); } for (const o of lying) { solid(w, o); w.push(o, { x: 0, y: 0.8, z: 1 }, 3, e); }
  }
};

function turn(w, t, to, angle, seconds, done) { (w.turning ??= []).push({ t, from: { ...t.pos }, to, a: t.tilt ?? 0, b: angle, k: 0, seconds, done }); }
function stepTurning(w, dt) {
  for (const m of [...w.turning]) {
    m.k = Math.min(1, m.k + dt / m.seconds); const e = m.k * m.k, a = (m.t.tilt = m.a + (m.b - m.a) * e) / 2, y = m.t.yaw / 2, at = k => m.from[k] + (m.to[k] - m.from[k]) * e;
    m.t.body.setTranslation({ x: at('x'), y: at('y'), z: at('z') }, true); m.t.body.setRotation((m.t.turn = { x: Math.cos(y) * Math.sin(a), y: Math.sin(y) * Math.cos(a), z: -Math.sin(y) * Math.sin(a), w: Math.cos(y) * Math.cos(a) }), true);
  }
  const ended = w.turning.filter(m => m.k >= 1); w.turning = w.turning.filter(m => m.k < 1); for (const m of ended) m.done?.();
}
function unfold(w, t, seconds, done) { t.folded = t.jammed = false; const { pos, half } = t.flat; t.half = half; turn(w, t, pos, 0, seconds, done); }
function slam(w, t, cause) {
  const inside = new Set(w.people.filter(p => p.trapped?.thing === t));
  unfold(w, t, 0.5, () => { const e = w.emit('slams_down', { thing: t, loud: 1.2, cause }); for (const p of w.people) if (!p.dead && p.room === t.room && over(t, p.pos)) inside.has(p) ? p.knock(5, e) : p.die('crushed', e, t); for (const o of others(w, t)) if (!o.fixed && over(t, o.pos, 0) && o.pos.y < t.pos.y + t.half.y) w.impact(o, 500, e); });
}

function enclose(w, p, t, cause, hidden = false) { p.pos = { x: t.pos.x, y: p.room.min.y, z: t.pos.z }; trap(w, p, t, cause); if (p.trapped) p.trapped.hidden = hidden; }
function empty(w, t, name, cause) { const j = t.def.jugs[name], side = Object.keys(t.def.jugs).indexOf(name) ? 0.3 : -0.3; return w.pour(j.fluid, j.litres, { x: t.pos.x + side, y: t.pos.y, z: t.pos.z + 0.2 }, t.room.temp, cause, t.room); }
function drench(w, p, fluid, cause) { if (p.drench?.fluid === fluid) p.drench.left = 45; else p.drench = { fluid, left: 45, cause: w.emit('drenched', { at: p.pos, who: p, fluid, cause }) }; }

const FAILS = {
  bursts(w, p, t, e) {
    const hot = t.fluidTemp > 60, wets = t.fluid.puts_out; w.spill(t, t.litres, e); if (wets) for (const o of w.near(t.pos, 0.35, o => o !== t)) soak(w, o, 0.7, e);
    if (!hot) p.hurt({ energy: 420, how: 'struck', cause: e, thing: t }); else if (helpless(p)) p.die('scalded', e, t); else p.burn(t, e);
  },
  drenches(w, p, t, e) { t.litres = 0; drench(w, p, t.def.holds.fluid, e); }
};
function fail(w, p, t) { const e = w.emit('goes_off', { thing: t, who: p, loud: t.def.fails === 'bursts' ? 1.2 : 0.4, cause: t.fault }); t.fault = null; FAILS[t.def.fails](w, p, t, e); return true; }

const MISTAKES = {
  season(w, p, t, e) { const o = w.near(t.pos, 9, o => o !== t && o.room === t.room && food(o) && !o.poison).sort((a, b) => !!b.def.delivers - !!a.def.delivers || flat(a.pos, t.pos) - flat(b.pos, t.pos))[0]; if (o) o.poison = w.emit('dusted', { thing: o, who: p, by: t, cause: e }); },
  mix(w, p, t, e) { for (const n of Object.keys(t.def.jugs)) if (!t.parts[n].broken) { t.parts[n].broken = true; empty(w, t, n, e); } }
};

export function may(w, p, t, verb) {
  if (t.carrier) return false; if (HANDS_OFF.has(verb) && verb !== 'deliver') return true; if (t.shut || verb === 'shave' && isWoman(p.name) || t.folded || t.set) return false;
  if (t.def.mistaken?.verb === verb) return t.parts[t.def.mistaken.label].broken; if (verb === 'deliver') return deliverable(w, p, t); return verb !== 'jiggle' || !broken(t, 'spring');
}
export const mayEat = (p, t) => t.def.allergen !== p.traits.allergy || !t.def.allergen || !!t.parts[t.def.declares]?.broken;
export const keen = (p, verb) => (verb === 'deliver' || p.role === 'guest' && ['shave', 'wash'].includes(verb) ? 2.5 : 1);
const settled = (w, t) => t.def.delivers.includes(t.room.id) && !(t.delivered < w.time - 200);
const deliverable = (w, p, t, asked = false) => !!t.def.delivers && (asked || !settled(w, t)) && !w.evening?.programme?.relies(t) && !t.carrier && !t.gone && !t.burning && !(t.leak > 0) && !p.carrying && !(t.delivered > w.time - 100) && !Object.values(t.parts).some(q => q.broken && ['vessel', 'jug', 'scatter', 'dish', 'pressure'].includes(q.role)) && t.def.delivers.some(id => w.rooms.has(id) && t.room.id !== id) && !w.people.some(o => o !== p && o.using?.thing === t);

function send(w, t, room, e) {
  const c = w.people.filter(p => p.role === 'cleaner' && p.able && !p.carrying && !p.fleeing).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos))[0]; if (!c) return;
  const o = [...w.things.values()].filter(o => o.def.delivers?.includes(room.id) && o.room !== room && deliverable(w, c, o, true)).sort((a, b) => flat(a.pos, c.pos) - flat(b.pos, c.pos))[0]; c.bring(e, room);
  if (o) { o.wanted = room.id; c.goUse(o, 'deliver', { why: e }); } else c.goTo({ x: (room.min.x + room.max.x) / 2, y: room.min.y, z: (room.min.z + room.max.z) / 2 }, { why: e });
}

export function solid(w, t) { t.ghost = false; t.resting = null; t.collider.setSensor(false); if (t.fixed) t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); }
const heading = t => (t.turn ? 2 * Math.atan2(t.turn.y, t.turn.w) : t.yaw), laid = (bed, t) => ({ ...spotOn({ pos: bed.pos, room: bed.room, yaw: heading(bed) }, COVER), y: bed.pos.y - bed.half.y + BEDS[bed.type] + COVER.up + t.half.y });
export const coverOf = t => { const c = t.cover; return c && !c.gone && c.resting?.by === t ? c : null; };
// The bed a blanket covers, or null when it lies anywhere else.
export const coveredBy = t => (t?.resting && coverOf(t.resting.by) === t ? t.resting.by : null);
export function makeBeds(w) {
  for (const t of w.things.values()) { const bed = t.def.covers && others(w, t).find(o => BEDS[o.type] && !o.folded && !coverOf(o) && over(o, t.pos, 0)); if (!bed) continue; ghost(t); bed.cover = t; t.resting = { by: bed }; t.body.setTranslation(laid(bed, t), true); }
}
const dropped = ({ by, at }) => by.gone || by.folded || (at ? Math.hypot(...['x', 'y', 'z'].map(k => by.pos[k] - at[k])) > 0.1 : by.up < 0.9);
// The lead of a blanket from its corner over the edge of the bed to a socket in the wall behind it.
export function flex(t) {
  const bed = t.def.covers && coveredBy(t); if (!bed) return null; const r = t.room, on = (x, y, z) => ({ ...spotOn({ pos: bed.pos, room: r, yaw: heading(bed) }, { x, z }), y: bed.pos.y - bed.half.y + y }), h = bed.half, x = bed.pos.x + h.x + 0.14, wall = r.min.z;
  const way = [on(COVER.x + 0.75, 0.70, COVER.z - 0.62), on(0.96, 0.64, -0.42), on(1.0, 0.03, -0.55), { x, y: r.min.y + 0.03, z: wall + 0.04 }, { x, y: r.min.y + 0.3, z: wall + 0.02 }]; return way.slice(1).map((p, i) => [way[i], p]);
}
export function flexes(w) { const out = []; for (const t of w.things.values()) { const way = t.def.covers && flex(t); if (!way) continue; const p = way.at(-1)[1]; out.push(...way, [{ ...p, z: p.z - 0.01 }, { ...p, z: t.room.min.z }, null, 4]); } return out; }
// Whatever has a cable comes out of the wall when somebody carries it off.
export function pickUp(t, p) { if (t.def.power && !t.def.power.source) t.cut = true; ghost(t); t.carrier = p; }
export function ghost(t) { t.ghost = true; t.collider.setSensor(true); t.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); }

function lift(w, p, t) {
  p.leave(); const ids = t.def.delivers.filter(id => w.rooms.has(id) && id !== t.room.id), to = w.rooms.get(ids.includes(t.wanted) ? t.wanted : ids[Math.floor(w.random() * ids.length)]); t.wanted = null; if (!to) return true;
  pickUp(t, p); p.carrying = t; t.bound = { room: to, spot: berth(w, t, to), tries: 0 }; return true;
}
const clear = (t, here, by, at) => !here.some(q => q !== by && Math.abs(q.pos.x - at.x) < q.half.x + t.half.x + 0.03 && Math.abs(q.pos.z - at.z) < q.half.z + t.half.z + 0.03 && Math.abs(q.pos.y - at.y) < q.half.y + t.half.y || q.lit && flat(q.pos, at) < q.half.x + 1);
function berth(w, t, room) {
  const here = [...w.things.values()].filter(o => o !== t && !o.gone && o.room === room), pick = a => a[Math.floor(w.random() * a.length)];
  if (t.def.lands === 'water') { const o = pick(here.filter(o => o.def.bathes && !o.shut)); if (o) return { by: o, at: { x: clamp(o.pos.x + o.half.x + t.half.x + 0.25, room.min.x + 0.6, room.max.x - 0.6), y: room.min.y + t.half.y + 0.01, z: clamp(o.pos.z + o.half.z * 0.6, room.min.z + 0.5, room.max.z - 0.5) } }; }
  const bed = t.def.lands === 'bed' && pick(here.filter(o => BEDS[o.type] && !o.folded)); if (bed) return { by: bed, bed: true, at: { x: bed.pos.x + (w.random() - 0.5) * bed.half.x * 0.7, y: room.min.y + BEDS[bed.type] + t.half.y + (coverOf(bed) ? 0.06 : 0), z: bed.pos.z + bed.half.z * (0.35 + w.random() * 0.25) } };
  const tops = here.filter(o => o.def.supports && !o.def.soft && o.half.x > t.half.x + 0.05 && o.half.z > t.half.z + 0.05 && o.pos.y + o.half.y < room.min.y + 1.4);
  for (let i = 0; i < 12 && tops.length; i++) { const o = pick(tops), at = { x: o.pos.x + (w.random() * 2 - 1) * (o.half.x - t.half.x - 0.05), y: o.pos.y + o.half.y + t.half.y + 0.005, z: o.pos.z + (w.random() * 2 - 1) * (o.half.z - t.half.z - 0.05) }; if (clear(t, here, o, at)) return { by: o, at }; }
  return null;
}
function carryOn(w, p, t) {
  const b = t.bound, r = b.room, o = b.spot?.by; if (++b.tries > 5) return setDown(w, p, t, null); const s = b.spot?.at ?? { x: (r.min.x + r.max.x) / 2, z: (r.min.z + r.max.z) / 2 };
  p.goTo({ x: clamp(s.x, r.min.x + 0.4, r.max.x - 0.4), y: r.min.y, z: clamp(o ? o.pos.z + o.half.z + 0.5 : s.z, r.min.z + 0.4, r.max.z - 0.4) }, { then: () => p.carrying === t && p.room === r && setDown(w, p, t, b.spot) });
}
function setDown(w, p, t, spot) {
  const r = p.room, here = [...w.things.values()].filter(o => o !== t && !o.gone && o.room === r), fits = spot && !spot.by.gone && !spot.by.folded && spot.by.room === r && (spot.bed || clear(t, here, spot.by, spot.at)), at = fits ? spot.at : { x: clamp(p.pos.x + Math.sin(p.yaw) * 0.6, r.min.x + 0.5, r.max.x - 0.5), y: r.min.y + t.half.y + 0.01, z: clamp(p.pos.z + Math.cos(p.yaw) * 0.6, r.min.z + 0.5, r.max.z - 0.5) };
  p.carrying = t.carrier = null; t.room = r; t.delivered = w.time; p.idle = 1; t.body.setTranslation(at, true); t.face(0);
  if (fits && spot.bed) t.resting = { by: spot.by, at: { ...spot.by.pos } }; else { solid(w, t); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
  const brings = cause => w.emit('delivers', { thing: t, who: p, to: r, cause }), tampered = ['poison', 'drowsy', 'fault', 'misdosed', 'taintCause', 'spiked'].filter(k => t[k]); for (const k of tampered) t[k] = brings(t[k]); if (!tampered.length) brings(null);
}
export function fumble(w, p, cause) { const t = p.carrying; p.carrying = t.carrier = null; if (t.gone) return; const held = t.fixed, e = w.emit('fumbles', { thing: t, who: p, loud: 0.5, cause }); solid(w, t); t.cause = e; t.room = p.room; if (held) t.body.setLinvel({ x: Math.sin(p.yaw) * 1.2, y: 0.3, z: Math.cos(p.yaw) * 1.2 }, true); }
function stepCarrying(w) {
  for (const p of w.people) {
    const t = p.carrying; if (!t) continue; if (t.gone) { p.carrying = null; continue; } if (!p.able || p.fleeing || !t.fixed) { fumble(w, p, p.dead?.event ?? p.fleeing?.cause ?? p.trapped?.cause ?? (p.down > 0 ? p.downCause : t.cause)); continue; }
    if (p.freeze <= 0 && !p.path.length && !p.goal && !p.using) carryOn(w, p, t); if (!t.carrier) continue; const s = Math.sin(p.yaw), c = Math.cos(p.yaw), reach = 0.28 + t.half.z; t.room = p.room;
    t.body.setTranslation({ x: p.pos.x + s * reach, y: p.pos.y + 0.98 + Math.min(t.half.y, 0.2), z: p.pos.z + c * reach }, true); t.face(p.yaw);
  }
}

export function choke(w, p, cause) {
  const e = w.emit('choking', { at: p.pos, who: p, loud: 0.6, cause }); p.leave(); p.down = 99; p.state = 'down'; p.downCause = e; w.after(15, () => p.down > 90 && p.downCause === e && p.die('choked', e));
  w.after(1.4, () => { const o = w.people.filter(o => o !== p && o.able && !o.fleeing && o.room === p.room && flat(o.pos, p.pos) < 9).sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0]; o?.goTo({ x: p.pos.x + 0.6, y: p.pos.y, z: p.pos.z }, { run: true, why: e, then: () => { if (p.dead || p.downCause !== e) return; p.down = 1; w.emit('saved', { at: p.pos, who: o, with: p, loud: 0.3, cause: e }); } }); });
}
function flinch(w, p, e, u = p.using) {
  if (p.dead) return; if (p.carrying) return fumble(w, p, e); if (!u || (u.t ?? 0) < 1) return;
  if (u.verb === 'shave') p.die('cut their own throat', w.emit('flinches', { at: p.pos, who: p, loud: 0.3, cause: e }), u.thing); else if (u.verb === 'eat' && u.thing.def.chokes) choke(w, p, e);
}

export function heed(w, e) {
  const t = e.thing; if (e.kind === 'startled') return flinch(w, e.who, e.cause ?? e);
  if (e.kind === 'alarm') w.after(0.35, () => { for (const p of w.people) if (p.able) flinch(w, p, e); });
  if (t && (e.kind === 'shot' || e.loud >= 0.5) && !(e.kind === 'fumbles')) for (const p of w.people) { const u = p.using; if (p.carrying === t && e.kind === 'shot' || u?.thing === t && p !== e.who) w.after(0.2, () => flinch(w, p, e, u)); }
  if (e.kind === 'shatter' && t?.def.fills && t.parts[e.part]?.role === 'shatter') { t.jammed = false; if (t.depth > 0.1) w.pour('water', 6 + t.depth * 25, { x: t.pos.x, y: t.pos.y, z: t.pos.z + 0.6 }, t.fluidTemp, e, t.room); t.depth = 0; }
  if (e.kind !== 'repaired') return; if (t.folded) unfold(w, t, 1.6); if (t.set) t.fluidTemp = t.def.holds.temp; t.shut = false; t.shape = t.blocked = t.fault = t.wafting = t.misdosed = t.overdosed = t.set = null; t.depth = t.pressure = t.shaking = 0; for (const p of Object.values(t.parts)) if (p.role in BACKROOM_ROLES && !['jug', 'dust'].includes(p.role)) p.broken = false;
}

export function habit(w, p, dt) {
  const u = p.using, t = u.thing, v = u.verb; if (t.carrier && t.carrier !== p || (t.shut || t.folded) && !HANDS_OFF.has(v)) { p.leave(); return true; }
  if (v === 'deliver') return u.t > 1.2 && lift(w, p, t); if (HANDS_OFF.has(v)) return false;
  if (t.fault && u.t > 0.8) return fail(w, p, t);
  if ((t.def.seats || t.def.soft) && u.t > 1.5 && w.ticks % 20 === 0) { const o = others(w, t).find(o => o.fault && o.def.fails === 'bursts' && over(t, o.pos) && o.pos.y > t.room.min.y + 0.3); if (o) return fail(w, p, o); }
  if (t.def.mistaken?.verb === v && !u.mistook && u.t > 2.5) { u.mistook = true; MISTAKES[t.def.mistaken.does](w, p, t, w.emit('mixed_up', { thing: t, who: p, loud: 0.1, cause: why(w, t, 'message_changed') })); }
  if (t.set && inBath(u)) { enclose(w, p, t, t.set); return true; }
  if (t.def.bathes && broken(t, 'step')) { p.knock(8, w.emit('missed_step', { thing: t, who: p, loud: 0.5, cause: why(w, t, 'weaken') })); return true; }
  if (t.overdosed && inBath(u) && u.t > 1.5) { if (helpless(p)) p.die('burned by chemicals', t.overdosed, t); else p.burn(t, t.overdosed); return true; }
  if (t.fluid?.clings && broken(t, 'vessel') && u.t > 1) drench(w, p, t.def.holds.fluid, why(w, t, 'burst_open'));
  if (v === 'jiggle' && w.powered(t)) { if (broken(t, 'grab') && u.t > 0.7) { p.die('caught in the machinery', why(w, t, 'snagging'), t); return true; } if (t.runaway && (u.shaken = (u.shaken ?? 0) + dt) > 2.5) return thrown(w, p, t, why(w, t, 'speed_up'), 0); }
  return v === 'wash' && t.def.fills ? shower(w, p, t, dt) : false;
}

const thief = (w, t) => w.powered(t) && [...w.things.values()].find(o => o !== t && o.leak > 0.2 && o.litres > 0 && o.def.holds?.fluid === 'water' && o.def.mount !== 'table');
function shower(w, p, t, dt) {
  if (!p.using.inside) { p.using.inside = true; p.pos = { x: t.pos.x, y: p.room.min.y, z: t.pos.z }; }
  p.wet = { until: w.time + 90, cause: p.using.cause }; if (t.jammed && t.has('shatter')) { enclose(w, p, t, why(w, t, 'stuck')); return true; }
  const o = thief(w, t); if (o) return leap(w, p, t, w.emit('cold_stolen', { thing: t, who: p, loud: 0.2, cause: o.leakCause })); if (t.fluidTemp > 46) return leap(w, p, t, why(w, t, 'runaway'));
  if (t.blocked && (t.depth = (t.depth ?? 0) + dt * 0.1) > 0.4) { t.depth = 0; w.pour('water', 10, { x: t.pos.x, y: t.pos.y, z: t.pos.z + 0.7 }, 36, w.emit('overflows', { thing: t, loud: 0.3, cause: t.blocked }), t.room); } return false;
}
function leap(w, p, t, cause) {
  const e = w.emit('leaps_out', { thing: t, who: p, at: p.pos, loud: 0.7, cause }), r = p.room; p.leave(); p.pos = { x: t.pos.x, y: r.min.y, z: Math.min(t.pos.z + t.half.z + 0.45, r.max.z - 0.3) }; w.pour('lather', 1.5, p.pos, 30, e, r);
  const s = w.emit('slipped', { at: p.pos, who: p, on: 'water', loud: 0.6, cause: e }), hard = w.near({ ...p.pos, y: p.pos.y + 0.5 }, 0.9, o => o !== t && o.def.mass > 60 && !o.def.soft)[0]; if (hard) p.die('cracked their head', s, hard); else p.knock(6, s); return true;
}

export function ordeal(w, p, dt) {
  const c = p.trapped, t = c.thing, d = t.def, end = (how, cause) => { p.die(how, cause, t); if (c.hidden && p.dead) p.dead.hidden = true; }, wets = d.fills || d.bathes && t.shut, o = d.fills && thief(w, t); if (o) { t.stolen ??= w.emit('cold_stolen', { thing: t, who: p, loud: 0.2, cause: o.leakCause }); t.fluidTemp += dt * 5; }
  if (wets && t.fluidTemp > 58) return end('scalded', w.emit('too_hot', { thing: t, who: p, cause: why(w, t, 'runaway', 'cold_stolen'), also: [c.cause] }));
  if (t.set && t.runaway && c.t > d.bakes) return end('baked', c.cause);
  if (d.fills && t.blocked && (t.depth = (t.depth ?? 0) + dt * 0.11) > 1.7) return end('drowned', w.emit('overflows', { thing: t, loud: 0.2, cause: t.blocked, also: [c.cause] }));
  if (d.airless && (t.shut || t.folded) && (!d.airless.vented || t.blocked) && (c.breath = (c.breath ?? 0) + dt) > d.airless.after) end('suffocated', w.emit('no_air', { thing: t, who: p, cause: t.blocked ?? c.cause, also: [c.cause] }));
}

function shake(w, t, dt) {
  const d = t.def, was = t.shaking ?? 0; t.shaking = was + dt; if (Math.floor(was / 1.5) === Math.floor(t.shaking / 1.5)) return; const force = Math.min(420, 40 + t.shaking * 22), start = why(w, t, 'speed_up'); t.shook ??= new Map();
  for (const o of w.near(t.pos, d.shakes, o => o !== t && o.room === t.room && o.def.mount !== 'fixed')) { if (!t.shook.has(o)) t.shook.set(o, w.emit('shaken', { thing: o, by: t, cause: start })); w.impact(o, force * (1 - t.gap(o.pos) / (d.shakes + 2)), t.shook.get(o)); }
  if (t.shaking > 45) { t.on = t.runaway = false; t.shaking = 0; const s = t.supports()[0]; if (s) w.breakPart(t, s, { dir: { x: 0.2, y: 0, z: 1 }, cause: start, how: 'strain' }); }
}
function simmer(w, t, dt) {
  const { after, power } = t.def.pressurised, was = t.pressure ?? 0; t.pressure = was + dt; for (const k of [0.35, 0.7]) if (was < after * k && t.pressure >= after * k) w.emit('hisses', { thing: t, loud: 0.8, cause: t.blocked });
  if (t.pressure <= after) return; const e = w.emit('pressure_burst', { thing: t, loud: 1.9, cause: t.blocked }); for (const p of Object.values(t.parts)) if (p.role === 'pressure') p.broken = true; w.explode({ ...t.pos }, power, e); w.spill(t, t.litres, e);
}
function waft(w, t, dt) {
  const { r, lasts } = t.def.wafts; if ((t.wafted += dt) > lasts) return; for (const p of w.people) {
    if (!p.able || !p.step || p.room !== t.room || flat(p.pos, t.pos) > r) continue; if (t.def.allergen && t.def.allergen === p.traits.allergy) { if (!p.sneezed) { p.sneezed = true; p.swallow({ def: {}, tainted: t.def.allergen, taintCause: t.wafting }, t.wafting); } continue; }
    if ((p.sleepy = (p.sleepy ?? 0) + dt) > 7) { p.sleepy = 0; p.doze(t.wafting); }
  }
}
function stepThing(w, t, dt) {
  const d = t.def; if (t.resting) { if (dropped(t.resting)) solid(w, t); else if (coveredBy(t)) { t.body.setTranslation(laid(t.resting.by, t), true); t.face(heading(t.resting.by)); } }
  if (d.pressurised?.after && t.blocked && w.powered(t) && t.has('pressure') && t.litres > 0) simmer(w, t, dt); if (d.shakes && t.runaway && w.powered(t)) shake(w, t, dt); if (t.wafting && w.powered(t)) waft(w, t, dt);
  if (d.sets && t.runaway && !t.set && t.litres > 40 && t.fluidTemp > d.sets) { t.set = w.emit('sets', { thing: t, loud: 0.1, cause: why(w, t, 'runaway') }); t.jammed = true; }
  if (t.misdosed && !t.carrier) { const o = w.near(t.pos, 1.2, o => o.def.bathes && o.litres > 40 && o.litres < 5000)[0]; if (o) { o.overdosed = w.emit('overdosed', { thing: o, by: t, cause: t.misdosed }); t.misdosed = null; } }
}

const EATEN = new Set(['wood', 'steel', 'brass', 'wire', 'rope', 'fabric', 'leather']);
function stepPuddles(w, dt) {
  for (const q of w.puddles) q.fuming = false;
  for (const q of w.puddles) {
    const f = FLUIDS[q.fluid]; if (q.frozen) continue;
    if (f.reacts && q.litres > 0.1) { const o = w.puddles.find(o => o.fluid === f.reacts.with && o.room === q.room && o.litres > 0.1 && flat(o.at, q.at) < o.r + q.r); if (o) { q.fuming = o.fuming = true; q.told ??= q.room.choking = w.emit('fumes', { at: q.at, room: q.room, loud: 0.3, cause: q.cause, also: [o.cause] }); q.room.air[f.reacts.gives] += dt * 1.2; q.litres -= dt * 0.25; o.litres -= dt * 0.25; } }
    if (f.eats) for (const t of w.things.values()) if (!t.gone && t.room === q.room && t.pos.y - t.half.y < q.at.y + 0.08 && flat(t.pos, q.at) < q.r + Math.min(t.half.x, t.half.z) && t.supports().length && (t.eaten = (t.eaten ?? 0) + dt) > 13) { t.eaten = 0; const p = t.supports().find(p => EATEN.has(p.material)); if (p) w.breakPart(t, p, { dir: { x: 0.3, y: 0, z: 1 }, cause: w.emit('eaten_away', { thing: t, part: p.name, cause: q.cause }), how: 'acid' }); }
  }
  for (const r of w.rooms.values()) if (r.air.fumes > 0) r.air.fumes *= 1 - 0.02 * dt;
}

function flameBy(w, p, r) {
  const at = chest(p); for (const t of w.things.values()) if (!t.gone && (t.lit || t.burning) && t.room === p.room && t.gap(at) < r) return t.burning?.cause ?? w.emit('naked_flame', { thing: t });
  return w.puddles.find(q => q.burning && q.room === p.room && flat(q.at, p.pos) < q.r + r)?.burning.cause ?? w.embers.find(e => flat(e.at, p.pos) < r && Math.abs(e.at.y - p.pos.y) < 2.2)?.cause;
}
function burn(w, p, dt) {
  const a = p.alight; if (w.puddles.some(q => FLUIDS[q.fluid].puts_out && !q.frozen && q.room === p.room && q.litres > 3 && flat(q.at, p.pos) < q.r) || p.using && inBath(p.using)) { w.emit('put_out', { at: p.pos, who: p, loud: 0.3, cause: a.cause }); p.alight = null; return; }
  w.embers.push({ at: { x: p.pos.x, y: p.pos.y + 0.6, z: p.pos.z }, r: 0.55, heat: 140, left: 0.3, small: true, cause: a.cause }); if ((a.left -= dt) <= 0) p.die('burned', a.cause);
}
function stepPerson(w, p, dt) {
  if (p.dead) return; const r = p.room, d = p.drench, near = w.puddles.some(q => q.fuming && q.room === r && flat(q.at, p.pos) < q.r + 2), thick = Math.max(r.air.fumes / r.volume, near ? 0.03 : 0); p.sleepy = Math.max(0, (p.sleepy ?? 0) - dt * 0.4);
  if (thick > 0.008) { const e = r.choking ?? w.events.findLast(e => e.kind === 'fumes'); p.gassed = (p.gassed ?? 0) + dt * Math.min(thick / 0.02, 3); if (p.gassed > 16) return p.die('gassed', e); if (p.able && !p.fleeing) p.flee(p.pos, e); } else p.gassed = Math.max(0, (p.gassed ?? 0) - dt * 0.5);
  const q = !p.trapped && w.puddles.find(q => FLUIDS[q.fluid].clings && !q.frozen && steps(q, p)); p.stood = q ? (p.stood ?? 0) + dt : 0; if (p.stood > 0.8) drench(w, p, q.fluid, q.cause);
  if (d && (d.left -= dt) <= 0) p.drench = null; else if (d) {
    const f = FLUIDS[d.fluid]; if (f.slip > 0.5 && p.path.length && p.able && (p.onStairs || p.goal?.run)) p.slip(f.slip * 0.35, d.cause, dt); if (p.dead) return;
    const by = f.ignite < 100 && !p.alight && flameBy(w, p, 0.9); if (by) { p.alight = { left: 4.5, cause: w.emit('goes_up', { at: p.pos, who: p, loud: 1.1, cause: d.cause, also: [by] }) }; p.drench = p.fleeing = null; if (p.able) p.flee({ x: p.pos.x + 0.1, y: p.pos.y, z: p.pos.z - 1 }, p.alight.cause); }
  }
  if (p.alight) burn(w, p, dt);
}

const ROUTINE = ['wash', 'shave', 'spray', 'shine'], free = p => p.wander && p.able && !p.fleeing && !p.job && !p.using && !p.goal && !p.path.length && p.freeze <= 0, pick = (w, a) => a[Math.floor(w.random() * a.length)];
function primp(w, p) {
  const u = p.upstairs; while (u.verbs.length) { const v = u.verbs.shift(), t = pick(w, [...w.things.values()].filter(t => !t.gone && !t.burning && t.room === u.room && t.def.draws.includes(v) && !p.recent.includes(t) && !spent(t, v) && may(w, p, t, v) && !w.people.some(o => o.using?.thing === t))); if (t && p.goUse(t, v)) return true; }
  return false;
}
function comeDown(w, p) { const r = pick(w, [...w.rooms.values()].filter(r => p.allowed?.has(r.id) && !r.outdoors)); if (r) p.goTo({ x: (r.min.x + r.max.x) / 2, y: r.min.y, z: (r.min.z + r.max.z) / 2 }); }
function freshen(w) {
  const E = w.evening; if (!E) return; const guests = w.people.filter(p => p.role === 'guest' && !p.target && !p.dead);
  for (const p of guests) if (p.upstairs) { if (!p.able || p.fleeing || E.gathering) p.upstairs = null; else if (!free(p)) p.idle = Math.max(p.idle, 0.5); else if (p.room !== p.upstairs.room) p.upstairs = null; else if (!primp(w, p)) { p.upstairs = null; comeDown(w, p); } }
  if (E.gathering || w.time < (w.freshens ??= 8 + w.random() * 8)) return; w.freshens = w.time + 14 + w.random() * 12;
  const room = pick(w, [...w.rooms.values()].filter(r => r.id.startsWith('suite') && r.id !== E.programme.E.own && !guests.some(p => p.room === r || p.upstairs?.room === r))), p = room && pick(w, guests.filter(p => free(p) && !p.upstairs && !(p.freshened > w.time - 180))); if (!p) return;
  p.upstairs = { room, verbs: [...ROUTINE] }; if (primp(w, p)) p.freshened = w.time; else p.upstairs = null;
}

export function stepBackrooms(w, dt) {
  stepCarrying(w); if (w.turning?.length) stepTurning(w, dt); if (w.ticks % 6) return; const d = dt * 6;
  for (const t of [...w.things.values()]) if (!t.gone) stepThing(w, t, d); stepPuddles(w, d); for (const p of w.people) if (p.step) stepPerson(w, p, d); freshen(w);
}
