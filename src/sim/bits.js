const G = 9.81, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), DOWN = { x: 0, y: -1, z: 0 };
const place = (r, x, z) => ({ x: clamp(x, r.min.x + 0.15, r.max.x - 0.15), y: r.min.y, z: clamp(z, r.min.z + 0.15, r.max.z - 0.15) }), fallTime = (from, to) => Math.sqrt(2 * Math.max(from.y - to.y, 0.05) / G);
export const turned = ({ x, y, z, w }, v) => { const a = 2 * (y * v.z - z * v.y), b = 2 * (z * v.x - x * v.z), c = 2 * (x * v.y - y * v.x); return { x: v.x + w * a + y * c - z * b, y: v.y + w * b + z * a - x * c, z: v.z + w * c + x * b - y * a }; };

function bit(w, t) {
  const a = w.random() * 2 * Math.PI, up = 0.2 + w.random() * 0.6, k = 1 - up * 0.7, o = turned(t.body.rotation(), { x: Math.sin(a) * t.half.x * k, y: (up * 2 - 1) * t.half.y, z: Math.cos(a) * t.half.z * k }), c = t.pos, r = t.room, from = { x: c.x + o.x, y: Math.max(c.y + o.y, r.min.y + 0.05), z: c.z + o.z };
  const n = Math.hypot(o.x, o.z) || 1, far = 0.2 + w.random() * 0.6, to = place(r, from.x + o.x / n * far, from.z + o.z / n * far); return { from, to, late: fallTime(from, to) };
}

// A part made of many small pieces never goes all at once: a bullet breaks the one it hits, and a jolt shakes a few off, each of which falls to a place of its own.
export function shed(w, t, p, { how, cause }) {
  if (p.broken || t.gone) return; const one = how === 'bullet'; if (!one && t.shook > w.time - 0.6) return; if (!one) t.shook = w.time;
  const had = p.left ?? t.def.loses[p.name], n = Math.min(had, one ? 1 : 3 + Math.floor(w.random() * 3)); p.left = had - n; p.broken = !p.left; t.lost = (t.lost ?? 0) + n;
  const e = w.emit('comes_off', { thing: t, part: p.name, n, burst: one, drops: one ? [] : Array.from({ length: n }, () => bit(w, t)), loud: 0.5, cause }); if (one) t.shards = { r: 0.5 + Math.max(t.half.x, t.half.z), sharp: true, cause: e }; return e;
}

// What is knocked off high up does not fly level over everyone's head: it falls, on whoever stands below on that side.
export function plunge(w, t, dir, e) {
  const c = t.pos, r = t.room, from = { x: c.x, y: c.y + t.half.y + 0.05, z: c.z }, n = Math.hypot(dir.x, dir.z) || 1, d = { x: dir.x / n, z: dir.z / n }, wide = Math.max(t.half.x, t.half.z), below = w.people.filter(p => !p.dead && p.room === r && flat(p.pos, c) < wide + 1.6 && (p.pos.x - c.x) * d.x + (p.pos.z - c.z) * d.z > flat(p.pos, c) * 0.8).sort((a, b) => flat(a.pos, c) - flat(b.pos, c))[0];
  const far = wide + 0.6, to = below ? { ...below.pos } : place(r, c.x + d.x * far, c.z + d.z * far); e.late = fallTime(from, to); e.flew = { from, to, who: null, thing: null }; w.after(e.late, () => w.strike({ ...to, y: to.y + 2.2 }, DOWN, 30 + 6 * (from.y - to.y), e, { skip: t, reach: 2.3 }));
}
