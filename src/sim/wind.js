import { vacant } from './nav.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), STARTS = new Set(['switched_on', 'lights_on', 'turned', 'speed_up', 'runaway', 'swing', 'repaired']);
const REACH = 10, UNDER = 2.4, GRIP = 0.7 * 9.81, BY = { smoke: 'smokeBy', coolant: 'coolantBy' };
const turns = t => Object.values(t.parts).every(p => p.role !== 'blade' || !p.broken), bulk = t => 8 * t.half.x * t.half.y * t.half.z, shares = (t, o) => o.room === t.room || o.room.outdoors && t.room.outdoors;

export function roused(e) { if (e.thing.def.blows && STARTS.has(e.kind)) e.thing.gustBy = e; }

export function stepWind(w, dt) {
  for (const t of w.things.values()) { if (!t.def.blows) continue; if (t.gone || !w.powered(t) || !turns(t)) { t.blew = 0; continue; } t.blew = (t.blew ?? 0) + dt; if (t.blew > 0.5) (t.def.aims ? jet : fan)(w, t, dt); }
}

function snuff(w, o, cause) {
  if (o.burning) { w.emit('fire_out', { thing: o, cause }); o.burning = null; o.temp = Math.min(o.temp, 60); return; }
  o.lit = false; const e = w.emit('flame_out', { thing: o, loud: 0.1, cause }); if (o.def.holds?.fluid === 'gas') { o.leak = o.litres / 60; o.leakCause = e; }
}

function blaze(w, o, d, dt, cause) {
  if (bulk(o) < 0.12) { o.blown = (o.blown ?? 0) + dt; if (o.blown > 1.5) { o.blown = 0; snuff(w, o, cause); } return; }
  if (o.fannedAt > w.time) return; o.fannedAt = w.time + 1; const far = Math.max(o.half.x, o.half.z) + 0.9; w.embers.push({ at: { x: o.pos.x + d.x * far, y: Math.min(o.room.min.y + 0.4, o.pos.y), z: o.pos.z + d.z * far }, r: 0.6, heat: 150, left: 0.8, cause: o.burning.cause });
}

function drive(w, t, k, ahead) {
  for (const l of w.links) { if (!l.open || l.a !== t.room && l.b !== t.room || !ahead(l.at)) continue; const a = t.room, b = l.a === a ? l.b : l.a; for (const g in a.air) { const n = a.air[g] * k; if (!(n > 0)) continue; a.air[g] -= n; b.air[g] += n; if (BY[g]) b[BY[g]] ??= a[BY[g]]; } }
}

function jet(w, t, dt) {
  const d = { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }, cause = t.gustBy, far = (q, wide = 0) => { const x = q.x - t.pos.x, z = q.z - t.pos.z, k = x * d.x + z * d.z; return k > 0.3 && k < REACH && Math.abs(x * d.z - z * d.x) < 0.9 + k * 0.12 + wide ? k : 0; }, speed = k => 26 * (1 - k / (REACH + 1));
  for (const p of w.people) {
    const k = !p.dead && p.trip && p.room && shares(t, p) && Math.abs(p.pos.y - t.room.min.y) < 1.5 && far(p.pos); if (!k) { p.gust = Math.max(0, (p.gust ?? 0) - dt * 0.2); continue; } p.nipped = w.time; if (!p.able) continue;
    const step = speed(k) * 0.05 * dt, r = p.room, to = { x: clamp(p.pos.x + d.x * step, r.min.x + 0.3, r.max.x - 0.3), y: p.pos.y, z: clamp(p.pos.z + d.z * step, r.min.z + 0.3, r.max.z - 0.3) }; if (!p.onStairs && vacant(w, r, to)) p.pos = to;
    p.gust = (p.gust ?? 0) + dt; if (p.gust < 0.6 || p.blownAt > w.time - 5) continue; p.blownAt = w.time; p.gust = 0; p.trip(w.emit('blown_over', { thing: t, at: p.pos, who: p, loud: 0.3, cause }));
  }
  for (const o of w.things.values()) {
    if (o === t || o.gone || !shares(t, o) || Math.abs(o.pos.y - t.pos.y) - o.half.y > 1.2) continue; const k = far(o.pos, Math.max(o.half.x, o.half.z) * 0.5); if (!k) continue; const v = speed(k);
    if (o.lit && o.def.mount !== 'fixed' && bulk(o) < 0.12) snuff(w, o, cause); else if (o.burning) blaze(w, o, d, dt, cause); o.temp += (-8 - o.temp) * 0.1 * dt; if (o.fixed) continue;
    const pull = 0.6 * v * v * 2 * (Math.abs(d.z) * o.half.x + Math.abs(d.x) * o.half.z) * 2 * o.half.y / o.def.mass; if (pull > (o.rolling ? 0.25 : GRIP)) w.push(o, { x: d.x, y: 0.05, z: d.z }, Math.min(pull * dt, 1.5), cause, o.half.y > 0.3);
  }
  for (const q of w.puddles) if (q.burning && shares(t, q) && far(q.at)) { if (q.r < 0.5) { w.emit('fire_out', { at: q.at, room: q.room, cause }); q.burning = null; } else if (!(q.fannedAt > w.time)) { q.fannedAt = w.time + 1; w.embers.push({ at: { x: q.at.x + d.x * (q.r + 0.6), y: q.at.y + 0.2, z: q.at.z + d.z * (q.r + 0.6) }, r: 0.6, heat: 150, left: 0.8, cause: q.burning.cause }); } }
  for (const f of w.embers) if (far(f.at)) { f.at = { ...f.at, x: f.at.x + d.x * 2 * dt, z: f.at.z + d.z * 2 * dt }; } for (const c of w.plumes ?? []) if (shares(t, c) && far(c.at, c.r)) c.at = { ...c.at, x: c.at.x + d.x * 2 * dt, z: c.at.z + d.z * 2 * dt };
  drive(w, t, 0.06 * dt, at => far(at, 2)); if (!t.room.outdoors) t.room.temp += (-4 - t.room.temp) * 0.01 * dt; snow(w, t, d, cause);
}

function snow(w, t, d, cause) {
  if (t.blew < 3 || !(t.litres > 0) || (t.drifts ?? 0) > 6) return; t.blew = 0.6; t.drifts = (t.drifts ?? 0) + 1; const at = { x: t.pos.x + d.x * (1.2 + 1.3 * t.drifts), y: t.room.min.y, z: t.pos.z + d.z * (1.2 + 1.3 * t.drifts) }; if (w.roomAt(at) !== t.room) return;
  t.snowed ??= w.emit('snowed', { thing: t, at, loud: 0.1, cause }); t.litres = Math.max(0, t.litres - 2.5); const q = w.pour('water', 2.5, at, -12, t.snowed, t.room); if (q) { q.snow = true; q.r = Math.max(q.r, 0.9); }
}

function fan(w, t, dt) {
  const under = q => flat(q, t.pos) < UNDER && q.y < t.pos.y + 0.2, out = q => { const x = q.x - t.pos.x, z = q.z - t.pos.z, n = Math.hypot(x, z) || 1; return { x: x / n, z: z / n }; }; drive(w, t, 0.012 * dt, () => true); for (const f of w.embers) if (under(f.at) && !f.spark) { const d = out(f.at); f.at = { ...f.at, x: f.at.x + d.x * 0.6 * dt, z: f.at.z + d.z * 0.6 * dt }; }
  for (const c of w.plumes ?? []) if (c.room === t.room && flat(c.at, t.pos) < 4) c.r = Math.min(4, c.r + 0.3 * dt);
  for (const o of w.things.values()) {
    if (o === t || o.gone || o.room !== t.room || !o.cause && !o.burning || !under(o.pos)) continue; if (o.burning) blaze(w, o, out(o.pos), dt, t.gustBy ?? o.burning.cause); if (o.fixed || !o.cause) continue;
    const pull = 0.6 * 25 * 4 * Math.max(o.half.x, o.half.z) * Math.max(o.half.y, 0.03) / o.def.mass, d = out(o.pos); if (pull > GRIP) w.push(o, { x: d.x, y: -0.1, z: d.z }, Math.min(pull * dt, 0.6), o.cause);
  }
}
