// Compares two exported packs after a Blender export: node tools/shade.mjs <old pack> <new pack> [name ...], each given without its ending, e.g. public/things.
// The baked shading depends on where a model stands in the export grid, so a partial or a full export can make models lighter or darker that nobody has touched.
import fs from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { decode } from '../src/world/pack.js';
const [before, after, ...only] = process.argv.slice(2); if (!after) { console.error('usage: node tools/shade.mjs <old pack> <new pack> [name ...]'); process.exit(2); }
const load = f => { const head = JSON.parse(fs.readFileSync(`${f}.json`)); return { head, at: decode(head, new Uint8Array(gunzipSync(fs.readFileSync(`${f}.pak`)))) }; }, X = load(before), Y = load(after), OFF = 6;
function shades({ head, at: { P, S, T } }, name) {
  const { v, t, scale } = head.items[name], per = new Map(); let area = 0, sum = 0;
  for (let k = t[0]; k < t[0] + t[1]; k++) {
    const [a, b, c] = [0, 1, 2].map(i => v[0] + T[k * 3 + i]), u = [0, 1, 2].map(e => (P[b * 3 + e] - P[a * 3 + e]) * scale), w = [0, 1, 2].map(e => (P[c * 3 + e] - P[a * 3 + e]) * scale), size = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2, shade = (S[a * 4 + 2] + S[b * 4 + 2] + S[c * 4 + 2]) / 3, surface = head.surfaces[S[a * 4]][0], o = per.get(surface) ?? { area: 0, sum: 0 };
    o.area += size; o.sum += size * shade; per.set(surface, o); area += size; sum += size * shade;
  }
  return { all: sum / area, per: new Map([...per].filter(([, o]) => o.area > 0).map(([n, o]) => [n, o.sum / o.area])) };
}
let off = 0; const names = only.length ? only : [...new Set([...Object.keys(X.head.items), ...Object.keys(Y.head.items)])];
for (const n of names) {
  if (!X.head.items[n] || !Y.head.items[n]) { off++; console.log(`${n}: only in the ${X.head.items[n] ? 'old' : 'new'} pack`); continue; }
  const a = shades(X, n), b = shades(Y, n), far = [...b.per].filter(([m, s]) => a.per.has(m) && Math.abs(s - a.per.get(m)) > OFF).map(([m, s]) => `${m} ${a.per.get(m).toFixed(0)} to ${s.toFixed(0)}`); if (!far.length && Math.abs(a.all - b.all) <= OFF) continue;
  off++; console.log(`${n}: ${a.all.toFixed(0)} to ${b.all.toFixed(0)} of 255${far.length ? `; ${far.join(', ')}` : ''}`);
}
console.log(`${names.length} models compared, ${off} with a brightness that differs by more than ${OFF} of 255`); process.exitCode = off ? 1 : 0;
