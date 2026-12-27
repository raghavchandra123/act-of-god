import { USE } from './gadgets.js';
import { flightAt } from './nav.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), no = why => ({ ok: false, why });
const AIMED = 0.3, LONG = 8, SHORT = 1, LITRES = 2, WET = Math.sqrt(LITRES * 0.2), GAP = 1.1, APART = 0.85, SILL = 0.25, DOOR = 0.75, LOW = 0.25;

// Where on the floor a point is meant: off the stairs, and clear of the walls.
function spot(w, p) { const r = p && w.roomAt(p); return r && !flightAt(w.links.filter(l => l.a === r), p) ? { x: clamp(p.x, r.min.x + 0.2, r.max.x - 0.2), y: r.min.y, z: clamp(p.z, r.min.z + 0.2, r.max.z - 0.2) } : null; }
const along = (a, b, s) => { const k = s / (flat(a, b) || 1); return { x: a.x + (b.x - a.x) * k, y: a.y, z: a.z + (b.z - a.z) * k }; };

// The rooms a trail runs through, one after another, each from so many metres on to so many.
function legs(w, a, b) { const far = flat(a, b), n = Math.ceil(far / 0.05), out = []; for (let i = 0; i <= n; i++) { const s = far * i / (n || 1), room = w.roomAt(along(a, b, s)), last = out.at(-1); if (last?.room === room) last.to = s; else out.push({ room, from: s, to: s }); } return out; }
const passes = (w, a, b, p) => w.links.some(l => l.open && !l.end && (l.a === a && l.b === b || l.a === b && l.b === a) && flat(l.at, p) < Math.max(DOOR, l.width / 2));
const blocked = (w, a, b) => w.shielded({ ...a, y: a.y + LOW }, { ...b, y: b.y + LOW }) || legs(w, a, b).some((l, i, all) => l.room?.min.y !== a.y || i > 0 && !passes(w, all[i - 1].room, l.room, along(a, b, l.from)));

// Puddles that overlap, and never so near each other that they run together. Fire only jumps from room to room beside the doorway, so one lies on either side of it.
function drops(w, a, b) {
  return legs(w, a, b).flatMap(({ room, from, to }, i, all) => {
    const out = i < all.length - 1, start = i ? Math.min(from + SILL, to) : from, end = out ? Math.max(to - SILL, start) : to, far = end - start, k = far < APART ? 0 : Math.ceil((far - (i && out ? 0 : WET)) / GAP), step = k && Math.min(GAP, far / k);
    return Array.from({ length: k + 1 }, (_, n) => ({ room, at: along(a, b, out && !i ? end - n * step : start + n * step), r: k ? WET : Math.max(WET, far + 0.05) }));
  });
}

export const FLOOR = {
  gust: { check: (w, h) => (h.to && flat(h.at, h.to.at) >= AIMED ? { ok: true } : no('Pick a direction.')), use: (w, h) => USE.gust(w, { ...h, dir: { x: h.to.at.x - h.at.x, y: 0, z: h.to.at.z - h.at.z } }) },
  slick: {
    check(w, h) { const a = spot(w, h.at), b = spot(w, h.to?.at); return !a || a.y !== b?.y ? no('One floor only.') : flat(a, b) > LONG ? no('Eight metres at most.') : blocked(w, a, b) ? no('Wall in the way.') : { ok: true }; },
    use(w, h) { const a = spot(w, h.at), b = spot(w, h.to.at); if (flat(a, b) < SHORT) return USE.slick(w, h); for (const { room, at, r } of drops(w, a, b)) w.pour('oil', LITRES, at, 15, h.event, room, r); }
  }
};
