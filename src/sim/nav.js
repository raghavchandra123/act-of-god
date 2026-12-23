const CELL = 0.4;

function gridFor(world, room) {
  if (room.grid && world.time - room.gridAt < 1.5) return room.grid;
  const nx = Math.max(1, Math.ceil((room.max.x - room.min.x) / CELL)), nz = Math.max(1, Math.ceil((room.max.z - room.min.z) / CELL)), solid = new Uint8Array(nx * nz);
  for (const t of world.things.values()) {
    if (t.gone || t.carrier || t.def.size[1] < 0.12 || t.def.bathes || t.def.opening) continue; const p = t.pos;
    if (p.x + t.half.x < room.min.x || p.x - t.half.x > room.max.x || p.z + t.half.z < room.min.z || p.z - t.half.z > room.max.z || p.y - t.half.y > room.min.y + 1.7 || p.y + t.half.y < room.min.y + 0.12) continue;
    const c = Math.abs(Math.cos(t.yaw)), s = Math.abs(Math.sin(t.yaw)), wx = t.def.foot?.[0] / 2 || t.half.x, wz = t.def.foot?.[1] / 2 || t.half.z, hx = wx * c + wz * s + 0.3, hz = wx * s + wz * c + 0.3;
    for (let i = Math.max(0, Math.floor((p.x - hx - room.min.x) / CELL)); i <= Math.min(nx - 1, Math.floor((p.x + hx - room.min.x) / CELL)); i++)
      for (let k = Math.max(0, Math.floor((p.z - hz - room.min.z) / CELL)); k <= Math.min(nz - 1, Math.floor((p.z + hz - room.min.z) / CELL)); k++) {
        const x = room.min.x + (i + 0.5) * CELL, z = room.min.z + (k + 0.5) * CELL; if (Math.abs(x - p.x) < hx && Math.abs(z - p.z) < hz) solid[i * nz + k] = 1;
      }
  }
  room.gridAt = world.time; return (room.grid = { nx, nz, solid });
}

const cellOf = (room, g, p) => [Math.min(g.nx - 1, Math.max(0, Math.floor((p.x - room.min.x) / CELL))), Math.min(g.nz - 1, Math.max(0, Math.floor((p.z - room.min.z) / CELL)))];

export const vacant = (world, room, p) => { const g = gridFor(world, room), [i, k] = cellOf(room, g, p); return !g.solid[i * g.nz + k]; };

function nearestFree(g, [i, k]) {
  if (!g.solid[i * g.nz + k]) return [i, k]; let best = null, near = 1e9;
  for (let r = 1; r < 14 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const x = i + a, z = k + b; if (x < 0 || z < 0 || x >= g.nx || z >= g.nz || g.solid[x * g.nz + z]) continue; const d = a * a + b * b; if (d < near) { near = d; best = [x, z]; } }
  return best ?? [i, k];
}

function within(world, room, from, to) {
  const g = gridFor(world, room), n = g.nx * g.nz, [si, sk] = nearestFree(g, cellOf(room, g, from)), [ti, tk] = nearestFree(g, cellOf(room, g, to)), start = si * g.nz + sk, goal = ti * g.nz + tk;
  const cost = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), done = new Uint8Array(n), open = [[0, start]]; cost[start] = 0;
  while (open.length) {
    let b = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[b][0]) b = i; const [, c] = open.splice(b, 1)[0]; if (c === goal) break; if (done[c]) continue; done[c] = 1; const i = Math.floor(c / g.nz), k = c % g.nz;
    for (let a = -1; a <= 1; a++) for (let d = -1; d <= 1; d++) {
      if (!a && !d) continue; const x = i + a, z = k + d; if (x < 0 || z < 0 || x >= g.nx || z >= g.nz) continue; const q = x * g.nz + z; if (g.solid[q] || done[q] || (a && d && (g.solid[i * g.nz + z] || g.solid[x * g.nz + k]))) continue;
      const v = cost[c] + (a && d ? 1.414 : 1); if (v < cost[q]) { cost[q] = v; came[q] = c; open.push([v + Math.hypot(ti - x, tk - z), q]); }
    }
  }
  if (goal !== start && came[goal] < 0) return null; const cells = []; for (let c = goal; c >= 0 && c !== start; c = came[c]) cells.unshift(c);
  const pts = cells.map(c => ({ x: room.min.x + (Math.floor(c / g.nz) + 0.5) * CELL, y: room.min.y, z: room.min.z + ((c % g.nz) + 0.5) * CELL })), out = []; let at = from, i = 0;
  const clear = (a, b) => { const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL / 2)); for (let s = 1; s < steps; s++) { const [x, z] = cellOf(room, g, { x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps }); if (g.solid[x * g.nz + z]) return false; } return true; };
  while (i < pts.length) { let j = pts.length - 1; while (j > i && !clear(at, pts[j])) j--; out.push(pts[j]); at = pts[j]; i = j + 1; }
  if (!g.solid[goal] && Math.hypot(to.x - (pts.at(-1) ?? from).x, to.z - (pts.at(-1) ?? from).z) < CELL * 1.5 && !g.solid[cellOf(room, g, to)[0] * g.nz + cellOf(room, g, to)[1]]) out.push({ x: to.x, y: room.min.y, z: to.z });
  return out;
}

export function route(world, from, fromRoom, to, toRoom) {
  if (fromRoom === toRoom) return within(world, fromRoom, from, to);
  const best = new Map([[fromRoom, 0]]), came = new Map(), at = new Map([[fromRoom, from]]), open = [fromRoom], done = new Set();
  while (open.length) {
    open.sort((a, b) => best.get(a) - best.get(b)); const r = open.shift(); if (r === toRoom) break; if (done.has(r)) continue; done.add(r);
    for (const l of world.links) { if (!l.open || (l.a !== r && l.b !== r)) continue; const n = l.a === r ? l.b : l.a, p = at.get(r), v = best.get(r) + Math.hypot(l.at.x - p.x, l.at.y - p.y, l.at.z - p.z); if (v < (best.get(n) ?? Infinity)) { best.set(n, v); came.set(n, l); at.set(n, l.end && n === l.b ? l.end : l.at); open.push(n); } }
  }
  if (!came.has(toRoom)) return null; const hops = []; for (let r = toRoom; r !== fromRoom;) { const l = came.get(r); hops.unshift([l, r]); r = l.a === r ? l.b : l.a; }
  const path = []; let p = from, r = fromRoom;
  for (const [l, n] of hops) { const near = l.end && n === l.a ? l.end : l.at, far = l.end ? (n === l.b ? l.end : l.at) : l.at, leg = within(world, r, p, near); if (!leg) return null; path.push(...leg, { ...near, stairs: false }); if (l.end) path.push({ ...far, stairs: true, link: l }); p = far; r = n; }
  const last = within(world, r, p, to); return last && [...path, ...last];
}
