import { MATERIALS } from './materials.js';
import { inside } from './uses.js';

export const SEATS = {
  dining_chair: { kind: 'chair', seat: 0.50, yaw: 0 }, leather_armchair: { kind: 'chair', seat: 0.47, back: -0.10, yaw: 0 }, bar_stool: { kind: 'stool', seat: 0.79, back: 0, yaw: 0 }, sleigh: { kind: 'chair', seat: 0.78, z: -0.86, yaw: 0 },
  four_poster_bed: { kind: 'bed', seat: 0.655, yaw: 0, z: 0.02, sit: { kind: 'ledge', seat: 0.68, z: 0.98, yaw: 0 } }, electric_blanket: { kind: 'bed', top: true, yaw: 0 }, massage_table: { kind: 'bed', seat: 0.74, yaw: Math.PI, z: 0.02 }, sun_bed: { kind: 'bed', seat: 0.32, yaw: Math.PI / 2, z: 0.05 },
  bathtub: { kind: 'bathtub', water: 0.45, yaw: Math.PI / 2 }, flotation_tank: { kind: 'bathtub', water: 0.56, yaw: Math.PI / 2, hx: 0.95, hz: 0.45 }, mud_bath: { kind: 'bathtub', water: 0.74, z: -0.085, yaw: Math.PI / 2, hx: 0.72, hz: 0.32 }, wall_bed: { kind: 'bed', seat: 0.50, yaw: 0, z: 0.02 }, shower_cabin: { kind: 'shower', yaw: 0.5, z: -0.04, step: 0.075, only: 'wash' }, belt_massager: { kind: 'massager', yaw: Math.PI, z: 0.24, step: 0.08, only: 'jiggle' }, hot_tub: { kind: 'pool', water: 0.84, z: -0.62, yaw: 0, hx: 1.02, hz: 0.86 }, plunge_pool: { kind: 'pool', water: 1.06, z: -0.12, yaw: 0, hx: 1.18, hz: 0.55 },
  snowmobile: { kind: 'saddle', seat: 0.64, z: -0.52, yaw: 0, only: 'ride' }, treadmill: { kind: 'treadmill', z: 0.12, yaw: Math.PI, only: 'exercise', step: 0.217 }, barbell: { kind: 'barbell', z: -0.30, yaw: 0, only: 'exercise' },
  writing_desk: { kind: 'ledge', seat: 0.80, z: 0.34, yaw: 0 }, banquet_table: { kind: 'ledge', seat: 0.80, z: 0.64, yaw: 0 }, dressing_table: { kind: 'ledge', seat: 0.76, z: 0.20, yaw: 0 }, grand_piano: { kind: 'grand_piano', seat: 0.45, z: 1.54, yaw: Math.PI, only: 'play' }, cello: { kind: 'cello', seat: 0.45, z: -0.27, yaw: 0, only: 'play' }, fire_pit: { kind: 'edge', x: 1.02, yaw: -Math.PI / 2, only: 'sit', pose: 'warm' }, parasol: { kind: 'edge', x: 0.55, yaw: 0.3, only: 'sit', pose: 'mingle' },
  mechanical_bull: { kind: 'saddle', seat: 1.12, z: -0.05, yaw: 0, only: 'ride' }, trick_guillotine: { kind: 'stocks', z: 0.62, yaw: Math.PI, only: 'volunteer' },
  ice_yacht: { kind: 'chair', seat: 0.46, x: -0.9, yaw: Math.PI / 2, only: 'ride' }, fishing_hut: { kind: 'chair', seat: 0.44, x: -0.45, z: 0.1, yaw: 0, only: 'fish' }, spruce_log: { kind: 'ledge', seat: 0.37, z: 0, yaw: 0 }
};

// Where a blanket lies on a bed: from the chest of whoever sleeps there to the feet, and a little to the side its cord comes out at.
export const COVER = { x: 0.07, z: 0.24, up: 0.02 };
const AFOOT = new Set(['repair', 'clean', 'look', 'admire', 'use', 'carry', 'fear']), CLOSE = 0.3, STEP = 0.45, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const TOUCH = new Set(['lean', 'repair', 'clean', 'use', 'cook', 'carry', 'open', 'light', 'decorate', 'water', 'answer']);
export function seatOf(t, verb) {
  let s = SEATS[t.type]; if (!s) return null; if (s.sit && verb === 'sit') s = s.sit;
  return s.only && s.only !== verb || s.kind === 'ledge' && verb !== 'sit' || s.kind === 'bed' && !['sleep', 'relax'].includes(verb) || t.type === 'plunge_pool' && !['bathe', 'chill'].includes(verb) || AFOOT.has(verb) ? null : s;
}
export const spotOn = (t, s) => { const c = Math.cos(t.yaw), n = Math.sin(t.yaw), x = s.x ?? 0, z = s.z ?? 0; return { x: t.pos.x + x * c + z * n, y: t.room.min.y, z: t.pos.z - x * n + z * c }; };

const blocks = (o, q) => !o.gone && !o.carrier && !o.def.opening && o.pos.y - o.half.y < q.y + 1.6 && o.pos.y + o.half.y > q.y + 0.25 && o.gap({ x: q.x, y: o.pos.y, z: q.z }) < 0.18;
export function closer(t, at, w) {
  const n = t.nearest({ x: at.x, y: t.pos.y, z: at.z }), x = n.x - at.x, z = n.z - at.z, d = Math.hypot(x, z), far = d > CLOSE ? Math.min(STEP, d - CLOSE) / d : 0, near = w.near({ ...at, y: at.y + 0.9 }, 1.8, o => o !== t), room = (o, q) => o.gap({ x: q.x, y: o.pos.y, z: q.z });
  for (const part of [1, 0.75, 0.5, 0.25]) { const q = { x: at.x + x * far * part, y: at.y, z: at.z + z * far * part }; if (!near.some(o => blocks(o, q) && room(o, q) <= room(o, at))) return q; } return { ...at };
}

// Where somebody who walks to `at` to use a thing ends up being drawn.
export const shown = (t, verb, at, w) => { const s = seatOf(t, verb); return s ? spotOn(t, s) : TOUCH.has(verb) ? closer(t, at, w) : at; };
const glide = (p, to, v, dt) => { const r = p.room, x = clamp(to.x, r.min.x, r.max.x) - p.pos.x, z = clamp(to.z, r.min.z, r.max.z) - p.pos.z, d = Math.hypot(x, z), k = Math.min(1, v * dt / d); if (d > 0.01) p.pos = { x: p.pos.x + x * k, y: p.pos.y, z: p.pos.z + z * k }; return d <= v * dt + 0.01; };
// Whoever uses a thing is where they are drawn: on its seat, or near enough to touch it.
export function settle(p, u, dt) {
  const t = u.thing, s = seatOf(t, u.verb); if (s) { u.door ??= { ...p.pos }; glide(p, spotOn(t, s), 1.8, dt); } else if (TOUCH.has(u.verb)) glide(p, u.close ??= closer(t, p.pos, p.world), 1.1, dt);
}
export function getUp(p, dt) { const to = p.beside; if (p.dead || p.using || p.trapped || flat(to.from, p.pos) > 0.3 || p.path.length && !(p.freeze > 0) || glide(p, to, 1.8, dt)) p.beside = null; else to.from = p.pos; }

const sits = h => [[Math.max(h - 0.46, 0.1), 0.37], [h + 0.06, 0.36], [h + 0.1, -0.05], [h + 0.4, -0.08], [h + 0.68, -0.1]], POSTURE = {
  ledge: h => [[0.1, 0.32], [Math.min(h, 0.55), 0.3], [h + 0.1, 0.02], [h + 0.4, 0.01], [h + 0.68, 0.04]], saddle: h => [[h - 0.26, 0.23], [h + 0.1, -0.03], [h + 0.4, 0.02], [h + 0.67, 0.11]],
  bed: h => [[h + 0.05, 0.79], [h + 0.08, 0.35], [h + 0.1, -0.06], [h + 0.1, -0.35], [h + 0.1, -0.63]], bathtub: h => [[h - 0.17, 0.4], [h - 0.19, -0.16], [h + 0.04, -0.34], [h + 0.29, -0.47]],
  cello: h => [[0.1, 0.33], [h + 0.06, 0.33], [h + 0.11, -0.06], [h + 0.41, -0.02], [h + 0.66, 0.1]], barbell: () => [[0.1, 0], [0.4, 0.1], [0.67, -0.1], [0.95, -0.04], [1.19, 0.12]],
  pool: h => [[Math.max(h - 0.77, 0.1), 0.45], [h - 0.46, 0], [h - 0.17, -0.07], [h + 0.11, -0.13]], stocks: () => [[0.1, -0.62], [0.5, -0.3], [0.63, -0.03], [0.7, 0.25]], stands: h => [[h + 0.08, 0], [h + 0.5, 0], [h + 0.94, 0], [h + 1.24, 0], [h + 1.52, 0]]
};
const LIES = new Set(['bed', 'bathtub']);
export const seated = p => { const u = inside(p), t = u?.thing, q = t && !t.gone ? seatOf(t, u.verb ?? 'relax') : null, s = q && u === p.trapped && !LIES.has(q.kind) ? null : q; return s && flat(p.pos, spotOn(t, s)) < 0.4 ? { t, s } : null; };
const drawn = (p, { t, s }) => { const base = Math.max(t.pos.y - t.half.y - p.pos.y, 0), h = (s.top ? 2 * t.half.y : s.water ?? s.seat ?? s.step ?? 0) + base, a = t.yaw + s.yaw, x = Math.sin(a), z = Math.cos(a); return (POSTURE[s.kind] ?? (s.seat ? sits : POSTURE.stands))(h).map(([y, far]) => ({ x: p.pos.x + x * far, y: p.pos.y + y, z: p.pos.z + z * far })); };
const at = (p, up) => ({ x: p.pos.x, y: p.pos.y + up, z: p.pos.z });

export const aboard = (p, t) => seated(p)?.t === t && t.gap({ ...p.pos, y: t.pos.y }) < 0.01;
// Feet first, head last.
export const body = p => { const q = seated(p); return q ? drawn(p, q) : (p.down > 0 ? [0.2] : [0.3, 0.9, 1.5]).map(up => at(p, up)); };

// How high above the floor of a bed whatever is under its canopy reaches; 0 if nothing is.
export const beneath = (t, points) => { const floor = t.pos.y - t.half.y; return Math.max(0, ...points.filter(q => q.y > floor + 0.5 && q.y < floor + t.def.canopy.high && t.gap(q) < 0.01).map(q => q.y - floor)); };
// Whether somebody is on a bed already and not still climbing in: the canopy and the blanket ask the same.
export const abed = (t, p) => (t.def.canopy ? beneath(t, body(p)) > 0 : aboard(p, t));
export const chest = (p, up = 0.9) => { const q = seated(p); return q ? drawn(p, q).at(-2) : at(p, up); };
export const head = (p, up = 1.6) => { const q = seated(p); return q ? drawn(p, q).at(-1) : at(p, up); };
export const feet = p => { const q = seated(p); if (!q) return p.pos; const [f] = drawn(p, q); return q.s.water || f.y - p.pos.y > 0.2 ? null : { ...f, y: p.pos.y }; };
const LEADS = new Set(['body', 'vessel']), leads = t => !!t.def.power || Object.values(t.parts).some(q => LEADS.has(q.role) && MATERIALS[q.material].conducts === 1);
// Live water reaches whoever is in a machine or in something of metal through the thing itself, wherever their feet are.
export const wired = p => { const t = inside(p)?.thing; return t && !t.gone && leads(t) ? t : null; };
export const nearest = (t, p, high = 1.7) => { const q = seated(p); return q ? drawn(p, q).reduce((a, b) => (t.gap(b) < t.gap(a) ? b : a)) : at(p, clamp(t.pos.y - p.pos.y, 0, high)); };
export function along(p, from, d, far) {
  const q = seated(p), tall = q ? 1 : 0.35; for (const b of q ? drawn(p, q) : [at(p, 0.9)]) { const k = (b.x - from.x) * d.x + (b.y - from.y) * d.y + (b.z - from.z) * d.z; if (k > 0 && k < far && Math.hypot(b.x - from.x - d.x * k, (b.y - from.y - d.y * k) * tall, b.z - from.z - d.z * k) < 0.35) return k; } return null;
}
