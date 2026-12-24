import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decode } from '../src/world/pack.js';
import { ROOMS } from '../src/sim/hotel.js';

const base = new URL('../public/hotel', import.meta.url).pathname, head = JSON.parse(fs.readFileSync(`${base}.json`, 'utf8')), A = decode(head, zlib.gunzipSync(fs.readFileSync(`${base}.pak`))), it = head.items.ground, CELL = 0.25;
const RUNS = ROOMS.find(r => r.id === 'terrace').solids.map(([x0, x1, y0, y1, z0, z1]) => ({ x0, x1, y0, y1, z0, z1 })), POSTS = RUNS.flatMap(({ x0, x1 }) => Array.from({ length: 8 }, (_, i) => x0 + (x1 - x0) * i / 7));
const at = i => [0, 1, 2].map(k => A.P[(it.v[0] + i) * 3 + k] * it.scale), front = []; for (let t = 0; t < it.t[1]; t++) { const v = [0, 1, 2].map(k => A.T[(it.t[0] + t) * 3 + k]), P = v.map(at); if (P.every(p => p[2] > 15.5 && p[2] < 16.1 && p[1] > -0.01 && p[1] < 1.7)) front.push({ P, of: head.surfaces[A.S[(it.v[0] + v[0]) * 4]][0] }); }
const mid = (T, k) => (T.P[0][k] + T.P[1][k] + T.P[2][k]) / 3, between = front.filter(T => RUNS.some(r => mid(T, 0) > r.x0 && mid(T, 0) < r.x1) && POSTS.every(x => Math.abs(mid(T, 0) - x) > 0.27)), span = (Ts, k) => Ts.flatMap(T => T.P.map(p => p[k])).reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [9e9, -9e9]);
const cells = new Map(); for (const T of front) { const [a, b] = span([T], 0); for (let c = Math.floor(a / CELL); c <= Math.floor(b / CELL); c++) cells.set(c, [...(cells.get(c) ?? []), T.P]); }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hits = (o, d, [a, b, c]) => { const e = sub(b, a), f = sub(c, a), h = cross(d, f), k = dot(e, h); if (Math.abs(k) < 1e-12) return false; const s = sub(o, a), u = dot(s, h) / k, q = cross(s, e), v = dot(d, q) / k, t = dot(f, q) / k; return u >= 0 && v >= 0 && u + v <= 1 && t > 1e-4; };
const hidden = (p, eye) => { const d = sub(eye, p), x = z => p[0] + d[0] * (z - p[2]) / d[2], [a, b] = [x(15.5), x(16.1)].sort((m, n) => m - n); for (let c = Math.floor(a / CELL); c <= Math.floor(b / CELL); c++) if (cells.get(c)?.some(T => hits(p, d, T))) return true; return false; };

test('the terrace railing is as long, as high and as thick as what stops a sleigh there, and leaves the same way out', () => {
  assert.equal(RUNS.length, 2); for (const { x0, x1, y1, z0, z1 } of RUNS) { const run = between.filter(T => mid(T, 0) > x0 && mid(T, 0) < x1), rail = run.filter(T => mid(T, 1) > 0.95), [a, b] = span(run, 1), [c, d] = span(run, 2); assert.ok(a < 0.01 && Math.abs(b - y1) < 0.012, `from ${a} to ${b}, not ${y1}`); assert.ok(c >= z0 && d <= z1, `${c} to ${d}`);
    for (let x = x0 + 0.3; x < x1 - 0.3; x += 0.1) assert.ok(POSTS.some(q => Math.abs(q - x) < 0.27) || rail.some(T => { const [l, r] = span([T], 0); return l <= x && r >= x; }), `no handrail at ${x.toFixed(1)}`); }
  assert.equal(front.filter(T => mid(T, 1) > 0.05 && mid(T, 0) > RUNS[0].x1 + 0.3 && mid(T, 0) < RUNS[1].x0 - 0.3).length, 0);
});
test('between the posts stands iron on a low kerb and nothing of stone', () => { assert.deepEqual([...new Set(between.filter(T => span([T], 1)[1] > 0.1 && mid(T, 1) < 1).map(T => T.of))].sort(), ['brass', 'iron']); });
test('whoever lies behind it is seen from the ridge', () => {
  let s = 7, n = 0, lost = 0; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; for (let i = 0; i < 150; i++) { const a = r() * 6.283, x = i % 2 ? -39 + r() * 31 : -2 + r() * 35, z = 8 + r() * 7; for (let k = 0; k < 12; k++) { const u = (r() - 0.5) * 1.7, v = (r() - 0.5) * 0.45, p = [x + Math.cos(a) * u - Math.sin(a) * v, 0.04 + r() * 0.2, Math.min(15.5, z + Math.sin(a) * u + Math.cos(a) * v)]; for (const e of [-36, -18, 0, 18, 36]) { n++; if (hidden(p, [e, 10.3, 103])) lost++; } } }
  assert.ok(lost / n <= 0.2, `${(100 * lost / n).toFixed(1)} percent hidden`);
});
