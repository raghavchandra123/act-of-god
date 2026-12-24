import { armed, where } from './things.js';
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), HALF = 0.55, FAR = 13;
const DEEDS = { shove: e => `shoving ${e.with.name}`, argument: e => `quarrelling with ${e.with.name}`, stabs: e => `going for ${e.with.name} with ${armed(e)}`, clubs: e => `hitting ${e.with.name} with ${armed(e)}`, guard_fires: () => 'opening fire', wild_shot: () => 'letting off a gun' };
export const FILMED = new Set(['shot', 'death', ...Object.keys(DEEDS)]);
const runs = (w, c) => !c.gone && c.fixed && w.powered(c) && Object.values(c.parts).every(p => p.role !== 'shatter' || !p.broken), lit = room => room.outdoors || room.lamps > 0;
const aside = (c, at) => { const d = Math.atan2(at.x - c.pos.x, at.z - c.pos.z) - c.yaw; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }, looksAt = (c, at) => flat(c.pos, at) < FAR && aside(c, at) < HALF;
const cameras = w => [...w.things.values()].filter(t => t.def.watches);

export function filming(w, c) {
  if (!runs(w, c) || !lit(c.room)) return null; const cost = o => aside(c, o.pos) * 4 + flat(c.pos, o.pos) * 0.15 - Math.log(8 * o.half.x * o.half.y * o.half.z) * 0.35;
  return [...w.things.values()].filter(o => o !== c && !o.gone && o.room === c.room && o.def.mount !== 'ceiling' && looksAt(c, o.pos)).sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

export const records = (w, c, at, room = w.roomAt(at)) => c.room === room && runs(w, c) && lit(room) && looksAt(c, at);

export function film(w, e) {
  const at = e.at, room = at && (e.room ?? w.roomAt(at)); if (!room) return;
  for (const c of cameras(w)) { if (c.room !== room || e.thing === c) continue; const by = (e.witnesses ?? []).filter(p => flat(p.pos, at) < 4).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0]; (c.film ??= []).push({ e, by: by?.name, seen: records(w, c, at, room), off: !runs(w, c) }); }
}

export function footage(w, victim, chain, guilty) {
  const out = [], doer = guilty ?? chain.findLast(e => DEEDS[e.kind]); for (const c of cameras(w)) {
    const film = c.film ?? [], seen = film.filter(f => f.seen), shots = seen.filter(f => f.e.kind === 'shot'), shot = shots.find(f => chain.includes(f.e)) ?? shots[0], end = film.find(f => f.e === victim.dead.event), deed = doer && seen.find(f => f.e === doer), say = (points, text, more = {}) => out.push({ points, text: `The security camera ${where(c.room)} ${text}`, ...more });
    if (shot) say(18, 'shows', { shot: shot.e }); else if (deed) say(-18, `shows ${doer.who.name} ${DEEDS[doer.kind](doer)}.`); else if (!end) continue;
    else if (!end.seen) say(0, end.off ? 'was not working, so there is no footage.' : 'was pointing the other way.'); else if (doer) say(-8, `shows how it ended, but not what ${doer.who.name} had done before that.`);
    else say(-18, `shows all of it. ${end.by ? `${end.by} was standing close by and never touched ${victim.name}` : `Nobody laid a hand on ${victim.name}`}.`);
  }
  return out;
}
