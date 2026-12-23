import { makeContract, buildWorld } from '../src/sim/contract.js';
import { inspect, say } from '../src/sim/inspector.js';
import { fresh, offers, record, clauseMet, strictness, rankOf, RANKS } from '../src/play/career.js';
import { PLANS } from './reasonable.mjs';
let seed = +process.argv[2] || 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), kinds = ['drop', 'topple', 'shock', 'blast', 'blade', 'spirits', 'roll', 'burn', 'spill']; let career = fresh(seed * 31); const silent = new Map(), cases = +process.argv[3] || 6;
for (let k = 0; k < cases; k++) {
  const o = offers(career)[Math.floor(rnd() * 3)], c = makeContract(o.seed, { level: o.level }), { world: w, target: p } = buildWorld(c); let shots = 0; const used = new Set(), order = kinds.slice().sort(() => rnd() - 0.5);
  for (let i = 0; i < 500 && !p.dead && shots < 12; i++) { w.run(0.5); if (i < 12) continue; for (const n of order) { const t = PLANS[n].find(w, p); if (!t || used.has(t)) continue; used.add(t); PLANS[n].act(w, t, p); shots++; w.run(6); break; } }
  if (!p.dead) { console.log(`${k} gave up after ${shots} plans, ${Math.round(w.time)}s`); w.physics.free(); career = { ...career, done: career.done + 1 }; continue; }
  w.run(25); const result = inspect(w, p, career.past, { strictness: strictness(career) }), met = clauseMet(o, { world: w, victim: p, result }), r = record(career, o, result, { met }); career = r.career;
  console.log(`${k} ${p.dead.how} | ${result.verdict} ${result.suspicion}% | plans ${shots} holes ${result.shots} causes ${result.links} | clause ${met ? 'met' : 'no'} (${o.clause.id}) | £${r.pay} total £${career.money} ${RANKS[rankOf(career)].name} | others dead ${w.people.filter(q => q.dead && q !== p).length} | ${Math.round(w.time)}s | ${result.story.join(' ').slice(0, 170)}`); for (const e of w.chain(p.dead.event)) if (!say(e)) silent.set(e.kind, (silent.get(e.kind) ?? 0) + 1); w.physics.free();
}
console.log('SILENT ' + [...silent].map(x => x.join(':')).join(' '));
