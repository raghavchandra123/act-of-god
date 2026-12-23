import { makeContract, buildWorld } from '../src/sim/contract.js';
import { FLUIDS } from '../src/sim/materials.js';
const RIFLE = { x: 0, y: 11.5, z: 103 }, S = t => ({ x: t.pos.x - RIFLE.x || 0.01, y: t.pos.y - RIFLE.y, z: t.pos.z - RIFLE.z }), H = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const side = (t, p) => Math.hypot(Math.max(Math.abs(p.x - t.pos.x) - t.half.x, 0), Math.max(Math.abs(p.z - t.pos.z) - t.half.z, 0)), parts = (t, role) => Object.values(t.parts).filter(p => p.role === role && !p.broken), all = (w, t, role, d) => parts(t, role).forEach(p => w.shoot(t, p.name, d));
const near = (w, p, r, ok) => [...w.things.values()].filter(t => !t.gone && t.room === p.room && side(t, p.pos) < r && ok(t));
const ahead = (p, a) => { const n = p.path[0], dx = n.x - p.pos.x, dz = n.z - p.pos.z, L = dx * dx + dz * dz || 1, k = Math.min(1, Math.max(0, ((a.x - p.pos.x) * dx + (a.z - p.pos.z) * dz) / L)); return k < 0.15 ? 9 : Math.hypot(p.pos.x + dx * k - a.x, p.pos.z + dz * k - a.z); };
export const PLANS = {
  drop: { find: (w, p) => near(w, p, 0.35, t => t.fixed && t.pos.y - t.half.y > p.pos.y + 1.6 && t.def.mass > 8 && parts(t, 'support').length)[0], act: (w, t, p) => all(w, t, 'support', S(t)), good: ['hit'] },
  topple: { find: (w, p) => near(w, p, 1.3, t => !t.fixed && t.half.y > 0.7 && t.def.mass > 25 && t.pos.y - t.half.y < p.pos.y + 0.3 && parts(t, 'support').length)[0], act: (w, t, p) => { const s = parts(t, 'support'); w.shoot(t, (s.find(q => q.name.startsWith(p.pos.x < t.pos.x ? 'left' : 'right')) ?? s[0]).name, S(t)); }, good: ['hit'] },
  roll: { find: (w, p) => near(w, p, 3, t => t.def.rolls && t.def.mass > 50 && parts(t, 'brake').length && side(t, p.pos) > 0.3)[0], act: (w, t, p) => w.shoot(t, parts(t, 'brake')[0].name, S(t)), good: ['hit', 'reacted'] },
  shock: { find: (w, p) => near(w, p, 1.6, t => t.def.power && (parts(t, 'cable').length || parts(t, 'light').length) && w.powered(t) && t.pos.y - t.half.y < p.pos.y + 0.3)[0], act: (w, t, p) => { w.pour('champagne', 9, { x: (t.pos.x + p.pos.x) / 2, y: p.pos.y, z: (t.pos.z + p.pos.z) / 2 }, 15, w.emit('shot', { at: t.pos }), p.room); w.shoot(t, (parts(t, 'cable')[0] ?? parts(t, 'light')[0]).name, S(t)); }, good: ['hit'] },
  blast: { find: (w, p) => near(w, p, 2.2, t => parts(t, 'pressure').length && t.def.launches === 'itself')[0], act: (w, t, p) => w.shoot(t, parts(t, 'pressure')[0].name, S(t)), good: ['hit', 'reacted'] },
  blade: { find: (w, p) => near(w, p, 2, t => t.def.sharp && parts(t, 'blade').length && Math.abs(t.pos.y - p.pos.y - 1) < 1.6)[0], act: (w, t, p) => w.shoot(t, parts(t, 'blade')[0].name, S(t)), good: ['hit'] },
  burn: { find: (w, p) => near(w, p, 1.5, t => t.lit && parts(t, 'flame').some(q => ['wax', 'plant', 'wood', 'stone'].includes(q.material)))[0], act: (w, t, p) => { w.shoot(t, parts(t, 'flame')[0].name, S(t)); }, good: ['hit', 'reacted'] },
  spirits: { find: (w, p) => near(w, p, 1.6, t => t.def.holds && ['spirits', 'fuel'].includes(t.def.holds.fluid) && t.litres > 0.2)[0], act: (w, t, p) => { w.shoot(t, (parts(t, 'vessel')[0] ?? parts(t, 'valve')[0] ?? t.def.parts[0]).name, S(t)); w.after(1, () => w.embers.push({ at: { ...t.pos, y: p.pos.y + 0.1 }, r: 0.8, heat: 200, left: 3, cause: w.emit('shot', { at: t.pos }) })); }, good: ['hit', 'reacted'] },
  spill: { find: (w, p) => p.path.length && near(w, p, 2.5, t => ahead(p, t.pos) < 0.9 && t.def.holds && !t.fluid.airborne && FLUIDS[t.def.holds.fluid].slip >= 0.5 && parts(t, 'vessel').length)[0], act: (w, t, p) => w.shoot(t, parts(t, 'vessel')[0].name, S(t)), good: ['hit', 'slipped', 'reacted'] },
  lure: { find: (w, p) => p.path.length === 0 && [...w.things.values()].find(t => !t.gone && t.room === p.room && H(t.pos, p.pos) > 3 && H(t.pos, p.pos) < 9 && parts(t, 'chime').length), act: (w, t) => w.shoot(t, parts(t, 'chime')[0].name, S(t)), good: ['someone came'] },
  scare: { find: (w, p) => near(w, p, 5, t => t.def.startling)[0], act: (w, t, p) => w.shoot(t, t.def.parts[0].name, S(t)), good: ['reacted', 'hit'] },
  darkness: { find: (w, p) => near(w, p, 8, t => w.powered(t) && parts(t, 'light').length)[0], act: (w, t, p) => all(w, t, 'light', S(t)), good: ['someone came'] }
};
if (globalThis.process?.argv[1]?.endsWith('reasonable.mjs')) {
  const [seeds, per, only] = [process.argv[2].split(',').map(Number), +process.argv[3], process.argv[4]?.split(',').filter(Boolean) ?? []], out = {};
  for (const seed of seeds) for (const [name, plan] of Object.entries(PLANS).filter(([n]) => !only.length || only.includes(n))) for (let k = 0; k < per; k++) {
    const { world: w, target: p } = buildWorld(makeContract(seed + k * 7919)); let t = null; for (let i = 0; i < 180 && !t; i++) { w.run(0.5); t = plan.find(w, p); } const o = (out[name] ??= { tried: 0, worked: 0, killed: 0, fails: {}, lost: {} }); if (!t) { w.physics.free(); continue; }
    const mark = w.events.length; plan.act(w, t, p); w.run(name === 'lure' || name === 'darkness' ? 14 : 7); const now = w.events.slice(mark), mine = e => w.chain(e).some(c => c.kind === 'shot'), got = new Set(); if (p.dead) { got.add('hit'); o.killed++; }
    for (const e of now) { if (e.who === p && mine(e)) { if (['hurt', 'burnt_hand', 'thud'].includes(e.kind)) got.add('hit'); if (e.kind === 'slipped') got.add('slipped'); if (['flees', 'investigates', 'startled'].includes(e.kind)) got.add('reacted'); } if (['investigates', 'uses'].includes(e.kind) && mine(e)) got.add('someone came'); if (e.kind === 'repaired') got.add('someone came'); }
    if (w.crowd.jobs.some(j => j.who)) got.add('someone came'); o.tried++; if (plan.good.some(g => got.has(g))) o.worked++; else { o.fails[t.type] = (o.fails[t.type] ?? 0) + 1; (o.lost[t.type] ??= []).push(seed + k * 7919); } w.physics.free();
  }
  console.log(JSON.stringify(out));
}
