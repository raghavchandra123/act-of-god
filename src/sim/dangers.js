import RAPIER from '@dimforge/rapier3d-compat';
import { FLUIDS, MATERIALS, ROLLS } from './materials.js';
import { THINGS } from './things.js';
import { flames } from './fields.js';
import { landing, STEP as STRIDE } from './landing.js';
import { fed, headfall, headOf, leansNext, RAIL_REACH, snatches, waiting } from './mishaps.js';
import { swings as tilts } from './roles.js';
import { bites, cloth, inside as lodged } from './uses.js';
import { HANDS_OFF as AWAY } from './person.js';
import { coveredBy, mayEat } from './habits-backrooms.js';
import { driven, iceAt, postAt, wind } from './habits-outside.js';
import { patch, lands } from './falls.js';
import { abed, aboard, body, feet, seatOf, spotOn, wired } from './seats.js';
import { DOOR, keeps, yields } from './world.js';
import { SPILLS } from './upsets.js';
import { heldBy, start } from './arms.js';

export const EYE = { x: 0, y: 10.3, z: 103 }, SOON = 3, NOW = 5;
const CLIMB = 3, G = 9.81, BODY = 0.25, HEAD = 1.6, CHEST = 1.2, LAG = 0.2, CRUSHES = 350, PIERCES = 90, KILLING_DROP = 4.5, CHARGES = 9, SPARKS = 0.12, STEP = 0.25, FUSE = 1.4, FORESEES = 8;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), level = (x, z) => { const n = Math.hypot(x, z) || 1; return { x: x / n, z: z / n }; };
const along = yaw => ({ x: Math.sin(yaw), z: Math.cos(yaw) }), aside = d => ({ x: d.z, z: -d.x }), dot = (a, b) => a.x * b.x + a.z * b.z, off = (p, d, s) => ({ x: p.x + d.x * s, y: p.y, z: p.z + d.z * s });
const whole = (t, role) => Object.values(t.parts).find(p => p.role === role && !p.broken), broken = (t, role) => Object.values(t.parts).find(p => p.role === role && p.broken);
export const limit = t => (t.def.sharp ? PIERCES / Math.max(1, 36 / t.def.mass) : CRUSHES);

function box(t) {
  const q = t.turn, h = t.half; if (!q) return { X: { x: 1, z: 0 }, Z: { x: 0, z: 1 }, x: h.x, y: h.y, z: h.z };
  if (t.up > 0.98) { const a = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.x * q.x + q.y * q.y)); return { X: { x: Math.cos(a), z: -Math.sin(a) }, Z: along(a), x: h.x, y: h.y, z: h.z }; }
  const { x, y, z, w } = q, size = (a, b, c) => Math.abs(a) * h.x + Math.abs(b) * h.y + Math.abs(c) * h.z; return { X: { x: 1, z: 0 }, Z: { x: 0, z: 1 }, x: size(1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)), y: size(2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)), z: size(2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)) };
}
const X = { x: 1, z: 0 }, Z = { x: 0, z: 1 }, reach = (b, d) => Math.abs(dot(b.X, d)) * b.x + Math.abs(dot(b.Z, d)) * b.z;

export function floorUnder(w, p) { let y = -Infinity; for (const r of w.rooms.values()) if (p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z && r.min.y <= p.y + 0.1 && r.min.y > y) y = r.min.y; return y; }

const area = (at, u, hu, v, hv) => { const long = hu > hv ? u : v, more = Math.abs(hu - hv); return { spot: { x: at.x, y: 0, z: at.z }, r: Math.min(hu, hv), span: { x: long.x * more, z: long.z * more } }; };
const lane = (from, d, a, b, half) => area(off(from, d, (a + b) / 2), d, (b - a) / 2, aside(d), half), round = (at, r) => ({ spot: { x: at.x, y: 0, z: at.z }, r, span: { x: 0, z: 0 } });

class Look {
  constructor(w, eye) {
    this.w = w; this.eye = eye; this.out = []; this.fires = flames(w); this.users = new Map(); this.asks = new Map(); this.byRoom = new Map(); const asks = (t, v) => { if (t && v) this.asks.set(t, (this.asks.get(t) ?? new Set()).add(v)); }; for (const p of w.people) { if (p.dead) continue; const u = lodged(p); if (u) this.users.set(u.thing, [...(this.users.get(u.thing) ?? []), p]); asks(u?.thing, u?.verb); asks(p.goal?.use, p.goal?.verb); }
    for (const t of w.things.values()) if (!t.gone) { const l = this.byRoom.get(t.room); if (l) l.push(t); else this.byRoom.set(t.room, [t]); }
  }
  in(room) { return this.byRoom.get(room) ?? []; }
  dir(t) { return level(t.pos.x - this.eye.x, t.pos.z - this.eye.z); }
  free(t, from, d, far, crushes) { const hit = this.w.physics.castRay(new RAPIER.Ray(from, { x: d.x, y: d.y ?? 0, z: d.z }), far, true, undefined, undefined, t.collider, undefined, crushes && (c => { const o = this.w.byCollider.get(c.handle); return !(o && yields(o, t)); })); return hit ? hit.timeOfImpact : far; }

  place(t, p, kind, where, wait, more = {}) {
    if (!(where.r >= STEP)) return; const y = floorUnder(this.w, { x: where.spot.x, y: more.y ?? t?.pos.y ?? 0, z: where.spot.z }); if (!Number.isFinite(y)) return;
    this.out.push({ thing: t, part: p?.name ?? null, kind, ...where, spot: { ...where.spot, y }, room: this.w.roomAt({ x: where.spot.x, y: y + 0.1, z: where.spot.z }), live: more.live ?? wait <= SOON, wait: Math.max(0, wait), use: null, verbs: null, remote: !!more.remote, tips: !!more.tips, mild: !!more.mild, walks: !!more.walks, ...(more.floor ? { floor: true } : {}), ...(more.seeks ? { seeks: more.seeks } : {}), ...(more.rolls ? { rolls: more.rolls } : {}), ...(more.seen ? { seen: true } : {}), ...(more.moves ? { moves: more.moves } : {}), ...(more.reaches ? { reaches: more.reaches } : {}), ...(more.aim ? { aim: more.aim } : {}), ...(more.nearest ? { nearest: more.nearest } : {}), ...(more.rail ? { rail: more.rail } : {}), ...(more.grows ? { grows: more.grows } : {}) });
  }

  use(t, kind, verbs, p, { armed = false, ready = true, wait = 1, by = t, allergy = null, next = false, after = 0, mild = false, remote = false, wet = false, taken = false } = {}) {
    const mine = verbs.filter(v => t.def.draws.includes(v) || this.asks.get(t)?.has(v)); if (!mine.length || !p && !armed) return; const user = this.users.get(t)?.find(q => mine.includes(lodged(q).verb) && (!allergy || q.traits.allergy === allergy)), at = user?.pos ?? stand(t, mine[0]), under = floorUnder(this.w, { x: at.x, y: t.pos.y, z: at.z }), y = user && user.pos.y - under > 1 ? user.pos.y : under; if (!Number.isFinite(y)) return;
    this.out.push({ thing: by, part: p?.name ?? null, kind, spot: { x: at.x, y, z: at.z }, room: t.room, r: 0.6, span: { x: 0, z: 0 }, live: !!armed || !!user && ready && (user.using?.t ?? 0) >= after, wait, use: t, verbs: mine, next, mild, remote, wet, armed: !!armed, ...(taken ? { taken } : {}), ...(allergy ? { allergy } : {}) });
  }
}

const ON = new Set(['bathe', 'skate', 'ride', 'sit', 'sleep', 'exercise', 'wash', 'chill', 'fish', 'relax']);
function stand(t, verb) { const post = postAt(t, verb), seat = seatOf(t, verb); if (seat) return spotOn(t, seat); if (post) return post; if (ON.has(verb) || t.def.guards_drop) return t.pos; const b = box(t), r = t.room, at = off(t.pos, b.Z, b.z + 0.55); return { x: clamp(at.x, r.min.x + 0.3, r.max.x - 0.3), y: r.min.y, z: clamp(at.z, r.min.z + 0.3, r.max.z - 0.3) }; }

const underneath = (t, b = box(t)) => area(t.pos, b.X, b.x + BODY, b.Z, b.z + BODY), fallTime = h => Math.sqrt(2 * Math.max(h, 0) / G);

const caught = (L, t, b, floor, low) => [...L.w.things.values()].some(o => { const top = o.pos.y + o.half.y; if (o === t || o.gone || !o.fixed || top < floor + HEAD || top > low + 0.1) return false; const q = box(o); return ['x', 'z'].every(k => Math.min(t.pos[k] + b[k], o.pos[k] + q[k]) - Math.max(t.pos[k] - b[k], o.pos[k] - q[k]) > 0); });

// Cut loose on its swing it flies on: where it is once its lower edge has come down to somebody's chest, and when it gets to their head.
function flight(L, t, b, ahead) {
  const { pos, v } = L.w.motion(t, ahead), low = pos.y - b.y, r = t.room, until = y => { const h = low - y; return h > 0 ? (v.y + Math.sqrt(v.y * v.y + 2 * G * h)) / G : 0; }, over = s => ({ x: clamp(pos.x + v.x * s, r.min.x + reach(b, X), r.max.x - reach(b, X)), y: pos.y, z: clamp(pos.z + v.z * s, r.min.z + reach(b, Z), r.max.z - reach(b, Z)) });
  let y = floorUnder(L.w, { ...pos, y: low }), at = over(until(y + CHEST)); y = floorUnder(L.w, { ...at, y: low }); const s = until(y + CHEST), wait = until(y + HEAD); at = over(s);
  const meets = o => { if (o === t || o.gone || cloth(o) || !o.fixed && o.def.mass * 4 < t.def.mass) return false; const q = box(o), from = until(o.pos.y + o.half.y), to = Math.min(until(o.pos.y - o.half.y - 2 * b.y), wait); return from < to && [['x', X], ['z', Z]].every(([k, axis]) => { const far = [from, to].map(s => pos[k] + v[k] * s - o.pos[k]), r = reach(b, axis) + reach(q, axis); return Math.min(...far) < r && Math.max(...far) > -r; }); };
  return { at, y, low, wait, stops: [...L.w.things.values()].some(meets) || Math.abs(at.x - pos.x - v.x * s) > 0.01 || Math.abs(at.z - pos.z - v.z * s) > 0.01 };
}
function letGo(L, t, p, b) {
  const f = flight(L, t, b, 0), later = flight(L, t, b, LAG), edge = [-0.9, 0.9].some(k => Math.abs(floorUnder(L.w, { ...off(f.at, b.X, k * b.x), y: f.low }) - f.y) > 1); if (t.def.mass * G * (f.low - f.y - 0.35) < limit(t)) return;
  L.place(t, p, 'falls', area(f.at, b.X, b.x + BODY, b.Z, b.z + BODY), f.wait + 0.05, { live: f.stops || edge ? false : undefined, moves: flat(f.at, later.at) }); cracks(L, t, p);
}
// While time runs the list is a moment old: a ring that has moved on by then shows less, or nothing at all.
export const soon = list => list.map(d => (d.moves > 0.02 ? { ...d, r: Math.max(d.r - d.moves, STEP), live: d.live && d.r - d.moves >= STEP } : d));

function falls(L, t, p, live) {
  if (cloth(t)) return; const b = box(t); if (live !== false && L.w.motion(t)) return letGo(L, t, p, b); const low = t.pos.y - b.y, drop = low - floorUnder(L.w, { ...t.pos, y: low }); if (t.def.mass * G * (drop - 0.35) < limit(t) || [-0.9, 0.9].some(k => floorUnder(L.w, { ...off(t.pos, b.X, k * b.x), y: low }) > low - drop + 1)) return;
  L.place(t, p, 'falls', underneath(t, b), fallTime(drop - HEAD) + 0.05, { live: caught(L, t, b, low - drop, low) ? false : live }); cracks(L, t, p);
}

function offTheWall(L, t, p) {
  if (cloth(t)) return; const h = t.half, drop = Math.max(t.pos.y - h.y - floorUnder(L.w, { ...t.pos, y: t.pos.y - h.y }), 0.3), over = drop > 1.9 ? 0.25 / Math.sqrt(2 * (drop - 1.6) / G) : Infinity, secs = fallTime(drop), turn = Math.min(1.3 / secs, 1.3 / h.y, over / h.y), out = Math.min(turn * h.y + 0.4 * Math.max(0, 1 - h.y), over), d = along(t.yaw);
  if (t.def.mass * G * (drop - Math.max(0, 0.2 - h.y / 4)) < limit(t)) return; if (over < Infinity) return L.place(t, p, 'falls', area(off(t.pos, d, 0.25), aside(d), h.x + BODY, d, h.z + BODY), fallTime(drop - HEAD) + 0.05);
  const far = h.z + out * secs + h.y * (drop < h.y ? 1.4 : Math.sin(Math.min(turn * secs, 1.57))) - 0.25; L.place(t, p, 'falls', area(off(t.pos, d, (far - h.z + 0.2) / 2), aside(d), h.x + BODY, d, (far + h.z) / 2), Math.min(secs, 0.6));
}

function hangs(L, t, p) {
  if (t.def.mount === 'roof') return falls(L, t, p, false); const b = box(t), hook = t.grip(t.supports().find(q => q !== p).name), x = dot(hook, b.X) - dot(t.pos, b.X), y = hook.y - t.pos.y, far = Math.abs(x) + b.x, arm = Math.hypot(far, b.y + Math.abs(y)), up = hook.y - floorUnder(L.w, t.pos) - HEAD;
  if (arm <= up + 0.15 || t.def.mass * G * (Math.hypot(x, y) - y) <= limit(t)) return falls(L, t, p, false); const wide = Math.min(Math.sqrt(arm * arm - up * up), 0.84 * far) * 0.75; L.place(t, p, 'falls', area(off(t.pos, b.X, x - Math.sign(x) * wide / 2), b.X, wide / 2 + BODY, b.Z, b.z + BODY), 0.6);
}

function slides(L, t, p) {
  const low = t.pos.y - t.half.y; if (low - floorUnder(L.w, t.pos) < 1.5) return;
  for (const r of landing(L.w, t, (x, z) => floorUnder(L.w, { x, y: low, z }))) L.place(t, p, 'slides', area({ x: t.pos.x, z: (r.from + r.to) / 2 }, { x: 1, z: 0 }, t.half.x, { x: 0, z: 1 }, (r.to - r.from) / 2 + 0.1), r.after, { y: r.y, seen: true, reaches: (_, q) => r.rows[Math.min(r.rows.length - 1, Math.max(0, Math.round((q.z - r.from) / STRIDE)))] });
}

const sideOf = name => (name.startsWith('left') ? -1 : name.startsWith('right') ? 1 : 0);
function leans(L, t, p) {
  const s = L.dir(t), side = sideOf(p.name), a = Math.sin(t.yaw), c = Math.cos(t.yaw), r = t.room, h = t.half, d = side ? { x: side * c + s.x * 1.2, z: -side * a + s.z * 1.2 } : p.name.startsWith('front') ? { x: a, z: c } : s; if (r.outdoors) return level(d.x, d.z);
  const q = t.pos, turn = (v, at, half, lo, hi) => { const low = at - half - lo, high = hi - at - half, [ahead, behind] = v < 0 ? [low, high] : [high, low]; return ahead < h.y * 2 && behind > ahead ? -v : v; }, glazed = d.z > 0 && L.w.panes.some(g => !g.broken && Math.abs(g.z - r.max.z) < 0.5 && q.x > g.x0 && q.x < g.x1 && q.y + h.y > g.y0 && q.y - h.y < g.y1);
  return level(turn(d.x, q.x, h.x, r.min.x, r.max.x), glazed ? d.z : turn(d.z, q.z, h.z, r.min.z, r.max.z));
}

const props = (L, t, b, d) => L.in(t.room).some(o => {
  if (o === t || !o.fixed || o.pos.y - o.half.y > t.pos.y + b.y || o.pos.y + o.half.y < t.pos.y - b.y + 0.4) return false; const q = box(o), n = aside(d); if (Math.abs(dot({ x: o.pos.x - t.pos.x, z: o.pos.z - t.pos.z }, n)) > reach(q, n) + reach(b, n)) return false; const way = k => { const go = d[k] * 2 * b.y, at = t.pos[k]; return o.pos[k] - q[k] < at + b[k] + Math.max(go, 0) && o.pos[k] + q[k] > at - b[k] + Math.min(go, 0); }; return way('x') && way('z');
});

function tipping(a, h, x, head) {
  const R = Math.hypot(a, h), edge = Math.atan2(a, h), rate = l => (l > 0 ? 1.1 * Math.sqrt(1.5 * G * (1 - Math.cos(l)) / R) + 0.1 : 0); let q = 0, s = 0, v = clamp(1.25 * Math.sqrt(1.5 * G * (R - h)) / R, 0.5 / R, 2.8 / R);
  while (s < 4 && q < 1.5 && Math.tan(q) * head < x) { v = Math.max(v + 0.75 * G / R * Math.sin(q - edge) / 30, rate(edge - q)); q += v / 30; s += 1 / 30; } return s;
}

// Where a thing that goes over kills somebody who stands s in front of its edge. The push does not count, only what it gains by falling, and only where it moves fast enough. A first weak blow knocks people down, the last one finds them lying.
const SWEPT = new Map();
function overrun(a, h, m, kills) {
  const key = `${a.toFixed(2)} ${h.toFixed(2)} ${m} ${kills}`; if (SWEPT.has(key)) return SWEPT.get(key); const R = Math.hypot(a, h), edge = Math.atan2(a, h), way = [], rate = l => (l > 0 ? 1.1 * Math.sqrt(1.5 * G * (1 - Math.cos(l)) / R) + 0.1 : 0); let q = 0, top = h, v = clamp(1.25 * Math.sqrt(1.5 * G * (R - h)) / R, 0.5 / R, 2.8 / R);
  for (let i = 0; i < 120 && q < 1.5; i++) { v = Math.max(v + 0.75 * G / R * Math.sin(q - edge) / 30, rate(edge - q)); q += v / 30; const c = Math.cos(q), n = Math.sin(q), y = a * n + h * c; top = Math.max(top, y); way.push({ c, n, v, energy: Math.min(0.59 * m * R * R * v * v, m * G * (Math.max(0, h - y) + top - y)) }); }
  const meets = ({ c, n, v }, s, y) => { const u = clamp(y * n - s * c, 0, 2 * a), w = clamp(s * n + y * c, 0, 2 * h), x = w * n - u * c, z = u * n + w * c; return Math.hypot(x - s, z - y) < BODY && v * Math.hypot(x, z) >= 0.8; };
  const dies = s => { let down = false; for (const f of way) { if (!(down ? [0.2] : [0.3, 0.9, 1.5]).some(y => meets(f, s, y))) continue; if (f.energy >= kills) return true; if (f.energy > 45) down = true; } return false; };
  let from = null, to = null; for (let s = 0.1; s < 2 * h + 0.6; s += 0.1) if (dies(s)) { from ??= s; to = s; } else if (from !== null) break; const out = from === null ? null : { from, to }; SWEPT.set(key, out); return out;
}

function topples(L, t, p, d = leans(L, t, p), by = t) {
  if (t.up < 0.9 || !L.w.stands(t)) return; const b = box(t), h = b.y, r = t.room, m = t.def.mass, low = t.pos.y - h - floorUnder(L.w, t.pos), long = b.x < b.z ? b.X : b.Z, wide = reach(b, d) > h; if (wide) d = off({ x: 0, z: 0 }, long, Math.sign(dot(long, d)) || 1);
  const a = reach(b, d), R = Math.hypot(a, h), face = Math.abs(dot(b.X, d)) > Math.abs(dot(b.Z, d)) ? b.X : b.Z, fell = low > 0.3 ? null : overrun(reach(b, face), h, m, limit(t)), half = Math.max(Math.min(reach(b, aside(d)), reach(b, aside(face))) - 0.05, 0.3), corner = Math.abs(dot(aside(d), face)); if (low > 0.3 ? 0.9 * m * G * (R - a + low) < limit(t) : !fell) return; const under = by === t && fell && L.users.get(t)?.find(q => !aboard(q, t) && t.gap({ x: q.pos.x, y: q.pos.y + 0.5, z: q.pos.z }) < 0.05 && dot({ x: q.pos.x - t.pos.x, z: q.pos.z - t.pos.z }, d) - a >= fell.from - 0.05); if (under) L.use(t, 'falls', [lodged(under).verb], p, { wait: 0.1 });
  let from = a + (a < 0.2 * h ? Math.max(0.4, 0.25 * h) : 0.1), to = reach(b, face) + (a > h || corner > 0.35 ? 1.4 : 1.9) * h; if (fell) { from = Math.max(from, a + fell.from); to = Math.min(to, a + fell.to); } else { const o = L.in(r).find(o => o !== t && Math.abs(o.pos.y + o.half.y - t.pos.y + h) < 0.1 && o.gap({ x: t.pos.x, y: o.pos.y, z: t.pos.z }) < 0.05), edge = o ? reach(box(o), d) - dot({ x: t.pos.x - o.pos.x, z: t.pos.z - o.pos.z }, d) : a; if (edge > h * 1.2) return; from = Math.max(edge + 0.1, a); to = edge + 2 * h; }
  if (props(L, t, b, d)) return; for (const o of L.in(r)) { if (o === t || o.fixed || yields(o, t)) continue; const q = box(o), high = o.pos.y + o.half.y - t.pos.y + h, at = { x: o.pos.x - t.pos.x, z: o.pos.z - t.pos.z }, before = dot(at, d) - reach(q, d) - a; if (high > 0.5 && before > 0 && Math.abs(dot(at, aside(d))) < reach(q, aside(d)) + reach(b, aside(d))) to = Math.min(to, a + HEAD * before / high); }
  const room = Math.min(...[0.4, -0.2].map(k => L.free(t, { ...t.pos, y: t.pos.y + h * k }, d, 99, true)), d.x > 0 ? (r.max.x - t.pos.x) / d.x : d.x < 0 ? (r.min.x - t.pos.x) / d.x : 99, d.z > 0 ? (r.max.z - t.pos.z) / d.z : d.z < 0 ? (r.min.z - t.pos.z) / d.z : 99); if (room < a + 2 * h) { if (m * G * (R - a) * (1 - Math.sqrt(1 - Math.min(1, room / (2 * h)) ** 2)) < limit(t)) return; to = Math.min(to, room - 0.3); }
  L.place(by, p, 'falls', lane(t.pos, d, from, to, half), tipping(a, h, (from + to) / 2 - a, Math.max(HEAD - low, 0.3)), { tips: true, ...(by === t && a < 0.1 * h && corner > 0.06 ? { live: false } : {}) }); if (by === t) cracks(L, t, p);
}

function scalds(L, t, p, d = leans(L, t, p)) {
  if (!t.def.holds?.open || t.fluidTemp <= 65 || t.litres * (t.fluidTemp - 50) <= 400 || t.up < 0.9 || !L.w.stands(t)) return; const b = box(t); if (props(L, t, b, d)) return;
  const far = Math.min(0.45 + Math.cbrt(t.litres) * 0.3, 1.4) - 0.2; L.place(t, p, 'hot', area(off(t.pos, d, 0.4 * reach(b, d) + 0.8 * b.y), b.X, b.x + far, b.Z, b.z + far), 0.5, { tips: true });
}

function sweeps(L, t, p, d, v, run, wait, more = {}, start = 0) {
  const b = box(t), a = reach(b, d), side = aside(d), fronts = [[b.X, b.x, b.Z, b.z], [b.Z, b.z, b.X, b.x]].filter(([n]) => v * Math.abs(dot(n, d)) >= 0.8).flatMap(([n, deep, u, wide]) => [-1, 1].map(k => Math.sign(dot(n, d)) * deep * dot(n, side) + k * wide * dot(u, side))), lo = Math.min(...fronts), hi = Math.max(...fronts), brushes = Math.min(0.2, Math.sqrt(Math.max(0, 0.09 - (v / 60) ** 2)));
  if (run - start > 0.5) L.place(t, p, 'slides', lane(off(t.pos, side, (lo + hi) / 2), d, a + (start || 0.1), a + run - 0.1, (hi - lo) / 2 + brushes), wait, { rolls: { from: off(t.pos, d, a), d, v, hull: { X: b.X, x: b.x, Z: b.Z, z: b.z, at: { ...t.pos }, brush: brushes, r: Math.min((run - (start || 0.1) - 0.1) / 2, (hi - lo) / 2 + brushes), first: start ? a + start : -Infinity, most: run - 0.1 } }, ...more });
}

export function pulled(w, t, { d, v, far }) { const L = new Look(w, EYE); if (!cloth(t) && 0.5 * t.def.mass * v * v >= limit(t)) sweeps(L, t, null, d, v, far, 0); return L.out[0] ?? null; }

function rolls(L, t, p, d, v, most = 4, fierce = false) {
  const m = t.def.mass; if (!fierce && 0.5 * m * v * v < limit(t)) return; const b = box(t), a = reach(b, d), half = reach(b, aside(d)), y = Math.max(t.pos.y - b.y, floorUnder(L.w, t.pos)) + Math.min(0.5, b.y * 1.5), side = aside(d), way = Math.min(...[-0.8, 0, 0.8].map(k => L.free(t, { ...off(t.pos, side, k * half), y }, d, a + most)));
  sweeps(L, t, p, d, v, way - a, 0.35);
}

// How a thing slows down that only damping and friction brake: its speed and its way after s seconds, and the seconds until it is x metres on.
export const slowed = (v, s, damp = ROLLS.drag, rub = ROLLS.grip * G) => (v + rub / damp) * Math.exp(-damp * s) - rub / damp, gone = (v, s, damp = ROLLS.drag, rub = ROLLS.grip * G) => (v - slowed(v, s, damp, rub)) / damp - rub / damp * s;
export function reached(v, x, damp, rub) { let s = x / v; for (let i = 0; i < 4; i++) s += (x - gone(v, s, damp, rub)) / slowed(v, s, damp, rub); return s; }
const lasts = (v, slow, damp = ROLLS.drag, rub = ROLLS.grip * G) => Math.log((v + rub / damp) / (slow + rub / damp)) / damp;

// What a thing meets on its way, with its real shape, and where; nothing in `past` counts.
function meets(L, t, d, most, past) {
  const { x, y, z } = t.half, hit = L.w.physics.castShape(t.pos, t.body.rotation(), { x: d.x, y: 0, z: d.z }, new RAPIER.Cuboid(x - 0.03, y - 0.05, z - 0.03), 0, most, false, undefined, undefined, t.collider, undefined, c => !past.has(c.handle)); return hit && { way: hit.time_of_impact, thing: L.w.byCollider.get(hit.collider.handle), pane: L.w.byPane.get(hit.collider.handle) };
}

// Whatever is fast enough to kill breaks every pane it touches and rolls on. Something light is pushed along: it takes some of the speed at once and then drags on the floor. The way ends at what holds, or where the thing is too slow to kill.
const RUBS = 0.75 * G;
export function ahead(L, t, d, v, slow) {
  const legs = [], past = new Set(), broke = [], half = reach(box(t), aside(d)); let x = 0, s = 0, m = t.def.mass, rub = ROLLS.grip * G, front = 0;
  for (;;) {
    legs.push({ x, s, v, rub }); const far = x + gone(v, lasts(v, slow, ROLLS.drag, rub), ROLLS.drag, rub), hit = meets(L, t, d, far + front, past); if (!hit) return { way: far, legs, broke };
    const at = Math.max(x, hit.way - front), o = hit.thing;
    if (hit.pane) {
      const c = off(t.pos, d, hit.way), all = L.w.panes.filter(g => !g.broken && !past.has(g.collider.handle) && g.z === hit.pane.z && g.y0 < t.pos.y + t.half.y && g.y1 > t.pos.y - t.half.y && g.x0 - 0.08 < c.x + half && g.x1 + 0.08 > c.x - half); if (!all.length) return { way: at, legs, broke }; for (const g of all) { past.add(g.collider.handle); broke.push(g); }
      const took = reached(v, at - x, ROLLS.drag, rub); v = slowed(v, took, ROLLS.drag, rub); v *= keeps(m, v, all.length); if (v <= slow) return { way: at, legs, broke }; x = at; s += took; continue;
    }
    if (!o || o.fixed || o.joint) return { way: at, legs, broke };
    const took = reached(v, at - x, ROLLS.drag, rub), all = m + o.def.mass; v = slowed(v, took, ROLLS.drag, rub) * m / all; if (v <= slow) return { way: at, legs, broke }; x = at; s += took; rub = (rub * m + RUBS * o.def.mass) / all; m = all; front += 2 * reach(box(o), d); past.add(o.collider.handle);
  }
}
// Rolling freely it drifts a little, so what only just fits through a door gets stuck in the frame.
const DRIFT = 0.1;
function fits(L, t, d, a, b, broke) {
  if (a.outdoors && b.outdoors || broke.some(g => g.room === a || g.room === b)) return true; const n = aside(d), half = reach(box(t), n) + DRIFT; return L.w.links.some(l => l.open && (l.a === a && l.b === b || l.a === b && l.b === a) && Math.abs(dot({ x: l.at.x - t.pos.x, z: l.at.z - t.pos.z }, n)) + half <= DOOR.half);
}
// The rooms it crosses, until the floor ends or changes its height.
function crosses(L, t, d, a, way, broke) {
  const floor = floorUnder(L.w, t.pos), out = []; for (let s = 0; s < way; s += STEP) { const q = { ...off(t.pos, d, a + s), y: floor + 0.1 }, room = L.w.roomAt(q), last = out.at(-1); if (!room || floorUnder(L.w, q) !== floor || last && last.room !== room && !fits(L, t, d, last.room, room, broke)) break; if (last?.room !== room) out.push({ room, from: s, to: s }); out.at(-1).to = Math.min(way, s + STEP); if (last && last.room !== room) last.to = s; } return out;
}
function coasts(L, t, p, d, v) {
  const slow = Math.sqrt(2 * limit(t) / t.def.mass); if (v <= slow) return; const a = reach(box(t), d), from = off(t.pos, d, a), { way, legs, broke } = ahead(L, t, d, v, slow), rooms = crosses(L, t, d, a, way, broke), end = rooms.at(-1)?.to ?? 0;
  const reaches = (_, q) => { const x = clamp(dot({ x: q.x - from.x, z: q.z - from.z }, d) - BODY, 0, end), leg = legs.findLast(l => l.x <= x); return Math.max(0.35, leg.s + reached(leg.v, x - leg.x, ROLLS.drag, leg.rub)); };
  for (const { from, to } of rooms) sweeps(L, t, p, d, v, to, 0.35, { reaches }, from);
}

const NOSE = 1.4, TRACE = 2.98, HOOVES = 0.5;
function bolts(L, t, p) {
  const d = along(t.yaw), r = t.room, edge = Math.min(d.x > 0 ? (r.max.x - t.pos.x) / d.x : d.x < 0 ? (r.min.x - t.pos.x) / d.x : 99, d.z > 0 ? (r.max.z - t.pos.z) / d.z : d.z < 0 ? (r.min.z - t.pos.z) / d.z : 99), way = Math.min(edge - 0.75, L.free(t, { ...t.pos, y: t.room.min.y + 0.75 }, d, 12));
  const a = reach(box(t), d); if (way - TRACE - NOSE > 1) return L.place(t, p, 'slides', lane(t.pos, d, a + 0.1, Math.min(way, a + 5) - 0.1, HOOVES), 0.35, { rolls: { from: off(t.pos, d, a), d, v: 5 } }); if (way > TRACE + 0.1) L.place(t, p, 'slides', round(off(t.pos, d, TRACE), HOOVES), 0.1);
}

function flies(L, t, p, kind, from, d, far, seek, wait = 0, more = 0.7) { const way = L.free(t, from, d, far) - 0.2; if (way < more + 0.5) return; const ground = floorUnder(L.w, from), high = from.y - ground, on = level(d.x, d.z); let near = Math.min(way, 9, Math.sqrt(Math.max(far * far - high * high, 0))); while (near > more && !Number.isFinite(floorUnder(L.w, off(from, on, near)))) near -= 0.25; const mid = (more + near) / 2; if (high > 6 || near < more + 0.5) return; L.place(t, p, kind, lane(from, on, more, near, clamp(Math.sin(seek) * mid * 0.85, 0.3, 0.9)), wait, { seeks: { from, a: Math.atan2(d.x, d.z), seek, far, spare: heldBy(L.w, t) } }); }

export function picks({ seeks }, p) {
  if (!seeks) return true; const { from, a, seek, far, spare } = seeks; if (p === spare) return false; const turn = q => { const k = Math.atan2(q.pos.x - from.x, q.pos.z - from.z) - a; return Math.atan2(Math.sin(k), Math.cos(k)); }, mine = turn(p), others = (p.world?.people ?? []).filter(q => q !== p && q !== spare && Math.hypot(q.pos.x - from.x, q.pos.y - from.y, q.pos.z - from.z) < far).map(turn).filter(k => Math.abs(k) < seek + 0.1);
  return Math.abs(mine) <= seek && Math.hypot(p.pos.x - from.x, p.pos.y - from.y, p.pos.z - from.z) < far && [-0.1, 0, 0.1].every(k => others.every(o => Math.abs(mine - k) < Math.abs(o - k)));
}
export const arrives = ({ rolls, wait, meets, reaches, spot }, p, at = p.pos) => (reaches ? reaches(flat(at, spot), at) : meets ? meets(body(p).map(q => ({ x: q.x + at.x - p.pos.x, y: q.y + at.y - p.pos.y, z: q.z + at.z - p.pos.z }))) : rolls ? Math.max(wait, dot({ x: at.x - rolls.from.x, z: at.z - rolls.from.z }, rolls.d) / rolls.v) : wait);

function bursts(L, t, p, at, power, wait, kind = 'blast', more = {}) {
  const R = 2 + Math.sqrt(power) * 0.6, far = R * (1 - CRUSHES / (60 * power)), own = floorUnder(L.w, t.pos); let back = 0, y = floorUnder(L.w, at); const way = { x: t.pos.x - at.x, z: t.pos.z - at.z }, long = Math.hypot(way.x, way.z); if (y < own - 1) for (y = own; back < long && floorUnder(L.w, { ...at, x: at.x + way.x * back / long, z: at.z + way.z * back / long }) < own - 0.3;) back = Math.min(long, back + 0.1); const h = at.y - y; if (far <= h) return; if (back) at = { ...at, x: at.x + way.x * back / long, z: at.z + way.z * back / long }; L.place(t, p, kind, round(at, Math.sqrt(far * far - h * h) * 0.92 - back), wait, more);
}

function flown(L, t, v, s) { const e = L.eye, n = Math.hypot(t.pos.x - e.x, t.pos.y - e.y, t.pos.z - e.z), b = { x: (e.x - t.pos.x) / n, y: Math.abs(t.pos.y - e.y) / n + 0.4, z: (e.z - t.pos.z) / n }, k = Math.hypot(b.x, b.y, b.z), d = { x: b.x / k, y: b.y / k, z: b.z / k }, far = Math.min(v * s, Math.max(L.free(t, t.pos, d, 9) - reach(box(t), level(d.x, d.z)), 0)); return { x: t.pos.x + d.x * far, y: t.pos.y + d.y * far - G * s * s / 2, z: t.pos.z + d.z * far }; }

function steams(L, t, p) { const b = box(t); L.place(t, p, 'hot', area(t.pos, b.X, b.x + 0.85, b.Z, b.z + 0.85), 0.1); }

const sparks = t => whole(t, 'light') ?? whole(t, 'cable'), low = (t, y) => t.pos.y - t.half.y < y, size = litres => Math.min(5, Math.sqrt(Math.max(litres, 0) * 0.2));
const wets = (L, t, at, y, r) => L.w.powered(t) && !t.live && !t.def.bathes && !t.def.fills && t.def.power.watts > 0 && low(t, y + 0.08) && flat(t.pos, at) < r + Math.min(t.half.x, t.half.z);
const earths = (t, at, y, r) => low(t, y + 0.35) && flat(t.pos, at) < r + Math.max(t.half.x, t.half.z) + 0.5;
const lights = (f, room, at, r) => f.at.x > room.min.x - 0.3 && f.at.x < room.max.x + 0.3 && f.at.z > room.min.z - 0.3 && f.at.z < room.max.z + 0.3 && f.at.y > room.min.y - 0.4 && f.at.y < room.max.y + 0.4 && flat(at, f.at) < r + f.r + (f.box?.x ?? 0);
const inside = (r, p) => p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z && p.y >= r.min.y - 1 && p.y <= r.max.y + 1;

function shaft(L, t, p) {
  const q = t.pos, all = [...L.w.rooms.values()].filter(r => !r.outdoors && q.x >= r.min.x && q.x <= r.max.x && q.z >= r.min.z && q.z <= r.max.z).sort((a, b) => a.min.y - b.min.y), below = all[all.indexOf(t.room) - 1]; if (!below) return;
  const y = t.room.min.y - 0.25 - 2 * t.half.y, drop = y - floorUnder(L.w, { ...q, y }) - HEAD, v = Math.sqrt(30.25 + 2 * G * Math.max(drop, 0)); if (0.5 * t.def.mass * v * v >= CRUSHES) L.place(t, p, 'falls', underneath(t), (v - 5.5) / G + 0.05, { y });
}

function plunges(L, t, p) {
  const top = t.pos.y + t.half.y - t.room.min.y; if (top <= 2.4 || 30 + 6 * (top + 0.05) <= 45) return; const far = Math.max(t.half.x, t.half.z) + 0.7; L.place(t, p, 'falls', round(off(t.pos, L.dir(t), far), Math.min(0.85, far * 0.67)), fallTime(top + 0.05), { tips: true, mild: true });
}

function runsTo(L, t) {
  const r = t.room, base = t.pos.y - t.half.y, d = L.dir(t); if (base - r.min.y <= 0.3) return t.pos; let k = 0; while (k < 2.4 && L.w.near({ x: t.pos.x + d.x * k, y: base - 0.08, z: t.pos.z + d.z * k }, 0.02, o => o !== t).length) k += 0.2;
  return { x: clamp(t.pos.x + d.x * (k + 0.25), r.min.x + 0.2, r.max.x - 0.2), z: clamp(t.pos.z + d.z * (k + 0.25), r.min.z + 0.2, r.max.z - 0.2) };
}

// How long until water that spreads as `when` tells is live: it reaches a bare end, or it soaks something that has power.
const charges = (L, room, at, y, when, rain) => Math.min(...L.in(room).map(o => { const far = flat(o.pos, at), left = Math.max(0, 0.5 - o.wet), stands = low(o, y + 0.08) ? when(far - Math.min(o.half.x, o.half.z)) : Infinity, soaked = !L.w.powered(o) || o.def.bathes || o.def.fills || !(o.def.power.watts > 0) ? Infinity : !rain ? stands + left / 0.35 : left / 0.25 <= stands ? left / 0.25 : (left + 0.35 * stands) / 0.6; return Math.max(o.live ? 0 : soaked, low(o, y + 0.35) ? when(far - Math.max(o.half.x, o.half.z) - 0.5) : Infinity); }));
function lets(L, t, p, fluid, litres, rate = null, to = t.pos) {
  if (litres <= 0) return; const f = FLUIDS[fluid], room = t.room, y = room.min.y, old = L.w.puddles.find(q => q.fluid === fluid && q.room === room && !q.flight && flat(q.at, to) < q.r + 0.2), wet = to.r ? patch(old ?? { at: to, r: 0 }, to) : { at: old?.at ?? to, r: old?.wide ?? 0 }, at = { x: wet.at.x, y, z: wet.at.z }; if (f.explodes) return fills(L, t, p, fluid, litres, rate); if (f.airborne) return;
  const there = old?.litres ?? 0, spread = s => Math.min(5, Math.max(size(there + (rate ? Math.min(litres, rate * s) : litres)), wet.r)), most = Math.max(size(litres), wet.r);
  const ice = f.freeze > -Infinity && room.temp < f.freeze ? Math.max(0, Math.log((t.fluidTemp - room.temp) / (f.freeze - room.temp)) / (room.outdoors ? 0.12 : 0.04)) || 0 : Infinity;
  if (f.conducts > 0.5) {
    const c = L.w.circuits.get(room.circuit), r = spread(1.8), here = L.in(room), when = far => { const need = far <= wet.r ? 0 : Math.max(0, far * far * 5 - there); return need > litres ? Infinity : rate ? need / rate : 0; };
    const wait = c.on && here.some(o => o.live && earths(o, at, y, spread(1)) || wets(L, o, at, y, r)) ? charges(L, room, at, y, when, t.type === 'sprinkler') + 0.2 : Infinity, reaches = far => { const s = Math.max(wait, when(far / 0.95)); return c.fused && s > wait + FUSE ? Infinity : s; };
    if (ice > wait) L.place(t, p, 'shock', round(at, spread(wait + 0.8) * 0.92), wait, { floor: true, reaches }); else if (ice > 9 && here.some(o => o !== t && sparks(o) && L.w.powered(o) && earths(o, at, y, most))) L.place(t, p, 'shock', round(at, most * 0.92), 9, { floor: true }); }
  if (f.ignite < 100) { const r = spread(1.5); if (L.fires.some(q => q.self !== t && lights(q, room, at, r))) L.place(t, p, 'fire', round(at, r * 0.9), rate ? 1.5 : 0.2); }
}

const SEATED = ['sit', 'sleep'];
function sits(L, t, p) {
  if (!t.def.seats || t.def.soft || t.supports().length > 1) return; const over = L.in(t.room).find(o => o.stool === t) ?? t, verbs = over === t ? SEATED : ['play'], q = L.users.get(over)?.find(q => verbs.includes(lodged(q).verb)), at = q?.pos ?? stand(over, verbs[0]), { pit, fire, cut, hard: edge } = headfall(L.w, { pos: at, room: t.room }, t, headOf(over, q ? lodged(q).verb : verbs[0]));
  if (pit || fire || cut || edge) L.use(over, 'drop', verbs, p, { by: t, wait: 0.3 });
}

function spills(L, t, p) {
  const cup = whole(t, 'vessel'); if (t.def.mount !== 'floor' || t.up < 0.9 || !cup || !t.fluid || MATERIALS[cup.material].breakEnergy >= 100 || !L.w.stands(t)) return; const b = box(t), long = b.x < b.z ? b.X : b.Z, to = leans(L, t, p), d = reach(b, to) > b.y ? off({ x: 0, z: 0 }, long, Math.sign(dot(long, to)) || 1) : to, far = reach(b, d) + b.y, from = L.out.length;
  lets(L, t, p, t.def.holds.fluid, t.litres, null, off(t.pos, d, far * 0.7)); for (const m of L.out.slice(from)) { m.r -= far * 0.35; m.wait = Math.min(m.wait, 1.1); }
}

function cracks(L, t, p) { const cup = whole(t, 'vessel'); if (cup && t.fluid && MATERIALS[cup.material].breakEnergy < 100) lets(L, t, p, t.def.holds.fluid, t.litres); }

function fills(L, t, p, kind, litres, rate) {
  const room = t.room, have = room.air[kind], need = SPARKS * room.volume; if (room.outdoors || have + litres < need) return; const open = L.fires.find(f => inside(room, f.at) && !(kind === 'gas' && f.self === t)), power = Math.min(160, 30 + (rate ? need : have + litres)), wait = rate ? Math.max(0, need - have) / rate : 0.1;
  if (open) bursts(L, t, p, open.at, power, wait, 'gas'); else bursts(L, t, p, t.pos, power, 9, 'gas');
}

const THERMOSTATS = new Set(['thermostat', 'controller', 'timer', 'warmer']), HURRIES = new Set(['speed dial', 'throttle']);
function heats(L, t, p, armed) {
  const f = t.fluid; if (!f || f.airborne || !t.def.power?.heat || armed && !L.w.powered(t)) return; const rise = goal => (goal - t.fluidTemp) / 5;
  if (whole(t, 'pressure') && t.litres > 0 && t.litres - 0.4 * 6 > 0) bursts(L, t, p, t.pos, 90, rise(f.boil + 30)); else if (f.ignite > 100 && f.ignite < 1000 && !t.flashed) L.place(t, p, 'fire', round(t.pos, size(t.litres * 0.3)), rise(f.ignite));
}

function swings(L, t, p) {
  const { swing, rope } = t.def.hung, top = t.pos.y + t.half.y + rope, L0 = Math.hypot(swing, rope), y = floorUnder(L.w, t.pos), room = (top - 2 * t.half.y - y - HEAD) / L0; if (room >= 1) return; const quarter = 1.18 * Math.PI / 2 * Math.sqrt(L0 / G), v = 0.85 * Math.sqrt(2 * G * (L0 - rope)), wide = Math.min(Math.sqrt(1 - Math.max(room, 0) ** 2) * L0, swing) * 0.85, edge = wide + t.half.x * 0.6;
  const from = t.pos.x + swing - edge, to = Math.min(t.pos.x + swing + edge, ...L.in(t.room).filter(o => o !== t && o.def.size[1] > 0.4 && o.pos.y - o.half.y < y + 1.8 && Math.abs(o.pos.z - t.pos.z) < reach(box(o), Z) + t.half.z).map(o => o.pos.x - reach(box(o), X)).filter(x => x > from - 1)); if (to - from < 0.6) return;
  L.place(t, p, 'slides', area({ x: (from + to) / 2, y, z: t.pos.z }, X, (to - from) / 2, Z, t.half.z + 0.1), quarter - edge / v, { tips: true, rolls: { from: { x: t.pos.x + swing - v * quarter, z: t.pos.z }, d: { x: 1, z: 0 }, v } });
}

function rockets(L, t, p, yaw, more) { const d = along(yaw), from = { ...t.pos, y: t.pos.y + t.half.y + 0.2 }; L.place(t, p, 'blast', lane(from, d, 1.5, Math.max(L.free(t, from, { ...d, y: 0.12 }, 8), 3.5), 1.5), 2.9, more); }

const PARTS = {
  support(L, t, p) {
    sits(L, t, p); if (t.def.drives) L.use(t, 'falls', ['ride'], p, { mild: true, wait: 0.9 });
    const d = t.def, left = t.supports().length - 1; if (d.lid) return L.use(t, 'falls', ['play', 'lean'], p, { wait: 0.05, mild: true }); if (d.canopy) return L.use(t, 'falls', ['sleep', 'sit'], p, { wait: 0.5, ready: !!L.users.get(t)?.some(q => abed(t, q)) }); if (d.hoists && t.fixed) return shaft(L, t, p); if (t.joint) return left ? null : falls(L, t, p); if (d.floats && t.fixed || d.guards_drop) return; if (t.fixed && d.mount === 'roof' && d.slides) return slides(L, t, p); if (left && t.fixed) return hangs(L, t, p);
    if (left && !d.brittle && d.mount !== 'floor' || d.traps && p.name === 'hinge' || d.mount === 'fixed' || d.carries && d.mount === 'cable') return; if (t.fixed && d.mount !== 'bolted') return d.mount === 'wall' ? offTheWall(L, t, p) : falls(L, t, p); topples(L, t, p); spills(L, t, p); scalds(L, t, p);
  },
  loose: (L, t, p) => plunges(L, t, p),
  vessel: (L, t, p) => t.fluid && lets(L, t, p, t.def.holds.fluid, t.litres, null, runsTo(L, t)),
  grip(L, t, p) { for (const o of L.w.near(t.pos, 0.8, o => o.type === t.def.grips)) { const k = tilts(t, o); topples(L, o, p, level(k.x, k.z), t); } if (t.fluid) lets(L, t, p, t.def.holds.fluid, t.litres * 0.4, null, runsTo(L, t)); },
  grab: (L, t, p) => t.def.bathes || snags(L, t, p),
  valve(L, t, p) { if (!t.fluid) return PARTS.vent(L, t, p); if (t.def.vents === 'steam' && t.litres > 0 && t.fluidTemp > 55) steams(L, t, p); const leak = Math.max(t.litres / 40, 0.25); lets(L, t, p, t.def.holds.fluid, t.litres, leak, t.fluid.airborne ? t.pos : lands(t, leak)); },
  vent(L, t, p) { if (t.def.vents === 'steam') return steams(L, t, p); if (['monoxide', 'coolant'].includes(t.def.vents) && !t.room.outdoors) L.place(t, p, 'gas', round(off(t.pos, box(t).Z, t.half.z + 0.9), 1.4), 9); },
  jug(L, t, p) { const j = t.def.jugs[p.name], mate = FLUIDS[j.fluid].reacts?.with, other = Object.entries(t.def.jugs).find(([n, o]) => n !== p.name && (o.fluid === mate || FLUIDS[o.fluid].reacts?.with === j.fluid)); lets(L, t, p, j.fluid, j.litres, null, { x: t.pos.x + (Object.keys(t.def.jugs).indexOf(p.name) ? 0.3 : -0.3), z: t.pos.z + 0.2 }); if (other) L.place(t, p, 'gas', round(t.pos, size(j.litres) + 0.8), 16); },
  gasbag: (L, t, p) => lets(L, t, p, t.def.holds.fluid, t.litres, t.litres / 6),
  brake(L, t, p) { if (t.def.drives && L.users.get(t)?.some(q => lodged(q).verb === 'ride')) rolls(L, t, p, along(t.yaw), 6, 5); else if (!t.def.carries && !t.def.jams) coasts(L, t, p, L.dir(t), Math.min(2.8, 600 / t.def.mass + 0.9)); },
  switch(L, t, p) {
    const d = t.def; if (d.grabs && !t.on && started(L.w, t)) snags(L, t, p); if (THERMOSTATS.has(p.name)) return heats(L, t, p); if (HURRIES.has(p.name) && d.drives) return rolls(L, t, p, along(t.yaw), 18, 6); if (d.flings && !t.flung && HURRIES.has(p.name)) L.place(t, p, 'blade', round(t.pos, Math.max(t.half.x, t.half.z) + 1.2), 1.4, { live: d.flings.filter(([, e, sharp]) => e >= (sharp ? PIERCES : CRUSHES)).length > 5 });
  },
  cable(L, t, p) { wires(L, t, p); }, light(L, t, p) { wires(L, t, p); if (!L.w.powered(t)) return; L.use(t, 'shock', t.def.draws.filter(v => !AWAY.has(v)), p, { ready: !L.users.get(t)?.some(q => q.job), wait: 0.1 }); L.use(t, 'shock', t.def.draws, p, { ready: false, next: true }); },
  flame_ready: (L, t, p) => whole(t, 'aim') || rockets(L, t, p, t.yaw), aim: (L, t, p) => t.def.launches === 'rockets' && whole(t, 'flame_ready') && rockets(L, t, p, t.yaw + (L.dir(t).x > 0 ? 0.6 : -0.6), { live: false }),
  pressure(L, t, p) {
    if (t.def.launches !== 'itself') return; if (t.fluid) lets(L, t, p, t.def.holds.fluid, t.litres * 0.8); const v = Math.min(14, 500 / t.def.mass + 4), d = L.dir(t); if (t.fluidTemp > 80 || t.def.holds?.fluid === 'gas') return bursts(L, t, p, flown(L, t, v, 0.15), 60, 0.15); if (0.5 * t.def.mass * v * v >= CRUSHES && t.pos.y - t.half.y - floorUnder(L.w, t.pos) < 1.2) L.place(t, p, 'blast', lane(t.pos, { x: -d.x, z: -d.z }, reach(box(t), d), reach(box(t), d) + 0.7, Math.max(t.half.x, 0.1) + 0.2), 0.05);
  },
  latch(L, t, p) { if (t.def.animals === 'horses') bolts(L, t, p); },
  blade(L, t, p) { if (!MATERIALS[p.material].becomes) return flies(L, t, p, 'blade', start(t), { ...L.dir(t), y: 0.02 }, 7, 0.3); if (!t.fixed) return; const drop = Math.max(t.pos.y - t.half.y - floorUnder(L.w, t.pos) - 1.5, 0.2), v = 4 + 2 * G * drop; if (t.def.mass / 10 * v >= PIERCES) L.place(t, p, 'blade', area(t.pos, box(t).X, t.half.x * 0.9, box(t).Z, 0.3), (Math.sqrt(v) - 2) / G); },
  sway(L, t, p) { const b = t.def.size[0] / 2 - 0.3, r = t.room, side = t.side ?? ((r.min.x + r.max.x) / 2 >= t.pos.x ? 1 : -1), x = t.pivot?.x ?? t.pos.x + side * (t.def.sways + b), far = t.def.sways, rate = Math.sqrt(G / Math.hypot(far, (t.pivot?.y ?? r.max.y) - t.pos.y)), fast = 1 - CRUSHES * 1.15 / (0.5 * t.def.mass * (far * rate) ** 2), some = Math.min(0.85, Math.sqrt(Math.max(fast, 0))); if (!t.fixed || fast <= 0 || t.pos.y - floorUnder(L.w, t.pos) > 1.9) return;
    const stop = Math.min(far * some, ...L.in(r).filter(o => o !== t && o.fixed && Math.abs(o.pos.z - t.pos.z) < o.half.z + 0.28 && Math.abs(o.pos.y - t.pos.y + 0.15) < o.half.y + 0.4).map(o => side * (o.pos.x - x) - o.half.x - 0.28).filter(k => k > -far)), from = -far * some; if (stop - from > 0.5) L.place(t, p, 'slides', area({ x: x + side * (from + stop) / 2, y: 0, z: t.pos.z }, { x: 1, z: 0 }, (stop - from) / 2, { x: 0, z: 1 }, 0.5), Math.acos(some) / rate, { tips: true, rolls: { from: { x: x - side * Math.PI / 2 * far, z: t.pos.z }, d: { x: side, z: 0 }, v: far * rate } }); },
  trigger(L, t, p) { const d = along(t.yaw + (p.name.startsWith('left') ? -1 : 1) * Math.PI / 2); flies(L, t, p, 'blast', { ...off(t.pos, d, t.half.x + 0.05), y: t.pos.y + 0.05 }, d, 9, 0.35, 0, 0.5); },
  keg: (L, t, p) => bursts(L, t, p, t.pos, 10, 0.05),
  arc(L, t, p) { jumps(L, t, p, 0.05, t.charge > 0.6 && !!broken(t, 'safety')); },
  safety(L, t, p) { if (t.def.arcs && t.on) jumps(L, t, p, CHARGES * (1 - (t.charge ?? 0))); },
  clog(L, t, p) { const k = t.def.pressurised; if (k?.after && whole(t, 'pressure') && t.litres > 0 && L.w.powered(t)) bursts(L, t, p, t.pos, k.power, k.after); },
  step(L, t, p) { const b = box(t); if (t.def.pit && t.def.pit.depth > KILLING_DROP) L.place(t, p, 'drop', area(t.pos, b.X, b.x - 0.12, b.Z, b.z - 0.12), 0.1); },
  tether(L, t, p) {
    const d = t.def, low = t.pos.y - t.half.y, y = floorUnder(L.w, { ...t.pos, y: low }); if (d.hung) return swings(L, t, p); if (d.drops_down) { if (low - d.drops_down - y < 1.4) L.place(t, p, 'falls', underneath(t), fallTime(low - y - HEAD) + 0.05); return; } if (!d.sails || d.lifts || t.up < 0.8 || t.rider) return;
    const b = wind(L.w), v = d.sails * b.k; if (0.5 * d.mass * v * v < CRUSHES * 1.6) return; const go = along(Math.atan2(b.x, b.z) + (t.helm ?? 0)), a = reach(box(t), go); L.place(t, p, 'slides', lane(t.pos, d.faces === undefined ? level(b.x, b.z) : go, a, a + 3, reach(box(t), aside(go)) * 0.7), 1.8);
  },
  winch(L, t, p) { const h = t.def.hung; if (!h || 0.5 * t.def.mass * 12.25 < CRUSHES) return; const y = t.pos.y - t.half.y - floorUnder(L.w, t.pos); if (y - h.run < 1.4) L.place(t, p, 'falls', underneath(t), Math.max(y - HEAD, 0) / 3.5 + 0.05); },
  clutch(L, t, p) { if (t.on) return; const d = along(t.yaw + (t.def.faces ?? 0)), a = reach(box(t), d), half = reach(box(t), aside(d)); L.place(t, p, 'slides', lane(t.pos, d, a, a + 2.4, half * 0.9), 2, { live: false, remote: true }); },
  weight(L, t, p) { const o = THINGS[t.def.hangs], foot = t.pos.y - t.half.y, drop = foot - floorUnder(L.w, t.pos); if (o.mass * G * (drop - 0.2) >= CRUSHES) L.place(t, p, 'falls', round(off(t.pos, { x: 0, z: 1 }, t.half.z + 0.15), o.size[0] / 2 + BODY), fallTime(drop - HEAD) + 0.05); },
  charge(L, t, p) { const f = t.def.fires, d = along(t.yaw), from = { ...off(t.pos, d, t.half.z + 0.15), y: t.pos.y + t.half.y * 0.55 }; flies(L, t, p, 'blast', from, { ...d, y: f.rise ?? -0.03 }, 12, 0.12, f.delay, 0.3); },
  holdback(L, t, p) { const s = p.name.startsWith('hotel') ? -1 : 1; rolls(L, t, p, { x: 0, z: s }, 3, 4); },
  glide(L, t, p) { const v = t.def.glides, rounded = t.def.round === 'x', d = L.dir(t); if (v > 4.2 && iceAt(L.w, t.pos)) rolls(L, t, p, rounded ? { x: 0, z: Math.sign(d.z) } : d, v, 5, true); else rolls(L, t, p, rounded ? { x: 0, z: Math.sign(d.z) } : d, v); },
  ice_sheet(L, t, p) {
    const top = t.pos.y + t.half.y, on = q => Math.abs(q.x - t.pos.x) < t.half.x && Math.abs(q.z - t.pos.z) < t.half.z && Math.abs(q.y - top) < 1, near = L.w.people.find(q => q.target && !q.dead && on(q.pos)), holes = (t.holes ?? []).slice(-3); const onIce = q => ({ x: q.x, y: top, z: q.z }); for (const h of holes) L.place(t, p, 'water', round(h.at, 2.5), 0.3, { y: top, aim: onIce(h.at) });
    if (!holes.some(h => near && flat(h.at, near.pos) < 2.5)) L.place(t, p, 'water', round(near?.pos ?? t.pos, 2.5), 0.3, { y: top, aim: onIce(near?.pos ?? t.pos), live: false });
  },
  revolve(L, t, p) { const pivot = whole(t, 'pin'); if (t.def.swallows && pivot && !t.turning) L.place(t, t.holding ? pivot : p, 'gas', round(off(t.pos, along(t.outward ?? t.yaw), t.half.z + 0.6), 0.6), 40, { live: !!t.holding }); }
};

function wires(L, t, p) {
  if (!(p?.role === 'cable' ? fed(L.w, t) : L.w.powered(t))) return; const y = t.room.min.y;
  for (const q of L.w.puddles) { if (q.frozen || q.room !== t.room) continue; if (FLUIDS[q.fluid].conducts > 0.5 && earths(t, q.at, q.at.y, q.r) && q.r > 0.3) L.place(t, p, 'shock', round(q.at, q.r * 0.92), 0.15, { floor: true }); if (FLUIDS[q.fluid].ignite < 100 && !q.burning && Math.abs(t.pos.y - y) < 3 && flat(t.pos, q.at) < q.r + 0.6) L.place(t, p, 'fire', round(q.at, q.r * 0.9), 0.2); }
  for (const o of L.in(t.room)) if (o.def.bathes && o.litres > 0 && o !== t && o.gap(t.pos) <= 0.35) L.use(o, 'shock', ['bathe', 'relax', 'wash', 'chill'], p, { by: t, wait: 0.2 });
  for (const kind of ['gas', 'flour']) if (!t.room.outdoors && t.room.air[kind] / t.room.volume >= SPARKS) bursts(L, t, p, t.pos, Math.min(160, 30 + t.room.air[kind]), 0.1, 'gas');
}

const WATERY = ['bathe', 'relax', 'wash', 'chill'], SHOWS = new Set(['look', 'admire', 'repair']), HANDS_OFF = new Set(['look', 'admire', 'repair', 'clean', 'deliver', 'guard']), SHUT_IN = ['open', 'hide', 'relax', 'use', 'chill', 'cook', 'look'];
const hard = (L, t, at, far) => L.in(t.room).some(o => o !== t && o.def.mass > 60 && !o.def.soft && !o.def.bathes && !o.lit && o.gap({ x: at.x, y: at.y + 0.5, z: at.z }) <= far);

function handled(L, t) {
  if (t.set?.kind === 'frosted') return;
  const d = t.def, w = L.w, hands = d.draws.filter(v => !SHOWS.has(v)), on = whole(t, 'switch'), jam = t.has('support') && t.parts.hinge && !t.parts.hinge.broken ? t.parts.hinge : whole(t, 'latch'), sticks = { armed: t.jammed, wait: 0.2 }, ready = fed(w, t), due = waiting(t)?.map(x => x.part) ?? [], held = role => whole(t, role) ?? Object.values(t.parts).find(q => q.role === role && due.includes(q.name)) ?? null, dial = held('switch'), quick = dial && (THERMOSTATS.has(dial.name) || HURRIES.has(dial.name) || !t.on) ? dial : null;
  const bed = coveredBy(t); if (bed) {
    const lain = ['sleep', 'sit'], on = !!L.users.get(bed)?.some(q => abed(bed, q)); if (bites(w, t)) L.use(bed, 'shock', lain, null, { by: t, armed: true, next: CLIMB, wait: 0.1 }); L.use(bed, 'shock', lain, held('cable'), { by: t, ready: ready && on, wait: 0.1 }); L.use(bed, 'fire', ['sleep'], dial, { by: t, ready: ready && on, armed: !!t.burning || ready && t.runaway, wait: 5 });
  } else if (t.charged || t.live && w.powered(t)) L.use(t, 'shock', d.draws, null, { armed: true, next: true, wait: 0.1 }); else if (t.live && w.circuits.get(t.room.circuit).on) L.use(t, 'shock', d.draws.filter(v => !['admire', 'look', 'warm'].includes(v)), null, { armed: true, next: true, wait: 0.1, wet: true });
  if (d.grabs && !d.bathes && !d.traps && d.mount !== 'ceiling') { const p = held('grab') ?? quick, set = { ready, armed: ready && !!(t.runaway || t.surprise), wait: 0.8, remote: ready }; if (!d.trips) L.use(t, 'blade', hands, p, set); else if (hard(L, t, t.pos, 1.5)) L.use(t, 'drop', hands, p, set); }
  if (d.shakes) L.use(t, 'blade', ['jiggle'], held('grab'), { ready, armed: ready && !!broken(t, 'grab'), wait: 0.8 });
  if (d.bathes && t.litres > 40) { if (d.grabs) L.use(t, 'water', WATERY, held('grab'), { ready, armed: ready && !!broken(t, 'grab'), wait: 4.5 }); if (whole(t, 'step') || broken(t, 'step')) L.use(t, 'water', WATERY, whole(t, 'step'), { armed: !!broken(t, 'step'), wait: 5 }); if (d.sets) L.use(t, 'fire', WATERY, dial, { ready, armed: !!t.set || ready && t.runaway, wait: 28 }); }
  if (d.traps && !d.trick && !d.drops && !d.posts) {
    const stove = d.opening && L.in(t.room).some(o => o.lit && o.def.vents === 'steam' && o.gap(t.pos) <= 8);
    if (d.grabs) L.use(t, 'blade', SHUT_IN, jam, sticks); else if (d.chills && t.has('switch')) L.use(t, 'gas', SHUT_IN, jam, { ...sticks, wait: 40 }); else if (stove) L.use(t, 'fire', SHUT_IN, jam, { ...sticks, wait: 62 });
    else if (d.fills) L.use(t, 'water', ['wash'], t.jammed ? whole(t, 'clog') ?? on : jam, { ready: t.jammed || !!t.blocked, armed: t.jammed && !!t.blocked, wait: 20 }); if (!d.fills && !d.chills && !d.opening && !d.airless && dial && THERMOSTATS.has(dial.name) || t.runaway) L.use(t, 'fire', ['relax'], dial, { ready, armed: ready && t.runaway, wait: 11 });
    if (d.airless) L.use(t, 'gas', ['relax'], t.blocked ? whole(t, 'spring') : whole(t, 'clog'), { ready: !!t.blocked || !!t.shut, armed: !!t.blocked && !!t.shut, wait: 27 });
  }
  if (d.posts?.fish) L.use(t, 'gas', ['fish'], t.jammed ? whole(t, 'flue') : whole(t, 'latch'), { ready: t.lit && (t.jammed || !!broken(t, 'flue')), armed: t.lit && t.jammed && !!broken(t, 'flue'), wait: 14 });
  if (d.springs === 'folds' && !t.folded) L.use(t, 'gas', ['sleep'], whole(t, 'spring'), { wait: 43 }); if (d.springs === 'flings' && hard(L, t, t.pos, 1.5)) L.use(t, 'drop', ['jiggle'], whole(t, 'spring'), { wait: 0.2 });
  if (d.trick) L.use(t, 'blade', [d.trick.verb], broken(t, 'safety') ? whole(t, 'trip_cord') : whole(t, 'safety'), { armed: !!broken(t, 'safety') && t.has('trip_cord'), wait: broken(t, 'safety') ? 0.2 : d.trick.at });
  if (d.draws.includes('shave')) L.use(t, 'blade', ['shave'], Object.values(t.parts).find(p => !p.broken), { after: 1, wait: 0.3 });
  if (d.draws.includes('exercise') && !d.grabs) L.use(t, 'falls', ['exercise'], whole(t, 'support') ?? whole(t, 'loose'), { armed: !!(broken(t, 'support') || broken(t, 'loose')), wait: 0.7 });
  if (d.rocks && whole(t, 'pin')) L.use(t, 'falls', ['gamble'], whole(t, 'pin'), { wait: 5 });
  if (d.fails === 'bursts' && !(t.fluidTemp > 60)) L.use(t, 'blast', d.draws.filter(v => !HANDS_OFF.has(v)), whole(t, 'clog') ?? whole(t, 'fault'), { armed: !!t.fault, wait: 0.9 });
  const depth = below => { const y = floorUnder(w, { x: t.pos.x, y: below, z: t.pos.z + 1.4 }); return Number.isFinite(y) ? t.room.min.y - y : 0; }; if (d.guards_drop && t.fixed && depth(t.pos.y - 2) > KILLING_DROP) { const verbs = [...new Set([...d.draws, ...(L.asks.get(t) ?? [])])].filter(v => v !== 'repair'), firm = v => t.weak || !SPILLS.has(v), bolts = whole(t, 'support'); L.use(t, 'drop', verbs.filter(firm), bolts, { armed: t.weak, wait: 0.1 }); L.use(t, 'drop', verbs.filter(v => !firm(v)), bolts, { ready: false }); if (t.weak) { const b = box(t), deep = (RAIL_REACH + b.z) / 2, k = Math.sign(dot({ x: (t.room.min.x + t.room.max.x) / 2 - t.pos.x, z: (t.room.min.z + t.room.max.z) / 2 - t.pos.z }, b.Z)) || 1; L.place(t, null, 'drop', area(off(t.pos, b.Z, k * deep), b.X, b.x, b.Z, deep), 0.8, { rail: t }); } }
  if (d.drops && depth(t.room.min.y - 1) > KILLING_DROP) L.use(t, 'drop', ['open', 'use'], whole(t, 'latch'), { armed: t.open, wait: 1.1 });
  if (d.draws.includes('ride')) rides(L, t); food(L, t);
}

function rides(L, t) {
  const d = t.def, w = L.w, up = t.pos.y - t.half.y - floorUnder(w, t.pos), kind = d.tour?.kind, one = (k, p, more) => p && L.use(t, k, ['ride'], p, more);
  if (d.mount === 'cable') return whole(t, 'brake') ? one('drop', whole(t, 'brake'), { wait: 3, ready: t.has('support') }) : one('drop', whole(t, 'support'), { ready: up > KILLING_DROP, wait: 1 });
  if (kind === 'loop') one('slides', whole(t, 'boom'), { wait: 0.1 }); else if (kind === 'wire') one('drop', whole(t, 'brake'), { wait: 4 }); else if (kind === 'rise') one('drop', whole(t, 'skin'), { ready: up > 5, wait: 1.5 });
  if (d.bucks) one('drop', whole(t, 'burst') ?? whole(t, 'switch'), { ready: !whole(t, 'burst') && L.free(t, { ...t.pos, y: t.room.min.y + 0.7 }, along(t.yaw), 5) < 4.8, wait: 2 }); if ((d.animals === 'horses' || d.drives) && hard(L, t, { ...t.pos, y: t.room.min.y }, 2.8)) one('slides', d.drives ? whole(t, 'switch') ?? whole(t, 'brake') : whole(t, 'latch'), { wait: 0.2 });
}

const tasty = t => t.def.dish || t.def.draws.some(v => v === 'eat' || v === 'drink'), MOUTH = ['eat', 'drink'];
function food(L, t) {
  const d = t.def, w = L.w; if (d.medicine) L.use(t, 'food', ['use'], whole(t, 'message'), { armed: !!broken(t, 'message'), ready: false, next: true, wait: 10 }); if (!tasty(t)) return;
  if (t.poison) L.use(t, 'food', MOUTH, null, { armed: true, next: true, wait: 12 }); else { const tin = L.in(t.room).find(o => o.def.dusts?.does === 'poison' && whole(o, 'dust') && o.def.dusts.r >= t.gap(o.pos)); if (tin) L.use(t, 'food', MOUTH, whole(tin, 'dust'), { by: tin, taken: true, wait: 12 }); }
  if (d.chokes) L.use(t, 'food', ['eat'], Object.values(t.parts).find(p => !p.broken), { after: 1, wait: 15 }); if (t.fluid?.chills) L.use(t, 'food', ['drink'], whole(t, 'valve'), { armed: !t.has('valve'), ready: false, next: true, wait: 2 });
  const allergy = t.tainted ?? d.allergen, victim = allergy && w.people.find(p => !p.dead && p.traits.allergy === allergy); if (victim) L.use(t, 'food', MOUTH, whole(t, 'message'), { armed: !!t.tainted || mayEat(victim, t), ready: false, next: true, allergy, wait: 31 });
}

// Where running water will have spread once it is live: it needs to reach a bare cable, or something with power that it soaks. A fuse ends it a second and a half later.
function swells(L, t) {
  const w = L.w, f = t.fluid, c = w.circuits.get(t.room.circuit); if (!(t.leak > 0) || !(t.litres > 0) || !f || f.airborne || !(f.conducts > 0.5) || !c.on) return null; const to = lands(t), old = w.puddles.find(q => q.fluid === t.def.holds.fluid && q.room === t.room && !q.flight && flat(q.at, to) < q.r + 0.2) ?? null, wet = to.r ? patch(old ?? { at: to, r: 0 }, to) : { at: old?.at ?? to, r: old?.wide ?? 0 }; if (old?.frozen) return null;
  const y = t.room.min.y, at = { x: wet.at.x, y, z: wet.at.z }, have = old?.litres ?? 0, when = r => { const need = r <= wet.r ? 0 : Math.max(0, r * r * 5 - have); return r > 5 || need > t.litres ? Infinity : need / t.leak; }, first = charges(L, t.room, at, y, when, t.type === 'sprinkler');
  if (!(first <= FORESEES)) return null; const last = c.trip ?? first + (c.fused ? FUSE : FORESEES); return { old, at, first, r: Math.min(5, Math.max(size(have + Math.min(t.leak * last, t.litres)), wet.r)) * 0.92 };
}

function already(L) {
  const w = L.w, grown = new Map(); for (const t of w.things.values()) { const s = !t.gone && !t.carrier && t.leak > 0 ? swells(L, t) : null; if (s?.old?.live) grown.set(s.old, s.r); else if (s) L.place(t, null, 'shock', round(s.at, s.r), s.first, { live: false, floor: true, y: s.at.y + 0.1, grows: s.r }); }
  for (const q of w.puddles) { const t = q.cause?.thing ?? null, more = { live: true, y: q.at.y + 0.1 }; if (q.live && !q.frozen) L.place(t, null, 'shock', round(q.at, q.r * 0.95), 0, { ...more, floor: true, grows: grown.get(q) }); if (q.burning) L.place(t, null, 'fire', round(q.at, Math.max(q.r * 0.9, 0.4)), 0, more); if (q.fuming) L.place(t, null, 'gas', round(q.at, q.r + 1.5), 0, more); }
  for (const f of L.fires) if (f.self?.burning && f.self.half) L.place(f.self, null, 'fire', round(f.at, f.r * 0.7 + Math.min(f.box.x, f.box.z)), 0);
  for (const r of w.rooms.values()) for (const [kind, thick] of [['monoxide', 0.012], ['fumes', 0.008], ['coolant', 0.03]]) if (r.air[kind] / r.volume > thick) { const t = L.in(r).find(o => o.venting && o.def.vents === kind) ?? null, at = { x: (r.min.x + r.max.x) / 2, z: (r.min.z + r.max.z) / 2 }; L.place(t, null, 'gas', area(at, { x: 1, z: 0 }, (r.max.x - r.min.x) / 2 - 0.3, { x: 0, z: 1 }, (r.max.z - r.min.z) / 2 - 0.3), 0, { live: true, y: r.min.y + 0.1 }); }
}

const same = (a, b) => a.thing === b.thing && a.kind === b.kind && a.use === b.use && flat(a.spot, b.spot) < 0.3 && (!a.verbs || a.verbs[0] === b.verbs[0]);
const started = (w, t) => !!snatches(w, Object.create(t, { surprise: { value: true }, on: { value: true } }));
function snags(L, t, p) { if (!t.def.grabs || !fed(L.w, t)) return; const b = box(t); L.place(t, p, 'blade', area(t.pos, b.X, b.x + 0.6, b.Z, b.z + 0.6), 0.1, { walks: true, remote: started(L.w, t) }); }
function jumps(L, t, p, wait, live = true) { if (t.parts[t.def.arcs].broken) return; const top = { x: t.pos.x, y: t.pos.y + t.half.y * 0.8, z: t.pos.z }, r = Math.min(1.5, ...L.w.near(top, 1.6, o => o !== t && o.def.mass > 0.3 && o.materials().some(m => m.conducts === 1)).map(o => o.gap(top) + 0.2)); if (r > t.half.z + 0.3) L.place(t, p, 'shock', round(t.pos, r), wait, { live, nearest: L.w.people }); }
function running(L, t) { if (t.def.arcs && t.on && broken(t, 'safety') && !(t.charge > 0.6)) jumps(L, t, null, CHARGES * (1 - (t.charge ?? 0))); if (t.venting && t.def.vents === 'steam') steams(L, t, null); const loose = snatches(L.w, t); if (loose) snags(L, t, loose); if (t.runaway) heats(L, t, null, true); if (t.blocked && t.def.pressurised?.after && L.w.powered(t) && whole(t, 'pressure') && t.litres > 0) bursts(L, t, null, t.pos, t.def.pressurised.power, t.def.pressurised.after - (t.pressure ?? 0)); if (t.def.pit && (t.open || t.weak)) { const b = box(t); L.place(t, null, 'drop', area(t.pos, b.X, b.x - 0.12, b.Z, b.z - 0.12), 0.1, { live: !t.open }); } }

export function dangers(w, eye = EYE, only = null) {
  const L = new Look(w, eye); for (const t of only ? [only] : w.things.values()) { if (t.gone || t.carrier && t.carrier.wields?.thing !== t) continue; const dial = !(t.def.grabs && t.on) && Object.values(t.parts).find(p => p.role === 'switch'); for (const p of Object.values(t.parts)) if (!p.broken) { const from = L.out.length; PARTS[p.role]?.(L, t, p); if (p === dial) for (const d of L.out.slice(from)) d.remote = true; } handled(L, t); const n = L.out.length; running(L, t); for (const d of L.out.slice(n)) d.armed = true; } if (!only) { const n = L.out.length; already(L); for (const d of L.out.slice(n)) d.armed = true; }
  const eagles = [...w.things.values()].filter(t => t.def.keeps && !t.flown && !t.gone); if (eagles.length) for (const d of L.out) if (d.thing && !d.verbs && !d.armed) d.eagles = eagles.filter(t => t !== d.thing);
  const kept = []; for (const d of L.out) { const i = kept.findIndex(k => same(k, d)); if (i < 0) { kept.push(d); continue; } const armed = d.armed || kept[i].armed; if (d.live && !kept[i].live || d.live === kept[i].live && d.wait < kept[i].wait) kept[i] = d; if (armed) kept[i].armed = true; } return kept;
}

const middle = ({ spot, span: { x, z } }, at) => { const n = x * x + z * z, k = n ? clamp(((at.x - spot.x) * x + (at.z - spot.z) * z) / n, -1, 1) : 0; return { x: spot.x + x * k, y: spot.y, z: spot.z + z * k }; };
const LEAVES = -0.15;
// Whether the outline of what rolls passes over a place on its way: a line from there back to it meets it. A corner that stands out catches people beside it too. Whoever touches it already is only hit where it does not leave them.
function passes({ r, rolls: { d, hull } }, { x, z }) {
  const q = { x: x - hull.at.x, z: z - hull.at.z }, k = r / hull.r; if (dot(q, d) < hull.first) return false; let lo = 0, hi = hull.most, way = q; for (const [n, half] of [[hull.X, hull.x], [hull.Z, hull.z]]) { const far = (half + hull.brush) * k, on = dot(q, n), v = dot(d, n), side = clamp(on, -half, half); way = { x: way.x - side * n.x, z: way.z - side * n.z }; if (Math.abs(v) < 1e-6) { if (Math.abs(on) > far) return false; } else { const a = (on - far) / v, b = (on + far) / v; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); } } if (lo === 0) { const off = Math.hypot(way.x, way.z); if (off < 1e-6 || dot(way, d) < LEAVES * off) return false; } return lo <= hi;
}
export const gap = (d, at) => (Math.abs(at.y - d.spot.y) > 1 ? Infinity : d.rolls?.hull && passes(d, at) ? 0 : Math.max(0, flat(at, middle(d, at)) - d.r));
export const toEdge = (d, at) => { const m = middle(d, at), k = d.r / Math.max(flat(at, m), d.r); return { x: m.x + (at.x - m.x) * k, y: d.spot.y, z: m.z + (at.z - m.z) * k }; };
export const ready = d => d.live && !d.mild && d.kind !== 'fire' && (d.wait <= NOW || !!d.taken);
export const elsewhere = d => !!d.thing?.room && !!d.room && !d.verbs && (d.room !== d.thing.room || d.thing.def.mount === 'roof' && d.thing.pos.y - d.spot.y > 5);
export const covers = (d, at) => gap(d, at) === 0;
export const shares = (d, room) => !d.room || !room || d.room === room || d.room.outdoors && room.outdoors;
// Until they are up again they are hit from further off.
const LYING = 0.35, UP = 1.9, TOO_LATE = 0.8, tooLate = (d, at) => (d.rolls ? dot({ x: at.x - d.rolls.from.x, z: at.z - d.rolls.from.z }, d.rolls.d) < TOO_LATE : d.wait < 0.2);
const flees = (d, p, at) => !!d.eagles?.length && !tooLate(d, at) && d.eagles.some(t => { const to = driven(t.world, t, { kind: 'shot', at: d.thing.pos, room: d.thing.room }, p, at); return to && gap(d, to) > (arrives(d, p, to) < UP ? LYING : 0); });
const within = (u, d) => u?.thing === d.use && d.verbs.includes(u.verb);
const dips = (d, p, at) => p.path.length > 0 && d.wait > 0.2 && p.world.near({ x: at.x, y: at.y + 0.5, z: at.z }, 1.6, o => o.def.bathes && o.litres > 40).length > 0;
export const catches = (d, p, at = p.pos) => (d.verbs ? (!d.allergy || p.traits.allergy === d.allergy) && (!d.wet || !!p.wet) && (within(lodged(p), d) && (!d.next || p.using?.t < (d.next === true ? 0.3 : d.next)) || !!d.next && p.goal?.use === d.use) : (!d.walks || p.path.length > 0) && (!d.rail || leansNext(d.rail.world, p, d.rail)) && !(d.floor && (feet(p) === null && !(d.kind === 'shock' && wired(p)) || dips(d, p, at))) && shares(d, p.room) && covers(d, at) && !flees(d, p, at) && !d.nearest?.some(q => q !== p && !q.dead && q.room === p.room && flat(q.pos, d.spot) < flat(at, d.spot)));
