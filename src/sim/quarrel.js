import { flightAt, route, vacant } from './nav.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { blazes, deep, headfall, HEARTH } from './mishaps.js';
import { MATERIALS } from './materials.js';
import { pickUp, solid } from './habits-backrooms.js';
import { animate, dropIn, duel, pinned, pistols } from './habits-public.js';
import { byPlayer, jump } from './upsets.js';
import { scares } from './flight.js';
import { reader } from './gadgets.js';
import { rehearse } from './rehearse.js';
import { single, whole } from './arms.js';
import { blamed, sender } from './specials-people.js';

export const BREAKS = new Set(['burst_open', 'shatter', 'topple', 'fall', 'food_ruined']);
const RUN = 3.8, NEAR = 3, HEARS = 0.35, SHOUTS = 1, ARM = 1.1, REACH = 1.7, FAR = 10.5, PATIENCE = 15, LOOKS = 0.4, TIE = 0.5, SAME = 20, PUSH = 2, STEP = 0.125, BODY = 0.2, FLIES = 4.5, SWING = Math.PI / 4, TURNS = [...Array(25).keys()].map(i => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12), DETOUR = 5;
const SOURS = 0.35, CLOSE = 0.9, STRIKES = 1.35, HATES = -0.55, ARMS = 0.75, SLIPS = 0.4, TAKES = 0.35, GRABS = 0.6, RAISES = 1.2, LETS = 0.5, DOWN = 5.5, STORMS = 45, FETCH = { blade: 4, heavy: 6 }, REEL = { snaps: 0.15, stands: 1.15, ends: 1.5 }, HEAD = 1.65, TIPS = 0.55, HAND = { ahead: 0.42, right: 0.16, up: 1.05 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => { const x = b.x - a.x, z = b.z - a.z, n = Math.hypot(x, z); return n > 0.01 ? { x: x / n, z: z / n } : { x: 0, z: 1 }; }, turn = d => Math.atan2(d.x, d.z);
const beside = (t, p) => t.gap({ x: p.pos.x, y: t.pos.y, z: p.pos.z }), ready = p => p.able && !p.sleepwalks && !p.fleeing && !p.fury && !pinned(p) && !p.aboard;
const length = (from, points) => { let long = 0; for (const n of points) { long += Math.hypot(n.x - from.x, n.y - from.y, n.z - from.z); from = n; } return long; };

const holder = (w, t, e) => (e ? w.chain(e).find(c => c.kind === 'drops_weapon' && c.thing === t)?.who : t.carrier?.wields?.thing === t && t.carrier);
export const suspect = (w, t, held = null) => w.people.filter(p => p !== t.owner && p.able && p.room === t.room && (held ? p === held : beside(t, p) < NEAR)).sort((a, b) => beside(t, a) - beside(t, b) + (b.target ? TIE : 0) - (a.target ? TIE : 0))[0] ?? null;
const fires = w => [...blazes(w), ...w.puddles.filter(q => q.live && !q.frozen)].map(f => ({ at: f.at, room: f.room, r: f.r + 0.3 }));
const spin = (d, k) => ({ x: d.x * Math.cos(k) + d.z * Math.sin(k), z: d.z * Math.cos(k) - d.x * Math.sin(k) }), apart = (a, b) => Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.z * b.z)));
const lands = (b, d, h) => ({ dir: d, from: { ...b.pos }, to: { x: b.pos.x + d.x * (h?.far ?? 1), y: b.pos.y, z: b.pos.z + d.z * (h?.far ?? 1) }, kind: h?.kind ?? null, thing: h?.thing ?? null });
const nearest = (w, b, d, cone, s = site(w, b)) => { for (const k of TURNS) { if (Math.abs(k) > cone) return null; const h = behind(w, b, spin(d, k), s); if (h) return { ...h, dir: spin(d, k) }; } return null; };
const gives = (w, p, d) => { const end = wall(w, p, d).far - BODY, here = site(w, p).here.filter(t => !t.gone && (t.fixed || t.def.mass > 40) && spans(t, p.pos.y, 0.1, 1.7)); let s = 0; while (s + STEP <= Math.min(PUSH, end) && !here.some(t => t.gap({ x: p.pos.x + d.x * (s + STEP), y: t.pos.y, z: p.pos.z + d.z * (s + STEP) }) < BODY)) s += STEP; return s; };
const worst = (w, b, d, cone, arms, s) => { const h = nearest(w, b, d, cone, s); if (h || arms?.kind !== 'heavy') return h; const k = turn(d), far = gives(w, b, d), t = headfall(w, { room: b.room, pos: { x: b.pos.x + d.x * far, y: b.pos.y, z: b.pos.z + d.z * far } }, null, HEAD, [k, k - TIPS, k + TIPS]).hard; return t ? { kind: 'hard', thing: t, far, dir: d } : null; };

const meet = (from, path, to) => { let p = from; for (const q of path) { if (Math.abs(q.y - to.y) < 1 && flat(q, to) < ARM) for (let k = 0; k <= 1; k += 0.05) { const x = { x: p.x + (q.x - p.x) * k, y: q.y, z: p.z + (q.z - p.z) * k }; if (flat(x, to) < ARM) return x; } p = q; } return p; };
const hates = (a, b) => (a.feelings.get(b) ?? 0) - SOURS < HATES, hard = t => Object.values(t.parts).some(p => MATERIALS[p.material].shards || MATERIALS[p.material].skull < Infinity), reaches = (t, at) => t.gap({ x: at.x, y: t.pos.y, z: at.z });
export function grip(t) {
  const d = t.def, parts = Object.values(t.parts).filter(p => !p.broken), blade = !d.grabs && !d.blows && d.mount !== 'held' && parts.find(p => p.role === 'blade' && p.material === 'steel'), bottles = parts.find(p => p.name === 'bottles'); if (d.draws.includes('play')) return null; if (blade) return { kind: 'blade', part: whole(t) ? null : blade.name }; if (bottles) return { kind: 'heavy', part: bottles.name };
  return d.mount === 'table' && !t.fixed && d.mass >= 1 && d.mass <= 4 && Math.max(...d.size) <= 0.7 && hard(t) && !d.arms && !(d.holds?.open && t.litres > 0) ? { kind: 'heavy', part: null } : null;
}
const guarded = (w, t, two) => w.people.some(p => p.able && p.room === t.room && !two.includes(p) && (p.using?.thing === t || reaches(t, p.pos) <= ARMS));
const arms = (w, room, at, skip, two, most) => [...w.things.values()].filter(t => !skip.has(t) && t.room === room && !t.gone && !t.burning && !t.carrier && !t.ghost && spans(t, at.y, t.wielded ? 0 : 0.5, 1.9)).map(t => ({ thing: t, far: reaches(t, at), ...grip(t) })).filter(g => g.kind && g.far <= most(g) && !(g.kind === 'blade' && guarded(w, g.thing, two)));
export const weapon = (w, room, at, skip, two) => arms(w, room, at, skip, two, () => ARMS).sort((a, b) => (b.kind === 'blade') - (a.kind === 'blade') || a.far - b.far)[0] ?? null;
export const within = (w, t) => new Set(arms(w, t.room, { x: t.pos.x, y: t.room.min.y, z: t.pos.z }, new Set([t]), w.people, g => FETCH[g.kind]).map(g => g.kind));
function clear(w, a, t) {
  const eye = { x: a.pos.x, y: a.pos.y + 1.5, z: a.pos.z }, d = { x: t.pos.x - eye.x, y: t.pos.y - eye.y, z: t.pos.z - eye.z }, far = Math.hypot(d.x, d.y, d.z); if (far > a.sight) return false;
  return !w.physics.castRay(new RAPIER.Ray(eye, { x: d.x / far, y: d.y / far, z: d.z / far }), far, true, undefined, undefined, undefined, undefined, c => { const o = w.byCollider.get(c.handle); return !o || o !== t && !o.ghost && o.def.mount !== 'table'; });
}
// The nearest thing he can see and walk to, with the way there; what lies within reach needs no walk. A blade must be closer than a heavy thing, and nobody may be standing at it.
function fetch(w, a, b, hot, skip, near) {
  const beside = weapon(w, a.room, a.pos, skip, [a, b]), most = g => (near ? 0 : FETCH[g.kind]); if (beside) return { ...beside, path: [], long: 0 }; let best = null;
  for (const g of arms(w, a.room, a.pos, skip, [a, b], most).sort((p, q) => p.far - q.far)) { if (best && g.far - ARMS > best.long) break; if (!clear(w, a, g.thing)) continue; const n = g.thing.nearest({ x: a.pos.x, y: g.thing.pos.y, z: a.pos.z }), d = toward(n, a.pos); for (const at of [{ x: n.x + d.x * 0.5, y: a.pos.y, z: n.z + d.z * 0.5 }, ...a.spots(g.thing, 'carry', true)]) { const path = a.wayTo(at, a.room, hot), end = path?.at(-1), long = end && length(a.pos, path); if (!end || long > (best?.long ?? most(g)) || reaches(g.thing, end) > ARMS) continue; best = { ...g, path, long }; break; } } return best;
}
const glimpsed = (b, from, path) => { let p = from; for (const q of path) { const n = Math.ceil(flat(p, q) / 0.5) || 1; for (let i = 0; i <= n; i++) { const x = { x: p.x + (q.x - p.x) * i / n, y: q.y, z: p.z + (q.z - p.z) * i / n }; if (flat(x, b.pos) > ARM && b.faces(x) && b.sees(x)) return true; } p = q; } return false; }, timid = (b, at) => scares(b, { kind: 'takes_weapon', loud: 1.1 }, at);

// He comes the short way, but if something deadly lies beside the one he blames, he comes from the side that puts it behind them. Whoever hates enough for a duel first fetches a weapon he can see in the room, or else takes what lies beside the place where they will stand.
function plan(w, a, b, { will = null, skip = new Set(), mine = true, starts = true, most = Infinity } = {}) {
  const hot = fires(w), wild = mine && hates(a, b); let path = a.wayTo(b.pos, b.room, hot), from = a.pos; if (!path) return null; let take = wild && starts && !a.wields && !a.onStairs ? fetch(w, a, b, hot, skip, !!pistols(w, a, b.room, meet(from, path, b.pos))) : null;
  if (take?.path.length) { const at = take.path.at(-1), on = route(w, at, a.room, b.pos, b.room, hot); if (on && take.long + length(at, on) <= most) { path = on; from = at; } else take = null; } const lead = take?.long ?? 0, way = (at, spots) => (from === a.pos ? a.wayTo(at, b.room, spots) : route(w, from, a.room, at, b.room, spots));
  const stand = meet(from, path, b.pos), d = toward(stand, b.pos), s = site(w, b, will), long = lead + length(from, path), armed = from => a.wields ?? take ?? (wild && !b.onStairs && !pistols(w, a, b.room, from) ? weapon(w, b.room, from, skip, [a, b]) : null), arms = armed(stand);
  const ends = (path, long, d, h, arms) => ({ path, points: [...(take?.path ?? []), ...path], long, take, arms, push: arms || !wild || !pistols(w, a, b.room, stand) ? lands(b, h?.dir ?? d, h ?? (arms?.kind === 'heavy' ? { far: gives(w, b, d) } : null)) : null }); if (arms?.kind === 'blade') return ends(path, long, d, timid(b, stand) && (b.path.length || glimpsed(b, from, path)) ? null : { kind: 'blade', thing: arms.thing }, arms); const h = worst(w, b, d, SWING, arms, s); if (h) return ends(path, long, d, h, arms); let tries = 0;
  if (long / RUN < FAR) for (const k of TURNS) {
    if (Math.abs(k) <= SWING) continue; const e = spin(d, k), h = behind(w, b, e, s), to = { x: b.pos.x - e.x * 0.9, y: b.pos.y, z: b.pos.z - e.z * 0.9 }; if (!h || h.brief || !vacant(w, b.room, to) || hot.some(f => f.room === b.room && flat(f.at, to) < f.r)) continue; if (++tries > 4) break;
    const round = way(to, [...hot, { room: b.room, at: b.pos, r: 0.45 }]), more = round && lead + length(from, round); if (round && more < long + DETOUR) return ends(round, more, e, { ...h, dir: e }, armed(to));
  } return ends(path, long, d, null, arms);
}

export function quarrels(w, e) {
  const t = e.thing, a = t?.owner, armed = e.kind === 'shot' && t?.carrier; if (armed?.wields?.thing === t && !armed.wields.part) return void drop(w, armed, e); if (!a?.able || !BREAKS.has(e.kind) || e.who === a || t.blamed > w.time || !ready(a)) return; const b = suspect(w, t, holder(w, t, e)), p = b && plan(w, a, b, { skip: new Set([t]), mine: byPlayer(w, e), most: FAR * RUN }); if (!p || p.long / RUN > FAR) return;
  t.blamed = w.time + SAME; rage(a, b, e, { shoves: true }); w.after(HEARS, () => { if (a.fury?.cause === e) a.fury.off = true; });
}
export function rage(a, b, cause, { shoves = false, off = false, patience = PATIENCE } = {}) { const w = a.world; if (!ready(a) || b.dead) return; a.fury = { who: b, cause, shoves, off, until: w.time + patience, next: 0, at: null, seen: null, push: null, arms: null, mine: byPlayer(w, cause), begun: false, fetch: null, bare: false, had: null, lost: new Set([cause?.thing]), seenBy: null }; a.careful = Math.max(a.careful ?? 0, a.fury.until); (w.furies ??= new Set()).add(a); }
export const defies = (p, from) => !!p.fury && flat(p.pos, from) > 1.2;

// Someone who hates the target and has a weapon beside him, or will find one beside them, does not walk over to talk. What stands around the target only counts if they will still be there.
function storm(w, a, b) {
  const p = ready(a) && b?.able && !b.aboard && !pinned(b) && hates(a, b) ? plan(w, a, b) : null; if (!p?.arms) return null; const secs = soon(a, p), stays = !b.path.length && Math.max(b.using?.left ?? 0, b.idle, b.freeze) > secs; if (!p.take && !stays) return null;
  return { who: a, blames: b, late: false, secs, points: p.points, push: stays || p.arms.kind === 'blade' ? p.push : { ...p.push, kind: null, thing: null }, arms: p.arms };
}
export function storms(w, a, b, cause) { if (!storm(w, a, b)) return false; rage(a, b, cause, { off: true, patience: STORMS }); return true; }
export function summons(w, at, first = null) { const a = first ? sender(w, first) : reader(w, at); return a ? storm(w, a, first ? blamed(w, { at }, a) : w.people.find(p => p.target && !p.dead)) : null; }
const soon = (a, p) => Math.max(0, p.long - (a.wields || p.take ? CLOSE : ARM)) / RUN + (p.take || p.arms && !a.wields ? GRABS : 0) + (p.arms ? RAISES : SHOUTS);

export function stepQuarrels(w) { stepWeapons(w); for (const a of w.furies ?? []) if (!chase(w, a, a.fury)) { w.furies.delete(a); a.fury = null; if (!a.dead) a.idle = Math.max(a.idle, 3); } }
function chase(w, a, f) {
  const b = f.who, scheme = (starts = false) => { const p = plan(w, a, b, { skip: f.lost, mine: f.mine, starts, most: f.shoves ? FAR * RUN : Infinity }); f.push = p?.push ?? null; f.arms = p?.arms ?? null; return p; }; if (a.dead || b.dead || a.fleeing || w.time > f.until || f.done) { if (a.goal?.fury) a.leave(); return false; } if (f.shoves) caught(a, b, f); if (a.wields) f.had = a.wields.thing; if (!f.off || !a.able) return true; if (f.bare) { f.bare = f.begun = false; f.lost.add(f.had); f.had = null; } if (!f.begun) { f.begun = true; f.fetch = scheme(true)?.take ?? null; if (f.fetch?.path.length) a.follow(f.fetch.path, { at: f.fetch.path.at(-1), room: a.room, run: true, why: f.cause, fury: true }); else if (f.fetch) a.leave(); }
  if (f.fetch) { const { thing: t } = f.fetch, there = !a.path.length && reaches(t, a.pos) <= ARMS + SLIPS; if (t.gone || t.burning || t.carrier || !grip(t) || f.fetch.kind === 'blade' && guarded(w, t, [a, b]) || !there && !a.goal?.fury) { f.fetch = f.arms = null; a.leave(); } else if (!there) return true; else { take(w, a, b, f.fetch, f.cause); f.fetch = null; } }
  dread(w, a, b, f); const g = a.wields, grabs = !!g && w.time < g.since + GRABS; a.freeze = f.at === null && !grabs ? 0 : 0.3; if (grabs && f.at === null) return true; const near = a.room === b.room && Math.abs(a.pos.y - b.pos.y) < 1 && !a.onStairs, gap = flat(a.pos, b.pos);
  if (f.at !== null) { if (!b.able || !near || gap > (g ? STRIKES : REACH)) { f.at = null; if (g) g.at = null; } else if (w.time >= f.at) { f.done = true; (g ? strike : shove)(w, a, b, f.row); a.freeze = 1.5; } else a.yaw = turn(toward(a.pos, b.pos)); return true; }
  if (near && gap < (g ? CLOSE : ARM) && b.able && !b.aboard && !pinned(b) && (!f.push?.kind || !a.path.length || apart(toward(a.pos, b.pos), f.push.dir) < SWING)) { confront(w, a, b, f); return true; } if (w.time < f.next) return true; f.next = w.time + LOOKS;
  const hot = fires(w).length; if (a.goal?.fury && f.seen.hot === hot && flat(f.seen.at, b.pos) < 0.5) return true; f.seen = { at: { ...b.pos }, hot }; const p = scheme(); if (p) a.follow(p.path, { at: { ...b.pos }, room: b.room, run: true, why: f.cause, fury: true }); else if (a.goal?.fury) a.leave(); return true;
}
function dread(w, a, b, f) {
  const g = a.wields; if (!g?.held || g.kind !== 'blade' || f.seenBy || !b.able || b.fleeing || b.asleep || b.using?.verb === 'sleep' || !b.faces(a.pos) || !b.sees(a.pos)) return; f.seenBy = b; if (timid(b, a.pos)) b.flee({ ...a.pos }, g.cause); else jump(w, b, { ...a.pos }, g.cause, false);
}
function caught(a, b, f) { if (!b.able || b.fleeing || b.sleepwalks) return; b.lure = null; if (b.path.length || b.goal) b.leave(); b.freeze = Math.max(b.freeze, 0.3); b.glance = { at: b.sees(a.pos) ? { ...a.pos, y: a.pos.y + 1.6 } : f.cause.at, left: 0.3 }; }
function confront(w, a, b, f) {
  f.seenBy ??= b; a.leave(); a.yaw = turn(toward(a.pos, b.pos)); const now = (a.feelings.get(b) ?? 0) - 0.35; a.feelings.set(b, now); b.feelings.set(a, (b.feelings.get(a) ?? 0) - 0.25); const e = f.row ??= w.emit('argument', { at: a.pos, who: a, with: b, loud: 0.7, cause: f.cause });
  if (now < HATES && !a.wields && !f.arms && duel(w, a, b, e)) { f.done = true; return; } if (f.arms && !a.wields && now < HATES && reaches(f.arms.thing, a.pos) <= ARMS + SLIPS && grip(f.arms.thing)) take(w, a, b, f.arms, e);
  const g = a.wields, late = g ? Math.max(0, g.since + GRABS - w.time) + RAISES : b.fleeing ? 0 : SHOUTS; if (!b.fleeing && !b.sleepwalks) { b.leave(); b.yaw = turn(toward(b.pos, a.pos)); b.freeze = Math.max(b.freeze, late + 0.3); }
  if (!g && !f.shoves && now >= -0.7) f.done = true; else { f.at = w.time + late; if (g) g.at = f.at; }
}

function take(w, a, b, { thing, part, kind }, cause) {
  a.leave(); a.yaw = turn(toward(a.pos, thing.pos)); a.wields = { thing, part, kind, on: b, since: w.time, at: null, held: false, ends: null, from: null, cause: w.emit('takes_weapon', { thing, part, armed: kind, at: a.pos, who: a, with: b, loud: 0.2, cause }) }; (w.armed ??= new Set()).add(a);
}
function hold(w, a, g) {
  if (g.thing.gone || reaches(g.thing, a.pos) > ARMS + SLIPS || !grip(g.thing)) return drop(w, a); g.held = true; if (g.part) Object.assign(g, { from: g.thing, thing: single(w, g.thing, g.part, hand(a), a.room, g.cause), part: null });
  const t = g.thing; t.wielded = true; if (t.lit) { t.lit = false; w.emit('flame_out', { thing: t, cause: g.cause }); } pickUp(t, a);
}
const hand = a => { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), { ahead, right, up } = HAND; return { x: a.pos.x + s * ahead - c * right, y: a.pos.y + up, z: a.pos.z + c * ahead + s * right }; };
export function drop(w, a, cause = null) {
  const g = a.wields, t = g.thing; a.wields = null; w.armed.delete(a); if (a.fury && g.ends === null) { a.fury.bare = true; a.fury.arms = null; a.fury.at = null; } if (!g.held) return; const e = w.emit('drops_weapon', { thing: t, part: g.part, who: a, at: hand(a), loud: 0.3, cause: cause ?? g.cause, also: cause ? [g.cause] : [] }); if (t.gone) return; t.carrier = null; t.dropped = { who: a, at: w.time }; solid(w, t); t.cause = e; t.room = a.room; t.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
}
function stepWeapons(w) {
  for (const a of w.armed ?? []) { const g = a.wields, t = g.thing; if (!a.able || a.fleeing || a.trapped || !g.part && t.gone || (g.ends === null ? !a.fury : w.time >= g.ends)) { drop(w, a); continue; } if (!g.held && w.time >= g.since + TAKES) hold(w, a, g); if (a.wields && g.held) { const { thing: k } = g; k.body.setTranslation(hand(a), true); k.face(a.yaw); k.room = a.room; } }
}
function strike(w, a, b, cause) {
  const g = a.wields, cuts = g.kind === 'blade', d = toward(a.pos, b.pos), e = w.emit(cuts ? 'stabs' : 'clubs', { thing: g.thing, part: g.part, at: b.pos, who: a, with: b, far: flat(a.pos, b.pos), loud: 0.4, cause, also: [g.cause], knocks: !cuts }); g.ends = w.time + LETS; if (cuts) { a.leave(); a.yaw = turn(d); b.die('stabbed', e); return e; }
  return reel(w, a, b, e, worst(w, b, d, SWING * 1.4, g));
}

const spans = (t, y, lo, hi) => t.pos.y - t.half.y < y + hi && t.pos.y + t.half.y > y + lo, blade = t => t.def.sharp && Object.values(t.parts).some(p => p.role === 'blade' && !p.broken);
const wall = (w, p, d) => { const hit = w.physics.castRay(new RAPIER.Ray({ x: p.pos.x, y: p.pos.y + 0.9, z: p.pos.z }, { x: d.x, y: 0, z: d.z }), PUSH, true, undefined, undefined, undefined, undefined, c => !w.byCollider.has(c.handle)); return hit ? { far: hit.timeOfImpact, pane: w.byPane.get(hit.collider.handle) ?? null } : { far: Infinity, pane: null }; };
const below = (w, r, q) => { const n = w.roomAt(q); return !!n && n !== r && r.min.y - n.min.y > 4; };
const site = (w, p, will = null) => { const here = [...w.things.values()].filter(t => t.room === p.room && !t.carrier && t !== p.spares && flat(t.pos, p.pos) < PUSH + t.reach + 0.5); return { here, will, lakes: here.filter(t => t.holes?.length) }; };
export function behind(w, p, d, { here, lakes, will } = site(w, p)) {
  const r = p.room, y = p.pos.y, end = wall(w, p, d); if (p.onStairs) return { kind: 'stairs', far: 0, at: p.pos };
  for (let s = STEP; s <= PUSH; s += STEP) {
    if (s > end.far) { const { x, z } = p.pos, k = end.far + 0.5; return end.pane && end.far < 1.1 && below(w, r, { x: x + d.x * k, y, z: z + d.z * k }) ? { kind: 'falls', thing: null, far: end.far, at: { x: x + d.x * end.far, y, z: z + d.z * end.far }, pane: end.pane } : null; }
    const q = { x: p.pos.x + d.x * s, y, z: p.pos.z + d.z * s }, meets = t => t.gap({ x: q.x, y: t.pos.y, z: q.z }) < BODY, on = (kind, thing, more = {}) => ({ kind, thing, far: s, at: q, ...more });
    const pit = w.pits?.find(t => t.open && !t.gone && t.room === r && Math.abs(q.x - t.pos.x) < t.half.x && Math.abs(q.z - t.pos.z) < t.half.z); if (pit) return on('pit', pit);
    const rail = here.find(t => t.def.guards_drop && !t.gone && t.fixed && meets(t)); if (rail) return on('falls', rail); if (below(w, r, q)) return on('falls', null);
    if (w.links.some(l => l.end?.top && l.b === r) && flightAt(w.links, q)) return on('stairs', null, { link: flightAt(w.links, q) });
    const pool = w.puddles.find(u => u.room === r && !u.flight && (u.burning || u.live && !u.frozen) && flat(u.at, q) < u.r - 0.1); if (pool) return on(pool.burning ? 'fire' : 'shock', null, { cause: (pool.burning ?? pool.live).cause });
    if (lakes.some(l => { const near = l.holes.filter(h => flat(h.at, q) < 2.6); return near.reduce((n, h) => n + h.size, 0) >= 2; })) return on('ice', null); const cut = here.find(t => t.shards?.sharp && flat(t.pos, q) < t.shards.r) ?? (will && flat(will.thing.pos, q) < will.r ? will.thing : null); if (cut) return on('sharp', cut, { cause: cut.shards?.cause, brief: true });
    const t = here.find(t => !t.gone && spans(t, y, 0.1, 1.7) && meets(t)); if (!t) continue; if (t.burning || t.lit && HEARTH.has(t.type)) return on('fire', t); if (deep(t)) return on('water', t); if (blade(t) && spans(t, y, 0.3, 1.8)) return on('sharp', t); if (t.def.mass > 40 || t.fixed) return null;
  } return null;
}

const FATE = {
  hard: (w, b, h, e) => b.die('cracked their head', e, h.thing),
  fire: (w, b, h, e) => b.die('burned', h.thing ? w.emit('falls_into', { thing: h.thing, who: b, at: b.pos, loud: 0.6, cause: e }) : e, h.thing), shock: (w, b, h, e) => { b.knock(4, e); if (!b.dead) b.electrocute(e); }, sharp: (w, b, h, e) => b.die('stabbed', w.emit('lands_on', { thing: h.thing, who: b, at: b.pos, loud: 0.5, cause: e, also: [h.cause].filter(Boolean) })),
  water(w, b, h, e) { const f = w.emit('falls_into', { thing: h.thing, who: b, at: b.pos, loud: 0.6, cause: e }); b.pos = { x: h.thing.pos.x, y: b.pos.y, z: h.thing.pos.z }; b.using = { thing: h.thing, verb: 'bathe', left: 30, cause: f }; b.knock(6, f); }, pit(w, b, h, e) { b.pos = { ...h.thing.pos, y: b.pos.y }; dropIn(w, b, h.thing, e); }, ice: (w, b, h, e) => b.knock(4, e),
  falls: (w, b, h, e) => (h.thing?.weak ? b.use(h.thing, 'lean') : b.fall(e, null, { dir: h.dir, speed: FLIES })), stairs(w, b, h, e) { if (h.link) { b.onStairs = true; b.stair = { ...h.link.end, link: h.link }; } b.tumble(e); }
};
export function shove(w, a, b, cause) {
  const e = w.emit('shove', { at: b.pos, who: a, with: b, far: flat(a.pos, b.pos), loud: 0.4, cause }); return reel(w, a, b, e, byPlayer(w, e) ? nearest(w, b, toward(a.pos, b.pos), SWING * 1.4) : null);
}
// A heavy blow sends them backwards for a second and a half. What then lies behind them decides, not what lay there when they were hit.
function stagger(w, b, dir, far, cause) {
  const from = { ...b.pos }, since = w.time, r = b.reels = { dir, far, since, until: since + REEL.ends, cause }; b.falling = true;
  animate(w, () => {
    if (b.reels !== r) { if (!b.plunge && !b.aboard) b.falling = false; return false; } const s = far * Math.min(1, Math.max(0, (w.time - since - REEL.snaps) / (REEL.stands - REEL.snaps))); b.pos = { x: from.x + dir.x * s, y: from.y, z: from.z + dir.z * s }; if (w.time < r.until - 1e-6) return true;
    b.falling = false; b.reels = null; const h = worst(w, { room: b.room, pos: from, spares: cause.part ? null : cause.thing }, dir, 0, { kind: 'heavy' }); if (h && Math.abs(h.far - far) < 0.4) FATE[h.kind](w, b, { ...h, dir }, cause); else b.knock(DOWN, cause); return false;
  }); return cause;
}
function reel(w, a, b, e, h) {
  const heavy = e.kind === 'clubs', d = h?.dir ?? toward(a.pos, b.pos); a.leave(); a.yaw = turn(d); b.leave(); b.freeze = 0; b.shoved = e;
  if (heavy && !h?.pane && !b.onStairs) return stagger(w, b, d, h?.far ?? gives(w, b, d), e); if (!h || h.pane) { b.knock(h ? 6 : 4, e); w.hurl(b, d, h ? 5.5 : 3.4, e); return e; } let gone = 0; b.falling = true; const from = { ...b.pos };
  animate(w, dt => { if (b.dead) return false; gone = Math.min(h.far, gone + FLIES * dt); b.pos = { x: from.x + d.x * gone, y: from.y, z: from.z + d.z * gone }; if (gone < h.far) return true; b.falling = false; FATE[h.kind](w, b, h, e); return false; }); return e;
}

export function grievance(w, t, part = null) {
  const a = t?.owner, held = t && holder(w, t); if (!a || t.gone || a.dead || held === a) return null; const s = part && rehearse(w, t, part); if (s && ![...s.now, ...s.later].some(e => e.own && BREAKS.has(e.kind))) return null;
  const b = suspect(w, t, held), p = b && ready(a) ? plan(w, a, b, { will: s?.sharp ? { thing: t, r: s.sharp } : null, skip: new Set([t]), most: FAR * RUN }) : null, runs = p && p.long / RUN, late = !!b && (!p || runs > FAR); return { who: a, blames: b, late, secs: p ? soon(a, p) + HEARS : null, points: p?.points ?? [], push: p && !late ? p.push : null, arms: p && !late ? p.arms : null };
}
