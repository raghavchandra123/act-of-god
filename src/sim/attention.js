import { whizzes } from './upsets.js';
import { soundly } from './flight.js';

export const TOP = 3, TOLL = 2;
const MISS = 0.5, SLIDES = 0.8, ROLLS = 6, SAG = 0.6, TALL = 1.3, STANDS = 0.6, MOVES = 0.06, LASTS = 3, HALFWAY = 0.5, AGAIN = 1, FELT = 1, GROPES = 2.5, LATELY = 6;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), policy = w => w.people.find(p => p.target), mine = (w, e) => w.web(e).some(c => c.kind === 'shot' || c.kind === 'gadget');
export const begin = w => (w.alarm = { level: 0, away: null });

// How far a thing could have got without help: as far as it is tall if it can fall over, a few metres on wheels, a little to the side if it comes down from high up, and anywhere behind horses.
export const leap = t => Math.max(SLIDES, t.def.animals === 'horses' && !t.fled ? Infinity : 0, t.def.rolls ? ROLLS : 0, t.half.y > STANDS && t.half.y > TALL * Math.min(t.half.x, t.half.z) ? t.half.y * 2 : 0, (t.pos.y - t.half.y - t.room.min.y) * SAG);

export function flies(w, t, e) { Object.assign(e, { far: 0, leap: leap(t), seen: new Set() }); w.flights.push({ t, e, from: { ...t.pos }, was: { ...t.pos }, until: w.time + LASTS }); }
export function yanked(w, p, e) { e.seen = onlookers(w, p, p.pos); if (e.seen.size) odd(w, e); else w.after(FELT, () => { if (!p.dead) odd(w, e, p); }); }
const dim = (w, r) => !r.outdoors && !r.lamps && (!!r.darkBy || !w.circuits.get(r.circuit).on);
const onlookers = (w, who, at) => new Set(w.people.filter(p => p !== who && p.able && p.sees?.(at) && (!dim(w, p.room) || flat(p.pos, at) < GROPES)));
const odd = (w, e, who = [...e.seen][0]) => { if (!e.noticed) { e.noticed = true; raise(w, 1, 'odd', e, who); } };

function follow(w) {
  if (policy(w)?.dead) return void (w.flights = []); w.flights = w.flights.filter(f => {
    const { t, e } = f, d = flat(t.pos, f.was); f.was = { ...t.pos }; e.far = Math.max(e.far, flat(t.pos, f.from)); if (e.far > e.leap && d > MOVES) { for (const p of onlookers(w, null, t.pos)) e.seen.add(p); if (e.seen.size) odd(w, e); } return !t.gone && w.time < f.until && (t.hauled || d > MOVES || w.time < f.until - LASTS + 0.5);
  });
}

// Whatever moved by itself on the way to that death, or in that room just before it, and whoever saw it and lives to tell.
export const strange = (w, chain, { event: d }) => w.events.filter(e => e.seen?.size && (chain.includes(e) || e.room?.id === d.room?.id && d.time - e.time < LATELY && d.time >= e.time));
export const believes = (odd, victim) => [...new Set(odd.flatMap(e => [...e.seen]))].filter(p => p !== victim && !p.dead);
export const unaided = (chain, thing) => chain.find(e => e.far > e.leap && e.thing === thing) ?? null;

export function wouldSee(w, { how, thing: t, who, from, stop }) {
  if (how === 'hook') return [...onlookers(w, who, who.pos)]; if (how !== 'drag' || !stop) return []; const to = stop.at, far = flat(from, to), free = leap(t); if (far <= free) return []; const seen = new Set();
  for (let k = 0; k <= 4; k++) { const s = (free + (far - free) * k / 4) / far; for (const p of onlookers(w, null, { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, z: from.z + (to.z - from.z) * s })) seen.add(p); } return [...seen].filter(p => !p.target);
}

function raise(w, by, why, cause, who = null) {
  const a = w.alarm, t = policy(w); if (!a || !t || t.dead || a.level >= TOP) return; a.level = Math.min(TOP, a.level + by); const e = w.emit('noticed', { at: who?.pos ?? cause.at, who, why, level: a.level, loud: 0, cause });
  if (a.level >= TOP) { t.leaving = { cause: w.emit('escapes', { at: t.pos, who: t, loud: 0, cause: e }), next: 0 }; t.wander = false; }
}

export function attend(w, e) {
  if (!w.alarm) return; const heard = e.kind === 'shot' && (e.who && !e.who.dead ? e.who : w.people.find(p => p.able && p.room && !soundly(p) && whizzes(w, e, p))); if (heard) raise(w, MISS, 'shot', e, heard); else if (e.kind === 'body_found' && !e.body.target && mine(w, e)) raise(w, e.body.dead.how === 'shot' ? TOP : 1, 'body', e, e.who);
}

function leaves(w, t) {
  const { leaving: l } = t, car = [...w.things.values()].find(q => q.type === 'cable_car' && !q.gone); if (car && t.aboard === car) { if (!t.trapped && car.ride?.k >= HALFWAY) w.alarm.away = w.emit('away', { at: t.pos, who: t, loud: 0, cause: l.cause }); return; }
  if (!t.able || t.fleeing || t.path.length || t.goal || car && t.using?.thing === car || w.time < l.next) return; l.next = w.time + AGAIN; t.freeze = 0; t.lure = null; const go = { run: true, why: l.cause };
  if (car && t.goUse(car, 'ride', go)) return void t.bring(l.cause, car.room); const { min, max } = w.rooms.get('station'), at = { x: (min.x + max.x) / 2, y: min.y, z: max.z - 4 }; if (flat(t.pos, at) > 1.5) t.goTo(at, go);
}

export function stepAttention(w) { if (w.flights.length) follow(w); const t = w.alarm && !w.alarm.away && policy(w); if (t && !t.dead && t.leaving) leaves(w, t); }

export const bystanders = (w, victim) => w.people.filter(p => p.dead && p !== victim && !(p.dead.time > w.filed));
export function over(w) { const t = w.alarm && policy(w); if (!t || t.dead) return null; return w.alarm.away ? 'away' : bystanders(w, t).length >= TOLL ? 'toll' : null; }
