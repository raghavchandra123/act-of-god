import { dangers, gap, ready } from '../src/sim/dangers.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { fire, check } from '../src/sim/gadgets.js';
import { does, lit } from '../src/play/plan.js';
import { aimAt } from './spots.js';

const TICK = 0.1, REACTS = 0.25, id = d => `${d.thing.id} ${d.part}`;
export const night = i => ({ seed: 224529 + i * 7919, level: 1 + (i % 6) });
const open = n => { const b = buildWorld(makeContract(n.seed, { level: n.level })); b.world.run(4); return { w: b.world, p: b.target }; };
const go = (w, ticks) => { for (let i = 0; i < ticks; i++) w.run(TICK); };
export const golden = (w, p, tool) => lit(dangers(w), p).filter(d => d.thing && d.part && does(w, d, tool));

export function pull(w, tool, t, part, at = null) {
  if (!tool) { w.shoot(t, part, aimAt(t), null, at); return true; }
  const hit = { thing: t, part, at: at ?? { ...t.pos }, dir: aimAt(t) }; return check(w, tool, hit).ok && fire(w, tool, hit).ok;
}
const ends = (w, p, secs) => { const from = w.time; while (!p.dead && w.time - from < secs) w.run(TICK); return p.dead ? { how: p.dead.how, after: +(w.time - from).toFixed(1) } : null; };

export function moments(n, secs, tool = null, most = 12) {
  const { w, p } = open(n), on = new Map(), all = []; for (let k = 0; k < secs / TICK && !p.dead; k++) { const now = new Map(golden(w, p, tool).map(d => [id(d), d])); for (const [key, m] of on) if (!now.has(key)) { m.to = k; on.delete(key); } for (const [key, d] of now) if (!on.has(key)) { const m = { key, from: k, to: null, kind: d.kind, thing: d.thing.type, part: d.part, verb: d.verbs?.[0] ?? null, wait: d.wait }; on.set(key, m); all.push(m); } w.run(TICK); }
  const last = secs / TICK; w.physics.free(); const seen = new Map(), picked = all.filter(m => { const k = seen.get(m.key) ?? 0; seen.set(m.key, k + 1); return k < 2; }).slice(0, most);
  return { all: all.length, short: all.filter(m => (m.to ?? last) - m.from < REACTS / TICK).length, shots: picked.map(m => { const long = (m.to ?? last) - m.from, at = m.from + Math.min(Math.round(REACTS / TICK), Math.floor(long / 2)), { w, p } = open(n); go(w, at); const d = golden(w, p, tool).find(d => id(d) === m.key), state = p.using ? `uses ${p.using.thing.type}` : p.path.length ? 'walks' : p.down > 0 ? 'lies' : 'stands', ok = d && pull(w, tool, d.thing, d.part, d.aim ?? null), end = ok ? ends(w, p, d.wait + 4) : null, row = { ...m, at: at * TICK + 4, long: long * TICK, state, dead: end?.how ?? null, after: end?.after, down: p.down > 0, tool }; w.physics.free(); return row; }) };
}

const reason = (d, off) => `${d.kind}${d.verbs ? ' for ' + d.verbs.join('/') : ''}${d.live ? '' : ' not live'}${d.mild ? ' mild' : ''}${d.walks ? ' walkers' : ''}${d.live && !ready(d) ? ' not ready' : ''}${off === null ? '' : off > 0 ? ` ${off.toFixed(1)} m beside` : ' inside'} wait ${d.wait.toFixed(1)}`;
export function deaths(n, times, tool = null, far = 5) {
  const rows = []; for (const at of times) {
    const first = open(n); go(first.w, Math.round(at / TICK)); if (first.p.dead) { first.w.physics.free(); continue; } const { w: a, p: q } = first, list = dangers(a), gold = new Set(golden(a, q, tool).map(id)), why = Object.groupBy(list.filter(d => d.thing && d.part), id), near = [...a.things.values()].filter(t => !t.gone && !t.carrier && t.gap({ x: q.pos.x, y: q.pos.y + 1, z: q.pos.z }) < far && (t.room === q.room || t.room.outdoors && q.room.outdoors || t === q.using?.thing)).flatMap(t => Object.values(t.parts).filter(x => !x.broken).map(x => [t.id, x.name])), spot = { ...q.pos }, walks = q.path.length > 0; a.physics.free();
    for (const [tid, part] of near) { const { w, p } = open(n); go(w, Math.round(at / TICK)); const t = w.things.get(tid), base = w.time; if (!t || !pull(w, tool, t, part)) { w.physics.free(); continue; } const end = ends(w, p, 5); if (end) rows.push({ why: (why[`${tid} ${part}`] ?? []).map(d => reason(d, d.verbs ? null : gap(d, spot))).join(' + ') || 'no mark', at, thing: t.type, part, how: end.how, after: end.after, gold: gold.has(`${tid} ${part}`), uses: p.using?.thing?.type ?? (walks ? 'walks' : null), base }); w.physics.free(); }
    rows.tried = (rows.tried ?? 0) + near.length;
  } return rows;
}
