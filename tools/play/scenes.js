import { spot, click } from './player.js';
import { PLANS } from '../reasonable.mjs';

const W = 480, H = 330, game = () => window.game;
const tick = (s, dt = 1 / 30) => { for (let i = 0; i < Math.round(s / dt); i++) game().tick(dt); };
const CHOICE = { drop: ['support'], topple: ['support'], roll: ['brake'], shock: ['cable', 'light'], blast: ['pressure'], blade: ['blade'], burn: ['flame'], spirits: ['vessel', 'valve'], spill: ['vessel'], lure: ['chime'], scare: ['chime', 'body', 'support', 'burst'], darkness: ['light'] };

export function sniped(thing, part) { const g = game(), v = g.view; for (const x of [v.wantX, -18, 14, -32, 32, 0]) { v.wantX = v.x = x; tick(0.04); const p = spot(thing, part); if (!p) continue; v.aimAt(p, 7); v.steady = 0; tick(1 / 30); v.aimAt(p, 7); v.camera.updateMatrixWorld(); const n = g.session.world.events.length; g.session.reload = 0; click(); return g.session.world.events.slice(n).map(e => e.kind); } return null; }

export async function play(name, seed, tries = 4) {
  const { offers } = await import('/src/play/career.js'), g = game(), plan = PLANS[name]; let s, t, k;
  for (k = 0; k < tries && !t; k++) { g.hunt({ ...offers(g.career)[0], seed: seed + k * 7919 }, ['winch', 'whistler', 'thumb'], true); s = g.session; for (let i = 0; i < 160 && !t; i++) { s.world.run(0.5); s.cursor = s.world.events.length; t = plan.find(s.world, s.target); } }
  if (!t) return { name, found: false }; const p = s.target, parts = Object.values(t.parts).filter(q => CHOICE[name].includes(q.role) && !q.broken); g.held.add('ShiftLeft'); const got = []; for (const q of name === 'drop' || name === 'darkness' ? parts : parts.slice(0, 1)) got.push(sniped(t, q.name)); g.held.clear();
  const mid = () => ({ x: (p.pos.x * 2 + t.pos.x) / 3, y: p.pos.y + 1, z: (p.pos.z * 2 + t.pos.z) / 3 }), frames = []; const x = s.vantage(p); if (x !== null) g.view.wantX = g.view.x = x;
  for (const wait of [0.35, 0.5, 1.2, 4]) { tick(wait); g.view.aimAt(mid(), 7); tick(1 / 30); const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); g.tick(1 / 60); const D = g.renderer.domElement, ch = D.height * 0.74, cw = ch * W / H; c.getContext('2d').drawImage(D, (D.width - cw) / 2, D.height * 0.13, cw, ch, 0, 0, W, H); frames.push(c); }
  return { name, seed: s.contract.seed, thing: t.type, room: t.room.id, shot: got, dead: p.dead?.how ?? null, state: p.state, lines: s.lines.map(l => l.text), frames };
}

const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), all = w => [...w.things.values()].filter(t => !t.gone), ahead = (p, k = 1.6) => { const n = p.path[0] ?? p.pos, d = Math.max(0.01, D2(n, p.pos)), m = Math.min(k, d); return { x: p.pos.x + (n.x - p.pos.x) / d * m, y: p.pos.y + 0.02, z: p.pos.z + (n.z - p.pos.z) / d * m }; };
const same = (w, p, r, ok) => all(w).filter(t => t.room === p.room && D2(t.pos, p.pos) < r && ok(t)).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos))[0];
export const TOOLS = {
  winch: (w, p) => { const t = same(w, p, 7, t => !t.fixed && t.half.y > 0.6 && t.def.mass > 45 && t.def.mass < 500 && D2(t.pos, p.pos) > 2 && t !== p.using?.thing); return t && [t, { ...p.pos, y: p.pos.y + 1.1 }]; },
  whistler: (w, p) => p.room && !p.room.outdoors && [{ x: p.pos.x + (p.pos.x > (p.room.min.x + p.room.max.x) / 2 ? -4 : 4), y: p.room.min.y + 0.02, z: Math.max(p.pos.z, -4) }],
  thumb: (w, p) => { const t = same(w, p, 5, t => ['speaker_stack', 'jukebox', 'treadmill', 'telephone', 'ceiling_fan', 'gramophone', 'lift', 'fire_alarm', 'confetti_cannon', 'snow_cannon', 'chocolate_fountain', 'stand_mixer', 'television'].includes(t.type)); return t && [t]; },
  frost: (w, p) => p.path.length > 0 && p.speed > 0.5 && [ahead(p)], slick: (w, p) => p.path.length > 0 && p.speed > 0.5 && [ahead(p)],
  match: (w, p) => { const t = same(w, p, 2.2, t => ['long_curtains', 'christmas_tree', 'gift_pile', 'stage_curtain', 'bookcase', 'four_poster_bed', 'armchair', 'dining_table'].includes(t.type)); return t && [t]; },
  gust: (w, p) => !!p.room && w.time > 30 && [{ ...p.pos, y: p.pos.y + 1 }], page: (w, p) => !!p.room && [{ x: 3, y: 0.02, z: -3 }], thunder: w => w.time > 20 && [{ x: -10, y: 0, z: 12 }]
};
export async function use(name, seed, tries = 4) {
  const { offers } = await import('/src/play/career.js'), g = game(), click1 = at => { const v = g.view; if (at.type) return sniped(at, at.def.parts.find(q => spot(at, q.name))?.name); for (const x of [v.wantX, -18, 14, -32, 32]) { v.wantX = v.x = x; tick(0.03); v.aimAt(at, 7); v.steady = 0; tick(1 / 30); v.aimAt(at, 7); const h = g.session.aim.cast(undefined, undefined, true); if (h && D2(h.at, at) < 1.2) break; } g.session.reload = 0; const n = g.session.world.events.length; click(); return g.session.world.events.slice(n).map(e => e.kind); }; let s, goal, k; const why = [];
  for (k = 0; k < tries && !goal; k++) { g.hunt({ ...offers(g.career)[0], seed: seed + k * 7919 }, [name], true); s = g.session; for (let i = 0; i < 240 && !goal; i++) { s.world.run(0.25); s.cursor = s.world.events.length; goal = TOOLS[name](s.world, s.target); } } if (!goal) return { name, found: false };
  s.on((kind, d) => kind === 'refused' && why.push(d.why)); const p = s.target, n = s.world.events.length; s.pick(0); s.mode = 'still'; const got = goal.map(at => { const r = click1(at); if (goal.length > 1) s.mode = 'still'; return r; }); s.mode = 'live'; const x = s.vantage(p); if (x !== null) g.view.wantX = g.view.x = x; const frames = [];
  for (const wait of [0.12, 0.7, 1.4, 4]) { tick(wait); g.view.aimAt({ ...p.pos, y: p.pos.y + 1 }, 6); tick(1 / 30); const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); g.tick(1 / 60); const D = g.renderer.domElement, ch = D.height * 0.74, cw = ch * W / H; c.getContext('2d').drawImage(D, (D.width - cw) / 2, D.height * 0.13, cw, ch, 0, 0, W, H); frames.push(c); }
  return { name, seed: s.contract.seed, on: goal[0].type ?? p.room?.id, got, why, left: s.kit[0].left, dead: p.dead?.how ?? null, state: p.state, after: [...new Set(s.world.events.slice(n).filter(e => s.mine(e)).map(e => e.kind))].join(' '), frames };
}

export async function sheet(jobs) {
  const g = game(); g.headless = true; g.manual = true; const out = document.createElement('div'); out.style.cssText = 'position:fixed;inset:0;z-index:99;background:#111;display:grid;grid-template-columns:repeat(4,1fr);align-content:start'; const report = [];
  for (const [name, seed] of jobs) { let r; try { r = await (PLANS[name] ? play : use)(name, seed); } catch (e) { r = { name, error: e.stack.slice(0, 500) }; } for (const c of r.frames ?? []) { c.style.cssText = 'position:static;width:100%;height:auto;display:block'; out.append(c); } delete r.frames; report.push(r); } document.body.append(out); return report.map(r => JSON.stringify(r)).join('\n');
}
