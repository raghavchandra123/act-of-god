import { MATERIALS, FLUIDS } from './materials.js';
import { flames } from './fields.js';
import { HOLD, ONLY, spent, trap, tucked, opener, spillHand } from './uses.js';
import { may, mayEat } from './habits-backrooms.js';
import { land as lands, looks, whenFed } from './mishaps.js';
import { feet } from './seats.js';

const TAU = Math.PI * 2, G = 9.81;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => ((a + Math.PI * 5) % TAU) - Math.PI;
const last = (w, t, ...kinds) => w.events.findLast(e => e.thing === t && kinds.includes(e.kind)) ?? t.cause;
const unit = (x, z) => { const n = Math.hypot(x, z) || 1; return { x: x / n, y: 0, z: z / n }; };
const facing = (t, turned = 0) => ({ x: Math.sin(t.yaw + turned), y: 0, z: Math.cos(t.yaw + turned) });
const part = (t, role) => Object.values(t.parts).find(p => p.role === role);
const metal = t => t.materials().some(m => m.conducts === 1);
export const animate = (w, run) => (w.motions ??= []).push(run);
const pose = (t, yaw, pitch = 0) => { const a = Math.sin(yaw / 2), b = Math.cos(yaw / 2), c = Math.sin(pitch / 2), d = Math.cos(pitch / 2); t.body.setRotation((t.turn = { x: b * c, y: a * d, z: -a * c, w: b * d }), true); };
const turn = (t, yaw) => { t.yaw = yaw; pose(t, yaw); };
const crack = (w, t, p, c, loud = 0.2) => { p.broken = true; return (p.cause = w.emit('snap', { thing: t, part: p.name, loud, cause: c.cause })); };
const dark = (w, r) => !r.outdoors && (!w.circuits.get(r.circuit).on || r.wasLit && !r.lamps);

export const takes = (w, p, t) => (t.gone || t.burning || !mayEat(p, t) ? [] : t.def.draws.filter(v => HOLD[v] && !(v in ONLY) && (v !== 'smoke' || p.traits.smoker) && !spent(t, v) && !p.sore(t, v) && may(w, p, t, v)));
export function visit(w, p, room, cause, wants = []) {
  const best = [...w.things.values()].filter(t => t.room === room && !t.def.spawned).flatMap(t => takes(w, p, t).map(v => ({ t, v, score: w.random() * (wants.includes(v) ? 6 : p.traits.likes?.includes(v) ? 3 : 1) }))).sort((a, b) => b.score - a.score)[0];
  const r = room, went = best ? p.goUse(best.t, best.v, { why: cause }) : p.goTo({ x: (r.min.x + r.max.x) / 2, y: r.min.y, z: (r.min.z + r.max.z) / 2 }, { why: cause }); if (went) p.bring(cause, room); p.idle = 6; return went;
}

export function embarrass(w, p, cause) {
  const crowded = r => w.people.filter(q => q !== p && !q.dead && q.room === r).length, away = r => Math.hypot((r.min.x + r.max.x) / 2 - p.pos.x, (r.min.y - p.pos.y) * 3, (r.min.z + r.max.z) / 2 - p.pos.z);
  for (const r of [...w.rooms.values()].filter(r => r !== p.room && !r.outdoors && (!p.allowed || p.allowed.has(r.id))).sort((a, b) => crowded(a) - crowded(b) || away(a) - away(b))) { const e = w.emit('slinks_off', { at: p.pos, who: p, to: r, cause }); if (visit(w, p, r, e)) return e; } return null;
}

export function hurl(w, p, dir, reach, cause, { skip = null, soft = false, then = null } = {}) {
  p.leave(); p.falling = true; const from = { ...p.pos }, floor = p.room.min.y, r = p.room; let gone = 0;
  const land = act => { p.falling = false; p.pos.y = floor; act(); then?.(); return false; };
  animate(w, dt => {
    if (p.dead) return false; gone = Math.min(reach, gone + 6.5 * dt); const k = gone / reach, x = from.x + dir.x * gone, z = from.z + dir.z * gone; if (x < r.min.x + 0.3 || x > r.max.x - 0.3 || z < r.min.z + 0.3 || z > r.max.z - 0.3) return land(() => p.knock(9, cause));
    p.pos = { x, y: floor + 0.9 * (1 - k) + 0.7 * Math.sin(k * Math.PI), z }; const hit = !soft && w.near({ x, y: p.pos.y + 0.7, z }, 0.3, o => o !== skip && o.def.mass > 40)[0];
    if (hit && hit.def.bathes) return land(() => lands(w, p, cause) || p.knock(7, cause)); if (hit) return land(() => { w.impact(hit, 900, cause); if (hit.lit || hit.burning) p.die('burned', cause, hit); else if (hit.def.soft) p.knock(5, cause); else p.die('cracked their head', cause, hit); });
    return k < 1 || land(() => p.knock(soft ? 2.5 : 7, cause));
  });
}

export function perform(w, t, cause) {
  const k = t.def.trick, p = w.people.find(q => !q.dead && q.using?.thing === t && q.using.verb === k.verb), bare = Object.values(t.parts).find(q => q.role === 'safety' && q.broken), e = w.emit('trick', { thing: t, who: p, loud: 0.6, cause: cause ?? bare?.cause, also: [bare?.cause] }); t.slid = { part: k.part, by: k.by };
  if (p && bare) p.die(k.how, e, t); else if (p) { p.reaction = { kind: 'startle', left: 1.2 }; if (!t.jammed) p.leave(); }
  w.after(4, () => { if (t.has('trip_cord')) t.slid = null; }); return e;
}
export const pinned = p => { const u = p.using, t = u?.thing, d = t?.def; return !!u && (!!t.jammed && (d.trick?.verb === u.verb || !!d.posts?.[u.verb]?.inside) || u.verb === 'ride' && !!d.bucks && !!t.runaway && p.world.powered(t) || tucked(p)); };

const bob = t => t.def.size[0] / 2 - 0.3;
function rig(w, t) { const r = t.room, side = (r.min.x + r.max.x) / 2 >= t.pos.x ? 1 : -1; t.side = side; if (side < 0) turn(t, Math.PI); t.pivot = { x: t.pos.x + side * (t.def.sways + bob(t)), y: r.max.y, z: t.pos.z }; t.eye = { x: bob(t), y: t.half.y - 0.13, z: 0 }; }
function sway(w, t, cause) {
  if (!t.pivot) rig(w, t); const p0 = { ...t.pos }, V = t.pivot, arm = t.side * bob(t), L = Math.hypot(V.x - p0.x - arm, V.y - p0.y), rate = Math.sqrt(G / L), hits = new Map(); let wide = t.def.sways, goal = wide, k = 0; t.collider.setSensor(true);
  animate(w, dt => {
    if (t.gone) return false; k += dt; goal *= 1 - dt / 150; wide += (goal - wide) * Math.min(1, dt * 4); const off = -t.side * wide * Math.cos(rate * k), v = t.side * wide * rate * Math.sin(rate * k), push = { x: Math.sign(v) || 1, y: 0, z: 0.02 }, E = 0.5 * t.def.mass * v * v;
    if (!t.fixed) { t.collider.setSensor(false); w.roll(t); t.body.setLinvel({ x: v, y: 0, z: 0 }, true); return false; } if (goal < 0.12) { t.collider.setSensor(false); return false; }
    t.body.setTranslation({ x: V.x + off - arm, y: V.y - Math.sqrt(L * L - off * off), z: V.z }, true); const q = { ...t.pos, x: V.x + off }; if (Math.abs(v) < 0.5) return true;
    for (const p of w.people) if (!p.dead && p.down <= 0 && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 0.55 && p.pos.y < q.y + 0.3 && p.pos.y > q.y - 2) p.hurt({ energy: E, how: 'struck', cause, thing: t });
    for (const o of w.things.values()) {
      if (o === t || o.gone || o.room !== t.room || (hits.get(o) ?? -9) > w.time - 1 || Math.abs(o.pos.x - q.x) > o.half.x + 0.28 || Math.abs(o.pos.y - q.y) > o.half.y + 0.28 || Math.abs(o.pos.z - q.z) > o.half.z + 0.28) continue; hits.set(o, w.time); w.impact(o, E, cause);
      if (o.gone || o.carrier) continue; if (o.fixed) { k = -k; goal *= 0.6; return true; } goal *= 1 - 0.4 * o.def.mass / (o.def.mass + t.def.mass); w.push(o, push, Math.min(4, Math.abs(v) * 1.5), cause, true); if (o.half.y > 0.45) w.topple(o, push, cause);
    } return true;
  });
}

function roam(w, t, cause) {
  const home = { x: t.pos.x, y: t.room.min.y + 0.05, z: t.pos.z }, wire = { a: home, b: { ...home }, left: 99, mains: true, cause }, r = t.room; let h = w.random() * TAU, stuck = 0, was = { ...t.pos }, laid = { ...t.pos }; t.roaming = true; w.wires.push(wire); w.roll(t);
  animate(w, dt => {
    if (t.gone || !w.powered(t)) { t.roaming = false; w.wires = w.wires.filter(q => q !== wire); if (!t.gone) t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); return false; }
    const p = t.pos, bare = Object.values(t.parts).some(q => q.role === 'loose' && q.broken), out = flat(p, home) > t.def.roams || p.x < r.min.x + 0.6 || p.x > r.max.x - 0.6 || p.z < r.min.z + 0.6 || p.z > r.max.z - 0.6;
    stuck = flat(p, was) < 0.3 * 0.95 * dt ? stuck + dt : 0; was = { ...p }; if (out) h = Math.atan2(home.x - p.x, home.z - p.z) + (w.random() - 0.5) * 0.6; else if (stuck > 0.4) { h += 1.6 + w.random() * 3; stuck = 0; } else h += (w.random() - 0.5) * 6 * dt + (bare ? 1.8 * dt : 0);
    t.yaw += wrap(h - t.yaw) * Math.min(1, dt * 5); pose(t, t.yaw); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true); t.body.setLinvel({ x: Math.sin(h) * 0.95, y: t.body.linvel().y, z: Math.cos(h) * 0.95 }, true); wire.b = { x: p.x, y: r.min.y + 0.08, z: p.z };
    for (const q of w.people) if (q.able && q.room === r && feet(q) && t.gap({ ...feet(q), y: q.pos.y + 0.3 }) < 0.2 && !(q.bumped > w.time - 4)) { q.bumped = w.time; q.trip(w.emit('trips', { at: q.pos, who: q, over: t, loud: 0.5, cause })); }
    if (t.litres > 0.3 && flat(p, laid) > 0.8) { laid = { ...p }; t.litres -= 0.3; w.pour(t.def.holds.fluid, 0.3, p, 20, cause, r); } return true;
  });
}

export function drift(w, t, dir, cause) {
  const e = w.release(t, cause, 'adrift'), r = t.room, n = Math.hypot(dir.x, dir.z) || 1, top = r.max.y - t.half.y - 0.12, floor = r.min.y + t.half.y + 0.02; let h = { x: dir.x / n, z: dir.z / n }, still = 0, was = { ...t.pos }; t.body.setGravityScale(0, true); t.body.lockRotations(true, true); t.body.setLinvel({ x: h.x * 0.9, y: 0, z: h.z * 0.9 }, true);
  animate(w, dt => {
    if (t.gone) return false; const p = t.pos, v = t.body.linvel(), lift = t.litres / t.def.holds.litres > 0.55, s = Math.hypot(v.x, v.z); if (s > 0.05) h = { x: v.x / s, z: v.z / s }; still = flat(p, was) < 0.05 * dt ? still + dt : 0; was = { ...p };
    if (!lift && p.y < floor + 0.06) { t.body.setGravityScale(1, true); t.body.lockRotations(false, true); return false; }
    if (still > 0.5) { const a = w.random() * TAU; h = { x: Math.sin(a), z: Math.cos(a) }; still = 0; } if (t.on) { const c = Math.cos(0.15 * dt), q = Math.sin(0.15 * dt); h = { x: h.x * c - h.z * q, z: h.x * q + h.z * c }; }
    const edge = Math.max(t.half.x, t.half.z) * 0.8; if (p.x < r.min.x + edge) h.x = Math.abs(h.x) + 0.05; if (p.x > r.max.x - edge) h.x = -Math.abs(h.x) - 0.05; if (p.z < r.min.z + edge) h.z = Math.abs(h.z) + 0.05; if (p.z > r.max.z - edge) h.z = -Math.abs(h.z) - 0.05;
    const pace = t.on ? 1 : clamp(s - s * 0.25 * dt, 0.3, 1.3); t.body.setLinvel({ x: h.x * pace, y: clamp(((lift ? top : floor) - p.y) * 0.8, -0.45, 0.35), z: h.z * pace }, true); t.yaw += wrap(Math.atan2(-h.z, h.x) - t.yaw) * Math.min(1, dt * 0.8); pose(t, t.yaw); return true;
  }); return e;
}

function flingAll(w, t, cause) {
  let k = 0, sent = 0, e = null; const list = t.def.flings; animate(w, dt => {
    if (t.gone || !w.powered(t)) return false; k += dt; turn(t, t.yaw + Math.min(k, 1.2) * 9 * dt); if (k < 1.2) return true; const p = t.pos, top = p.y + t.half.y;
    if (!e) { e = w.emit('flings', { thing: t, loud: 1, cause }); for (const o of w.near({ ...p, y: top + 0.05 }, t.half.x, o => o !== t && !o.fixed && Math.abs(o.pos.y - o.half.y - top) < 0.25)) { const d = unit(o.pos.x - p.x + (w.random() - 0.5) * 0.2, o.pos.z - p.z + 0.01); w.push(o, { x: d.x + d.z * 0.5, y: 0.25, z: d.z - d.x * 0.5 }, 5.5, e); } }
    while (sent < list.length && k > 1.2 + sent * 0.18) { const [, energy, sharp] = list[sent], a = sent * TAU / list.length + w.random() * 0.6; sent++; w.strike({ x: p.x + Math.sin(a) * (t.half.x + 0.05), y: top + 0.1, z: p.z + Math.cos(a) * (t.half.z + 0.05) }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, energy, e, { skip: t, sharp: !!sharp, seek: 0.5, reach: 9 }); }
    if (k < 4) return true; t.runaway = false; return false;
  });
}

function blab(w, t, cause) {
  if (t.said > w.time - 4) return; const ears = w.people.filter(p => p.able && !p.fleeing && p.room === t.room && flat(p.pos, t.pos) < 9); if (!ears.length) return; t.said = w.time;
  const sour = (a, b) => a.feelings.get(b) ?? 0, pair = ears.flatMap(a => ears.filter(b => b !== a).map(b => [a, b])).sort((x, y) => sour(...x) - sour(...y))[0]; if (!pair) { embarrass(w, ears[0], w.emit('blurts', { thing: t, who: ears[0], loud: 0.4, cause })); return; }
  const [a, b] = pair, e = w.emit('blurts', { thing: t, who: a, with: b, loud: 0.4, cause }); b.feelings.set(a, Math.min(sour(a, b), sour(b, a)) - 0.3); w.crowd.argue(b, a, e);
}

function flutter(w, t, cause) {
  const r = t.room; let to = null, sat = 0.4, told = 3; t.body.setGravityScale(0, true); t.body.lockRotations(true, true);
  const perch = () => { const tops = [...w.things.values()].filter(o => o !== t && !o.gone && o.room === r && o.half.y > 0.35 && o.pos.y + o.half.y < r.min.y + 3.2 && o.def.mount !== 'ceiling' && !o.lit && !o.burning), o = tops[Math.floor(w.random() * tops.length)]; return o ? { x: o.pos.x, y: o.pos.y + o.half.y + t.half.y, z: o.pos.z } : { x: r.min.x + 1 + w.random() * (r.max.x - r.min.x - 2), y: r.min.y + 2.4, z: r.min.z + 1 + w.random() * (r.max.z - r.min.z - 2) }; };
  animate(w, dt => {
    if (t.gone) return false; t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); if ((told -= dt) <= 0) { told = 8; blab(w, t, w.emit('squawk', { thing: t, loud: 0.5, cause })); } if (t.scared) { t.scared = false; to ??= perch(); }
    if (!to) { if ((sat -= dt) <= 0) to = perch(); return true; } const p = t.pos, far = flat(p, to), up = far > 0.8 ? Math.max(to.y, r.min.y + 2.1) : to.y, d = unit(to.x - p.x, to.z - p.z), step = Math.min(3.2 * dt, far);
    t.body.setTranslation({ x: p.x + d.x * step, y: p.y + clamp(up - p.y, -3 * dt, 3 * dt), z: p.z + d.z * step }, true); if (far > 0.1) { t.yaw += wrap(Math.atan2(d.x, d.z) - t.yaw) * Math.min(1, dt * 8); pose(t, t.yaw, -0.2 * Math.sin(w.time * 22)); }
    for (const q of w.people) if (q.able && !(q.ducked > w.time - 6) && flat(q.pos, p) < 0.6 && p.y - q.pos.y < 2.3) { q.ducked = w.time; q.reaction = { kind: 'startle', left: 1, at: { ...p } }; q.freeze = Math.max(q.freeze, 0.5); if (q.path.length) q.slip(0.4, cause, 1); }
    if (far < 0.05 && Math.abs(to.y - p.y) < 0.05) { to = null; sat = 3 + w.random() * 4; pose(t, t.yaw); } return true;
  });
}

function shootBall(w, from, dir, cause, how, more = {}) { const r = w.strike(from, dir, 420, cause, { reach: 20, ...more }), v = r.person; if (v?.dead?.event.cause === cause) v.dead.how = v.dead.event.how = how; return r; }

const loaded = t => Object.values(t.parts).find(p => p.role === 'trigger' && !p.broken);
export const pistols = (w, a, room = a.room, at = a.pos) => (a.role !== 'guest' ? null : [...w.things.values()].find(t => t.def.arms && t.open && !t.gone && t.room === room && flat(t.pos, at) < 16 && loaded(t)) ?? null);
export function duel(w, a, b, cause) {
  const t = pistols(w, a); if (!t) return false; b.leave(); b.idle = 7;
  return a.goTo({ ...t.pos, y: a.room.min.y }, { run: true, why: cause, then: () => {
    const gun = loaded(t); if (!gun || t.gone) return; gun.broken = true; const e = w.emit('takes_pistol', { thing: t, who: a, with: b, loud: 0.2, cause, also: [last(w, t, 'opened')] }); a.idle = 6;
    w.after(0.9, () => { if (!a.able || b.dead || b.room !== a.room) return; const d = unit(b.pos.x - a.pos.x, b.pos.z - a.pos.z); a.leave(); a.yaw = Math.atan2(d.x, d.z); a.reaction = { kind: 'aim', left: 2 }; a.freeze = 2; w.after(1, () => { if (!a.able) return; const o = unit(b.pos.x - a.pos.x, b.pos.z - a.pos.z), off = (w.random() - 0.5) * a.drunk * 0.8; shootBall(w, { x: a.pos.x + o.x * 0.5, y: a.pos.y + 1.3, z: a.pos.z + o.z * 0.5 }, { x: o.x + o.z * off, y: -0.02, z: o.z - o.x * off }, w.emit('pistol_fires', { at: a.pos, who: a, loud: 1.6, cause: e }), 'shot in a duel'); }); });
  } });
}

const inFront = (t, q, deep) => { const f = t.outward ?? t.yaw, dx = q.x - t.pos.x, dz = q.z - t.pos.z, z = dx * Math.sin(f) + dz * Math.cos(f), x = dx * Math.cos(f) - dz * Math.sin(f); return Math.abs(x) < t.half.x + 0.15 && z > 0 && z < t.half.z + deep; };
function turnover(w, t, cause) {
  if (t.turning) return null; if (t.jammed) return w.emit('stuck', { thing: t, loud: 0.4, cause }); t.outward ??= t.yaw; t.turning = true; t.ajar = null;
  const f = t.outward, floor = t.room.min.y, at = d => ({ x: t.pos.x + Math.sin(f) * d, y: floor, z: t.pos.z + Math.cos(f) * d }), out = t.holding, from = t.yaw, e = w.emit('turns_round', { thing: t, loud: 0.5, cause }), p = w.people.filter(q => q.able && q.room === t.room && !q.fleeing && inFront(t, q.pos, 1.2)).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos))[0]; let k = 0;
  if (p) { t.holding = p; trap(w, p, t, e); } else t.holding = null; if (!p && !out) t.ajar = w.time + 30;
  animate(w, dt => { if (t.gone) return false; k = Math.min(1, k + dt / 1.1); turn(t, from + Math.PI * k); if (p && !p.dead && p.trapped) p.pos = at((t.half.z + 0.45) * Math.cos(Math.PI * k)); if (k < 1) return true; t.turning = false; if (t.yaw > TAU - 0.1) turn(t, t.yaw - TAU); if (out && !out.dead) { out.trapped = null; out.state = 'idle'; out.pos = at(t.half.z + 0.6); w.emit('freed', { thing: t, who: out, by: opener(w, t), cause: e }); } return false; }); return e;
}
export function immured(w, p, dt) {
  const c = p.trapped, t = c.thing; if (!t.def.swallows) return false; c.t += dt; if (t.turning) return true; if ((c.knock -= dt) <= 0) { c.knock = 6; w.emit('banging', { thing: t, who: p, loud: 0.6, cause: c.cause }); }
  if (!t.jammed && c.t > 14) turnover(w, t, c.cause); else if (t.jammed && c.t > 40) { const cause = last(w, t, 'stuck'); t.holding = null; w.emit('no_air', { thing: t, who: p, cause }); p.die('suffocated', cause, t); p.dead.hidden = true; } return true;
}

function backOff(w, t, p, why) {
  if (p.dead || p.fleeing || p.job) return; if (!p.able) return void w.after(Math.max(p.down, 0.5) + 0.1, () => backOff(w, t, p, why)); const { min, max } = t.room, from = Math.atan2(p.pos.x - t.pos.x, p.pos.z - t.pos.z), inside = q => q.x > min.x + 0.4 && q.x < max.x - 0.4 && q.z > min.z + 0.4 && q.z < max.z - 0.4;
  for (const d of [4, 3]) for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const to = { x: t.pos.x + Math.sin(from + k * 0.5) * d, y: min.y, z: t.pos.z + Math.cos(from + k * 0.5) * d }; if (inside(to) && p.goTo(to, { run: true, why })) return; }
}
function discharge(w, t, cause) {
  const guard = part(t, 'safety'), strong = !!guard?.broken && t.charge > 0.6, at = { x: t.pos.x, y: t.pos.y + t.half.y * 0.8, z: t.pos.z }, reach = strong ? 2.6 : 1.4; t.charge = 0;
  const near = [...w.people.filter(p => !p.dead && p.room === t.room).map(p => ({ p, gap: Math.max(0, flat(p.pos, at) - 0.3) })), ...w.near(at, reach, o => o !== t && o.def.mass > 0.3 && metal(o)).map(o => ({ o, gap: o.gap(at) }))].filter(n => n.gap <= reach).sort((a, b) => a.gap - b.gap)[0], to = near?.p ? { ...near.p.pos, y: near.p.pos.y + 1.1 } : near?.o ? { ...near.o.pos } : at;
  const e = w.emit('arcs', { thing: t, at, to, loud: strong ? 1.2 : 0.4, cause: strong ? guard.cause : cause, also: [cause] }); w.embers.push({ at: to, r: 0.5, heat: 260, left: 0.4, spark: true, self: t, cause: e });
  if (near?.p && strong) near.p.electrocute(e); else if (near?.p?.able) { const p = near.p, hurt = w.emit('hurt', { thing: t, at: p.pos, who: p, how: 'shocked', loud: 0.6, cause: e }); if (p.using) spillHand(w, p, e); p.knock(3, hurt); p.wary = { at: { ...t.pos }, until: w.time + 45 }; looks(w, p, t); backOff(w, t, p, hurt); } else if (near?.o && strong) { const o = near.o; o.charged = { cause: w.emit('charged', { thing: o, cause: e }) }; w.after(18, () => { o.charged = null; }); } return e;
}

export function dropIn(w, p, t, why = p.goal?.why) { const e = w.emit('drops_in', { thing: t, who: p, loud: 0.7, cause: last(w, t, 'opened', 'gives_way'), also: [why] }); p.fall(e, t.def.pit.depth, { shaft: true }); return true; }
const above = (t, q) => Math.abs(q.x - t.pos.x) < t.half.x - 0.1 && Math.abs(q.z - t.pos.z) < t.half.z - 0.1;
function swallow(w, t) {
  for (const o of w.near(t.pos, t.half.x, o => !o.fixed && !o.sinks && above(t, o.pos) && o.pos.y - o.half.y < t.pos.y + 0.3)) { const e = last(w, t, 'opened', 'gives_way'); let v = 0, deep = 0; o.sinks = true; animate(w, dt => { if (o.gone) return false; v += 9.81 * dt; deep += v * dt; o.body.setTranslation({ x: o.pos.x, y: o.pos.y - v * dt, z: o.pos.z }, true); if (deep < t.def.pit.depth) return true; w.emit('thud', { at: o.pos, loud: 0.5, cause: e }); w.remove(o); return false; }); }
  for (const p of w.people) if (p.dead && !p.dead.hidden && p.room === t.room && above(t, p.pos)) p.dead.hidden = true;
}
const elsewhere = (p, t) => { const e = p.goal?.why; return !!e && e.thing !== t && !(e.at && flat(e.at, t.pos) < 1.5); };
export function underfoot(w, p) {
  for (const t of w.pits ?? []) {
    if (t.gone || t.room !== p.room || p.onStairs || p.aboard) continue; if (above(t, p.pos)) { if (!t.open) { t.open = true; w.emit('gives_way', { thing: t, loud: 0.8, who: p, cause: last(w, t, 'weaken') }); } return dropIn(w, p, t); } if (!t.open || !p.path.length) continue; const dx = Math.abs(p.pos.x - t.pos.x), dz = Math.abs(p.pos.z - t.pos.z), X = t.half.x, Z = t.half.z; if (dx > X + 0.4 || dz > Z + 0.4) continue;
    if (!p.goal?.run && !elsewhere(p, t) && !p.fleeing && p.drunk < 0.3 && (p.traits.clumsy ?? 0) < 0.5 && !dark(w, p.room) && p.round !== p.path.at(-1)) { p.round = p.path.at(-1); sidestep(p, t); }
  } return false;
}
function sidestep(p, t) {
  const X = t.half.x + 0.45, Z = t.half.z + 0.45, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: t.pos.x + a * X, y: p.pos.y, z: t.pos.z + b * Z })), outside = n => Math.abs(n.x - t.pos.x) > X - 0.05 || Math.abs(n.z - t.pos.z) > Z - 0.05, i = p.path.findIndex(outside); if (i < 0) { p.path = []; return; }
  const near = q => c.reduce((b, n, j) => (flat(n, q) < flat(c[b], q) ? j : b), 0), a = near(p.pos), b = near(p.path[i]), gap = (b - a + 4) % 4, way = gap === 0 ? [a] : gap === 2 ? [a, (a + (flat(c[(a + 1) % 4], p.path[i]) < flat(c[(a + 3) % 4], p.path[i]) ? 1 : 3)) % 4, b] : [a, b]; p.path = [...way.map(j => c[j]), ...p.path.slice(i)];
}

export function duringPublic(w, p, u, t, dt) {
  const d = t.def;
  if (d.trick?.verb === u.verb) {
    if (t.jammed) { u.left = Math.max(u.left, 2); if (!u.told) { u.told = true; u.knock = 6; w.emit('trapped', { thing: t, who: p, loud: 0.5, cause: last(w, t, 'stuck') }); } if ((u.knock -= dt) <= 0) { u.knock = 6; w.emit('banging', { thing: t, who: p, loud: 0.6, cause: last(w, t, 'stuck') }); } }
    if (u.t > d.trick.at && !u.done && t.has('trip_cord')) { u.done = true; perform(w, t, null); } return !p.using;
  }
  if (u.verb === 'consult' && u.t > 4 && !u.told) { u.told = true; const to = t.fate && w.rooms.get(t.fate.to); if (to && to !== p.room && w.powered(t)) { visit(w, p, to, w.emit('foretold', { thing: t, who: p, to, cause: t.fate.cause })); return true; } }
  if (u.verb === 'gamble' && d.rocks && t.jammed) { u.left = Math.max(u.left, 3); if (u.t > 3) u.rocked ??= w.emit('rocks', { thing: t, who: p, loud: 0.7, cause: last(w, t, 'stuck') }); if (u.t > 4.4 && !u.tipped) { u.tipped = true; w.topple(t, unit(p.pos.x - t.pos.x, p.pos.z - t.pos.z), u.rocked); } }
  if (u.verb === 'ride' && d.bucks) {
    const wild = t.runaway && w.powered(t), f = wild ? 11 : 2.6; t.buck = w.powered(t) ? { yaw: (wild ? 0.3 : 0.12) * Math.sin(u.t * f * 0.6), pitch: (wild ? 0.3 : 0.1) * Math.sin(u.t * f) } : null; if (!wild) return false; if ((u.wild = (u.wild ?? 0) + dt) < 1.4) return false;
    const e = w.emit('thrown', { thing: t, who: p, at: p.pos, loud: 0.8, cause: last(w, t, 'speed_up') }), padded = t.has('burst'); hurl(w, p, facing(t), padded ? 1.5 : 4.8, e, { skip: t, soft: padded, then: padded ? () => w.after(3.2, () => p.able && embarrass(w, p, e)) : null }); return true;
  }
  if (d.pit && t.open && ['open', 'carry'].includes(u.verb) && u.t > 1.5) return dropIn(w, p, t);
  if (u.verb === 'drink' && t.fluid?.chills && !t.has('valve') && u.t > 2) { p.die('frozen', last(w, t, 'leak'), t); return true; }
  return undefined;
}

export const PUBLIC_ROLES = {
  trip_cord(w, t, p, c) { const e = crack(w, t, p, c, 0.3); perform(w, t, e); return e; },
  safety: (w, t, p, c) => crack(w, t, p, c),
  sway(w, t, p, c) { p.broken = true; const e = w.emit('swings', { thing: t, loud: 0.5, cause: c.cause }); if (t.fixed) sway(w, t, e); return e; },
  gasbag(w, t, p, c) { p.broken = true; t.leak = t.litres / 6; t.leakCause = w.emit('leak', { thing: t, fluid: t.def.holds.fluid, loud: 0.4, cause: c.cause }); w.push(t, { x: c.dir.x, y: 0, z: c.dir.z }, 0.6, t.leakCause); return t.leakCause; },
  car(w, t, p, c) { p.broken = true; const e = w.emit('knocked_off', { thing: t, part: p.name, loud: 0.4, cause: c.cause }); w.strike({ ...t.pos, y: t.pos.y - t.half.y - 0.05 }, { x: 0, y: -1, z: 0 }, 120, e, { skip: t }); return e; },
  fortune(w, t, p, c) { const to = t.def.sends.filter(id => w.rooms.has(id) && id !== t.room.id), i = ((t.fate?.i ?? -1) + 1) % (to.length || 1), e = w.emit('turned', { thing: t, part: p.name, loud: 0.3, cause: c.cause }); if (!to.length) return e; t.fate = { i, to: to[i], cause: e }; if (w.powered(t)) { t.claimed = w.time + 12; w.after(0.8, () => { const near = w.people.filter(q => q.role === 'guest' && q.able && !q.fleeing && !q.goal?.why && q.room === t.room && flat(q.pos, t.pos) < 10 && q.using?.thing !== t).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos))[0]; if (near && t.fate.cause === e) near.goUse(t, 'consult', { why: w.emit('beckons', { thing: t, who: near, loud: 0.2, cause: e }) }); }); } return e; },
  summons(w, t, p, c) {
    const e = w.emit('gong', { thing: t, loud: 1.05, cause: c.cause }), room = w.rooms.get(t.def.summons) ?? t.room; if (t.called > w.time - 90) return e; t.called = w.time;
    for (const q of w.people) if (q.role === 'guest' && q.able && !q.fleeing) w.after(0.6 + w.random() * 2.4, () => { if (q.able && !q.fleeing) visit(w, q, room, w.emit('summoned', { at: q.pos, who: q, to: room, cause: e }), ['eat', 'drink', 'sit']); }); return e;
  },
  gossip(w, t, p, c) { t.scared = true; const e = w.emit('squawk', { thing: t, loud: 0.6, cause: c.cause }); blab(w, t, e); return e; },
  coop(w, t, p, c) {
    p.broken = true; t.open = true; const e = w.emit('opened', { thing: t, loud: 0.3, cause: c.cause }), bird = part(t, 'gossip'); if (bird.broken) return e; bird.broken = true;
    const b = w.add(t.def.frees, { x: t.pos.x, y: t.pos.y + t.half.y + 0.05, z: t.pos.z }, { room: t.room.id }); w.emit('appears', { thing: b, cause: e }); b.cause = w.emit('gets_loose', { thing: b, loud: 0.5, cause: e }); flutter(w, b, b.cause); return e;
  },
  jackpot(w, t, p, c) {
    return whenFed(w, t, p, c, cause => { const e = w.emit('jackpot', { thing: t, loud: 1.05, cause }); t.scattered = { r: 1.7, slip: 0.45, cause: e };
    w.people.filter(q => q.role === 'guest' && q.able && !q.fleeing && flat(q.pos, t.pos) < 20 && Math.abs(q.pos.y - t.pos.y) < 2.5).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos)).slice(0, 5).forEach((q, i) => w.after(0.7 + i * 0.3, () => { if (!q.able || q.fleeing) return; const f = w.emit('flocks', { at: q.pos, who: q, to: t.room, cause: e }), a = t.yaw + (i - 2) * 0.55; q.goTo({ x: t.pos.x + Math.sin(a) * 1.5, y: t.room.min.y, z: t.pos.z + Math.cos(a) * 1.5 }, { run: true, why: f }); q.idle = 7; q.bring(f, t.room); })); return e; });
  },
  pin(w, t, p, c) { p.broken = true; t.jammed = true; return w.emit('stuck', { thing: t, part: p.name, loud: 0.4, cause: c.cause }); },
  snag(w, t, p, c) { p.broken = true; const e = w.emit('sticks_up', { thing: t, part: p.name, loud: 0.2, cause: c.cause }); t.scattered = { r: 0.7, slip: 0.8, cause: e }; return e; },
  grate(w, t, p, c) { p.broken = true; t.open = true; if (!t.lit) return w.emit('opened', { thing: t, loud: 0.3, cause: c.cause }); const e = w.emit('embers', { thing: t, loud: 0.3, cause: c.cause }), f = facing(t); w.embers.push({ at: { x: t.pos.x + f.x * (t.half.z + 0.5), y: t.room.min.y + 0.12, z: t.pos.z + f.z * (t.half.z + 0.5) }, r: 0.7, heat: 210, left: 9, cause: e }); return e; },
  trigger(w, t, p, c) { p.broken = true; const e = w.emit('pistol_fires', { thing: t, loud: 1.6, cause: c.cause }), d = facing(t, p.name.startsWith('left') ? -Math.PI / 2 : Math.PI / 2); shootBall(w, { x: t.pos.x + d.x * (t.half.x + 0.05), y: t.pos.y + 0.05, z: t.pos.z + d.z * (t.half.x + 0.05) }, d, e, 'shot by accident', { skip: t, seek: 0.35 }); return e; },
  automaton(w, t, p, c) { if (!w.powered(t)) return w.emit('ping', { thing: t, part: p.name, loud: 0.3, cause: c.cause }); const e = w.emit('lunges', { thing: t, loud: 1.15, cause: c.cause }), jab = (t.jab = {}); let k = 0; animate(w, dt => { if (t.gone || t.jab !== jab) return false; k += dt; if (k > 1.6) { t.jab = t.buck = null; return false; } t.buck = { yaw: 0, pitch: k < 0.12 ? k / 0.12 * 0.33 : k < 1.1 ? 0.33 + 0.03 * Math.sin(k * 38) : 0.33 * (1.6 - k) / 0.5 }; return true; }); for (const q of w.people) if (q.able && q.room === t.room && t.gap(q.pos) < 1.3) { q.leave(); q.reaction = { kind: 'startle', left: 1.2, at: { ...t.pos } }; q.knock(2.5, e); } return e; },
  keg(w, t, p, c) { p.broken = true; const e = w.emit('bang', { thing: t, loud: 1.2, cause: c.cause }); w.explode({ ...t.pos }, 10, e); return e; },
  revolve: (w, t, p, c) => turnover(w, t, c.cause) ?? w.emit('ping', { thing: t, part: p.name, loud: 0.3, cause: c.cause }),
  arc(w, t, p, c) { const e = w.emit('ping', { thing: t, part: p.name, loud: 0.5, cause: c.cause }); if (t.charge > 0.2 && !t.parts[t.def.arcs].broken) discharge(w, t, e); return e; }
};

const FIXABLE = new Set(['safety', 'trip_cord', 'pin', 'vent', 'grate', 'snag']);
export function remedy(t) { for (const p of Object.values(t.parts)) if (FIXABLE.has(p.role)) { p.broken = false; if (p.role === 'snag') t.scattered = null; } if (t.def.pit || t.def.drops || t.def.tour || t.type === 'cable_car' || t.has('grate')) t.open = false; if (t.def.trick) t.slid = null; t.charge = 0; }

function chill(w, q, dt) {
  const cold = FLUIDS[q.fluid].chills; q.litres -= dt * (0.15 + q.litres * 0.06); q.r = Math.min(5, Math.sqrt(Math.max(q.litres, 0) * 0.2)); q.room.air.steam += dt * Math.min(q.litres, 10) * 0.25;
  for (const o of w.puddles) if (o !== q && o.room === q.room && !o.frozen && FLUIDS[o.fluid].freeze > -200 && flat(o.at, q.at) < o.r + q.r) { o.frozen = true; o.burning = null; o.temp = -40; o.cause = w.emit('froze', { at: o.at, room: o.room, puddle: o, cause: q.cause, also: [o.cause] }); }
  for (const t of w.things.values()) {
    if (t.gone || t.room !== q.room || t.def.bathes || t.def.holds?.fluid === q.fluid || flat(t.pos, q.at) > q.r + Math.min(t.half.x, t.half.z) || t.pos.y - t.half.y > q.at.y + 0.1) continue; t.quench(cold * 0.4); if (t.burning) { t.burning = null; w.emit('fire_out', { thing: t, cause: q.cause }); }
    if (t.frosted) continue; t.frosted = w.emit('frosted', { thing: t, loud: 0.2, cause: q.cause }); w.after(1.6, () => { const p = Object.values(t.parts).find(p => p.role === 'support' && !p.broken && MATERIALS[p.material].loud >= 0.6); if (p && !t.gone) w.breakPart(t, p, { dir: { x: t.pos.x - q.at.x || 0.01, y: 0, z: t.pos.z - q.at.z }, cause: t.frosted, how: 'frost' }); });
  }
  for (const p of w.people) { if (p.dead || p.room !== q.room || flat(p.pos, q.at) > q.r) continue; p.cold = (p.cold ?? 0) + dt * 1.6; if (p.down > 0 && p.cold > 5) p.die('frozen', q.cause); else if (p.able && p.cold > 2) { p.cold = 0; p.knock(2, w.emit('hurt', { at: p.pos, who: p, how: 'frostbite', loud: 0.5, cause: q.cause })); w.after(2.1, () => p.able && p.flee(q.at, q.cause)); } }
}

function fumes(w, dt) {
  for (const r of w.rooms.values()) { const thick = r.air.monoxide / r.volume; for (const p of w.people) { if (p.room !== r || p.dead) continue; if (thick < 0.012) { p.fumes = Math.max(0, (p.fumes ?? 0) - dt * 0.7); continue; } p.fumes = (p.fumes ?? 0) + dt * Math.min(thick / 0.03, 1); if (p.fumes < 13) continue; const cause = w.events.findLast(e => e.kind === 'leak' && e.fluid === 'monoxide'); if (p.fumes > 50) p.die('put to sleep', cause); else if (p.able) p.doze(cause); } }
}

function habits(w, dt) {
  for (const r of w.rooms.values()) r.wasLit ||= r.lamps > 0;
  for (const q of w.puddles) if (FLUIDS[q.fluid].chills) chill(w, q, dt); for (const p of w.people) if (p.cold) p.cold = Math.max(0, p.cold - dt * 0.6); fumes(w, dt); w.pits = [...w.things.values()].filter(t => t.def.pit && !t.gone && (t.open || t.weak));
  for (const t of w.things.values()) {
    if (t.gone) continue; const d = t.def; if (t.fluid?.chills) t.fluidTemp = t.fluid.chills;
    if (d.sways && !t.pivot) rig(w, t);
    if (d.roams && !t.roaming && w.powered(t)) roam(w, t, last(w, t, 'switched_on'));
    if (d.flings && t.runaway && w.powered(t) && !t.flung) { t.flung = true; flingAll(w, t, last(w, t, 'speed_up')); }
    if (d.pit) { t.slid = t.open ? d.pit : null; if (t.open) swallow(w, t); }
    if (t.buck && !t.jab && !d.bucks.shut && !w.people.some(p => p.using?.thing === t && p.using.verb === 'ride')) t.buck = null;
    if (d.floats) {
      if (t.on && t.fixed && (t.strained = (t.strained ?? 0) + dt) > 6) w.breakPart(t, part(t, 'support'), { dir: { x: Math.cos(t.yaw), y: 0, z: -Math.sin(t.yaw) }, cause: last(w, t, 'switched_on'), how: 'strain' });
      const f = t.litres > 3 && (t.burning ? { cause: t.burning.cause } : flames(w).find(f => f.self !== t && t.gap(f.at) <= f.r + (t.leak > 0 ? 1.4 : 0.2))); if (f) { const at = { ...t.pos }, e = w.emit('ignite', { thing: t, loud: 0.6, cause: f.cause ?? t.leakCause ?? t.cause, also: [t.leakCause, t.cause] }); t.last = at; w.explode(at, 20 + t.litres * 0.7, e); w.remove(t); continue; }
    }
    if (t.ajar > w.time && !t.jammed && !t.turning) { t.peeked = w.people.some(p => p.able && p.room === t.room && !p.path.length && inFront(t, p.pos, 1.6)) ? (t.peeked ?? 0) + dt : 0; if (t.peeked > 0.6) turnover(w, t, last(w, t, 'turns_round')); }
    if (d.arcs && t.on && !t.parts[d.arcs].broken && (t.charge = (t.charge ?? 0) + dt / (part(t, 'safety')?.broken ? 9 : 4.5)) >= 1) discharge(w, t, last(w, t, 'switched_on'));
  }
}

export function stepPublic(w, dt) { if (w.motions?.length) { const now = w.motions; w.motions = []; const kept = now.filter(run => run(dt) !== false); w.motions = [...kept, ...w.motions]; } if (w.ticks % 6 === 0) habits(w, dt * 6); }
