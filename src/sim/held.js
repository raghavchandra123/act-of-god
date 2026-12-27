import { dangers, gap as beside, ready, shares, toEdge } from './dangers.js';
import { bears } from './roles.js';
import { nearest } from './seats.js';

const AROUND = 10, WAIT = 2, LONGEST = 6, LOOK = 0.1, CLOSE = 3, NEAR = 2, SLOW = 0.3, HOOKS = new Set(['thumb', 'winch']);
const HOLDS = new Set(['support', 'brake', 'valve', 'vent', 'vessel', 'switch', 'cable', 'latch', 'grip', 'step', 'safety', 'pin', 'winch', 'tether', 'holdback', 'clutch']);
const MILD = new Set(['startled', 'near_miss', 'uses', 'flees', 'investigates', 'answers', 'gathers', 'wary', 'beckons', 'foretold', 'summoned', 'slinks_off', 'flocks', 'paged', 'drawn', 'body_found', 'dozes_off', 'sleepwalks', 'argument', 'smells_gas', 'delivers', 'chases', 'lured', 'alarmed', 'noticed', 'escapes', 'away']);
const PLAIN = new Set(['shot', 'gadget', 'snap', 'weaken', 'opened', 'stuck', 'switched_on', 'switched_off', 'lights_on', 'brake_gone', 'grip_lost', 'burst_open', 'leak', 'shatter', 'tear', 'ping', 'rattle', 'crash', 'swing', 'askew', 'draught', 'dragged', 'held', 'missed_by', ...MILD]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), noun = p => p.name.split(' ').at(-1), gap = (t, p) => t.gap(nearest(t, p));
const place = t => ({ thing: t, from: { ...t.pos }, up: t.up }), moved = m => m.thing.gone || Math.hypot(m.thing.pos.x - m.from.x, m.thing.pos.y - m.from.y, m.thing.pos.z - m.from.z) > 0.3 || m.up - m.thing.up > 0.2;
const pace = t => { if (t.gone || t.fixed) return 0; const v = t.body.linvel(); return Math.hypot(v.x, v.y, v.z); };
const quarry = (w, look) => w.people.filter(p => p.target && !p.dead && !look.reached.has(p));

export function answer(w, e) {
  for (const look of w.looks) if (e.cause && look.web.has(e.cause)) { look.web.add(e); look.kinds.add(e.kind); if (e.who && !MILD.has(e.kind)) look.reached.add(e.who); if (e.thing && !look.movers.has(e.thing)) look.movers.set(e.thing, place(e.thing)); }
  const t = e.thing, shot = e.kind === 'shot', named = shot && t?.parts[e.part], part = shot ? named?.role === 'body' && bears(t, e.at) || named : t && Object.values(t.parts).find(p => p.role === 'switch'), whole = shot && part && !part.broken; if (!t || t.gone || e.cause || !whole && !(e.kind === 'gadget' && HOOKS.has(e.gadget))) return;
  const rings = whole ? dangers(w, undefined, t).filter(d => d.part === part.name && !d.verbs && ready(d)) : []; if (whole && !HOLDS.has(part.role) && !rings.length) return;
  const look = { e, t, part: e.gadget === 'winch' ? null : part, web: new Set([e]), kinds: new Set(), reached: new Set(), movers: new Map([[t, place(t)]]), rings, closest: null, dry: !!t.def.holds && !(t.litres > 0), dead: !!t.def.power && !t.def.power.source && (t.cut || !w.circuits.get(t.room.circuit).on) };
  w.looks = w.looks.filter(l => !l.movers.has(t)); w.looks.push(look); w.after(LOOK, () => watch(w, look));
}

function watch(w, look) {
  if (!w.looks.includes(look)) return; const since = w.time - look.e.time, { t } = look;
  for (const m of look.movers.values()) if (!m.thing.gone && (moved(m) || m.thing === t && look.kinds.has('fall'))) for (const who of quarry(w, look)) { const distance = Math.max(0.1, gap(m.thing, who)); if (!(look.closest?.distance <= distance)) look.closest = { thing: m.thing, who, distance, at: { ...m.thing.pos } }; }
  for (const d of look.rings.filter(d => since >= d.wait)) { look.rings.splice(look.rings.indexOf(d), 1); for (const who of quarry(w, look)) { const distance = beside(d, who.pos); if (shares(d, who.room) && distance > 0 && distance < AROUND && !(look.missed?.distance <= distance)) look.missed = { thing: t, who, distance: Math.max(0.1, distance), at: toEdge(d, who.pos), stood: { ...who.pos }, ring: d }; } }
  if (since < WAIT || !t.joint && since < LONGEST && [...look.movers.keys()].some(o => pace(o) > SLOW)) return w.after(LOOK, () => watch(w, look));
  w.looks = w.looks.filter(l => l !== look); const { e, closest } = look, fell = [...look.movers.values()].some(moved) || look.kinds.has('fall'), told = { thing: t, part: look.part?.name, cause: e, loud: 0 };
  const under = fell && !t.joint && !look.reached.size && landed(w, t), { missed } = look, spared = missed && !look.reached.has(missed.who) && !missed.who.dead;
  if (spared && !(under && !under.fixed && gap(under, missed.who) < 1)) return w.emit('missed_by', { ...missed, cause: e, loud: 0 });
  if (!fell || t.joint) { const by = !look.reached.size && stopped(w, look); return by && w.emit('held', { ...told, by }); }
  const near = closest && !look.reached.has(closest.who) && !closest.who.dead && closest.distance < CLOSE;
  if (under && (!near || gap(under, closest.who) < 1)) return w.emit('held', { ...told, by: { what: 'thing', thing: under } });
  if (near) w.emit('missed_by', { ...closest, cause: e, loud: 0 });
}

const landed = (w, t) => (t.gone || t.fixed || t.nearest({ ...t.pos, y: -99 }).y - t.room.min.y < 0.25 ? null : w.touching(t).filter(({ at }) => at.y < t.pos.y).map(({ c }) => w.byCollider.get(c.handle)).find(o => o));

function stopped(w, { e, t, part, kinds, dry, dead }) {
  const role = part?.role, left = ok => { const all = Object.values(t.parts).filter(p => !p.broken && ok(p)); return all.length ? { what: 'part', name: noun(all[0]), count: all.length } : null; }, hung = t.def.carries && t.def.mount === 'cable';
  const chain = role === 'support' ? left(p => p.role === 'support') ?? (hung ? left(p => p.role === 'brake') : null) : role === 'brake' && hung ? left(p => p.role === 'support') : role === 'safety' ? left(p => p.role === 'trip_cord') : null; if (chain) return chain;
  if (['switch', 'cable'].includes(role) && dead) return { what: 'power' }; if ([...kinds].some(k => !PLAIN.has(k))) return null; if (e.gadget === 'winch') return { what: 'way' };
  if (kinds.has('switched_off') || role === 'cable') return { what: 'off' }; if (kinds.has('lights_on')) return { what: 'on' };
  if (dry && ['valve', 'vent', 'vessel', 'grip'].includes(role) || kinds.has('grip_lost')) return { what: 'empty' };
  const how = kinds.has('stuck') ? 'jammed' : kinds.has('opened') ? 'open' : ['weaken', 'snap', 'brake_gone'].some(k => kinds.has(k)) ? 'loose' : null, near = w.people.some(p => p.able && gap(t, p) < NEAR); return how && { what: 'nobody', how, ...(near && { near }) };
}
