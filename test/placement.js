const DOORS = [
  ['service', -30, 0, -2.4], ['kitchen', -30, 0, -2.4], ['kitchen', -18, 0, -6], ['dining', -18, 0, -6], ['dining', -4, 0, -2.6], ['hall', -4, 0, -2.6], ['hall', 11, 0, -2.6], ['bar', 11, 0, -2.6], ['bar', 21, 0, -6], ['spa', 21, 0, -6],
  ['kitchen', -24, 0, 0], ['dining', -11, 0, 0], ['hall', 3.5, 0, 0], ['bar', 16, 0, 0], ['spa', 28, 0, 0], ['library', -17, 5, -6], ['suite_w', -17, 5, -6], ['suite_e', 22, 5, -6], ['suite_r', 22, 5, -6], ['suite_w', -10.5, 5, 0], ['suite_e', 16.5, 5, 0], ['suite_r', 28, 5, 0],
  ['hall', -3.2, 0, -4.9, 'stairs'], ['hall', 10.2, 0, -4.9, 'stairs'], ['kitchen', -29.2, 0, -4.4, 'stairs'], ['suite_w', -3.95, 5, -11.3, 'stairs'], ['suite_e', 10.95, 5, -11.3, 'stairs'], ['library', -29.2, 5, -10.8, 'stairs'],
  ['terrace', -24, 0, 0], ['terrace', -11, 0, 0], ['terrace', 3.5, 0, 0], ['terrace', 16, 0, 0], ['terrace', 28, 0, 0], ['terrace', -5, 0, 16], ['terrace', 34, 0, 8], ['terrace', 3, 0, 13]
].map(([room, x, y, z, stairs]) => ({ room, x, y, z, stairs: !!stairs }));
const B = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });
const STAIRS = [B(-3.95, -2.45, 0, 5, -10.35, -4.9), B(9.45, 10.95, 0, 5, -10.35, -4.9), B(-29.95, -28.5, 0, 5, -10.3, -4.4), B(-3.95, -2.45, 4.8, 7, -12, -10.35), B(9.45, 10.95, 4.8, 7, -12, -10.35)];
const POSTS = [[-40, 0, 4.4], [-30, 0, 8.8], [-18, 0, 4.5], [-17, 4.95, 8.8], [-4, 0, 9.4], [11, 0, 9.4], [21, 0, 4.5], [22, 4.95, 8.8], [34, 0, 8.8]].map(([x, y0, y1]) => B(x - 0.32, x + 0.32, y0, y1, -0.35, 0.3));
const LEDGES = [B(-17, -4, 4.75, 5, 0, 2.2), B(11, 34, 4.75, 5, 0, 2.2)];
const EDGES = [[-30.8, -3.6, 8.9, 1.6], [10.6, 34.8, 8.9, 1.6], [-40.4, -30.1, 4.5, 1], [-17, -4, 4.75, 2.2], [11, 34, 4.75, 2.2], [-40, -4, 4.6, 0.25], [11, 34, 4.6, 0.25], [-4.4, 11.4, 9.5, 0.36]];
const FRONT = [B(-40, -4, 4.4, 5, -0.2, 0.29), B(11, 34, 4.4, 5, -0.2, 0.29), B(-30.8, -4, 8.66, 9.4, -0.2, 1.6), B(11, 34.8, 8.66, 9.4, -0.2, 1.6), B(-4.4, 11.4, 9.26, 9.8, -0.2, 0.36), ...LEDGES];
const PARTY = ['speaker_stack', 'jukebox', 'balloon_arch', 'barbell', 'disco_ball', 'rope_barrier', 'security_camera', 'dartboard', 'confetti_cannon', 'billiard_table', 'treadmill'], BEDROOMS = ['suite_w', 'suite_e', 'suite_r'];

export const boxOf = (p, THINGS) => { const [w, h, d] = THINGS[p.type].size, a = p.at; return { p, def: THINGS[p.type], ...B(a.x - w / 2, a.x + w / 2, a.y, a.y + h, a.z - d / 2, a.z + d / 2) }; };
export const deep = (a, b) => Math.min(a.x1 - b.x0, b.x1 - a.x0, a.y1 - b.y0, b.y1 - a.y0, a.z1 - b.z0, b.z1 - a.z0);
const over = (q, x, z, pad = 0) => x >= q.x0 - pad && x <= q.x1 + pad && z >= q.z0 - pad && z <= q.z1 + pad;
const gapTo = (b, x, z) => Math.hypot(Math.max(b.x0 - x, x - b.x1, 0), Math.max(b.z0 - z, z - b.z1, 0));
const underfoot = (b, room) => b.y0 < room.min.y + 1.9 && b.y1 > room.min.y + 0.12 && b.y1 - b.y0 >= 0.12;

export const cuts = (q, a, b) => { let lo = 0, hi = 1; for (const [p, d, m, n] of [[a.x, b.x - a.x, q.x0, q.x1], [a.y, b.y - a.y, q.y0, q.y1], [a.z, b.z - a.z, q.z0, q.z1]]) { if (Math.abs(d) < 1e-9) { if (p <= m || p >= n) return false; continue; } const u = (m - p) / d, v = (n - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo < hi; };
const works = b => b.def.parts.some(q => q.role !== 'body');
const covered = (b, boxes, room) => { const near = boxes.filter(o => o !== b && !o.def.opening && !(o.def.swings && o.def.size[2] <= 0.1) && o.z1 > b.z1 && o.y1 > b.y0 && o.y0 < b.y1 + 4); return near.length && EYES.every(x => [0.1, 0.5, 0.9].every(u => [0.1, 0.5, 0.9].every(v => { const to = { x: b.x0 + (b.x1 - b.x0) * u, y: b.y0 + (b.y1 - b.y0) * v, z: b.z1 }, eye = { x, y: 10.8, z: 103 }, k = to.z / (to.z - 103), at = to.x + (x - to.x) * k; return !room.outdoors && (at < room.min.x || at > room.max.x) || near.some(q => cuts(q, eye, to)); }))); };
const hidden = (b, boxes, ceiling) => { const walls = [...FRONT, ...POSTS, ...boxes.filter(o => o !== b && !o.def.opening && !(o.def.swings && o.def.size[2] <= 0.1) && o.y1 > b.y1 - 0.6)], mid = (b.x0 + b.x1) / 2, aims = [...[0.1, 0.5, 0.9].map(k => ({ x: b.x0 + (b.x1 - b.x0) * k, y: b.y1 - 0.05, z: b.z1 })), ...(b.def.drapes ? [] : [0.15, 0.3, 0.5, 0.7, 0.85].map(k => ({ x: mid, y: b.y1 + (ceiling - b.y1) * k, z: b.p.at.z })))]; return [-36, -24, -12, 0, 12, 24, 36].every(x => aims.every(to => walls.some(q => cuts(q, { x, y: 10.8, z: 103 }, to)))); };

const EYES = Array.from({ length: 13 }, (_, i) => -36 + i * 6), PIERS = [[-40, -7], [-3, 34]].flatMap(([a, b]) => { const n = Math.round((b - a) / 5); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); }), rail = (x, y, z) => x > -40.22 && x < 34.22 && !(x > -6.78 && x < -3.22) && (Math.abs(z - 15.8) < 0.13 && (y < 0.095 || y > 1.058 && y < 1.1) || Math.abs(z - 15.8) < 0.22 && y < 1.3 && PIERS.some(p => Math.abs(x - p) < 0.22));
const footSeen = (b, ground, low) => EYES.some(e => { const top = Math.max(ground(e, 103), 8.2) + 2.1, x = (b.x0 + b.x1) / 2; return (low ? [0.12] : [0.15, 0.3]).some(h => { for (let z = b.z1 + 0.1; z < 100; z += 0.2) { const k = (z - b.z1) / (103 - b.z1), px = x + (e - x) * k, py = b.y0 + h + (top - b.y0 - h) * k; if (py > 12) return true; if (ground(px, z) > py || low && rail(px, py, z)) return false; } return true; }); });

const isBed = o => o.def.soft && o.def.draws.includes('sleep') && !o.def.covers, bedOf = (b, boxes) => (b.def.covers ? boxes.find(o => isBed(o) && b.x0 > o.x0 && b.x1 < o.x1 && b.z0 > o.z0 && b.z1 < o.z1 && Math.abs(b.y0 - o.y0 - 0.675) < 0.02) : null) ?? null;

function held(b, room, boxes) {
  const { def, p } = b, [w, h, d] = def.size, floor = Math.abs(b.y0 - room.min.y) < 0.03, back = b.z0 - room.min.z < 0.2, front = room.max.z - b.z1 < 0.35, side = b.x0 - room.min.x < 0.2 || room.max.x - b.x1 < 0.2;
  const top = boxes.find(o => o !== b && o.def.supports && Math.abs(b.y0 - o.y1) < 0.03 && over(o, p.at.x, p.at.z)), post = POSTS.some(q => Math.abs(p.at.x - (q.x0 + q.x1) / 2) < 0.4 && b.z0 - q.z1 < 0.25 && b.z0 > 0 && b.y0 < q.y1 && b.y1 > q.y0), edges = EDGES.filter(([x0, x1, y, z]) => b.x0 >= x0 - 0.3 && b.x1 <= x1 + 0.3 && z >= b.z0 - 0.35 && z <= b.z1 + 0.35 && y >= b.y0 - 0.3 && y <= b.y1 + 0.3);
  if (def.covers) return bedOf(b, boxes) ? null : boxes.some(o => isBed(o) && o.p.room === p.room) ? 'lies beside the bed' : floor ? null : 'stands on nothing';
  if (def.spot?.[p.room]) return null; if (['frozen_lake', 'cable_car'].includes(p.type)) return null;
  if (def.mount === 'floor' || def.mount === 'bolted') return floor ? null : 'stands on nothing';
  if (def.mount === 'table' || def.mount === 'held') return top ? null : floor ? (def.mass >= 90 || h > 0.6 && def.mount === 'held' || h < 0.06 && w > 1.2 ? null : 'belongs on a table but stands on the floor') : 'stands on nothing';
  if (def.mount === 'cable') return back ? null : 'has no wall behind it';
  if (def.mount === 'fixed') { if (def.opening && room.outdoors) return b.z0 < 0.4 && b.x0 > -30 && !DOORS.some(q => q.z === 0 && Math.abs(q.x - p.at.x) < w / 2 + 0.9 && Math.abs(q.y - b.y0) < 0.1) ? null : 'a window with no wall round it'; if (def.guards_drop) return front ? null : 'a railing away from the edge'; return back || def.bathes || def.opening && d > 1 || def.supports ? null : 'has no wall behind it'; }
  if (def.mount === 'wall') { if (!room.outdoors) return back ? null : 'has no wall behind it'; if (w > 2) return edges.length ? null : 'hangs on nothing'; return post || edges.length || floor && h >= 1.5 && w < 0.6 || p.room === 'terrace' && LEDGES.some(q => over(q, p.at.x, 2.1) && b.z0 < 2.4 && b.z0 > 2.1 && b.y0 > 5 && b.y0 < 6.1) ? null : 'hangs on nothing'; }
  if (def.mount === 'ceiling') { if (room.outdoors) return edges.length ? null : 'hangs on nothing'; if (def.drapes) return back || front ? null : 'a curtain away from any wall or window'; return b.y1 <= room.max.y + 0.01 ? null : 'goes through the ceiling'; }
  if (def.mount === 'roof') return edges.length || post || Math.abs(p.at.x - 3.5) < 0.3 && Math.abs(b.y0 - 16.25) < 0.4 && b.z1 < 2.7 ? null : 'hangs on nothing';
  return `unknown mount ${def.mount}`;
}

export function audit(placements, THINGS, ROOMS, { fixtures = {}, ground = null } = {}) {
  const rooms = Object.fromEntries(ROOMS.map(r => [r.id, r])), boxes = placements.filter(p => p.type !== 'frozen_lake').map(p => boxOf(p, THINGS)), found = []; const say = (kind, b, what) => found.push({ kind, type: b.p.type, room: b.p.room, what, at: b.p.at });
  boxes.forEach((b, i) => {
    const room = rooms[b.p.room], { def, p } = b, [w, h] = def.size, out = room.outdoors, foot = underfoot(b, room);
    for (const o of boxes.slice(i + 1)) if (bedOf(b, boxes) !== o && bedOf(o, boxes) !== b && deep(b, o) > 0.03) say('overlap', b, `runs into the ${o.p.type}`);
    if (!out && (b.x0 < room.min.x - 0.02 || b.x1 > room.max.x + 0.02 || b.z0 < room.min.z - 0.02 || b.z1 > room.max.z + 0.02 || b.y1 > room.max.y + 0.02)) say('wall', b, 'goes through a wall');
    if (out && !def.opening) { if (b.z0 < -0.02 && b.y0 < 8.5 && b.x0 < 34 && !(b.x1 < -30 && b.y0 > 4.4)) say('wall', b, 'goes through the glass'); if (POSTS.some(q => deep(b, q) > 0.03)) say('wall', b, 'has a pillar through it'); if (LEDGES.some(q => deep(b, q) > 0.03)) say('wall', b, 'goes through a balcony floor'); }
    if (!out && POSTS.some(q => deep(b, q) > 0.03)) say('wall', b, 'has a pillar through it'); if (def.mount === 'ceiling' && def.parts.filter(q => q.role === 'support').length === 1 && hidden(b, boxes, room.max.y)) say('hidden', b, 'hangs from something nobody on the ridge can see');
    if (out && ['wall', 'roof'].includes(def.mount) && !def.slides && w < 2 && FRONT.some(q => deep(b, q) > 0.03)) say('wall', b, 'sticks into the edge of the roof'); if (works(b) && !def.bathes && covered(b, boxes.filter(o => o !== bedOf(b, boxes)), room)) say('covered', b, 'stands wholly behind other things');
    if (STAIRS.some(q => deep(b, q) > 0.03)) say('stairs', b, 'is on a staircase'); if (def.mount === 'cable' && !out && boxes.some(o => o !== b && deep({ ...b, y1: room.max.y }, o) > 0.03)) say('overlap', b, 'has something in its shaft');
    if (foot && !def.opening) for (const q of DOORS) if (q.room === p.room && deep(b, B(q.x - 0.6, q.x + 0.6, q.y, q.y + 2, q.z - 0.6, q.z + 0.6)) > 0.03) { say('door', b, 'stands in a doorway'); break; }
    const loose = held(b, room, boxes); if (loose) say('held', b, loose);
    if (foot && !def.opening && !def.bathes) { const ds = DOORS.filter(q => q.room === p.room); let hit = false; for (let a = 0; a < ds.length && !hit; a++) for (let c = a + 1; c < ds.length && !hit; c++) { if (ds[a].stairs && ds[c].stairs) continue; const n = Math.ceil(Math.hypot(ds[c].x - ds[a].x, ds[c].z - ds[a].z) / 0.25); for (let k = 0; k <= n && !hit; k++) hit = gapTo(b, ds[a].x + (ds[c].x - ds[a].x) * k / n, ds[a].z + (ds[c].z - ds[a].z) * k / n) < 0.25; } if (hit) say('walk', b, 'stands in a walking line'); }
    if (!out && b.z1 > -3 && h > 1.5 && b.y0 < room.min.y + 1 && w * h / ((room.max.x - room.min.x) * (room.max.y - room.min.y)) > 0.05 && !def.drapes) say('view', b, 'hides the room behind it');
    if (p.room === 'terrace' && b.y0 < 5 && b.z0 < 7 && b.z1 > 0.6 && h > 1.5 && w * h > 2.6 && !def.opening) say('view', b, 'hides the room behind it');
    if (!out && def.mount === 'ceiling' && !def.drapes && w > 0.8 && boxes.some(o => o.p.room === p.room && THINGS[o.p.type].drapes && o.z1 > -1 && o.x0 < b.x1 && b.x0 < o.x1)) say('view', b, 'hangs behind the curtains');
    if (ground && out && !room.balcony && def.mount === 'floor' && def.parts.some(q => q.role !== 'body') && !footSeen(b, ground, def.parts.some(q => ['brake', 'aim'].includes(q.role)))) say('bank', b, 'has its foot behind a snowbank or the railing from everywhere on the ridge');
    if (BEDROOMS.includes(p.room) && PARTY.includes(p.type)) say('taste', b, 'has no business in a bedroom');
  });
  for (const r of ROOMS) if (!r.outdoors) { const tall = boxes.filter(b => b.p.room === r.id && b.z1 > -4 && b.y1 - b.y0 > 1.5 && b.y0 < r.min.y + 1).map(b => [b.x0, b.x1]).sort((a, b) => a[0] - b[0]); let sum = 0, end = -1e9; for (const [a, b] of tall) { sum += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); } if (sum / (r.max.x - r.min.x) > 0.4) found.push({ kind: 'view', type: 'everything', room: r.id, what: 'the front of the room is mostly hidden' }); }
  const seen = {}; for (const b of boxes) (seen[b.p.type] ??= []).push(b); for (const [k, all] of Object.entries(seen)) { const t = THINGS[k], extra = all.filter(b => !(fixtures[b.p.room] ?? []).flat().includes(k)); if (all.length > 1 && extra.length && (t.mass >= 100 || t.size[0] * t.size[1] > 2.5) && !t.supports && !t.seats && !(t.copies > 1) && !(t.rolls && all.length < 3 && k !== 'grand_piano') && !['ceiling', 'roof'].includes(t.mount) && !['bathtub', 'long_curtains', 'bookcase', 'wardrobe', 'balcony_railing'].includes(k)) say('twin', extra[0], `there are ${all.length} of these`); }
  return found;
}

const share = (b, near, ground) => { const eyes = EYES.filter((_, i) => i % 2 === 0).map(x => ({ x, y: Math.max(ground(x, 103), 8.2) + 2.1, z: 103 })), points = [0.15, 0.5, 0.85].flatMap(u => [0.1, 0.3, 0.5, 0.7, 0.9].map(v => ({ x: b.x0 + (b.x1 - b.x0) * u, y: b.y0 + (b.y1 - b.y0) * v, z: b.z1 }))); const clear = (a, e) => { if (near.some(q => cuts(q, e, a))) return false; for (let z = a.z + 0.1; z < 100; z += z < 17 ? 0.1 : 0.4) { const k = (z - a.z) / (103 - a.z), x = a.x + (e.x - a.x) * k, y = a.y + (e.y - a.y) * k; if (y > 12) return true; if (ground(x, z) > y || rail(x, y, z)) return false; } return true; }; return eyes.flatMap(e => points.filter(a => clear(a, e))).length / eyes.length / points.length; };
export const showing = (placements, THINGS, ground, [from, to]) => { const boxes = placements.filter(p => ['terrace', 'lake', 'station'].includes(p.room) && p.type !== 'frozen_lake').map(p => boxOf(p, THINGS)); return boxes.filter(b => b.p.room === 'terrace' && b.y0 < 0.1 && b.p.at.x >= from && b.p.at.x < to).filter(b => { const s = share(b, boxes.filter(o => o !== b && o.z1 > b.z1 && !o.def.opening), ground); return s >= 1 / 3 && s * (b.x1 - b.x0) * (b.y1 - b.y0) >= 0.25; }).map(b => b.p.type); };

const AIR = 0.1, now = ({ pos: p, half: h }, air = 0) => B(p.x - h.x - air, p.x + h.x + air, p.y - h.y - air, p.y + h.y + air, p.z - h.z - air, p.z + h.z + air);
const mover = (p, def) => { const [x, y, z] = def.size.map(v => v / 2), t = { type: p.type, def, fixed: true, half: { x, y, z }, pos: { x: p.at.x, y: p.at.y + y, z: p.at.z }, has: () => true, supports: () => [1], body: { setTranslation: q => { t.pos = { ...q }; } } }; return t; };
const DRIVES = {
  carries: (t, { stepRides }) => { const w = { rides: [t], powered: () => true, random: () => 1 }; t.ride = { rider: { room: { min: { y: 0 } } }, at: { ...t.pos }, k: 0, length: 400, in: true }; return () => stepRides(w, 1); },
  hoists: (t, { stepHoists }) => { const w = { hoists: [t], emit: () => ({}) }; t.moving = { rise: 5, from: [{ ...t.pos }], load: [], to: {}, k: 0 }; return () => stepHoists(w, 0.025); }
};
export const ways = (placements, THINGS, steps) => placements.filter(p => ['cable_car', 'lift', 'dumbwaiter'].includes(p.type)).map(p => { const def = THINGS[p.type], t = mover(p, def), go = DRIVES[def.hoists ? 'hoists' : 'carries'](t, steps), way = []; for (let i = 0; i < 200; i++) { way.push(now(t, AIR)); go(); } return { p, way, end: way.reduce((a, b) => (b.y0 > a.y0 ? b : a)) }; });
export const inTheWay = (placements, THINGS, { p, way }) => placements.filter(q => q !== p && q.type !== 'frozen_lake').map(q => boxOf(q, THINGS)).filter(b => way.some(q => deep(b, q) > 0.001)).map(b => b.p);

export const jaccard = (a, b) => { const x = new Set(a), y = new Set(b), both = [...x].filter(k => y.has(k)).length; return both / (x.size + y.size - both); };
