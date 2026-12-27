import { barred } from './mishaps.js';
import { vacant } from './nav.js';

export const DANGER = new Set(['ignite', 'explosion', 'alarm', 'eruption', 'pressure_burst', 'slide', 'avalanche', 'guard_fires']);
const SPOOKS = new Set(['ping', 'tear', 'topple', 'bang', 'launch']);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mid = (r, p) => Math.hypot((r.min.x + r.max.x) / 2 - p.x, (r.min.z + r.max.z) / 2 - p.z);

export const sudden = e => e.loud >= 1.1;
export const spooky = e => !!e.thing?.def.startling && SPOOKS.has(e.kind);
export const soundly = p => !!p.sleepwalks || !!p.traits.deep && p.using?.verb === 'sleep' && !p.path?.length;
export const notices = (w, p, e, at) => !soundly(p) && (e.loud * 12 * (w.carry ?? 1) * (e.carries ?? 1) * (w.joins(p.room, e.room) ? 1 : e.room?.outdoors && p.pos.y > 3 ? 0.75 : 0.45) > flat(p.pos, at) && Math.abs(p.pos.y - at.y) < 6 || !!e.at && p.sees(at));
export const scares = (p, e, at) => (spooky(e) || sudden(e)) && (p.traits.nervous ?? 0.3) > 0.7 || DANGER.has(e.kind) && e.kind !== 'guard_fires' && flat(p.pos, at) < (e.kind === 'ignite' ? 7 : e.kind === 'avalanche' ? 99 : 12) && (e.kind !== 'ignite' || p.sees(at));

const APART = 0.5, ROOMY = 1.1, HOLDS_BACK = 0.5, PATIENCE = 0.85, EDGE = 0.5, RINGS = [{ x: 0, z: 0 }, ...[1, 2, 3, 4].flatMap(k => [...Array(6 * k).keys()].map(i => { const a = i / k, j = Math.floor(a), f = a - j, [x, z] = [0, 1].map(o => { const at = n => ROOMY * k * [Math.cos, Math.sin][o](n * Math.PI / 3); return at(j) + (at(j + 1) - at(j)) * f; }); return { x, z }; }))];
const open = new WeakMap();
// The scope asks too, so this neither reads nor leaves behind the grid that routes are cached on.
function places(w, r) {
  const known = open.get(r); if (known?.time === w.time && known.n === w.events.length) return known.list; const { grid, gridAt } = r, x = (r.min.x + r.max.x) / 2, z = (r.min.z + r.max.z) / 2; r.gridAt = -9;
  const list = RINGS.map(o => ({ x: x + o.x, y: r.min.y, z: z + o.z })).filter(at => at.x > r.min.x + EDGE && at.x < r.max.x - EDGE && at.z > r.min.z + EDGE && at.z < r.max.z - EDGE && vacant(w, r, at)); Object.assign(r, { grid, gridAt }); if (!list.length) list.push({ x, y: r.min.y, z }); open.set(r, { time: w.time, n: w.events.length, list }); return list;
}
export const pace = (p, dx, dz, dt) => {
  const f = p.fleeing; if (!f) return 1; const d = Math.hypot(dx, dz) || 1, x = dx / d, z = dz / d;
  f.after = p.slot || f.waited > PATIENCE ? [] : p.world.people.filter(o => { if (o === p || !o.fleeing || !o.able || !o.path.length || o.speed <= 0 || Math.abs(o.pos.y - p.pos.y) > 1 || flat(o.pos, p.pos) > APART || o.fleeing.after?.includes(p)) return false; const ox = Math.sin(o.yaw), oz = Math.cos(o.yaw); return ox * x + oz * z > 0.3 && (o.pos.x - p.pos.x) * (x + ox) + (o.pos.z - p.pos.z) * (z + oz) > 0; });
  if (!f.after.length) return 1; f.waited = (f.waited ?? 0) + dt; return HOLDS_BACK;
};

export function haven(w, p, from) {
  const shut = barred(w, p), rooms = w.links.filter(l => l.open && (l.a === p.room || l.b === p.room) && !w.puddles.some(q => q.flight === l && p.minds.has(q))).map(l => (l.a === p.room ? l.b : l.a)).filter(r => !w.puddles.some(q => q.burning && q.room === r) && !shut.has(r)), r = rooms.sort((a, b) => mid(b, from) - mid(a, from))[0] ?? p.room, away = Math.atan2(p.pos.x - from.x, p.pos.z - from.z);
  return { room: r, at: r === p.room ? { x: clamp(p.pos.x + Math.sin(away) * 6, r.min.x + 0.5, r.max.x - 0.5), y: r.min.y, z: clamp(p.pos.z + Math.cos(away) * 6, r.min.z + 0.5, r.max.z - 0.5) } : { ...places(w, r).at(Math.max(0, w.people.indexOf(p)) % places(w, r).length) } };
}
