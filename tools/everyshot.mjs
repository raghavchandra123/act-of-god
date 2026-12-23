import { makeContract, buildWorld } from '../src/sim/contract.js';
import { inspect } from '../src/sim/inspector.js';
const seed = +process.argv[2], at = +process.argv[3] || 25, share = +process.argv[4] || 1, open = () => { const b = buildWorld(makeContract(seed)); b.world.run(at); return b; }, base = open(), jobs = [];
for (const t of base.world.things.values()) for (const p of t.def.parts) if (!t.gone && t.room && base.target.room && Math.abs(t.pos.x - base.target.pos.x) < 14) jobs.push([t.id, p.name, t.type]);
const out = { seed, room: base.target.room?.id, tried: 0, target: 0, anyone: 0, quiet: 0, links: {}, best: [] }; base.world.physics.free(); const start = Date.now();
for (let i = 0; i < jobs.length; i += share) {
  if (Date.now() - start > 50000) break; const [id, part] = jobs[i], { world: w, target: p } = open(), t = w.things.get(id); if (!t) { w.physics.free(); continue; } const n = w.events.length; w.shoot(t, part, { x: 0.2 * (p.pos.x > t.pos.x ? 1 : -1), y: 0, z: -1 }); w.run(14); out.tried++; if (w.people.some(q => q.dead)) out.anyone++; if (w.events.length - n < 3) { out.quiet++; (out.dull ??= []).push(`${t.type}.${part}`); }
  if (p.dead && w.chain(p.dead.event).some(e => e.kind === 'shot')) { out.target++; const r = inspect(w, p, []); out.links[r.links] = (out.links[r.links] ?? 0) + 1; out.best.push([r.links, r.pay, r.verdict, r.story.join(' ')]); } w.physics.free();
}
out.best.sort((a, b) => b[0] - a[0] || b[1] - a[1]); out.best = out.best.slice(0, 3); console.log(JSON.stringify(out));
