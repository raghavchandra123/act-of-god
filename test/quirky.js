import { makeContract, buildWorld } from '../src/sim/contract.js';
import { drawn } from '../src/sim/lure.js';
import { fire } from '../src/sim/gadgets.js';
import { barred } from '../src/sim/mishaps.js';
import { pinned } from '../src/sim/habits-public.js';
import { route, vacant } from '../src/sim/nav.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), DOWN = { x: 0, y: -1, z: -0.2 }, calm = p => p.role === 'guest' && (p.traits.nervous ?? 0.3) <= 0.7 && (p.traits.curious ?? 0.4) >= 0.25;
export const QUIRKS = {
  nosy: [26, 30, 38, 44, 51, 55, 63, 64, 75, 82, 95, 98, 100, 116, 120, 125, 151, 156, 157, 159, 165, 169, 175, 297],
  jumpy: [7, 10, 49, 50, 58, 66, 67, 70, 72, 78, 86, 109], stolid: [17, 18, 20, 21, 23, 24, 47, 57, 61, 74, 76, 79]
};
export const kept = p => (!p.able ? 'down' : p.fleeing ? 'fleeing' : pinned(p) ? 'trapped' : p.job ? 'at a job' : p.aboard || p.using?.thing.ride ? 'aboard' : p.onStairs ? 'on the stairs' : p.goal?.why ? `on an errand: ${p.goal.why.kind}` : null);

// One noise in the target's room, three to eight metres away, with somebody calm at least two metres nearer to it than the target.
export function heard(id, seed, noise) {
  const { world: w, target: t, contract } = buildWorld(makeContract(seed, { level: 1 })); if (!(contract ?? makeContract(seed, { level: 1 })).evening.quirks.some(q => q.id === id)) throw new Error(`the target of ${seed} is not ${id}`); w.run(12 + (seed % 5) * 6); let at = null, other = null;
  for (let k = 0; k < 240 && !at; k++) {
    w.run(0.5); if (kept(t) || !t.room || barred(w, t).has(t.room)) continue; const r = t.room, spots = [...Array(64).keys()].map(i => ({ x: t.pos.x + Math.sin(i * 2.4) * (3 + i / 13), y: r.min.y + 0.05, z: t.pos.z + Math.cos(i * 2.4) * (3 + i / 13) })).filter(q => w.roomAt(q) === r && vacant(w, r, q) && route(w, t.pos, r, q, r));
    for (const q of spots) { const p = w.people.find(p => p !== t && calm(p) && p.room === r && !kept(p) && !p.using && flat(p.pos, q) < flat(t.pos, q) - 2); if (p) { at = q; other = p; break; } } if (at || k < 120 || !spots.length) continue;
    const q = spots[0], p = w.people.find(p => p !== t && calm(p) && !kept(p)), by = p && [...Array(16).keys()].map(i => ({ x: q.x + Math.sin(i * Math.PI / 8) * 1.4, y: r.min.y, z: q.z + Math.cos(i * Math.PI / 8) * 1.4 })).find(b => w.roomAt({ ...b, y: b.y + 0.05 }) === r && vacant(w, r, b) && flat(b, t.pos) > 1 && flat(b, q) < flat(t.pos, q) - 1.5); if (!by) continue;
    p.leave(); Object.assign(p, { pos: by, room: r, stair: null, idle: 9 }); w.run(0.1); if (!kept(t)) { at = q; other = p; }
  }
  const out = { seed, name: t.name, far: at && +flat(t.pos, at).toFixed(1), other: at && `${other.name} ${flat(other.pos, at).toFixed(1)}`, doing: t.using ? `${t.using.verb} ${t.using.thing.type}` : t.path.length ? 'walking' : 'standing' }; if (!at) { w.physics.free(); return { ...out, never: true }; }
  const says = drawn(w, at, noise === 'whistle' ? { gadget: 'whistler' } : { dir: DOWN }), all = [says, ...(says?.also ?? [])].filter(a => a?.who), mine = all.find(a => a.who === t), n = w.events.length, from = { ...t.pos }; if (noise === 'whistle') fire(w, 'whistler', { at }); else w.emit('shot', { at, part: 'ground', dir: DOWN, loud: 0.45 });
  let came = null, off = null, far = 0; for (let i = 0; i < 120 && came === null && !t.dead; i++) { w.run(0.1); far = Math.max(far, flat(t.pos, at)); if (t.lure?.phase === 'look') { came = i / 10; off = mine?.to ? +flat(t.pos, mine.to).toFixed(2) : null; } }
  const drew = w.events.slice(n).filter(e => e.kind === 'lured' && (e.who === t || e.mood !== 'afraid') && w.chain(e)[0] === w.events[n]).map(e => e.who); w.physics.free();
  return { ...out, first: says?.who === t, marked: !!mine, mood: mine?.mood, shots: mine?.shots ?? 1, place: !!mine?.to, came, off, lured: drew.includes(t), others: drew.filter(p => p !== t).length, moved: +flat(t.pos, from).toFixed(1), away: +(far - out.far).toFixed(1), says: all.map(a => `${a.who.name} ${a.mood}`).join(', '), after: kept(t) };
}
