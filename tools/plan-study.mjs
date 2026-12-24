import { makeContract, buildWorld } from '../src/sim/contract.js';
import { covers, gap } from '../src/sim/dangers.js';
import { drawn } from '../src/sim/lure.js';
import { Aimer, RELOAD, busy, hits, shootable, temper, yellow } from './aimer.mjs';

const LIMIT = 90, STEP = 0.1, SHOWN = 0.2, LOOK = 0.5, WAYS = ['lure', 'wait', 'now'];
const aim = (w, d) => { const { pos: p, half: h } = d.thing; for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) { const s = hits(w, { x: p.x + h.x * a, y: p.y + h.y * b, z: p.z }); if (s?.thing === d.thing) return s; } return null; };

function play(seed, how) {
  const { world: w, target: t } = buildWorld(makeContract(seed * 7919, { level: 1 })), guests = w.people.length; w.run(4); const start = w.time, eyes = new Aimer(w, t), spent = new Set(), since = () => +(w.time - start).toFixed(1); let shown = start, look = start, next = start, going = null, shots = 0, lures = 0, held = 0, hot = [], first = null;
  const fire = d => { const s = aim(w, d); if (!s) return; spent.add(d.thing); w.shoot(d.thing, d.part, s.dir, null, s.at); next = w.time + RELOAD; shots++; going = null; }, wall = s => { w.emit('shot', { at: s.at, part: 'wall', loud: 0.45, dir: s.dir }); next = w.time + RELOAD; shots++; };
  const others = d => { const s = aim(w, d), says = s && drawn(w, s.at, { thing: d.thing, part: d.part, dir: s.dir }); return !!says?.to && says.who !== t && covers(d, says.to); }, fresh = d => d.part && !spent.has(d.thing);
  while (w.time - start < LIMIT && !t.dead) {
    w.run(STEP); if (w.time >= shown) { shown = w.time + SHOWN; hot = yellow(w, eyes.look(), t).filter(fresh); if (hot.length) first ??= since(); } if (w.time < next || !t.able || !t.room) continue;
    if (how === 'now') { if (w.time < look) continue; const d = eyes.list.filter(d => fresh(d) && !d.verbs && gap(d, t.pos) < 4 && shootable(w, d)).sort((a, b) => gap(a, t.pos) - gap(b, t.pos))[0]; if (d) { fire(d); look = w.time + 3; } continue; }
    const d = hot.find(d => shootable(w, d) && !(how === 'lure' && others(d))); if (d) { fire(d); hot = []; continue; } if (hot.length) { held++; continue; } if (how === 'wait') continue;
    if (going) { if (going.again && w.time >= going.time + 1) { going.again = false; if (drawn(w, going.at, { dir: going.dir })?.who === t) { wall(going); going.time = w.time; } } if (w.time < going.time + 1.2 || t.lure) continue; going = null; }
    if (w.time < look || busy(w, t)) continue; look = w.time + LOOK; const { shot } = eyes.find({ skip: d => !fresh(d) }); if (shot) { wall(shot); lures++; going = { ...shot, time: w.time, again: shot.says.shots === 2 }; }
  }
  w.run(1.5); const lost = w.people.filter(p => p !== t && p.dead).map(p => `${p.dead.how} ${p.dead.event.thing?.type ?? '-'}`), killed = !!t.dead && w.web(t.dead.event).some(e => e.kind === 'shot'); w.physics.free();
  return { seed, how, killed, died: t.dead?.how ?? null, by: t.dead?.event.thing?.type ?? null, after: t.dead ? +(t.dead.time - start).toFixed(1) : null, first, shots, lures, held, others: lost.length, lost, guests, temper: temper(t) };
}

const [from = 1, to = 40] = (process.argv[2] ?? '').split('-').filter(Boolean).map(Number), all = []; for (let seed = from; seed <= to; seed++) for (const how of WAYS) { const r = play(seed, how); all.push(r); console.log(JSON.stringify(r)); }
for (const how of WAYS) { const m = all.filter(r => r.how === how), sum = f => m.reduce((n, r) => n + f(r), 0); console.log(`${how}: ${sum(r => +r.killed)} of ${m.length} killed within ${LIMIT} s, ${(sum(r => r.shots) / m.length).toFixed(1)} shots each, ${sum(r => r.others)} others dead in ${sum(r => +!!r.others)} evenings`); }
