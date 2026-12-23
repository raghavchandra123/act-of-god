import { hearing } from './fright.js';
import { vacant } from './nav.js';
import { pinned } from './habits-public.js';
import { spillHand } from './uses.js';
import { FILMED, film } from './footage.js';
import { shine } from './glare.js';
import { roused } from './wind.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CLOSE = 3, NEAR = 5 / (CLOSE + 0.5), MINUTE = 60, SCARES = 3, LOOSE = new Set(['wax', 'plant', 'wood', 'stone']), OPENS = new Set(['opened', 'topple', 'fall', 'burst_open', 'gives_way']);
export const byPlayer = (w, e) => !!e && w.chain(e).some(c => c.kind === 'shot' || c.kind === 'gadget');

export function upsets(w, e) {
  if (FILMED.has(e.kind)) film(w, e); if (e.kind === 'shot') nearMiss(w, e); else if (e.kind === 'startled' && e.who && !e.animal) wary(w, e.who, e);
  if (!e.thing) return; roused(e); shine(w, e); strew(w, e); empty(w, e);
}

function nearMiss(w, e) {
  if (!e.at) return; const close = w.people.filter(p => p.able && p.room && hearing(w, e, p.room, { ...p.pos, y: p.pos.y + 1.2 }) > NEAR); if (!close.length) return;
  w.after(0.12, () => { for (const p of close) if (p.able && !p.fleeing) { p.reaction = { kind: 'startle', left: 1.2, at: e.at }; p.freeze = Math.max(p.freeze, 0.7); const s = w.emit('startled', { at: p.pos, who: p, cause: e }); if (['smoke', 'drink'].includes(p.using?.verb) && p !== e.who) spillHand(w, p, s); } });
}

export const shuns = (p, t) => p.wary?.until > p.world.time && flat(t.pos, p.wary.at) < 4;
function wary(w, p, e) {
  const at = e.cause?.at ?? p.pos, from = w.chain(e)[0], past = (p.scares ?? []).filter(s => w.time - s.time <= MINUTE); p.scares = past; if (past.some(s => s.from === from)) return; past.push({ time: w.time, from }); if (past.length < SCARES || flat(at, p.pos) > 6 || p.wary?.until > w.time + MINUTE - 5) return;
  w.after(1.1, () => {
    if (!p.able || p.fleeing || p.onStairs || pinned(p)) return; const r = p.room, spot = away(w, p, at); if (!spot) return; p.wary = { at: { ...at }, until: w.time + MINUTE };
    const m = w.emit('wary', { at: p.pos, room: r, who: p, loud: 0.1, cause: e }); if (p.goTo(spot, { why: m, then: () => { p.idle = 5; } })) p.bring(m, w.roomAt(spot));
  });
}
function away(w, p, at) {
  const r = p.room, spots = [4, 6, 8].flatMap(d => [...Array(12).keys()].map(i => ({ x: p.pos.x + Math.sin(i * Math.PI / 6) * d, y: r.min.y, z: p.pos.z + Math.cos(i * Math.PI / 6) * d }))).filter(q => q.x > r.min.x + 0.5 && q.x < r.max.x - 0.5 && q.z > r.min.z + 0.5 && q.z < r.max.z - 0.5 && flat(q, at) > 4 && vacant(w, r, q));
  if (spots.length) return spots.sort((a, b) => flat(b, at) - flat(b, p.pos) * 0.5 - flat(a, at) + flat(a, p.pos) * 0.5)[0];
  const next = w.links.filter(l => l.open && (l.a === r || l.b === r)).map(l => (l.a === r ? l.b : l.a)).filter(o => !p.allowed || p.allowed.has(o.id)).sort((a, b) => a.id < b.id ? -1 : 1)[0]; return next ? { x: (next.min.x + next.max.x) / 2, y: next.min.y, z: (next.min.z + next.max.z) / 2 } : null;
}

const flame = t => Object.values(t.parts).find(p => p.role === 'flame');
function strew(w, e) {
  const t = e.thing; if (e.kind !== 'topple' && e.kind !== 'fall' || !e.cause || !t.lit || !LOOSE.has(flame(t)?.material) || t.strewn) return; const toward = e.cause.toward; t.strewn = true;
  w.after(0.8, () => {
    t.strewn = false; if (t.gone || !t.lit || t.wet > 0.6) return; const q = t.body.rotation(), v = t.body.linvel(), up = { x: 2 * (q.x * q.y - q.w * q.z), z: 2 * (q.y * q.z + q.w * q.x) }, d = [up, toward, v].find(d => d && Math.hypot(d.x, d.z) > 0.25) ?? { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }, n = Math.hypot(d.x, d.z), x = d.x / n, z = d.z / n;
    const big = Math.max(t.half.x, t.half.z), coals = ['wood', 'stone'].includes(flame(t).material), k = coals ? 6 : 3, r = t.room, from = t.half.y * 0.6 + big * 0.5, s = w.emit('embers', { thing: t, loud: 0.3, cause: e }); if (coals) t.lit = false;
    for (let i = 0; i < k; i++) { const far = from + 0.3 + i * (coals ? 0.42 : 0.35), off = (i % 2 ? 1 : -1) * (0.1 + i * 0.07); w.embers.push({ at: { x: clamp(t.pos.x + x * far - z * off, r.min.x + 0.1, r.max.x - 0.1), y: i ? r.min.y + 0.12 : Math.max(r.min.y + 0.12, t.pos.y), z: clamp(t.pos.z + z * far + x * off, r.min.z + 0.1, r.max.z - 0.1) }, r: 0.4, heat: coals ? 220 : 190, left: coals ? 11 : 7, cause: s }); }
  });
}

function empty(w, e) {
  const t = e.thing; if (!t.def.hides || t.emptied || !OPENS.has(e.kind) || t.def.traps && e.kind === 'opened' || t.def.drops || !byPlayer(w, e)) return; t.emptied = true;
  w.after(0.5, () => { if (t.gone || t.scattered) return; t.open = true; t.scattered = { r: 0.7 + Math.max(t.half.x, t.half.z), slip: 0.5, cause: w.emit('scatter', { thing: t, what: 'contents', loud: 0.4, cause: e }) }; });
}
