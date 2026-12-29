export const MAX_TEETH = 20;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Split a pane along radial cracks and staggered rings. Adjacent sectors
// share their entire spoke. The last ring leaves a tooth in the actual frame.
export function fracture({ x0, x1, y0, y1, z = 0.03 }, { at, dir, speed = 3 }, floors, random = Math.random) {
  const w = x1 - x0, h = y1 - y0, bands = h > 5 ? 4 : 3;
  const half = clamp(Math.round(w * h * 11 / (4 * bands)), 5, Math.min(MAX_TEETH / 2, Math.floor(30 / bands)));
  const across = clamp(Math.round(half * w / (w + h)), 2, half - 2);
  const origin = { x: clamp(at.x, x0 + 0.035, x1 - 0.035), y: clamp(at.y, y0 + 0.035, y1 - 0.035) };
  const spokes = [], shards = [], rim = [], power = clamp(speed, 0, 10);
  function edge(x, y, dx, dy, count) {
    for (let i = 0; i < count; i++) {
      const f = (i + (i ? 0.55 * (random() - 0.5) : 0)) / count;
      const end = { x: x + f * dx, y: y + f * dy }, ring = [];
      for (let j = 1; j < bands; j++) {
        const t = ((j + 0.6 * (random() - 0.5)) / bands) ** 1.65;
        ring.push(mix(origin, end, t));
      }
      spokes.push({ ring, end });
    }
  }
  edge(x0, y0, w, 0, across); edge(x1, y0, 0, h, half - across);
  edge(x1, y1, -w, 0, across); edge(x0, y1, 0, -h, half - across);

  function cut(a, b, c) {
    const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3;
    // Inradius measures the width of a needle of glass independently of length.
    const twiceArea = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const s = twiceArea / (distance(a, b) + distance(b, c) + distance(c, a));
    const dx = x - origin.x, dy = y - origin.y, d = Math.hypot(dx, dy), near = 1 / (0.6 + d);
    const side = (random() < 0.84 ? 1 : -1) * (dir < 0 ? -1 : 1);
    const spin = (5 + 5 * near) / (1 + 3 * s), kick = (0.55 + 0.12 * power) * near;
    shards.push({
      x, y, z, s, ax: a.x - x, ay: a.y - y, bx: b.x - x, by: b.y - y,
      vx: dx * kick * (0.3 + random()), vy: dy * kick * 0.56 + random() * 0.55 - 0.24,
      vz: side * (0.32 + random() * 0.64 + power * near * (0.14 + random() * 0.37)),
      wx: (random() - 0.5) * spin, wy: (random() - 0.5) * spin, wz: (random() - 0.5) * 3,
      wait: Math.min(0.25, (d + random() * 0.44) / (20 + power * 2.4)),
      floor: side < 0 ? floors.inside : floors.outside
    });
  }

  for (let i = 0; i < spokes.length; i++) {
    const { ring: A, end: a } = spokes[i], { ring: B, end: b } = spokes[(i + 1) % spokes.length];
    cut(origin, A[0], B[0]);
    for (let j = 1; j < A.length; j++) {
      if (random() < 0.5) { cut(A[j - 1], A[j], B[j]); cut(A[j - 1], B[j], B[j - 1]); }
      else { cut(A[j - 1], A[j], B[j - 1]); cut(A[j], B[j], B[j - 1]); }
    }
    const base = mix(a, b, 0.22 + random() * 0.56), axis = a.x === b.x ? 'x' : 'y';
    const left = A.at(-1), right = B.at(-1);
    const space = Math.min(Math.abs(left[axis] - base[axis]), Math.abs(right[axis] - base[axis]));
    const depth = Math.min(space * 0.78, 0.04 + random() ** 2 * 0.44);
    const tip = mix(base, origin, depth / Math.abs(origin[axis] - base[axis]));
    cut(left, a, tip); cut(left, tip, right); cut(right, tip, b);
    rim.push({ a, b, tip });
  }
  return { shards, rim };
}
