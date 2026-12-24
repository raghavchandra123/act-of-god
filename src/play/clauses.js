import { ROOMS } from '../sim/hotel.js';
import { THINGS, words } from '../sim/things.js';
import { FLUIDS } from '../sim/materials.js';
import { inside } from '../sim/evening.js';
import { CAUSES } from './career.js';

const pick = (r, a) => a[Math.floor(r() * a.length)], UP = new Set(ROOMS.filter(o => o.min.y > 1).map(o => o.id)), BALCONY = new Set(ROOMS.filter(o => o.balcony).map(o => o.id)), OUTDOORS = new Set(ROOMS.filter(o => o.outdoors).map(o => o.id)), FOOD = new Set(['nuts', 'shellfish']);
const DEATHS = { drowned: 'drowning', electrocuted: 'electrocution', crushed: 'being crushed', fell: 'a fall', burned: 'fire, smoke included', frozen: 'the cold', 'allergic reaction': 'an allergic reaction', overheated: 'too long in a sauna', poisoned: 'poisoning', stung: 'a bee sting', 'caught in the machinery': 'an accident with machinery', suffocated: 'running out of air', choked: 'choking on something', 'cut their own throat': 'a shaving accident', baked: 'too long in the mud' };
export const others = c => c.world.people.filter(p => p !== c.victim && (p.dead || c.world.events.some(e => e.kind === 'hurt' && e.who === p)));

const visited = k => k.placements.filter(p => k.evening.visits.includes(p.room)), overhead = p => { const t = THINGS[p.type]; return t.mount === 'ceiling' && t.mass > 60 && t.parts.some(q => q.role === 'support'); }, roles = (p, ...a) => THINGS[p.type].parts.some(q => a.includes(q.role));
const wet = p => { const h = THINGS[p.type].holds; return !!h && !FLUIDS[h.fluid].airborne && FLUIDS[h.fluid].conducts > 0.5 && h.litres >= 9 && roles(p, 'vessel') && p.type !== 'aquarium'; }, wired = p => !!THINGS[p.type].power && ['floor', 'fixed'].includes(THINGS[p.type].mount) && roles(p, 'cable', 'light'), spirit = p => ['spirits', 'fuel'].includes(THINGS[p.type].holds?.fluid) && THINGS[p.type].holds.litres > 0.9 && roles(p, 'vessel');
const puddle = p => Math.min(Math.sqrt(THINGS[p.type].holds.litres * 0.2), 5), covers = { burned: ['burned', 'smoke'] };
const close = (a, b, d) => a.room === b.room && Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) < d;
export function ways(k, rank) {
  const here = visited(k), E = k.evening, out = new Set(E.habits.flatMap(h => h.kills)); if (k.weather === 'thaw' && !E.habits.some(h => h.id === 'kitchen')) out.delete('frozen');
  if (here.some(overhead)) out.add('crushed'); if (E.visits.some(id => UP.has(id)) && E.visits.some(id => !UP.has(id))) out.add('fell'); if (here.some(v => wet(v) && here.some(q => q !== v && wired(q) && close(v, q, puddle(v) + Math.max(THINGS[q.type].size[0], THINGS[q.type].size[2]) / 2 + 0.3)))) out.add('electrocuted'); if (here.some(s => spirit(s) && here.some(f => THINGS[f.type].flame && close(s, f, puddle(s) + 0.5)))) out.add('burned');
  if (FOOD.has(E.allergy) && (rank >= 2 || E.menu)) out.add('allergic reaction'); if (E.allergy === 'stings' && here.some(p => p.type === 'beehive')) out.add('stung'); return [...out].sort();
}
export const suspects = k => { const E = k.evening; return E.owners.filter(o => o.who === E.rival && E.visits.includes(k.placements[o.thing].room)).length > 0; };
const exhibits = k => { const kills = k.evening.habits.filter(h => h.kills.length).map(h => k.placements[h.steps.at(-1).thing]); return [...new Set([...kills, ...visited(k).filter(overhead)].filter(p => !['frozen_lake', 'balcony_railing'].includes(p.type)).map(p => `${p.type}@${p.room}`))]; };
const scared = c => c.world.events.some(e => ['flees', 'startled'].includes(e.kind) && e.who !== c.victim && e.time <= c.victim.dead.time && c.world.chain(e).some(q => q.kind === 'shot' || q.kind === 'gadget'));
const indoors = k => k.evening.visits.some(id => !OUTDOORS.has(id)), busy = new Set(['hall', 'dining', 'bar', 'spa', 'library', 'terrace']);

export const CLAUSES = [
  { id: 'cause', pays: 3, text: 'The policy only covers one cause of death', fits: (k, rank) => ways(k, rank).length > 0, make: (r, k, rank) => { const arg = pick(r, ways(k, rank)); return { arg, text: `The policy only covers ${DEATHS[arg]}.`, hint: CAUSES[arg].hint }; }, met: (c, arg) => (covers[arg] ?? [arg]).includes(c.victim.dead.how) },
  { id: 'place', pays: 2, text: 'It has to happen in one particular room', hint: 'Wait for them to go there, or give them a reason to.', fits: () => true, make: (r, k) => { const arg = pick(r, k.evening.visits.filter(id => !BALCONY.has(id))); return { arg, text: `It has to happen ${inside(arg)}.` }; }, met: (c, arg) => c.victim.dead.event.room?.id === arg },
  { id: 'object', pays: 2.6, text: 'The claim has to involve one particular object', hint: 'It has to help cause the death. Standing nearby does not count.', fits: k => exhibits(k).length > 0, make: (r, k) => { const arg = pick(r, exhibits(k)), [type, room] = arg.split('@'); return { arg, text: `The claim has to involve the ${words(type)} ${inside(room)}.` }; }, met: (c, arg) => { const [type, room] = arg.split('@'); return c.world.web(c.victim.dead.event).some(e => e.kind !== 'uses' && e.thing?.type === type && e.thing.room.id === room); } },
  { id: 'gathering', pays: 2, text: 'It has to happen while the other guests are all called together.', hint: 'It happens every few minutes and lasts less than one. The gong will also do it.', fits: k => k.placements.some(p => THINGS[p.type].summons), met: c => !!c.victim.dead.event.scene.gathering },
  { id: 'unshot', pays: 2.2, text: 'No bullet holes. Not one.', hint: 'Leave the rifle alone and use what you brought.', fits: () => true, met: c => c.result.shots === 0 },
  { id: 'single', pays: 1.8, text: 'One bullet and nothing else.', hint: 'Misses count, and so do gadgets.', fits: () => true, met: c => c.result.shots === 1 && !c.world.events.some(e => e.kind === 'gadget') },
  { id: 'audience', pays: 1.8, text: 'At least three witnesses must see it happen.', hint: 'Only people in the same room who are looking.', fits: k => k.evening.visits.some(id => busy.has(id)), met: c => c.victim.dead.witnesses.length >= 3 },
  { id: 'alone', pays: 1.6, text: 'Nobody may see it happen.', hint: 'Only people in the same room count.', fits: k => k.evening.habits.every(h => busy.has(h.room)), met: c => c.victim.dead.witnesses.length === 0 },
  { id: 'blame', pays: 2.4, text: 'Someone else in the hotel has to take the blame.', hint: 'A shove, an argument or a nervous guard, as long as it helps finish the job.', fits: (k, rank) => suspects(k) || rank >= 5, met: c => c.result.evidence.some(e => e.text.endsWith('has some explaining to do.')) },
  { id: 'saga', pays: 2.4, text: 'At least three separate things have to go wrong.', hint: 'Each one has to help cause the death.', fits: () => true, met: c => c.result.links >= 3 },
  { id: 'spotless', pays: 1.8, text: 'Nobody else may be hurt, or even frightened.', hint: 'Anyone who jumps or runs before it happens counts. Keep it quiet.', fits: () => true, met: c => others(c).length === 0 && !scared(c) },
  { id: 'dark', pays: 2, text: 'It has to happen with the lights out.', hint: 'The power has to be off where they die. Breaking a lamp is not enough.', fits: k => indoors(k) && k.placements.some(p => p.type === 'fuse_box'), met: c => c.victim.dead.event.scene.dark },
  { id: 'missing', pays: 2, text: 'The body must not be found tonight.', hint: 'Somewhere nobody looks. The inspector takes a little while to arrive.', fits: () => true, met: c => !c.victim.dead.found }
];

export const open = (k, rank, used) => CLAUSES.filter(x => !used.has(x.id) && x.fits(k, rank));
export function clauseFor(r, k, { rank = 0, used = new Set() } = {}) { const x = pick(r, open(k, rank, used)), made = { arg: null, text: x.text, hint: x.hint, ...x.make?.(r, k, rank) }; used.add(x.id); return { id: x.id, pays: x.pays, ...made }; }
const rings = (w, t) => !t.gone && Object.values(t.parts).some(q => q.role === 'summons' && !q.broken) && !(t.called > w.time - 90);
const BRINGS = { gathering: rings, dark: (w, t) => t.type === 'fuse_box' && !t.gone && t.on };
export const clauseThings = (offer, w) => { const brings = BRINGS[offer.clause?.id]; return brings ? [...w.things.values()].filter(t => brings(w, t)) : []; };
export function clauseWindow(offer, w, target) { if (offer.clause?.id !== 'gathering' || target.dead) return null; const { gathering, since, next, until } = w.evening, open = !!gathering; return open ? { open, left: until - w.time, of: 42 } : { open, left: next - w.time, of: next - since }; }
export const clauseMet = (offer, context) => !!offer.clause && CLAUSES.find(x => x.id === offer.clause.id).met(context, offer.clause.arg);
