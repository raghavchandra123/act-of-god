import * as THREE from 'three';
const mulberry = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function layer(size, cells, octaves, seed) {
  const r = mulberry(seed), out = new Float32Array(size * size); let amp = 0.5, sum = 0;
  for (let o = 0, c = cells; o < octaves; o++, c *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: c * c }, r), k = c / size; sum += amp;
    for (let y = 0; y < size; y++) { const fy = y * k, iy = fy | 0, ty = fy - iy, wy = ty * ty * (3 - 2 * ty), a = iy * c, b = ((iy + 1) % c) * c; for (let x = 0; x < size; x++) { const fx = x * k, ix = fx | 0, tx = fx - ix, wx = tx * tx * (3 - 2 * tx), jx = (ix + 1) % c; out[y * size + x] += amp * ((g[a + ix] * (1 - wx) + g[a + jx] * wx) * (1 - wy) + (g[b + ix] * (1 - wx) + g[b + jx] * wx) * wy); } }
  }
  let lo = 9, hi = -9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return out.map(v => (v - lo) / (hi - lo));
}

export function makeNoise(size = 512) {
  const l = [layer(size, 4, 6, 3), layer(size, 8, 5, 17), layer(size, 16, 4, 29), layer(size, 64, 3, 41)], d = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = l[k][i] * 255;
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
