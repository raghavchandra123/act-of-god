import { MATERIALS } from '../../sim/materials.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), GRAINS = 2400, mix = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

export function rind({ geometry: g, parts }, def, n = GRAINS) {
  const P = g.attributes.position, S = g.attributes.surf, I = g.index, burns = parts.map(p => { const q = def.parts.find(d => d.name === p); return !!q && MATERIALS[q.material].burnTime > 0; }), faces = [], sums = []; let total = 0;
  for (let i = 0; i < I.count; i += 3) {
    const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (!burns[S.getY(a)]) continue; const ux = P.getX(b) - P.getX(a), uy = P.getY(b) - P.getY(a), uz = P.getZ(b) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
    total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; faces.push(i); sums.push(total);
  }
  const at = new Float32Array(faces.length ? n * 3 : 0), part = new Uint8Array(at.length / 3); let f = 0;
  for (let k = 0; k < part.length; k++) {
    while (f < faces.length - 1 && sums[f] < (k + 0.5) / n * total) f++; let u = (0.5 + k * 0.7548776662) % 1, v = (0.5 + k * 0.5698402910) % 1; if (u + v > 1) { u = 1 - u; v = 1 - v; } const [a, b, c] = [0, 1, 2].map(j => I.getX(faces[f] + j)), w = 1 - u - v;
    at[k * 3] = P.getX(a) * w + P.getX(b) * u + P.getX(c) * v; at[k * 3 + 1] = P.getY(a) * w + P.getY(b) * u + P.getY(c) * v; at[k * 3 + 2] = P.getZ(a) * w + P.getZ(b) * u + P.getZ(c) * v; part[k] = S.getY(a);
  }
  return { at, part };
}

export function seats({ at, part }, { x, y, z, w }, away, most) {
  const pts = []; for (let k = 0; k < part.length; k++) { if (away.has(part[k])) continue; const a = at[k * 3], b = at[k * 3 + 1], c = at[k * 3 + 2], tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); pts.push([a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]); } if (!pts.length) return null;
  const span = k => { const s = pts.map(p => p[k]).sort((a, b) => a - b), e = Math.floor(s.length * 0.01); return [s[e], s[s.length - 1 - e]]; }, [x0, x1] = span(0), [y0, y1] = span(1), wide = Math.max(0.2, x1 - x0), high = Math.max(0.2, y1 - y0), cell = clamp(Math.min(wide, high) / 9, 0.09, 0.28), nx = Math.max(3, Math.ceil(wide / cell)), ny = Math.max(3, Math.ceil(high / cell)), grid = new Array(nx * ny).fill(null);
  for (const p of pts) { const i = Math.floor((p[0] - x0) / wide * nx), j = Math.floor((p[1] - y0) / high * ny); if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const c = i + j * nx; if (!grid[c] || p[2] > grid[c][2]) grid[c] = p; }
  const cellAt = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? null : grid[i + j * nx]), size = clamp(0.62 * Math.sqrt(wide * high), 0.4, 2.6), low = [], rims = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const p = cellAt(i, j); if (!p) continue; if (j < ny * 0.3) { let clear = true; for (let q = 0; q < j; q++) if (cellAt(i, q)) clear = false; if (clear) low.push(p); continue; } if (j < ny * 0.35) continue;
    const beside = [cellAt(i - 1, j), cellAt(i + 1, j)], hollow = [-3, -2, 2, 3].map(d => cellAt(i + d, j)).filter(q => q && q[2] > p[2] + 0.35), edge = !cellAt(i, j + 1) ? 1 : beside.some(q => !q) ? 0.75 : hollow.length > 1 && hollow.some(q => q[0] < p[0]) && hollow.some(q => q[0] > p[0]) ? 1.15 : 0.3; rims.push([p, edge]);
  }
  const seed = pts.length + Math.round(high * 100), foot = clamp(Math.ceil(wide / (size * 0.55)), 3, 6), list = [], take = (p, w, tall, k) => list.push({ x: p[0], y: p[1], z: p[2], w, tall, rel: clamp((p[1] - y0) / high, 0, 1), seed: k * 0.031 });
  const feet = low.length ? low : [pts.reduce((a, b) => (b[1] < a[1] ? b : a))]; for (let i = 0; i < foot; i++) {
    const u = i / (foot - 1) * 2 - 1, want = (x0 + x1) / 2 + (u * 0.80 + (mix(seed, i) - 0.5) * 0.10) * wide / 2, p = feet.reduce((a, b) => (Math.abs(b[0] - want) < Math.abs(a[0] - want) ? b : a)), mid = 1 - Math.abs(u), j = mix(seed + 3, i), W = size * (0.86 + 0.40 * mid + 0.16 * j); take(p, W, clamp(high * (0.50 + 0.30 * mid + 0.14 * j) / W, 1.15, 2.1), i);
  }
  const more = Math.min(4, most - foot), held = list.map(f => [f.x, f.y]); for (let k = 0; k < more && rims.length; k++) {
    let best = null, far = 0; for (const [p, edge] of rims) { const d = Math.min(...held.map(h => Math.hypot(h[0] - p[0], (h[1] - p[1]) * 0.8))) * edge; if (d > far) { far = d; best = p; } } if (!best || far < size * 0.22) break; held.push([best[0], best[1]]); const j = mix(seed + 11, k); take(best, size * [0.72, 0.42, 0.58, 0.36][k] * (0.9 + 0.2 * j), 1.45 + 0.45 * j, foot + k);
  }
  return { list, wide, high, size, x: (x0 + x1) / 2, y0, y1, front: Math.max(...feet.map(p => p[2])) };
}

export function tongues({ list, high }, { grow = 1, fade = 1, others = 0 } = {}) {
  const lift = (0.35 + 0.65 * grow) * (1 + 0.07 * Math.min(others, 5)), out = [];
  for (const f of [...list].sort((a, b) => a.z - b.z)) { const k = clamp((grow * 1.3 - f.rel) / 0.3, 0, 1) * fade; if (k < 0.05) continue; const w = f.w * lift * (0.45 + 0.55 * k); out.push({ ...f, w, tall: f.tall * (0.6 + 0.4 * k), y: f.y - 0.05 * w * f.tall, root: f.y }); }
  return out;
}
