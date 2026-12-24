import { closed, doorsOf, inDoor, mouth, outward, shut, wayOut } from './nav.js';
import { trap, why } from './uses.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), TAU = Math.PI * 2, Q = Math.PI / 2, WINGS_AT = 0.42, SWING = 0.65, HELP = 20, HEAVE = 4;
const mod = (a, n) => (a % n + n) % n, wrap = a => mod(a + Math.PI, TAU) - Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), angle = (t, q) => Math.atan2(q.x - t.pos.x, q.z - t.pos.z);
// Four openings turn with the wings, which stand at WINGS_AT in the model. Whoever is inside keeps their place in one of them.
export const middle = t => t.yaw + WINGS_AT + Q / 2 + t.wings;
const gapOf = off => mod(Math.round(off / Q), 4), gapAt = (t, p) => gapOf(p.slot?.door === t ? p.slot.off : angle(t, p.pos) - middle(t));
const enter = (p, t, rode) => (p.slot = { door: t, off: angle(t, p.pos) - middle(t), from: t.wings - rode }), bound = (p, t) => p.path.slice(0, 2).some(n => n.through && n.door === t) || p.using?.thing === t && p.using.verb === 'walk', awake = p => p.able && !(p.freeze > 0 && !p.fleeing);
const place = (p, t, r) => { const a = middle(t) + p.slot.off; p.pos = { x: t.pos.x + Math.sin(a) * r, y: p.pos.y, z: t.pos.z + Math.cos(a) * r }; return a; };

export function stepDoors(w, dt) {
  for (const t of doorsOf(w)) {
    t.wings ??= 0; const inside = w.people.filter(p => p.room === t.room && inDoor(t, p.pos)), stuck = shut(t); t.choked = !stuck && !t.gone && inside.some(p => p.dead || p.down > 0); if (t.way) t.way.open = !closed(t); if (stuck) { jam(w, t, inside, dt); continue; } t.stop = null;
    for (const p of inside) if (awake(p) && !p.path.length && !p.goal && !p.using) { p.path = [{ ...wayOut(t, p.pos).at, door: t, through: true }]; p.state = 'walk'; }
    if (t.choked || t.gone) continue; const riders = w.people.filter(p => p.slot?.door === t); if (inside.some(p => !awake(p) || !bound(p, t)) || riders.some(p => !awake(p))) continue;
    if (riders.length) { const sill = riders.some(p => flat(p.pos, t.pos) > 0.8); t.wings += (sill ? 1.2 : riders.some(p => p.goal?.run) ? 2.6 : 1.7) * dt; continue; }
    const next = w.people.filter(p => awake(p) && bound(p, t) && flat(p.pos, t.pos) < 4).sort((a, b) => flat(a.pos, t.pos) - flat(b.pos, t.pos))[0]; if (next) { const need = mod(angle(t, next.path[0]?.gate ? next.path[0] : next.pos) - middle(t), Q); if (need < Q - 0.02) t.wings += Math.min(need, 1.7 * dt); }
  }
}

const LINE = 0.55, NEARLY = 1.6, bids = (p, t) => p.path.some(n => n.gate === t || n.through && n.door === t);
// Whoever is nearer to the mouth of the door goes first and the next one stays half a metre behind, and out of the half metre around the mouth, so no two can wait for each other.
export const queued = p => {
  const n = p.path.find(q => q.gate), far = n ? flat(p.pos, n) : 9; if (far > 4) return false;
  return p.world.people.some(o => o !== p && !o.slot && (o.speed === 0 || far < NEARLY) && o.path.length && awake(o) && (far < LINE || flat(o.pos, p.pos) < LINE) && bids(o, n.gate) && flat(o.pos, n) < far);
};

export function pass(p, n, v, dt) {
  const t = n.door, w = p.world, r = flat(p.pos, t.pos);
  if (closed(t)) {
    if (t.stop && t.stop.t < t.stop.lasts) return false; const d = flat(p.pos, n), k = Math.min(1, v * dt / d); p.yaw = Math.atan2(n.x - p.pos.x, n.z - p.pos.z); p.speed = v;
    p.pos = { x: p.pos.x + (n.x - p.pos.x) * k, y: p.pos.y, z: p.pos.z + (n.z - p.pos.z) * k }; if (inDoor(t, p.pos)) return false; p.slot = null; return true;
  }
  if (p.slot?.door !== t) {
    if (inDoor(t, p.pos)) enter(p, t, 9); else { const off = angle(t, p.pos) - middle(t), gap = gapOf(off), taken = q => q !== p && (q.slot?.door === t || q.room === t.room && inDoor(t, q.pos)) && gapAt(t, q) === gap; if (Math.abs(off - Math.round(off / Q) * Q) > 0.2 || w.people.some(taken)) { p.speed = 0; return false; } enter(p, t, 0); }
  }
  const s = p.slot, rest = mod(angle(t, n) - middle(t) - s.off, TAU); s.out ||= t.wings - s.from > (n.round ?? 1) && (rest < 0.5 || rest > TAU - 0.9); s.off += clamp(Math.round(s.off / Q) * Q - s.off, -dt, dt);
  const to = s.out ? r + v * dt : r > SWING ? Math.max(SWING, r - v * dt) : Math.min(SWING, r + v * dt), a = place(p, t, to); p.speed = v; p.yaw = s.out ? a : r > SWING + 0.05 ? a + Math.PI : a + Q; if (!s.out || to < 1.2) return false; p.slot = null; return true;
}

export function detour(p) {
  const g = p.goal; if (!g) return p.leave(); const { use, verb } = g; if (p.goTo(g.at, g)) Object.assign(p.goal, { use, verb }); else p.leave();
}

export function goRound(p, u, dt) {
  const t = u.thing; u.left = Math.max(u.left, 1); u.exit ??= { ...mouth(t, p.pos), door: t, through: true, round: Math.PI * 1.2 }; if (closed(t) && !inDoor(t, p.pos)) p.leave(); else if (pass(p, u.exit, 1.35, dt)) { const { x, y, z } = u.exit; p.leave(); p.path = [{ x, y, z }]; p.state = 'walk'; } return true;
}

// The door runs on to its next stop, wings crosswise, and takes whoever is in it to one of the two closed sides.
function jam(w, t, inside, dt) {
  const alive = inside.filter(p => !p.dead), d = outward(t), side = Math.atan2(d.x, d.z) + Q, turn = p => { const c = wrap(side - middle(t) - gapAt(t, p) * Q); return Math.abs(c) <= Q ? c : c - Math.sign(c) * Math.PI; };
  if (!t.stop) {
    const [first] = [...alive].sort((a, b) => !!b.target - !!a.target || Math.abs(turn(a)) - Math.abs(turn(b))), by = first ? turn(first) : 0; t.stop = { from: t.wings, by, t: 0, lasts: first ? 0.4 + 0.5 * Math.abs(by) / Q : 0 };
    for (const p of alive) { const held = Math.abs(Math.sin(turn(p) - by)) < 0.1; if (held) trap(w, p, t, why(w, t, 'stuck')); enter(p, t, 9); if (!held) { p.path = [{ ...wayOut(t, p.pos).at, door: t, through: true }]; p.state = 'walk'; } }
    for (const p of w.people) if (p.slot?.door === t && !alive.includes(p)) p.slot = null;
  }
  const s = t.stop; if (s.t < s.lasts) { const was = s.t / s.lasts; s.t = Math.min(s.lasts, s.t + dt); const k = s.t / s.lasts; t.wings = s.from + s.by * (1 - (1 - k) ** 2); for (const p of alive) if (p.slot?.door === t) { const share = (k - was) / (1 - was), r = flat(p.pos, t.pos); p.slot.off += (Math.round(p.slot.off / Q) * Q - p.slot.off) * share; place(p, t, r + (SWING - r) * share); } }
  const caught = alive.find(p => p.trapped?.thing === t && p.trapped.t > HELP); if (caught) help(w, t, caught);
}

function help(w, t, p) {
  if (t.helper?.able && (t.helper.goal?.use === t || t.helper.using?.thing === t)) return; const at = mouth(t), c = p.trapped, h = w.people.filter(q => q.able && q.step && !q.fleeing && !q.job && !q.carrying && q.room === t.room && !inDoor(t, q.pos)).sort((a, b) => flat(a.pos, at) - flat(b.pos, at))[0];
  t.helper = h ?? null; if (h && h.goTo(at, { why: c.cause, then: () => { h.use(t, 'open'); w.emit('unlocks', { thing: t, at: h.pos, who: h, with: p, loud: 0, cause: c.cause }); w.after(HEAVE, () => { if (!h.able || h.using?.thing !== t || p.trapped !== c) return; c.by = h; t.jammed = false; }); } })) Object.assign(h.goal, { use: t, verb: 'open' });
}
