const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const SHY = {};
export const RUN = 12;

export const earshot = (w, e) => (!e.at ? 0 : e.kind === 'shot' || e.kind === 'shell_lit' || e.gadget === 'match' && !e.special ? 5 : e.who && e.kind !== 'guard_fires' || e.loud < 0.3 ? 0 : Math.min(e.loud * 8, 30) * (w.carry ?? 1));
export const hearing = (w, e, room, pos) => { const far = earshot(w, e) * (!e.room || e.room === room || e.room.outdoors && room.outdoors ? 1 : 0.45), d = Math.hypot(flat(e.at, pos), e.at.y - pos.y); return d < far ? far / (d + 0.5) : 0; };

export function fright(w, e, a, own) {
  const s = hearing(w, e, a.room, a.pos); if (!s) return null; const last = a.scared ?? { s: 0, at: -9 }, ago = w.time - last.at, chain = w.chain(e);
  if (ago < 0.5 && s <= last.s && e.kind !== 'shot' || ago < 1 && last.e && chain.includes(last.e) || e.loud < 1.5 && chain.some(own)) return null;
  a.scared = { e, s, at: w.time }; return { yaw: flat(e.at, a.pos) > 0.05 ? Math.atan2(a.pos.x - e.at.x, a.pos.z - e.at.z) : a.yaw, far: RUN };
}

export function crossing(eye, dir, a, b) {
  const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, w = { x: eye.x - a.x, y: eye.y - a.y, z: eye.z - a.z }, dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z, along = dot(dir, u), long = dot(u, u), k = Math.max(0, Math.min(1, (dot(u, w) - along * dot(dir, w)) / Math.max(1e-9, long - along * along)));
  const at = { x: a.x + u.x * k, y: a.y + u.y * k, z: a.z + u.z * k }, d = dot(dir, { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z }); return { d, at, off: Math.hypot(eye.x + dir.x * d - at.x, eye.y + dir.y * d - at.y, eye.z + dir.z * d - at.z) };
}
export function beside(eye, dir, at, half, gap) {
  const l = Math.hypot(dir.x, dir.z) || 1, x = dir.x / l, z = dir.z / l, off = (at.x - eye.x) * z - (at.z - eye.z) * x;
  return Math.abs(off) < half * 0.35 ? { x: at.x - x * gap, z: at.z - z * gap } : { x: at.x - z * Math.sign(off) * gap, z: at.z + x * Math.sign(off) * gap };
}
