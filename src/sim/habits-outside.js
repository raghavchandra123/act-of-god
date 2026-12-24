import RAPIER from '@dimforge/rapier3d-compat';
import { trap } from './uses.js';
import { SHY, hearing } from './fright.js';
import { nearest } from './seats.js';
import { comeDown, outOf, overEdge } from './plunge.js';

const G = 9.81, BREEZE = { clear: 0.7, snow: 0.9, storm: 1.7, fog: 0.4, thaw: 0.8 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const along = yaw => ({ x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }), level = d => { const n = Math.hypot(d.x, d.z); return n > 1e-4 ? { x: d.x / n, y: 0, z: d.z / n } : { x: 0.7, y: 0, z: 0.7 }; };
const veer = (from, to, most) => from + clamp(wrap(to - from), -most, most);
const role = (t, name, whole = true) => Object.values(t.parts).find(p => p.role === name && (!whole || !p.broken));
const foot = t => t.pos.y - t.half.y, why = (w, t, ...kinds) => w.events.findLast(e => e.thing === t && kinds.includes(e.kind)) ?? t.cause;
const local = (t, s) => { const k = Math.cos(t.yaw), n = Math.sin(t.yaw), p = t.pos; return { x: p.x + s.x * k + s.z * n, y: p.y, z: p.z - s.x * n + s.z * k }; };
const hand = (t, c) => { const d = (c.cause?.at?.x ?? t.pos.x) - t.pos.x; return Math.abs(d) > 0.02 ? Math.sign(d) : c.dir.x > 0 ? 1 : -1; };
const turnTo = (t, yaw) => t.face(yaw);
const pin = t => { if (!t.fixed) t.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); };
const unpin = t => { if (t.fixed) t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); };
const put = (w, t, at) => { t.body.setTranslation(at, true); const r = w.roomAt(at); if (r) t.room = r; };
const drop = (w, t) => { t.last = { ...t.pos }; w.remove(t); };
const within = (r, p, pad = 0.3) => ({ x: clamp(p.x, r.min.x + pad, r.max.x - pad), y: r.min.y, z: clamp(p.z, r.min.z + pad, r.max.z - pad) });
const floorAt = (w, p) => Math.max(0, ...[...w.rooms.values()].filter(r => p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z && r.min.y <= p.y + 0.1).map(r => r.min.y));
const passes = (w, a, b, at) => a === b || w.links.some(l => l.open && (l.a === a && l.b === b || l.a === b && l.b === a) && flat(l.at, at) < l.width / 2 + 0.6);
const span = t => { const c = Math.abs(Math.cos(t.yaw)), s = Math.abs(Math.sin(t.yaw)); return { x: t.half.x * c + t.half.z * s, y: t.half.y, z: t.half.x * s + t.half.z * c }; };
const boxes = (t, o) => { const a = span(t), b = span(o), p = t.pos, q = o.pos; return Math.abs(p.x - q.x) < a.x + b.x && Math.abs(p.y - q.y) < a.y + b.y && Math.abs(p.z - q.z) < a.z + b.z; };
const meets = (t, p, r = 0.25) => t.gap(nearest(t, p, 1.75)) < r;
const isIce = t => t.def.parts.some(p => p.role === 'ice_sheet');

export const wind = w => { const k = BREEZE[w.weather] ?? 1; return { x: 0.97 * k, y: 0, z: 0.24 * k, k }; };
export const iceAt = (w, at) => [...w.things.values()].find(t => !t.gone && isIce(t) && Math.abs(at.x - t.pos.x) < t.half.x && Math.abs(at.z - t.pos.z) < t.half.z);
export function crack(w, at, size, cause) { const l = iceAt(w, at); if (!l) return null; l.cracks = (l.cracks ?? 0) + 1; const e = w.emit('ice_cracks', { thing: l, at, cracks: l.cracks, loud: 0.8, cause }); (l.holes ??= []).push({ at: { x: at.x, y: l.pos.y + l.half.y, z: at.z }, size, cause: e }); return e; }
export function spawn(w, type, base, cause, room = w.roomAt(base)) { const t = w.add(type, base, { room: room.id }); t.cause = cause; w.emit('appears', { thing: t, cause }); return t; }

function start(w, t, kind, cause, more = {}) { if (t.moving) t.moving.done = true; t.moving = { t, kind, cause, age: 0, ...more }; (w.movers ??= []).push(t.moving); return t.moving; }
function finish(m) { m.done = true; if (m.t?.moving === m) { m.t.moving = null; m.t.act = undefined; } }

export const roams = t => !!t.def.beast && !t.def.keeps;
const shies = (w, t, e) => { const first = t.moving?.cause ?? w.events.findLast(q => q.thing === t && q.kind === 'cast_off'); return w.emit('shies', { thing: t, loud: 0.25, cause: first ?? e, also: first ? [e] : [] }); };
export function dodge(w, t, dir, cause, turn = 1.3) {
  if (t.gone || w.time - (t.dodged ?? -9) < 1) return cause; t.dodged = w.time; const rope = role(t, 'tether'), yaw = Math.atan2(dir.x, dir.z), room = a => { const d = along(a), to = { x: t.pos.x + d.x * 5, z: t.pos.z + d.z * 5 }; return flat(within(t.room, to), t.pos); };
  if (rope) w.breakPart(t, rope, { dir, cause, how: 'pulled' }); SHY[t.type](w, t, cause, { yaw: yaw + (room(yaw + turn) >= room(yaw - turn) ? turn : -turn), far: 5 }); return t.moving?.cause ?? cause;
}
export function singe(w, t, cause) {
  if (!roams(t)) { if (!t.flown) w.breakPart(t, t.parts.leash, { dir: { x: 0.5, y: 1, z: 0.5 }, cause, how: 'fire' }); return false; }
  t.quench(60); if (w.time - (t.singed ?? -9) < 3) return true; t.singed = w.time; const at = cause?.at ?? t.pos, away = flat(at, t.pos) > 0.05 ? { x: t.pos.x - at.x, z: t.pos.z - at.z } : along(t.yaw), e = w.emit('singed', { thing: t, loud: 0.4, cause }), skin = role(t, 'temper');
  if (skin) w.breakPart(t, skin, { dir: away, cause: e, how: 'fire' }); dodge(w, t, away, e, 0); return true;
}

function alight(w, p, at = null) { const t = p.aboard; if (t) t.rider = null; p.aboard = null; p.falling = false; if (at) p.pos = at; p.room = w.roomAt(p.pos) ?? p.room; p.leave(); }
function carry(w, t) { const p = t.rider; if (!p) return; if (p.dead || p.sinking) { p.aboard = null; p.falling = false; t.rider = null; return; } const s = t.def.seat; p.pos = { ...local(t, s), y: foot(t) + s.y }; p.room = w.roomAt(p.pos) ?? p.room; }
const indoors = (w, t) => w.people.filter(p => !p.dead && (p.trapped?.thing === t || p.using?.thing === t && t.def.posts?.[p.using.verb]?.inside));
function keepInside(w, t) { for (const p of indoors(w, t)) p.pos = { ...local(t, Object.values(t.def.posts).find(s => s.inside)), y: floorAt(w, t.pos) }; }

export function tumble(w, p, cause, thing = null, over = null) {
  const to = over?.at ?? { ...p.pos, y: floorAt(w, p.pos) }, up = Math.max(0, p.pos.y - to.y); alight(w, p);
  comeDown(w, p, to, { cause, ...(over && { dir: over.dir, edge: over.edge, on: over.on }), room: over?.room ?? w.roomAt(to) ?? p.room, land() { if (p.dead) return; const e = w.emit('thud', { at: p.pos, who: p, loud: 0.8, cause }), ice = up > 1.5 && crack(w, p.pos, 2, cause); if (up > 4.5) p.die('fell', cause, thing); else if (!ice) p.knock(2 + up * 3, e); } });
}

// Whom an eagle on its leash goes for, and where they end up when it hears a shot: nothing hits them while they stagger.
const DRIVES = 1.8;
export const prey = (w, t, at = q => q.pos) => w.people.filter(q => q.able && meets(t, { pos: at(q) }, 2.4)).sort((a, b) => flat(at(a), t.pos) - flat(at(b), t.pos))[0];
export function driven(w, t, e, p, at) { if (t.flown || t.gone || !hearing(w, e, t.room, t.pos) || prey(w, t, q => (q === p ? at : q.pos)) !== p) return null; const d = level({ x: at.x - t.pos.x, z: at.z - t.pos.z }); return { x: at.x + d.x * DRIVES, y: at.y, z: at.z + d.z * DRIVES }; }

export function shove(w, p, dir, far, cause, hard = false, by = null) {
  if (p.dead || p.falling || p.sinking || p.aboard) return null; const e = w.emit('staggers', { at: p.pos, who: p, loud: 0.4, cause, knocks: hard && cause?.kind !== 'wreck' });
  if (p.onStairs) { p.tumble(e); return e; } p.trapped = null; p.leave(); p.downCause = e; p.falling = p.staggering = true; (w.movers ??= []).push({ kind: 'stagger', p, dir: level(dir), left: far, speed: hard ? 5 : 2.6, hard, by, cause: e, age: 0 }); return e;
}

function plough(w, t, v, cause, m, stops = 0.5) {
  const s = Math.hypot(v.x, v.y, v.z), energy = 0.5 * t.def.mass * s * s, dir = level(v), inside = indoors(w, t); let wall = null; if (s < 0.3) return null; m.hit ??= new Set();
  for (const p of w.people) { if (p.dead || p.falling || p.sinking || inside.includes(p) || !meets(t, p)) continue; if (energy >= 350) p.hurt({ energy, how: 'crushed', thing: t, cause }); else if (s > 1) shove(w, p, dir, 1 + s * 0.4, cause, s > 4, t); }
  for (const o of w.things.values()) {
    if (o === t || o.gone || m.hit.has(o) || isIce(o) || o.def.size[1] < 0.25 || !boxes(t, o)) continue; m.hit.add(o); if (roams(o)) { dodge(w, o, dir, cause); continue; } const rope = role(o, 'tether');
    if (rope) { w.breakPart(o, rope, { dir, cause, how: 'impact' }); wall = o; continue; }
    w.impact(o, Math.min(energy * 0.5, 6000), cause); if (o.gone) continue;
    if (!o.fixed) { if (o.half.y > 0.4) w.topple(o, dir, cause); else w.push(o, { ...dir, y: 0.2 }, Math.min(4, s * 1.5), cause); } else if (o.def.mount === 'bolted' && o.def.mass < t.def.mass) w.topple(o, dir, cause);
    if (o.def.mass > t.def.mass * stops) wall = o;
  }
  return wall;
}

function wreck(w, m, v, hard) {
  const { t } = m, s = Math.hypot(v.x, v.y, v.z), e = w.emit('wreck', { thing: t, loud: Math.min(1.3, 0.4 + s * 0.15), cause: m.cause }), p = t.rider; finish(m); for (const q of indoors(w, t)) if (!q.trapped) q.knock(5, e); if (t.def.mount === 'floor') unpin(t);
  if (p) { alight(w, p, { ...p.pos, y: floorAt(w, p.pos) }); if (s > 2.5 && hard) p.die('cracked their head', e, t); else shove(w, p, v, 2.4, e, s > 3, t); } w.impact(t, 0.25 * t.def.mass * s * s, e); return e;
}

function slipsOut(w, m, dt) { const { t } = m, p = t.rider; if (!t.open || !p || p.pos.y - floorAt(w, p.pos) < 0.5 || (m.ajar = (m.ajar ?? 0) + dt) < (m.early ? 6 : 0.5)) return false; const door = t.def.tour.kind === 'rise' ? outOf(t, p) : null; tumble(w, p, w.emit('slips_out', { thing: t, who: p, loud: 0.6, cause: why(w, t, 'opened') }), t, door && { ...door, at: { ...door.at, y: floorAt(w, door.at) } }); return true; }

const TOURS = {
  loop: (r, m, k) => { const a = k * Math.PI * 2; return { x: 5 * m.side.x * Math.sin(a), y: 0, z: 4 * m.side.z * (1 - Math.cos(a)), heading: Math.atan2(5 * m.side.x * Math.cos(a), 4 * m.side.z * Math.sin(a)) }; },
  rise: (r, m, k) => ({ x: 0, y: r.height * Math.min(1, Math.sin(k * Math.PI) * 1.6), z: 0 }),
  wire: (r, m, k) => ({ x: 0, y: -r.drop * k, z: r.run * k })
};
const SIDES = { loop: [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => ({ x, z })) };

function clearWay(w, t, side) {
  const r = t.def.tour, home = t.pos, low = r.kind === 'wire' ? -t.def.seat.y : 0; for (let k = 0.08; k < 1; k += 0.05) { const o = TOURS[r.kind](r, { side }, k), at = { x: home.x + o.x, y: home.y - t.half.y - low + o.y + 0.6, z: home.z + o.z }, room = w.roomAt(at); if (!room || r.kind === 'loop' && room !== t.room) return false; if (r.kind !== 'rise' && w.near(at, r.kind === 'loop' ? 1.7 : 0.5, x => x !== t && !isIce(x) && !x.def.guards_drop).length) return false; } return true;
}

function embark(w, p, t) {
  if (t.moving || t.rider || t.jammed || t.torn || !t.fixed || t.def.flame && !t.lit || t.def.tour.kind !== 'wire' && !role(t, 'tether')) return false;
  const side = (SIDES[t.def.tour.kind] ?? [{ x: 1, z: 1 }]).find(s => clearWay(w, t, s)); if (!side) return false; p.path = []; p.aboard = t; p.falling = true; t.rider = p; start(w, t, 'tour', null, { home: { ...t.pos }, yaw: t.yaw, k: 0, rate: 1, side, early: t.open }); return true;
}

const hook = t => (t.hook ??= { x: t.pos.x + t.def.hung.swing, y: t.pos.y + t.half.y + t.def.hung.rope, z: t.pos.z });
const swingFrom = t => { const h = hook(t), dx = t.pos.x - h.x, dy = h.y - t.pos.y - t.half.y; return { rope: Math.hypot(dx, dy), angle: Math.atan2(dx, dy), spin: 0 }; };
const setSail = (w, t, e, more = {}) => { pin(t); const b = wind(w); return start(w, t, 'sail', e, { v: 0, heading: Math.atan2(b.x, b.z) + (t.helm ?? 0), ...more }); };
function cast(w, t, e) {
  const d = t.def; t.cause = e; if (d.hung) start(w, t, 'swing', e, swingFrom(t)); else if (d.drops_down) start(w, t, 'ladder', e, { from: t.pos.y, v: 0 }); else if (d.roams) start(w, t, 'roam', e, { home: { ...t.pos } }); else if (d.lifts) start(w, t, 'drift', e, { vy: 0 }); else if (d.sails && t.rider) t.unmoored = e; else if (d.sails && t.up > 0.95) setSail(w, t, e);
}

function lob(w, t, from, dir, cause) {
  const { rise, speed, energy, reach } = t.def.fires, off = p => wrap(Math.atan2(p.pos.x - from.x, p.pos.z - from.z) - Math.atan2(dir.x, dir.z)), mark = w.people.filter(p => !p.dead && Math.abs(off(p)) < 0.12 && flat(p.pos, from) < reach).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0], d = mark ? level({ x: mark.pos.x - from.x, z: mark.pos.z - from.z }) : dir, at = s => ({ x: from.x + d.x * s, y: from.y + rise * s - 4.9 * (s / speed) ** 2, z: from.z + d.z * s }), leg = 1.5;
  for (let s = 0; ; s += leg) { const a = at(s), b = at(s + leg), way = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, far = Math.hypot(way.x, way.y, way.z), hit = w.strike(a, way, energy, cause, { reach: far, skip: t }); cause.flew.from = { ...from }; if (hit.person || hit.thing || Math.hypot(hit.at.x - a.x, hit.at.y - a.y, hit.at.z - a.z) < far - 0.01) return hit; if (s > reach) return {}; }
}

function muzzle(w, t, cause) {
  if (t.gone) return; const f = t.def.fires, d = along(t.yaw), from = { ...local(t, { x: 0, z: t.half.z + 0.15 }), y: t.pos.y + t.half.y * 0.55 }, e = w.emit('gun_fires', { thing: t, loud: f.loud, cause }), hit = f.rise ? lob(w, t, from, d, e) : w.strike(from, { ...d, y: -0.03 }, f.energy, e, { reach: f.reach, skip: t, seek: 0.12 });
  if (hit.person?.dead?.event.cause === e) hit.person.dead.how = hit.person.dead.event.how = f.how; if (hit.at && f.energy > 2000) crack(w, hit.at, 2, e);
  if (f.recoil && !t.fixed) { if (!role(t, 'brake') && !t.rolling) w.roll(t); w.push(t, { x: -d.x, y: 0, z: -d.z }, f.recoil, e); }
}

function dazzle(w, t, cause, reach, far) { for (const p of w.people) if (p.able && p.room === t.room && flat(p.pos, t.pos) < reach && (p.using?.thing === t || p.sees(t.pos))) shove(w, p, { x: p.pos.x - t.pos.x, z: p.pos.z - t.pos.z }, far, cause, false, t); }
function summon(w, t, cause) {
  const under = { x: t.pos.x, y: floorAt(w, t.pos), z: t.pos.z + t.half.z + 0.15 }, near = w.people.filter(p => p.able && !p.fleeing && !p.job && p.room.outdoors && flat(p.pos, under) < 26 && Math.abs(p.pos.y - under.y) < 2).sort((a, b) => (b.traits.curious ?? 0.4) - (a.traits.curious ?? 0.4)).slice(0, 3);
  near.forEach((p, i) => { p.bring(w.emit('gathers', { at: p.pos, who: p, thing: t, cause }), t.room); p.goTo(within(t.room, { x: under.x + [0, -0.8, 0.8][i], z: under.z + [0, 0.5, 0.5][i] }), { why: cause, then: () => { p.freeze = 6; p.reaction = { kind: 'look_up', left: 6, at: { ...t.pos } }; } }); p.idle = 7; });
}

const loot = (w, m) => [...w.things.values()].filter(o => !o.gone && !o.fixed && !o.burning && !o.burned && o !== m.t && o.room.outdoors && o.def.mass > 5.5 && o.def.mass <= m.t.def.flies.lifts && flat(o.pos, m.t.pos) < 30).sort((a, b) => b.def.mass - a.def.mass)[0];
function letFall(w, m, cause) { const o = m.loot; m.loot = null; m.mode = 'off'; unpin(o); o.body.setLinvel({ x: 0, y: -0.5, z: 0 }, true); o.cause = w.emit('lets_go', { thing: o, loud: 0.1, cause }); }
function fly(w, t, to, v, dt) { const p = t.pos, d = Math.hypot(to.x - p.x, to.y - p.y, to.z - p.z); if (Math.hypot(to.x - p.x, to.z - p.z) > 0.2) turnTo(t, veer(t.yaw, Math.atan2(to.x - p.x, to.z - p.z), 3 * dt)); const k = Math.min(1, v * dt / (d || 1)); put(w, t, { x: p.x + (to.x - p.x) * k, y: p.y + (to.y - p.y) * k, z: p.z + (to.z - p.z) * k }); return d < 0.4; }

const LEFT_ALONE = new Set(['body', 'chime', 'step']);
const forage = (w, t, spurned) => [...w.things.values()].filter(o => o !== t && !o.gone && !spurned.has(o) && o.room === t.room && foot(o) < 1.6 && flat(o.pos, t.pos) < 18).flatMap(o => Object.values(o.parts).filter(p => !p.broken && !LEFT_ALONE.has(p.role) && !o.def.beast?.parts.includes(p.name) && t.def.roams.eats.includes(p.material)).map(part => ({ thing: o, part, far: flat(o.pos, t.pos) - (part.material === 'rope' ? 9 : 0) }))).sort((a, b) => a.far - b.far)[0];

const MOVES = {
  stagger(w, m, dt) {
    const p = m.p, stop = then => { m.done = true; p.falling = p.staggering = false; then?.(); }; if (p.dead || p.sinking) return stop(); const d = m.speed * dt, to = { x: p.pos.x + m.dir.x * d, y: p.pos.y, z: p.pos.z + m.dir.z * d }, chest = { ...to, y: to.y + 0.5 }, ahead = t => (t.pos.x - p.pos.x) * m.dir.x + (t.pos.z - p.pos.z) * m.dir.z > 0;
    const rail = w.near(chest, 0.3, t => t.def.guards_drop && t.fixed)[0]; if (rail && !rail.weak) return stop(() => p.knock(2, m.cause)); if (rail) m.rail = w.release(rail, m.cause);
    const next = w.roomAt({ ...to, y: to.y + 0.2 }); if (next && to.y - next.min.y > 1.5) return stop(() => tumble(w, p, m.rail ?? m.cause, null, { ...overEdge(p, m.dir, m.speed), dir: m.dir }));
    if (!next || !passes(w, p.room, next, to)) return stop(() => p.knock(m.hard ? 4 : 2, m.cause));
    const hit = w.near(chest, 0.22, t => t !== m.by && !t.def.guards_drop && !t.def.opening && !isIce(t) && t.def.size[1] > 0.2 && ahead(t))[0];
    if (hit) return stop(() => { if (hit.lit && hit.half.y < 0.45 && hit.def.mass > 50) p.die('burned', w.emit('falls_in', { thing: hit, who: p, loud: 0.6, cause: m.cause }), hit); else if (m.hard && hit.def.mass > 60 && !hit.def.soft) p.die('cracked their head', m.cause, hit); else p.knock(m.hard ? 5 : 2.5, m.cause); });
    p.pos = to; p.room = next; if ((m.left -= d) <= 0) stop(() => p.knock(m.hard || m.by?.def.round ? 4 : 1.2, m.cause));
  },

  tour(w, m, dt) {
    const { t } = m, r = t.def.tour, p = t.rider; if (!t.fixed) { finish(m); if (p) tumble(w, p, t.cause, t); return; }
    if (t.torn || t.def.flame && !t.lit) { const e = t.torn || why(w, t, 'flame_out', 'soaked'); if (t.def.lifts) return void start(w, t, 'drift', e, { vy: 0 }); finish(m); if (p) alight(w, p, { ...local(t, { x: 0, z: t.half.z + 0.5 }), y: floorAt(w, t.pos) }); return; }
    if (slipsOut(w, m, dt)) return; if (t.jammed) { if (!p) return; m.stranded ??= w.emit('stranded', { thing: t, who: p, loud: 0.6, cause: why(w, t, 'stuck') }); if ((m.stuck = (m.stuck ?? 0) + dt) > 50 && p.room.temp < -2) p.die('frozen', m.stranded, t); return carry(w, t); }
    if (r.kind === 'wire' && !role(t, 'brake') && !m.back) m.rate = Math.min(4, m.rate + dt * 1.1);
    if (r.kind === 'loop') { const d = along(t.yaw + (t.def.faces ?? 0)), q = { x: t.pos.x + d.x * 2.2, z: t.pos.z + d.z * 2.2 }; if ((m.wait ?? 0) < 4 && w.people.some(o => !o.dead && o !== p && flat(o.pos, q) < 1.6)) { m.wait = (m.wait ?? 0) + dt; return carry(w, t); } }
    m.k = clamp(m.k + dt / r.length * m.rate * (m.back ? -1.5 : 1), 0, 1); const o = TOURS[r.kind](r, m, m.k); put(w, t, { x: m.home.x + o.x, y: m.home.y + o.y, z: m.home.z + o.z }); if (o.heading !== undefined) turnTo(t, veer(t.yaw, m.k > 0.93 ? m.yaw : o.heading - (t.def.faces ?? 0), 1.8 * dt)); carry(w, t);
    if (m.back) { if (m.k <= 0) finish(m); return; } if (m.k < 1) return; const ground = { ...t.pos, y: floorAt(w, { ...t.pos, y: foot(t) }) };
    if (r.kind === 'wire') { if (p) { alight(w, p, ground); if (m.rate > 2) p.die('cracked their head', w.emit('slams', { thing: t, who: p, loud: 1, cause: why(w, t, 'brake_gone') }), t); } m.back = true; m.rate = 1; return; }
    if (t.unmoored) return void setSail(w, t, t.unmoored); finish(m); turnTo(t, m.yaw); if (p) alight(w, p, { ...local(t, { x: 0, z: t.half.z + 0.5 }), y: ground.y });
  },

  sail(w, m, dt) {
    const { t } = m, b = wind(w), faces = t.def.faces; m.v += (t.def.sails * b.k * (t.torn ? 0.3 : 1) - m.v) * Math.min(1, dt * 0.7); if (faces !== undefined) turnTo(t, veer(t.yaw + faces, m.heading, 1.4 * dt) - faces); else turnTo(t, t.yaw + 0.12 * dt);
    const d = faces !== undefined ? along(t.yaw + faces) : level(b), v = { x: d.x * m.v, y: 0, z: d.z * m.v }, p = t.pos, to = { x: p.x + v.x * dt, y: p.y, z: p.z + v.z * dt }, r = t.room, h = span(t), over = to.x - h.x < r.min.x && v.x < 0 || to.x + h.x > r.max.x && v.x > 0 || to.z - h.z < r.min.z && v.z < 0 || to.z + h.z > r.max.z && v.z > 0;
    if (over) return void wreck(w, m, v, to.z - h.z < r.min.z); t.body.setTranslation(to, true); carry(w, t); keepInside(w, t); if (plough(w, t, v, m.cause, m)) return void wreck(w, m, v, true); if (m.age > 45) { finish(m); if (t.rider) alight(w, t.rider); }
  },

  drift(w, m, dt) {
    const { t } = m, b = wind(w), p = t.pos, ground = floorAt(w, { ...p, y: foot(t) }), h = foot(t) - ground, held = !!role(t, 'tether'); if (t.lit && !t.torn && m.age > 26) { t.lit = false; m.cause = w.emit('burns_out', { thing: t, loud: 0.2, cause: m.cause }); }
    const hot = t.lit && !t.torn && !t.burning, want = hot ? t.def.lifts : t.torn ? -12 : -5.5, gain = (hot ? 1.2 : t.torn ? 6 : 1.3) * dt; m.vy += clamp(want - m.vy, -gain, gain); const k = held || h < 0.2 ? 0 : 1.1;
    put(w, t, { x: p.x + b.x * k * dt, y: Math.max(ground + t.half.y + 0.005, p.y + m.vy * dt), z: p.z + b.z * k * dt }); carry(w, t); if (slipsOut(w, m, dt)) return; if (h > 34 && !t.rider) { finish(m); return drop(w, t); }
    if (m.vy < 0 && h < 2) for (const o of w.people) if (!o.dead && o !== t.rider && flat(o.pos, t.pos) < 1) o.hurt({ energy: 0.5 * t.def.mass * m.vy * m.vy, how: 'crushed', thing: t, cause: m.cause });
    if (m.vy < 0 && h < 0.03) { const hard = -m.vy > 5, e = w.emit('lands', { thing: t, loud: hard ? 1 : 0.5, cause: m.cause, also: [t.torn || why(w, t, 'flame_out')].filter(x => x && x !== m.cause) }), q = t.rider; finish(m); if (hard) crack(w, t.pos, 2, e); if (q) { alight(w, q, { ...q.pos, y: ground }); if (hard) q.die('fell', e, t); else q.knock(4, e); } }
  },

  swing(w, m, dt) {
    const { t } = m, h = t.hook, was = { ...t.pos }; if (!t.fixed) return finish(m); if (t.pay > 0) { const d = Math.min(t.pay, 3.5 * dt); t.pay -= d; m.rope += d; } m.spin += (-G / m.rope * Math.sin(m.angle) - m.spin * 0.16) * dt; m.angle += m.spin * dt;
    const at = { x: h.x + Math.sin(m.angle) * m.rope, y: Math.max(floorAt(w, was) + t.half.y + 0.02, h.y - Math.cos(m.angle) * m.rope - t.half.y), z: was.z }; put(w, t, at); if (plough(w, t, { x: (at.x - was.x) / dt, y: (at.y - was.y) / dt, z: 0 }, m.cause, m)) m.spin *= -0.3; if (m.age > 3 && Math.abs(m.spin) < 0.04 && Math.abs(m.angle) < 0.03 || m.age > 40) finish(m);
  },
  lower(w, m, dt) { const { t } = m, d = Math.min(t.pay, 3.5 * dt), p = { ...t.pos }, y = Math.max(floorAt(w, p) + t.half.y + 0.02, p.y - d); if (!t.fixed) return finish(m); t.pay -= d; put(w, t, { ...p, y }); plough(w, t, { x: 0, y: -3.5, z: 0 }, m.cause, m); if (t.pay <= 1e-6 || y === p.y) { finish(m); w.emit('wreck', { thing: t, loud: 0.8, cause: m.cause }); } },
  ladder(w, m, dt) {
    const { t } = m, p = { ...t.pos }, end = m.from - t.def.drops_down; if (!t.fixed) return finish(m); m.v += G * dt; const y = Math.max(end, p.y - m.v * dt); t.body.setTranslation({ ...p, y }, true); plough(w, t, { x: 0, y: -m.v, z: 0 }, m.cause, m); if (y > end) return; finish(m); w.emit('ladder_down', { thing: t, loud: 1, cause: m.cause });
    const top = t.room, low = floorAt(w, { ...p, y: end - t.half.y + 0.2 }), below = [...w.rooms.values()].find(r => r !== top && r.min.y === low && r.outdoors && p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z); if (below && top.min.y > low) { t.way = w.link(top.id, below.id, within(top, { x: p.x, z: top.max.z }, 0.4)); t.way.end = { x: p.x, y: low, z: p.z + 0.6 }; (w.ladders ??= []).push(t); }
  },
  strike(w, m, dt) { const { t } = m; if (!t.fixed) return finish(m); if ((m.next = (m.next ?? 0.6) - dt) > 0) return; m.next = 1.3; const e = w.emit('cuckoo', { thing: t, loud: 0.9, cause: m.cause }); if (!m.n) summon(w, t, e); if ((m.n = (m.n ?? 0) + 1) >= 6) finish(m); },
  sink(w, m, dt) { const { t } = m, p = { ...t.pos }; m.v = Math.min(1.2, (m.v ?? 0) + 0.8 * dt); m.deep = (m.deep ?? 0) + m.v * dt; t.body.setTranslation({ ...p, y: p.y - m.v * dt }, true); carry(w, t); if (m.deep > t.half.y * 2 + 0.4) { finish(m); drop(w, t); } },

  creep(w, m, dt) {
    const { t } = m, lost = Object.values(t.parts).filter(p => p.role === 'track' && p.broken).map(p => (p.name.startsWith('left') ? 1 : -1)), s = (m.v = Math.min(t.def.creeps, (m.v ?? 0) + dt * 0.6)); if (lost.length > 1) { finish(m); return unpin(t); } if (lost.length) turnTo(t, t.yaw + lost[0] * 0.22 * dt);
    const d = along(t.yaw + (t.def.faces ?? 0)), v = { x: d.x * s, y: 0, z: d.z * s }, p = { ...t.pos }, to = { x: p.x + v.x * dt, y: p.y, z: p.z + v.z * dt }, nose = { x: to.x + d.x * t.half.x, y: 0.5, z: to.z + d.z * t.half.x }, next = w.roomAt(nose), from = w.roomAt({ ...p, y: 0.5 }) ?? t.room; if (!next || next !== from && !passes(w, from, next, nose)) return void wreck(w, m, v, true);
    for (const q of w.people) {
      const x = q.pos.x - p.x, z = q.pos.z - p.z, front = x * d.x + z * d.z, side = x * d.z - z * d.x; if (!q.able || q.pos.y > 1 || front < 0 || front > t.half.x + 2.4 || Math.abs(side) > t.half.z + 0.5 || q.dodged > w.time - 2.5) continue; q.dodged = w.time; if (q.drunk > 0.5) continue;
      if ((q.traits.nervous ?? 0.3) > 0.7) { q.leave(); q.fleeing = null; q.freeze = 5; q.reaction = { kind: 'startle', left: 5, at: p }; w.emit('rooted', { at: q.pos, who: q, thing: t, loud: 0.7, cause: m.cause }); } else { const k = (side >= 0 ? 1 : -1) * (t.half.z + 1.6 - Math.abs(side)); q.goTo(within(q.room, { x: q.pos.x + d.z * k, z: q.pos.z - d.x * k }), { run: true, why: m.cause }); }
    }
    put(w, t, to); if (plough(w, t, v, m.cause, m)) wreck(w, m, v, true);
  },

  roam(w, m, dt) {
    const { t } = m, d = t.def.roams, tied = !!role(t, 'tether'), p = { ...t.pos }, ground = floorAt(w, p); if (!t.fixed) return finish(m); if ((m.rest = (m.rest ?? 0) - dt) > 0) { t.act = 'rest'; return; } let to = null, v = d.speed; const rage = t.rage, b = m.bolt;
    if (b) {
      const run = along(b.yaw), off = Math.abs(wrap(b.yaw - t.yaw)), next = { x: p.x + run.x, z: p.z + run.z }, prey = w.people.filter(q => q.able && q.room === t.room && flat(q.pos, p) < 1.05 && (q.pos.x - p.x) * run.x + (q.pos.z - p.z) * run.z > 0).sort((x, y) => flat(x.pos, p) - flat(y.pos, p))[0];
      if (prey) { shove(w, prey, run, 3.4, w.emit('butts', { thing: t, who: prey, loud: 0.7, cause: m.cause }), true, t); m.bolt = null; m.rest = 1.8; return; }
      if (b.left <= 0 || (b.age += dt) > 4 || tied && flat(next, m.home) > 3.2 && flat(next, m.home) > flat(p, m.home)) m.bolt = null; else { to = next; v = off > 0.7 && !m.bend ? 0.6 : d.charge; b.left -= v * dt; if (off > 0.05 && !m.bend) turnTo(t, veer(t.yaw, b.yaw, 14 * dt)); }
    }
    if (rage && !to) { const prey = (rage.prey = rage.prey?.able && rage.prey.room === t.room ? rage.prey : w.people.filter(q => q.able && q.room === t.room && flat(q.pos, p) < 14).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0]); if (prey && (!tied || flat(prey.pos, m.home) < 3)) { to = prey.pos; v = d.charge; if (flat(to, p) < 1.05) { const e = w.emit('butts', { thing: t, who: prey, loud: 0.7, cause: rage.cause }); shove(w, prey, { x: to.x - p.x, z: to.z - p.z }, 3.4, e, true, t); rage.prey = null; m.rest = 1.8; if (--rage.left <= 0) t.rage = null; return; } } else t.rage = null; }
    if (!to && tied) { if (flat(p, m.home) < 0.3) { if (!t.rage || m.age > 15) finish(m); else t.act = undefined; return; } to = m.home; }
    if (!to) {
      if (m.age > 90) return finish(m); m.spurned ??= new Set(); if (!m.food || m.food.thing.gone || m.food.part.broken) { m.food = forage(w, t, m.spurned); m.after = 0; } const f = m.food; if (!f) return finish(m); to = f.thing.pos; if ((m.after += dt) > 16) { m.spurned.add(f.thing); m.food = null; return; }
      if (f.thing.gap({ ...p, y: clamp(p.y, foot(f.thing), f.thing.pos.y + f.thing.half.y) }) < 0.8) { t.act = 'eat'; if ((m.chew = (m.chew ?? 0) + dt) < 1.6) return; m.chew = 0; m.food = null; m.rest = 1; const e = w.emit('chews', { thing: t, part: f.part.name, what: f.thing.type, loud: 0.2, cause: m.cause }); return w.breakPart(f.thing, f.part, { dir: { x: 0.01, y: -1, z: 0 }, cause: e, how: 'eaten' }); }
    }
    t.act = v > 3 ? 'run' : 'walk'; m.bend = Math.max(0, (m.bend ?? 0) - dt); turnTo(t, veer(t.yaw, Math.atan2(to.x - p.x, to.z - p.z) + (m.bend > 0 ? 1.2 : 0), 5 * dt)); const f = along(t.yaw), at = within(t.room, { x: p.x + f.x * v * dt, z: p.z + f.z * v * dt }, 0.5), nose = { x: at.x + f.x * 0.7, y: ground + 0.5, z: at.z + f.z * 0.7 };
    if (!m.bend && w.near(nose, 0.12, o => o !== t && o !== m.food?.thing && !isIce(o) && o.def.size[1] > 0.3 && !o.def.opening).length) m.bend = 0.7; put(w, t, { x: at.x, y: ground + t.half.y + 0.005 + (v > 3 ? Math.abs(Math.sin(m.age * 11)) * 0.14 : 0), z: at.z });
  },

  hunt(w, m, dt) {
    const { t } = m, f = t.def.flies, p = { ...t.pos }; t.act = m.mode === 'off' ? 'leave' : m.blind ? 'blind' : m.loot ? 'carry' : 'fly'; if (m.mode === 'off') { const d = along(m.off ?? 2.16); fly(w, t, { x: p.x + d.x * 7, y: p.y + (m.off === undefined ? 5 : 7), z: p.z + d.z * 7 }, f.speed, dt); if (p.y > 24) { finish(m); drop(w, t); } return; }
    if (m.blind) { const d = level(m.heading), prey = w.people.find(q => q.able && flat(q.pos, p) < 0.9 && Math.abs(q.pos.y + 1.5 - p.y) < 1.2); fly(w, t, { x: p.x + d.x * 4, y: floorAt(w, p) + 1.7, z: p.z + d.z * 4 }, f.speed, dt); if (prey) shove(w, prey, d, 2.6, w.emit('mobs', { thing: t, who: prey, loud: 0.8, cause: m.cause }), true, t); if (prey || m.age > 3.5) m.mode = 'off'; return; }
    if (m.veer) { const d = along(m.veer.yaw); fly(w, t, { x: p.x + d.x * 4, y: Math.max(p.y, floorAt(w, p) + 3), z: p.z + d.z * 4 }, f.speed, dt); if ((m.veer.left -= f.speed * dt) <= 0) m.veer = null; return; }
    if (!m.loot) { m.want ??= loot(w, m) ?? spawn(w, 'marrow_bone', { x: p.x, y: Math.max(0.01, foot(t) - 0.2), z: p.z }, m.cause, t.room); if (m.want.gone) { m.want = null; return; } if (!fly(w, t, { ...m.want.pos, y: m.want.pos.y + m.want.half.y + t.half.y }, f.speed, dt)) return; m.loot = m.want; pin(m.loot); turnTo(m.loot, 0); m.cause = w.emit('snatches', { thing: m.loot, by: t, loud: 0.4, cause: m.cause }); m.held = 0; return; }
    if (!m.prey?.able || !m.prey.room.outdoors) m.prey = w.people.filter(q => q.able && q.room.outdoors && flat(q.pos, p) < 45).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0]; const q = m.prey, to = q ? { x: q.pos.x, y: floorAt(w, q.pos) + f.height, z: q.pos.z } : { x: m.home.x + Math.sin(m.age) * 4, y: m.home.y + f.height, z: m.home.z + Math.cos(m.age) * 4 }; fly(w, t, to, f.speed, dt);
    put(w, m.loot, { x: t.pos.x, y: foot(t) - m.loot.half.y - 0.02, z: t.pos.z }); m.held = q && flat(t.pos, q.pos) < 0.25 && Math.abs(t.pos.y - to.y) < 0.5 && !q.path.length ? m.held + dt : Math.max(0, m.held - dt); if (m.held > 3 || m.age > 45) letFall(w, m, m.cause);
  }
};

function bowl(w, dt) {
  for (const t of w.things.values()) {
    if (!t.def.round || t.gone || t.fixed || t.body.isSleeping()) continue; let v = t.body.linvel(), s = Math.hypot(v.x, v.z); if (s < 0.05) continue; if (t.def.round === 'x') { t.spun = (t.spun ?? 0) + v.z / t.half.y * dt; if (Math.abs(v.x) > 0.05) t.body.setLinvel({ x: v.x * 0.8, y: v.y, z: v.z }, true); } else t.spun = (t.spun ?? 0) + s * 0.5 * dt;
    if (t.curl && s > 0.6) { const c = Math.cos(t.curl * dt), n = Math.sin(t.curl * dt); v = { x: v.x * c + v.z * n, y: v.y, z: v.z * c - v.x * n }; t.body.setLinvel(v, true); }
    const r = w.roomAt(t.pos); if (r && passes(w, t.room, r, t.pos)) t.room = r; else { const b = within(t.room, t.pos, 0.05); t.body.setTranslation({ x: b.x, y: t.pos.y, z: b.z }, true); t.body.setLinvel({ x: -v.x * 0.2, y: 0, z: -v.z * 0.2 }, true); if (s > 1.5) w.emit('crash', { thing: t, loud: 0.5, cause: t.cause }); continue; }
    if (s < 1.5) continue; for (const p of w.people) { if (p.dead || p.falling || p.sinking || p.pos.y > t.pos.y + 0.5 || t.gap({ x: p.pos.x, y: t.pos.y, z: p.pos.z }) > 0.2) continue; const energy = 0.5 * t.def.mass * s * s; if (energy >= 350 || p.down > 0) { p.hurt({ energy, how: 'crushed', thing: t, cause: t.cause }); continue; } if (p.again(t, energy)) continue; const e = w.emit('swept', { thing: t, who: p, at: p.pos, loud: 0.6, cause: t.cause, knocks: true }); if (s > 4.2 && iceAt(w, p.pos)) p.die('cracked their head', e, t); else shove(w, p, v, 1.6, e, s > 3.5, t); }
  }
}

function thaw(w) {
  for (const l of w.things.values()) {
    if (l.gone || !isIce(l)) continue; const top = l.pos.y + l.half.y;
    for (const t of w.things.values()) { if (t === l || t.gone || t.moving?.kind === 'sink' || t.def.lifts && !t.torn || Math.abs(foot(t) - top) > 0.4 || iceAt(w, t.pos) !== l) continue; if (t.def.mass > 1500) crack(w, t.pos, 2, t.cause); if (t.def.mass < 60 || !l.holes?.length) continue; const near = l.holes.filter(h => flat(h.at, t.pos) < 2); if (near.reduce((s, h) => s + h.size, 0) >= 2) { pin(t); const e = w.emit('goes_under', { thing: t, loud: 0.9, cause: near.at(-1).cause }); start(w, t, 'sink', e); crack(w, t.pos, 2, e); } }
  }
}

function tipped(w) { for (const t of w.things.values()) { if (!t.def.keeps || t.flown || t.gone || t.fixed) continue; const q = t.body.rotation(), leash = t.parts.leash; if (1 - 2 * (q.x * q.x + q.z * q.z) < 0.75) { if (leash.broken) leash.broken = false; w.breakPart(t, leash, { dir: { x: 0.3, y: 1, z: 0.3 }, cause: t.cause, how: 'topple' }); } } }
function rungs(w) { for (const t of w.ladders ?? []) { if (t.way.open && (t.gone || !t.fixed)) t.way.open = false; for (const p of w.people) if (!p.dead && !p.falling && p.onStairs && p.path[0]?.link === t.way && (t.weak && p.pos.y > t.way.at.y - 0.4 && p.pos.y < t.way.at.y - 0.12 || !t.way.open)) { p.onStairs = false; tumble(w, p, w.emit('gives_way', { thing: t, who: p, loud: 0.6, cause: why(w, t, 'weaken', 'snap') }), t); } } }

export function stepOutside(w, dt) {
  const list = (w.movers ??= []); for (const m of list) { if (m.done) continue; if (m.t?.gone) { if (m.t.rider) tumble(w, m.t.rider, m.t.cause); finish(m); continue; } m.age += dt; MOVES[m.kind](w, m, dt); } if (list.some(m => m.done)) w.movers = w.movers.filter(m => !m.done);
  bowl(w, dt); rungs(w); if ((w.beat = (w.beat ?? 0) + 1) % 12 === 0) { thaw(w); tipped(w); }
}

const send = (w, t, d, v, cause, drag = 0.05) => { if (!t.rolling) w.roll(t); t.body.setLinearDamping(drag); t.body.setLinvel({ x: d.x * v, y: 0, z: d.z * v }, true); t.cause = cause; };
export const postAt = (t, verb) => { const s = t.def.posts?.[verb]; return s && !s.inside ? within(t.room, local(t, s)) : null; };

export function outside(w, p, u, dt) {
  const { thing: t, verb } = u, s = t.def.posts?.[verb]; if (verb === 'ride' && t.def.tour) { if (embark(w, p, t)) return false; p.leave(); return true; }
  if (s) { const at = postAt(t, verb); if (at && flat(at, p.pos) > 0.6 && !(p.reposted > w.time - 5)) { p.reposted = w.time; p.goUse(t, verb); return true; } p.yaw = t.yaw + s.yaw; }
  if (verb === 'curl' && u.t > 3 && !u.sent) { u.sent = true; if (!t.cause) send(w, t, level({ x: t.pos.x - p.pos.x, z: t.pos.z - p.pos.z }), 1.3, null, 1.2); }
  if (verb === 'fish') {
    p.pos = { ...local(t, s), y: t.room.min.y }; if (role(t, 'flue', false)?.broken && t.lit) { u.smoke = (u.smoke ?? 0) + dt; if (u.smoke > 1.5) u.cough ??= w.emit('coughs', { thing: t, who: p, loud: 0.5, cause: why(w, t, 'flue_gone') }); }
    if (t.jammed && (u.smoke > 3 || u.left < 0.05)) { trap(w, p, t, u.cough ?? why(w, t, 'stuck')); return true; } if (u.smoke > 4) { p.leave(); p.pos = within(t.room, local(t, { x: 0, z: t.half.z + 0.6 })); p.knock(5, u.cough); return true; }
  }
  if (verb === 'blow' && (u.puff = (u.puff ?? 2) - dt) <= 0) {
    u.puff = 5; const e = w.emit(t.sour ? 'honk' : 'toot', { thing: t, who: p, loud: t.sour ? 1.9 : 0.28, cause: t.sour ?? null }); if (t.sour) for (const g of w.things.values()) if (g.def.roams && !g.gone && g.fixed && flat(g.pos, t.pos) < 60) { g.rage = { cause: e, left: 2, prey: p }; const rope = role(g, 'tether'); if (rope) w.breakPart(g, rope, { dir: { x: 0.01, y: 0, z: 1 }, cause: e, how: 'pulled' }); else if (!g.moving) start(w, g, 'roam', e, { home: { ...g.pos } }); }
  }
  if (verb === 'shoot') {
    if (!role(t, 'shatter') || !role(t, 'pressure') || !role(t, 'charge')) { p.leave(); return true; } u.beat = (u.beat ?? 0) + dt; if (u.beat > 1.2 && !u.pulled) { u.pulled = true; w.emit('pull', { thing: t, who: p, loud: 0.2, cause: t.swung ?? null }); } if (u.beat < 2) return false; u.beat = -1.8; u.pulled = false; if (!t.swung) { w.emit('clay_hit', { thing: t, who: p, loud: 0.28 }); return false; }
    const d = along(t.yaw), e = w.emit('wild_shot', { thing: t, at: p.pos, who: p, loud: 1.6, cause: t.swung }), hit = w.strike({ x: p.pos.x + d.x * 0.6, y: p.pos.y + 1.3, z: p.pos.z + d.z * 0.6 }, { ...d, y: -0.02 }, 500, e, { reach: 45, skip: t, seek: 0.3 }).person; if (hit?.dead?.event.cause === e) hit.dead.how = hit.dead.event.how = 'shot by another guest'; p.leave(); p.freeze = 2; return true;
  }
  return undefined;
}

export function shutIn(w, p, t, c, dt) { const pipe = role(t, 'flue', false); if (!pipe) return; if (pipe.broken && t.lit) { if ((c.smoke = (c.smoke ?? 0) + dt) > 8) p.die('smoke', why(w, t, 'flue_gone'), t); } else if (!t.lit && p.room.temp < -2 && c.t > 55) p.die('frozen', c.cause, t); }

export function cords(w) {
  const out = []; for (const t of w.things.values()) {
    if (t.gone || !(t.def.hung || t.def.lifts || t.def.tour) || !t.fixed) continue; const p = t.pos, y = foot(t), r = t.def.tour;
    if (t.def.hung) { out.push([hook(t), { x: p.x, y: p.y + t.half.y, z: p.z }]); t.peg ??= { x: p.x - 3, y: floorAt(w, { ...p, y }) + 0.05, z: p.z + 0.4 }; if (role(t, 'tether')) out.push([t.peg, { x: p.x - t.half.x * 0.9, y: p.y - t.half.y * 0.4, z: p.z }]); }
    else if (r?.kind === 'wire') { const top = p.y + t.half.y; t.wire ??= [{ x: p.x, y: top + 0.18, z: p.z - 1.1 }, { x: p.x, y: 0, z: p.z + r.run * top / r.drop }]; out.push(t.wire); }
    else if (t.def.lifts) { t.peg ??= { x: p.x + 1.2, y: floorAt(w, { ...p, y }) + 0.05, z: p.z + 1.3 }; if (role(t, 'tether')) out.push([t.peg, { x: p.x + 0.52, y: y + 0.06, z: p.z + 0.72 }]); }
  } return out;
}

export const ROLES_OUTSIDE = {
  tether(w, t, p, c) { p.broken = true; const e = w.emit('cast_off', { thing: t, part: p.name, loud: 0.3, cause: c.cause }); cast(w, t, e); return e; },
  helm(w, t, p, c) { const k = hand(t, c) * 0.6, e = w.emit('turned', { thing: t, loud: 0.3, cause: c.cause }), m = t.moving; if (m?.kind === 'tour') setSail(w, t, w.emit('bolts', { thing: t, who: t.rider, loud: 0.7, cause: e }), { v: 3, heading: t.yaw + (t.def.faces ?? 0) + k * 1.6 }); else if (m?.kind === 'sail') m.heading += k; else { t.helm = (t.helm ?? 0) + k; turnTo(t, t.yaw + k); } return e; },
  skin(w, t, p, c) { p.broken = true; t.torn = w.emit('tear', { thing: t, part: p.name, loud: 0.4, cause: c.cause }); if (t.def.lifts && t.lit) w.after(1.2, () => t.lit && w.ignite(t, t.torn)); return t.torn; },
  boom(w, t, p, c) { p.broken = true; const e = w.emit('boom_swings', { thing: t, loud: 0.6, cause: c.cause }), q = t.rider; if (q) q.hurt({ energy: 420, how: 'struck', thing: t, cause: e }); for (const o of w.people) if (o !== q && !o.dead && meets(t, o, 1.2)) shove(w, o, { x: o.pos.x - t.pos.x, z: o.pos.z - t.pos.z }, 2.4, e, true, t); return e; },
  winch(w, t, p, c) { p.broken = true; if (!t.def.hung) { t.jammed = true; return w.emit('stuck', { thing: t, loud: 0.5, cause: c.cause }); } hook(t); t.pay = t.def.hung.run; const e = (t.cause = w.emit('runs_out', { thing: t, loud: 0.7, cause: c.cause })); if (t.moving?.kind !== 'swing' && t.fixed) start(w, t, 'lower', e); return e; },
  clutch(w, t, p, c) { p.broken = true; t.on = true; const e = (t.cause = w.emit('sets_off', { thing: t, loud: 0.9, cause: c.cause })); pin(t); start(w, t, 'creep', e); return e; },
  track(w, t, p, c) { p.broken = true; return w.emit('track_off', { thing: t, part: p.name, loud: 0.6, cause: c.cause }); },
  reed(w, t, p, c) { p.broken = true; t.sour = w.emit('honk', { thing: t, loud: 1, cause: c.cause }); return t.sour; },
  charge(w, t, p, c) { p.broken = true; const f = t.def.fires, e = w.emit('primed', { thing: t, loud: 0.3, cause: c.cause }); if (f.delay) w.after(f.delay, () => muzzle(w, t, e)); else muzzle(w, t, e); return e; },
  holdback(w, t, p, c) {
    p.broken = true; const s = t.def.sheds, side = p.name.startsWith('hotel') ? -1 : 1, { x, y, z } = t.pos, base = y - t.half.y, room = t.room, e = w.emit('sheds', { thing: t, part: p.name, loud: 1, cause: c.cause }); drop(w, t);
    s.rows.forEach((n, row) => { for (let i = 0; i < n; i++) { const l = spawn(w, s.type, { x, y: base + row * 0.37 + 0.01, z: z + (i - (n - 1) / 2) * 0.38 }, e, room), wedge = role(l, 'brake'); if (wedge) wedge.broken = wedge.away = true; send(w, l, { x: 0, z: side }, 3 + row * 0.7 + (side > 0 ? i : n - 1 - i) * 0.25, e); } }); return e;
  },
  hour(w, t, p, c) { p.broken = true; const e = w.emit('struck_thirteen', { thing: t, loud: 0.4, cause: c.cause }); start(w, t, 'strike', e); return e; },
  weight(w, t, p, c) { p.broken = p.away = true; const e = w.emit('snap', { thing: t, part: p.name, loud: 0.4, cause: c.cause }), o = spawn(w, t.def.hangs, { x: t.pos.x, y: foot(t), z: t.pos.z + t.half.z + 0.15 }, e, t.room); o.body.setLinvel({ x: 0, y: -0.5, z: 0 }, true); return e; },
  flue(w, t, p, c) { p.broken = true; return w.emit('flue_gone', { thing: t, part: p.name, loud: 0.6, cause: c.cause }); },
  temper(w, t, p, c) { if (c.cause?.kind !== 'shot' && w.time - (t.riled?.time ?? -9) < 5) return t.riled; const e = t.riled = w.emit('riled', { thing: t, loud: 0.5, cause: c.cause }); t.rage = { cause: e, left: 2 }; if (!t.moving && t.fixed) start(w, t, 'roam', e, { home: { ...t.pos } }); return e; },
  shutter(w, t, p, c) { p.broken = true; const e = w.emit('camera_flash', { thing: t, facing: w.people.find(q => q.able && q.using?.thing === t && q.using.verb === 'pose'), loud: 0.4, cause: c.cause }); if (role(t, 'flare')) dazzle(w, t, e, 6, 1.4); return e; },
  flare(w, t, p, c) { p.broken = true; const e = w.emit('flares_up', { thing: t, loud: 1, cause: c.cause }); w.embers.push({ at: { ...t.pos, y: t.pos.y + t.half.y * 0.8 }, r: 0.9, heat: 260, left: 4, cause: e }); dazzle(w, t, e, 8, 2.4); return e; },
  swivel(w, t, p, c) { turnTo(t, t.yaw + hand(t, c) * 0.35); t.swung = w.emit('turned', { thing: t, loud: 0.3, cause: c.cause }); return t.swung; },
  glide(w, t, p, c) {
    const d = level(c.dir), side = clamp(((c.cause?.at?.x ?? t.pos.x) - t.pos.x) / t.half.x, -1, 1), to = t.def.round === 'x' ? { x: 0, z: c.dir.z < 0 ? -1 : 1 } : level({ x: d.x - side * 0.9, z: d.z }), e = w.emit('sent_off', { thing: t, part: p.name, loud: 0.5, cause: c.cause }), wedge = role(t, 'brake'); if (wedge) wedge.broken = wedge.away = true; t.curl = p.name === t.def.curls ? hand(t, c) * 0.35 : 0; send(w, t, to, t.def.glides, e); return e;
  },
  rouse(w, t, p, c) {
    if (t.flown) return w.emit('ping', { thing: t, part: p.name, loud: 0.3, cause: c.cause }); if (p.name !== 'eagle') p.broken = true; const free = t.parts.leash.broken, blind = !t.parts.hood.broken; if (free) { t.flown = true; for (const n of ['eagle', 'hood']) Object.assign(t.parts[n], { broken: true, away: true }); } const e = (t.cause = w.emit('roused', { thing: t, part: p.name, loud: 0.7, cause: c.cause }));
    if (free) { const at = { x: t.pos.x, y: t.pos.y + t.half.y, z: t.pos.z }, b = spawn(w, t.def.keeps, at, e, t.room); start(w, b, 'hunt', e, { blind, heading: c.dir, home: at }); return e; }
    const q = prey(w, t); if (q) shove(w, q, { x: q.pos.x - t.pos.x, z: q.pos.z - t.pos.z }, DRIVES, w.emit('mobs', { thing: t, who: q, loud: 0.7, cause: e }), false, t); return e;
  },
  letgo(w, t, p, c) { p.broken = true; const e = w.emit('squawks', { thing: t, part: p.name, loud: 0.6, cause: c.cause }), m = t.moving; if (m?.loot) letFall(w, m, e); else if (m) m.mode = 'off'; return e; }
};

SHY.mountain_goat = (w, t, e, f) => { const s = shies(w, t, e), m = t.moving ?? start(w, t, 'roam', s, { home: { ...t.pos } }); Object.assign(m, { cause: s, rest: 0, food: null, age: 0, bolt: { yaw: f.yaw, left: f.far, age: 0 } }); };
SHY.eagle_perch = (w, t, e, f) => { if (!t.flown) ROLES_OUTSIDE.rouse(w, t, t.parts.eagle, { dir: along(f.yaw), cause: e, how: 'noise' }); };
SHY.golden_eagle = (w, t, e, f) => {
  const m = t.moving; if (!m || m.mode === 'off' || w.chain(e).some(q => q.by === t)) return;
  if (m.loot) { m.off = f.yaw; return letFall(w, m, w.emit('squawks', { thing: t, loud: 0.6, cause: m.cause, also: [e] })); }
  m.cause = shies(w, t, e); if (m.blind) m.heading = along(f.yaw); else m.veer = { yaw: f.yaw, left: f.far };
};
