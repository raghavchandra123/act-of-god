import { CELL, flightAt, route, vacant } from './nav.js';
import { pinned, takes } from './habits-public.js';
import { dangers, EYE, gap } from './dangers.js';
import { DANGER, haven, notices, scares, soundly, sudden } from './flight.js';
import { hearing } from './fright.js';
import { rehearse } from './rehearse.js';
import { barred, FIREMEN, overlook, stale } from './mishaps.js';
import { shuns, startles } from './upsets.js';
import { JOBS, WALK, stopAt } from './person.js';
import { awake, spots } from './mess.js';
import { MATERIALS } from './materials.js';
import { blast, check, chills, desk, meets, puddle, reader, seizes } from './gadgets.js';
import { chest, head, shown } from './seats.js';
import { tense } from './panic.js';
import { BREAKS, grievance } from './quarrel.js';
import { allowed } from './specials.js';
import { blamed as disliked, sender, shrill } from './specials-people.js';

const NEAR = 9, NOSY = 14, TIE = 1, HEAD = 0.6;
export const NOTICE = 0.8, PACE = { curious: 2, wary: 1, afraid: 2.4 };
const START = 1.4, LOOK = 5, CALM = 25, DEAF = 8, SHUN = 45, MEMORY = 8, ECHO = 6, COVER = 1;
const LULL = 1.5, HOLD = { wary: 1.8, alarmed: 1 }, TURN = 2, DETOUR = 4.5, EYES = 1.6, NUDGED = 0.45;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const jumpy = p => (p.traits.nervous ?? 0.3) > 0.7, frail = p => (p.traits.nervous ?? 0.3) > 0.9, stolid = p => !jumpy(p) && (p.traits.curious ?? 0.4) < 0.2, nosy = p => !jumpy(p) && (p.traits.curious ?? 0.4) > 0.9;
const far = p => (nosy(p) || frail(p) ? NOSY : NEAR);
// The case file promises it of the target, so it holds whoever else is nearer.
const keen = p => !!p.target && nosy(p);
const other = (l, r) => (l.a === r ? l.b : l.b === r ? l.a : null), foot = (l, r) => (l.end && l.b === r ? l.end : l.at);

const using = (p, t) => !!t && (p.using?.thing === t || p.goal?.use === t), busy = p => (p.using ? { thing: p.using.thing, verb: p.using.verb } : p.goal && !p.goal.why ? { goal: p.goal } : null);
const roomOf = (w, at, dir) => { const n = Math.hypot(dir.x, dir.y, dir.z) || 1, k = 0.15 / n; return w.roomAt({ x: at.x - dir.x * k, y: at.y - dir.y * k, z: at.z - dir.z * k }) ?? w.roomAt(at); };
const blamed = (w, p) => [...w.furies ?? []].some(a => a.fury?.who === p && a.fury.shoves && !a.fury.done);
const free = (w, p, thing) => p.able && !soundly(p) && !p.drawn && !p.fury && !blamed(w, p) && !!p.step && !!p.room && !p.fleeing && !p.onStairs && !p.job && !p.carrying && !pinned(p) && !p.using?.thing.ride && !(p.deaf > w.time) && !(p.goal?.why && p.goal.why !== p.lure?.cause) && !using(p, thing);

const covered = (w, p) => { for (let i = w.events.length - 1; i >= 0 && w.events[i].time > w.time - COVER; i--) { const e = w.events[i]; if (sudden(e) && e.at && e.kind !== 'shot' && e.kind !== 'whistle' && notices(w, p, e, e.at)) return true; } return false; };
function lookout(w, p, at) {
  let to = null; const shut = barred(w, p), rail = overlook(w, p, at, t => {
    if (shut.has(t.room)) return false; for (const q of p.spots(t, 'lean', true)) { const end = walked(w, p, q, t.room), eye = end && t.nearest({ x: end.x, y: t.pos.y, z: end.z }); if (end && !w.shielded({ x: eye.x, y: t.room.min.y + EYES, z: eye.z }, at)) { to = shown(t, 'lean', end, w); return true; } } return false;
  }); return rail && { to, room: rail.room, rail };
}
function reach(w, p, at, room, more) {
  const up = Math.max(0, at.y - room.min.y - 3); if (p.room === room) return Math.hypot(flat(p.pos, at), up);
  const h = head(p), d = dist(h, at), sight = d < NOSY * more && !w.shielded(h, at) ? d : Infinity, below = Math.hypot(flat(p.pos, at), Math.max(0, p.room.min.y - at.y - 3));
  if (p.room.min.y - at.y > 2.5 && below <= far(p) * more && lookout(w, p, at)) return below;
  const on = (from, q, doors) => (from === room ? Math.hypot(flat(q, at), up) : doors ? Math.min(...w.links.filter(l => l.open && other(l, from)).map(l => flat(q, foot(l, from)) + (l.end ? dist(l.at, l.end) : 0) + on(other(l, from), foot(l, other(l, from)), doors - 1))) : Infinity); return Math.min(sight, on(p.room, p.pos, more > 1 ? 2 : 1));
}

function close(p, at, dir) {
  const n = Math.hypot(dir.x, dir.y, dir.z); if (!n) return false; const h = head(p), d = { x: dir.x / n, y: dir.y / n, z: dir.z / n }, s = clamp((at.x - h.x) * d.x + (at.y - h.y) * d.y + (at.z - h.z) * d.z, 0, 14);
  return dist({ x: at.x - d.x * s, y: at.y - d.y * s, z: at.z - d.z * s }, h) < HEAD;
}

function onSteps(w, room, q) {
  return w.links.some(l => { if (!l.end || l.a !== room && l.b !== room) return false; const dx = l.end.x - l.at.x, dz = l.end.z - l.at.z, k = clamp(((q.x - l.at.x) * dx + (q.z - l.at.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(l.at.x + dx * k - q.x, l.at.z + dz * k - q.z) < 0.8; });
}
const open = (w, room, q, p) => q.x > room.min.x + 0.35 && q.x < room.max.x - 0.35 && q.z > room.min.z + 0.35 && q.z < room.max.z - 0.35 && vacant(w, room, q) && !onSteps(w, room, q) && !w.people.some(o => o !== p && !o.dead && o.room === room && !o.path?.length && flat(o.pos, q) < 0.6);
const around = (room, c, radii) => radii.flatMap(r => [...Array(16).keys()].map(i => ({ x: c.x + Math.sin(i * Math.PI / 8) * r, y: room.min.y, z: c.z + Math.cos(i * Math.PI / 8) * r })));

function first(w, p, room, spots, longest, fits = null) {
  let tries = 0;
  for (const { q } of spots.filter(s => open(w, room, s.q, p)).sort((a, b) => a.cost - b.cost)) {
    if (fits && !fits(q)) continue; if (tries++ === 4) break; if (p.room === room && flat(p.pos, q) < 0.05) return q; const path = route(w, p.pos, p.room, q, room), end = path?.at(-1); if (!end || flat(end, q) > 0.05) continue;
    let long = 0, from = p.pos; for (const n of path) { long += dist(from, n); from = n; } if (long <= longest) return q;
  }
  return null;
}
const CLOSE = [0.55, 0.8, 1.05, 1.3, 1.6, 1.9, 2.3, 2.7, 3.2], WIDE = [...CLOSE, 4, 5, 6.5, 8];
const beside = (w, p, at, room, radii = CLOSE, fits = null, more = 1) => first(w, p, room, around(room, at, radii).map(q => ({ q, cost: flat(q, at) + flat(q, p.pos) * 0.08 })), (nosy(p) ? NOSY * 2 : NEAR * 2.2) * more, fits);
const loose = (room, t) => q => { const mid = (v, min) => min + (Math.floor((v - min) / CELL) + 0.5) * CELL; return t.gap({ x: mid(q.x, room.min.x), y: t.pos.y, z: mid(q.z, room.min.z) }) > NUDGED; };
function post(w, p, at, room, thing, more) {
  const out = p.room !== room && lookout(w, p, at); if (out) return out;
  const near = beside(w, p, at, room, CLOSE, thing && !thing.fixed ? loose(room, thing) : null, more); if (near && p.room === room) return { to: near, room }; const sees = q => !w.shielded({ x: q.x, y: q.y + EYES, z: q.z }, at), view = beside(w, p, at, p.room, WIDE, sees, more);
  if (view && !(near && trek(w, p, near, room) <= trek(w, p, view, p.room) + DETOUR)) return { to: view, room: p.room }; if (near) return { to: near, room }; const over = p.room !== room && beside(w, p, at, room, WIDE, sees, more); return over ? { to: over, room } : null;
}
function away(w, p, at, dir) {
  const straight = flat(p.pos, at) > 0.1 ? Math.atan2(p.pos.x - at.x, p.pos.z - at.z) : Math.atan2(dir.x, dir.z), spots = [];
  for (const d of [5, 4.5, 4, 3.5, 3, 2.5, 2]) for (let k = -6; k <= 6; k++) spots.push({ q: { x: p.pos.x + Math.sin(straight + k * Math.PI / 12) * d, y: p.room.min.y, z: p.pos.z + Math.cos(straight + k * Math.PI / 12) * d }, cost: Math.abs(k) * 0.35 + (5 - d) });
  return first(w, p, p.room, spots, 14);
}
function exit(w, p, at, shut) {
  const doors = w.links.filter(l => l.open && other(l, p.room) && !shut.has(other(l, p.room))).map(l => { const room = other(l, p.room), here = foot(l, p.room); return { room, door: foot(l, room), cost: flat(p.pos, here) - flat(at, here) * 0.5 + (l.end ? 15 : 0) + (room.outdoors && !p.room.outdoors ? 20 : 0) + (p.allowed && !p.allowed.has(room.id) ? 40 : 0) }; }).sort((a, b) => a.cost - b.cost);
  for (const { room, door } of doors) { const to = first(w, p, room, around(room, door, [2.5, 3, 2, 3.5]).map(q => ({ q, cost: Math.abs(flat(q, door) - 2.5) - flat(q, at) * 0.1 })), 60); if (to) return { to, room }; }
  const to = !shut.has(p.room) && first(w, p, p.room, around(p.room, p.pos, [8, 6, 4, 3]).map(q => ({ q, cost: -flat(q, at) })), 30); return to && { to, room: p.room };
}

const GASES = new Set(['gas', 'coolant', 'monoxide', 'steam', 'smoke']), SPARKS = new Set(['spark', 'live_end', 'embers', 'flash']);
function stir(w, thing, part) {
  if (!thing || thing.gone) return null; if (part && thing.parts[part]) return rehearse(w, thing, part); const all = Object.keys(thing.parts).map(p => rehearse(w, thing, p)); return { now: [], later: all.flatMap(s => [...s.now, ...s.later]), moves: all.some(s => s.moves), slick: all.some(s => s.slick) };
}
const learns = (w, p, at, room) => p.role !== 'cleaner' || awake(p) && spots(w, p, { at, room });
const works = (w, p, thing, s) => { const kinds = JOBS[p.role], may = q => (FIREMEN.has(q.role) || !barred(w, q).has(thing.room)) && learns(w, q, thing.pos, thing.room); return !!kinds && may(p) && [...s.now, ...s.later].some(e => kinds.has(e.kind)) && !w.people.some(o => o !== p && o.role === p.role && may(o) && o.able && !o.job && !o.fleeing && !o.carrying && flat(o.pos, thing.pos) < flat(p.pos, thing.pos)); };
const asIf = thing => e => ({ ...e, thing: e.own ? thing : null, at: thing.pos, room: thing.room });
function bolts(w, p, thing, s) {
  if (!s.now.some(e => e.kind !== 'alarm' && notices(w, p, asIf(thing)(e), thing.pos) && scares(p, asIf(thing)(e), thing.pos))) return null;
  const to = bolt(w, p, thing.pos); return to && { ...to, unsure: s.moves && p.path.length > 0 };
}
// The cleaner who will see the mess this makes, and where they stop to wipe it: the same questions as in mess.js, asked beforehand.
function sweeper(w, at, room, wet, thing, moves) {
  const who = w.people.filter(p => p.role === 'cleaner' && awake(p) && !p.job && !p.fleeing && !p.carrying && !barred(w, p).has(room) && spots(w, p, { at, room })).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0]; if (!who) return null; const open = { who, mood: 'curious', to: null, unsure: true }; if (moves || flightAt(w.links, at) || pinned(who)) return open;
  if (!wet) { for (const q of who.spots(thing, 'clean', true)) { const to = walked(w, who, q, room); if (to) return { who, mood: 'curious', to: shown(thing, 'clean', to, w) }; } return open; }
  const path = route(w, who.pos, who.room, { ...at, y: room.min.y }, room); if (!path) return open; const { x, y, z } = stopAt(who.pos, path, { at: { ...at, y: room.min.y }, r: wet.r }).at(-1) ?? who.pos; return { who, mood: 'curious', to: { x, y, z } };
}
function swept(w, thing, s) {
  const e = s && [...s.now, ...s.later].find(e => JOBS.cleaner.has(e.kind)); if (!e) return null; const c = Math.cos(thing.yaw), n = Math.sin(thing.yaw), at = e.wet ? { x: thing.pos.x + e.wet.x * c + e.wet.z * n, y: thing.pos.y, z: thing.pos.z - e.wet.x * n + e.wet.z * c } : thing.pos; return sweeper(w, at, thing.room, e.wet, thing, s.moves);
}
const trek = (w, p, to, room) => { let from = p.pos, long = 0; for (const n of route(w, p.pos, p.room, to, room) ?? []) { long += dist(from, n); from = n; } return long / WALK; };
const walked = (w, p, to, room) => { const path = route(w, p.pos, p.room, to, room), end = path && (path.at(-1) ?? p.pos); return end && { x: end.x, y: end.y, z: end.z }; };
function bolt(w, p, from) { const { room, at } = haven(w, p, from), to = walked(w, p, at, w.roomAt(at) ?? p.room); return to && { to, room }; }
const strikes = t => [...t.world.things.values()].some(o => o !== t && !o.gone && o.room === t.room && o.pos.y - o.half.y < t.pos.y && flat(o.pos, t.pos) < o.reach + t.reach);
const UPSETS = new Set(['alarm', 'animal_loose', 'grip_lost']), unsure = (p, thing, s, to) => thing.def.secret || s.slick && flat(to, thing.pos) < thing.reach + 3 || s.moves && (flat(to, thing.pos) < thing.reach * 2 + 0.6 || jumpy(p) && strikes(thing)) || s.later.some(e => DANGER.has(e.kind) || jumpy(p) && scares(p, { ...e, thing: e.own ? thing : null }, thing.pos)) || [...s.now, ...s.later].some(e => UPSETS.has(e.kind) || GASES.has(e.fluid) || SPARKS.has(e.kind) || thing.owner === p && BREAKS.has(e.kind));
const glances = (thing, part, s) => s.now.some(e => e.kind === 'ping') && Object.values(thing.parts).some(q => (!part || q.name === part) && MATERIALS[q.material].ricochet > 0);
const elsewhere = (p, thing, part, s) => !!JOBS[p.role] && (s.moves || glances(thing, part, s)) || !!thing.ride && [...s.now, ...s.later].some(e => e.kind !== 'ping');
const CALLS = new Set(['alarm', 'arrives', 'animal_loose']);
function stirs(w, thing, s, swept) {
  if (!s) return false; const at = thing.pos, room = thing.room, shut = new Map(), may = p => { if (!shut.has(p)) shut.set(p, barred(w, p).has(room)); return !shut.get(p); };
  return [...s.now, ...s.later].map(asIf(thing)).some(e => CALLS.has(e.kind) || w.people.some(p => p.able && !p.fleeing && (e.thing && thing.owner === p && BREAKS.has(e.kind) || JOBS[p.role]?.has(e.kind) && !(swept && p.role === 'cleaner') && (FIREMEN.has(p.role) || may(p)) && learns(w, p, at, room)
    || notices(w, p, e, at) && (scares(p, e, at) || e.loud >= 0.3 && !DANGER.has(e.kind) && (p.traits.curious ?? 0.4) > 0.25 && !p.job && !p.goal?.why && may(p)))));
}
const CRASH = { kind: 'crash', loud: 1.6 };
const teams = (w, noises) => [...w.things.values()].filter(t => t.def.animals === 'horses' && t.def.tied && !t.gone && !t.fled && noises.some(e => hearing(w, e, t.room, t.pos)));
const shaken = (w, d, bolting) => bolting.some(t => { const e = { ...CRASH, thing: t, room: t.room }, { who: p, to } = d; return using(p, t) || scares(p, e, t.pos) && notices(w, p, e, t.pos) || dangers(w, EYE, t).some(k => k.rolls && (gap(k, p.pos) < 1 || !!to && gap(k, to) < 1)); });
const SPILLS = new Set(['eat', 'drink', 'smoke']), eats = p => p.using?.verb === 'eat', wets = p => !p.carrying && p.using.verb === 'drink', drops = (w, at, thing, dir) => w.people.filter(p => p.able && (p.carrying || SPILLS.has(p.using?.verb)) && !!startles(w, { kind: 'shot', at, dir, thing, room: thing?.room ?? w.roomAt(at) }, p));
const rings = (thing, part) => thing?.type === 'telephone' && !thing.gone && (!part || thing.parts[part]?.role === 'chime');
export const callable = (w, p, thing) => p.able && !p.sleepwalks && !p.aboard && !pinned(p) && !barred(w, p).has(thing.room);
function answer(w, thing) {
  const at = thing.pos, near = w.people.filter(p => p.step && p.room === thing.room).sort((a, b) => keen(b) - keen(a) || flat(a.pos, at) - flat(b.pos, at)), who = [thing.owner, ...near].find(p => p && callable(w, p, thing)); if (!who) return null;
  const r = thing.room, a = Math.atan2(who.pos.x - at.x, who.pos.z - at.z), far = Math.max(thing.half.x, thing.half.z) + 0.55, by = { x: clamp(at.x + Math.sin(a) * far, r.min.x + 0.3, r.max.x - 0.3), y: r.min.y, z: clamp(at.z + Math.cos(a) * far, r.min.z + 0.3, r.max.z - 0.3) }, to = walked(w, who, by, r);
  return to && { who, mood: 'curious', to: shown(thing, 'answer', to, w), walk: to };
}

const held = (w, p, e, led) => !!p.lure && !(led && !(w.chain(e)[0].time <= p.lure.cause.time));
export const ownPhone = (w, p) => untouched(w, () => [...w.things.values()].find(t => rings(t) && !t.burning && t.owner === p && answer(w, t)?.who === p) ?? null);
export const looker = (w, e, at, aware, led) => aware.filter(p => !p.fleeing && !p.drawn && !p.fury && !blamed(w, p) && !p.aboard && !pinned(p) && !held(w, p, e, led) && !p.goal?.why && !p.job && !(p.dodged?.thing === e.thing && w.time - p.dodged.time < 2) && !(e.thing && (e.thing.burning || using(p, e.thing) || stale(w, p, e))) && !shuns(p, { pos: at }) && (p.traits.curious ?? 0.4) > 0.25 && !barred(w, p).has(e.room)).sort((a, b) => (led ? keen(b) - keen(a) : (b.traits.curious ?? 0.4) - (a.traits.curious ?? 0.4)) || flat(a.pos, at) - flat(b.pos, at))[0];
export function vantage(w, p, e, at) {
  const a = Math.atan2(p.pos.x - at.x, p.pos.z - at.z), r = (e.thing ? Math.max(e.thing.half.x, e.thing.half.z) : 0) + 0.8; return { rail: overlook(w, p, at), to: { x: at.x + Math.sin(a) * r, y: e.room?.min.y ?? at.y, z: at.z + Math.cos(a) * r } };
}

export const MOVERS = new Set(['whistler', 'thumb', 'gust', 'thunder', 'page', 'letter']), CALLERS = new Set(['whistler', 'page', 'letter']);
const LOOSENS = new Set([...DANGER, 'alarm', 'animal_loose', 'launch']);
function thumbed(w, t) {
  if (t.def.power?.heat && !t.def.cooks) return { now: [{ kind: 'runaway', loud: 0.1 }], later: [] }; if (seizes(t)) return { now: [{ kind: 'switched_on', loud: 0.4 }], later: [] };
  const parts = Object.values(t.parts), p = parts.find(q => ['switch', 'clutch'].includes(q.role)) ?? parts.find(q => q.role === 'sound'); if (!p) return { now: [{ kind: t.on ? 'switched_off' : 'switched_on', loud: 0.3 }], later: [] };
  const s = rehearse(w, t, p.name), now = s.now.filter(e => e.kind !== 'ping'); return { ...s, now: ['lift', 'cable_car'].includes(t.type) && t.on ? [...now, { kind: 'stuck', loud: 0.4 }] : now };
}
const made = {
  whistler: w => ({ now: [{ kind: 'whistle', loud: 0.95, ...shrill(w) }] }), gust: (w, at) => ({ now: [{ kind: 'gust', loud: 0.5 }], moves: w.near(at, blast(w).things).some(t => !t.fixed || t.lit) }),
  thunder: w => ({ now: [{ kind: 'thunderclap', loud: 2.8 }], moves: [...w.things.values()].some(t => t.def.slides && t.def.mount === 'roof' && t.fixed) }), thumb: (w, at, thing) => thumbed(w, thing)
};
const blown = (w, p, at) => !p.dead && dist(chest(p, 1), at) < blast(w).people, restless = t => !!t.def.shakes || !!t.def.hoists || !!t.def.arcs && !t.on;
function follower(w, thing, s) {
  const q = thing && s && w.evening?.programme, p = q?.p; if (!p?.able || !p.room) return null; const now = s.now.map(asIf(thing)), later = s.later.map(asIf(thing)), c = now.map(e => q.follows(e)).find(Boolean), open = { who: p, mood: 'curious', to: null, unsure: true };
  if (!c) return p.wander && !p.fleeing && !p.goal?.why && (now.some(e => q.spoils(e)) || later.some(e => q.follows(e) || q.spoils(e))) ? open : null;
  if (barred(w, p).has(thing.room) || pinned(p) || p.aboard) return null; if (s.moves || p.onStairs || now.some(e => notices(w, p, e, thing.pos) && scares(p, e, thing.pos)) || [...now, ...later].some(e => DANGER.has(e.kind) || SPARKS.has(e.kind) || GASES.has(e.fluid))) return open;
  for (const at of p.spots(thing, c.verb, true)) { const to = walked(w, p, at, thing.room); if (to) return { who: p, mood: 'curious', to: shown(thing, c.verb, to, w) }; } return null;
}
function called(w, id, at, thing, first) {
  const from = first && id === 'letter' && sender(w, first), t = !first ? w.people.find(p => p.target && !p.dead) : from ? disliked(w, { at }, from) : first.who, here = w.roomAt(at); if (!t?.room || !here || !(first ? allowed(w, id, { ...first, to: { at } }) : check(w, id, { at })).ok) return null; const [p, to, room] = id === 'page' ? [t, desk(here, at), here] : [from || reader(w, at), meets(t), t.room];
  if (!p.able || p.sleepwalks || pinned(p) || p.aboard || barred(w, p).has(room)) return null; const [verb] = id === 'page' && thing ? takes(w, p, thing) : []; if (verb) for (const q of p.spots(thing, verb, true)) { const end = walked(w, p, q, thing.room); if (end) return { who: p, mood: 'curious', to: shown(thing, verb, end, w), unsure: p.onStairs }; } const end = walked(w, p, to, room); return end && { who: p, mood: 'curious', to: end, unsure: p.onStairs || p !== t && !((t.using?.left ?? 0) > trek(w, p, to, room) + 1) };
}
function sounded(w, id, at, thing, first) {
  if (id === 'page' || id === 'letter') return called(w, id, at, thing, first);
  if (id === 'thumb') { if (!check(w, id, { thing, at }).ok) return null; if (rings(thing)) return answer(w, thing); if (restless(thing)) return { unsure: true }; at = thing.pos; } else thing = null; if (id === 'whistler') { const d = choose(w, at, { bang: false, ...shrill(w), only: first?.who }); if (d?.who || first) return d?.who ? d : null; }
  const room = thing?.room ?? w.roomAt(at), s = made[id](w, at, thing), e = { ...(s.now.find(e => e.loud >= 0.3) ?? s.now[0]), at, room, thing, time: w.time }; if (!s.now.length || !room) return null;
  const hit = id === 'gust' ? w.people.filter(p => blown(w, p, at)) : [], aware = w.people.filter(p => p.able && !hit.includes(p) && notices(w, p, e, at)), unsure = !!s.moves || hit.length > 0 && aware.length > 0 || [...s.now, ...(s.later ?? [])].some(e => LOOSENS.has(e.kind)), scared = aware.filter(p => !p.fleeing && scares(p, e, at)), also = scared.map(p => { const to = bolt(w, p, at); return to && { who: p, mood: 'afraid', unsure, ...to }; }).filter(Boolean);
  const f = follower(w, thing, { later: [], ...s }), c = f ?? (e.loud >= 0.3 && !DANGER.has(e.kind) ? looker(w, e, at, aware.filter(p => !scared.includes(p)), true) : null); if (f && !scared.includes(f.who)) return { ...f, also }; const spot = c && vantage(w, c, e, at), out = spot?.rail && lookout(w, c, at), to = spot && (spot.rail ? (out?.rail === spot.rail ? out.to : null) : walked(w, c, spot.to, room));
  const staff = w.people.filter(p => p.able && !hit.includes(p) && !p.job && !p.fleeing && !p.carrying && s.now.some(e => JOBS[p.role]?.has(e.kind)) && (FIREMEN.has(p.role) || !barred(w, p).has(room)) && learns(w, p, at, room)).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0], who = c ?? staff;
  if (id === 'thunder' && who) return also.length ? { ...also[0], also: also.slice(1) } : { unsure: true };
  return who ? { who, mood: 'curious', to, unsure: unsure || !to, also } : also.length ? { ...also[0], also: also.slice(1) } : unsure ? { unsure } : null;
}

function choose(w, at, { thing = null, part = null, dir: along, again = false, bang = true, only = null, carries = 1 }) {
  const more = only ? Infinity : carries;
  const dir = along ?? { x: 0, y: 0, z: -1 }, room = thing?.room ?? roomOf(w, at, dir); if (!room) return null;
  const shot = { kind: 'shot', at, dir: along, thing, part, room: thing?.room ?? w.roomAt(at) }, gun = bang ? tense(w, shot) : null, g = bang && part && thing?.owner ? grievance(w, thing, part) : null, feud = g?.blames && !g.late ? g : null, taken = [gun, feud?.who, feud?.blames], stirred = [...new Set([gun, feud?.who])].filter(Boolean).map(p => ({ who: p, mood: 'curious', alert: p.alert, to: null, room: p.room, unsure: true, apart: true }));
  const able = w.people.filter(p => (!only || p === only) && !taken.includes(p) && free(w, p, thing) && !covered(w, p)).map(p => ({ p, d: reach(w, p, at, room, more) })), near = able.filter(({ p, d }) => d <= far(p) * more).sort((a, b) => a.d - b.d || a.p.id - b.p.id);
  const woken = near.filter(({ p }) => again || !stolid(p) || p.nudged >= w.time - MEMORY), t = woken.find(({ p }) => p.target); if (t && (keen(t.p) || t.d <= woken[0].d + TIE)) woken.unshift(...woken.splice(woken.indexOf(t), 1));
  const scared = able.filter(({ p, d }) => jumpy(p) && (frail(p) && d <= NOSY * more && (bang || p.target) || bang && startles(w, shot, p)));
  if (!woken.length && !scared.length && !stirred.length) return { near, also: [] }; const s = stir(w, thing, part), sure = (p, d) => ({ who: p, ...d, unsure: !!s && elsewhere(p, thing, part, s) || (d.unsure ?? (!!s && unsure(p, thing, s, d.to))) });
  const move = p => {
    if (s && works(w, p, thing, s)) return null; const shut = barred(w, p), alert = Math.min(3, p.alert + (close(p, at, dir) ? 2 : 1)), run = s && bolts(w, p, thing, s); if (run) return sure(p, { mood: 'afraid', alert, flight: true, ...run }); if (alert === 3) { const out = exit(w, p, at, shut); return out && sure(p, { mood: 'afraid', alert, ...out }); }
    const shy = jumpy(p), mood = shy ? 'afraid' : alert === 2 ? 'wary' : 'curious', aside = shy && !shut.has(p.room) && away(w, p, at, dir), to = shy ? (aside ? { to: aside, room: p.room } : exit(w, p, at, shut)) : !shut.has(room) && post(w, p, at, room, thing, more); return to ? sure(p, { mood, alert, ...to }) : { who: p, mood, alert, to: null, room: p.room, unsure: true };
  };
  const all = []; let turns = null; for (const { p } of woken) { const shy = jumpy(p); if (shy && all.length) continue; const m = move(p); if (!m) continue; if (!m.to) { turns ??= m; continue; } all.push(m); if (!shy) break; }
  for (const { p } of scared) if (!all.some(m => m.who === p)) { const m = move(p); if (m?.to) all.push(m); } if (!all.length && turns) all.push(turns); all.push(...stirred); const lead = Math.max(0, all.findIndex(m => m.mood !== 'afraid')), [one, ...also] = [all[lead], ...all.filter((m, i) => i !== lead)]; return { near, ...one, also };
}
function untouched(w, look) { const kept = [...w.rooms.values()].map(r => [r, r.grid, r.gridAt]); for (const [r] of kept) r.gridAt = -9; const seen = look(); for (const [r, grid, gridAt] of kept) Object.assign(r, { grid, gridAt }); return seen; }
const pick = (w, at, how) => untouched(w, () => choose(w, at, how));

const SHELL = Math.sqrt(3 * 0.2), pours = (w, gadget, at, thing) => gadget === 'slick' || gadget === 'frost' && !thing && !w.puddles.some(q => flat(q.at, at) < q.r + chills(w));
export function drawn(w, at, how = {}) {
  const { thing = null, part = null, gadget = null } = how, c = untouched(w, () => (gadget ? pours(w, gadget, at, thing) && sweeper(w, at, w.roomAt(at), { r: gadget === 'slick' ? puddle(w) : SHELL * chills(w) / 1.8 }) : thing && !rings(thing, part) && swept(w, thing, stir(w, thing, part)))) || null, d = expected(w, at, how, !!c);
  if (!c || [d, ...(d?.also ?? [])].some(a => a?.who === c.who)) return d; const mine = { who: c.who, mood: c.unsure ? 'unsure' : c.mood, to: c.to, shots: 1 }; return d ? { ...d, also: [...(d.also ?? []), mine] } : mine;
}
function expected(w, at, { thing = null, part = null, dir, gadget = null, first = null }, swept) {
  const named = (d, shots = 1) => ({ who: d.who, mood: d.mood, to: d.to, shots, ...(d.others?.length ? { also: d.others } : {}) }), open = (who, others) => ({ who, mood: 'unsure', to: null, shots: 1, ...(others?.length ? { also: others } : {}) });
  const here = thing?.room ?? w.roomAt(at), hit = gadget ? null : stir(w, thing, part), noises = gadget === 'whistler' && !first ? [{ kind: 'whistle', loud: 0.95, at, room: here }] : gadget ? [] : [{ kind: 'shot', loud: 0, at, room: here }, ...(hit ? [...hit.now, ...hit.later].map(asIf(thing)) : [])], bolting = teams(w, noises);
  if (gadget) { const s = MOVERS.has(gadget) ? untouched(w, () => sounded(w, gadget, at, thing, first)) : null, tell = a => (a.unsure || shaken(w, a, bolting) ? open(a.who) : named(a)); return !s ? null : s.who ? { ...tell(s), ...(s.also?.length ? { also: s.also.map(tell) } : {}) } : open(null); }
  const rung = rings(thing, part), d = rung ? untouched(w, () => answer(w, thing)) : pick(w, at, { thing, part, dir }), fright = drops(w, at, thing, dir), doubt = d => d.unsure || shaken(w, d, bolting) || fright.some(p => !!JOBS[d.who.role] || !wets(p)); if (d?.also) d.others = d.also.filter(a => !doubt(a) || !eats(a.who)).map(a => (doubt(a) ? open(a.who) : named(a)));
  const f = rung ? null : untouched(w, () => follower(w, thing, hit)); if (f && !(d?.who === f.who && d.flight)) { const rest = [...(d?.who && !(doubt(d) && eats(d.who)) ? [doubt(d) ? open(d.who) : named(d)] : []).map(({ also, ...a }) => a), ...(d?.others ?? [])].filter(a => a.who !== f.who); return f.unsure || fright.includes(f.who) ? open(f.who, rest) : named({ ...f, others: rest }); }
  if (d?.who) return doubt(d) ? open(eats(d.who) ? null : d.who, d.others) : named(d); if (fright.length || bolting.length || thing && stirs(w, thing, hit?.moves && thing.def.rolls ? { ...hit, later: [...hit.later, { ...CRASH, own: true }] } : hit, swept)) return open(null);
  const next = !rung && d?.near.some(({ p }) => stolid(p)) && pick(w, at, { thing, part, dir, again: true }); return next?.who && !next.unsure ? named(next, 2) : null;
}

export function lure(w, e) {
  if (e.who || !e.at || e.kind === 'shot' && e.cause && !e.cause.aimed) return; if (rings(e.thing, e.part)) { w.chain(e)[0].answer = untouched(w, () => answer(w, e.thing)); return; } const d = pick(w, e.at, { thing: e.thing, part: e.part, dir: e.dir, bang: e.kind === 'shot', only: e.only, carries: e.carries }); if (!d) return;
  for (const { p } of d.near) if (stolid(p)) p.nudged = w.time; const all = d.who ? [d, ...d.also] : [], root = w.chain(e)[0]; if (e.kind === 'shot') for (const p of w.people) if (!all.some(m => m.who === p) && free(w, p, e.thing) && startles(w, e, p)) unsettle(w, p, e);
  if (!all.length) return; root.drew = all.map(m => m.who); root.drewAt = w.time; if (e.thing) e.thing.claimed = w.time + 4; for (const m of all) if (!m.apart) send(w, e, m);
}
function unsettle(w, p, e) {
  p.alert = Math.max(p.alert, Math.min(2, p.alert + 1)); p.calmer = w.time + CALM; if (p.alert > 1) w.after(START, () => { if (p.able && !p.fleeing && !p.lure) { p.reaction = { kind: 'suspect', left: HOLD.wary, at: { ...e.at } }; p.freeze = Math.max(p.freeze, HOLD.wary); } });
}
function send(w, e, d) {
  if (!d.to) return void w.after(NOTICE, () => turn(w, d.who, e.at)); const p = d.who, gone = d.alert === 3, back = busy(p) ?? p.lure?.back ?? null; p.alert = d.alert; p.calmer = w.time + CALM; if (d.flight) return;
  if (gone) { p.deaf = w.time + DEAF; p.wary = { at: { ...e.at }, until: w.time + SHUN }; } if (p.lure?.phase === 'look') p.freeze = NOTICE; if (p.lure?.phase === 'go') { p.path = []; p.goal = null; p.state = 'idle'; }
  p.lure = { cause: e, at: { ...e.at }, to: d.to, room: d.room, mood: gone ? 'alarmed' : d.mood, alert: d.alert, phase: 'notice', left: NOTICE, back, rail: d.rail ?? null, event: w.emit(gone ? 'alarmed' : 'lured', { at: { ...p.pos }, who: p, to: d.to, loud: 0, cause: e, ...(gone ? {} : { mood: d.mood }) }) };
}
export function rattle(w, p) { p.alert = Math.max(p.alert, 1); p.calmer = w.time + CALM; }
export function settle(w, p) { const f = p.fleeing; f.left = Math.min(f.left, LULL); rattle(w, p); p.reaction = { kind: 'suspect', left: LULL, at: f.from ?? p.pos }; }
export const deafness = (w, p) => (!p.able ? 0 : p.fleeing ? clamp(p.fleeing.left / LULL, 0, 1) : clamp(((p.deaf ?? 0) - w.time) / DEAF, 0, 1));
export const answered = (w, e) => w.chain(e)[0].drewAt > w.time - ECHO;

export function stepLure(w, p, dt) {
  if (p.deaf && w.time >= p.deaf) { p.deaf = 0; p.alert = Math.min(p.alert, 1); p.calmer = w.time + CALM; }
  if (p.alert > 0 && w.time >= p.calmer) { p.alert--; p.calmer = w.time + CALM; }
  const l = p.lure; if (!l) return; if (!p.able || p.fleeing || p.job || p.goal?.why && p.goal.why !== l.cause) { if (l.phase !== 'notice') p.freeze = 0; p.lure = null; return; }
  if (l.phase === 'notice') { if ((l.left -= dt) <= 0) setOff(p, l); } else if (l.phase === 'go') { if (p.goal?.why !== l.cause) p.lure = null; } else if (p.freeze <= 0) { p.lure = null; resume(w, p, l.back); if (l.alert === 2 && p.goal) p.goal.pace = PACE.wary; }
}
function turn(w, p, at) {
  if (!p.able || p.fleeing || p.job || p.drawn || p.fury || blamed(w, p)) return; p.lure = null; p.glance = { at: { ...at }, left: TURN }; p.reaction = { kind: 'suspect', left: TURN, at: { ...at } }; if (p.using) return; p.yaw = Math.atan2(at.x - p.pos.x, at.z - p.pos.z); p.freeze = Math.max(p.freeze, TURN);
}
function setOff(p, l) {
  if (using(p, l.cause.thing)) { p.lure = null; return; } l.back = l.mood === 'alarmed' ? null : busy(p) ?? l.back; if (!(l.rail ? p.goUse(l.rail, 'lean', { why: l.cause }) : p.goTo(l.to, { why: l.cause, then: () => arrive(p, l) }))) { p.lure = null; return; } l.phase = 'go'; p.goal.pace = PACE[l.mood] ?? 2.6; p.bring(l.event, l.room);
  const hold = HOLD[l.mood]; if (hold) { p.yaw = Math.atan2(l.at.x - p.pos.x, l.at.z - p.pos.z); p.reaction = { kind: l.mood === 'wary' ? 'suspect' : 'alarmed', left: hold, at: l.at }; p.freeze = hold; }
}
function arrive(p, l) {
  if (p.lure !== l) return; l.phase = 'look'; const near = l.mood === 'curious' || l.mood === 'wary'; p.yaw = Math.atan2(l.at.x - p.pos.x, l.at.z - p.pos.z); p.reaction = { kind: near ? 'inspect' : 'suspect', left: near || l.alert === 2 ? LOOK : 1.8, at: l.at }; p.freeze = l.mood === 'alarmed' ? LOOK * 2 : LOOK;
}
function resume(w, p, back) {
  p.idle = 1; if (!back) return; if (back.goal) { const g = back.goal; if (p.goTo(g.at, { run: g.run, then: g.then }) && g.use) Object.assign(p.goal, { use: g.use, verb: g.verb }); return; }
  const t = back.thing; if (!t.gone && !t.burning && !(t.def.seats && w.people.some(o => o !== p && o.using?.thing === t))) p.goUse(t, back.verb);
}
