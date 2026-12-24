import { MATERIALS, FLUIDS } from './materials.js';
import { THINGS } from './things.js';
import { COVER, SEATS } from './seats.js';
import { ROOMS, LINKS, EXIT, KEEP_CLEAR, BANKS, RAILING, SHORE, PLACED, RIDGE, POSTS, EDGES, NEVER_BARE, ALWAYS, COUNT, LEAST, SETS, COPIES, PAIRS, NOT_DRAWN, HOME, ALSO } from './hotel.js';

const GAP = 0.05, HEAD = 1.9, LINE = 0.45, FLAT = 0.12, HAND = 0.11;
const pick = (r, a) => a[Math.floor(r() * a.length)], between = (r, a, b) => a + r() * Math.max(b - a, 0);
const byId = Object.fromEntries(ROOMS.map(q => [q.id, q])), mostOf = t => (t.mass >= 30 || t.size[0] * t.size[1] > 2.5 ? (t.rolls ? 2 : 1) : t.mass >= 8 ? 2 : 4);
const sightline = (room, z) => { const top = room.max.y - 0.14; return top - (11.5 - top) / 103 * Math.abs(z) - 0.06; };
const heatShy = t => t.parts.some(p => MATERIALS[p.material].burnTime || MATERIALS[p.material].becomes) || (t.holds && !FLUIDS[t.holds.fluid].airborne && FLUIDS[t.holds.fluid].burnTime > 0);
const DOORS = LINKS.flatMap(([a, b, at, end]) => [{ room: a, ...at, stairs: !!end }, { room: b, ...(end ?? at), stairs: !!end }]).concat({ room: 'terrace', ...EXIT, stairs: false });
const LINES = Object.fromEntries(ROOMS.map(q => { const d = DOORS.filter(o => o.room === q.id); return [q.id, d.flatMap((a, i) => d.slice(i + 1).filter(b => !(a.stairs && b.stairs)).map(b => [a, b]))]; }));
const PILLARS = POSTS.map(p => ({ x: p.x, y: p.foot, z: 0, hx: 0.32, hz: 0.42, h: p.top - p.foot })), LEDGES = ROOMS.filter(q => q.balcony).map(q => ({ x: (q.min.x + q.max.x) / 2, y: 4.7, z: 1.1, hx: (q.max.x - q.min.x) / 2, hz: 1.12, h: 0.3 }));
const SOLIDS = ROOMS.flatMap(q => (q.solids ?? []).map(([x0, x1, y0, y1, z0, z1]) => ({ x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, h: y1 - y0 })));
const BUILDING = [...PILLARS, ...LEDGES, ...SOLIDS];
const gapsIn = room => { const runs = (room.solids ?? []).filter(s => s[1] - s[0] > 0.5 && s[4] > room.max.z - 0.5).sort((a, b) => a[0] - b[0]); return runs.slice(1).map((s, i) => [runs[i][1], s[0]]); };
const STRIPS = Object.fromEntries(ROOMS.filter(q => q.balcony).map(q => { const taken = [...gapsIn(q).map(([a, b]) => [a - 0.2, b + 0.2]), ...DOORS.filter(d => d.room === q.id).map(d => [d.x - 0.97, d.x + 0.97])].sort((a, b) => a[0] - b[0]), free = []; let x = q.min.x + 0.2; for (const [a, b] of [...taken, [q.max.x - 0.2, 0]]) { if (a > x) free.push([x, a]); x = Math.max(x, b); } return [q.id, free]; }));
const locate = c => { let best = null, near = 0.6; const y = c.y + c.h / 2; for (const q of ROOMS) { if (c.x < q.min.x || c.x > q.max.x || c.z < q.min.z || c.z > q.max.z) continue; const off = Math.max(q.min.y - 0.1 - y, y - q.max.y, 0); if (off < near || off === near && (!best || q.min.y > best.min.y)) { best = q; near = off; } } return best?.id; };
const homes = k => { const t = THINGS[k]; return t.rooms ?? [...(HOME[k] ?? ROOMS.filter(q => q.area.includes(t.area)).map(q => q.id)), ...ROOMS.filter(q => ALSO[q.id]?.includes(k)).map(q => q.id)]; };

const hits = (a, b, pad = 0) => Math.abs(a.x - b.x) < a.hx + b.hx + pad && Math.abs(a.z - b.z) < a.hz + b.hz + pad && a.y < b.y + b.h && b.y < a.y + a.h;
const apart = (a, b) => Math.hypot(Math.max(Math.abs(a.x - b.x) - a.hx - b.hx, 0), Math.max(Math.abs(a.z - b.z) - a.hz - b.hz, 0), Math.max(Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h), 0));
const crosses = (c, [a, b]) => { let lo = 0, hi = 1; for (const [p, q, m, h] of [[a.x, b.x, c.x, c.hx + LINE], [a.z, b.z, c.z, c.hz + LINE]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (Math.abs(p - m) >= h) return false; continue; } const u = (m - h - p) / d, v = (m + h - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo < hi; };
const has = (t, role) => t.parts.some(p => p.role === role), loose = t => ['floor', 'table', 'held'].includes(t.mount);
const DANGERS = { rolls: t => t.rolls && t.mass > 50, tips: t => loose(t) && t.size[1] > 1.4 && t.mass > 25 && has(t, 'support'), cuts: t => t.sharp && has(t, 'blade') };
const aside = (c, room) => Math.min(...LINES[room.id].map(([a, b]) => { const dx = b.x - a.x, dz = b.z - a.z, k = Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a.x + dx * k - c.x, a.z + dz * k - c.z); }));
const banked = (c, t, room) => {
  const front = c.z + c.hz, within = ({ x, z }) => c.x > x[0] && c.x < x[1] && front > z[0] && front < z[1]; if (room.id === 'lake') return Math.hypot((c.x - SHORE.x) / SHORE.hx, (front - SHORE.z) / SHORE.hz) > 1;
  return BANKS.some(within) || RAILING.some(within) && t.parts.some(p => ['brake', 'aim'].includes(p.role));
};
const veils = (a, b, room) => a.t.drapes && a.z > room.max.z - 1 && b.t.mount === 'ceiling' && !b.t.drapes && b.hx > 0.4 && Math.abs(a.x - b.x) < a.hx + b.hx;
const LOOKS = [-36, -24, -12, 0, 12, 24, 36].map(x => ({ x, y: 10.8, z: 103 })), works = t => t.parts.some(p => p.role !== 'body') && !t.bathes, thin = t => t.opening || t.swings && t.size[2] <= 0.1;
const between3 = (o, a, b) => { let lo = 0, hi = 1; for (const [p, d, m, n] of [[a.x, b.x - a.x, o.x - o.hx, o.x + o.hx], [a.y, b.y - a.y, o.y, o.y + o.h], [a.z, b.z - a.z, o.z - o.hz, o.z + o.hz]]) { const u = (m - p) / d, v = (n - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo < hi; };
const open = (c, all, room) => {
  const front = c.z + c.hz, before = all.filter(o => o !== c && !thin(o.t) && o.z + o.hz > front && o.y + o.h > c.y); if (!before.length) return true;
  return [0.12, 0.6].every(v => LOOKS.some(eye => [-0.4, 0, 0.4].some(u => { const to = { x: c.x + c.hx * 2 * u, y: c.y + c.h * v, z: front }, at = to.x + (eye.x - to.x) * front / (front - 103); return (room.outdoors || at > room.min.x && at < room.max.x) && !before.some(o => between3(o, eye, to)); })));
};
const clears = (c, here, room) => (!works(c.t) || open(c, here, room)) && (thin(c.t) || here.every(o => o.z + o.hz >= c.z + c.hz || !works(o.t) || o.y >= c.y + c.h || !open(o, here, room) || open(o, [...here, c], room)));
const tall = t => t.size[1] >= 1.2 && t.size[0] * t.size[1] >= 0.6, shows = (c, here, room) => c.y < 0.1 && c.h > 0.7 && 2 * c.hx * (c.h - (BANKS.some(({ x, z }) => c.x > x[0] && c.x < x[1] && c.z + c.hz > z[0]) ? 0.65 : 0)) > 0.5 && open(c, here, room);
const zoneOf = (c, { x, y, z }) => ({ x: c.x + (x[0] + x[1]) / 2, y: c.y + y[0], z: c.z + (z[0] + z[1]) / 2, hx: (x[1] - x[0]) / 2, hz: (z[1] - z[0]) / 2, h: y[1] - y[0] });

const START = { x: -2, y: 10.3, z: 103 }, lane = c => { const z0 = c.z + c.hz, at = z => { const k = (z - z0) / (START.z - z0), x = c.x + (START.x - c.x) * k, w = c.hx * (1 - k); return { x0: x - w, x1: x + w, y0: c.y + (START.y - c.y) * k, y1: c.y + c.h + (START.y - c.y - c.h) * k }; }; return Array.from({ length: 21 }, (_, i) => { const a = z0 + i * 3, p = at(a), q = at(a + 3), x0 = Math.min(p.x0, q.x0), x1 = Math.max(p.x1, q.x1); return { x: (x0 + x1) / 2, y: p.y0, z: a + 1.5, hx: (x1 - x0) / 2, hz: 1.5, h: q.y1 - p.y0 }; }); };

const PLACES = {
  spot({ t, room, r, c }) { const s = t.spot[room.id], x = s.x ?? [room.min.x + c.hx + 0.3, room.max.x - c.hx - 0.3], z = s.z ?? [room.min.z + c.hz + 0.3, room.max.z - c.hz - 0.3]; return { ...c, x: between(r, ...x), y: room.min.y + (s.y ?? 0), z: between(r, ...z), real: true }; },
  gap({ room, here, type, c }) { const free = gapsIn(room).find(([a, b]) => !here.some(o => o.type === type && o.x > a && o.x < b)); return free && { ...c, x: (free[0] + free[1]) / 2, z: room.max.z - 0.06, real: true }; },
  window({ room, r, c }) { const door = DOORS.filter(d => d.room === room.id && d.z === 0), x = between(r, -30 + c.hx + 0.4, 34 - c.hx - 0.4); return door.some(d => Math.abs(d.x - x) < c.hx + 1.2) ? null : { ...c, x, z: 0.2, front: 0.3 }; },
  entrance({ room, c }) { const d = DOORS.find(q => q.room === room.id && q.z === room.max.z); return d && { ...c, x: d.x, z: room.max.z - c.hz - 0.2 }; },
  drape({ room, r, c }) { const back = room.min.y + c.h < sightline(room, room.min.z), left = r() < 0.5, side = back ? between(r, 0.2, c.hx > 2 ? 0.8 : room.max.x - room.min.x - 2 * c.hx - 0.2) : 0.4; return { ...c, y: room.min.y, x: left ? room.min.x + c.hx + side : room.max.x - c.hx - side, z: back ? room.min.z + c.hz + GAP : room.max.z - 0.25, real: !back }; },
  floating({ t, room, r, c }) { const mid = (room.min.x + room.max.x) / 2, side = r() < 0.5 ? -1 : 1, far = room.max.x - mid - c.hx - 0.3; return { ...c, y: room.min.y + t.hovers, x: mid + side * between(r, 2, far), z: between(r, room.min.z + c.hz + 0.3, room.max.z - c.hz - 0.3) }; },
  ceiling({ room, r, c }) { const z = between(r, room.min.z + c.hz + 0.3, room.max.z - c.hz - 0.3), y = Math.min(room.hang ?? room.max.y, sightline(room, z - c.hz)) - c.h; return y < room.min.y + HEAD ? null : { ...c, x: between(r, room.min.x + c.hx + 0.3, room.max.x - c.hx - 0.3), y, z }; },
  edge({ room, r, c }) { const e = pick(r, EDGES.filter(q => q.over === room.id && q.x[1] - q.x[0] >= c.hx * 2)); return e && { ...c, x: between(r, e.x[0] + c.hx, e.x[1] - c.hx), y: e.y - c.h - 0.01, z: e.z }; },
  eaves({ room, r, c }) { const e = pick(r, EDGES.filter(q => q.over === room.id && q.eaves && q.x[1] - q.x[0] >= c.hx * 2)); return e && { ...c, x: between(r, e.x[0] + c.hx, e.x[1] - c.hx), y: e.y + 0.1, z: e.snow, over: true }; },
  ridge({ r, c }) { return { ...c, x: RIDGE.x, y: RIDGE.y, z: between(r, ...RIDGE.z), over: true }; },
  post({ room, r, c, y }) { const p = pick(r, POSTS.filter(q => q.top - q.foot > c.h + 0.6)), top = Math.min(p.top, 8.8), at = y ?? top - c.h - 0.15; return { ...c, x: p.x + (r() - 0.5) * 0.3, y: Math.min(Math.max(at, p.foot + 2.2), top - c.h - 0.1), z: 0.32 + c.hz, real: true }; },
  rail({ room, r, c }) { return { ...c, x: between(r, room.min.x + c.hx + 0.2, room.max.x - c.hx - 0.2), y: room.min.y + 1.05 - c.h, z: room.max.z + 0.02 + c.hz, over: true, real: true }; },
  leaning({ room, r, c }) { if (!room.outdoors) return { ...c, x: between(r, room.min.x + c.hx + 0.2, room.max.x - c.hx - 0.2), z: room.min.z + c.hz + GAP }; if (room.id === 'terrace') { const p = pick(r, POSTS.filter(q => !q.foot && q.top > c.h)); return { ...c, x: p.x, z: 0.45 + c.hz, real: true }; } return PLACES.floor({ t: { size: [c.hx * 2, c.h, c.hz * 2] }, room, r, c }); },
  wall({ t, room, r, c }) { const low = c.h > 2 ? 0.6 : c.h > 1.4 ? 0.9 : t.aims ? 2.5 : 1.3, y = room.min.y + low + r() * (c.h > 2 ? 0 : 0.5); return y + c.h > room.max.y - 0.1 ? null : { ...c, x: between(r, room.min.x + c.hx + 0.2, room.max.x - c.hx - 0.2), y, z: room.min.z + c.hz + GAP, front: 0.4 }; },
  shaft({ room, r, c }) { return { ...c, x: between(r, room.min.x + c.hx + 0.3, room.max.x - c.hx - 0.3), y: room.min.y + (c.h > 2 ? 0 : 0.6), z: room.min.z + c.hz + GAP, front: 1, shaft: true }; },
  back({ room, r, c, near }) { return { ...c, x: near ? near.x + (r() < 0.5 ? -1 : 1) * (near.hx + c.hx + between(r, 0.95, 2)) : between(r, room.min.x + c.hx + 0.3, room.max.x - c.hx - 0.3), z: room.min.z + c.hz + GAP, front: 1.2 }; },
  counter({ r, room, c, here }) { const shelf = here.find(o => THINGS[o.type].mount === 'wall' && o.h > 2); return shelf ? { ...c, x: shelf.x, z: shelf.z + shelf.hz + 1.1 + c.hz, close: true, front: 1.7 } : PLACES.floor({ t: { size: [c.hx * 2, c.h, c.hz * 2] }, room, r, c }); },
  runner({ room, c }) { const d = DOORS.find(q => q.room === room.id && q.z === room.max.z); return d && { ...c, x: d.x, z: room.max.z - c.hz - 0.4 }; },
  seat({ r, c, here, room, t }) { const s = pick(r, here.filter(o => THINGS[o.type].supports && o.hx > 0.5)); if (!s) return PLACES.floor({ t, room, r, c }); const front = THINGS[s.type].mount === 'fixed' || s.z - room.min.z < 2 || r() < 0.5; return { ...c, x: between(r, s.x - s.hx + c.hx, s.x + s.hx - c.hx), z: s.z + (front ? 1 : -1) * (s.hz + c.hz + 0.08), close: true }; },
  beside({ t, room, r, c, here }) { const s = here.find(o => THINGS[o.type].soft && o.h > 1); return !s ? PLACES.floor({ t, room, r, c }) : { ...c, x: s.x + (r() < 0.5 ? -1 : 1) * (s.hx + c.hx + 0.1), z: s.z + between(r, -0.3, 0.6), close: true }; },
  top({ r, c, here }) { const s = pick(r, here.filter(o => THINGS[o.type].supports && fits(o, c))); return s && { ...c, x: s.x + (r() * 2 - 1) * Math.max(s.hx - c.hx - 0.05, 0), z: s.z + (r() * 2 - 1) * Math.max(s.hz - c.hz - 0.05, 0), y: s.y + s.h, on: s }; },
  floor({ t, room, r, c, here = [] }) {
    const [w, h] = t.size, out = room.outdoors; let near = room.min.z + c.hz + 0.3, far = room.max.z - c.hz - 0.35;
    if (!out && h >= 2 && w <= 2.2) return { ...c, x: between(r, room.min.x + c.hx + 0.3, room.max.x - c.hx - 0.3), z: near - 0.25 + r() * 0.1, front: 0.5 };
    if (!out && h > 1.25) far = Math.min(far, room.max.z - 1 - Math.min(1.6 * w, 4.5) - c.hz); if (room.id === 'terrace') { near = (h > 3 ? 10 : h > 1.25 && w * h > 1.8 ? 7.4 : 0.9) + c.hz; far = 15.4 - c.hz; }
    if (room.balcony) { const s = pick(r, STRIPS[room.id].filter(([a, b]) => b - a >= c.hx * 2)); far = 2 - c.hz; return !s || far < near ? null : { ...c, x: between(r, s[0] + c.hx, s[1] - c.hx), z: between(r, near, far) }; }
    if (far < near) return null; const spot = () => ({ ...c, x: between(r, room.min.x + c.hx + 0.3, room.max.x - c.hx - 0.3), z: between(r, near, far) }); if (room.id !== 'terrace') return spot();
    const standing = here.filter(o => o.y < 0.1 && o.h > FLAT && o.x < room.max.x && o.z < room.max.z), free = q => (banked(q, t, room) ? -1 : Math.min(9, ...standing.map(o => Math.hypot(o.x - q.x, o.z - q.z)))); return [spot(), spot(), spot()].sort((a, b) => free(b) - free(a))[0];
  }
};
const fits = (o, c) => o.hx + 0.1 >= c.hx && o.hz + 0.1 >= c.hz && !(o.h > 1.4);

function placeFor(type, t, room) {
  const [w, h, d] = t.size, out = room.outdoors, m = t.mount;
  if (t.spot?.[room.id]) return 'spot'; if (t.guards_drop) return 'gap'; if (t.opening) { if (out) return 'window'; if (d > 1) return 'entrance'; }
  if (m === 'ceiling') return out ? 'edge' : t.hovers !== undefined ? 'floating' : t.drapes ? 'drape' : 'ceiling';
  if (m === 'roof') return t.slides ? 'eaves' : h > 1.5 * w ? 'ridge' : d < 0.3 ? 'edge' : 'post';
  if (m === 'wall') return h > 1.5 && w < 0.6 ? 'leaning' : !out ? 'wall' : room.balcony ? 'rail' : 'post';
  if (m === 'cable') return 'shaft'; if (m === 'fixed') return t.bathes ? 'floor' : t.supports ? 'counter' : 'back';
  if (h < FLAT && d > 4) return 'runner'; if (m === 'held') return h > 0.6 ? 'floor' : 'top'; if (m === 'table') return t.mass >= 90 ? 'floor' : h < 0.06 && w > 1.2 ? 'beside' : 'top';
  return t.seats && w <= 0.6 ? 'seat' : 'floor';
}

function blocked(c, t, room, here, zones, pad) {
  const foot = c.y < room.min.y + HEAD && c.y + c.h > room.min.y + FLAT && c.h >= FLAT, standing = c.y < room.min.y + 0.1, top = c.y + c.h, hangs = t.mount === 'ceiling' && !t.drapes && !room.outdoors;
  if (!room.outdoors && (top > room.max.y + 0.01 || c.x - c.hx < room.min.x || c.x + c.hx > room.max.x || c.z - c.hz < room.min.z || c.z + c.hz > room.max.z)) return true;
  if (KEEP_CLEAR[room.id]?.some(o => hits(c, o, 0.05))) return true;
  if (!c.real && BUILDING.some(o => hits(c, o, 0.04))) return true;
  if (foot && !t.opening && !c.on) { const [px, pz] = standing ? [0.95, 1.1] : [0.65, 0.65]; if (DOORS.some(q => q.room === room.id && Math.abs(q.x - c.x) < c.hx + px && Math.abs(q.z - c.z) < c.hz + pz) || LINES[room.id].some(l => crosses(c, l))) return true; }
  if (room.outdoors && !room.balcony && t.mount === 'floor' && t.parts.some(p => p.role !== 'body') && banked(c, t, room)) return true;
  if (zones.some(z => hits(c, z))) return true;
  for (const o of here) {
    const both = standing && o.y < room.min.y + 0.1 && !c.on, flat = c.h < FLAT || o.h < FLAT; if (hits(c, o, c.on === o ? -0.001 : both && !flat && !c.close && !o.close ? pad : GAP)) { if (c.on !== o || c.y < o.y + o.h - 0.01) return true; }
    if (o.front && hits(c, { ...o, z: o.z + o.front / 2, hz: o.hz + o.front / 2 }) && !c.close && !flat && c.on !== o) return true; if (c.front && !o.close && !flat && hits({ ...c, z: c.z + c.front / 2, hz: c.hz + c.front / 2 }, o)) return true;
    if (hangs && o.t.mount === 'ceiling' && !o.t.drapes && Math.abs(c.x - o.x) < Math.max(Math.abs(c.hx - o.hx) + 0.2, Math.min(c.hx, o.hx) > 0.7 ? c.hx + o.hx : 0)) return true;
    if (!room.outdoors && (veils(c, o, room) || veils(o, c, room))) return true;
    if (o.shaft && hits(c, { ...o, h: room.max.y - o.y }, HAND)) return true; if (c.shaft && hits({ ...c, h: room.max.y - c.y }, o, HAND)) return true;
    if ((t.flame || o.t.flame) && apart(o, c) < 0.9 && (o.t.flame && heatShy(t) && top > o.y + o.h * 0.6 || t.flame && heatShy(o.t) && o.y + o.h > c.y + c.h * 0.6)) return true;
  }
  return false;
}

const rank = k => { const t = THINGS[k], [w, h, d] = t.size; return t.inSight ? -3 : t.drapes && t.mount === 'ceiling' && w > 2 ? -2 : t.mount === 'cable' || t.mount === 'wall' && h > 2 && w > 1 || h < FLAT && d > 4 || !t.supports && (t.mount === 'fixed' || t.mount === 'floor' && w * d > 1.5) ? -1 : t.supports ? 0 : t.mount === 'fixed' || t.mount === 'cable' || t.drapes && t.mount === 'ceiling' ? 1 : t.size[0] * t.size[2] > 1 || t.size[1] >= 2 ? 2 : ['table', 'held'].includes(t.mount) ? 5 : t.seats ? 4 : 3; };

// A blanket is given its room beside the bed like everything else and laid on the bed at the end, so the side to climb in from stays free.
function makeUp(out) {
  const made = new Set(); for (const c of out) {
    const t = THINGS[c.type], bed = t.covers && out.find(o => o.room === c.room && THINGS[o.type].soft && THINGS[o.type].draws.includes('sleep') && THINGS[o.type].size[0] > t.size[0] + 0.2 && !made.has(o)); if (!bed) continue;
    made.add(bed); c.at = { x: bed.at.x + COVER.x, y: bed.at.y + SEATS[bed.type].seat + COVER.up, z: bed.at.z + COVER.z };
  }
  return out;
}

export function furnish(r, { bring = {}, without = new Set() } = {}) {
  const out = [], counts = {}, zones = [], outside = [], kinds = Object.keys(THINGS).filter(k => !THINGS[k].spawned && !NOT_DRAWN.has(k)).map(k => [k, homes(k)]), liking = Object.fromEntries(kinds.map(([k]) => [k, r()]));
  const take = (k, n = 1) => { counts[k] = (counts[k] ?? 0) + n; }, spare = k => (counts[k] ?? 0) < (THINGS[k].copies ?? COPIES[k] ?? mostOf(THINGS[k])), set = k => { const [a, b] = SETS[k] ?? [1, 1]; return Array(a + Math.floor(r() * (b - a + 1))).fill(k); };
  const plans = ROOMS.map(room => { const fixed = (ALWAYS[room.id] ?? []).flatMap(k => set(Array.isArray(k) ? pick(r, k) : k)), first = [...fixed, ...(bring[room.id] ?? []).filter(k => !fixed.includes(k))]; first.forEach(k => take(k)); return { room, first, drawn: [], goal: COUNT[room.id] + Math.floor(r() * 3) - 1 }; });
  for (const p of plans) p.pool = kinds.filter(([k, at]) => at.includes(p.room.id) && !without.has(k) && !p.first.includes(k)).map(([k]) => [k, liking[k] + 0.45 * r() + (ALSO[p.room.id]?.includes(k) ? 0.12 : 0)]).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  for (const [danger, least] of Object.entries(LEAST)) {
    const is = k => DANGERS[danger](THINGS[k]), have = p => [...p.first, ...p.drawn].filter(is).length, total = () => plans.reduce((n, p) => n + have(p), 0), favourites = kinds.filter(([k]) => is(k)).map(([k]) => k).sort((a, b) => liking[a] - liking[b]);
    for (let more = true; more && total() < least;) { more = false; for (const k of favourites) { if (total() >= least) break; const p = spare(k) && plans.filter(q => q.pool.includes(k) && !q.drawn.includes(k) && q.drawn.length < q.goal).sort((a, b) => (have(a) + 1) / a.goal ** 2 - (have(b) + 1) / b.goal ** 2)[0]; if (!p) continue; p.drawn.push(k); take(k); more = true; } }
  }
  for (let busy = true; busy;) { busy = false; for (const p of plans) { if (p.drawn.length >= p.goal) continue; const k = p.pool.find(q => !p.drawn.includes(q) && spare(q)); if (!k) continue; const all = set(k); p.drawn.push(...all); take(k, all.length); busy = true; } }
  for (const { room, first, drawn, pool, goal } of plans) {
    const here = room.outdoors ? outside : [], inRoom = () => out.filter(p => p.room === room.id).length;
    const put = (type, tries = 80, area = room) => {
      const t = THINGS[type], [w, h, d] = t.size, armour = type === 'suit_of_armour'; if (PLACED[type]) { out.push({ type, room: room.id, at: { ...PLACED[type] }, yaw: 0 }); if (!t.bathes) here.push({ type, t, ...PLACED[type], hx: w / 2, hz: d / 2, h }); return true; }
      const base = { type, t, x: 0, y: room.min.y, z: 0, hx: armour ? 0.6 : w / 2, hz: d / 2, h: armour ? 2.1 : h }, how = placeFor(type, t, room), near = here.find(o => o.type === PAIRS[type]), choices = [], keen = t.mass > 8 && LINES[room.id].length && ['floor', 'ceiling'].includes(how) ? 4 : 1;
      for (let n = 0; n < tries && choices.length < keen; n++) {
        const c = PLACES[how]({ type, t, room: area, r, c: base, here, near, y: t.mount === 'wall' ? room.min.y + 2.3 + r() : undefined }); if (!c) continue; const id = t.spot?.[room.id] ? room.id : locate(c); if (c.over ? !byId[id]?.outdoors : id !== room.id) continue; if (blocked(c, t, room, here, zones, n < tries / 2 ? 0.7 : 0.4)) continue; if (n < tries * 0.7 && !clears(c, here, room)) continue;
        const clear = [...(t.clear ?? []).map(z => zoneOf(c, z)), ...(t.inSight ? lane(c) : [])]; if (clear.some(z => outside.some(o => hits(o, z)) || here.some(o => hits(o, z)))) continue; choices.push({ c, id, clear });
      }
      if (choices.length) {
        const { c, id, clear } = keen > 1 ? choices.sort((a, b) => aside(a.c, room) - aside(b.c, room))[0] : choices[0], y = c.real && !t.spot ? c.y : c.y + 0.005; zones.push(...clear); if (t.hoists) zones.push({ ...c, hx: c.hx + HAND, hz: c.hz + HAND, h: 20 }); here.push(c);
        out.push({ type, room: id, at: { x: armour ? c.x - 0.18 : c.x, y, z: c.z }, yaw: 0 }); if (armour) out.push({ type: 'halberd', room: id, at: { x: c.x + 0.42, y, z: c.z }, yaw: 0 }); return true;
      }
      take(type, -1); return false;
    };
    const holds = (s, k) => { const [w, , d] = THINGS[k].size, [sw, sh, sd] = THINGS[s].size; return fits({ hx: sw / 2, hz: sd / 2, h: sh }, { hx: w / 2, hz: d / 2 }); }, area = s => THINGS[s].size[0] * THINGS[s].size[2], want = [...first, ...drawn], tops = want.filter(k => placeFor(k, THINGS[k], room) === 'top'), under = want.filter(s => THINGS[s].supports), seats = under.reduce((n, s) => n + Math.max(1, area(s) * 3), 0);
    if (tops.reduce((n, k) => n + (THINGS[k].flame ? 3 : 1), 0) > seats || tops.some(k => !under.some(s => holds(s, k)))) { const able = kinds.filter(([s, at]) => THINGS[s].supports && at.includes(room.id) && tops.every(k => holds(s, k)) && (tops.length < 3 || area(s) > 0.5)).map(([s]) => s), some = able.filter(s => !without.has(s) && spare(s) && !want.includes(s)); if (able.length) { const s = pick(r, some.length ? some : able); first.push(s); take(s); } }
    const stand = k => { if (placeFor(k, THINGS[k], room) !== 'top') return; const s = kinds.filter(([s, at]) => THINGS[s].supports && at.includes(room.id) && holds(s, k)).map(([s]) => s).sort((a, b) => area(a) - area(b))[0]; if (!s) return; take(s); if (put(s, 200)) { take(k); put(k, 200); } };
    const pair = k => { const other = PAIRS[k]; if (other && here.some(o => o.type === k) && !here.some(o => o.type === other) && !first.includes(other)) { take(other); put(other, 200); } }, ordered = a => a.sort((x, y) => rank(x) - rank(y));
    const start = inRoom() + first.length, early = drawn.filter(k => rank(k) < 0 && THINGS[k].size[1] < FLAT); for (const k of ordered([...first, ...early])) { if (!put(k, 600)) stand(k); pair(k); } for (const k of ordered(drawn.filter(k => !early.includes(k)))) { put(k); pair(k); }
    for (const x of NEVER_BARE[room.id] ?? []) { const end = { ...room, min: { ...room.min, x: x[0] }, max: { ...room.max, x: x[1] } }; if (here.some(o => o.x > x[0] && o.x < x[1] && shows(o, here, room))) continue; for (const k of pool) { if (!tall(THINGS[k]) || !spare(k) || placeFor(k, THINGS[k], room) !== 'floor') continue; take(k); if (put(k, 200, end)) break; } }
    for (const k of pool) { if (inRoom() - start >= goal) break; if (!drawn.includes(k) && spare(k)) { take(k); put(k, 40); } }
  }
  return makeUp(out);
}
