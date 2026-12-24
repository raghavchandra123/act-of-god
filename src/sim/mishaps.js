import RAPIER from '@dimforge/rapier3d-compat';
import { upright, why } from './uses.js';
import { flightOf } from './nav.js';
import { byPlayer } from './upsets.js';
import { helpless } from './habits-backrooms.js';
import { animate, dropIn } from './habits-public.js';
import { beneath, body, nearest, seatOf } from './seats.js';
import { MATERIALS, RIMS } from './materials.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const over = (r, p) => p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z;
const JOLT = new Set(['snap', 'scatter', 'burst_open', 'knocked_off', 'topple', 'fall', 'crash', 'rattle', 'dragged', 'shatter', 'food_ruined', 'ping']), HUNG = new Set(['wall', 'ceiling']);
const SWITCHED = new Set(['switched_on', 'switched_off', 'lights_on', 'speed_up']), WINDY = new Set(['storm', 'snow']), LOADED = new Set(['snow', 'storm', 'thaw']), REVEALS = new Set(['message_changed', 'knocked_off', 'dragged', 'fall', 'crash']);
export const HEARTH = new Map([['fire_pit', 1], ['fireplace', 0.6], ['sauna_stove', 1]]), deep = t => t.def.bathes && t.type !== 'frozen_lake' && t.litres > 40;
const torso = (t, p) => (p.spot ? { ...p.spot, y: clamp(t.pos.y, p.pos.y, p.pos.y + 1.7) } : nearest(t, p));
const pin = (t, still) => t.body.setBodyType(still ? RAPIER.RigidBodyType.Fixed : RAPIER.RigidBodyType.Dynamic, true);
export const setup = w => Object.assign(w, { hoists: [], plumes: [], tremors: [], drips: [], slid: null, misread: null });
export const span = t => { const h = t.half, { x, y, z, w } = t.body.rotation(), a = Math.abs; return { x: h.x * a(1 - 2 * (y * y + z * z)) + h.y * a(2 * (x * y - w * z)) + h.z * a(2 * (x * z + w * y)), y: h.x * a(2 * (x * y + w * z)) + h.y * a(1 - 2 * (x * x + z * z)) + h.z * a(2 * (y * z - w * x)), z: h.x * a(2 * (x * z - w * y)) + h.y * a(2 * (y * z + w * x)) + h.z * a(1 - 2 * (x * x + y * y)) }; };
export const apart = (a, b) => { const p = a.pos, q = b.pos, h = span(a), k = span(b); return Math.hypot(Math.max(Math.abs(p.x - q.x) - h.x - k.x, 0), Math.max(Math.abs(p.y - q.y) - h.y - k.y, 0), Math.max(Math.abs(p.z - q.z) - h.z - k.z, 0)); };

export function zap(w, t, cause) { const e = w.emit('spark', { thing: t, loud: 0.35, cause }); w.embers.push({ at: { ...t.pos }, r: 0.7, heat: 260, left: 0.5, spark: true, cause: e }); return e; }

export function bare(w, t, cause) { const e = zap(w, t, cause); t.frayed = null; t.live = { cause: e }; w.emit('live_end', { thing: t, cause: e }); return e; }

const TANKED = new Set(['gas', 'fuel']);
export const fed = (w, t) => { const { power, holds } = t.def; return power && !power.source ? !t.cut && w.circuits.get(t.room.circuit).on : !TANKED.has(holds?.fluid) || t.litres > 0; };
export function whenFed(w, t, p, c, act) { p.broken = true; if (fed(w, t)) return act(c.cause); const e = w.emit('knocked_off', { thing: t, part: p.name, loud: 0.3, cause: c.cause }); if (t.def.power && !t.def.power.source && !t.cut) (t.waits ??= []).push({ part: p.name, cause: e, act }); return e; }
export const waiting = t => (t.gone || t.cut ? null : t.waits ?? null);
function wake(w, e) { for (const t of w.things.values()) { if (t.frayed && !t.gone && w.circuits.get(t.room.circuit).on) bare(w, t, t.frayed); if (!t.waits) continue; if (e.kind === 'repaired' && e.thing === t) t.waits = null; else if (!t.gone && fed(w, t)) { const all = t.waits; t.waits = null; for (const { act, cause } of all) act(cause); } } }

const JERKS = [[0, 1], [0.16, -0.8], [0.32, 0.6], [0.48, -0.4]], KNOCKS = [[0, 1], [0.5, 0.7], [1.2, 0.4]], CATCHES = new Set(['grab', 'blade', 'spring']);
function jolt(w, t, part, by, beats) { if (part.length) for (const [at, k] of beats) { w.after(at, () => { t.slid = { part, by: by.map(v => v * k) }; }); w.after(at + 0.12, () => { t.slid = null; }); } }
function lid(w, t, to) { const from = t.buck?.pitch ?? 0, down = to > from, under = () => w.people.filter(p => p.trapped?.thing === t); let k = 0; t.lid = to; if (down) w.after(0.35, () => { if (t.lid === to) for (const p of under()) p.trapped.hidden = true; }); else for (const p of under()) if (p.dead) { p.trapped = null; p.dead.hidden = false; } animate(w, dt => { if (t.gone || t.lid !== to) return false; k = Math.min(1, k + dt / (down ? 0.2 : 0.8)); const v = k < 1 ? from + (to - from) * (down ? k * k : k * k * (3 - 2 * k)) : to; t.buck = v > 0 ? { yaw: 0, pitch: v } : null; return k < 1; }); }

export function mishaps(w, e) {
  const t = e.thing; if (e.kind === 'lights_on' || e.kind === 'repaired') wake(w, e);
  if (t) {
    if (e.kind === 'death' && e.how === 'caught in the machinery') { const far = Math.min(0.06, t.half.y * 0.13); jolt(w, t, Object.values(t.parts).filter(p => CATCHES.has(p.role)).map(p => p.name), [far * 0.5, far, 0], JERKS); }
    const { shut } = t.def.bucks ?? {}; if (shut && (e.kind === 'trapped' || e.kind === 'death' && e.how === 'caught in the machinery')) lid(w, t, shut); else if (shut && e.kind === 'repaired' && t.buck) lid(w, t, 0);
    if (e.kind === 'repaired' && t.def.canopy) w.sink(t, 0);
    if (e.kind === 'no_air') jolt(w, t, Object.keys(t.parts), [0, 0.05, 0], KNOCKS);
    if (t.def.allergen && e.cause && JOLT.has(e.kind)) taint(w, t, e);
    if (['fall', 'swing'].includes(e.kind) && HUNG.has(t.def.mount) && t.def.mass <= 30) t.home ??= { pos: { ...t.pos }, turn: { ...t.body.rotation() } };
    if (t.def.power && (SWITCHED.has(e.kind) || e.kind === 'ping' && t.type === 'telephone') && gassy(w, t.room, t.pos)) w.after(0.05, () => zap(w, t, e));
    if (e.kind === 'dragged' && t.half.y < 0.1) for (const p of [...w.people]) if (p.trip && !p.dead && p.room === t.room && Math.abs(p.pos.x - t.pos.x) < Math.max(t.half.x, 0.4) && Math.abs(p.pos.z - t.pos.z) < Math.max(t.half.z, 0.4)) p.trip(e, { shoved: true, skip: t });
    if (e.kind === 'crash' && t.def.power) plunge(w, t, tubsOf(w), e);
    if (e.kind === 'opened' && t.def.opening) { const room = behind(w, t); if (room) w.letIn(room, t.pos, e); }
    if (e.kind === 'runaway') t.heatCause = e;
    if (e.kind === 'message_changed' && t.def.menu) w.misread = e;
    if (e.kind === 'feedback_howl') howl(w, e);
    if (e.kind === 'ignite') { const fuse = Object.values(t.parts).find(p => p.role === 'flame_ready' && !p.broken); if (fuse) w.after(0.6, () => t.gone || fuse.broken || w.breakPart(t, fuse, { dir: { x: 0, y: -1, z: 0 }, cause: e, how: 'fire' })); }
  }
  if (e.kind === 'dark' || e.kind === 'fuse_trips') for (const r of e.everywhere ? w.rooms.values() : [e.room]) if (r) r.darkBy = e;
  if (e.kind === 'cloud' && ['powder', 'steam'].includes(e.fluid)) for (const p of w.people) if (p.room === e.room && flat(p.pos, e.at) < 4) { p.blind = w.time + 7; p.blindBy = e; }
  if (e.loud >= 1.2) tremble(w, e);
}

export function rehang(w, t) {
  if (!t.home || t.fixed || t.gone) return; if (t.joint) { w.physics.removeImpulseJoint(t.joint, true); t.joint = null; } const still = { x: 0, y: 0, z: 0 };
  t.body.setLinvel(still, true); t.body.setAngvel(still, true); t.body.setTranslation(t.home.pos, true); t.body.setRotation(t.home.turn, true); pin(t, true); t.cause = null;
}

export function pourOut(w, t, litres, cause, dir = null) {
  const n = Math.min(litres, t.litres), kind = t.def.holds.fluid; if (!(n > 0)) return null;
  if (t.fluid.airborne) { const e = w.spill(t, n, cause); if (t.fluid.explodes && n >= 5) w.plumes.push({ kind, at: { ...t.pos }, r: Math.min(4, 0.9 * Math.cbrt(n) + 0.3), amount: n, left: 9, cause: e, room: t.room }); return e; }
  const p = { ...t.pos }, r = t.room, base = p.y - t.half.y, l = dir ? Math.hypot(dir.x, dir.z) : 0;
  if (l > 0.01 && base - r.min.y > 0.3) { const x = dir.x / l, z = dir.z / l; let k = 0; while (k < 2.4 && w.near({ x: p.x + x * k, y: base - 0.08, z: p.z + z * k }, 0.02, o => o !== t).length) k += 0.2; p.x = clamp(p.x + x * (k + 0.25), r.min.x + 0.2, r.max.x - 0.2); p.z = clamp(p.z + z * (k + 0.25), r.min.z + 0.2, r.max.z - 0.2); }
  t.litres -= n; const q = w.pour(kind, n, p, t.fluidTemp, cause, r); if (q) q.r = Math.max(q.r, 0.45); splash(w, t, n, cause); return q;
}

function splash(w, t, litres, cause) {
  const reach = Math.min(0.45 + Math.cbrt(litres) * 0.3, 1.4), fluid = t.def.holds.fluid;
  for (const p of [...w.people]) if (p.douse && !p.dead && p.room === t.room && t.gap(torso(t, p)) < reach) p.douse(fluid, t.fluidTemp, litres, w.emit('drenched', { thing: t, at: p.pos, who: p, fluid, loud: 0.1, cause }));
}

const blunt = (p, t) => { const top = t.def.edge ?? t.pos.y + t.half.y - p.pos.y; return !t.def.soft && !t.def.bathes && (t.def.mass >= 50 || !!t.def.guards_drop) && top >= 0.35 && top <= 1.3; };
function edge(p, t) {
  const x = Math.sin(p.yaw), z = Math.cos(p.yaw); return blunt(p, t) && [0.5, 0.8, 1.1, 1.4].some(s => [s, -s].some(s => t.gap({ x: p.pos.x + x * s, y: t.pos.y, z: p.pos.z + z * s }) < 0.2));
}
function ahead(w, p, skip, yaw) {
  const r = p.room, here = [...w.things.values()].filter(t => t.room === r && t !== skip), glass = here.filter(t => t.shards?.sharp), solid = here.filter(t => !t.gone && t.pos.y - t.half.y < p.pos.y + 1 && t.pos.y + t.half.y > p.pos.y + 0.2 && t.gap({ ...p.pos, y: t.pos.y }) < 1.7);
  for (const turn of [0, 0.6, -0.6]) for (const s of [0.3, 0.6, 0.9, 1.2, 1.5]) {
    const q = { x: p.pos.x + Math.sin(yaw + turn) * s, y: p.pos.y, z: p.pos.z + Math.cos(yaw + turn) * s }; if (!over(r, q)) break; const pit = w.pits?.find(t => t.open && !t.gone && t.room === r && Math.abs(q.x - t.pos.x) < t.half.x && Math.abs(q.z - t.pos.z) < t.half.z); if (pit) return { pit }; const cut = glass.find(t => flat(t.pos, q) < t.shards.r); if (cut) return { cut };
    const t = solid.find(t => t.gap({ ...q, y: t.pos.y }) < 0.15); if (!t) continue; if (t.lit && HEARTH.has(t.type)) return { fire: t }; if (deep(t)) return { pool: t }; if (blunt(p, t)) return { hard: t }; break;
  }
  return {};
}
const STANDS = 1.65, TORSO = 0.8, HEAD = 5 * 9.81, ROUND = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6);
export const headOf = (t, verb) => { const s = seatOf(t, verb); return !s ? STANDS : (s.seat ?? 0.5) + (s.kind === 'bed' ? 0.15 : TORSO); };
export function headfall(w, p, skip, high, ways = ROUND) {
  const r = p.room, out = {}, torso = Math.min(high, TORSO), seat = high - torso, far = torso + seat / 2, here = [...w.things.values()].filter(t => t.room === r && t !== skip), glass = here.find(t => t.shards?.sharp && flat(t.pos, p.pos) < t.shards.r + 0.4), solid = here.filter(t => !t.gone && t.def.mass >= 30 && t.pos.y - t.half.y < p.pos.y + 1 && t.pos.y + t.half.y > p.pos.y + 0.2 && t.gap({ ...p.pos, y: t.pos.y }) < far); if (glass) out.cut = glass;
  for (const turn of ways) for (let s = 0.3; s < far; s += 0.1) {
    const q = { x: p.pos.x + Math.sin(turn) * s, y: p.pos.y, z: p.pos.z + Math.cos(turn) * s }; if (!over(r, q)) break; const pit = s < 1 && w.pits?.find(t => t.open && !t.gone && t.room === r && Math.abs(q.x - t.pos.x) < t.half.x && Math.abs(q.z - t.pos.z) < t.half.z); if (pit) { out.pit = pit; break; }
    const t = solid.find(t => t.gap({ ...q, y: t.pos.y }) < 0.1); if (!t) continue; if (s <= 0.6 && t.lit && HEARTH.has(t.type)) out.fire = t; if (s <= 0.6 && deep(t)) out.pool = t;
    const top = t.def.edge ?? t.pos.y + t.half.y - p.pos.y, a = Math.asin(s / far), head = seat * (1 - a / (Math.PI / 2)) + torso * Math.cos(a), of = MATERIALS[RIMS[t.type]]; if (of && (head > top || !of.pierce) && HEAD * (high - Math.min(top, head)) >= of.skull) out.hard = t; break;
  }
  return out;
}
const messes = w => [...w.puddles.map(q => ({ is: q, at: q.at, r: q.r, room: q.room, flight: q.flight })), ...[...w.things.values()].filter(t => t.scattered && !t.gone).map(t => ({ is: t.scattered, at: t.pos, r: t.scattered.r, room: t.room }))].flatMap(m => { const l = !m.flight && flightOf(w.links, m); return l ? [m, { ...m, flight: l }] : [m]; });
const lightIn = r => r.lamps || r.outdoors || !r.darkBy;
export const gawks = ({ then, why }) => why?.kind === 'slipped' && !then;
export const minded = (w, p, at, { run, then, why }) => {
  const fresh = why?.kind === 'slipped' && why.who !== p; if (!fresh && !p.minds.size) return []; const all = messes(w); if (fresh) for (const m of all) if (m.room === why.room && flat(m.at, why.at) <= m.r) p.minds.add(m.is);
  return p.drunk > 0.5 ? [] : all.filter(m => p.minds.has(m.is) && (!run || m.flight) && (flat(m.at, at) > m.r || gawks({ then, why })) && lightIn(m.room));
};
export const FIREMEN = new Set(['engineer', 'guard']);
const bold = p => helpless(p) || p.job && FIREMEN.has(p.role), face = t => { const [a, b] = [t.half.x, t.half.y, t.half.z].sort((a, b) => b - a); return 4 * a * b; };
export const blazes = w => { const out = []; for (const t of w.things.values()) if (t.burning && !t.gone) out.push({ at: t.pos, room: t.room, r: Math.max(t.half.x, t.half.z), large: face(t) > 0.8, gap: p => t.gap({ ...p, y: t.pos.y }), cause: t.burning.cause }); for (const q of w.puddles) if (q.burning) out.push({ at: q.at, room: q.room, r: q.r, large: q.r > 0.5, gap: p => flat(p, q.at) - q.r, cause: q.burning.cause }); return out; };
export const barred = (w, p) => new Set(bold(p) ? [] : blazes(w).filter(f => f.large).map(f => f.room));
const perils = (w, r, spot) => [...[...w.things.values()].filter(t => t.type === 'frozen_lake' && t.room === r).flatMap(t => (t.holes ?? []).map(h => ({ gap: p => flat(p, h.at) - (flat(spot, h.at) < 0.1 ? 2.6 : 2) }))), ...w.puddles.filter(q => q.live && !q.frozen && q.room === r).map(q => ({ gap: p => flat(p, q.at) - q.r })), ...blazes(w).filter(f => f.room === r).map(f => ({ gap: f.gap, shines: true }))];
export const balks = (w, p) => { const body = p.goal?.why?.body; if (!body || p.room !== body.room || p.onStairs || p.drunk > 0.5 || p.blind > w.time) return false; const x = perils(w, p.room, body.pos).find(x => (x.shines || lightIn(p.room)) && x.gap(body.pos) < 1 && x.gap(p.pos) < 1); if (x) p.yaw = Math.atan2(body.pos.x - p.pos.x, body.pos.z - p.pos.z); return !!x; };
const unmoved = p => p.asleep || p.using?.verb === 'sleep' || p.job && FIREMEN.has(p.role), beside = (p, fires) => fires.filter(f => f.room === p.room && f.gap(p.pos) < (p.drunk > 0.5 ? 1.2 : 5)), spies = (p, by) => (p.drunk > 0.5 ? null : by.find(f => p.sees(f.at))), SNIFFS = 2;
// When this person will start to run from what burns now, and away from where. It only asks, dreads keeps the count.
export function uneasy(w, p) { if (!p.able || p.fleeing || unmoved(p)) return null; const by = beside(p, blazes(w)), seen = spies(p, by), f = seen ?? by[0]; return f ? { at: f.at, after: seen ? 0 : Math.max(0, SNIFFS - (w.time - (p.sniffs ?? w.time))) } : null; }
export const dreads = (w, p, fires) => {
  if (unmoved(p)) return null; const by = beside(p, fires), seen = spies(p, by); if (seen) return seen;
  p.sniffs = by.length ? p.sniffs ?? w.time : null; return by.length && w.time - p.sniffs > SNIFFS ? by[0] : null;
};
const asItIs = t => `${!!t.on} ${!!t.burning} ${Object.values(t.parts).filter(p => p.broken).length}`;
export const looks = (w, p, t) => (p.looked ??= new Map()).set(t, { at: w.time, as: asItIs(t) });
export const stale = (w, p, e) => { const l = p.looked?.get(e.thing); return !!l && w.time - l.at < 30 && l.as === asItIs(e.thing) && !e.kind.startsWith('switched_'); };
export const drawn = (w, p, cause) => {
  const came = p.moves.at(-1), why = p.goal ? p.goal.why : p.fleeing?.cause ?? (!p.using && came?.room === p.room && w.time - came.event.time < 15 ? came.event : null); return !!why && !!cause && w.web(cause).includes(w.chain(why)[0]);
};
function wade(w, p, t) {
  animate(w, dt => { const x = t.pos.x - p.pos.x, z = t.pos.z - p.pos.z, d = Math.hypot(x, z), k = Math.min(1, 6 * dt / d); if (t.gone || d < 0.01) return false; p.pos = { x: p.pos.x + x * k, y: p.pos.y, z: p.pos.z + z * k }; return k < 1; });
}
export function land(w, p, cause, { run = false, shoved = false, gentle = false, skip = null, yaw = p.yaw, high = 0 } = {}) {
  const at = { ...p.pos, y: p.pos.y + 0.5 }, mine = !gentle && byPlayer(w, cause), near = w.near(at, 1.6, t => t !== skip), into = t => w.emit('falls_into', { thing: t, who: p, at: p.pos, loud: 0.6, cause }), mild = !high && drawn(w, p, cause), way = !mine || mild ? {} : high ? headfall(w, p, skip, high) : ahead(w, p, skip, yaw), badly = Object.keys(way).length > 0 && (high > 0 || w.random() < 0.6);
  const fire = mine && !mild && !high && near.find(t => t.lit && HEARTH.has(t.type) && t.gap(at) < 0.6) || badly && way.fire, pool = high ? way.pool : near.find(t => deep(t) && t.gap(at) < 0.6) ?? way.pool, hard = high ? way.hard : way.hard ?? near.find(t => edge(p, t));
  if (badly && way.pit) { p.pos = { ...way.pit.pos, y: p.pos.y }; return dropIn(w, p, way.pit, cause); }
  if (fire) { p.die('burned', into(fire), fire); return true; }
  if (pool && p.using?.thing !== pool) { const e = into(pool); p.leave(); wade(w, p, pool); p.using = { thing: pool, verb: 'bathe', left: 30, cause: e }; p.knock(run || shoved || badly && way.pool ? 6 : 3, e); return true; }
  const under = mine && !high && [...w.things.values()].find(t => t.shards?.sharp && t.room === p.room && flat(t.pos, p.pos) < t.shards.r + 0.4), glass = under || way.cut;
  if (under ? w.random() < 0.6 : badly && glass) { const e = w.emit('lands_on', { thing: glass, who: p, at: p.pos, loud: 0.5, cause, also: [glass.shards.cause] }); if (mild) p.knock(8, w.emit('hurt', { at: p.pos, who: p, how: 'stabbed', loud: 0.6, cause: e })); else p.die('stabbed', e); return true; }
  if (hard && !mild && (run || (way.hard ? badly : mine && w.random() < (shoved ? 0.5 : 0.25)))) { p.die('cracked their head', cause, hard); return true; } return false;
}

function taint(w, t, e) {
  if (t.def.allergen === 'pollen') for (const p of w.people) if (p.traits?.allergy === 'pollen' && !p.dead && p.room === t.room && flat(p.pos, t.pos) < 3.5) p.swell(2, e);
  if (t.def.dish) for (const o of w.near(t.pos, 1.2, o => o !== t && !o.tainted && !o.def.allergen && o.def.draws.some(v => v === 'eat' || v === 'drink'))) { o.tainted = t.def.allergen; o.taintCause = w.emit('tainted', { thing: o, what: t.def.allergen, cause: e }); }
}

function howl(w, e) { let n = 0; for (const t of w.near(e.at, 7, t => t.room === e.room)) for (const p of Object.values(t.parts)) if (!p.broken && p.material === 'crystal' && ['shatter', 'vessel'].includes(p.role)) w.after(0.2 + n++ * 0.12, () => t.gone || p.broken || w.breakPart(t, p, { dir: { x: 0.01, y: -1, z: 0 }, cause: e, how: 'howl' })); }

export function overlook(w, p, at, fits = t => !p.allowed || p.allowed.has(t.room.id)) {
  const rooms = [p.room, ...w.links.filter(l => l.open && (l.a === p.room || l.b === p.room)).map(l => (l.a === p.room ? l.b : l.a))].filter(r => r.min.y - at.y > 2.5);
  return [...w.things.values()].filter(t => t.def.guards_drop && !t.gone && t.fixed && rooms.includes(t.room) && flat(t.pos, at) < 11).sort((a, b) => flat(a.pos, at) - flat(b.pos, at)).find(fits) ?? null;
}

export function reveal(w, e, aware) {
  const t = e.thing; if (!t || t.exposed || t.def.drops || !(e.kind === 'opened' && t.def.hides || t.def.secret && REVEALS.has(e.kind)) || !byPlayer(w, e)) return false;
  const target = w.people.find(p => p.target && !p.dead), reader = target && aware.filter(p => p !== target && !p.fleeing && !p.job).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos))[0]; if (!reader) return false; t.exposed = e; reader.careful = w.time + 8; reader.goUse(t, 'read', { why: e }); return true;
}
export function readSecret(w, t, p) {
  if (t.told) return; const target = w.people.find(q => q.target), about = p === target ? w.people.filter(q => q !== p && !q.dead).sort((a, b) => (p.feelings.get(a) ?? 0) - (p.feelings.get(b) ?? 0))[0] : target; if (!about || about.dead) return;
  t.told = w.emit('finds_out', { thing: t, at: p.pos, who: p, with: about, cause: t.exposed }); p.feelings.set(about, (p.feelings.get(about) ?? 0) - 0.6); w.after(3, () => p.able && !about.dead && w.crowd.argue(p, about, t.told));
}

const storeys = (w, p) => [...w.rooms.values()].filter(r => !r.outdoors && over(r, p)).sort((a, b) => a.min.y - b.min.y);
export function hoist(w, t, cause) {
  if (t.moving || !t.fixed || t.jammed) return cause; const p = t.pos, all = storeys(w, p), i = all.indexOf(t.room), to = all[i + 1] ?? all[i - 1]; if (!to) return cause;
  const load = w.near(p, 0.6, o => o !== t && !o.fixed && o.def.mass <= 25 && o.room === t.room && flat(o.pos, p) < 0.7); for (const o of load) pin(o, true);
  t.moving = { rise: to.min.y - t.room.min.y, from: [t, ...load].map(o => ({ ...o.pos })), load, to, k: 0, cause: w.emit('sent', { thing: t, loud: 0.3, cause }) }; w.hoists.push(t); return t.moving.cause;
}
export function stepHoists(w, dt) {
  if (!w.hoists.length) return; for (const t of w.hoists) {
    const m = t.moving, all = [t, ...m.load]; if (!t.fixed || t.gone) { for (const o of m.load) if (!o.gone) { pin(o, false); o.cause = t.cause; } t.moving = null; continue; }
    m.k = Math.min(1, m.k + dt / 5); all.forEach((o, i) => o.gone || o.body.setTranslation({ x: m.from[i].x, y: m.from[i].y + m.rise * m.k, z: m.from[i].z }, true)); if (m.k < 1) continue;
    for (const o of all) o.room = m.to; for (const o of m.load) if (!o.gone) { pin(o, false); o.cause = m.cause; } t.moving = null; w.emit('arrives', { thing: t, loud: 0.8, cause: m.cause });
  }
  w.hoists = w.hoists.filter(t => t.moving);
}
export function dropShaft(w, t, cause) { const all = storeys(w, t.pos), below = all[all.indexOf(t.room) - 1], e = w.release(t, cause, 'fall'); if (below) { t.body.setTranslation({ ...t.pos, y: t.room.min.y - 0.25 - t.half.y }, true); t.body.setLinvel({ x: 0, y: -5.5, z: 0 }, true); t.room = below; } return e; }

function tremble(w, e) {
  if (w.slid || !e.at || e.kind === 'avalanche' || e.room && !e.room.outdoors || !byPlayer(w, e)) return; const field = w.rooms.get('terrace'); if (!field) return;
  w.tremors.push(e); if (w.tremors.reduce((n, x) => n + x.loud, 0) < (LOADED.has(w.weather) ? 8 : 16)) return;
  const { min, max } = field, band = (max.z - min.z) / 4; w.slid = w.emit('avalanche', { at: { x: (min.x + max.x) / 2, y: 6, z: min.z }, room: field, loud: 2.4, cause: e, also: w.tremors.slice(0, -1) });
  for (let k = 0; k < 4; k++) w.after(4 + k * 0.35, () => {
    const z = min.z + band * (k + 0.5); for (let x = min.x + 5; x < max.x; x += 9) w.emit('slide', { at: { x, y: 1.5, z }, room: field, loud: Math.abs(x - (min.x + max.x) / 2) <= 4.5 ? 1.5 : 0.9, cause: w.slid });
    for (const p of [...w.people]) if (!p.dead && p.room === field && Math.abs(p.pos.z - z) <= band / 2 + 0.1) { p.hurt?.({ energy: 3000, how: 'crushed', cause: w.slid }); if (p.dead) p.dead.hidden = true; }
    for (const t of w.things.values()) if (!t.gone && !t.fixed && t.room === field && Math.abs(t.pos.z - z) <= band / 2) w.push(t, { x: 0, y: 0.2, z: 1 }, Math.min(5, 900 / t.def.mass), w.slid);
  });
}

export function stepPlumes(w, dt, flames) {
  for (const t of w.things.values()) if (t.leak > 0 && t.litres > 0 && !t.gone && t.fluid.explodes) { let c = w.plumes.find(c => c.from === t); if (!c) w.plumes.push((c = { from: t, kind: t.def.holds.fluid, r: 0.4, amount: 0, cause: t.leakCause, room: t.room })); c.at = { ...t.pos }; c.r = Math.min(3.4, c.r + dt * 0.35); c.amount = Math.min(45, c.amount + t.leak * dt); c.left = 2; }
  if (!w.plumes.length) return; const fires = flames(w);
  for (const c of w.plumes) {
    c.left -= dt; const f = c.r > 1 && fires.find(f => f.self !== c.from && f.at.y > c.room.min.y - 0.3 && f.at.y < c.room.max.y + 0.3 && Math.hypot(Math.max(Math.abs(f.at.x - c.at.x) - (f.box?.x ?? 0), 0), (f.at.y - c.at.y) * 0.6, Math.max(Math.abs(f.at.z - c.at.z) - (f.box?.z ?? 0), 0)) < c.r); if (!f) continue;
    c.left = 0; c.room.air[c.kind] = Math.max(0, c.room.air[c.kind] - c.amount); w.explode({ x: (f.at.x + c.at.x) / 2, y: Math.max(c.at.y, c.room.min.y + 0.5), z: (f.at.z + c.at.z) / 2 }, clamp(20 + c.amount, 25, 80), w.emit('flash', { at: f.at, room: c.room, fuel: c.kind, cause: c.cause, also: [f.cause].filter(Boolean) }));
  }
  w.plumes = w.plumes.filter(c => c.left > 0);
}
function behind(w, t) { const p = t.pos, h = span(t), k = h.z < h.x ? { x: 0, z: h.z + 0.6 } : { x: h.x + 0.6, z: 0 }; return [1, -1].map(s => w.roomAt({ x: p.x + s * k.x, y: p.y, z: p.z + s * k.z })).find(r => r && !r.outdoors); }
export function stepDraughts(w, dt) {
  for (const d of w.draughts) {
    for (const q of w.puddles) if (q.room === d.room && !q.burning && flat(q.at, d.at) < 6) { q.temp += (d.out.temp - q.temp) * 0.1 * dt; if (!q.chilled && q.temp < 4) { q.chilled = true; q.cause = w.emit('chilled', { puddle: q, at: q.at, room: d.room, cause: d.cause, also: [q.cause] }); } }
    if (!WINDY.has(w.weather) || d.gusts === 3 || (d.wait = (d.wait ?? 0.6) - dt) > 0) continue; d.wait = 5; d.gusts = (d.gusts ?? 0) + 1; const near = [...w.things.values()].filter(t => !t.gone && t.room === d.room && flat(t.pos, d.at) < 7), lit = near.filter(t => t.lit || t.burning);
    const [cloth, by] = near.filter(t => t.def.drapes && !t.burning).map(c => [c, lit.find(o => apart(c, o) < 1.6)]).find(([, o]) => o) ?? []; if (cloth) { const e = w.emit('billows', { thing: cloth, by, loud: 0.2, cause: w.emit('gust', { at: d.at, room: d.room, loud: 0.5, cause: d.cause }) }); w.after(0.8, () => w.ignite(cloth, e)); }
  }
}
const gassy = (w, room, at) => room.air.gas / room.volume > 0.03 || w.plumes.some(c => c.kind === 'gas' && c.room === room && Math.hypot(c.at.x - at.x, c.at.y - at.y, c.at.z - at.z) < c.r + 0.5);

function plunge(w, t, tubs, cause) {
  if (!(t.def.power?.watts > 0) || t.within || t.cut || t.def.bathes || t.fixed || !w.circuits.get(t.room.circuit).on) return; const tub = tubs.find(o => o.room === t.room && apart(t, o) < 0.15); if (!tub) return;
  t.live ??= { cause: w.emit('short', { thing: t, loud: 0.6, cause }) }; tub.chargedTold ??= w.emit('live_bath', { thing: tub, loud: 0.7, cause: t.live.cause }); tub.charged = { cause: tub.chargedTold };
}
const tubsOf = w => [...w.things.values()].filter(t => !t.gone && deep(t));

// The part of a running machine that takes hold of whoever walks past.
export const snatches = (w, t) => { const d = t.def, p = d.grabs && !d.bathes && w.powered(t) && Object.values(t.parts).find(q => q.role === 'grab'); return p && (t.runaway && p.broken || t.surprise && !d.trips && (!t.parts.guard || t.parts.guard.broken)) ? p : null; };
export const RAIL_REACH = 1.1;
const RAIL_WAIT = 0.3;
export function giveWay(w, p, t) { const f = w.emit('gives_way', { thing: t, loud: 0.8, who: p, cause: why(w, t, 'weaken'), also: p.shoved && w.time - p.shoved.time < 2 ? [p.shoved] : [] }); w.release(t, f); p.fall(f); }
export const leansNext = (w, p, t) => p.able && !p.job && !p.path.length && (p.using ? p.using.thing === t && p.using.verb !== 'repair' : !p.goal && (p.freeze <= 0 || p.lure?.phase === 'look')) && t.gap({ ...p.pos, y: t.pos.y }) < RAIL_REACH && !drawn(w, p, why(w, t, 'weaken'));
// Whoever stands about near a loose railing steps up and leans on it.
function leansOn(w, t, dt) {
  for (const p of w.people) {
    if (p.room !== t.room || !p.step) continue; const on = p.using?.thing === t && p.using.verb !== 'repair', near = leansNext(w, p, t) && !p.sore(t, 'lean');
    if (!near) { if (p.rail?.thing === t) p.rail = null; continue; } p.rail = { thing: t, t: (p.rail?.thing === t ? p.rail.t : 0) + dt }; if (p.rail.t < RAIL_WAIT) continue; if (on) return giveWay(w, p, t); p.lure = null; p.freeze = 0; p.goUse(t, 'lean');
  }
}
export function stepMachines(w, dt) {
  const tubs = tubsOf(w);
  for (const t of w.things.values()) {
    if (t.gone) continue; const d = t.def;
    if (tubs.length && t.cause) plunge(w, t, tubs, t.cause);
    if (d.holds?.open && t.litres > 0 && t.cause && !t.fixed && upright(t) < 0.6) pourOut(w, t, t.litres, t.cause);
    if (t.venting && d.vents === 'steam') for (const p of w.people) if (!p.dead && !p.job && p.scald && p.room === t.room && t.gap(torso(t, p)) < 0.95) p.scald(dt, t.venting);
    if (d.guards_drop && t.weak && t.fixed) leansOn(w, t, dt);
    if (d.grabs && snatches(w, t)) for (const p of w.people) if (p.able && p.path.length && p.room === t.room && t.gap({ ...p.pos, y: t.pos.y }) < 0.75) p.die('caught in the machinery', why(w, t, 'snagging', 'switched_on'), t);
  }
}
export function fold(w, t, cause, dir) {
  const e = w.emit('folds_up', { thing: t, loud: 0.8, cause }); for (const p of [...w.people]) if (!p.dead && p.trip && p.room === t.room && flat(p.pos, t.pos) < t.half.x * 0.75) p.trip(e, { shoved: true, skip: t });
  if (WINDY.has(w.weather)) { const n = Math.hypot(dir.x, dir.z) || 1; w.push(t, { x: dir.x / n, y: 0.35, z: dir.z / n }, 8, w.emit('gust', { thing: t, loud: 0.5, cause: e }), true); } return e;
}
// The posts give way and the canopy drops straight down onto the bed, which stays where it stands.
export function cave(w, t, cause) {
  const { mass, high, low } = t.def.canopy, G = 9.81; if (t.up > 0.9) w.sink(t, high - low); w.after(Math.sqrt(2 * (high - low) / G), () => {
    if (t.gone || t.has('support') || t.up < 0.9) return; const e = w.emit('slams_down', { thing: t, loud: 1.2, cause });
    for (const p of [...w.people]) { const top = p.dead ? 0 : beneath(t, body(p)); if (top) p.hurt?.({ energy: mass * G * (high - top), how: 'crushed', cause: e, thing: t }); else if (!p.dead && p.using?.thing === t) p.leave(); }
    for (const o of w.near(t.pos, 0, o => o !== t && !o.fixed && beneath(t, [o.pos]))) w.impact(o, 500, e);
  }); return cause;
}
export function slam(w, t, cause) { const e = w.emit('slams', { thing: t, loud: 1.1, cause }); for (const p of [...w.people]) if (p.using?.thing === t && ['play', 'lean'].includes(p.using.verb)) p.hurt?.({ energy: 240, how: 'crushed', cause: e, thing: t }); return e; }

export function stepSenses(w, dt) {
  for (const p of w.people) {
    if (p.dead || !p.room || !p.trip) continue; const r = p.room;
    if (p.wet && w.time > p.wet.until) p.wet = null; if (p.doused && w.time > p.doused.until) p.doused = null;
    const lost = p.blind > w.time ? p.blindBy : !r.lamps && !r.outdoors ? r.darkBy : null; if (!lost || !p.path.length || p.down > 0) continue;
    const odds = (p.goal?.run ? 0.06 : 0.012) * (p.onStairs ? 2.5 : w.near({ ...p.pos, y: p.pos.y + 0.4 }, 0.5).length ? 3 : 1); if (w.random() < odds * dt) p.trip(w.emit('gropes', { at: p.pos, who: p, loud: 0.4, cause: lost }), { gentle: true });
  }
}
