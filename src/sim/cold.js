const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function blast(w, t, dt) {
  const r = t.room; r.coolantBy = t.venting; t.vented = (t.vented ?? 0) + dt;
  for (const q of w.puddles) if (q.room === r && flat(q.at, t.pos) < 5) q.temp = Math.min(q.temp, -10);
  if ((t.frosts ?? 0) < 4 && !(t.frostAt > w.time)) { t.frostAt = w.time + 2.5; t.frosts = (t.frosts ?? 0) + 1; w.pour('water', 2, { x: t.pos.x + (t.frosts % 2 ? 0.7 : -0.7), y: r.min.y, z: t.pos.z + t.half.z + 0.7 }, -14, t.venting, r); }
  for (const p of w.people) if (!p.dead && p.trip && !p.trapped && !p.job && p.room === r && t.gap({ ...p.pos, y: t.pos.y }) < 1.2) { const fresh = !(w.time - p.nipped < 8); p.nipped = w.time; if (fresh) { const e = w.emit('frosted', { thing: t, at: p.pos, who: p, loud: 0.3, cause: t.venting }); if (p.able) p.flee(t.pos, e); } }
  if (t.vented > 90) { t.venting = null; t.vented = 0; }
}

function breathe(w, p, dt) {
  const r = p.room, thin = r.air.coolant / r.volume; if (thin < 0.03) { if (thin < 0.02) p.gasping = null; p.winded = Math.max(0, (p.winded ?? 0) - dt); return; }
  p.gasping ??= w.emit('gasps', { at: p.pos, who: p, room: r, loud: 0.3, cause: r.coolantBy }); p.winded = (p.winded ?? 0) + dt * (thin > 0.06 ? 1.5 : 1); if (p.able && !p.fleeing) p.flee(p.pos, p.gasping);
  if (p.trapped || p.falling || p.tumbling || p.down > 90) return; if (p.down > 0 && p.downCause?.kind === 'faints') { p.down = Math.max(p.down, 3); return; }
  if (p.winded > 16) { const e = w.emit('faints', { at: p.pos, who: p, loud: 0.5, cause: p.gasping }); p.onStairs ? p.tumble(e) : p.knock(10, e); }
}

export function stepCold(w, dt) {
  for (const t of w.things.values()) if (t.venting && !t.gone && t.def.vents === 'coolant') blast(w, t, dt);
  for (const r of w.rooms.values()) { const cold = Math.max(-14, 20 - 300 * r.air.coolant / r.volume); if (cold < 18 && r.temp > cold) r.temp += (cold - r.temp) * 0.06 * dt; }
  for (const p of w.people) {
    if (p.dead || !p.room || !p.trip) continue; breathe(w, p, dt); if (p.dead) continue; const nipped = w.time - p.nipped < 0.3;
    if (!nipped && p.room.temp >= -4 || !(p.down > 0 && p.downCause?.kind !== 'choking' && !p.tumbling || p.trapped && p.trapped.thing.type !== 'cable_car')) { p.chill = 0; continue; }
    p.chill = (p.chill ?? 0) + dt * (p.wet ? 2 : 1) * (nipped ? 3 : 1); if (p.chill > 32) p.die('frozen', p.trapped?.cause ?? p.downCause);
  }
}
