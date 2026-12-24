import { dangers, gap, EYE } from '../sim/dangers.js';
import { drawn } from '../sim/lure.js';
import { route } from '../sim/nav.js';
import { pinned } from '../sim/habits-public.js';
import { lit } from './plan.js';

const NEAR = 16, TRIES = 60, GRID = 0.5, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), aim = at => { const d = { x: at.x - EYE.x, y: at.y - EYE.y, z: at.z - EYE.z }, n = Math.hypot(d.x, d.y, d.z); return { x: d.x / n, y: d.y / n, z: d.z / n, far: n }; };

function hits(w, to) {
  const d = aim(to), h = w.physics.castRay({ origin: EYE, dir: d }, d.far + 6, true, undefined, undefined, undefined, undefined, c => !w.byPane.has(c.handle)); if (!h) return null; const far = h.timeOfImpact, at = { x: EYE.x + d.x * far, y: EYE.y + d.y * far, z: EYE.z + d.z * far };
  const person = w.people.some(p => [0.3, 0.9, 1.5].some(y => { const k = (p.pos.x - EYE.x) * d.x + (p.pos.y + y - EYE.y) * d.y + (p.pos.z - EYE.z) * d.z; return k < far && Math.hypot(EYE.x + d.x * k - p.pos.x, EYE.y + d.y * k - p.pos.y - y, EYE.z + d.z * k - p.pos.z) < 0.35; }));
  return { at, dir: { x: d.x, y: d.y, z: d.z }, thing: w.byCollider.get(h.collider.handle) ?? null, person, off: Math.abs(far - d.far) };
}
const shootable = (w, d) => !d.part || !d.thing.gone && !d.thing.parts[d.part].broken && [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].some(([a, b]) => hits(w, { x: d.thing.pos.x + d.thing.half.x * a, y: d.thing.pos.y + d.thing.half.y * b, z: d.thing.pos.z })?.thing === d.thing);
const stands = (w, t, to) => Object.create(t, Object.fromEntries(Object.entries({ using: null, goal: null, path: [], freeze: 1, down: 0, speed: 0, fleeing: null, pos: to, room: w.roomAt({ ...to, y: to.y + 0.1 }), world: Object.create(w, { people: { value: w.people.filter(q => q !== t) } }) }).map(([k, value]) => [k, { value, writable: true }])));

function surfaces(room) {
  const { min: a, max: b } = room, xs = [], zs = [], ys = [], out = []; for (let x = a.x + 0.2; x < b.x; x += GRID) xs.push(x); for (let z = a.z + 0.2; z < b.z; z += GRID) zs.push(z); for (let y = a.y + 0.3; y < Math.min(b.y, a.y + 3.4); y += 0.6) ys.push(y);
  for (const x of xs) for (const z of zs) out.push({ x, y: a.y, z, in: { x: 0, z: 0 } }); if (!room.outdoors) for (const y of ys) { for (const x of xs) out.push({ x, y, z: a.z, in: { x: 0, z: 0.55 } }); for (const z of zs) out.push({ x: a.x, y, z, in: { x: 0.55, z: 0 } }, { x: b.x, y, z, in: { x: -0.55, z: 0 } }); } return out.map(h => ({ ...h, key: `${room.id} ${h.x.toFixed(2)} ${h.y.toFixed(2)} ${h.z.toFixed(2)}` }));
}
const jumpy = p => (p.traits.nervous ?? 0.3) > 0.7;
function guess(t, h) { const u = { x: t.pos.x - h.x, z: t.pos.z - h.z }, n = Math.hypot(u.x, u.z) || 1; return jumpy(t) ? { x: t.pos.x + u.x / n * 5, z: t.pos.z + u.z / n * 5 } : h.in.x || h.in.z ? { x: h.x + h.in.x, z: h.z + h.in.z } : { x: h.x + u.x / n * 0.55, z: h.z + u.z / n * 0.55 }; }
const why = (w, t) => (!t.able ? 'down' : t.fleeing ? 'flees' : t.onStairs ? 'on the stairs' : !t.room ? 'in no room' : t.job ? 'at a job' : t.carrying ? 'carries' : pinned(t) ? 'held fast' : t.using?.thing.ride ? 'rides' : t.deaf > w.time ? 'alarmed' : t.goal?.why && t.goal.why !== t.lure?.cause ? 'on an errand' : null);
function near(w, t, d) { const at = { x: d.spot.x, y: d.spot.y, z: d.spot.z }; if (t.room === d.room) return flat(at, t.pos); const p = d.room && route(w, t.pos, t.room, at, d.room); if (!p) return Infinity; let far = 0, a = t.pos; for (const n of p) { far += Math.hypot(n.x - a.x, n.y - a.y, n.z - a.z); a = n; } return far; }
const ORDER = ['stops outside', 'question mark', 'someone nearer', 'nobody comes', 'no wall or floor in view there'];

export function* choices(w, t) {
  const no = why(w, t); if (no) return { busy: no, led: [] }; const list = dangers(w), inside = new Set(lit(list, t).map(d => d.thing)), rings = [], map = new Map(), said = new Map(), found = new Map(), best = new Map(), holes = room => { if (!map.has(room)) map.set(room, surfaces(room)); return map.get(room); };
  for (const d of list) { if (!d.verbs && !inside.has(d.thing) && lit([d], stands(w, t, d.spot)).length && shootable(w, d) && near(w, t, d) < NEAR) rings.push(d); yield; }
  for (const d of rings) {
    if (found.has(d.thing)) continue; const from = [...new Set([t.room, ...(jumpy(t) ? [] : [d.room])])].filter(Boolean).flatMap(holes).map(h => ({ h, g: guess(t, h) })).filter(({ g }) => gap(d, { ...g, y: d.spot.y }) < 0.8).sort((a, b) => flat(a.g, d.spot) - flat(b.g, d.spot)); let tries = 0, miss = 4; yield;
    for (const { h } of from) {
      if (tries >= TRIES) break; if (!said.has(h.key)) { const s = hits(w, h); said.set(h.key, !s || s.thing || s.person || s.off > 0.15 ? null : { says: drawn(w, s.at, { dir: s.dir }) }); yield; } const a = said.get(h.key); if (!a) continue; tries++;
      const mine = a.says?.who === t ? a.says : a.says?.also?.find(o => o.who === t) ?? null; if (mine?.to && lit([d], stands(w, t, mine.to)).length) { found.set(d.thing, `${d.kind} ${d.thing?.type ?? 'floor'}`); break; } miss = Math.min(miss, !a.says ? 3 : mine ? (mine.to ? 0 : 1) : a.says.to ? 2 : 1);
    } best.set(d.thing, Math.min(miss, best.get(d.thing) ?? 4));
  }
  const not = {}; for (const [thing, m] of best) if (!found.has(thing)) not[ORDER[m]] = (not[ORDER[m]] ?? 0) + 1;
  return { inside: [...inside].map(x => x?.type ?? 'floor'), near: new Set(rings.map(d => d.thing)).size, led: [...found.values()], not };
}
