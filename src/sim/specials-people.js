import { USE, beside, check, desk, powder, reader } from './gadgets.js';
import { level } from './upgrades.js';
import { pinned, takes } from './habits-public.js';
import { fumble } from './habits-backrooms.js';
import { grip } from './quarrel.js';
import { dose } from './uses.js';

const yes = { ok: true }, no = why => ({ ok: false, why }), point = h => (h.to ? yes : no('Pick a second point.')), room = (w, h) => (h.to && !w.roomAt(h.to.at) ? no('Point at a room.') : point(h));
// The first point is asked about by itself, before the second one is picked.
const two = (first, second, use) => ({ first, check: (w, h) => { const ok = first(w, h); return ok.ok ? second(w, h) : ok; }, use });

const awake = p => !!p?.able && !p.sleepwalks;

// How much further a better whistle carries.
export const shrill = w => (level(w, 'whistler') > 1 ? { carries: 1.5 } : {});

// Who reads the letter, and whom they go after.
export const sender = (w, h) => (h.who ? (awake(h.who) && h.who.role === 'guest' ? h.who : null) : reader(w, h.at));
export const blamed = (w, h, by) => { const p = h.who ?? beside(w, h.at, p => p !== by && !p.dead); return p && p !== by && !p.dead ? p : null; };

// What is only looked at, listened to or stood beside is not touched, unless it is pushed round, bathed in or held close.
const HANDS_OFF = new Set(['look', 'admire', 'listen', 'dance', 'smell', 'pose', 'guard', 'fear', 'skate', 'walk', 'chill', 'warm']), CLOSE = { walk: d => d.jams, chill: d => d.bathes, warm: d => d.mass < 5 }, TAKEN = new Set(['takes_weapon', 'takes_pistol']);
const byHand = (t, v) => !HANDS_OFF.has(v) || !!CLOSE[v]?.(t.def);
export const handy = t => !!t && (t.def.draws.some(v => byHand(t, v)) || !!t.def.arms || !!grip(t));

// The dose stays on the thing, as it does in food, and whoever has it in hand already gets it at once.
export function smear(w, t, allergy, cause) { t.dusted = { allergy, cause }; w.emit('seasoned', { thing: t, cause }); for (const p of w.people) if (t.carrier === p || p.using?.thing === t && byHand(t, p.using.verb)) rub(w, p, t); }
function rub(w, p, t) { const e = w.emit('handled', { thing: t, at: p.pos, who: p, loud: 0, cause: t.dusted.cause }), bit = powder(t.dusted.allergy, e); p.swallow(bit, e); dose(w, p, bit); }
export function touched(w, e) { if (e.thing?.dusted && (e.kind === 'uses' ? byHand(e.thing, e.verb) : TAKEN.has(e.kind))) rub(w, e.who, e.thing); }

// A better nightcap takes hold sooner, and the best one sends them off for a walk first.
export function drowse(w, p, t) { const by = w.chain(t.drowsy).find(e => e.gadget === 'nightcap'); w.after(by && level(w, 'nightcap') > 1 ? 6 : 12, () => (by?.walk && p.able ? sleepwalk(w, p, by.walk, t.drowsy) : p.doze(t.drowsy))); }
const RESTS = ['sleep', 'bathe', 'relax', 'sit', 'lean'], SLOW = 0.8, GAZE = 2;
function sleepwalk(w, p, { at, thing }, cause) {
  const r = w.roomAt(at), to = desk(r, at, 0.35); if (pinned(p) || p.aboard || !p.wayTo(to, r, [])) return p.doze(cause); const e = w.emit('sleepwalks', { at: p.pos, who: p, to: r, loud: 0, cause }), free = thing && !thing.gone && !(thing.def.seats && w.people.some(q => q !== p && q.using?.thing === thing)); if (p.carrying) fumble(w, p, e);
  Object.assign(p, { asleep: true, sleepwalks: e, gazers: new Set([p]), fleeing: null, job: null, drawn: null }); p.minds.clear(); if (p.fury) p.fury.done = true; const verb = free && RESTS.find(v => takes(w, p, thing).includes(v)); if (!(verb && p.goUse(thing, verb, { why: e }))) p.goTo(to, { why: e }); p.bring(e, r);
}
// Nothing reaches whoever walks in their sleep, others only look after them, and where the walk ends they lie down.
export function drift(w, p) {
  if (p.tumbling) return; if (p.trapped || p.down > 90) { p.sleepwalks = null; p.asleep = false; return; } if (!p.able || p.goal?.why !== p.sleepwalks) return p.doze(p.able ? p.sleepwalks : p.downCause);
  Object.assign(p, { freeze: 0, glance: null, reaction: null, lure: null, hurry: false }); p.goal.pace = SLOW; if (w.ticks % 6 === 0) for (const q of w.people) if (!p.gazers.has(q) && q.able && q.sees?.(p.pos)) { p.gazers.add(q); q.glance ??= { at: { ...p.pos, y: p.pos.y + 1.5 }, left: GAZE }; }
}

export const PEOPLE = {
  whistler: two((w, h) => (awake(h.who) ? yes : no('Pick somebody first.')), (w, h) => point(h), (w, h) => w.emit('whistle', { at: h.to.at, only: h.who, loud: 0, cause: h.event })),
  page: two((w, h) => (!awake(h.who) ? no('Pick somebody first.') : h.who.role !== 'guest' ? no('Only a guest would come.') : yes), room, (w, h) => USE.page(w, { ...h.to, event: h.event }, h.who)),
  nightcap: two((w, h) => check(w, 'nightcap', h), room, (w, h) => { h.event.walk = { at: h.to.at, thing: h.to.thing ?? null }; USE.nightcap(w, h); }),
  letter: two((w, h) => (h.animal ? no(`The ${h.animal} cannot read.`) : sender(w, h) ? yes : no('Only a guest would read it.')), (w, h) => (h.to && !blamed(w, h.to, sender(w, h)) ? no('Point at somebody else.') : point(h)), (w, h) => { const p = sender(w, h); USE.letter(w, h, p, blamed(w, h.to, p)); })
};
