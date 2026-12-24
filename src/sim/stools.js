import { seatOf, spotOn } from './seats.js';
import { animate } from './habits-public.js';

const ROUND = 0.18, REACH = 1.5, UPRIGHT = 0.9, STILL = { x: 0, y: 0, z: 0 }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), mix = (a, b, k) => a + (b - a) * k;

function home(t) {
  const q = spotOn(t, seatOf(t, 'play')), n = t.nearest({ x: q.x, y: t.pos.y, z: q.z }), x = q.x - n.x, z = q.z - n.z, d = Math.hypot(x, z), k = Math.max(1, (ROUND + 0.01) / d); return { x: n.x + x * k, y: t.room.min.y, z: n.z + z * k };
}
export const giveStool = (w, t) => (t.stool = w.add('piano_stool', home(t), { yaw: t.yaw, room: t.room.id }));
export const legless = t => !!t.def.seats && !t.def.soft && !t.supports().length;
const whole = s => !s.gone && !legless(s);
export const seatless = t => !!t.stool && !(whole(t.stool) && t.stool.up > UPRIGHT && flat(t.stool.pos, home(t)) < REACH);

function shift(w, s, to, turn, time, fits) {
  const from = { ...s.pos }, was = { ...s.body.rotation() }, way = was.x * turn.x + was.y * turn.y + was.z * turn.z + was.w * turn.w < 0 ? -1 : 1; let k = 0; s.pulled = true;
  animate(w, dt => {
    if (!fits()) return (s.pulled = false); k = Math.min(1, k + dt / time); const q = {}; for (const a of ['x', 'y', 'z', 'w']) q[a] = mix(was[a], turn[a] * way, k); const n = Math.hypot(q.x, q.y, q.z, q.w); for (const a in q) q[a] /= n;
    s.body.setTranslation({ x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), z: mix(from.z, to.z, k) }, true); s.body.setRotation(q, true); s.body.setLinvel(STILL, true); s.body.setAngvel(STILL, true); return (s.pulled = k < 1);
  });
}
const stand = (s, at) => ({ x: at.x, y: s.room.min.y + s.half.y + 0.002, z: at.z }), level = yaw => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
export function pullUp(w, t) { const s = t.stool, d = flat(s.pos, home(t)); if (d > 0.03) shift(w, s, stand(s, home(t)), s.body.rotation(), Math.max(0.3, d / 1.2), () => whole(s) && s.up > UPRIGHT); }
export function mendLeg(w, t) { if (t.gone || !legless(t)) return; for (const p of Object.values(t.parts)) if (p.role === 'support') p.broken = false; t.cause = null; shift(w, t, stand(t, t.pos), level(t.yaw), 0.6, () => !t.gone); }
