import { hearing } from './fright.js';
import { vacant } from './nav.js';
import { sudden } from './flight.js';
import { animate, pinned } from './habits-public.js';
import { spillHand } from './uses.js';
import { FILMED, film } from './footage.js';
import { shine } from './glare.js';
import { roused } from './wind.js';
import { shed } from './bits.js';
import { choke } from './habits-backrooms.js';
import { fed } from './mishaps.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CLOSE = 3, NEAR = 5 / (CLOSE + 0.5), PASS = 1.2, BANG = 6, MINUTE = 60, SCARES = 3, CLOUD = 2, SETTLES = 6, LOOSE = new Set(['wax', 'plant', 'wood', 'stone']), OPENS = new Set(['opened', 'topple', 'fall', 'burst_open', 'gives_way']), SHAKES = new Set(['topple', 'rattle', 'dragged']);
export const byPlayer = (w, e) => !!e && w.chain(e).some(c => c.kind === 'shot' || c.kind === 'gadget');

export function upsets(w, e) {
  if (FILMED.has(e.kind)) film(w, e); if (e.kind === 'shot') nearMiss(w, e); else if (e.kind === 'startled' && e.who && !e.animal) wary(w, e.who, e);
  if (!e.thing) return; roused(e); shine(w, e); strew(w, e); empty(w, e); shake(w, e); if (e.thing.def.sneezes) pepper(w, e);
}

export function startles(w, e, p) { const head = { ...p.pos, y: p.pos.y + 1.2 }, by = passing(w, e, p.room, head); return by && dist(by, head) < PASS ? by : hearing(w, e, p.room, head) > NEAR ? e.at : null; }
export function whizzes(w, e, p) { const head = { ...p.pos, y: p.pos.y + 1.2 }, by = passing(w, e, p.room, head); return !!by && dist(by, head) < PASS; }
function nearMiss(w, e) {
  if (!e.at) return; const close = []; for (const p of w.people) { if (!p.able || !p.room) continue; const at = startles(w, e, p); if (at) close.push([p, at]); } if (!close.length) return;
  w.after(0.12, () => { for (const [p, at] of close) if (p.able && !p.fleeing) jump(w, p, at, e, p !== e.who); });
}
const slices = (w, t) => t.def.sharp && t.def.grabs && fed(w, t) && !t.broken && !t.parts.blade?.broken;
function passing(w, e, r, p) {
  const a = e.at, n = e.dir && Math.hypot(e.dir.x, e.dir.y, e.dir.z); if (!n) return null; const d = { x: e.dir.x / n, y: e.dir.y / n, z: e.dir.z / n }, back = s => ({ x: a.x - d.x * s, y: a.y - d.y * s, z: a.z - d.z * s }); if ((w.roomAt(a) ?? w.roomAt(back(0.3))) !== r) return null;
  const far = Math.min(...['x', 'y', 'z'].filter(k => Math.abs(d[k]) > 1e-6).map(k => (a[k] - (d[k] > 0 ? r.min : r.max)[k]) / d[k])); return back(clamp((a.x - p.x) * d.x + (a.y - p.y) * d.y + (a.z - p.z) * d.z, 0, Math.max(far, 0)));
}
export const SPILLS = new Set(['smoke', 'drink']);
export function jump(w, p, at, e, drops = true) { if (p.sleepwalks) return; p.reaction = { kind: 'startle', left: 1.2, at }; p.freeze = Math.max(p.freeze, 0.7); const s = w.emit('startled', { at: p.pos, who: p, cause: e }), verb = p.using?.verb, hard = sudden(e) || e.kind === 'sneeze'; if (!drops) return; if (p.using?.thing.def.climbs && !['look', 'admire'].includes(verb) && hard && flat(p.pos, at) < BANG) return p.fall(s, 3); if (verb === 'cook' && slices(w, p.using.thing) && hard && flat(p.pos, at) < BANG) return p.knock(4, w.emit('hurt', { thing: p.using.thing, at: p.pos, who: p, how: 'cut', loud: 0.6, cause: s })); if (verb === 'eat' && w.random() <= 0.85) choke(w, p, s); else if (SPILLS.has(verb)) spillHand(w, p, s); }

export const shuns = (p, t) => p.wary?.until > p.world.time && flat(t.pos, p.wary.at) < 4;
function wary(w, p, e) {
  const at = e.cause?.at ?? p.pos, from = w.chain(e)[0], past = (p.scares ?? []).filter(s => w.time - s.time <= MINUTE); p.scares = past; if (from.drew?.includes(p) || past.some(s => s.from === from)) return; past.push({ time: w.time, from }); if (past.length < SCARES || flat(at, p.pos) > 6 || p.wary?.until > w.time + MINUTE - 5) return;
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
export function sneeze(w, p, at, cause) { if (!p.able || !p.step || p.tickled > w.time) return; p.tickled = w.time + SETTLES + 2; w.after(0.5 + p.id % 4 * 0.2, () => p.able && jump(w, p, { ...at }, w.emit('sneeze', { at: p.pos, who: p, loud: 0.8, cause }))); }
function pepper(w, e) {
  const t = e.thing; t.holed ||= e.kind === 'ping' && e.cause?.kind === 'shot' && LOOSE.has(t.parts[e.part]?.material); const n = t.holed ? 1 : Object.values(t.parts).filter(q => q.broken).length, more = n > (t.shaken ?? 0); t.shaken = n; if (!more) return; const c = w.emit('dusts', { thing: t, part: t.def.sneezes, r: CLOUD, lasts: SETTLES, loud: 0.1, cause: e }), at = { ...t.pos }, until = w.time + SETTLES;
  animate(w, () => { for (const p of w.people) if (p.room === c.room && flat(p.pos, at) < CLOUD && Math.abs(p.pos.y - at.y) < 2.5) sneeze(w, p, at, c); return w.time < until; });
}
function strew(w, e) {
  const t = e.thing; if (e.kind !== 'topple' && e.kind !== 'fall' || !e.cause || !t.lit || !LOOSE.has(flame(t)?.material) || t.strewn) return; const toward = e.cause.toward; t.strewn = true;
  w.after(0.8, () => {
    t.strewn = false; if (t.gone || !t.lit || t.wet > 0.6) return; const q = t.body.rotation(), v = t.body.linvel(), up = { x: 2 * (q.x * q.y - q.w * q.z), z: 2 * (q.y * q.z + q.w * q.x) }, d = [up, toward, v].find(d => d && Math.hypot(d.x, d.z) > 0.25) ?? { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }, n = Math.hypot(d.x, d.z), x = d.x / n, z = d.z / n;
    const big = Math.max(t.half.x, t.half.z), coals = ['wood', 'stone'].includes(flame(t).material), k = coals ? 6 : 3, r = t.room, from = t.half.y * 0.6 + big * 0.5, s = w.emit('embers', { thing: t, loud: 0.3, cause: e }); if (coals) t.lit = false;
    for (let i = 0; i < k; i++) { const far = from + 0.3 + i * (coals ? 0.42 : 0.35), off = (i % 2 ? 1 : -1) * (0.1 + i * 0.07); w.embers.push({ at: { x: clamp(t.pos.x + x * far - z * off, r.min.x + 0.1, r.max.x - 0.1), y: i ? r.min.y + 0.12 : Math.max(r.min.y + 0.12, t.pos.y), z: clamp(t.pos.z + z * far + x * off, r.min.z + 0.1, r.max.z - 0.1) }, r: 0.4, heat: coals ? 220 : 190, left: coals ? 11 : 7, tiny: !coals, cause: s }); }
  });
}

function shake(w, e) {
  const t = e.thing; if (!t.def.loses) return; if (SHAKES.has(e.kind)) for (const name in t.def.loses) shed(w, t, t.parts[name], { how: 'shake', cause: e }); if (e.kind !== 'comes_off' || !e.drops.length) return;
  for (const d of e.drops) w.after(d.late, () => { const p = w.people.find(p => p.able && !p.fleeing && p.room === t.room && flat(p.pos, d.to) < 0.4); if (p) jump(w, p, d.from, e); });
  w.after(Math.max(...e.drops.map(d => d.late)), () => { if (t.gone) return; const wide = Math.max(t.half.x, t.half.z); t.scattered = { r: wide + 0.8, slip: 0.6, cause: e }; t.shards = { r: wide + 0.5, sharp: true, cause: e }; });
}

function empty(w, e) {
  const t = e.thing; if (!t.def.hides || t.emptied || !OPENS.has(e.kind) || t.def.traps && e.kind === 'opened' || t.def.drops || !byPlayer(w, e)) return; t.emptied = true;
  w.after(0.5, () => { if (t.gone || t.scattered) return; t.open = true; t.scattered = { r: 0.7 + Math.max(t.half.x, t.half.z), slip: 0.5, cause: w.emit('scatter', { thing: t, what: 'contents', loud: 0.4, cause: e }) }; });
}
