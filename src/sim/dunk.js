import RAPIER from '@dimforge/rapier3d-compat';
import { soak } from './fields.js';
import { FLUIDS } from './materials.js';

export const BASINS = {
  bathtub: { x: 0.7, z: 0.27, off: 0, floor: 0.17, level: 0.45, rim: 0.54 }, hot_tub: { x: 1, z: 0.85, off: -0.04, floor: 0.1, level: 0.84, rim: 0.905 }, plunge_pool: { x: 1.2, z: 0.58, off: -0.115, floor: 0.1, level: 1.06, rim: 1.1 },
  stock_pot: { x: 0.14, z: 0.14, off: 0, floor: 0.02, level: 0.334, rim: 0.37 }, fondue_pot: { x: 0.07, z: 0.07, off: 0, floor: 0.13, level: 0.205, rim: 0.218 }, deep_fryer: { x: 0.21, z: 0.2, off: -0.03, floor: 0.58, level: 0.7, rim: 0.735 },
  mud_bath: { x: 0.63, z: 0.27, off: -0.075, floor: 0.6, level: 0.735, rim: 0.8 }, flotation_tank: { x: 0.85, z: 0.38, off: -0.02, floor: 0.22, level: 0.55, rim: 0.7, lid: 1.12 }
};
const HOLE = { x: 0.6, z: 0.6, off: 0, floor: -2, level: 0.22, rim: 0.25 }, BODY = 75;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); }, upright = yaw => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
const local = (o, p) => { const x = p.x - o.pos.x, z = p.z - o.pos.z, k = Math.cos(o.yaw), s = Math.sin(o.yaw); return { x: x * k - z * s, z: x * s + z * k }; }, placed = (o, x, z) => { const k = Math.cos(o.yaw), s = Math.sin(o.yaw); return { x: o.pos.x + x * k + z * s, z: o.pos.z - x * s + z * k }; };
const blend = (a, b, k) => { const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, q = { x: mix(a.x, b.x * s, k), y: mix(a.y, b.y * s, k), z: mix(a.z, b.z * s, k), w: mix(a.w, b.w * s, k) }, n = Math.hypot(q.x, q.y, q.z, q.w); return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n }; };
// Local points on the way in: straight over the rim, or round to the front where a lid covers the rest.
function lane(B, o, from, to, r) {
  if (!B.lid) return [from, to]; const z = o.half.z + r + 0.05, x = Math.abs(from.x) > o.half.x + r ? from.x : Math.sign(from.x || 1) * (o.half.x + r + 0.05); return from.z < o.half.z ? [from, { x, z: from.z }, { x, z }, { x: to.x, z }, to] : [from, { x: to.x, z }, to];
}
const length = pts => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.z - pts[i].z), 0);
function along(pts, k) { let d = k * length(pts), i = 1; for (; i < pts.length - 1; i++) { const n = length([pts[i - 1], pts[i]]); if (d <= n) break; d -= n; } const a = pts[i - 1], b = pts[i], f = Math.min(1, d / (length([a, b]) || 1)); return { x: mix(a.x, b.x, f), z: mix(a.z, b.z, f) }; }
const base = o => o.pos.y - o.half.y, filled = o => o.litres > o.def.holds.litres * 0.15, floats = t => t.def.mass < 4000 * t.half.x * t.half.y * t.half.z;

export function berth(t, o) {
  const B = BASINS[o.type], h = t.half; if (t.def.mass > 60 || h.y > 0.95 || o.shut || B.lid && B.rim + 0.08 + h.y * 2 > B.lid) return null;
  for (const q of [0, Math.PI / 2]) { const x = B.x - (q ? h.z : h.x), z = B.z - (q ? h.x : h.z); if (x >= 0 && z >= 0) return { yaw: o.yaw + q, x, z }; } return null;
}

export function basin(w, t, at) {
  return [...w.things.values()].find(o => { if (!BASINS[o.type] || o === t || o.gone || o.up < 0.9 || !berth(t, o)) return false; const q = local(o, at); return Math.abs(q.x) < o.half.x + 0.1 && Math.abs(q.z) < o.half.z + 0.1 && at.y > base(o) - 0.1 && at.y < o.pos.y + o.half.y + 1.1; }) ?? null;
}

export const shy = (t, o) => { const q = local(o, t.pos); return Math.hypot(Math.max(Math.abs(q.x) - o.half.x, 0), Math.max(Math.abs(q.z) - o.half.z, 0)) - Math.hypot(t.half.x, t.half.z); };

function hold(w, t, o) { w.settle(t); t.within = o; t.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); t.collider.setCollisionGroups(0); }
function free(w, t) { t.within = null; if (t.gone) return; t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); w.settle(t); }

function wet(w, t, o, e) {
  if (!filled(o)) return; const f = o.fluid, p = t.def.power; t.temp += (o.fluidTemp - t.temp) * 0.5; if (!f.puts_out) return;
  if (p?.watts > 0 && !t.cut && f.conducts > 0.5 && w.circuits.get(t.room.circuit).on) t.on = true; soak(w, t, 1, e);
}

// Water only runs over while the basin is nearly full, so dunking things again and again never empties it.
const spare = (o, kg) => o.litres > o.def.holds.litres * 0.8 ? Math.min(o.litres * 0.04, 0.4 + kg * 0.08) : 0;
function slop(w, o, from, e) {
  if (!e.over) return; const q = local(o, from), out = Math.abs(q.x) > o.half.x || Math.abs(q.z) > o.half.z, d = BASINS[o.type].lid ? { x: 0, z: 1 } : out ? q : local(o, { x: o.pos.x, z: o.pos.z + 1 });
  const k = 1 / Math.max(Math.abs(d.x) / o.half.x, Math.abs(d.z) / o.half.z) + Math.sqrt(e.over * 0.2) / 2 / Math.hypot(d.x, d.z), c = placed(o, d.x * k, d.z * k), r = o.room;
  o.litres -= e.over; w.pour(o.def.holds.fluid, e.over, { x: clamp(c.x, r.min.x + 0.2, r.max.x - 0.2), y: r.min.y, z: clamp(c.z, r.min.z + 0.2, r.max.z - 0.2) }, o.fluidTemp, e, r).basin = o;
}

const joined = (q, o) => { const c = local(o, q.at); return base(o) < q.at.y + 0.1 && Math.hypot(Math.max(Math.abs(c.x) - o.half.x, 0), Math.max(Math.abs(c.z) - o.half.z, 0)) < q.r; };
// Water that ran over and still touches its basin is one body of water with it, in both directions.
export function share(w) {
  for (const q of w.puddles) { const o = q.basin; if (!o || o.gone || !o.charged === !q.live || q.frozen || !filled(o) || FLUIDS[q.fluid].conducts <= 0.5 || !joined(q, o)) continue;
    if (o.charged) { q.live = o.charged; q.shock ??= w.emit('live_puddle', { at: q.at, room: q.room, puddle: q, by: o.charged, loud: 0.5, cause: o.charged.cause, also: [q.cause] }); }
    else { o.chargedTold ??= w.emit('live_bath', { thing: o, loud: 0.7, cause: q.shock }); o.charged = { cause: o.chargedTold }; }
  }
}

export function plunge(w, p, o, cause) {
  if (w.time - (p.sank ?? -9) < 6) return; p.sank = w.time; const ice = o.type === 'frozen_lake', at = { ...p.pos };
  slop(w, o, at, w.emit('dunked', { who: p, into: o, fluid: o.def.holds.fluid, basin: ice ? { ...HOLE, at } : BASINS[o.type], over: ice ? 0 : spare(o, BODY), at, room: o.room, loud: 0.2, cause }));
}

export function dunk(w, t, o, at, cause) {
  const B = BASINS[o.type], b = berth(t, o), q = local(o, at), x = clamp(q.x, -b.x, b.x), z = B.off + clamp(q.z - B.off, -b.z, b.z), h = t.half.y, low = B.floor + h, from = { ...t.pos }, was = t.body.rotation(), lie = upright(b.yaw), way = lane(B, o, local(o, from), { x, z }, Math.hypot(t.half.x, t.half.z)), T = 0.7 + length(way) * 0.2, dt = w.physics.timestep, key = {}; let u = 0, rest = null, e = null, next = 0; hold(w, t, o); t.dip = key;
  const move = () => {
    if (t.gone || t.dip !== key) return; if (o.gone || o.up < 0.9 || o.shut && u < 0.75) return free(w, t); u = Math.min(1, u + dt / T); const k = ease((u - 0.25) / 0.5), q = along(way, k), c = placed(o, q.x, q.z), clear = base(o) + B.rim + h + 0.08, top = B.lid ? clear : Math.max(from.y, clear), goal = base(o) + (filled(o) && floats(t) ? Math.max(low, B.level - h * 0.35) : low); rest = rest === null ? goal : mix(rest, goal, 0.05);
    t.body.setNextKinematicTranslation({ x: c.x, y: u < 0.75 ? mix(from.y, top, ease(u / 0.35)) : mix(top, rest, ease((u - 0.75) / 0.25)), z: c.z }); t.body.setNextKinematicRotation(blend(was, lie, k));
    if (u > 0.92 && !e) { t.cause = e = w.emit('dunked', { thing: t, into: o, fluid: filled(o) ? o.def.holds.fluid : null, basin: B, over: spare(o, t.def.mass), loud: 0.4, cause }); slop(w, o, from, e); } if (e && w.time >= next) { next = w.time + 0.5; wet(w, t, o, e); } w.after(0, move);
  }; move();
}

export function fish(w, t, to, then) {
  const o = t.within, B = BASINS[o.type], from = { ...t.pos }, x = to.x - o.pos.x, z = to.z - o.pos.z, n = Math.hypot(x, z) || 1, far = Math.hypot(o.half.x, o.half.z) + Math.hypot(t.half.x, t.half.z) + 0.1, c = B.lid ? placed(o, local(o, from).x, o.half.z + Math.hypot(t.half.x, t.half.z) + 0.1) : { x: o.pos.x + x / n * far, z: o.pos.z + z / n * far }, top = Math.max(from.y, base(o) + B.rim + t.half.y + 0.08), T = 0.5 + Math.hypot(c.x - from.x, c.z - from.z) * 0.2, dt = w.physics.timestep, key = {}; let u = 0; t.dip = key;
  const move = () => { if (t.gone || t.dip !== key) return; if (u >= 1 || o.gone) { free(w, t); return then(); } u = Math.min(1, u + dt / T); const k = ease((u - 0.4) / 0.6); t.body.setNextKinematicTranslation({ x: mix(from.x, c.x, k), y: mix(from.y, top, ease(u / 0.45)), z: mix(from.z, c.z, k) }); w.after(0, move); }; move();
}
