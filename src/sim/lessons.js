import { over } from './attention.js';
import { makeContract } from './contract.js';
import { FLUIDS } from './materials.js';
import { chest } from './seats.js';
import { spent } from './uses.js';

const TOOLS = ['winch', 'whistler', 'thumb'], HOUSE = 1021, FREE = 4197, HOLD = 600, OFTEN = 40, EAST = ['suite_e', 'suite_r'];
export const LESSONS = [{ id: 'drop', kit: [] }, { id: 'lure', kit: [] }, { id: 'chain', kit: [] }, { id: 'tools', kit: TOOLS }, { id: 'free', kit: TOOLS }];

const P = (type, x, z, y = 0) => ({ type, room: 'hall', at: { x, y: y + 0.005, z }, yaw: 0 }), LAMP = 5.9, BACK = -13.91, HEARTH = -13.55, art = (x, y = 4.4) => P('oil_painting', x, BACK, y), drape = x => P('long_curtains', x, -13.8, 4.1), SCENE = [P('red_carpet', 3.5, -4.9), drape(-1.7), art(4), art(4, 5.9)];
// The first thing in a set is the one the target keeps going back to.
const HALLS = {
  drop: { seed: 8, name: 'Casimir Quill', cover: 'opera patron', crime: 'runs a charity for orphans who do not exist', verb: 'play', line: 'Plays the cello in the great hall, to nobody.', set: [P('cello', 1.2, -6), P('chandelier', 1.2, -6.2, LAMP), P('christmas_tree', 7.6, -6.5), P('fireplace', 6.9, HEARTH), art(1), art(1, 1.9), art(6.6), drape(8.7), P('grandfather_clock', -1.4, -13.7)] },
  lure: { seed: 3, name: 'Beatrix Strand', cover: 'art dealer', crime: 'swapped a national museum\'s collection for copies', verb: 'admire', line: 'Admires a painting in the great hall. The copy hangs in a museum.', wall: { x: 1.4, y: 1.6, z: -14 }, set: [art(8.1, 1.5), P('chandelier', 1.8, -12.72, LAMP), P('leather_armchair', 6, -10.5), P('grandfather_clock', -1.6, -13.7), P('christmas_tree', -0.9, -6.5), art(6.1)] },
  chain: { seed: 9, name: 'Anton Rothmere', cover: 'celebrity chef', crime: 'sells fake smoke alarms to hospitals', verb: 'sleep', deep: true, line: 'Falls asleep in the armchair in the great hall, usually mid-sentence.', set: [P('leather_armchair', 1.2, -12.7), P('writing_desk', -0.08, -11.8), P('champagne_tower', 0.22, -11.8, 0.8), P('carving_station', -1.32, -13.55), P('christmas_tree', 7.6, -6.5), P('fireplace', 6.9, HEARTH), art(2.45), art(2.45, 1.9), art(6.6), drape(8.7)] },
  tools: { seed: 2, name: 'Ingrid Whitlock', cover: 'luxury developer', crime: 'built a ski resort on a village that was still in it', verb: 'warm', line: 'Always cold. Always back at the fire in the great hall.', set: [P('fireplace', 7.4, HEARTH), P('stuffed_bear', 8.8, -12.4), P('grandfather_clock', -1.4, -13.7), art(1), art(1, 1.9), P('christmas_tree', 0.2, -8.5)] }
};
let house = null;

export function lessonContract(i) {
  const { id } = LESSONS[i]; if (id === 'free') return { ...makeContract(FREE), lesson: id };
  const h = (house ??= makeContract(HOUSE)), H = HALLS[id], { name, cover, crime, verb, line, deep = false } = H, rest = h.placements.filter(p => p.room !== 'hall'), habit = { id, room: 'hall', steps: Array(OFTEN).fill({ thing: rest.length, verb, hold: HOLD }), kills: [], smoker: false, friend: null, line };
  const brief = { night: h.brief.night, sky: h.brief.sky, habits: [line], weaknesses: [], company: [] }, calm = { attends: false, avoids: false, quirks: [], allergy: null, menu: null, owners: [], feuds: [], escort: null, merry: 0, drunk: 0, smoker: false, nerves: null };
  const evening = { ...h.evening, ...calm, own: 'suite_w', rooms: ['hall'], visits: ['hall'], habits: [habit], stops: [{ kind: 'habit', habit: 0, room: 'hall' }], gather: [{ room: EAST[1], what: 'to read', verbs: ['read', 'look', 'sit'] }], rival: 1, likes: [verb], brief };
  const guests = h.guests.slice(0, 3).map(g => ({ ...g, traits: { ...g.traits, smoker: false, allergy: null }, rooms: EAST, start: EAST[1] })), target = { name, role: 'guest', cover, crime, traits: { curious: 0.8, deep, nervous: 0.1, clumsy: 0, likes: [verb], smoker: false, allergy: null }, rooms: ['hall'], start: 'hall' };
  return { ...h, seed: H.seed, lesson: id, level: 1, target, guests, staff: [], grudges: [], placements: [...rest, ...H.set, ...SCENE], evening, brief, dossier: [`${name}, ${cover}, ${crime}.`, line] };
}

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), find = (w, type) => [...w.things.values()].find(t => t.type === type && t.room.id === 'hall'), hang = w => ({ thing: find(w, 'chandelier'), part: 'chain' });
const PLACES = {
  drop: w => ({ hang: hang(w) }), free: () => ({}),
  lure: w => { const h = hang(w), { x, z } = h.thing.pos; return { hang: h, ring: { at: { x, y: 0, z } }, wall: { at: { ...HALLS.lure.wall } } }; },
  chain: w => ({ first: { thing: find(w, 'champagne_tower'), part: 'glasses' }, second: { thing: find(w, 'carving_station'), part: 'heat lamp' } }),
  tools: w => { const who = w.people.find(p => p.target); return { pull: { thing: find(w, 'stuffed_bear') }, to: { who, get at() { return chest(who, 1); } } }; }
};
export const roles = (w, id) => PLACES[id](w);

const PATIENCE = 6, UNDER = 1.1, MOVED = 0.6, since = new WeakMap(), whole = t => !!t && !t.gone && !t.burning;
const placed = (id, t) => whole(t) && t.up > 0.9 && HALLS[id].set.some(p => p.type === t.type && flat(p.at, t.pos) < MOVED), post = w => { const { things, E } = w.evening.programme, { thing, verb } = E.habits[0].steps[0]; return { thing: things[thing], verb }; };
const busy = (w, p) => { const { thing } = post(w); return p.using?.thing === thing; };
const comes = (w, id, p) => { const { thing, verb } = post(w); return p.room?.id === 'hall' && placed(id, thing) && !spent(thing, verb) && !p.fleeing && (busy(w, p) || p.goal?.use === thing || p.down > 0 && p.down < 90 || p.freeze > 0 || !!p.goal?.why || !!p.lure) && p.lure?.mood !== 'alarmed'; };
// Champagne on the floor between the seat and the lamp, however it got there.
export const soaked = w => { const { second: { thing: j } } = roles(w, 'chain'), seat = HALLS.chain.set[0].at; return !!j && w.puddles.some(q => q.room === j.room && !q.frozen && FLUIDS[q.fluid].conducts > 0.5 && flat(q.at, seat) < q.r && flat(q.at, j.pos) < q.r + Math.max(j.half.x, j.half.z) + 0.5); };
const shorts = w => {
  const { first: { thing: t }, second: { thing: j } } = roles(w, 'chain'); if (!placed('chain', j) || !w.circuits.get(j.room.circuit).on || j.cut && !j.live) return false;
  return placed('chain', t) && t.litres > 8 || soaked(w);
};
const OPEN = {
  drop: (w, p) => whole(hang(w).thing) && hang(w).thing.fixed && (flat(p.pos, hang(w).thing.pos) < UNDER || comes(w, 'drop', p)),
  lure: (w, p) => whole(hang(w).thing) && hang(w).thing.fixed && comes(w, 'lure', p),
  chain: (w, p) => shorts(w) && comes(w, 'chain', p),
  tools: (w, p) => { const { thing: b } = roles(w, 'tools').pull; return whole(b) && b.up > 0.9 && flat(b.pos, post(w).thing.pos) > 1.6 && w.events.filter(e => e.kind === 'gadget' && e.gadget === 'winch').length < 3 && comes(w, 'tools', p); }
};
// It has to be asked all the time: a lesson is lost when it could not have been finished for some seconds on end.
export function lost(w, id, p) {
  if (p.dead?.how === 'shot' || id !== 'free' && w.events.some(e => e.kind === 'shot' && e.who === p)) return 'murder'; const end = over(w); if (end) return end; if (p.dead || id === 'free' || OPEN[id](w, p)) { since.delete(w); return null; }
  if (!since.has(w)) since.set(w, w.time); return w.time - since.get(w) > PATIENCE ? 'missed' : null;
}
