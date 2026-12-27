import { notices, sudden } from './flight.js';
import { byPlayer } from './upsets.js';
import { pinned } from './habits-public.js';
import { rehearse } from './rehearse.js';

const JUMPY = 0.6, CLOSE = 2.5, BANG = 12, DRAWS = 0.35, AIMS = 0.5, LOST = 60, POWER = 500, TWITCH = 3, HOLDS = 15;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const jittery = p => p.role === 'guard' && p.traits.jumpy > JUMPY && !p.fired && !p.sleepwalks;
const armed = (w, p) => jittery(p) && p.able && !(w.time - p.disarmed < LOST) && !pinned(p) && !p.aboard;
const beside = (p, at) => { const r = p.room; return at.x > r.min.x - 0.2 && at.x < r.max.x + 0.2 && at.z > r.min.z - 0.2 && at.z < r.max.z + 0.2 && at.y > p.pos.y - 0.3 && at.y < p.pos.y + 3 && flat(p.pos, at) < CLOSE; };
const bang = (w, e) => (e.kind !== 'shot' ? e.kind !== 'guard_fires' && sudden(e) && e : e.thing?.parts[e.part] && rehearse(w, e.thing, e.part).now.filter(x => x.own && sudden(x)).map(x => ({ ...x, thing: e.thing, at: e.thing.pos, room: e.thing.room }))[0]);

function nervous(w, e, drawn) {
  const guns = e.at ? w.people.filter(p => p !== e.who && !!p.drawn === drawn && armed(w, p)) : []; if (!guns.length) return null; const loud = bang(w, e); if (!loud && e.kind !== 'shot') return null; const at = loud ? loud.at : e.at;
  return guns.filter(p => (loud ? flat(p.pos, at) < BANG && notices(w, p, loud, at) : beside(p, at))).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0] ?? null;
}
export const provoked = (w, e) => nervous(w, e, true), tense = (w, e) => (provoked(w, e) ? null : nervous(w, e, false));
const line = (p, at) => { const a = Math.atan2(at.x - p.pos.x, at.z - p.pos.z), x = Math.sin(a), z = Math.cos(a); return { a, from: { x: p.pos.x + x * 0.6, y: p.pos.y + 1.3, z: p.pos.z + z * 0.6 }, dir: { x, y: -0.03, z } }; };

export function panics(w, { thing = null, part = null, at, dir = null }) {
  const e = { kind: 'shot', thing, part, at, dir, room: thing?.room ?? w.roomAt(at) }, p = provoked(w, e); if (!p) return null;
  const { from, dir: d } = line(p, bang(w, e) ? thing.pos : at), s = w.trace(from, d, POWER), v = s.person; return { guard: p, from, to: v ? { x: v.pos.x, y: v.pos.y + 1, z: v.pos.z } : s.at, hits: v, thing: s.thing, secs: DRAWS + AIMS };
}

const root = (w, e) => w.chain(e)[0];
export function alarms(w, e) {
  if (!w.people.some(jittery) || !byPlayer(w, e) || e.kind === 'shot' && bang(w, e)) return; const p = provoked(w, e); if (p) { if (root(w, p.drawn.cause) !== root(w, e)) fires(w, p, e); return; }
  const g = nervous(w, e, false); if (g) draws(w, g, e);
}
function draws(w, p, e) { p.leave(); p.lure = null; p.drawn = { cause: e, at: { ...e.at }, until: w.time + HOLDS }; p.freeze = Math.max(p.freeze, 0.3); w.emit('draws', { at: p.pos, who: p, cause: e }); }
function fires(w, p, e) {
  const { a, from, dir } = line(p, e.at), d = p.drawn; p.fired = e; d.at = { ...e.at }; d.until = w.time + DRAWS + AIMS + 0.6;
  w.after(DRAWS + AIMS, () => { if (p.drawn !== d) return; p.yaw = a; const f = w.emit('guard_fires', { at: p.pos, who: p, loud: 1.8, cause: e }); w.strike(from, dir, POWER, f); const v = w.people.find(q => q.dead?.event.cause === f); if (v) v.dead.how = v.dead.event.how = 'shot by a guard'; });
}
function holds(w, p) {
  const d = p.drawn; if (!p.able || p.fleeing || w.time > d.until || w.time - p.disarmed < LOST) { p.drawn = null; if (p.reaction?.kind === 'aim') p.reaction = null; return; }
  if (w.time < d.cause.time + DRAWS) return; p.lure = null; if (p.path.length || p.goal || p.using) p.leave(); p.freeze = Math.max(p.freeze, 0.3); p.yaw = line(p, d.at).a; p.reaction = { kind: 'aim', left: 0.3 };
}
export function stepNerves(w) {
  for (const p of w.people) {
    if (p.drawn) { holds(w, p); continue; } if (!jittery(p) || !p.able || p.glance || p.reaction || p.using || w.time < (p.nerves ??= w.time + p.id % 3)) continue;
    const a = p.yaw + (p.twitch = -(p.twitch ?? 1)) * 2.2; p.nerves = w.time + TWITCH; p.glance = { at: { x: p.pos.x + Math.sin(a) * 3, y: p.pos.y + 1.6, z: p.pos.z + Math.cos(a) * 3 }, left: 0.9 };
  }
}
