import { haven, notices } from './flight.js';
import { flightOf, stretch } from './nav.js';
import { pinned } from './habits-public.js';
import { head } from './seats.js';

const FRIGHT = 14, FAMILIAR = 4, PASS = 2, CRY = 0.95, ABOVE = 0.25, AROUND = 1.5, STAFF = new Set(['engineer', 'guard', 'chef']);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const awake = p => p.able && !!p.step && !!p.room && !p.asleep && p.using?.verb !== 'sleep';
export const visible = r => (r.lamps || r.outdoors ? 14 : 6) * (r.sight ?? 1);
const free = p => awake(p) && !p.job && !p.fleeing && !p.carrying && !p.goal?.why && !p.lure && !p.fury && !p.drawn && !p.onStairs && !pinned(p);
const wide = j => j.cause.puddle?.r ?? j.thing?.scattered?.r ?? j.thing?.shards?.r ?? 1;

// Nobody sees a floor that is higher than their eyes, however clear the line. Glass hides nothing.
export function spots(w, p, { at, room, puddle }) {
  const floor = puddle ? at.y : room?.min.y ?? at.y, eye = head(p); return eye.y > floor && (flat(at, p.pos) < 2.5 || p.faces(at) && flat(at, p.pos) < visible(room ?? p.room)) && !w.shielded(eye, { x: at.x, y: Math.max(at.y, floor + ABOVE), z: at.z });
}
export const lies = (w, j) => j.role !== 'cleaner' || !j.cause.puddle || w.puddles.includes(j.cause.puddle);
const long = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), open = (j, p) => j.role === 'cleaner' && !j.done && !j.who && j.knows.has(p) && !j.tried.has(p);
export const takes = (w, j, p) => !p.sleepwalks && (j.role !== 'cleaner' || !p.lure && open(j, p) && !w.crowd.jobs.some(o => o !== j && open(o, p) && long(o.at, p.pos) < long(j.at, p.pos)));

// Whoever is hurt or frightened away comes back to it. Whoever is turned away again and again leaves it to others.
export function letGo(j) { const p = j.who; p.job = j.who = null; j.busy = 0; j.begun = false; if (p.able && !p.fleeing && (j.failed = (j.failed ?? 0) + 1) > 2) j.tried.add(p); }

// Whoever comes to wipe a mess knows by then what it does: each further death on it frightens them away for a shorter time.
export function fright(w, p, cause) {
  const all = p.role === 'cleaner' ? w.chain(cause) : [], j = all.length && w.crowd.jobs.find(j => j.role === 'cleaner' && !j.done && j.knows.has(p) && [...j.fell.values()].some(e => all.includes(e))); if (!j) return FRIGHT;
  const n = j.scared.get(p) ?? 0; j.scared.set(p, n + 1); return FRIGHT / FAMILIAR ** n;
}

// Whoever is warned walks round it from then on. On the stairs they turn round while it is still ahead of them.
export function warn(w, j, p) {
  const is = j.cause.puddle ?? j.thing?.scattered; j.knows.add(p); if (!is || p.minds.has(is)) return; p.minds.add(is); const m = { at: j.at, room: j.room, run: 0, ...is }, l = flightOf(w.links, m), g = p.goal, f = p.fleeing; if (!g || !p.path.length || p.job === j || l && !p.path.some(n => n.link === l)) return;
  if (l && p.onStairs && p.stair.link === l) { const { way, up, down } = stretch(l, m), rises = flat(p.stair, l.end) < flat(p.stair, l.at), z = p.pos.z; if (rises ? (z - down) * way <= 0 : (up - z) * way <= 0) return; const { x, y, z: back } = rises ? l.at : l.end; p.stair = { x, y, z: back, stairs: true, link: l }; }
  if (f) f.to = haven(w, p, f.from).at; if (p.goTo(f ? f.to : g.at, { run: g.run, then: g.then, why: g.why })) Object.assign(p.goal, g.use && { use: g.use, verb: g.verb }, g.pace && { pace: g.pace }); else if (p.onStairs) p.goTo({ ...p.stair });
}
const inform = (w, j, c, e) => { warn(w, j, c); c.glance ??= { at: { ...e.at }, left: 1 }; };
const under = (messes, e) => messes.filter(j => e.cause && j.cause.puddle?.cause === e.cause || Math.abs(j.at.y - e.at.y) < AROUND && flat(j.at, e.at) < wide(j) + AROUND).sort((a, b) => flat(a.at, e.at) - flat(b.at, e.at))[0];
function shout(w, j, cleaners, e) {
  const p = e.who; j.knows.add(p); if (cleaners.some(c => j.knows.has(c))) return;
  const s = w.emit('shouts', { at: { ...p.pos }, who: p, loud: CRY, cause: e }), c = cleaners.filter(c => notices(w, c, s, p.pos)).sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0]; if (c) inform(w, j, c, s);
}
function pass(w, j, cleaners) {
  for (const p of j.knows) { const c = awake(p) && !p.fleeing && cleaners.find(c => c.room === p.room && flat(c.pos, p.pos) < PASS && Math.abs(c.pos.y - p.pos.y) < 1); if (c) { p.glance = { at: { ...c.pos }, left: 1 }; return void inform(w, j, c, w.emit('tells', { at: { ...p.pos }, who: p, with: c, loud: 0.1, cause: j.cause })); } }
  if (j.sent?.goal && j.sent.goal.why === j.cause) return; const c = cleaners.filter(c => !c.onStairs), p = c.length && [...j.knows].filter(p => STAFF.has(p.role) && free(p) && !j.tried.has(p)).sort((a, b) => flat(a.pos, j.at) - flat(b.pos, j.at))[0]; if (!p) return;
  const to = c.sort((a, b) => (a.room !== p.room) - (b.room !== p.room) || flat(a.pos, p.pos) - flat(b.pos, p.pos))[0]; if (p.goTo({ ...to.pos }, { why: j.cause })) j.sent = p; else j.tried.add(p);
}

const minds = (p, j) => p.minds.size > 0 && (p.minds.has(j.cause.puddle) || p.minds.has(j.thing?.scattered));
// Whoever lies where the mess brought them down.
const down = (w, j) => [...j.fell].filter(([b, e]) => (b.dead ? !b.dead.hidden && w.chain(b.dead.event).includes(e) : b.down > 0 && b.downCause && w.chain(b.downCause).includes(e))).map(([b]) => b);

// Who knows of a mess: whoever sees it, whoever slipped on it, whoever sees somebody lie there because of it, and whoever one of them has told.
export function learn(w, crowd) {
  const messes = crowd.jobs.filter(j => j.role === 'cleaner' && !j.done); if (!messes.length && !crowd.fallen.length) return; const cleaners = w.people.filter(p => p.role === 'cleaner' && awake(p));
  for (const j of messes) for (const p of w.people) if (!j.knows.has(p) && awake(p) && (minds(p, j) || spots(w, p, { at: j.at, room: j.room, puddle: j.cause.puddle }))) p.role === 'cleaner' ? warn(w, j, p) : j.knows.add(p);
  crowd.fallen = crowd.fallen.filter(e => { const j = under(messes, e); if (!j) return w.time - e.time < 1; j.fell.set(e.who, e); if (e.who.dead) return false; if (!awake(e.who)) return true; shout(w, j, cleaners, e); return false; });
  for (const j of messes) if (j.fell.size) for (const b of down(w, j)) for (const p of w.people) if (p !== b && awake(p) && !minds(p, j) && spots(w, p, { at: b.pos, room: b.room })) warn(w, j, p);
  if (cleaners.length) for (const j of messes) if (!cleaners.some(c => j.knows.has(c))) pass(w, j, cleaners);
}
