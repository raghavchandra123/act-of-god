export const CELL = 0.4;
const RIM = 0.3;

export const STEPS = 28;
// How high the feet are on a flight of stairs: along the middle of the steps, level on the landing behind the last one.
export const climb = ({ at, end }, z) => { const k = STEPS * Math.min(1, Math.max(0, (z - at.z) / (end.top - at.z))); return at.y + (end.y - at.y) * Math.min(2 * k, k + 0.5, STEPS) / STEPS; };

// The flight or its landing that something at this place would fall on, if there is one just under it.
export const flightAt = (links, p) => links.find(({ at, end }) => end?.top && Math.abs(p.x - at.x) < 0.8 && (p.z - at.z) * (p.z - end.z - Math.sign(end.z - at.z) * 0.7) <= 0 && p.y > climb({ at, end }, p.z) - 0.3);
// Counted in steps up from the foot of a flight.
// How far up and down its flight a puddle reaches.
export const stretch = ({ at, end }, q) => { const way = Math.sign(at.z - end.z), step = Math.abs(end.top - at.z) / STEPS; return { way, up: q.at.z - way * q.r, down: q.at.z + way * (q.r + step * q.run) }; };
export const rung = ({ at, end }, z) => STEPS * (z - at.z) / (end.top - at.z);
const ranOver = (q, { x, z }) => { const k = Math.floor(rung(q.flight, z)), span = q.r * STEPS / Math.abs(q.flight.end.top - q.flight.at.z), mid = rung(q.flight, q.at.z); return k >= 0 && k < mid && k >= Math.floor(mid - span - q.run) && Math.abs(x - q.at.x) < q.r; };
export const steps = (q, p) => {
  if (Math.hypot(q.at.x - p.pos.x, q.at.z - p.pos.z) > q.r && !(q.flight && ranOver(q, p.pos))) return false; const l = q.flight, on = p.onStairs && p.stair?.link;
  if (!l) return p.pos.y <= q.at.y + 0.3 && (q.room === p.room || !!on && q.room === on.b && p.pos.y > q.at.y - 0.4);
  return (p.room === l.a || p.room === l.b) && Math.abs(p.pos.y - climb(l, p.pos.z)) < 0.3 && (Math.abs(p.pos.x - l.at.x) < 0.8 || (p.pos.z - l.at.z) * (l.end.z - l.at.z) < 0);
};

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const shut = t => !!t.def.jams && t.jammed && !t.open && !t.gone;
export const closed = t => shut(t) || !!t.choked && !t.gone;
export const doorsOf = w => { if (w.doors?.n !== w.things.size) { const list = [...w.things.values()].filter(t => t.def.jams); for (const t of list) t.way = w.links.find(l => !l.end && (l.a === t.room || l.b === t.room) && flat(l.at, t.pos) < t.half.z + 0.6) ?? null; w.doors = { n: w.things.size, list }; } return w.doors.list; };
export const inDoor = (t, p) => !t.gone && flat(t.pos, p) < t.half.x - 0.05 && Math.abs(p.y - t.pos.y + t.half.y) < 1;
export const outward = t => { const d = t.way && flat(t.way.at, t.pos); return d ? { x: (t.way.at.x - t.pos.x) / d, z: (t.way.at.z - t.pos.z) / d } : { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }; };
export const mouth = (t, from = null) => { const d = outward(t), k = (t.half.z + 0.4) * (!t.way && from && (from.x - t.pos.x) * d.x + (from.z - t.pos.z) * d.z > 0 ? 1 : -1); return { x: t.pos.x + d.x * k, y: t.room.min.y, z: t.pos.z + d.z * k }; };
export const wayOut = (t, from) => { const m = mouth(t, from), l = t.way; return l && flat(l.at, from) < flat(m, from) ? { at: { ...l.at }, room: l.a === t.room ? l.b : l.a } : { at: m, room: t.room }; };

function gridFor(world, room) {
  if (room.grid && world.time - room.gridAt < 1.5) return room.grid;
  const nx = Math.max(1, Math.ceil((room.max.x - room.min.x) / CELL)), nz = Math.max(1, Math.ceil((room.max.z - room.min.z) / CELL)), solid = new Uint8Array(nx * nz);
  for (const t of world.things.values()) {
    if (t.gone || t.carrier || t.def.size[1] < 0.12 || t.def.bathes || t.def.opening && !t.def.jams) continue; const p = t.pos;
    if (p.x + t.half.x < room.min.x || p.x - t.half.x > room.max.x || p.z + t.half.z < room.min.z || p.z - t.half.z > room.max.z || p.y - t.half.y > room.min.y + 1.7 || p.y + t.half.y < room.min.y + 0.12) continue;
    const c = Math.abs(Math.cos(t.yaw)), s = Math.abs(Math.sin(t.yaw)), wx = t.def.foot?.[0] / 2 || t.half.x, wz = t.def.foot?.[1] / 2 || t.half.z, hx = wx * c + wz * s + 0.3, hz = wx * s + wz * c + 0.3;
    for (let i = Math.max(0, Math.floor((p.x - hx - room.min.x) / CELL)); i <= Math.min(nx - 1, Math.floor((p.x + hx - room.min.x) / CELL)); i++)
      for (let k = Math.max(0, Math.floor((p.z - hz - room.min.z) / CELL)); k <= Math.min(nz - 1, Math.floor((p.z + hz - room.min.z) / CELL)); k++) {
        const x = room.min.x + (i + 0.5) * CELL, z = room.min.z + (k + 0.5) * CELL; if (Math.abs(x - p.x) < hx && Math.abs(z - p.z) < hz) solid[i * nz + k] = 1;
      }
  }
  room.gridAt = world.time; return (room.grid = { nx, nz, solid });
}

const around = (room, g, spots) => { const near = spots.filter(s => s.room === room && !s.flight); if (!near.length) return g; const solid = g.solid.slice(); for (let i = 0; i < g.nx; i++) for (let k = 0; k < g.nz; k++) { const x = room.min.x + (i + 0.5) * CELL, z = room.min.z + (k + 0.5) * CELL; if (near.some(s => Math.hypot(x - s.at.x, z - s.at.z) < s.r + RIM)) solid[i * g.nz + k] = 1; } return { ...g, solid }; };
const cellOf = (room, g, p) => [Math.min(g.nx - 1, Math.max(0, Math.floor((p.x - room.min.x) / CELL))), Math.min(g.nz - 1, Math.max(0, Math.floor((p.z - room.min.z) / CELL)))];

// The flight a mess is in the way of: the one it lies on, or the one whose top end it covers.
export const flightOf = (links, m) => m.flight ?? links.find(l => l.end?.top && l.b === m.room && flat(l.end, m.at) < m.r + RIM) ?? null;
export const vacant = (world, room, p) => { const g = gridFor(world, room), [i, k] = cellOf(room, g, p); return !g.solid[i * g.nz + k]; };

function nearestFree(g, [i, k]) {
  if (!g.solid[i * g.nz + k]) return [i, k]; let best = null, near = 1e9;
  for (let r = 1; r < 16 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const x = i + a, z = k + b; if (x < 0 || z < 0 || x >= g.nx || z >= g.nz || g.solid[x * g.nz + z]) continue; const d = a * a + b * b; if (d < near) { near = d; best = [x, z]; } }
  return best ?? [i, k];
}

function within(world, room, from, to, spots) {
  const g = around(room, gridFor(world, room), spots), n = g.nx * g.nz, [si, sk] = nearestFree(g, cellOf(room, g, from)), [ti, tk] = nearestFree(g, cellOf(room, g, to)), start = si * g.nz + sk, goal = ti * g.nz + tk;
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

export function route(world, from, fromRoom, to, toRoom, spots = []) {
  const doors = doorsOf(world), held = doors.find(t => t.room === fromRoom && inDoor(t, from)); if (held) { const near = wayOut(held, from), other = held.way && (near.room === held.room ? { at: held.way.at, room: held.way.a === held.room ? held.way.b : held.way.a } : { at: mouth(held), room: held.room }), out = other?.room === toRoom ? other : near, rest = route(world, out.at, out.room, to, toRoom, spots); return rest && [{ ...out.at, door: held, through: true }, ...rest]; }
  if (fromRoom === toRoom) return within(world, fromRoom, from, to, spots);
  const best = new Map([[fromRoom, 0]]), came = new Map(), at = new Map([[fromRoom, from]]), open = [fromRoom], done = new Set();
  while (open.length) {
    open.sort((a, b) => best.get(a) - best.get(b)); const r = open.shift(); if (r === toRoom) break; if (done.has(r)) continue; done.add(r);
    for (const l of world.links) { if (!l.open || (l.a !== r && l.b !== r) || spots.some(s => s.flight === l)) continue; const n = l.a === r ? l.b : l.a, p = at.get(r), v = best.get(r) + Math.hypot(l.at.x - p.x, l.at.y - p.y, l.at.z - p.z); if (v < (best.get(n) ?? Infinity)) { best.set(n, v); came.set(n, l); at.set(n, l.end && n === l.b ? l.end : l.at); open.push(n); } }
  }
  if (!came.has(toRoom)) return null; const hops = []; for (let r = toRoom; r !== fromRoom;) { const l = came.get(r); hops.unshift([l, r]); r = l.a === r ? l.b : l.a; }
  const path = []; let p = from, r = fromRoom;
  for (const [l, n] of hops) { const gate = doors.find(t => t.way === l && !t.gone); if (gate) { const out = r === gate.room, m = mouth(gate), leg = within(world, r, p, out ? m : l.at, spots); if (!leg) return null; path.push(...leg, { ...(out ? m : l.at), gate }, { ...(out ? l.at : m), door: gate, through: true }); p = out ? l.at : m; r = n; continue; } const near = l.end && n === l.a ? l.end : l.at, far = l.end ? (n === l.b ? l.end : l.at) : l.at, leg = within(world, r, p, near, spots); if (!leg) return null; path.push(...leg, { ...near, stairs: false }); if (l.end) path.push({ ...far, stairs: true, link: l }); p = far; r = n; }
  const last = within(world, r, p, to, spots); return last && [...path, ...last];
}
