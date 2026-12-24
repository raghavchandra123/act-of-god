import { dangers, gap, EYE } from '../src/sim/dangers.js';
import { drawn } from '../src/sim/lure.js';
import { route } from '../src/sim/nav.js';
import { pinned } from '../src/sim/habits-public.js';
import { lit } from '../src/play/plan.js';

const NEAREST = 8, TRIES = 25, GRID = 0.5, FAR = 16, MISSES = ['stops outside', 'question mark', 'someone nearer', 'nobody comes', 'no wall or floor in view there'];
export const RELOAD = 0.9;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), jumpy = p => (p.traits.nervous ?? 0.3) > 0.7;
export const temper = p => (jumpy(p) ? 'jumpy' : (p.traits.curious ?? 0.4) < 0.2 ? 'stolid' : (p.traits.curious ?? 0.4) > 0.9 ? 'nosy' : '-');

// The bullet itself, from where the player lies: through the windows, then whatever solid thing it meets first.
export function hits(w, to) {
  const x = to.x - EYE.x, y = to.y - EYE.y, z = to.z - EYE.z, n = Math.hypot(x, y, z), dir = { x: x / n, y: y / n, z: z / n }, h = w.physics.castRay({ origin: EYE, dir }, n + 6, true, undefined, undefined, undefined, undefined, c => !w.byPane.has(c.handle)); if (!h) return null;
  const far = h.timeOfImpact, along = k => ({ x: EYE.x + dir.x * k, y: EYE.y + dir.y * k, z: EYE.z + dir.z * k }), person = w.people.some(p => [0.3, 0.9, 1.5].some(up => { const q = { ...p.pos, y: p.pos.y + up }, k = (q.x - EYE.x) * dir.x + (q.y - EYE.y) * dir.y + (q.z - EYE.z) * dir.z, a = along(k); return k < far && Math.hypot(a.x - q.x, a.y - q.y, a.z - q.z) < 0.35; }));
  return { at: along(far), dir, thing: w.byCollider.get(h.collider.handle) ?? null, person, off: Math.abs(far - n) };
}
export const shootable = (w, d) => !d.part || !d.thing.gone && !d.thing.parts[d.part].broken && [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].some(([a, b]) => hits(w, { x: d.thing.pos.x + d.thing.half.x * a, y: d.thing.pos.y + d.thing.half.y * b, z: d.thing.pos.z })?.thing === d.thing);
export const yellow = (w, list, t) => lit(list, t).filter(d => shootable(w, d));
// The target as he would stand there, in a world where he is not also still where he is now.
const standing = (w, t, to) => Object.assign(Object.create(t), { using: null, goal: null, path: [], freeze: 1, down: 0, speed: 0, fleeing: null, pos: to, room: w.roomAt({ ...to, y: to.y + 0.1 }), world: Object.create(w, { people: { value: w.people.filter(p => p !== t) } }) });
const lights = (w, t, d, to) => lit([d], standing(w, t, to)).length > 0;
export const busy = (w, t) => (!t.able ? 'down' : t.fleeing ? 'flees' : t.onStairs ? 'on the stairs' : !t.room ? 'in no room' : t.job ? 'at a job' : t.carrying ? 'carries' : pinned(t) ? 'held fast' : t.using?.thing.ride ? 'rides' : t.deaf > w.time ? 'alarmed' : t.goal?.why && t.goal.why !== t.lure?.cause ? 'on an errand' : null);

function surfaces(room) {
  const { min: a, max: b } = room, range = (from, to, step) => Array.from({ length: Math.max(0, Math.ceil((to - from) / step)) }, (_, i) => from + i * step), xs = range(a.x + 0.2, b.x, GRID), zs = range(a.z + 0.2, b.z, GRID), ys = room.outdoors ? [] : range(a.y + 0.3, Math.min(b.y, a.y + 3.4), 0.6), wall = 0.55;
  return [...xs.flatMap(x => zs.map(z => ({ x, y: a.y, z, by: null }))), ...ys.flatMap(y => [...xs.map(x => ({ x, y, z: a.z, by: { x, z: a.z + wall } })), ...zs.flatMap(z => [{ x: a.x, y, z, by: { x: a.x + wall, z } }, { x: b.x, y, z, by: { x: b.x - wall, z } }])])];
}
function guess(t, h) { const x = t.pos.x - h.x, z = t.pos.z - h.z, n = Math.hypot(x, z) || 1; return jumpy(t) ? { x: t.pos.x + x / n * 5, z: t.pos.z + z / n * 5 } : h.by ?? { x: h.x + x / n * 0.55, z: h.z + z / n * 0.55 }; }
function way(w, t, d) { if (t.room === d.room) return flat(d.spot, t.pos); const path = d.room && route(w, t.pos, t.room, { ...d.spot }, d.room); if (!path) return Infinity; let far = 0, a = t.pos; for (const n of path) { far += Math.hypot(n.x - a.x, n.y - a.y, n.z - a.z); a = n; } return far; }

// Time stands still while the player looks around, so every point costs no seconds, only patience: asked is how many were tried.
export class Aimer {
  constructor(w, t) { Object.assign(this, { w, t, walls: new Map() }); }
  holes(room) { if (!this.walls.has(room)) this.walls.set(room, surfaces(room)); return this.walls.get(room); }
  look() { this.list = dangers(this.w); return this.list; }
  find({ skip = () => false, ok = () => true } = {}) {
    const { w, t } = this, rings = this.list.filter(d => !d.verbs && !skip(d) && lights(w, t, d, d.spot) && shootable(w, d)); if (!rings.length) return { why: 'no ring to stand in' }; const near = rings.map(d => ({ d, far: way(w, t, d) })).filter(r => r.far < FAR).sort((a, b) => a.far - b.far).slice(0, NEAREST); if (!near.length) return { why: 'rings too far' };
    const said = new Map(), missed = new Set(), ask = h => { if (!said.has(h)) { const s = hits(w, h); said.set(h, !s || s.thing || s.person || s.off > 0.15 ? null : { ...s, says: drawn(w, s.at, { dir: s.dir }) }); } return said.get(h); };
    for (const { d } of near) {
      const from = [...new Set([t.room, ...(jumpy(t) ? [] : [d.room])])].filter(Boolean).flatMap(r => this.holes(r)).map(h => ({ h, g: guess(t, h) })).filter(({ g }) => gap(d, { ...g, y: d.spot.y }) < 0.8).sort((a, b) => flat(a.g, d.spot) - flat(b.g, d.spot)); let tries = 0;
      for (const { h } of from) { if (tries >= TRIES) break; const s = ask(h); if (!s) continue; tries++; const { says } = s, miss = !says ? 3 : !says.to ? 1 : says.who !== t ? 2 : lights(w, t, d, says.to) ? null : 0; if (miss !== null) { missed.add(miss); continue; } const shot = { at: s.at, dir: s.dir, says, d, tries, asked: [...said.values()].filter(Boolean).length }; if (ok(shot)) return { shot, ask, rings }; } if (!tries) missed.add(4);
    }
    return { why: MISSES[Math.min(...missed)] };
  }
  share({ ask, rings }) { const all = this.holes(this.t.room).map(ask).filter(Boolean), { w, t } = this; return { view: all.length, works: all.filter(({ says }) => says?.who === t && says.to && rings.some(d => lights(w, t, d, says.to))).length }; }
}
