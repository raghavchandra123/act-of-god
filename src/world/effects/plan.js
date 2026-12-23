import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MATERIALS } from '../../sim/materials.js';

export const SPARK_AT = 0.12;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), abs = Math.abs;

export const spread = (r, want, dt) => want >= r ? Math.min(want, r + dt * (1.5 + 3.2 * (want - r))) : Math.max(want, r - dt * (0.15 + 2 * (r - want)));
export const flight = (drop, rise) => drop <= 0 ? 0 : (rise + Math.sqrt(rise * rise + 19.62 * drop)) / 9.81;

const POUR = { water: { low: 0, high: 1, last: 0.10 }, oil: { low: 0.45, high: 0.62, last: 0.80 }, cheese: { low: 0.35, high: 0.30, last: 0.05, thick: true }, chocolate: { low: 0.35, high: 0.34, last: 0.05, thick: true }, mud: { low: 0.15, high: 0.50, last: 0.08, thick: true } };
export function toward(lamps, p) { let best = 0, d = { x: 0, z: 0 }; for (const l of lamps) { const x = l.x - p.x, z = l.z - p.z, n = Math.hypot(x, z), k = l.power / (1 + n * n + (l.y - p.y) ** 2); if (k > best && n > 0.01) { best = k; d = { x: x / n, z: z / n }; } } return d; }
export const trail = (a, s) => Math.min(0.022, 3.2 * a.thick / Math.max(0.4, Math.hypot(a.vx, a.vy - 9.81 * s * a.T, a.vz))) / a.T;

export function crown(t, o, B, fluid, random = Math.random, spilt = 1) {
  const k = POUR[fluid] ?? POUR.water, force = k.low + (1 - k.low) * Math.min(1, (t.mass / 75) ** 0.4), room = Math.min(1, Math.sqrt(B.x * B.z) / 0.35), c = Math.cos(o.yaw), s = Math.sin(o.yaw), mid = B.at ?? o.pos, dx = t.pos.x - mid.x, dz = t.pos.z - mid.z, foot = o.pos.y - o.half.y, low = B.at ? B.rim : 0, r = Math.hypot(t.half.x, t.half.z) * 0.9 + 0.03 + 0.14 * force, rx = Math.min(r, B.x * 0.9), rz = Math.min(r, B.z * 0.9);
  const lx = clamp(dx * c - dz * s, rx - B.x * 0.95, B.x * 0.95 - rx), lz = clamp(dx * s + dz * c, B.off + rz - B.z * 0.95, B.off + B.z * 0.95 - rz), place = (x, z) => ({ x: mid.x + x * c + z * s, z: mid.z - x * s + z * c }), under = B.lid ? (B.lid - B.level) * 0.78 : 9, high = Math.min(under, (0.10 + 0.74 * force) * k.high * Math.sqrt(room)), top = Math.min(under, (0.25 + 1.20 * force) * Math.min(1, k.high * 1.2) * Math.sqrt(room)), n = k.thick ? Math.round(3 + (5 + 6 * room) * force) : Math.round(10 + 80 * force), arcs = [], runs = [];
  for (let i = 0; i < n; i++) {
    const big = k.thick || i < n * 0.17, some = i < n * 0.52, a = (i * 0.618 + 0.1 * random()) * 6.283, ox = Math.sin(a), oz = Math.cos(a), up = Math.sqrt(19.62 * top) * (big ? 0.60 + 0.40 * random() : some ? 0.50 + 0.45 * random() : 0.35 + 0.45 * random()), x = lx + ox * rx, z = lz + oz * rz, back = up / 4.905, out = (big ? 0.10 : 0.16) + (big ? 0.24 : 0.34) * random(); let vx = ox * up * out + ox * 0.25, vz = oz * up * out + oz * 0.25;
    const front = vz > 0 ? (B.off + B.z - z) / vz : 9, edge = Math.min(vx ? ((vx > 0 ? B.x : -B.x) - x) / vx : 9, vz < 0 ? (B.off - B.z - z) / vz : front), over = edge < back && (!B.lid || edge === front) && up * edge - 4.905 * edge * edge > B.rim - B.level + 0.02; if (!over && edge < back) { vx *= edge / back * 0.95; vz *= edge / back * 0.95; }
    arcs.push({ ...place(x, z), y: foot + B.level, vx: vx * c + vz * s, vy: up, vz: vz * c - vx * s, T: over ? (up + Math.sqrt(Math.max(0, up * up + 19.62 * (B.level - low)))) / 9.81 : back, over, ox: ox * c + oz * s, oz: oz * c - ox * s, thick: k.thick ? (0.020 + 0.016 * random()) * (0.75 + 0.75 * room) : (big ? 0.026 + 0.026 * random() : some ? 0.011 + 0.012 * random() : 0.004 + 0.005 * random()) * (0.30 + 0.70 * force) * (0.55 + 0.45 * room), gone: big || some && i % 2 ? 1 : (some ? 0.62 : 0.40) + 0.03 * (i % 7), wait: random() * k.last });
  }
  const { x: hx, z: hz } = o.half, pours = !spilt || B.at || force * room < 0.3 || k.thick ? 0 : Math.round(16 * force); for (let i = 0; i < pours; i++) { const long = hx / (hx + hz), side = !!B.lid || (i * 0.618) % 1 < long, way = i % 2 && !B.lid ? -1 : 1, u = (random() * 1.8 - 0.9), x = side ? u * hx : way * hx, z = side ? way * hz : u * hz, v = 0.10 + 0.22 * random(), vx = side ? 0 : way * v, vz = side ? way * v : 0; runs.push({ ...place(x, z), y: foot + B.rim, vx: vx * c + vz * s, vy: 0, vz: vz * c - vx * s, T: flight(B.rim, 0), thick: 0.016 + 0.034 * random(), wait: 0.22 + 0.55 * random(), span: 0.30 + 0.60 * random() }); }
  return { force, low: foot + low, wall: { ...place(lx, lz), y: foot + B.level, yaw: o.yaw, rx, rz, high, flare: B.lid ? 0.05 : (0.08 + 0.30 * force) * room, last: 0.34 + 0.24 * force }, arcs, runs };
}

export function extent(t) {
  const { x, y, z, w } = t.body.rotation(), h = t.half, row = (a, b, c) => abs(a) * h.x + abs(b) * h.y + abs(c) * h.z;
  return { x: row(1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)), y: row(2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)), z: row(2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)) };
}

export function blaze(h, { grow = 1, others = 0 } = {}) {
  const wide = 2 * h.x, deep = 2 * h.z, high = 2 * h.y, tall = Math.min(3.4, (0.42 + 0.7 * Math.sqrt(wide * Math.max(deep, 0.35)) + 0.22 * high) * (1 + 0.16 * Math.min(others, 5))) * (0.35 + 0.65 * grow), w = tall * 0.62;
  const n = clamp(Math.ceil(wide / (w * 0.40)), 2, 9), rows = clamp(Math.round(high / 0.9), 1, 3), broad = j => Math.max(w * (0.78 + 0.42 * j), wide * 0.88 / Math.max(1, n - 1) * 1.5), sheets = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const j = ((i * 5 + r * 3) % 7) / 6, k = n > 1 ? i / (n - 1) * 2 - 1 : 0; sheets.push({ x: k * h.x * 0.88, y: h.y * 0.85 - r / rows * high * 0.95 - j * (r ? 0.45 * high / rows : 0.06 * tall), z: r ? h.z + 0.03 : (j - 0.4) * deep * 0.7, w: broad(j), tall: Math.max(1.35 + 0.35 * (1 - j), r ? high / rows * (1.1 + 0.7 * grow) / broad(j) : 0), seed: (i * 0.37 + r * 1.71) % 5 }); }
  return { tall, sheets };
}

export function fill(kind, conc) {
  if (!(conc > 0.0015)) return null; if (kind === 'gas' || kind === 'flour') { const k = conc / SPARK_AT; const d = clamp((k - 0.70) / 0.20, 0, 1); return { level: Math.min(1.15, 0.08 + k * 1.07), density: Math.min(1, 0.3 + 0.7 * k), danger: d * d * (3 - 2 * d) }; }
  const k = 1 - Math.exp(-conc * { smoke: 16, steam: 20, powder: 26, fumes: 24 }[kind]); return kind === 'steam' ? { level: 0.12 + k * 0.72, density: 0.08 + 0.92 * k } : { level: 0.14 + k * 1.01, density: 0.3 + 0.7 * k };
}

export function cloudOf(litres) { const k = Math.min(1, Math.cbrt(litres / 600)); return { reach: 0.9 + 1.7 * k, puffs: Math.round(20 + 6 * k), life: 5.5 + 2.5 * k }; }

export function look(q) { if (q.snow && q.frozen) return 'snow'; for (let e = q.cause, i = 0; e && i < 9; e = e.cause, i++) if (e.thing?.def?.holds?.fluid === q.fluid) return e.thing.type === 'chocolate_fountain' ? 'chocolate' : q.fluid; return q.fluid; }

export const BLOWN = { reach: 10, speed: 26, drag: 26 / 11 };
export const gale = (litres, blew) => { const k = Math.min(1, Math.max(0, blew) * 2); const s = litres > 0 ? k : 0; return { core: 110 * s, puffs: 64 * s, streaks: 70 * s, grains: 45 * s, flakes: (litres > 0 ? 40 : 8) * k }; };
export const metered = (rate, dt, carry = 0) => { const sum = carry + rate * Math.min(dt, 0.1), n = Math.floor(sum + 1e-9); return { n, carry: Math.max(0, sum - n) }; };
export const strikes = (was, now, side, y, m) => was < m.k && now >= m.k && Math.abs(side - m.side) < 0.36 && y < m.top;
export const airborne = run => -Math.log(1 - Math.min(run, BLOWN.reach) * BLOWN.drag / BLOWN.speed) / BLOWN.drag;
export function clearRun(p, d, room) {
  const to = (a, lo, hi) => d[a] > 1e-6 ? (hi - p[a]) / d[a] : d[a] < -1e-6 ? (lo - p[a]) / d[a] : Infinity; let wall; if (room.outdoors) { wall = d.z < -1e-6 && p.z > 0 ? p.z / -d.z : BLOWN.reach; const x = p.x + d.x * wall; if (x < -40 || x > 34) wall = BLOWN.reach; } else wall = Math.min(to('x', room.min.x, room.max.x), to('z', room.min.z, room.max.z));
  return Math.min(BLOWN.reach, Math.max(0.5, wall));
}

export const dustOf = t => !t || Object.values(t.parts).some(p => MATERIALS[p.material].becomes) ? 'snow' : 'dust';

const MARK = { wood: 'walnut oak ebony pine panel timber timber_light parquet cedar bread cheese choc', metal: 'gold brass iron steel chrome copper paint_red paint_green paint_navy paint_cream', plaster: 'plaster damask_green damask_red damask_blue damask_gold ceiling stucco panel_white wax paper', stone: 'marble stone porcelain cobalt checker tile slab rubble slate flag bone white', snow: 'snow', cloth: 'red velvet green navy linen cream leather black rubber leaf needle petal fur canvas meat pink lime orange wine amber carpet carpet_blue', ice: 'ice', glass: 'glass crystal mirror bulb screen ember bottle pane readout led tube_red tube_amber tube_green tube_blue neon uv' };
const MARKS = new Map(Object.entries(MARK).flatMap(([mark, names]) => names.split(' ').map(n => [n, mark])));
export function markOf(surface) { const m = MARKS.get(surface); if (!m) throw new Error(`No bullet mark for ${surface}`); return m; }

const OUTLET = new Set(['valve', 'vent', 'vessel', 'flame', 'pressure']);
export function escape(t) {
  const runs = t.leak > 0 && t.litres > 0; if (!runs && !t.venting) return null; const part = Object.values(t.parts).filter(p => p.broken && OUTLET.has(p.role)).sort((a, b) => (b.role === 'valve') - (a.role === 'valve'))[0];
  return { fluid: runs ? t.def.holds.fluid : t.def.vents ?? 'coolant', part: part?.name ?? null };
}

export function wicks(model, def) {
  const { geometry: g, parts, surfaces } = model, P = g.attributes.position, S = g.attributes.surf, T = g.index.array, ember = surfaces.findIndex(s => s[0] === 'ember'), burns = new Set(def.parts.filter(p => p.role === 'flame').map(p => parts.indexOf(p.name))), boxes = parts.map(() => new THREE.Box3()), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) boxes[S.getY(i)]?.expandByPoint(v.fromBufferAttribute(P, i));
  const own = {}; boxes.forEach((b, k) => { if (b.isEmpty()) return; const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); own[parts[k]] = { x: c.x, y: c.y, z: c.z, hx: s.x / 2, hy: s.y / 2, hz: s.z / 2 }; });
  const flames = [], stars = [], hide = new Set(); if (ember < 0 || !burns.size) return { flames, stars, parts: own, hide };
  const root = new Map(), at = new Map(), find = i => { while (root.get(i) !== i) { root.set(i, root.get(root.get(i))); i = root.get(i); } return i; }, add = i => { if (root.has(i)) return; root.set(i, i); const k = [P.getX(i), P.getY(i), P.getZ(i)].map(q => Math.round(q * 5000)).join(); if (at.has(k)) root.set(i, find(at.get(k))); else at.set(k, i); };
  const faces = []; for (let t = 0; t < T.length; t += 3) if (S.getX(T[t]) === ember && burns.has(S.getY(T[t]))) { faces.push(t); for (let k = 0; k < 3; k++) add(T[t + k]); const r = find(T[t]); for (let k = 1; k < 3; k++) root.set(find(T[t + k]), r); }
  const lumps = new Map(); for (const i of root.keys()) { const r = find(i); if (!lumps.has(r)) lumps.set(r, []); lumps.get(r).push(i); }
  const gone = new Set(), box = new THREE.Box3(), top = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  for (const [r, L] of lumps) {
    box.makeEmpty(); for (const i of L) box.expandByPoint(v.fromBufferAttribute(P, i)); box.getSize(size); box.getCenter(mid); const h = size.y, w = Math.max(size.x, size.z); if (parts[S.getY(L[0])] === 'sparkler') { gone.add(r); const s = stars.find(s => Math.hypot(s.x - mid.x, s.y - mid.y, s.z - mid.z) < 0.09); if (!s) stars.push({ x: mid.x, y: mid.y, z: mid.z }); continue; }
    top.makeEmpty(); for (const i of L) { v.fromBufferAttribute(P, i); if (v.y > box.max.y - h * 0.12) top.expandByPoint(v); } const tip = top.isEmpty() ? 0 : Math.max(top.max.x - top.min.x, top.max.z - top.min.z); if (h < w * 1.25 || tip > w * 0.42) continue;
    gone.add(r); flames.push({ x: mid.x, y: box.min.y, z: mid.z, h, w, part: parts[S.getY(L[0])] });
  }
  for (const t of faces) if (gone.has(find(T[t]))) hide.add(t / 3); return { flames, stars, parts: own, hide };
}

export function tuck(g, hide) {
  if (!hide.size) return; const I = g.index.array, G = g.groups[0], keep = [], away = []; for (let t = G.start; t < G.start + G.count; t += 3) (hide.has(t / 3) ? away : keep).push(I[t], I[t + 1], I[t + 2]);
  I.set(keep.concat(away), G.start); g.index.needsUpdate = true; g.boundsTree = new MeshBVH(g, { indirect: true }); G.count = keep.length;
}

export function brightest(p, lamps) { let best = null, most = 0; for (const l of lamps) { const s = l.power / (2 + (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2); if (s > most) { most = s; best = l; } } return best; }
export function shardsOf(p, { at, dir, speed }, floors, random = Math.random) {
  const w = p.x1 - p.x0, h = p.y1 - p.y0, n = clamp(Math.round(w * h * 10), 50, 120), out = [];
  for (let i = 0; i < n; i++) { const x = p.x0 + random() * w, y = p.y0 + random() * h, near = 1 / (0.5 + Math.hypot(x - at.x, y - at.y)), side = random() < 0.84 ? dir : -dir, big = random(); out.push({ x, y, z: (p.z ?? 0) + side * 0.03, vx: (x - at.x) * near * (0.4 + random()), vy: (y - at.y) * near * 0.6 + random() * 0.6 - 0.5, vz: side * (0.35 + random() * 0.7 + Math.min(9, speed) * near * 0.45 * random()), s: 0.045 + big ** 6 * 0.28, wait: Math.min(0.35, Math.hypot(x - at.x, y - at.y) * 0.05 + random() * 0.12), floor: side < 0 ? floors.inside : floors.outside }); }
  return out;
}
