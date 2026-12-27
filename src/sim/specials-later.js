import { USE, check, laden, moves, thaws } from './gadgets.js';
import { FLUIDS } from './materials.js';
import { berth, dunk } from './dunk.js';
import { crack, iceAt } from './habits-outside.js';
import { answer } from './held.js';
import { stuck } from './worn.js';

const SECONDS = 10, HOLE = 2;
const fizzles = (w, { id, hit, event }) => w.emit('fizzled', { gadget: id, at: hit.at, cause: event });

// The end of a line and a shell on a coat go wherever that goes.
const tied = e => { const on = e.thing ?? e.who ?? e.beast, now = on && stuck(on, e.at), end = { ...e }; if (e.to) end.to = tied(e.to); return on ? Object.defineProperty(end, 'at', { enumerable: true, get: () => (on.gone ? e.at : now()) }) : end; };
// Until it goes off nothing has happened, so nobody asks what holds it up; from then on it is as if it had just been fired.
const hush = (w, event) => { w.looks = w.looks.filter(l => l.e !== event); };
const goes = (w, { id, hit, event }, cause = event) => { event.time = w.time; answer(w, event); USE[id](w, { ...hit, event: cause }); };

const taken = ({ thing: t }) => !!t && (t.gone || !!t.carrier && t.carrier.wields?.thing !== t);
const slack = ({ hit, how }) => (how ? taken(hit) || taken(hit.to) || moves(hit).how !== how : !!hit.thing?.gone);
const later = {
  use(w, hit) { const { event } = hit; hush(w, event); w.later.push({ id: event.gadget, hit: tied(hit), event, how: hit.to && moves(hit).how }); },
  release: (w, l) => (slack(l) || !check(w, l.id, l.hit).ok ? fizzles : goes)(w, l)
};
// A shell that was put there unlit flares up only now, for everybody who hears it.
const match = { ...later, release: (w, l) => (slack(l) ? fizzles(w, l) : goes(w, l, w.emit('shell_lit', { thing: l.event.thing, at: l.hit.at, loud: 0.05, cause: l.event }))) };

const WORKS = ['switch', 'clutch', 'sound'], parts = t => Object.values(t.parts);
const spoilt = t => { const p = parts(t).find(q => WORKS.includes(q.role)); return t.gone || t.burned > 0 || parts(t).some(q => q.role === 'cable' && q.broken) || (p ? p.broken : !!t.dark); };
const thumb = {
  check(w, hit) { const c = check(w, 'thumb', hit); return c.ok && spoilt(hit.thing) ? { ok: false, why: 'It is broken.' } : c; },
  use(w, hit) {
    const { event } = hit, due = w.time + SECONDS, l = { id: 'thumb', hit, event, get left() { return Math.max(0, due - w.time); } }; hush(w, event); w.later.push(l);
    w.after(SECONDS, () => { w.later.splice(w.later.indexOf(l), 1); (spoilt(hit.thing) || !check(w, 'thumb', hit).ok ? fizzles : goes)(w, l); });
  }
};

const frost = {
  use(w, hit) {
    const { event } = hit; USE.frost(w, hit); const ice = w.puddles.filter(q => q.slow === Infinity && q.cause === event), pool = [...w.things.values()].find(t => t.set?.cause === event) ?? null; if (ice.length || pool) w.later.push({ id: 'frost', hit, event, ice, pool, set: pool?.set });
  },
  release(w, l) {
    const { hit, event, pool, set } = l, ice = l.ice.filter(q => q.slow === Infinity && w.puddles.includes(q)), whole = !!pool && !pool.gone && pool.set === set; if (!ice.length && !whole) return fizzles(w, l); event.time = w.time;
    if (whole) { const on = laden(w, pool), e = thaws(w, pool, set, true); for (const o of on) if (berth(o, pool)) dunk(w, o, pool, o.pos, e); }
    for (const q of ice) { const e = w.emit('thawed', { at: q.at, room: q.room, puddle: q, thing: iceAt(w, q.at) ?? null, kept: true, cause: event, also: q.cause === event ? [] : [q.cause] }); Object.assign(q, { frozen: false, slow: 1, temp: Math.max(q.room.temp, FLUIDS[q.fluid].freeze + 2), cause: e, shock: null }); if (q === ice[0]) crack(w, hit.at, HOLE, e); }
  }
};

export const LATER = { winch: later, match, thunder: later, thumb, frost };
