import * as THREE from 'three';
import panes from '../world/panes.json' with { type: 'json' };
import { arrives, covers, dangers, catches, elsewhere, gap, picks, ready, shares } from '../sim/dangers.js';
import { drawn, MOVERS } from '../sim/lure.js';
import { haven } from '../sim/flight.js';
import { grievance } from '../sim/quarrel.js';
import { panics } from '../sim/panic.js';
import { clauseThings } from './clauses.js';
import { check } from '../sim/gadgets.js';
import { Glow } from './glow.js';
import { Signs } from './signs.js';
import { ICONS, Sprites, Rings, paint } from './marks.js';
import { clause } from './short.js';

export { ICONS, ready, elsewhere };
export const MOST = 7, MARKED = 6, HALF = 450, TOP = HALF - 60, STRIP = 122;
const DOES = { sip: ['drink'], eat: ['eat', 'cook', 'feed', 'smell'], sit: ['sit', 'read', 'guard'], sleep: ['sleep'], bath: ['bathe', 'wash', 'relax', 'chill', 'warm', 'shave', 'spray'], look: ['admire', 'look', 'fear', 'consult', 'pose', 'fish', 'hide'], hand: ['repair', 'clean', 'lean', 'use', 'carry', 'light', 'open', 'decorate', 'water', 'exercise', 'pet', 'volunteer', 'gamble', 'deliver', 'shine', 'jiggle', 'shoot', 'blow'], music: ['dance', 'play', 'listen'], smoke: ['smoke'], ride: ['ride', 'ski', 'skate', 'curl'], call: ['answer'], walk: ['walk'] }, WHAT = new Map(Object.entries(DOES).flatMap(([icon, verbs]) => verbs.map(v => [v, icon])));
const TOLD = Object.fromEntries(Object.entries({ dead: [['death'], 6], hurt: [['hurt'], 5], blast: [['explosion', 'pressure_burst', 'eruption'], 4], fire: [['ignite', 'coat_burns'], 3], shock: [['live_puddle'], 3], slips: [['slipped', 'trips', 'tumbles_in', 'falls_in', 'falls_out', 'falls_through', 'goes_under'], 3], falls: [['crash', 'topple', 'gives_way', 'knocked_off'], 2], warn: [['alarmed'], 1], ask: [['lured'], 1] }).flatMap(([icon, [kinds, weight]]) => kinds.map(k => [k, { icon, weight }])));
export const purpose = verb => (verb ? WHAT.get(verb) ?? 'hand' : null);

const FROST = new THREE.Color('#dfe8f5'), CANARY = new THREE.Color('#ffd84a').multiplyScalar(1.25), CRIMSON = new THREE.Color('#ff3b48').multiplyScalar(1.15), v = new THREE.Vector3(), size = new THREE.Vector2(), AMBER = new THREE.Color('#ffc23d').multiplyScalar(1.15), ROOF = 9.9, FRONT = [-40, 34], HEARD = 2.8, NEWS = 3, AT_EDGE = 4, HEARS = 0.13, STARTLED = 0.37, SOON = 0.8, CLEARLY = 0.9, WALK = 1.35, RUN = 3.8, LATE = 0.2, GLASS = 1.34, HOLDS = 0.35, PAUSE = 0.1, SWEEP = 96, SLOWLY = 0.05, ASKS = 0.2, DRIFT = 0.4;
const FATAL = { fire: 'fire', water: 'water', pit: 'drop', falls: 'drop', sharp: 'blade' };
const named = d => d.thing ?? `${d.kind} ${Math.round(d.spot.x * 2)} ${Math.round(d.spot.z * 2)}`, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (now, want, rate) => now + clamp(want - now, -rate, rate);

const extent = (t, b) => { const e = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().copy(t.body.rotation())).elements, n = i => Math.abs(e[i]) * b.hx + Math.abs(e[i + 4]) * b.hy + Math.abs(e[i + 8]) * b.hz; return { x: n(0), y: n(1) }; };
export function seen(eye, p) { if (p.z >= -0.05) return true; const k = eye.z / (eye.z - p.z), x = eye.x + (p.x - eye.x) * k, y = eye.y + (p.y - eye.y) * k; return y > ROOF || x < FRONT[0] || x > FRONT[1] || panes.some(([x0, x1, y0, y1]) => x > x0 - 0.09 && x < x1 + 0.09 && y > y0 - 0.09 && y < y1 + 0.09); }
export function place(camera, p, scoped) { v.set(p.x, p.y, p.z).project(camera); const wide = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0]; return v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.94 && (!scoped || Math.hypot(v.x * wide, v.y) < GLASS * 0.92) ? { x: v.x, y: v.y, wide } : null; }

function rim(camera, p, scoped) { v.set(p.x, p.y, p.z).project(camera); const wide = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0], far = scoped ? Math.min(1, GLASS * 0.86 / Math.hypot(v.x * wide, v.y)) : 1; return { x: clamp(v.x * far, -0.93, 0.93), y: clamp(v.y * far, -0.7, (TOP - 20) / HALF), wide }; }

export function ahead(p, t) {
  let left = p.path.length && !(p.freeze > 0 || p.down > 0 || p.dead) ? (p.speed || WALK) * t : 0, at = p.pos; for (const n of p.path) { const d = Math.hypot(n.x - at.x, n.y - at.y, n.z - at.z); if (left <= 0) break; if (d > left) return { x: at.x + (n.x - at.x) * left / d, y: at.y + (n.y - at.y) * left / d, z: at.z + (n.z - at.z) * left / d }; left -= d; at = n; } return { x: at.x, y: at.y, z: at.z };
}
export function steps(points, each) { const out = []; let left = 0; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); for (; left < d; left += each) out.push({ x: a.x + (b.x - a.x) * left / d, y: a.y + (b.y - a.y) * left / d, z: a.z + (b.z - a.z) * left / d }); left -= d; } return out; }
function runs(d, p, t) { if (!d.seen || t <= STARTLED || !p.able || !p.sees(d.thing.pos)) return ahead(p, t); const from = ahead(p, STARTLED), { at } = haven(p.world, p, d.thing.pos), x = at.x - from.x, z = at.z - from.z, k = Math.min(1, RUN * (t + LATE - STARTLED) / (Math.hypot(x, z) || 1)); return { x: from.x + x * k, y: from.y, z: from.z + z * k }; }
const CALLS = new Set(['lured', 'alarmed']);
export const does = (w, d, tool) => !tool || tool === 'thumb' && d.remote && check(w, 'thumb', { thing: d.thing, part: d.part }).ok;
function surely(d, p) { const t = arrives(d, p), then = runs(d, p, t); return !(d.meets && (t > SOON || arrives(d, p, then) > SOON)) && [Math.min(d.wait, HEARS), Math.min(d.wait, STARTLED), t].every(t => catches(d, p, runs(d, p, t))); }
export const lit = (list, p, tool = null) => list.filter(d => ready(d) && does(p.world, d, tool) && !p.dead && picks(d, p) && !(d.tips && p.path.length && !(p.freeze > 0)) && surely({ ...d, r: d.r * (d.floor ? 1 : CLEARLY) }, p)).sort((a, b) => a.wait - b.wait);

export function rank(list, target, spot = t => t.pos) {
  const way = target.dead ? [] : [target.pos, ...steps([target.pos, ...target.path], 0.8), ...target.path.slice(-1)], hot = new Set(lit(list, target)), best = new Map();
  for (const d of list) {
    const { using, goal } = target, uses = !!d.verbs && !target.dead && (using?.thing === d.use && d.verbs.includes(using.verb) || goal?.use === d.use && (!goal.verb || d.verbs.includes(goal.verb))); if (d.verbs && !uses) continue; const near = uses ? 0 : way.reduce((n, p) => Math.min(n, gap(d, p)), Infinity), strong = hot.has(d) || uses || (near < 1 || shares(d, target.room) && near < 3), at = d.aim ?? (d.thing && d.part ? spot(d.thing, d.part) : d.thing?.pos ?? { ...d.spot, y: d.spot.y + 0.3 });
    const off = way.reduce((n, p) => Math.min(n, Math.hypot(d.spot.x - p.x, (d.spot.y - p.y) * 3, d.spot.z - p.z)), 999), m = { d, near: uses ? 0 : off, at: { x: at.x, y: at.y, z: at.z }, strong, hot: hot.has(d), score: (hot.has(d) ? 2000 : 0) + (strong ? 1000 : 0) - (uses ? 0 : off) }, key = named(d); if (!(best.get(key)?.score >= m.score)) best.set(key, m);
  } return [...best.values()].sort((a, b) => b.score - a.score);
}
export function choose(list, target, { camera, scoped = false, spot, ranked = rank(list, target, spot), open = [] }) {
  const out = [], apart = scoped ? 0.1 : 0.075; for (const m of ranked) { if (out.length >= MOST) break; let p = place(camera, m.at, scoped); const away = !p || p.y * HALF > TOP - 20; if (away) { if (!m.strong || !p && !place(camera, m.d.spot, scoped)) continue; p = rim(camera, m.at, scoped); } if (!open.includes(m.d) && !seen(camera.position, m.at) || !m.strong && out.some(q => Math.hypot((q.px - p.x) * p.wide, q.py - p.y) < apart)) continue; out.push({ ...m, away, px: p.x, py: p.y, wide: p.wide }); } return out;
}

export function settle(list, body, { card = null, rim = Infinity, low: floor = -Infinity } = {}) {
  for (let pass = 0; pass < 30; pass++) {
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) { let x = b.x - a.x, y = b.y - a.y, d = Math.hypot(x, y); if (d < 0.01) { x = 1; y = 0; d = 1; } const near = (a.r + b.r + 2 - d) / 2; if (near > 0) { a.x -= x / d * near; a.y -= y / d * near; b.x += x / d * near; b.y += y / d * near; } }
    for (const a of list) { if (body) { const y = clamp(a.y, body.y0, body.y1), dy = a.y - y, dx = a.x - body.x || 0.01, d = Math.hypot(dx, dy), near = a.r + body.r + 1 - d; if (near > 0) { a.x += dx / d * near; a.y += dy / d * near; } } if (card) { const x = clamp(a.x, card.x0, card.x1), y = clamp(a.y, card.y0, card.y1); if (Math.hypot(a.x - x, a.y - y) < a.r) { const up = card.y1 + a.r + 1, low = card.y0 - a.r - 1, side = card.x1 + a.r + 1, by = Math.min(up - a.y, a.y - low, side - a.x); if (by === up - a.y) a.y = up; else if (by === a.y - low) a.y = low; else a.x = side; } } const far = Math.hypot(a.x, a.y) + a.r; if (far > rim) { const k = (rim - a.r) / (far - a.r); a.x *= k; a.y *= k; } a.y = clamp(a.y, floor + a.r, TOP - a.r); }
  } return list;
}

const rides = (d, p) => !!d.verbs && p.using?.thing === d.use, along = (p, a, b) => ({ x: p.x + b.x - a.x, y: p.y + b.y - a.y, z: p.z + b.z - a.z });

export class Plan {
  constructor(stage, view, art = paint(), ask = drawn) { this.ask = ask; this.badges = []; this.body = null; this.stage = stage; this.view = view; this.shown = new Map(); this.sprites = new Sprites(420, art); this.rings = new Rings(24); stage.scene.add(this.sprites.mesh, this.rings.mesh); this.glow = new Glow(stage.scene); this.signs = new Signs(this); this.world = null; this.clear(); }
  clear() { this.shown.clear(); this.list = []; this.ranked = []; this.stale = 0; this.when = null; this.time = 0; this.mode = null; this.heard = new Map(); this.asked = null; this.since = -9; this.answer = null; this.news = new Map(); this.nearly = new Map(); this.lines = new Map(); this.others = new Map(); this.cursor = null; this.wanted = []; this.asks = 0; this.rows = new Map(); this.crossed = null; this.fear = null; this.signs.clear(); }
  remind() { this.signs.remind(); }
  does(verb) { return purpose(verb); }
  want(key, type, more) { const m = this.shown.get(key) ?? { type, fade: 0 }; this.shown.set(key, Object.assign(m, more, { type, on: true })); return m; }
  update(dt, s) {
    this.time += dt; for (const m of this.shown.values()) m.on = false; if (s && s.world !== this.world) { this.clear(); this.world = s.world; } if (s && !s.ended && !(s.filing > 0)) this.think(dt, s);
    for (const [k, m] of this.shown) { m.fade = ease(m.fade, m.on ? 1 : 0, dt * (m.on ? 7 : 5)); if (!m.on && m.fade <= 0.001) this.shown.delete(k); } this.draw(s);
  }
  think(dt, s) {
    const { target, world: w } = s, still = s.mode === 'still', { camera, scoped } = this.view, spot = (t, part) => this.stage.effects.spot(t, part); if ((this.stale -= dt) <= 0 && w.time !== this.when || s.mode !== this.mode) { this.when = w.time; this.list = dangers(w, camera.position); this.stood = { ...target.pos }; this.others.clear(); this.stale = 0.2; if (still) this.ranked = rank(this.list, target, spot); } if (s.mode !== this.mode) this.asked = null; this.mode = s.mode; const angry = this.anger(s, still), guest = this.visitor(s, still, angry); this.listen(w, [...(still && guest ? [guest, ...guest.also].map(m => m.who) : []), ...angry]); this.point(dt, w, target, still, s.hover); const shot = this.gunpoint(s, still); this.signs.update(dt, s); if (target.dead) return;
    const where = d => d.aim ?? (d.thing && d.part ? spot(d.thing, d.part) : d.thing?.pos ?? d.spot), pull = s.pull?.danger ?? null, now = [...(pull ? lit([pull], target) : []), ...lit(this.list, target, s.tool?.id).filter(d => !d.part || this.reaches(s, d, where(d)))], comes = guest?.who === target && guest.mood !== 'afraid' ? guest.to : null, spare = d => { for (const q of this.dooms(d, w, target)) this.want(`doomed ${q.id}`, 'doomed', { who: q }); }; if (pull) this.want('pull', 'pulled', { d: pull, hot: now.includes(pull) }); this.want('target', 'target', { who: target, hot: now.length > 0 || !!shot?.hot, seen: seen(camera.position, { ...target.pos, y: target.pos.y + 1.2 }) });
    if ((this.asks -= dt) <= 0) { this.asks = 0.5; this.wanted = clauseThings(s.offer, w); } if (scoped) for (const t of this.wanted) this.want(`clause ${t.id}`, 'clause', { thing: t, icon: clause(s.offer.clause).icon });
    if (!still) { for (const d of now.filter(d => d !== pull).slice(0, 2)) { this.want(named(d), 'lit', { d, at: where(d), who: target, from: this.stood }); spare(d); } return; }
    for (const m of choose(this.list, target, { camera, scoped, ranked: this.ranked, open: now })) { const meant = !!comes && ready(m.d) && !m.d.verbs && covers({ ...m.d, r: m.d.r * CLEARLY }, comes); this.want(named(m.d), 'danger', { ...m, hot: now.includes(m.d), meant }); if (m.strong || meant || s.hover?.thing === m.d.thing) spare(m.d); }
    if (target.path.length) this.want('path', 'path', { points: [target.pos, ...target.path], icon: purpose(target.goal?.verb) });
  }
  dooms(d, w, target) { if (!ready(d)) return []; let list = this.others.get(d); if (!list) this.others.set(d, (list = w.people.filter(q => q !== target && !q.dead && (d.verbs || gap(d, q.pos) < 1) && lit([d], q).length))); return list; }
  reaches(s, d, at) {
    const any = s.tool?.id === 'thumb', key = `${d.thing.id} ${d.part} ${any}`, q = this.lines.get(key) ?? { until: 0, next: 0, k: 0, i: 0, good: 0 }; this.lines.set(key, q); if (this.time < q.next) return this.time < q.until;
    const i = q.k ? ++q.i : q.good, dx = (0.5 + i * 0.754878) % 1 * 2 - 1, dy = (0.5 + i * 0.569840) % 1 * 2 - 1, from = this.view.camera.position, b = d.aim ? null : this.stage.effects.known.get(d.thing.type)?.parts[d.part], size = b ? extent(d.thing, b) : { x: 0.1, y: 0.1 }, hit = s.aim.cast(from, new THREE.Vector3(at.x + size.x * dx, at.y + size.y * dy, at.z).sub(from).normalize(), true);
    if (hit?.thing === d.thing && (any || hit.part === d.part)) Object.assign(q, { until: this.time + HOLDS, next: this.time + PAUSE, k: 0, good: i }); else if (++q.k > SWEEP) q.next = this.time + SLOWLY; return this.time < q.until;
  }
  listen(w, busy) { for (const p of w.people) { const was = this.heard.get(p), level = p.dead ? 0 : p.alert; if (!was || level !== was.level) this.heard.set(p, { level, since: level > (was?.level ?? 0) ? w.time : -99 }); const h = this.heard.get(p); if (!busy.includes(p) && w.time - h.since < HEARD) this.want(`alert ${p.id}`, 'alert', { who: p, level, left: 1 - (w.time - h.since) / HEARD }); } }
  point(dt, w, target, still, hover) {
    this.cursor ??= w.events.length; for (; this.cursor < w.events.length; this.cursor++) { const e = w.events[this.cursor], t = TOLD[e.kind]; if (e.kind === 'missed_by' && e.thing) this.nearly.set(`missed ${e.thing.id}`, { type: 'missed', thing: e.thing, who: e.who, at: { ...(e.at ?? e.thing.pos) }, ring: e.ring ?? null, stood: e.stood ?? null, left: NEWS }); if (!t || !e.at || !w.web(e).some(c => c.kind === 'shot' || c.kind === 'gadget')) continue; const key = `edge ${(e.who ?? e.thing)?.id ?? `${e.kind} ${e.id}`}`, was = this.news.get(key); if (!(was?.weight > t.weight)) this.news.set(key, { ...t, key, calls: CALLS.has(e.kind), who: e.who, thing: e.thing, spot: { ...e.at }, strong: e.who === target, left: NEWS, n: e.id }); }
    for (const [k, m] of this.nearly) if (!still && (m.left -= dt) <= 0) this.nearly.delete(k); else this.want(k, m.type, m);
    const { camera, scoped } = this.view, out = []; for (const [k, m] of this.news) { if (!still && (m.left -= dt) <= 0) { this.news.delete(k); continue; } if (still && m.calls) continue; const p = m.who?.pos ?? (m.thing?.gone ? m.spot : m.thing?.pos) ?? m.spot; if (!place(camera, p, scoped)) out.push([m, p]); }
    for (const m of this.shown.values()) if (m.type === 'rage' && m.on && !m.late && m.blames && !place(camera, m.who.pos, scoped)) out.push([{ key: `edge anger ${m.who.id}`, icon: 'fury', weight: 8, strong: m.who === target, left: NEWS, n: Infinity }, m.who.pos]);
    const low = still && hover?.kind === 'thing' ? this.list.find(d => d.thing === hover.thing && d.part === hover.part && ready(d) && elsewhere(d)) : null; if (low && !place(camera, low.spot, scoped)) out.push([{ key: 'lands', icon: this.dooms(low, w, target).length ? 'dead' : low.kind, weight: 9, strong: false, left: NEWS, n: Infinity }, low.spot]);
    const list = out.sort(([a], [b]) => b.strong - a.strong || b.n - a.n).slice(0, AT_EDGE).map(([m, p]) => { v.set(p.x, p.y + 0.8, p.z).project(camera); const wide = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0]; return { m, wide, turn: Math.atan2(v.y, v.x * wide) }; }).sort((a, b) => a.turn - b.turn);
    for (let pass = 0; pass < 6; pass++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], d = Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn)), near = 0.17 - Math.abs(d); if (near > 0) { a.turn -= (d < 0 ? -1 : 1) * near / 2; b.turn += (d < 0 ? -1 : 1) * near / 2; } }
    for (const { m, wide, turn } of list) { const x = Math.cos(turn), y = Math.sin(turn), far = Math.min(scoped ? 1.08 : 0.9 * wide / Math.max(Math.abs(x), 1e-3), 0.8 / Math.max(Math.abs(y), 1e-3)); this.want(m.key, 'edge', { icon: m.icon, strong: m.strong, left: m.left, dir: { x, y }, x: x * far / wide, y: y * far, turn }); }
  }
  angry(w, t, part) { return grievance(w, t, part); }
  gunpoint(s, still) {
    const { world: w, hover: h, target } = s; if (s.tool || !h || !still && !this.view.scoped || !w.people.some(p => p.drawn && !p.dead)) { this.fear = null; return null; }
    const key = `${h.thing?.id} ${h.part} ${Math.round(h.at.x * 5)} ${Math.round(h.at.y * 5)} ${Math.round(h.at.z * 5)}`; if (!this.fear || (still ? key !== this.fear.key : this.time - this.fear.since > ASKS - 1e-6)) this.fear = { key, since: this.time, f: panics(w, { thing: h.thing ?? null, part: h.part ?? null, at: h.at, dir: this.view.dir }) }; const { f } = this.fear; if (!f) return null;
    const q = f.hits, sure = !!q && (!q.path.length || q.freeze > 0); if (sure && q !== target) this.want(`doomed ${q.id}`, 'doomed', { who: q }); return this.want('gun', 'gun', { from: f.from, to: f.to, hits: q, hot: sure && q === target });
  }
  anger(s, still) {
    const { world: w, hover: h } = s, out = [], show = (g, key) => { const late = !!g.late, push = late ? null : g.push; out.push(g.who); this.want(key, 'rage', { who: g.who, blames: g.blames, late, points: g.points, push, fatal: FATAL[push?.kind] ?? null }); };
    for (const p of w.furies ?? []) { const f = p.fury; if (!f || f.done) continue; let shot = this.rows.get(f); if (shot === undefined) this.rows.set(f, (shot = w.web(f.cause).some(c => c.kind === 'shot' || c.kind === 'gadget'))); if (shot) show({ who: p, blames: f.who, points: p.goal?.fury ? p.path : [], push: f.shoves ? f.push : null }, `anger ${p.id}`); }
    if (!still || s.tool || h?.kind !== 'thing' || !h.thing.owner) { this.crossed = null; return out; } const key = `${h.thing.id} ${h.part} ${w.time}`; if (this.crossed?.key !== key) this.crossed = { key, g: this.angry(w, h.thing, h.part) }; const { g } = this.crossed; if (g && !out.includes(g.who)) show(g, `anger ${g.who.id}`); return out;
  }
  visitor(s, still, angry = []) {
    const h = s.hover, gadget = s.tool?.id ?? null; if (!still && (gadget || !this.view.scoped || !['wall', 'ground'].includes(h?.kind)) || gadget && !MOVERS.has(gadget) || !h || !(['wall', 'ground', 'thing'].includes(h.kind) || gadget && h.kind === 'person')) { this.asked = null; return null; } const key = `${gadget} ${h.kind} ${h.thing?.id} ${h.part} ${Math.round(h.at.x * 5)} ${Math.round(h.at.y * 5)} ${Math.round(h.at.z * 5)}`;
    if (!still && this.answer && v.set(h.at.x - this.answer.at.x, h.at.y - this.answer.at.y, h.at.z - this.answer.at.z).cross(this.view.dir).length() > DRIFT) this.answer = null;
    if (still ? key !== this.asked : this.time - this.since > ASKS - 1e-6) { this.asked = key; this.since = this.time; const d = this.ask(s.world, h.at, { thing: h.thing ?? null, part: h.part ?? null, dir: this.view.dir, ...(gadget ? { gadget } : {}) }), mark = a => ({ who: a.who, mood: a.mood, to: a.to, shots: a.shots ?? 1, at: { ...h.at } }), away = a => Math.hypot(a.who.pos.x - h.at.x, a.who.pos.y - h.at.y, a.who.pos.z - h.at.z); this.answer = d && { ...mark(d), also: [...(d.also ?? [])].sort((a, b) => (b.who === s.target) - (a.who === s.target) || away(a) - away(b)).slice(0, MARKED - 1).map(mark) }; }
    if (!this.answer) return null; const [lead, ...also] = [this.answer, ...this.answer.also].filter(a => !angry.includes(a.who)); if (!lead) return null; const first = this.want('guest', 'guest', { ...lead, also }); for (const a of also) this.want(`guest ${a.who.id}`, 'guest', a); return first;
  }
  screen(p) { v.set(p.x, p.y, p.z).project(this.view.camera); const m = this.view.camera.projectionMatrix.elements; return { x: v.x * m[5] / m[0] * HALF, y: v.y * HALF, wide: m[5] / m[0] }; }
  draw(s) {
    const { sprites: S, rings: R, view, badges } = this, near = clamp(view.k ?? 0, 0, 1), big = 1 + near * 0.3, last = m => (m.type === 'target' ? 9999 : m.type === 'danger' ? m.score : m.type === 'edge' ? 6000 : 5000), list = [...this.shown.values()].sort((a, b) => last(a) - last(b)); S.begin(this.time); R.begin(this.time); this.glow.hide(); badges.length = 0; this.body = null; const px = 2 * HALF / view.renderer.getSize(size).y; this.low = -HALF + STRIP * px; this.heads = []; const t = this.shown.get('target');
    if (t && s && this.over(t.who, s, t)) { const top = this.screen(t.top), low = this.screen(t.who.pos); top.y += this.rise(t.who, s, t.top, big); this.heads.push({ x: top.x, y: top.y + 20 * big + 6 * view.zoom ** 0.5, r: 12 * big }); const tall = Math.max(6, top.y - low.y); this.body = { x: (top.x + low.x) / 2, y0: Math.min(low.y, top.y), y1: top.y + 34 * big, r: Math.min(26, 4 + tall * 0.2) }; }
    for (const m of list) if (m.type === 'danger') { const { thing } = m.d, high = this.screen(elsewhere(m.d) ? { ...m.d.spot, y: m.d.spot.y + 1.9 } : { ...m.at, y: thing ? Math.max(m.at.y, Math.min(m.at.y + 2.5, thing.pos.y + thing.half.y)) : m.at.y }), r = (m.strong ? 15.5 : 11) * big; badges.push(m.away ? { m, x: m.px * m.wide * HALF, y: m.py * HALF, r } : { m, x: high.x, y: high.y + r + 8 * big, r }); } else if (m.type === 'clause') { const { pos, half } = m.thing, top = this.screen({ ...pos, y: pos.y + half.y }); badges.push({ m, x: top.x, y: top.y + 20 * big, r: 13 * big }); } else if (m.type === 'rage') { if (m.fatal) { const at = this.screen(m.push.to); badges.push({ m, x: at.x, y: at.y + 28 * big, r: 14 * big }); } } else if (m.type === 'path') { const at = this.screen(m.points.at(-1)), from = this.screen(m.points[0]); m.near = Math.hypot(at.x - from.x, at.y - from.y) < 48 * big; if (m.icon) badges.push({ m, x: at.x, y: at.y + 28 * big, r: 14 * big }); } else if (m.type === 'habit' || m.type === 'landed' || m.type === 'camera') this.small(m, 12 * big);
    settle(badges, this.body, { low: this.low, ...(view.scoped ? { card: { x0: 36 * px, x1: 326 * px, y0: -130 * px, y1: -26 * px }, rim: GLASS * HALF * 0.94 } : {}) }); for (const b of badges) b.m.badge = b; for (const m of list) this[m.type](m, m.fade * m.fade * (3 - 2 * m.fade), big, s); S.end(); R.end();
  }
  pin(m, at, icon, c, alpha, dashed) { const { x, y, r } = m.badge, p = this.screen(at), flat = q => ({ x: q.x / (p.wide * HALF), y: q.y / HALF }), d = Math.hypot(p.x - x, p.y - y); if (d > r + 1) this.sprites.tick(flat({ x: x + (p.x - x) * r / d, y: y + (p.y - y) * r / d }), flat(p), 1.2, c, alpha * 0.85); this.sprites.badge(flat({ x, y }), icon, r * 2, c, alpha, { flat: 1, dashed }); }
  clause(m, a, big) { const { x, y } = m.badge, wide = this.view.camera.projectionMatrix.elements[5] / this.view.camera.projectionMatrix.elements[0]; this.sprites.sign({ x: x / (wide * HALF), y: y / HALF }, m.icon, 26 * big, FROST, a * (seen(this.view.camera.position, m.thing.pos) ? 1 : 0.4), { flat: 1 }); }
  danger(m, a, big) {
    const { d, at, strong, hot, meant } = m, c = hot ? CANARY : FROST, sure = ready(d), up = hot || meant, far = elsewhere(d); if (sure) this.rings.hoop(d, c, a * (up ? 1 : strong ? 0.95 : 0.34), { tall: up ? 1.1 : 0.35, lit: up }); if (sure && (strong || meant || far)) this.sprites.line(at, { ...d.spot, y: d.spot.y + 0.03 }, (hot ? 1.8 : 1.2) * big, c, a * (hot ? 0.95 : 0.6), 8);
    this.sprites.dot(at, strong ? 5 : 3.6, c, a * (strong ? 1 : 0.6)); this.pin(m, far ? { ...d.spot, y: d.spot.y + 0.03 } : at, d.kind, c, a * (strong ? 1 : 0.62), !sure);
  }
  lit(m, a, big) { const { at, who, from } = m, d = rides(m.d, who) ? { ...m.d, spot: along(m.d.spot, from, who.pos) } : m.d; this.rings.hoop(d, CANARY, a, { tall: 1.1, lit: true }); this.sprites.line(at, { ...d.spot, y: d.spot.y + 0.03 }, 1.8 * big, CANARY, a * 0.95, 9); this.sprites.dot(at, 8 * big, CANARY, a); }
  pulled(m, a) { this.rings.hoop(m.d, m.hot ? CANARY : FROST, a, { tall: m.hot ? 1.1 : 0.35, lit: m.hot }); }
  path(m, a, big) {
    const low = m.points.map(p => ({ x: p.x, y: p.y + 0.04, z: p.z })), end = low.at(-1), before = this.screen(low.at(-2)), after = this.screen(end); if (!m.near) for (let i = 1; i < low.length; i++) if (Math.hypot(low[i].x - low[i - 1].x, low[i].y - low[i - 1].y, low[i].z - low[i - 1].z) > 0.05) this.sprites.line(low[i - 1], low[i], 2.2 * big, FROST, a, 11 * big);
    for (let i = low.length - 2, p = before; i > 0 && Math.hypot(p.x - after.x, p.y - after.y) < 6; i--) { p = this.screen(low[i - 1]); before.x = p.x; before.y = p.y; } if (!m.near) this.sprites.sign(end, 'arrow', 17 * big, FROST, a, { turn: Math.atan2(after.y - before.y, after.x - before.x) }); if (m.icon) this.pin(m, end, m.icon, FROST, a, false);
  }
  target(m, a, big, s) { if (this.over(m.who, s, m)) this.sprites.sign(m.top, 'target', 24 * big, m.hot ? CANARY : CRIMSON, a * (m.seen ? 1 : 0.4), { up: 20 * big + 6 * this.view.zoom ** 0.5 + this.rise(m.who, s, m.top, big) }); }
  over(p, s, m) { if (s) m.top = s.whereabouts(p, 'head'); return m.top; }
  alert(m, a, big, s) { const top = this.over(m.who, s, m); if (!top) return; const c = m.level < 2 ? FROST : m.level > 2 && m.who === s?.target ? CRIMSON : AMBER, w = (24 + m.level * 2) * big, up = this.lift(m.who, s, top, big), fade = Math.min(1, m.left * 2.5), pop = 1 + 0.5 * Math.max(0, m.left - 0.92) / 0.08; this.sprites.sign(top, m.level > 2 ? 'warn' : 'ask', w * pop, c, a * fade * (seen(this.view.camera.position, top) ? 1 : 0.4), { up, right: this.aside(m.who, s, top, up, w * 1.5) }); }
  aside(p, s, top, up, w) {
    const at = this.screen(top), y = at.y + up, r = w / 2; if (p !== s?.target) return this.beside(at.x, y, r) - at.x; this.heads.push({ x: at.x, y, r }); return 0;
  }
  beside(x, y, r) { let side = 0; for (let pass = 0; pass < 6; pass++) { const h = this.heads.find(h => Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) < r + h.r + 2); if (!h) break; side ||= x > h.x ? 1 : -1; x = h.x + side * (r + h.r + 3); } this.heads.push({ x, y, r }); return x; }
  lift(p, s, top, big) { return (p === s?.target ? 42 : 22) * big + 6 * this.view.zoom ** 0.5 + this.rise(p, s, top, big); }
  rise(p, s, top, big) { const up = (p === s?.target ? 8 : 7) * big + 6 * this.view.zoom ** 0.5, { y } = this.screen(top); return Math.max(0, Math.min(this.low - y - up, this.low + HALF - up + 3 * Math.min(0, y + HALF))); }
  guest(m, a, big, s) {
    if (!m.who) { this.sprites.sign(m.at, 'ask', 24 * big, FROST, a, { up: 22 * big, right: 22 * big }); return; } const top = this.over(m.who, s, m); if (!top) return; const flees = m.mood === 'afraid', c = flees ? (m.who === s?.target ? CRIMSON : AMBER) : m.mood === 'wary' ? AMBER : FROST, up = this.lift(m.who, s, top, big) + (m.shots > 1 ? 12 : 0), low = p => ({ x: p.x, y: p.y + 0.05, z: p.z });
    if (!this.shown.get(`alert ${m.who.id}`)?.on) { const right = this.aside(m.who, s, top, up, (m.shots > 1 ? 46 : 30) * big); this.sprites.sign(top, flees ? 'warn' : 'ask', 30 * big, c, a, { up, right }); if (m.shots > 1) for (const [i, icon] of ['shot', 'spare'].entries()) this.sprites.sign(top, icon, 12 * big, c, a, { up: up - 23 * big, right: right + (i - 0.5) * 14 * big }); }
    if (!m.to) return; this.sprites.line(low(m.who.pos), low(m.to), 1.6 * big, c, a * 0.8, 9); const A = place(this.view.camera, m.who.pos, false), B = place(this.view.camera, m.to, false); if (flees && A && B) this.sprites.sign(low(m.to), 'arrow', 18 * big, c, a, { turn: Math.atan2(B.y - A.y, (B.x - A.x) * B.wide) }); else this.sprites.dot(low(m.to), 8 * big, c, a);
  }
  rage(m, a, big, s) {
    const top = this.over(m.who, s, m); if (!top) return; const low = p => ({ x: p.x, y: p.y + 0.05, z: p.z }), way = [m.who.pos, ...m.points].map(low), pale = m.fatal ? 1 : 0.5; for (let i = 1; i < way.length; i++) if (Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y, way[i].z - way[i - 1].z) > 0.05) this.sprites.line(way[i - 1], way[i], 1.6 * big, FROST, a * (m.late ? 0.35 : 0.85), 9);
    if (!m.late) { const up = this.lift(m.who, s, top, big); this.sprites.sign(top, 'fury', 30 * big, m.who === s?.target ? CRIMSON : FROST, a * (m.blames ? 1 : 0.45), { up, right: this.aside(m.who, s, top, up, 42 * big) }); } if (!m.push) return;
    const from = low(m.push.from), to = low(m.push.to), A = this.screen(from), B = this.screen(to); this.sprites.line(from, to, 3.2 * big, FROST, a * pale); this.sprites.sign(to, 'arrow', 20 * big, FROST, a * pale, { turn: Math.atan2(B.y - A.y, B.x - A.x) }); if (m.fatal) this.pin(m, to, m.fatal, FROST, a, false);
  }
  gun(m, a, big) { const c = m.hot ? CANARY : FROST; this.sprites.line(m.from, m.to, (m.hot ? 1.8 : 1.4) * big, c, a * 0.9); this.sprites.dot(m.to, (m.hot ? 8 : 5) * big, c, a); }
  doomed(m, a, big, s) { const top = this.over(m.who, s, m), w = 22 * big, up = this.lift(m.who, s, top, big); this.sprites.sign(top, 'dead', w, AMBER, a, { up, right: this.aside(m.who, s, top, up, w * 1.4) }); }
  edge(m, a, big) { const c = m.strong ? CRIMSON : FROST, w = (m.strong ? 40 : 30) * big, fade = Math.min(1, m.left * 2), bottom = (this.low + w) / HALF, k = m.y < bottom ? bottom / m.y : 1, { elements: e } = this.view.camera.projectionMatrix, wide = HALF * e[5] / e[0], p = { x: this.beside(m.x * k * wide, m.y * k * HALF, w / 2) / wide, y: m.y * k }, pulse = m.strong ? 1 + 0.06 * Math.sin(this.time * 9) : 1; this.sprites.badge(p, m.icon, w * pulse, c, a * fade, { flat: 1 }); this.sprites.sign(p, 'arrow', w * 0.42, c, a * fade, { flat: 1, turn: m.turn, right: m.dir.x * w * 0.8, up: m.dir.y * w * 0.8 }); }
  small(m, r) { const { camera, scoped } = this.view, p = place(camera, m.at, scoped); m.badge = null; if (p && (m.own || m.type !== 'habit' || seen(camera.position, m.at))) { const at = this.screen(m.at); this.badges.push({ m, x: at.x, y: at.y + r * 2, r }); } else if (m.own) { const q = rim(camera, m.at, scoped); this.badges.push({ m, x: q.x * q.wide * HALF, y: q.y * HALF, r }); } }
  habit(m, a) { if (m.badge) this.pin(m, m.at, m.icon, FROST, a * 0.9); }
  landed(m, a) { if (m.badge) this.pin(m, m.at, m.icon, FROST, a); }
  camera(m, a) { if (m.badge) this.pin(m, m.at, m.icon, FROST, a); }
  holder(m, a, big) { this.glow.show(this.stage.props.views.get(m.thing.id), m.part, a); const to = this.glow.near(m.from); if (!to) return; this.sprites.line(m.from, to, 1.4 * big, FROST, a * 0.9); this.sprites.dot(to, 6 * big, FROST, a); }
  missed(m, a, big) { const from = m.ring || m.thing.gone ? m.at : m.thing.pos, stood = m.stood ?? m.who.pos, to = { ...stood, y: stood.y + 0.05 }, fade = a * Math.min(1, m.left * 2); if (m.ring) this.rings.hoop(m.ring, FROST, fade * 0.8); this.sprites.line({ x: from.x, y: to.y, z: from.z }, to, 1.8 * big, FROST, fade * 0.9, 6); for (const p of [{ x: from.x, y: to.y, z: from.z }, to]) this.sprites.dot(p, 7 * big, FROST, fade); }
  warm(room, at) { const d = { spot: at, span: { x: 1, z: 0 }, r: 1, room }; this.sprites.begin(0); this.rings.begin(0); this.rings.hoop(d, FROST, 0.01); this.sprites.badge(at, 'falls', 30, FROST, 0.01); this.sprites.end(); this.rings.end(); }
  cool() { this.glow.hide(); for (const b of [this.sprites, this.rings]) { b.begin(0); b.end(); } }
}
