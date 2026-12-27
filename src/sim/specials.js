import { check, USE } from './gadgets.js';
import { level, KIT } from './upgrades.js';
import { LATER } from './specials-later.js';
import { PEOPLE } from './specials-people.js';
import { FLOOR } from './specials-floor.js';

export const SPECIALS = { ...LATER, ...PEOPLE, ...FLOOR };
export const owned = (w, id) => level(w, id) === 3 && !!KIT[id][2].special;
export const allowed = (w, id, hit) => (!owned(w, id) ? { ok: false, why: 'Not bought yet.' } : (SPECIALS[id].check ?? ((v, h) => check(v, id, h)))(w, hit));

export const waiting = w => w.later.filter(l => l.left === undefined);
export function release(w) {
  const l = waiting(w)[0]; if (!l) return false; w.later.splice(w.later.indexOf(l), 1); const go = SPECIALS[l.id].release; if (go) go(w, l); else if (check(w, l.id, l.hit).ok) USE[l.id](w, { ...l.hit, event: l.event }); else return w.emit('fizzled', { gadget: l.id, at: l.hit.at, cause: l.event }) && true; return true;
}
