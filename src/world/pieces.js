import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { DT } from '../sim/world.js';
import { MATERIALS } from '../sim/materials.js';
import { INDEX } from './light.js';
import { GLASSY } from './surfaces.js';
import { withBVH } from './props.js';
import { MeshBVH } from 'three-mesh-bvh';

export const MAX = 60;
const SHARE = 2, PARCEL = 1800, SPILL = 36, CRUMB = 0.028, WALL = 1, LOOSE = 2, FURNITURE = 0x3ffc, ALL = WALL | FURNITURE | LOOSE, G = 9.81, group = (own, meets) => (own << 16) | meets;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const extent = l => [l.hi[0] - l.lo[0], l.hi[1] - l.lo[1], l.hi[2] - l.lo[2]], diag = l => Math.hypot(...extent(l)), centre = l => [0, 1, 2].map(a => (l.lo[a] + l.hi[a]) / 2);
const room3 = l => extent(l).reduce((a, b) => a * Math.max(b, 0.001), 1), cell = (x, y, z) => ((Math.round(x * 5000) + 65536) * 131072 + Math.round(y * 5000) + 65536) * 131072 + Math.round(z * 5000) + 65536;
const sets = () => { const up = [], root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; return { root, add: () => up.push(up.length) - 1, tie: (a, b) => { up[root(a)] = root(b); } }; };
const bundle = (list, key) => { const by = new Map(); list.forEach((l, i) => { const k = key(l, i), had = by.get(k); had ? had.push(l) : by.set(k, [l]); }); return [...by.values()]; };

function bounds(P) { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < P.length; i++) { const a = i % 3, v = P[i]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; } return { lo, hi }; }
const lump = l => Object.assign(l, bounds(l.P)), span = list => ({ lo: [0, 1, 2].map(a => Math.min(...list.map(l => l.lo[a]))), hi: [0, 1, 2].map(a => Math.max(...list.map(l => l.hi[a]))) }), finish = run => { let r = run.next(); while (!r.done) r = run.next(); return r.value; };
function carve(src, tris) {
  const at = new Map(), T = new Uint32Array(tris.length * 3); tris.forEach((t, i) => { for (let j = 0; j < 3; j++) { const v = src.T[t + j]; let q = at.get(v); if (q === undefined) at.set(v, (q = at.size)); T[i * 3 + j] = q; } });
  const P = new Float32Array(at.size * 3), N = new Int8Array(at.size * 4), S = new Uint8Array(at.size * 4); for (const [v, q] of at) { for (let a = 0; a < 3; a++) P[q * 3 + a] = src.P[v * 3 + a]; for (let a = 0; a < 4; a++) { N[q * 4 + a] = src.N[v * 4 + a]; S[q * 4 + a] = src.S[v * 4 + a]; } } return lump({ P, N, S, T });
}
export function join(lumps) {
  if (lumps.length === 1) return lumps[0]; const n = lumps.reduce((s, l) => s + l.P.length / 3, 0), P = new Float32Array(n * 3), N = new Int8Array(n * 4), S = new Uint8Array(n * 4), T = new Uint32Array(lumps.reduce((s, l) => s + l.T.length, 0)); let v = 0, t = 0;
  for (const l of lumps) { P.set(l.P, v * 3); N.set(l.N, v * 4); S.set(l.S, v * 4); for (let i = 0; i < l.T.length; i++) T[t + i] = l.T[i] + v; v += l.P.length / 3; t += l.T.length; } return lump({ P, N, S, T });
}

export function* parcels(list, most = PARCEL) {
  let now = [], n = 0; for (const l of list) { const k = l.T.length / 3; if (k > most) { for (let i = 0; i < k; i += most) yield carve(l, Array.from({ length: Math.min(most, k - i) }, (_, j) => (i + j) * 3)); continue; } if (n + k > most) { yield join(now); now = []; n = 0; } now.push(l); n += k; } if (n) yield join(now);
}

export function shells(src, part) {
  const { P, S, T } = src, ids = new Map(), { root, add, tie } = sets(), own = [], tris = [], spot = v => { const q = cell(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); let i = ids.get(q); if (i === undefined) ids.set(q, (i = add())); return i; };
  for (let t = 0; t < T.length; t += 3) { if (S[T[t] * 4 + 1] !== part) continue; const c = spot(T[t]); tie(spot(T[t + 1]), c); tie(spot(T[t + 2]), c); tris.push(t); own.push(c); } return bundle(tris, (_, i) => root(own[i])).map(l => carve(src, l));
}

const gap = (a, b) => Math.hypot(Math.max(a.lo[0] - b.hi[0], b.lo[0] - a.hi[0], 0), Math.max(a.lo[1] - b.hi[1], b.lo[1] - a.hi[1], 0), Math.max(a.lo[2] - b.hi[2], b.lo[2] - a.hi[2], 0));
const twins = (a, b) => { const p = extent(a), q = extent(b); return [0, 1, 2].every(k => Math.min(p[k], q[k]) > 0.8 * Math.max(p[k], q[k]) - 0.0005); };
const belongs = (small, big) => { if (gap(small, big) > 0.0006 || twins(small, big)) return false; const e = extent(small); return [0, 1, 2].filter(k => Math.min(small.hi[k], big.hi[k]) - Math.max(small.lo[k], big.lo[k]) >= 0.6 * e[k] - 0.0002).length >= 2; };
export function items(list) {
  const S = [...list].sort((a, b) => room3(b) - room3(a)), half = room3(S[S.length >> 1]), alike = S.filter(l => room3(l) < half * 4 && room3(l) > half / 4).length >= S.length * 0.7, { root, add, tie } = sets(); S.forEach(add);
  if (!alike) for (let i = 1; i < S.length; i++) for (let j = 0; j < i; j++) if (belongs(S[i], S[j])) { tie(i, j); break; }
  const out = bundle(S, (_, i) => root(i)).map(join).sort((a, b) => diag(b) - diag(a)), least = 0.3 * diag(out[out.length >> 1]), big = out.filter(l => diag(l) >= least), held = big.map(l => [l]);
  for (const l of out.slice(big.length)) { let best = 0, near = 9e9; big.forEach((b, i) => { const g = gap(l, b); if (g < near) { near = g; best = i; } }); held[best].push(l); } return held.map(join);
}
export function bunch(list, n) { const S = [...list].sort((a, b) => diag(b) - diag(a)), held = S.slice(0, n).map(l => [l]), off = (l, [core]) => gap(l, core) + 0.01 * apart(centre(l), centre(core)); for (const l of S.slice(n)) held.reduce((a, b) => (off(l, b) < off(l, a) ? b : a)).push(l); return held.map(join); }
export function clumps(list, reach = 0.02) { const { root, add, tie } = sets(); list.forEach(add); for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) if (gap(list[i], list[j]) < reach) tie(i, j); return bundle(list, (_, i) => root(i)).map(join).sort((a, b) => diag(b) - diag(a)); }

function spine(l) {
  const c = centre(l), n = l.P.length / 3, M = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < n; i++) { const x = l.P[i * 3] - c[0], y = l.P[i * 3 + 1] - c[1], z = l.P[i * 3 + 2] - c[2]; M[0] += x * x; M[1] += x * y; M[2] += x * z; M[3] += y * y; M[4] += y * z; M[5] += z * z; }
  let d = unit(extent(l).map((e, i) => e + 1e-6 * (i + 1))); if (M[1] < 0) d[1] = -d[1]; if (M[2] < 0) d[2] = -d[2]; for (let k = 0; k < 24; k++) d = unit([M[0] * d[0] + M[1] * d[1] + M[2] * d[2], M[1] * d[0] + M[3] * d[1] + M[4] * d[2], M[2] * d[0] + M[4] * d[1] + M[5] * d[2]]); let lo = 9e9, hi = -9e9, wide = 0;
  for (let i = 0; i < n; i++) { const q = [l.P[i * 3] - c[0], l.P[i * 3 + 1] - c[1], l.P[i * 3 + 2] - c[2]], t = dot(q, d); lo = Math.min(lo, t); hi = Math.max(hi, t); wide = Math.max(wide, Math.sqrt(Math.max(0, dot(q, q) - t * t)) * 2); } return { c, d, half: (hi - lo) / 2, wide };
}
export function spines(list) {
  const S = list.map(l => ({ l, ...spine(l) })), most = Math.max(...S.map(s => s.half)), off = (s, g, end) => { const q = s.c.map((v, i) => v - g.c[i]), t = end ? clamp(dot(q, g.d), -g.half, g.half) : dot(q, g.d); return Math.hypot(...q.map((v, i) => v - g.d[i] * t)); }, held = []; for (const s of S.filter(s => s.half >= 0.45 * most && s.half * 2 > 3.5 * s.wide).sort((a, b) => b.half - a.half)) { const g = held.find(g => Math.abs(dot(s.d, g.d)) > 0.97 && off(s, g) < 0.015); g ? g.of.push(s.l) : held.push({ ...s, of: [s.l] }); }
  if (held.length < 2) return [join(list)]; const had = new Set(held.flatMap(g => g.of)); for (const s of S) if (!had.has(s.l)) held.reduce((a, b) => (off(s, b, true) < off(s, a, true) ? b : a)).of.push(s.l); return held.map(g => join(g.of));
}
export function rung(list, hit) {
  const flat = list.filter(l => { const e = extent(l); return Math.max(e[0], e[2]) > 0.15 && e[1] < 0.12; }); if (!flat.length) return null; const one = flat.reduce((a, b) => (apart(centre(b), hit) < apart(centre(a), hit) ? b : a)), gone = list.filter(l => l === one || l.lo[1] >= one.lo[1] - 0.03 && l.hi[1] <= one.hi[1] + 0.03 && gap(l, one) < 0.03); return { gone: [join(gone)], left: list.filter(l => !gone.includes(l)) };
}
export function leaf(list, size) {
  const flat = list.filter(l => { const e = extent(l); return e[2] < 0.2 && e[0] > 0.55 * size[0] && e[1] > 0.2 * size[1]; }).sort((a, b) => b.lo[2] + b.hi[2] - a.lo[2] - a.hi[2]); if (!flat.length) return null; const panel = { lo: [...flat[0].lo], hi: [...flat[0].hi] }; for (const l of flat) if (extent(l)[2] < 0.055 && gap(l, panel) < 0.02) for (let a = 0; a < 3; a++) { panel.lo[a] = Math.min(panel.lo[a], l.lo[a]); panel.hi[a] = Math.max(panel.hi[a], l.hi[a]); }
  const on = l => { const c = centre(l); return l.lo[2] > panel.lo[2] - 0.005 && c[0] > panel.lo[0] - 0.03 && c[0] < panel.hi[0] + 0.03 && c[1] > panel.lo[1] - 0.02 && c[1] < panel.hi[1] + 0.02; }, e = extent(panel), door = e[1] > e[0] * 1.05; return { gone: list.filter(on), left: list.filter(l => !on(l)), pivot: door ? [panel.lo[0], 0, panel.lo[2]] : [0, panel.lo[1], panel.lo[2]], door };
}

export function cut(l, n, d, skin = null, closed = true) {
  let top = -d, low = -d; for (let a = 0; a < 3; a++) { top += n[a] * (n[a] > 0 ? l.hi[a] : l.lo[a]); low += n[a] * (n[a] > 0 ? l.lo[a] : l.hi[a]); } if (top <= 1e-5) return [l, null]; if (low >= -1e-5) return [null, l];
  const V = l.P.length / 3, D = new Float32Array(V); let lo = 9e9, hi = -9e9; for (let i = 0; i < V; i++) { const s = l.P[i * 3] * n[0] + l.P[i * 3 + 1] * n[1] + l.P[i * 3 + 2] * n[2] - d; D[i] = Math.abs(s) < 1e-6 ? 1e-6 : s; if (s < lo) lo = s; if (s > hi) hi = s; } if (hi <= 1e-5) return [l, null]; if (lo >= -1e-5) return [null, l];
  const out = [0, 1].map(() => ({ P: [], N: [], S: [], T: [], at: new Map() })), rim = [], part = l.S[1], fresh = (o, p, N, S) => { o.P.push(...p); o.N.push(...N); o.S.push(...S); return o.P.length / 3 - 1; }, point = (a, b) => { const k = D[a] / (D[a] - D[b]); return [0, 1, 2].map(i => l.P[a * 3 + i] + (l.P[b * 3 + i] - l.P[a * 3 + i]) * k); };
  const old = (o, v) => { let q = o.at.get(v); if (q === undefined) o.at.set(v, (q = fresh(o, l.P.subarray(v * 3, v * 3 + 3), l.N.subarray(v * 4, v * 4 + 4), l.S.subarray(v * 4, v * 4 + 4)))); return q; }, between = (o, a, b) => { const k = D[a] / (D[a] - D[b]), mix = (A, i) => Math.round(A[a * 4 + i] + (A[b * 4 + i] - A[a * 4 + i]) * k); return fresh(o, point(a, b), [0, 1, 2, 3].map(i => mix(l.N, i)), [l.S[a * 4], part, mix(l.S, 2), 0]); };
  for (let t = 0; t < l.T.length; t += 3) {
    const v = [l.T[t], l.T[t + 1], l.T[t + 2]], up = v.filter(i => D[i] > 0).length; if (up === 0 || up === 3) { const o = out[up ? 1 : 0]; for (const i of v) o.T.push(old(o, i)); continue; }
    for (const s of [0, 1]) { const o = out[s], poly = []; for (let j = 0; j < 3; j++) { const a = v[j], b = v[(j + 1) % 3]; if (D[a] > 0 === !!s) poly.push(old(o, a)); if (D[a] > 0 !== D[b] > 0) poly.push(between(o, a, b)); } for (let j = 2; j < poly.length; j++) o.T.push(poly[0], poly[j - 1], poly[j]); }
    const ends = []; for (let j = 0; j < 3; j++) { const a = v[j], b = v[(j + 1) % 3]; if (D[a] > 0 !== D[b] > 0) ends[D[a] > 0 ? 0 : 1] = point(a, b); } rim.push([...ends, l.S[v[0] * 4]]);
  }
  const done = () => out.map(o => lump({ P: Float32Array.from(o.P), N: Int8Array.from(o.N), S: Uint8Array.from(o.S), T: Uint32Array.from(o.T) })); if (!closed) return done();
  const ids = new Map(), { root, add, tie } = sets(), spot = p => { const q = cell(...p); let i = ids.get(q); if (i === undefined) ids.set(q, (i = add())); return i; }; for (const r of rim) tie(spot(r[0]), spot(r[1]));
  for (const loop of bundle(rim, r => root(spot(r[0])))) { if (loop.length < 3) continue; const c = [0, 1, 2].map(a => loop.reduce((s, r) => s + r[0][a] + r[1][a], 0) / loop.length / 2); for (const s of [0, 1]) { const o = out[s], N = [...n.map(q => Math.round(q * (s ? -127 : 127))), 0]; for (const [a, b, own] of loop) { const S = [skin ?? own, part, 215, 0]; o.T.push(fresh(o, s ? b : a, N, S), fresh(o, s ? a : b, N, S), fresh(o, c, N, S)); } } }
  return done();
}
export function slice(l, n) { const e = extent(l), a = e.indexOf(Math.max(...e)), axis = [0, 1, 2].map(k => +(k === a)), out = []; let rest = l; for (let i = 1; i < n && rest; i++) { const [low, high] = cut(rest, axis, l.lo[a] + e[a] * i / n); if (low) out.push(low); rest = high; } return rest ? [...out, rest] : out; }
export const crumble = (...a) => finish(crumbling(...a)), bite = (...a) => finish(biting(...a));
function* crumbling(l, n, skin, random) {
  const out = [l]; for (let i = 0; out.length < n && i < n * 3; i++) { out.sort((a, b) => diag(b) - diag(a)); const q = out.shift(), e = extent(q), way = unit(e.map(k => k * (0.5 + random()) * (random() < 0.5 ? -1 : 1))), c = centre(q).map((v, k) => v + (random() - 0.5) * 0.3 * e[k]); out.push(...cut(q, way, dot(way, c), skin).filter(Boolean)); yield; } return out;
}
function* biting(list, hit, r, skin, random) {
  const mid = centre(span(list)), out = unit([hit[0] - mid[0], (hit[1] - mid[1]) * 0.4, hit[2] - mid[2] + 1e-4]), side = unit([out[2], 0, -out[0] || 1e-4]), up = [0, 1, 2].map(i => out[(i + 1) % 3] * side[(i + 2) % 3] - out[(i + 2) % 3] * side[(i + 1) % 3]), not = a => a.map(v => -v), tilt = (a, b) => unit(a.map((v, i) => v + b[i] * 0.7 * (random() - 0.5)));
  const planes = [{ n: out, d: dot(out, hit) - r * 0.8 }, ...[[side, up], [not(side), up], [up, side], [not(up), side]].map(([a, b]) => { const n = tilt(a, b); return { n, d: dot(n, hit) - r * (0.75 + random() * 0.5) }; })], gone = [], left = [];
  for (const l of list) { if (Math.max(...extent(l)) < r * 0.9) { const c = centre(l); (planes.every(p => dot(p.n, c) > p.d) ? gone : left).push(l); continue; } let near = l; for (const p of planes) { if (!near) break; const [low, high] = cut(near, p.n, p.d, skin); if (low) left.push(low); near = high; yield; } if (near) gone.push(near); } return { gone, left };
}

const FALLS = new Set(['trip_cord', 'safety', 'sway', 'car', 'trigger', 'tether', 'holdback', 'reed', 'flue', 'ballast', 'spring', 'track', 'rouse', 'aim']), BENT = new Set(['clog', 'fault', 'waft', 'winch', 'shutter', 'charge', 'snag', 'boom', 'hour', 'jackpot', 'pin']), RINGS = { ping: 'chime', rings: 'calls', gong: 'summons', squawk: 'gossip', turned: 'fortune' }, RINGING = new Set(Object.values(RINGS));
export const rings = (e, parts) => { const role = RINGS[e.kind], p = role && (e.part ? parts[e.part] : Object.values(parts).find(p => p.role === role)); return p && p.role === role && !p.broken ? p : null; };
export function fate(part, def, { size, bulk }) {
  const m = MATERIALS[part.material], r = part.role, [a, b] = [...size].sort((p, q) => q - p), rigid = m.absorbs < 0.3;
  if (['blade', 'loose', 'grip', 'cable'].includes(r) || FALLS.has(r)) return 'fly'; if (r === 'coop' || r === 'grate') return 'swing'; if (r === 'keg' || r === 'gossip') return 'gone'; if (r === 'doser' || r === 'jug' || r === 'dust' && !m.shards || r === 'pin' && a > 1) return 'bite'; if (BENT.has(r)) return 'bend'; if (r === 'scatter') return 'spill'; if (r === 'burst') return 'pop'; if (r === 'flame_ready') return 'gone'; if (r === 'step') return 'rung'; if (r === 'sound') return 'bite'; if (r === 'dish') return a > 0.62 ? 'bite' : 'burst'; if (r === 'message') return a > 0.4 ? 'bite' : 'fly';
  if (r === 'support') return m.shards && !m.becomes ? 'gone' : def.traps && part.name === 'hinge' ? 'shut' : def.mount === 'fixed' || def.size[1] < 0.1 * Math.min(def.size[0], def.size[2]) || bulk < 0.5 || bulk < 0.7 && (b < 0.3 || a > 4 * b && b < 0.45) ? 'fly' : 'stay'; if (r === 'latch') return def.opening && !def.traps && !def.jams ? 'open' : !rigid || b < 0.4 ? 'fly' : a > 2 || def.traps && !def.drops ? 'bite' : 'swing'; if (r === 'pressure') return def.launches === 'cork' ? 'fly' : 'stay'; if (m.shards) return 'gone';
  if (r === 'valve' || r === 'vent') return part.material === 'rubber' || a > 0.6 ? 'bite' : bulk < 0.6 ? 'fly' : 'stay'; if (r === 'grab') return b < 0.15 ? 'fly' : a > 0.6 ? 'bite' : 'stay'; if ((r === 'switch' || r === 'brake') && bulk < 0.5 && b < 0.45) return 'fly'; if (r === 'brake') return part.material === 'wood' ? 'fly' : def.jams ? 'chip' : def.carries ? 'bite' : 'stay'; return 'stay';
}

export function fine(l, step) {
  const P = [...l.P], N = [...l.N], S = [...l.S]; let T = [...l.T]; for (let round = 0, any = true; any && round < 6; round++) {
    const first = new Int32Array(P.length / 3), next = [], ends = [], old = first.length, out = [], far = step * step; any = false; const half = (a, b) => {
      if (a > b) { const c = a; a = b; b = c; } const i = a * 3, j = b * 3, x = P[i] - P[j], y = P[i + 1] - P[j + 1], z = P[i + 2] - P[j + 2]; if (x * x + y * y + z * z <= far) return -1; any = true; for (let m = first[a]; m; m = next[m - old]) if (ends[m - old] === b) return m;
      const m = P.length / 3, u = a * 4, v = b * 4, n0 = N[u] + N[v], n1 = N[u + 1] + N[v + 1], n2 = N[u + 2] + N[v + 2], k = 127 / (Math.hypot(n0, n1, n2) || 1); next.push(first[a]); ends.push(b); first[a] = m; P.push((P[i] + P[j]) / 2, (P[i + 1] + P[j + 1]) / 2, (P[i + 2] + P[j + 2]) / 2); N.push(Math.round(n0 * k), Math.round(n1 * k), Math.round(n2 * k), 0); S.push(S[u], S[u + 1], Math.round((S[u + 2] + S[v + 2]) / 2), S[u + 3]); return m;
    };
    for (let t = 0; t < T.length; t += 3) {
      const p = T[t], q = T[t + 1], r = T[t + 2], pq = half(p, q), qr = half(q, r), rp = half(r, p); if (pq < 0 && qr < 0 && rp < 0) { out.push(p, q, r); continue; } let v = [p, q, r], m = [pq, qr, rp]; const n = m.filter(q => q >= 0).length, turn = n === 1 ? m.findIndex(q => q >= 0) : n === 2 ? (m.indexOf(-1) + 1) % 3 : 0; v = v.map((_, i) => v[(i + turn) % 3]); m = m.map((_, i) => m[(i + turn) % 3]); const [a, b, c] = v, [ab, bc, ca] = m;
      if (n === 1) out.push(a, ab, c, ab, b, c); else if (n === 2) out.push(ab, b, bc, a, ab, bc, a, bc, c); else out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    } T = out;
  } return lump({ P: Float32Array.from(P), N: Int8Array.from(N), S: Uint8Array.from(S), T: Uint32Array.from(T) });
}

const SIDES = [[0, 1, 1, 1, 2, 1], [1, -1, 0, 1, 2, 1], [1, 1, 0, -1, 2, 1], [0, 1, 2, 1, 1, -1], [0, 1, 2, -1, 1, 1], [0, 1, 1, -1, 2, -1]];
const sideUp = ({ x, y, z, w }) => { const u = [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)]; return SIDES.reduce((best, [, , a, s], k) => (u[a] * s > u[SIDES[best][2]] * SIDES[best][3] + 0.05 ? k : best), 0); };
export function relief(src, hidden, side = 0) {
  const { S, T } = src, [ax, sx, ay, sy, az, sz] = SIDES[side], P = side ? src.P.map((_, i) => { const n = i - (i % 3); return i % 3 === 0 ? sx * src.P[n + ax] : i % 3 === 1 ? sy * src.P[n + ay] : sz * src.P[n + az]; }) : src.P, { lo, hi } = bounds(P), w = hi[0] - lo[0], d = hi[2] - lo[2], nx = clamp(Math.round(w / 0.07), 3, 22) + 2, nz = clamp(Math.round(d / 0.07), 3, 22) + 2, X = w * 0.98 / (nx - 2), Z = d * 0.98 / (nz - 2), cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, x0 = cx - X * nx / 2, z0 = cz - Z * nz / 2, H = new Float32Array((nx + 1) * (nz + 1)).fill(lo[1]);
  for (let t = 0; t < T.length; t += 3) {
    if ((hidden >> S[T[t] * 4 + 1]) & 1) continue; const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, area = (P[b] - P[a]) * (P[c + 2] - P[a + 2]) - (P[c] - P[a]) * (P[b + 2] - P[a + 2]); if (Math.abs(area) < 1e-9) continue;
    const j0 = Math.max(1, Math.ceil((Math.min(P[a], P[b], P[c]) - x0) / X)), j1 = Math.min(nx - 1, Math.floor((Math.max(P[a], P[b], P[c]) - x0) / X)), i0 = Math.max(1, Math.ceil((Math.min(P[a + 2], P[b + 2], P[c + 2]) - z0) / Z)), i1 = Math.min(nz - 1, Math.floor((Math.max(P[a + 2], P[b + 2], P[c + 2]) - z0) / Z));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + j * X, z = z0 + i * Z, u = ((x - P[a]) * (P[c + 2] - P[a + 2]) - (P[c] - P[a]) * (z - P[a + 2])) / area, v = ((P[b] - P[a]) * (z - P[a + 2]) - (x - P[a]) * (P[b + 2] - P[a + 2])) / area; if (u < 0 || v < 0 || u + v > 1) continue; const y = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]), q = i + j * (nz + 1); if (y > H[q]) H[q] = y; }
  }
  let made; const shell = () => { if (made) return made; const V = new Float32Array(H.length * 3), I = [], up = q => H[q] > lo[1] + 1e-3, bears = Math.max(X, Z) > 0.2 ? 'every' : 'some'; H.forEach((y, q) => { V[q * 3 + ax] = sx * (x0 + Math.floor(q / (nz + 1)) * X); V[q * 3 + ay] = sy * y; V[q * 3 + az] = sz * (z0 + (q % (nz + 1)) * Z); }); for (let j = 0; j < nx; j++) for (let i = 0; i < nz; i++) { const q = i + j * (nz + 1), a = [q, q + 1, q + nz + 1], b = [q + nz + 1, q + 1, q + nz + 2]; for (const t of [a, b]) if (t[bears](up)) I.push(...t); } return (made = [V, Uint32Array.from(I)]); };
  return { H, nx, nz, lo, hi, shell, top: (x, z) => { const j = Math.round((x - x0) / X), i = Math.round((z - z0) / Z); return j < 0 || i < 0 || j > nx || i > nz ? -9 : H[i + j * (nz + 1)]; } };
}

const WAYS = (() => { const out = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) out.push(unit([x, y, z])); for (let i = 0; i < 16; i++) { const y = 1 - (i + 0.5) / 8, a = i * 2.4, r = Math.sqrt(1 - y * y); out.push([Math.sin(a) * r, y, Math.cos(a) * r]); } return out; })();
export function hull(l) {
  const c = centre(l), e = extent(l), n = l.P.length / 3, half = e.map(v => Math.max(v / 2, 0.006)); if (Math.min(...e) > 0.8 * Math.max(...e)) { let near = 9e9, far = 0; for (let i = 0; i < n; i++) { const r = Math.hypot(l.P[i * 3] - c[0], l.P[i * 3 + 1] - c[1], l.P[i * 3 + 2] - c[2]); far = Math.max(far, r); } for (let t = 0; t < l.T.length; t += 3) near = Math.min(near, Math.hypot(...[0, 1, 2].map(a => (l.P[l.T[t] * 3 + a] + l.P[l.T[t + 1] * 3 + a] + l.P[l.T[t + 2] * 3 + a]) / 3 - c[a]))); if (near > far * 0.8) return { desc: RAPIER.ColliderDesc.ball(Math.max(far, 0.006)), round: true }; }
  const box = { desc: RAPIER.ColliderDesc.cuboid(...half), round: false }; if (Math.min(...e) < 0.014) return box; const pts = new Float32Array(WAYS.length * 3); WAYS.forEach((w, k) => { let best = -9e9, at = 0; for (let i = 0; i < n; i++) { const s = l.P[i * 3] * w[0] + l.P[i * 3 + 1] * w[1] + l.P[i * 3 + 2] * w[2]; if (s > best) { best = s; at = i; } } for (let a = 0; a < 3; a++) pts[k * 3 + a] = l.P[at * 3 + a] - c[a]; }); const desc = RAPIER.ColliderDesc.convexHull(pts); return desc ? { desc, round: false } : box;
}

const INSIDE = { cream: 'bread', white: 'bread', pink: 'bread' };
export function flatten(l) {
  const c = centre(l), e = extent(l), n = e.indexOf(Math.min(...e)), [a, b] = [0, 1, 2].filter(i => i !== n), P0 = new Float32Array(l.P.length), P1 = new Float32Array(l.P.length), N1 = new Int8Array(l.N.length), half = [0, 0, 0]; let reach = 0; for (let i = 0; i < l.P.length / 3; i++) {
    const p = [0, 1, 2].map(k => l.P[i * 3 + k] - c[k]), m = [0, 1, 2].map(k => l.N[i * 4 + k] / 127), far = Math.hypot(p[a], p[b]) || 1, drop = e[n] / 2 - p[n], q = [0, 0, 0], u = p[a] / far, w = p[b] / far, side = m[n] + (m[a] * u + m[b] * w) * Math.min(1, drop * 20) >= 0 ? 1 : -1; q[a] = p[a] + u * drop * 0.55; q[b] = p[b] + w * drop * 0.55; q[n] = 0.011 * (Math.sin(9 * q[a] + 3 * q[b]) + Math.sin(7 * q[b] - 4 * q[a] + 1));
    const t = [0, 0, 0]; t[n] = 1; t[a] = -0.011 * (9 * Math.cos(9 * q[a] + 3 * q[b]) - 4 * Math.cos(7 * q[b] - 4 * q[a] + 1)); t[b] = -0.011 * (3 * Math.cos(9 * q[a] + 3 * q[b]) + 7 * Math.cos(7 * q[b] - 4 * q[a] + 1)); const g = unit(t); for (let k = 0; k < 3; k++) { P0[i * 3 + k] = p[k]; P1[i * 3 + k] = q[k]; N1[i * 4 + k] = Math.round(g[k] * side * 127); half[k] = Math.max(half[k], Math.abs(q[k])); } reach = Math.max(reach, Math.hypot(...p), Math.hypot(...q));
  } half[n] = 0.022; return { desc: RAPIER.ColliderDesc.cuboid(...half), round: false, lies: { t: 0, P0, P1, N0: l.N.slice(), N1, reach } };
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), WINGS = ['wings', 'wing glass'];
const furl = (top, left, way = null, pleat = 0) => q => (P, N, Q, M, i) => {
  const a = i * 3, b = i * 4, x = P[a], z = P[a + 2], [s, c] = way ?? (l => [x / l, z / l])(Math.hypot(x, z) || 1), out = x * s + z * c, side = x * c - z * s, down = top - P[a + 1], far = Math.hypot(out, down), was = Math.atan2(out, down), now = was * (1 - left * q), round = Math.atan2(x, z), full = 1 + pleat * q * Math.sin(4 * round) ** 2, r = far * Math.sin(now) * full;
  Q[a] = r * s + side * c; Q[a + 1] = top - far * Math.cos(now); Q[a + 2] = r * c - side * s; const u = N[b] * s + N[b + 2] * c, v = N[b + 1], w = N[b] * c - N[b + 2] * s, k = Math.cos(now - was), j = Math.sin(now - was), n = u * k - v * j, e = u * j + v * k, t = w - 4 * pleat * q * Math.sin(8 * round) / full * n, size = 127 / (Math.hypot(n, e, t) || 1); M[b] = Math.round((n * s + t * c) * size); M[b + 1] = Math.round(e * size); M[b + 2] = Math.round((n * c - t * s) * size);
};
const push = move => q => { const at = move(q); return (P, N, Q, M, i) => { const [x, y, z] = at(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); Q[i * 3] = x; Q[i * 3 + 1] = y; Q[i * 3 + 2] = z; }; };
const limp = limbs => ({ lump: join(limbs.map(([l]) => l)), bend(q, P, N, Q, M) { let i = 0; for (const [l, make] of limbs) { const at = make(q); for (let n = l.P.length / 3; n; n--) at(P, N, Q, M, i++); } } }), stiff = (list, axis, pivot, angle) => ({ lump: join(list), axis, pivot, angle }), split = (list, on) => [list.filter(on), list.filter(l => !on(l))];
const CLOTH = { top: 1.12, left: 0.905 }, RIB = { top: 1.06, left: 0.925 }, STRUT = { r: 0.045, y: 0.23, R: 0.733, Y: 0.88 }, strutted = q => { const out = STRUT.R, down = RIB.top - STRUT.Y, far = Math.hypot(out, down), a = Math.atan2(out, down) * (1 - RIB.left * q), R = far * Math.sin(a), Y = RIB.top - far * Math.cos(a), long = Math.hypot(STRUT.R - STRUT.r, STRUT.Y - STRUT.y); return { out: R - STRUT.R, up: Y - STRUT.Y, low: Y - Math.sqrt(long * long - (R - STRUT.r) ** 2) - STRUT.y }; };
const sashes = list => { const wings = split(list, l => l.hi[1] < 0.56 && l.lo[1] > -1.43 && Math.max(-l.lo[0], l.hi[0]) < 1.12), [left, right] = split(wings[0], l => centre(l)[0] < -0.05); return { still: wings[1], moves: [stiff(left, Y, [-1.1, 0, 0.03], q => -1.3 * q), stiff(right, Y, [1.1, 0, 0.03], q => 1.3 * q)] }; }, cabin = list => { const [door, still] = split(list, l => l.lo[2] > 1.385 && l.lo[1] > -1.48 && l.lo[0] > -0.425 && l.hi[0] < 0.425); return { still, moves: [stiff(door, Y, [-0.4, 0, 1.425], q => -1.9 * q)] }; };
// The hole a door leaves in the front of a thing: everything in front of z, up to x to either side and between the two heights, is taken out of the wall.
const doorway = (x, [low, high], z) => l => { const [back, front] = cut(l, [0, 0, 1], z, null, false), out = [back]; let rest = front; for (const [n, d] of [[[1, 0, 0], -x], [[-1, 0, 0], -x], [[0, 1, 0], low], [[0, -1, 0], -high]]) if (rest) { const [off, on] = cut(rest, n, d, null, false); out.push(off); rest = on; } return out.filter(Boolean); };
const jambs = (x, rows, surf, part, sill = false) => {
  const P = [], N = [], S = [], T = [], quad = (n, back, ...at) => { const v = P.length / 3; if (back) at.reverse(); for (const q of at) { P.push(...q); N.push(...n.map(k => k * 127), 0); S.push(surf, part, 200, 0); } T.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  for (const s of [-1, 1]) for (let i = 1; i < rows.length; i++) { const [y, a, b] = rows[i - 1], [Y, A, B] = rows[i]; quad([-s, 0, 0], s < 0, [s * x, y, a], [s * x, y, b], [s * x, Y, B], [s * x, Y, A]); } const [y, a, b] = rows[0]; if (sill) quad([0, 1, 0], true, [-x, y, a], [x, y, a], [x, y, b], [-x, y, b]); return lump({ P: Float32Array.from(P), N: Int8Array.from(N), S: Uint8Array.from(S), T: Uint32Array.from(T) });
};
const CAB = { x: 0.365, y: [-1.42, -0.78], z: 1.2, wall: [[-1.42, 1.25, 1.325], [-1.22, 1.34, 1.39], [-0.89, 1.35, 1.4]], trim: [[-0.89, 1.28, 1.435], [-0.835, 1.28, 1.435]] }, BASKET = { x: 0.23, y: [-3.51, -2.6], z: 0.45, trim: [[-2.755, 0.53, 0.61], [-2.675, 0.53, 0.61]] };
const cab = (list, names) => { const { still, moves } = cabin(list), part = list[0].S[1]; return { still: [...still.flatMap(doorway(CAB.x, CAB.y, CAB.z)), jambs(CAB.x, CAB.wall, names.indexOf('red'), part, true), jambs(CAB.x, CAB.trim, names.indexOf('gold'), part)], moves }; };
const basket = (list, names) => ({ still: [...list.flatMap(doorway(BASKET.x, BASKET.y, BASKET.z)), jambs(BASKET.x, BASKET.trim, names.indexOf('leather'), list[0].S[1])], moves: [] });
const BED = { floor: -1.15, drop: 1.15, z: -0.89, wide: 0.87 }, headboard = (x, z) => (Math.abs(x) < BED.wide ? BED.floor + 1.04 + 0.28 * (1 - (x / BED.wide) ** 2) ** 0.4 - 3 * Math.abs(z - BED.z) : -9);
export const SHUTS = {
  bay_window: { prop: 'latch', fall: 0.35, opens: true, of: { latch: sashes, pane: sashes } },
  cable_car: { prop: 'door latch', fall: 0.45, opens: true, of: { 'motor box': cab, window: cabin } },
  gala_balloon: { prop: 'basket door', fall: 0, opens: true, of: { basket } },
  four_poster_bed: { prop: 'post', fall: 0.48, of: { canopy(list, names) {
    const [LOW, TOP] = [-0.8, 0.9], sinks = l => { const { lo, hi } = l, hangs = lo[1] < 0.5, roof = names[l.S[0]] === 'velvet' && hi[0] - lo[0] > 1 && hi[2] - lo[2] > 1; return [roof ? fine(l, 0.1) : l, push(q => { const d = BED.drop * q, foot = Math.max(LOW - d, BED.floor + 0.02), k = (TOP - d - foot) / (TOP - LOW); return (x, y, z) => [x, roof ? Math.max(y - d, Math.min(y, headboard(x, z))) : hangs ? foot + (y - LOW) * k : y - d, z]; })]; };
    return { still: [], moves: [limp(list.map(sinks))] };
  }, post(list) {
    const [tops, still] = split(list, l => l.lo[1] > BED.floor + 0.45), corner = (sx, sz, axis, way) => stiff(tops.filter(l => { const c = centre(l); return c[0] * sx > 0 && c[2] * sz > 0; }), axis, [sx * 0.93, BED.floor + 0.49, sz * 0.98], q => way * 1.22 * q);
    return { still, moves: [corner(-1, 1, Z, -1), corner(1, 1, X, -1), corner(1, -1, Z, 1), corner(-1, -1, X, 1)] };
  } } },
  grand_piano: { prop: 'lid prop', fall: 0.2, of: { body(list) {
    const lid = list.reduce((a, b) => (b.hi[1] > a.hi[1] ? b : a)), [desk, still] = split(list.filter(l => l !== lid), l => l.lo[1] > 0.15), under = q => Math.asin(clamp((0.18 + 0.41 * Math.tan(0.62 * (1 - q)) - 0.1575) / 0.2542, 0, Math.sin(1.32)));
    return { still, moves: [stiff([lid], Z, [-0.72, 0.18, 0], q => -0.615 * q), stiff(desk, X, [0, 0.15, 0.8732], q => under(q) - 1.32)] };
  } } },
  parasol: { prop: 'crank', fall: 0.25, of: {
    canopy(list, names) { const [sheds, cloth] = split(list, l => names[l.S[0]] === 'snow'), [cap, sail] = split(cloth, l => l.lo[1] > 1); return { still: [], sheds, moves: [limp([...sail.map(l => [l, furl(CLOTH.top, CLOTH.left, null, 0.3)]), ...cap.map(l => [l, push(q => (x, y, z) => [x * (1 - 0.6 * q), y, z * (1 - 0.6 * q)])])])] }; },
    pole(list) {
      const off = l => Math.hypot(centre(l)[0], centre(l)[2]), way = l => unit([centre(l)[0], centre(l)[2]]), [arms, middle] = split(list, l => off(l) > 0.2 && l.lo[1] > 0), [struts, ribs] = split(arms, l => l.lo[1] < 0.3), [ring, still] = split(middle, l => l.lo[1] > 0.15 && l.hi[1] < 0.3);
      return { still, moves: [limp([...ribs.map(l => [l, furl(RIB.top, RIB.left, way(l))]), ...struts.map(l => { const [s, c] = way(l); return [l, push(q => { const m = strutted(q); return (x, y, z) => { const u = clamp((x * s + z * c - STRUT.r) / (STRUT.R - STRUT.r), 0, 1), d = m.out * u; return [x + d * s, y + m.low + (m.up - m.low) * u, z + d * c]; }; })]; }), ...ring.map(l => [l, push(q => { const { low } = strutted(q); return (x, y, z) => [x, y + low, z]; })])])] };
    }
  } }
};
const place = (m, { axis, pivot, angle }, q) => { m.quaternion.setFromAxisAngle(axis, angle(q)); m.position.fromArray(pivot).negate().applyQuaternion(m.quaternion).add(v1.fromArray(pivot)); };
const settled = m => { const { P, N } = m.lump; if (m.bend) { const Q = P.slice(), M = N.slice(); m.bend(1, P, N, Q, M); return lump({ ...m.lump, P: Q, N: M }); } const o = new THREE.Object3D(), Q = P.slice(); place(o, m, 1); o.updateMatrix(); for (let i = 0; i < P.length; i += 3) v1.fromArray(P, i).applyMatrix4(o.matrix).toArray(Q, i); return lump({ ...m.lump, P: Q }); };
const strung = (def, p) => (def.drapes && def.mount === 'bolted' && p.role === 'latch' ? def.parts.find(q => q.role === 'body') : def.swings && p.role === 'cable' ? def.parts.find(q => q.role === 'light') : null);

export class Form {
  constructor(model) {
    const g = model.geometry.attributes, n = model.parts.length, lo = Array.from({ length: n }, () => [9e9, 9e9, 9e9]), hi = Array.from({ length: n }, () => [-9e9, -9e9, -9e9]); this.src = { P: g.position.array, N: g.normal.array, S: g.surf.array, T: model.geometry.index.array }; this.surfaces = model.surfaces; this.names = model.surfaces.map(s => s[0]); this.glassy = new Set(this.names.map((s, i) => (GLASSY.has(s) ? i : -1))); this.memo = new Map();
    const { P, S } = this.src; for (let i = 0; i < P.length / 3; i++) { const k = S[i * 4 + 1]; for (let a = 0; a < 3; a++) { const v = P[i * 3 + a]; if (v < lo[k][a]) lo[k][a] = v; if (v > hi[k][a]) hi[k][a] = v; } } this.parts = model.parts.map((name, k) => { const l = { lo: lo[k], hi: hi[k] }; return lo[k][0] > hi[k][0] ? null : { name, ...l, size: extent(l), bulk: model.bulk[k] }; });
  }
  once(key, make) { if (!this.memo.has(key)) this.memo.set(key, make()); return this.memo.get(key); }
  shells(k) { return this.once(`shells ${k}`, () => shells(this.src, k)); }
  items(k) { return this.once(`items ${k}`, () => items(this.shells(k))); }
  bunch(k, n) { return this.once(`bunch ${k}`, () => bunch(this.shells(k), n)); }
  clumps(k) { return this.once(`clumps ${k}`, () => clumps(this.shells(k))); }
  whole(k) { return this.once(`whole ${k}`, () => join(this.shells(k))); }
  strips(k) { return this.once(`strips ${k}`, () => slice(this.whole(k), clamp(Math.ceil(Math.max(...this.parts[k].size) / 0.7), 3, 8))); }
  blades(k, ice) { return this.once(`blades ${k}`, () => { const apart = clumps(this.shells(k), 0.002); return ice ? this.items(k) : apart.length > 1 ? apart : spines(this.shells(k)); }); }
  flying(p, k) { const [a, b] = [...this.parts[k].size].sort((x, y) => y - x); return p.role === 'blade' ? this.blades(k, MATERIALS[p.material].becomes) : a > 0.5 && a > 3 * b && (['support', 'cable', 'latch', 'brake'].includes(p.role) || FALLS.has(p.role) && ['rope', 'wire'].includes(p.material)) ? this.strips(k) : this.clumps(k); }
  cloth(k) { return this.once(`cloth ${k}`, () => fine(this.whole(k), 0.3)); }
  panel(k, all = false) { return this.once(`leaf ${k}`, () => leaf(this.shells(k), this.parts[k].size) ?? (all ? { gone: this.shells(k), left: [], pivot: [this.parts[k].lo[0], 0, this.parts[k].lo[2]], door: true } : null)); }
  shuts(type) { return this.once('shuts', () => { const how = SHUTS[type]; if (!how) return null; const parts = Object.entries(how.of).map(([name, take]) => { const k = this.parts.findIndex(p => p?.name === name), { still, moves, sheds = [] } = take(this.shells(k), this.names); return { name, k, still: still.length ? join(still) : null, moves, sheds }; }); return { ...how, parts }; }); }
  closed() { return this.once('closed', () => { const { parts } = this.memo.get('shuts'), held = new Set(parts.map(p => p.k)); return join([...this.parts.flatMap((p, k) => (p && !held.has(k) ? [this.whole(k)] : [])), ...parts.flatMap(p => [...(p.still ? [p.still] : []), ...p.moves.map(settled)])]); }); }
  moving(k, l) { return this.once(`moving ${k}`, () => join(l.gone)); }
  staying(k, l) { return this.once(`staying ${k}`, () => (l.left.length ? join(l.left) : null)); }
  seat(l) { withBVH(solid(l, this.glassy, true)); return l; }
  loose(l) { solid(l, this.glassy, false); l.hull ??= hull(l); return l; }
  ready(def, type) {
    return this.once('ready', () => {
      const lids = this.shuts(type); if (lids) { for (const p of lids.parts) for (const l of [p.still, ...p.moves.map(m => m.lump)]) if (l) this.seat(l); this.relief(1 << this.parts.findIndex(p => p?.name === lids.prop), true); }
      this.relief(0); this.parts.forEach((own, k) => {
        const p = own && def.parts.find(p => p.name === own.name); if (!p) return; if (def.loses?.[p.name]) { this.bunch(k, def.loses[p.name]).forEach(l => this.loose(l)); this.look(k); return; } const what = fate(p, def, own); if (def.sets?.[p.name] && what !== 'fly') this.flying(p, k); if (p === hanging(def)) this.seat(this.cloth(k)); if (def.parts.some(q => strung(def, q) === p)) this.whole(k); if (RINGING.has(p.role)) this.seat(this.whole(k)); if (what === 'stay') return; this.look(k); this.relief(1 << k);
        if (what === 'fly') this.flying(p, k).forEach(l => this.loose(l)); else if (what === 'spill') this.items(k).forEach(l => this.loose(l)); else if (what === 'burst') this.items(k); else if (what === 'bend') { this.seat(this.whole(k)); const sail = p.role === 'boom' && def.parts.find(q => q.role === 'skin'); if (sail) this.seat(this.whole(this.parts.findIndex(q => q?.name === sail.name))); } else if (what === 'shut') def.bucks.parts.forEach(n => this.seat(this.whole(this.parts.findIndex(q => q?.name === n)))); else if (what === 'swing') { const l = this.panel(k, p.role === 'coop'); if (l) { this.seat(this.moving(k, l)); if (this.staying(k, l)) this.seat(this.staying(k, l)); } }
        if (['fly', 'spill', 'gone', 'pop', 'bend', 'shut'].includes(what)) { this.memo.delete(`shells ${k}`); if (what !== 'bend' && !RINGING.has(p.role) && p.material !== 'fabric' && !(def.traps && def.bucks?.parts.includes(p.name))) this.memo.delete(`whole ${k}`); }
      }); if (def.jams) { WINGS.forEach(n => this.seat(this.whole(this.parts.findIndex(p => p?.name === n)))); def.parts.forEach(p => { if (p.role === 'brake') this.shells(this.parts.findIndex(q => q?.name === p.name)); }); } return true;
    });
  }
  relief(hidden, shut = false, side = 0) { return this.once(`relief ${hidden}${shut ? ' shut' : ''} ${side}`, () => relief(shut ? this.closed() : this.src, hidden, side)); }
  look(k) {
    return this.once(`look ${k}`, () => {
      const { P, T, S } = this.whole(k), sum = [0, 0, 0], per = new Map(); let all = 0; for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, u = [0, 1, 2].map(i => P[b + i] - P[a + i]), w = [0, 1, 2].map(i => P[c + i] - P[a + i]), s = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]), id = S[T[t] * 4]; all += s; per.set(id, (per.get(id) ?? 0) + s); for (let i = 0; i < 3; i++) sum[i] += s * this.surfaces[id][1 + i]; }
      const main = [...per].sort((a, b) => b[1] - a[1])[0][0], inner = this.names.indexOf(INSIDE[this.names[main]] ?? this.names[main]); return { colour: sum.map(v => v / all), skin: inner < 0 ? main : inner };
    });
  }
}

function solid(l, glassy, seated) {
  const name = seated ? 'seat' : 'geometry'; if (l[name]) return l[name]; const c = seated ? [0, 0, 0] : centre(l), n = l.P.length / 3, P = new Float32Array(n * 3), a = [], b = []; for (let i = 0; i < n * 3; i++) P[i] = l.P[i] - c[i % 3]; for (let t = 0; t < l.T.length; t += 3) (glassy.has(l.S[l.T[t] * 4]) ? b : a).push(l.T[t], l.T[t + 1], l.T[t + 2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(l.N, 4, true)); g.setAttribute('surf', new THREE.BufferAttribute(l.S, 4)); g.setIndex(new THREE.BufferAttribute((n > 65535 ? Uint32Array : Uint16Array).from(a.concat(b)), 1)); if (a.length) g.addGroup(0, a.length, 0); if (b.length) g.addGroup(a.length, b.length, 1); g.computeBoundingSphere(); g.computeBoundingBox(); return (l[name] = g);
}

const twin = g => { const t = new THREE.BufferGeometry(), { position, normal, surf } = g.attributes; t.setAttribute('position', new THREE.BufferAttribute(position.array.slice(), 3)); t.setAttribute('normal', new THREE.BufferAttribute(normal.array.slice(), 4, true)); t.setAttribute('surf', surf); t.setIndex(g.index); for (const { start, count, materialIndex } of g.groups) t.addGroup(start, count, materialIndex); t.boundingSphere = g.boundingSphere.clone(); t.boundingBox = g.boundingBox.clone(); t.boundsTree = g.boundsTree; return t; }, limber = g => { const t = twin(g); t.boundsTree = MeshBVH.deserialize(MeshBVH.serialize(g.boundsTree), t, { setIndex: false }); return t; };

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), NONE = { x: 0, y: 0, z: 0 }, LATER = new Set(['crash', 'rattle', 'ignite', 'explosion']), DRAWN = new Set(['shatter', 'light', 'vessel']);
const hanging = def => (def.covers || def.drapes && def.mount === 'ceiling' ? def.parts.find(p => p.role === 'body' && p.material === 'fabric') : null), source = e => { for (let c = e, i = 0; c && i < 5; c = c.cause, i++) if (c.kind === 'shot' ? c.thing === e.thing : LATER.has(c.kind)) return c; return null; };

// A blanket's foot end hangs down in front of whatever it covers: so much of it, and so far out.
const HEM = 0.18, OVER = 0.05, NET = 0.025;
const rise = (balls, x, z, o) => { o[0] = o[1] = o[2] = 0; for (const b of balls) { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), s = clamp((d - b.core) / b.wide, 0, 1), l = b.h * (1 - s * s * (3 - 2 * s)); if (l > o[0]) { const slope = d > 0 ? -6 * s * (1 - s) / b.wide * b.h / d : 0; o[0] = l; o[1] = slope * dx; o[2] = slope * dz; } } };
// Pulled over somebody, a blanket spans straight from one high place across the bed to the next and from the outermost down to the mattress: the upper hull of every row.
function taut(balls, x0, x1, z0, z1) {
  const nx = Math.ceil((x1 - x0) / NET) + 1, nz = Math.ceil((z1 - z0) / NET) + 1, H = new Float32Array(nx * nz), o = [0, 0, 0], hull = [];
  for (let k = 0; k < nz; k++) {
    const z = z0 + k * NET, r = k * nx, near = balls.filter(b => Math.abs(z - b.z) < b.core + b.wide); if (!near.length) continue; let a = nx, e = -1; for (let i = 0; i < nx; i++) { rise(near, x0 + i * NET, z, o); H[r + i] = o[0]; if (o[0] > 0) { a = Math.min(a, i); e = i; } } if (e < 0) continue; hull.length = 0;
    for (let i = Math.max(0, a - 1), end = Math.min(nx - 1, e + 1); i <= end; i++) { while (hull.length > 1) { const p = hull.at(-2), q = hull.at(-1); if ((H[r + q] - H[r + p]) * (i - p) > (H[r + i] - H[r + p]) * (q - p)) break; hull.pop(); } hull.push(i); }
    for (let j = 1; j < hull.length; j++) { const p = hull[j - 1], q = hull[j]; for (let i = p + 1; i < q; i++) H[r + i] = H[r + p] + (H[r + q] - H[r + p]) * (i - p) / (q - p); }
  }
  const at = (i, k) => H[clamp(k, 0, nz - 1) * nx + clamp(i, 0, nx - 1)], mix = (f, i, k, u, w) => (f(i, k) * (1 - u) + f(i + 1, k) * u) * (1 - w) + (f(i, k + 1) * (1 - u) + f(i + 1, k + 1) * u) * w, gx = (i, k) => (at(i + 1, k) - at(i - 1, k)) / (2 * NET), gz = (i, k) => (at(i, k + 1) - at(i, k - 1)) / (2 * NET);
  return (x, z, o) => { const u = (x - x0) / NET, w = (z - z0) / NET, i = Math.floor(u), k = Math.floor(w); o[0] = mix(at, i, k, u - i, w - k); o[1] = mix(gx, i, k, u - i, w - k); o[2] = mix(gz, i, k, u - i, w - k); };
}
export class Pieces {
  constructor(stage, random = Math.random) { this.stage = stage; this.random = random; this.forms = new Map(); this.world = null; this.clear(); }
  clear() { this.loose = []; this.berths = new Map(); this.work = []; this.doors = []; this.cloths = []; this.fixed = new Map(); this.known = new Map(); this.mirrors = new Map(); this.coats = new Map(); this.few = new Map(); this.panes = new Map(); this.slams = new Map(); this.wheels = new Map(); this.used = new Set(); this.yard = null; this.awake = this.held = false; this.acc = 0; this.ticks = 0; }
  open(world) {
    this.close(); this.world = world; for (const v of this.stage.props.views.values()) { this.form(v.thing.type).ready(v.thing.def, v.thing.type); for (const p of Object.values(v.thing.parts)) if (p.broken) { this.seen(v.thing).add(p.name); const other = strung(v.thing.def, p); if (other) this.stage.props.hide(v, other.name); const own = this.form(v.thing.type).parts[v.parts.indexOf(p.name)]; if (own && (p.away || !['stay', 'chip', 'open'].includes(fate(p, v.thing.def, own)))) this.stage.props.hide(v, p.name); } if (v.thing.parts[SHUTS[v.thing.type]?.prop]?.broken) this.slam(v, true); if (v.thing.def.jams) this.wheel(v); }
  }
  async warm(defs, told = () => {}) { const list = Object.entries(defs).filter(([type]) => this.stage.models.things[type]); for (const [i, [type, def]] of list.entries()) { this.form(type).ready(def, type); if (i % 12 === 0) { told(i / list.length); await new Promise(r => setTimeout(r)); } } }
  close() { for (const p of this.loose) p.mesh.removeFromParent(); for (const f of this.fixed.values()) this.off(f); for (const g of this.used) g.dispose(); for (const c of this.coats.values()) for (const m of c) m.dispose(); this.yard?.free(); this.world = null; this.clear(); }
  off(f) { for (const m of f.meshes) m.removeFromParent(); f.view.kept.delete(f.k); }
  unpin(key) { const f = this.fixed.get(key); if (!f) return false; this.off(f); this.fixed.delete(key); this.doors = this.doors.filter(d => d !== f); return true; }
  form(type) { let f = this.forms.get(type); if (!f) this.forms.set(type, (f = new Form(this.stage.models.things[type]))); return f; }
  seen(t) { let s = this.known.get(t.id); if (!s) this.known.set(t.id, (s = new Set())); return s; }
  mask(v) { let h = v.state.uHide.value; v.parts.forEach((name, k) => { if (this.fixed.has(`${v.thing.id} ${name}`)) h &= ~(1 << k); }); return h; }

  hear(e, v) {
    if (e.kind === 'appears' && e.cause?.kind === 'takes_weapon') { const own = this.stage.props.views.get(e.cause.thing.id); if (own) this.lifted(e, own); } const t = e.thing, from = e.kind === 'gets_loose' && e.cause?.thing; if (from) this.hear({ kind: 'freed', thing: from, cause: e }, this.stage.props.views.get(from.id)); if (this.yard) { if (e.kind === 'pane_breaks') this.opened(e.pane); if (e.kind === 'explosion') this.blast(e); else if (t && e.at && e.kind !== 'shot' && !t.fixed) this.stir(t, e.at); } if (!v || !t) return; if (e.kind === 'repaired') return this.mend(t, v); if (e.kind === 'covered') return this.cover(v); if (e.kind === 'slams' && !e.who || e.kind === 'folds_up' || e.kind === 'opened' && SHUTS[t.type]?.opens && t.parts[SHUTS[t.type].prop].broken || e.kind === 'snap' && t.def.canopy) this.slam(v); const rung = rings(e, t.parts); if (rung) this.ring(v, rung);
    const seen = this.seen(t), shed = (e, p) => this.work.push({ key: `${t.id} ${p.name}`, run: this.shedding(e, v, t, p) }); if (e.kind === 'comes_off') { const p = t.parts[e.part]; if (p.broken) seen.add(p.name); return void shed(e, p); }
    for (const p of Object.values(t.parts)) if (p.broken && !seen.has(p.name)) { if (t.def.loses?.[p.name]) { shed({ n: 0 }, p); continue; } seen.add(p.name); this.part(e, v, t, p); }
  }
  mend(t, v) { const seen = this.seen(t), held = this.slams.get(t.id)?.names ?? []; let lid = false; for (const p of Object.values(t.parts)) { if (p.broken || t.def.loses?.[p.name] || !seen.delete(p.name)) continue; if (SHUTS[t.type]?.prop === p.name) this.lift(v); if (held.includes(p.name)) { this.stage.props.show(v, p.name); this.rehang(v); continue; } const other = strung(t.def, p); if (other && !t.parts[other.name].broken) { const key = `${t.id} ${other.name}`; for (const q of this.loose.filter(q => q.key === key)) this.drop(q); this.work = this.work.filter(w => w.key !== key); this.stage.props.show(v, other.name); } const key = `${t.id} ${p.name}`; for (const name of [p.name, this.fixed.get(key)?.along]) if (this.unpin(`${t.id} ${name}`)) this.stage.props.show(v, name); if (t.def.traps && p.name === 'hinge') lid = true; for (const q of this.loose.filter(q => q.key === key)) this.drop(q); this.work = this.work.filter(w => w.key !== key); this.stage.props.show(v, p.name); } if (lid) this.raise(v); if (t.def.jams) this.wheel(v); }

  crumbs(v, k, l, n, push = 1.4, colour = this.form(v.thing.type).look(k).colour) { const c = v1.fromArray(centre(l)).applyMatrix4(v.mesh.matrixWorld), s = extent(l); this.stage.effects.shatter({ x: c.x, y: c.y, z: c.z }, { x: s[0] / 2, y: s[1] / 2, z: s[2] / 2 }, colour, n, push, v.thing.room.min.y); }
  part(e, v, t, p) {
    const k = v.parts.indexOf(p.name), form = this.form(t.type), own = form.parts[k]; if (!own) return; const what = fate(p, t.def, own), pulled = e.kind === 'pulled_off' && e.part === p.name ? e.to : null; if ((what === 'stay' || what === 'open') && !pulled && !p.away) return;
    const key = `${t.id} ${p.name}`, from = source(e), chip = what === 'chip', hit = from?.kind === 'shot' ? v1.copy(from.at).applyMatrix4(m1.copy((chip && this.fixed.get(key)?.mesh || v.mesh).matrixWorld).invert()).toArray() : [...centre(own).slice(0, 2), own.hi[2]], away = () => this.stage.props.hide(v, p.name); if (!chip || p.away) this.unpin(key); if (p.away) return away();
    if (!pulled) { if (what === 'gone') { away(); if (!DRAWN.has(p.role)) this.crumbs(v, k, own, 14); return; } if (what === 'pop') { away(); return this.crumbs(v, k, own, 110, 2.4); } const panel = what === 'swing' && form.panel(k, p.role === 'coop'); if (panel) { away(); return this.swing(v, k, key, panel); } if (what === 'shut') return this.shut(v); if (what === 'bend') { away(); return this.bend(v, k, key, p); } }
    this.work.push({ key, run: this.breaking(e, v, t, p, { k, key, what, from, hit, pulled }) }); const other = strung(t.def, p); if (other && !t.parts[other.name].broken) this.along(e, v, t, t.parts[other.name], { from, hit });
  }
  along(e, v, t, p, { from, hit }) {
    const k = v.parts.indexOf(p.name), key = `${t.id} ${p.name}`, form = this.form(t.type), at = v1.fromArray(centre(form.parts[k])).applyMatrix4(v.mesh.matrixWorld); if (p.role === 'light') { for (const l of form.shells(k)) this.crumbs(v, k, l, 5, 0.8); return this.stage.props.hide(v, p.name); }
    this.work.push({ key, run: this.breaking(e, v, t, p, { k, key, what: 'fly', from, hit, pulled: { x: at.x + 0.5 * Math.sin(t.yaw), y: t.room.min.y + 0.1, z: at.z + 0.5 * Math.cos(t.yaw) } }) });
  }
  // Somebody took one of them in the hand: it is a thing of its own now, so here it goes without a crumb.
  lifted(e, v) { const { thing: t, part } = e.cause, p = t.parts[part], none = p.broken; if (none) this.seen(t).add(part); this.work.push({ key: `${t.id} ${part}`, run: this.shedding({ n: 1, taken: true, none, drops: [{ from: e.at }] }, v, t, p) }); }
  *shedding(e, v, t, p) {
    const seen = this.seen(t); if (!e.n && seen.has(p.name)) return; const k = v.parts.indexOf(p.name), key = `${t.id} ${p.name}`, form = this.form(t.type), when = this.world.time, back = v.mesh.matrixWorld.clone().invert(); let rest = this.few.get(key) ?? (e.taken ? form.flying(p, k) : form.bunch(k, t.def.loses[p.name])); if (!rest.length) return;
    const take = at => { const q = v1.copy(at).applyMatrix4(back).toArray(), one = rest.reduce((a, b) => (apart(centre(b), q) < apart(centre(a), q) ? b : a)); rest = rest.filter(l => l !== one); return one; }, out = e.drops?.slice(0, rest.length).map(d => take(d.from)) ?? []; if (e.none) rest = []; if (e.burst) this.crumbs(v, k, take(e.cause.at), 16); if (!e.n) { seen.add(p.name); for (const l of rest) this.crumbs(v, k, l, 6); rest = []; }
    this.few.set(key, rest); const list = []; for (const l of parcels(rest)) { yield; solid(l, form.glassy, true); yield; form.seat(l); list.push(l); } yield; this.stage.props.hide(v, p.name); const had = this.fixed.get(key); if (had) { this.off(had); this.fixed.delete(key); for (const { geometry: g } of had.meshes) { this.used.delete(g); g.dispose(); } }
    if (list.length) this.attach(v, key, list, k); if (out.length && !e.taken) this.launch({ e, v, t, p, M: v.mesh.matrixWorld.clone(), base: v.mesh.position.clone(), from: null, key, lumps: out, drops: e.drops, when, gentle: true });
  }
  *breaking(e, v, t, p, { k, key, what, from, hit, pulled }) {
    const form = this.form(t.type), own = form.parts[k], { random } = this, when = this.world.time, near = list => [...list].sort((a, b) => apart(centre(a), hit) - apart(centre(b), hit)); let out = [], left = [], more;
    if (pulled) { const l = { ...form.whole(k), N: form.whole(k).N.slice(), geometry: null }; yield; l.hull = flatten(l); out = [l]; more = { pulled, gentle: true }; }
    else if (what === 'fly') { const all = ['support', 'cable', 'latch', 'brake'].includes(p.role) || FALLS.has(p.role), parts = this.few.get(key) ?? form.flying(p, k), list = all ? parts : near(parts), n = all || p.role === 'blade' ? 8 : 1; out = list.slice(0, n); left = list.slice(n); more = { gentle: !['blade', 'loose', 'pressure', 'message'].includes(p.role) }; }
    else if (what === 'spill') { const all = near(form.items(k)), big = all.filter(l => diag(l) >= CRUMB); if (big.length < all.length) this.crumbs(v, k, own, Math.min(90, (all.length - big.length) * 2)); out = big.slice(0, SPILL); left = big.slice(SPILL); more = { spill: true }; }
    else {
      const { skin } = form.look(k), dish = p.role === 'dish'; more = { gentle: !dish };
      if (what === 'burst') { this.crumbs(v, k, own, 46); const all = near(form.items(k)), n = Math.max(1, Math.round(8 / all.length)); for (const l of all.slice(0, 14)) out.push(...(diag(l) > 0.09 && n > 1 ? yield* crumbling(l, n, skin, random) : [l])); }
      else { if (dish) this.crumbs(v, k, { lo: hit.map(q => q - 0.1), hi: hit.map(q => q + 0.1) }, 46); const r = ['dish', 'message', 'sound', 'step'].includes(p.role) ? clamp(Math.max(...own.size) * 0.2, 0.09, 0.3) : 0.1, got = what === 'rung' && rung(form.shells(k), hit) || (yield* biting(form.shells(k), hit, r, skin, random)); left = got.left; for (const l of got.gone.sort((a, b) => diag(b) - diag(a)).slice(0, 8)) out.push(...(dish && diag(l) > r ? yield* crumbling(l, 3, skin, random) : [l])); }
      out = out.filter(l => diag(l) >= CRUMB);
    }
    for (const l of out) { form.loose(l); yield; } const rest = []; for (const l of parcels(left)) { yield; solid(l, form.glassy, true); yield; form.seat(l); rest.push(l); }
    yield 'alone'; const M = (this.fixed.get(key)?.mesh ?? v.mesh).matrixWorld.clone(); this.unpin(key); this.stage.props.hide(v, p.name); if (rest.length) this.attach(v, key, rest, k); if (out.length) this.launch({ e, v, t, p, M, base: v.mesh.position.clone(), from, key, lumps: out, when, ...more });
  }
  toil() { const t0 = performance.now(); let spent = 0; while (this.work.length && spent < SHARE) { const w = this.work[0]; if (w.alone && spent > 0.8) break; const { done, value } = w.run.next(); w.alone = value === 'alone'; if (done) this.work.shift(); spent = performance.now() - t0; } return spent; }

  coat(v, attached) {
    const key = `${v.thing.id} ${attached}`, had = this.coats.get(key); if (had) return had; const { surfaces, models } = this.stage, s = v.state, own = { uHide: { value: 0 }, ...(attached === 'lid' ? { uBuck: { value: 0 } } : attached ? {} : { uGlow: { value: new THREE.Vector2(0, 0) }, uChar: { value: s.uChar.value }, uWet: { value: s.uWet.value }, uSlide: { value: new THREE.Vector4(0, 0, 0, -1) }, uBuck: { value: 0 } }) }, outdoors = v.thing.room.outdoors, m = [surfaces.solid(models.thingTable, { ...s, ...own }, { outdoors }), surfaces.glass(models.thingTable, { ...s, ...own }, { outdoors })]; this.coats.set(key, m); return m;
  }
  body(l, v, attached) { const g = solid(l, this.form(v.thing.type).glassy, attached), m = this.coat(v, attached), mesh = new THREE.Mesh(g, g.groups.length === 1 ? m[g.groups[0].materialIndex] : m); this.used.add(g); mesh.castShadow = mesh.receiveShadow = true; return mesh; }
  pin(v, l, how = true) { const mesh = this.body(l, v, how); if (!mesh.geometry.boundsTree) withBVH(mesh.geometry); mesh.layers.mask = v.mesh.layers.mask; v.mesh.add(mesh); mesh.updateMatrixWorld(); return mesh; }
  attach(v, key, list, k, how) { const meshes = list.map(l => this.pin(v, l, how)), f = { view: v, k, meshes, mesh: meshes[0] }; (v.kept ??= new Map()).set(k, meshes); this.fixed.set(key, f); const c = this.wheels.get(v.thing.id); if (c) c.a = null; return f; }
  wheel(v) {
    const { id, type } = v.thing, now = v.thing.wings ?? 0; for (const n of WINGS) { const k = v.parts.indexOf(n), key = `${id} ${n}`; if (v.hidden.has(k) || this.fixed.has(key)) continue; this.attach(v, key, [this.form(type).whole(k)], k); this.stage.props.hide(v, n); }
    if (!this.wheels.has(id)) this.wheels.set(id, { view: v, from: now, to: now, ticks: this.world.ticks, a: null }); this.steer(this.wheels.get(id));
  }
  steer(c) {
    const { view: v } = c, now = v.thing.wings ?? 0, n = this.world.ticks - c.ticks; if (n) { c.from = now - (now - c.to) / n; c.to = now; c.ticks = this.world.ticks; } const a = c.from + (c.to - c.from) * this.stage.props.blend; if (a === c.a) return;
    c.a = a; for (const name of WINGS) for (const m of this.fixed.get(`${v.thing.id} ${name}`)?.meshes ?? []) { m.quaternion.setFromAxisAngle(Y, a); m.updateWorldMatrix(false, false); } v.still = false;
  }
  hinge(v, k, key, { gone, left }, more) { const form = this.form(v.thing.type), stay = form.staying(k, { left }), f = this.attach(v, key, [form.moving(k, { gone }), ...(stay ? [stay] : [])], k); Object.assign(f, { t: 0, life: 1.8, ...more }); this.doors.push(f); this.rouse(); }
  swing(v, k, key, panel) { const { door, pivot } = panel, wide = door ? 1.75 : 1.5; this.hinge(v, k, key, panel, { pivot, axis: door ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(1, 0, 0), angle: t => wide * (1 - Math.exp(-6 * t) * Math.cos(7 * t)) }); }
  hang(v) {
    const { id, type } = v.thing, form = this.form(type), had = form.shuts(type), c = { view: v, q: 0, way: 0, moves: [], names: had.parts.map(p => p.name), fall: had.fall }; for (const { name, k, still, moves } of had.parts) { if (v.hidden.has(k)) continue; const f = this.attach(v, `${id} ${name}`, [...moves.map(m => (m.bend ? { ...m.lump, seat: limber(form.seat(m.lump).seat) } : m.lump)), ...(still ? [still] : [])], k); moves.forEach((m, i) => { const mesh = f.meshes[i]; mesh.userData.limp = !!m.bend; c.moves.push({ ...m, mesh }); }); this.stage.props.hide(v, name); } this.slams.set(id, c); return c;
  }
  lay(c, q) {
    c.q = q; for (const m of c.moves) { if (!m.bend) { place(m.mesh, m, q); m.mesh.updateWorldMatrix(false, false); continue; } const g = m.mesh.geometry, { position, normal } = g.attributes; m.bend(q, m.lump.P, m.lump.N, position.array, normal.array); position.needsUpdate = normal.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); g.boundsTree.refit(); } c.view.still = false;
  }
  slide(c, life, pose, done = null) { this.doors = this.doors.filter(d => d.of !== c); this.doors.push({ of: c, view: c.view, t: 0, life, pose: t => this.lay(c, pose(t)), done }); this.rouse(); if (this.mirrors.has(c.view.thing.id)) this.mirror(c.view.thing); }
  slam(v, now = false) {
    const t = v.thing, had = this.form(t.type).shuts(t.type); if (!had) return; const old = this.slams.get(t.id); if (old?.way > 0) return; const c = old ?? this.hang(v), from = c.q, far = 1 - from, fall = c.fall * Math.sqrt(far); c.way = 1; if (now) return this.lay(c, 1);
    if (!old) for (const { k, sheds } of had.parts) for (const l of sheds) this.crumbs(v, k, l, 40, 1.4, this.stage.models.things[t.type].surfaces[l.S[0]].slice(1, 4)); this.slide(c, fall + 0.6, s => (s < fall ? from + far * (s / fall) ** 2 : s >= fall + 0.6 ? 1 : 1 - 0.12 * far * Math.exp(-7 * (s - fall)) * Math.abs(Math.sin(14 * (s - fall)))));
  }
  rehang(v) { const { id } = v.thing, c = this.slams.get(id); this.doors = this.doors.filter(d => d.of !== c); for (const name of c.names) if (this.unpin(`${id} ${name}`)) this.stage.props.show(v, name); this.slams.delete(id); if (c.way > 0) this.slam(v, true); }
  lift(v) { const { id } = v.thing, c = this.slams.get(id); if (!c) return; const from = c.q; c.way = -1; this.slide(c, 0.8, s => from * (1 - (s / 0.8) ** 2 * (3 - s / 0.4)), () => { this.slams.delete(id); for (const name of c.names) if (this.unpin(`${id} ${name}`)) this.stage.props.show(v, name); }); }
  lids(v) { const { thing: t } = v; return t.def.bucks.parts.map(n => t.parts[n]).filter(p => !p.broken).map(p => ({ name: p.name, key: `${t.id} ${p.name}` })); }
  lean(v) { const f = this.lids(v).map(l => this.fixed.get(l.key)).find(Boolean); return f ? f.angle(Math.min(f.t, f.life)) : v.thing.buck?.pitch ?? 0; }
  tilt(v, life, angle, up) { const { y, z } = v.thing.def.bucks; for (const { name, key } of this.lids(v)) { const back = () => { this.unpin(key); this.stage.props.show(v, name); }; this.unpin(key); this.turn(v, v.parts.indexOf(name), key, { life, angle, pivot: [0, y, z], axis: new THREE.Vector3(1, 0, 0), ...(up && { done: back }) }, 'lid'); this.stage.props.hide(v, name); } }
  shut(v) { const from = this.lean(v), { shut } = v.thing.def.bucks, far = shut - from, fall = Math.sqrt(Math.max(0, far) / 6); this.tilt(v, 1.8, s => (s < fall ? from + 6 * s * s : shut - far * 0.18 * Math.exp(-7 * (s - fall)) * Math.abs(Math.sin(16 * (s - fall)))), false); }
  raise(v) { const from = this.lean(v); if (!v.thing.buck) return this.tilt(v, 0.8, s => from * (1 - (s / 0.8) ** 2 * (3 - s / 0.4)), true); for (const { name, key } of this.lids(v)) if (this.unpin(key)) this.stage.props.show(v, name); }
  turn(v, k, key, way, how) { const f = this.attach(v, key, [this.form(v.thing.type).whole(k)], k, how); Object.assign(f, { t: 0, ...way }); this.doors.push(f); this.rouse(); return f; }
  bend(v, k, key, p) {
    const form = this.form(v.thing.type), own = form.parts[k], [x, y, z] = centre(own), { def } = v.thing, whirl = (life, all) => t => all * (1 - (1 - t / life) ** 2), give = (far, pace = 10) => t => far * (1 - Math.exp(-pace * t) * Math.cos(1.6 * pace * t)); if (p.role === 'hour') return this.turn(v, k, key, { life: 5, angle: whirl(5, -40), pivot: [0, own.lo[1] + 0.022, z], axis: new THREE.Vector3(0, 0, 1) }); if (p.role === 'jackpot') return this.turn(v, k, key, { life: 4, angle: whirl(4, 70), pivot: [x, y, z], axis: new THREE.Vector3(1, 0, 0) });
    if (p.role !== 'boom') return this.turn(v, k, key, { life: 1.2, angle: give(p.role === 'snag' ? -1.35 : -0.45), pivot: p.role === 'snag' ? [x, own.lo[1], own.lo[2]] : [x, def.mount === 'ceiling' ? own.hi[1] : own.lo[1], z], axis: new THREE.Vector3(1, 0, 0) });
    const sail = def.parts.find(q => q.role === 'skin'), n = v.parts.indexOf(sail.name), other = `${v.thing.id} ${sail.name}`, { P } = form.whole(n); let top = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > P[top + 1]) top = i; const way = { life: 3, angle: give(-1.1, 3), pivot: [P[top], 0, P[top + 2]], axis: new THREE.Vector3(0, 1, 0) }; this.turn(v, k, key, way).along = sail.name; if (!this.fixed.has(other)) { this.turn(v, n, other, way); this.stage.props.hide(v, sail.name); }
  }
  cover(v) {
    const p = hanging(v.thing.def), key = p && `${v.thing.id} ${p.name}`; if (!p || this.fixed.has(key)) return; const k = v.parts.indexOf(p.name), rest = this.form(v.thing.type).cloth(k), f = this.attach(v, key, [{ ...rest, seat: twin(solid(rest, this.form(v.thing.type).glassy, true)) }], k); this.stage.props.hide(v, p.name); this.cloths.push({ v, rest, mesh: f.mesh, lift: new Float32Array(rest.P.length), slip: new Float32Array(rest.P.length / 3), own: this.form(v.thing.type).parts[k], foot: v.thing.def.covers ? this.form(v.thing.type).parts[k].hi[2] : null, busy: false });
  }
  spread({ mesh, own: { lo, hi } }, balls) { const e = mesh.matrixWorld.elements; return taut(balls.map(b => { const dx = b.x - e[12], dz = b.z - e[14]; return { ...b, x: e[0] * dx + e[2] * dz, z: e[8] * dx + e[10] * dz }; }), lo[0], hi[0], lo[2], hi[2] + OVER + NET); }
  heave(c, dt) {
    const list = this.stage.bulges?.get(c.v.thing.id) ?? []; if (!list.length && !c.busy) return; const { P, N } = c.rest, L = c.lift, e = c.mesh.matrixWorld.elements, n = P.length / 3, { position, normal } = c.mesh.geometry.attributes, Q = position.array, M = normal.array; let low = 9e9, top = 0; for (let i = 0; i < P.length; i += 3) low = Math.min(low, e[1] * P[i] + e[5] * P[i + 1] + e[9] * P[i + 2] + e[13]);
    const balls = list.map(b => ({ x: b.x, z: b.z, h: Math.max(0, b.y + b.r + 0.04 - low), core: b.r * 0.5, wide: b.wide ?? b.r * 0.5 + 0.5 })), up = 1 - Math.exp(-14 * dt), down = 1 - Math.exp(-3.5 * dt), edge = (a, s) => balls.reduce((m, b) => Math.max(m, s * b[a] + b.core + b.wide), -9e9), x0 = -edge('x', -1), x1 = edge('x', 1), z0 = -edge('z', -1), z1 = edge('z', 1), o = [0, 0, 0], over = c.foot === null || !balls.length ? null : this.spread(c, balls); for (let i = 0; i < n; i++) {
      const a = i * 3, x = P[a], y = P[a + 1], z = P[a + 2], hem = c.foot === null ? 0 : clamp((z - c.foot) / HEM + 1, 0, 1), out = hem > 0.5 ? (1 - hem) * HEM + OVER : hem * (HEM + 2 * OVER), wx = e[0] * x + e[4] * y + e[8] * (z + out) + e[12], wz = e[2] * x + e[6] * y + e[10] * (z + out) + e[14], near = wx > x0 && wx < x1 && wz > z0 && wz < z1; if (!near && !L[a] && !c.slip[i]) continue; let h = 0, gx = 0, gz = 0; if (near) { if (over) over(x, z + out, o); else rise(balls, wx, wz, o); [h, gx, gz] = o; if (over) { const g = gx; gx = e[0] * g + e[8] * gz; gz = e[2] * g + e[10] * gz; } }
      const far = out * clamp(h / 0.1, 0, 1); if (hem > 0.5) { gx -= e[8] * h / 0.06; gz -= e[10] * h / 0.06; h *= 2 - 2 * hem; }
      if (!h && !far && L[a] < 2e-4 && c.slip[i] < 2e-4) { c.slip[i] = 0; for (let j = 0; j < 3; j++) { L[a + j] = 0; Q[a + j] = P[a + j]; } for (let j = 0; j < 4; j++) M[i * 4 + j] = N[i * 4 + j]; continue; } const k = h > L[a] ? up : down; h = L[a] += (h - L[a]) * k; gx = L[a + 1] += (gx - L[a + 1]) * k; gz = L[a + 2] += (gz - L[a + 2]) * k; const slip = c.slip[i] += (far - c.slip[i]) * (far > c.slip[i] ? up : down); top = Math.max(top, h, slip); Q[a] = x + e[1] * h; Q[a + 1] = y + e[5] * h; Q[a + 2] = z + e[9] * h + slip;
      const u = N[i * 4], v = N[i * 4 + 1], w = N[i * 4 + 2], tilt = u * e[1] + v * e[5] + w * e[9], p = u - tilt * (e[0] * gx + e[2] * gz), q = v - tilt * (e[4] * gx + e[6] * gz), r = w - tilt * (e[8] * gx + e[10] * gz), size = 127 / (Math.hypot(p, q, r) || 1); M[i * 4] = Math.round(p * size); M[i * 4 + 1] = Math.round(q * size); M[i * 4 + 2] = Math.round(r * size);
    } c.busy = list.length > 0 || top > 0.002; if (!c.busy) { L.fill(0); c.slip.fill(0); Q.set(P); M.set(N); } position.needsUpdate = normal.needsUpdate = true;
  }
  ring(v, { name, role }) {
    const k = v.parts.indexOf(name), key = `${v.thing.id} ${name}`, own = this.form(v.thing.type).parts[k], had = this.fixed.get(key), [x, , z] = own ? centre(own) : []; if (!own || had) { if (had) had.t = 0; return; } const hangs = role === 'summons' || v.thing.def.mount === 'ceiling' || v.thing.def.mount === 'wall', tall = own.size[1], swing = clamp(0.035 / Math.max(tall, 0.1), 0.015, 0.22), pace = clamp(Math.sqrt(3 * G / Math.max(tall, 0.1)), 9, 30), dial = role === 'fortune', way = dial ? { life: 1.6, angle: t => -6 * Math.PI * (1 - (1 - t / 1.6) ** 2), pivot: [x, own.lo[1] + 0.15 * tall, z], axis: new THREE.Vector3(0, 0, 1) } : { life: 1.4, angle: t => -swing * Math.exp(-3 * t) * Math.sin(pace * t), pivot: [x, hangs ? own.hi[1] : own.lo[1], z], axis: new THREE.Vector3(1, 0, 0) }, f = this.turn(v, k, key, { ...way, done: () => { this.off(f); this.fixed.delete(key); this.stage.props.show(v, name); } }); this.stage.props.hide(v, name);
  }

  ground() {
    if (this.yard) return this.yard; const w = (this.yard = new RAPIER.World({ x: 0, y: -G, z: 0 })); w.timestep = DT; this.walls = w.createRigidBody(RAPIER.RigidBodyDesc.fixed()); for (const [x0, x1, y0, y1, z0, z1] of this.world.boxes) w.createCollider(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).setFriction(0.7).setCollisionGroups(group(WALL, LOOSE)), this.walls); this.glazing(); return w;
  }
  glazing() { for (const p of this.world.panes) if (!p.broken) this.panes.set(p.index, this.yard.createCollider(RAPIER.ColliderDesc.cuboid((p.x1 - p.x0) / 2, (p.y1 - p.y0) / 2, 0.01).setTranslation((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, p.z).setCollisionGroups(group(WALL, LOOSE)), this.walls)); }
  opened(index) { const pane = this.panes.get(index); if (pane) { this.yard.removeCollider(pane, true); this.panes.delete(index); } }
  land(v, side = 0) { return this.form(v.thing.type).relief(this.mask(v), this.slams.get(v.thing.id)?.way > 0, side); }
  mirror(t) {
    const v = this.stage.props.views.get(t.id), side = sideUp(t.body.rotation()), hidden = v && `${this.mask(v)} ${this.slams.get(t.id)?.way ?? 0} ${side}`, had = this.mirrors.get(t.id); if (had && had.hidden === hidden || t.gone || t.fixed && t.def.mount === 'ceiling') return; if (had) this.unmirror(had); const p = t.pos, q = t.body.rotation(), body = this.yard.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q)); let desc = RAPIER.ColliderDesc.cuboid(t.half.x, t.half.y, t.half.z);
    if (v) { const [V, I] = this.land(v, side).shell(); if (I.length) desc = RAPIER.ColliderDesc.trimesh(V, I); } this.yard.createCollider(desc.setFriction(0.6).setCollisionGroups(group(this.berth(t), LOOSE)), body); this.mirrors.set(t.id, { t, body, hidden, side, p: { x: p.x, y: p.y, z: p.z }, q: { x: q.x, y: q.y, z: q.z, w: q.w } });
  }
  berth({ id }) { if (!this.berths.has(id)) this.berths.set(id, 4 << (this.berths.size % 12)); return this.berths.get(id); }
  past(t) { return group(LOOSE, WALL | FURNITURE & ~this.berth(t)); }
  unmirror(m) { this.yard.removeRigidBody(m.body); this.mirrors.delete(m.t.id); this.jolt(m.p, m.t.half); }
  jolt(at, half, more = 0.6) { const r = Math.hypot(half.x, half.y, half.z) + more; for (const p of this.loose) if (p.still && Math.hypot(p.pos.x - at.x, p.pos.y - at.y, p.pos.z - at.z) < r) this.wake(p); }
  around() { const moving = this.loose.filter(p => !p.still); if (moving.length) for (const t of this.world.things.values()) { if (t.gone || this.mirrors.has(t.id)) continue; const c = t.pos, h = t.half, r = Math.max(h.x, h.z) + 1.1; if (moving.some(p => Math.abs(p.pos.x - c.x) < r && Math.abs(p.pos.z - c.z) < r && Math.abs(p.pos.y - c.y) < h.y + 2.5)) this.mirror(t); } }
  follow(jump = false) {
    let near = false; for (const m of [...this.mirrors.values()]) { if (m.t.gone) { this.unmirror(m); near = true; continue; } const p = m.t.pos, a = m.p; if (m.t.fixed && p.x === a.x && p.y === a.y && p.z === a.z) continue; const q = m.t.body.rotation(), b = m.q; if (Math.abs(p.x - a.x) + Math.abs(p.y - a.y) + Math.abs(p.z - a.z) + Math.abs(q.x - b.x) + Math.abs(q.y - b.y) + Math.abs(q.z - b.z) + Math.abs(q.w - b.w) < 2e-4) continue; m.p = { x: p.x, y: p.y, z: p.z }; m.q = { x: q.x, y: q.y, z: q.z, w: q.w }; if (sideUp(q) !== m.side) { this.mirror(m.t); near = true; continue; } if (jump) { m.body.setTranslation(m.p, true); m.body.setRotation(m.q, true); } else { m.body.setNextKinematicTranslation(m.p); m.body.setNextKinematicRotation(m.q); } for (const o of this.loose) if (m.t.gap(o.pos) < 0.4) { near = true; if (o.still) this.wake(o); } } return near;
  }
  rouse() { if (this.awake) return; this.awake = true; if (this.yard) this.follow(true); }
  stir(t, at) { this.jolt(at, t.half); if (this.awake) this.mirror(t); }
  wake(p) { this.rouse(); p.still = false; p.calm = 0; p.since = this.ticks; p.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); }
  blast(e) { const r = 2 + Math.sqrt(e.power) * 0.6; for (const p of this.loose) { const d = [p.pos.x - e.at.x, p.pos.y - e.at.y + 0.3, p.pos.z - e.at.z], g = Math.hypot(...d); if (g > r) continue; this.wake(p); const s = 7 * (1 - g / r), n = unit(d), v = p.body.linvel(); p.body.setLinvel({ x: v.x + n[0] * s, y: v.y + n[1] * s + 1, z: v.z + n[2] * s }, true); } }

  launch(job) {
    const { e, v, t, p, M, base, from, key, lumps, spill, gentle, pulled, drops, when } = job, { random } = this, flew = e.flew ?? null, w = this.ground(), room = t.room, blade = p.role === 'blade', spread = k => (random() - 0.5) * k; this.rouse(); this.mirror(t); const land = this.land(v), drift = t.gone || t.fixed ? { x: 0, y: 0, z: 0 } : t.body.linvel(), turn = new THREE.Quaternion(), front = new THREE.Vector3(0, 0, 1); M.decompose(v1, turn, v2); front.applyQuaternion(turn);
    const way = flew ? unit([flew.to.x - flew.from.x, flew.to.y - flew.from.y, flew.to.z - flew.from.z]) : from?.kind === 'shot' ? [from.dir.x, from.dir.y, from.dir.z] : from?.kind === 'explosion' ? unit([base.x - from.at.x, 0.5, base.z - from.at.z]) : [0, 0, 0];
    lumps.forEach((l, i) => {
      const home = centre(l), at = new THREE.Vector3().fromArray(home).applyMatrix4(M), { desc, round, lies = null } = l.hull, size = diag(l), inside = land.top(home[0], home[2]) > l.lo[1] + 0.02, lead = i === 0 && !spill, fall = drops?.[i] ?? (lead && e.late && !flew.who ? { to: flew.to, late: e.late } : null), who = lead && !!flew?.who, mesh = this.body(l, v, false); let s, flight = 0;
      if (spill) {
        const r = t.scattered?.r ?? 1.6, to = v2.set(home[0], 0, home[2]); const roll = round ? 0.6 : 0.85; if (inside) to.set(home[0] + spread(1.2 * r), 0, land.hi[2] + 0.12 + random() * r * 0.7);
        else if (random() < 0.9) {
          const [, d, x, z] = [[land.hi[0] - home[0], 1, 0], [home[0] - land.lo[0], -1, 0], [land.hi[2] - home[2], 0, 1], [home[2] - land.lo[2], 0, -1]].map(([d, x, z]) => { const q = v1.set(home[0] + x * (d + 0.4), 0, home[2] + z * (d + 0.4)).applyMatrix4(M); return [(d + 0.2) * (0.5 + random()) + (q.x < room.min.x || q.x > room.max.x || q.z < room.min.z || q.z > room.max.z ? 9 : 0), d, x, z]; }).sort((a, b) => a[0] - b[0])[0], u = 1.3 + d * 0.9 + random() * 0.5, T = (d + 0.04) / u, side = spread(0.9) * u, q = v1.set(x * u + (x ? 0 : side), 0, z * u + (z ? 0 : side)).applyQuaternion(turn); s = [q.x, (0.07 + random() * 0.06) / T + G * T / 2, q.z];
        }
        else { const a = random() * 6.283, far = r * Math.sqrt(random()); to.set(Math.sin(a) * far, 0, Math.cos(a) * far); }
        if (!s) { to.applyMatrix4(M); const vy = 0.9 + random() * 0.8, T = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(at.y - room.min.y, 0.05))) / G, dx = clamp(to.x, room.min.x + 0.15, room.max.x - 0.15) - at.x, dz = clamp(to.z, room.min.z + 0.15, room.max.z - 0.15) - at.z, f = Math.min(roll / T, 3 / Math.max(Math.hypot(dx, dz), 0.01)); s = [dx * f, vy, dz * f]; }
      }
      else if (fall) { const T = Math.max(fall.late - (this.world.time - when), 0.1); s = [(fall.to.x - at.x) / T, (fall.to.y + Math.min(...extent(l)) / 2 - at.y) / T + G * T / 2, (fall.to.z - at.z) / T]; flight = Math.round(T / DT); }
      else if (pulled) { const d = [pulled.x - at.x, pulled.y - at.y, pulled.z - at.z], T = clamp(Math.hypot(...d) / 5, 0.25, 0.9); s = [d[0] / T, d[1] / T + G * T / 2, d[2] / T]; }
      else if (lead && flew && (flew.who || flew.thing)) { const d = [flew.to.x - at.x, flew.to.y - at.y, flew.to.z - at.z], T = clamp(Math.hypot(...d) / (blade ? 14 : 9), 0.1, 0.7); s = [d[0] / T, d[1] / T + G * T / 2, d[2] / T]; if (who) flight = Math.round(T / DT); }
      else { const speed = clamp(2.4 / size ** 0.7, 1.2, 7.5) * (gentle ? 0.4 : 1) * (0.75 + random() * 0.5); s = [way[0] * speed + spread(0.35 * speed + 0.3), way[1] * speed + 0.6 + random() * (gentle ? 0.6 : 1.5), way[2] * speed + spread(0.35 * speed + 0.3)]; const g = s[0] * front.x + s[2] * front.z; if (inside && g < 0.6) { s[0] += front.x * (0.9 - 1.4 * g); s[2] += front.z * (0.9 - 1.4 * g); } s[0] += drift.x; s[1] += Math.max(drift.y, -2); s[2] += drift.z; }
      const body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(turn).setCcdEnabled(true).setAngularDamping(round ? 1.6 : 0.5).setLinearDamping(fall ? 0 : round ? 0.6 : 0.08)), collider = w.createCollider(desc.setDensity(600).setFriction(round ? 0.35 : 0.6).setRestitution(round ? 0.4 : 0.22).setCollisionGroups(who ? group(LOOSE, 0) : inside ? this.past(t) : group(LOOSE, ALL)), body), whirl = clamp(Math.hypot(...s) / Math.max(size, 0.12), 1.5, blade ? 22 : 13) * (pulled ? 0.08 : gentle ? 0.5 : 1); body.setLinvel({ x: s[0], y: s[1], z: s[2] }, true); body.setAngvel(who ? { x: whirl, y: 0, z: spread(3) } : { x: spread(2) * whirl, y: spread(2) * whirl, z: spread(2) * whirl }, true);
      if (lies) mesh.geometry.boundingSphere.radius = lies.reach; const q = { key, lies, mesh, body, collider, view: v, thing: t, inside, size, round, flight, falls: !!fall, push: spill || pulled || flight || inside || p.role === 'grab' ? null : { v: s, at: at.clone(), tick: this.ticks + 6 }, still: false, calm: 0, fade: 0, born: this.ticks, since: this.ticks, room: null, pos: at, turn: turn.clone(), was: { p: at.clone(), q: turn.clone() } }; mesh.matrixAutoUpdate = false; this.loose.push(q); this.pose(q, 1); this.house(q);
    }); this.thin();
  }
  sag(p, dt) {
    const s = p.lies, { position, normal } = p.mesh.geometry.attributes, Q = position.array, M = normal.array; s.t += dt; const r = clamp((s.t - 0.1) / 0.7, 0, 1), k = r * r * (3 - 2 * r); for (let i = 0; i < Q.length; i++) Q[i] = s.P0[i] + (s.P1[i] - s.P0[i]) * k; for (let i = 0; i < M.length; i += 4) { const n = [0, 1, 2].map(a => s.N0[i + a] * (1 - k) + s.N1[i + a] * k), l = Math.hypot(...n) || 1; for (let a = 0; a < 3; a++) M[i + a] = Math.round(n[a] / l * 127); } position.needsUpdate = normal.needsUpdate = true; if (r === 1) p.lies = null;
  }
  thin() { const here = this.loose.filter(p => !p.fade), over = here.length - MAX; if (over > 0) for (const p of here.sort((a, b) => (a.size > 0.3) - (b.size > 0.3) || a.born - b.born).slice(0, over)) p.fade = 0.4; }
  drop(p) { p.mesh.removeFromParent(); this.yard.removeRigidBody(p.body); this.loose = this.loose.filter(q => q !== p); if (p.still) this.jolt(p.pos, NONE, 0.35); }
  house(p) { const i = INDEX[this.world.roomAt(p.pos)?.id ?? 'terrace']; if (p.room !== i) { this.stage.groups[i].add(p.mesh); p.room = i; } }
  pose(p, k) { const m = p.mesh; m.position.lerpVectors(p.was.p, p.pos, k); m.quaternion.slerpQuaternions(p.was.q, p.turn, k); m.scale.setScalar(p.fade ? Math.max(0.001, p.fade / 0.4) : 1); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; }
  free(p) { p.inside = false; p.collider.setCollisionGroups(group(LOOSE, ALL)); }
  slip(p) { const { v, at } = p.push; p.push = null; if (p.pos.distanceTo(at) > 0.03 * Math.hypot(...v)) return; const n = v1.set(0, 0, 1).transformDirection(p.view.mesh.matrixWorld), g = v[0] * n.x + v[2] * n.z, more = g < 0.6 ? 0.9 - 1.4 * g : 0; p.inside = true; p.collider.setCollisionGroups(this.past(p.thing)); this.wake(p); p.body.setLinvel({ x: v[0] + n.x * more, y: v[1], z: v[2] + n.z * more }, true); }
  clears(p) { const r = this.land(p.view), l = v1.copy(p.pos).applyMatrix4(m1.copy(p.view.mesh.matrixWorld).invert()), c = p.size * 0.45; return l.x < r.lo[0] - c || l.x > r.hi[0] + c || l.z < r.lo[2] - c || l.z > r.hi[2] + c || l.y > r.hi[1] + c || l.y < r.lo[1] - c; }

  step() {
    this.ticks++; let live = this.follow(); if (this.ticks % 8 === 1) this.around();
    for (const p of this.loose) { if (p.falls) { if (p.inside && this.clears(p)) this.free(p); if (--p.flight <= 0) { p.falls = false; p.body.setLinearDamping(p.round ? 0.6 : 0.08); } } else if (p.flight) { if (--p.flight === 0) { const v = p.body.linvel(); p.body.setLinvel({ x: v.x * 0.08, y: 0.4, z: v.z * 0.08 }, true); this.free(p); } } else if (p.inside && this.clears(p)) this.free(p); else if (p.push && this.ticks >= p.push.tick) this.slip(p); }
    this.yard.step(); for (const p of [...this.loose]) {
      if (p.fade) { p.fade -= DT; live = true; if (p.fade <= 0) { this.drop(p); continue; } } if (p.still) continue; const c = p.body.translation(), q = p.body.rotation(), v = p.body.linvel(), w = p.body.angvel(), speed = Math.hypot(v.x, v.y, v.z); p.calm = speed < 0.1 && Math.hypot(w.x, w.y, w.z) * p.size < 0.2 ? p.calm + 1 : 0; if (c.y < -8) { this.drop(p); continue; }
      p.was.p.copy(p.pos); p.was.q.copy(p.turn); p.pos.set(c.x, c.y, c.z); p.turn.set(q.x, q.y, q.z, q.w); p.still = p.calm > 20 || p.body.isSleeping() || this.ticks - p.since > 480 && speed < 0.5; if (p.still) { p.body.setBodyType(RAPIER.RigidBodyType.Fixed, false); this.pose(p, 1); this.house(p); } else { live = true; if (this.ticks % 6 === 0) this.house(p); }
    } return live;
  }

  update(dt) {
    if (!this.world) return; const spent = this.work.length ? this.toil() : 0; if (dt <= 0) return; this.held = spent > SHARE * 0.8 && !this.held; if (!this.yard && this.world.time > 0) { this.ground(); this.yard.step(); } for (const id of this.stage.bulges?.keys() ?? []) { const v = this.stage.props.views.get(id); if (v?.thing.def.covers) this.cover(v); } for (const c of this.cloths) this.heave(c, dt); for (const c of this.wheels.values()) this.steer(c); if (!this.awake) return; let live = false;
    for (const d of this.doors) { d.t += dt; if (d.pose) { d.pose(Math.min(d.t, d.life)); continue; } d.mesh.quaternion.setFromAxisAngle(d.axis, d.angle(Math.min(d.t, d.life))); d.mesh.position.fromArray(d.pivot).negate().applyQuaternion(d.mesh.quaternion).add(v1.fromArray(d.pivot)); d.mesh.updateWorldMatrix(false, false); d.view.still = false; } for (const d of this.doors) if (d.t >= d.life) d.done?.(); this.doors = this.doors.filter(d => d.t < d.life); if (this.doors.length) live = true;
    if (this.yard) { let on = true; this.acc = Math.min(this.acc + dt, 0.2); while (!this.held && this.acc >= DT) { on = this.step(); this.acc -= DT; } if (on) live = true; for (const p of this.loose) if (p.lies) { this.sag(p, dt); live = true; } for (const p of this.loose) if (!p.still || p.fade) this.pose(p, this.acc / DT); } this.awake = live;
  }
}
