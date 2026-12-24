import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decode } from '../src/world/pack.js';

const base = new URL('../public/hotel', import.meta.url).pathname, POSTS = [[-40, -7], [-3, 34]].flatMap(([a, b]) => Array.from({ length: 8 }, (_, i) => a + (b - a) * i / 7));
const head = JSON.parse(fs.readFileSync(`${base}.json`, 'utf8')), A = decode(head, zlib.gunzipSync(fs.readFileSync(`${base}.pak`))), it = head.items.ground, snow = head.surfaces.findIndex(s => s[0] === 'snow');
const at = i => [0, 1, 2].map(k => A.P[(it.v[0] + i) * 3 + k] * it.scale), tris = []; for (let t = 0; t < it.t[1]; t++) { const v = [0, 1, 2].map(k => A.T[(it.t[0] + t) * 3 + k]); if (A.S[(it.v[0] + v[0]) * 4] === snow) tris.push(v.map(at)); }
const caps = POSTS.map(x => tris.filter(T => { const c = [0, 1, 2].map(k => (T[0][k] + T[1][k] + T[2][k]) / 3); return Math.abs(c[0] - x) < 0.27 && c[1] > 1.14 && c[1] < 1.62 && c[2] > 15.5 && c[2] < 16.1; }));
const hull = P => { P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 1e-7) h.pop(); h.push(p); } return h.slice(0, -1); }; return [...half(P), ...half(P.reverse())]; };
const turns = h => h.map((b, i) => { const a = h.at(i - 1), c = h[(i + 1) % h.length], d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return { y: b[1], turn: Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 57.3, side: Math.min(Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(b[0] - a[0], b[1] - a[1])) }; });

test('every terrace post wears snow where a shot looks for it, and nothing of it sticks out or hangs lower', () => {
  caps.forEach((c, i) => { assert.ok(c.length > 50, `post ${i}: ${c.length}`); for (const T of c) for (const [x, y, z] of T) assert.ok(Math.abs(x - POSTS[i]) < 0.262 && Math.abs(z - 15.8) < 0.262 && y > 1.145 && y < 1.615, `post ${i} at ${[x - POSTS[i], y, z - 15.8].map(v => v.toFixed(3))}`); });
});
test('seen through the scope its outline has no corners', () => {
  for (const [name, flat] of [['front', p => [p[0], p[1]]], ['side', p => [p[2], p[1]]]]) caps.forEach((c, i) => { const worst = Math.max(...turns(hull(c.flat().map(flat))).filter(t => t.y > 1.25).map(t => Math.min(t.turn, t.side * 57.3 / 0.01))); assert.ok(worst < 17, `post ${i} ${name}: ${worst.toFixed(1)} degrees`); });
});
test('no two caps are the same', () => { const top = caps.map((c, i) => c.flat().reduce((a, p) => (p[1] > a[1] ? p : a), [0, 0, 0])).map((p, i) => `${(p[0] - POSTS[i]).toFixed(2)} ${p[1].toFixed(2)}`); assert.ok(new Set(top).size > 8, top.join(', ')); });
