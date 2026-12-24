import OUTLETS from './outlets.json' with { type: 'json' };
import { turned } from './bits.js';

const G = 9.81, BODY = 0.3, TALL = 1.8, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const flight = (drop, rise) => (drop <= 0 ? 0 : (rise + Math.sqrt(rise * rise + 2 * G * drop)) / G);
export const facing = (v, h) => { const x = v.x / Math.max(h.x, 0.1) * 0.6, z = Math.max(0.4, v.z / Math.max(h.z, 0.1)), n = Math.hypot(x, z); return { dx: x / n, dz: z / n }; };

// How fast each stream leaves a broken outlet: all round from a sprinkler, in a narrow fan forwards from everything else. The page draws exactly these.
export function streams(t, { dx, dz }, leak = t.leak) {
  if (t.type === 'sprinkler') return Array.from({ length: 30 }, (_, i) => { const g = i * 2.399, s = 0.7 + 1.9 * Math.sqrt((i + 0.5) / 30); return { x: Math.cos(g) * s, y: 0.3, z: Math.sin(g) * s }; });
  const n = Math.min(7, 1 + Math.floor(leak * 0.8)), v = Math.min(3.2, 0.5 + Math.sqrt(leak) * 1.1); return Array.from({ length: n }, (_, i) => ({ x: dx * v + (i - (n - 1) / 2) * 0.12, y: 0.1, z: dz * v * (1 - i * 0.08) }));
}
function shape(t, leak) {
  const [x, y, z] = OUTLETS[t.type], v = turned(t.body.rotation(), { x, y, z }), all = streams(t, facing(v, t.half), leak), mean = k => all.reduce((s, q) => s + q[k], 0) / all.length, mid = { x: mean('x'), z: mean('z') }, wide = Math.max(...all.map(q => flat(q, mid)));
  const from = { x: t.pos.x + v.x, y: t.pos.y + v.y, z: t.pos.z + v.z }; return level => { const s = flight(from.y - level, all[0].y); return s && { x: from.x + mid.x * s, z: from.z + mid.z * s, r: wide * s }; };
}

// Where it lands on the floor, and how wide the floor is wet from the first moment.
export function lands(t, leak = t.leak) {
  const { min, max } = t.room, at = shape(t, leak)(min.y) || { x: t.pos.x, z: t.pos.z, r: 0 }; return { x: clamp(at.x, min.x + 0.2, max.x - 0.2), y: min.y, z: clamp(at.z, min.z + 0.2, max.z - 0.2), r: at.r };
}
export function wetted(t, people) {
  const at = shape(t, t.leak); return people.filter(p => { for (let h = 0; h < TALL; h += 0.2) { const q = at(p.pos.y + h); if (q && flat(p.pos, q) < q.r + BODY) return true; } return false; });
}
// The smallest puddle that holds both the one that is there and the round patch of floor that is wet now.
export function patch(q, to) {
  const d = flat(q.at, to); if (d + to.r <= q.r) return { at: q.at, r: q.r }; if (d + q.r <= to.r) return { at: { x: to.x, y: q.at.y, z: to.z }, r: to.r };
  const r = (d + q.r + to.r) / 2, k = (r - q.r) / d; return { at: { x: q.at.x + (to.x - q.at.x) * k, y: q.at.y, z: q.at.z + (to.z - q.at.z) * k }, r };
}
