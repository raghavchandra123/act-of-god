import { spawn } from './habits-outside.js';
import { ghost, solid } from './habits-backrooms.js';

export const SINGLE = { knife: 'knife', knives: 'knife', blades: 'sword', razor: 'razor', bottles: 'bottle' };
const FAST = 14, STEP = 1 / 60, G = 9.81, SPINS = 11, SKIN = 0.02, WEDGED = 0.15, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const whole = t => Object.keys(t.parts).length === 1;

// One of several leaves the thing it belonged to and is a thing of its own from then on.
export function single(w, t, name, at, room, cause) {
  const p = t.parts[name]; p.left = (p.left ?? t.def.sets?.[name] ?? 1) - 1; p.broken = !p.left; return spawn(w, SINGLE[name], { x: at.x, y: at.y, z: at.z }, cause, room);
}

// Something thin can wedge a finger deep in the wall or the floor: it starts from the surface, not from inside.
export function start(t) {
  const { x, y, z } = t.pos, { min, max } = t.room, q = { x: clamp(x, min.x + SKIN, max.x - SKIN), y: Math.max(y, min.y + SKIN), z: clamp(z, min.z + SKIN, max.z - SKIN) }; return whole(t) && Math.hypot(q.x - x, q.y - y, q.z - z) < WEDGED ? q : t.pos;
}

export const heldBy = (w, t) => t.carrier ?? (t.dropped?.at === w.time ? t.dropped.who : null);

// A blade that flew off by itself is seen to go where the rule has already sent it, and lies there afterwards.
export function fling(w, t, e, reach) {
  const { from, to, who, thing } = e.flew, d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, far = Math.hypot(d.x, d.y, d.z), n = Math.round(clamp(far / FAST, 0.1, 0.7) / STEP), s = n * STEP, open = !who && !thing && far > reach - 0.01; ghost(t); t.flying = e;
  for (let k = 1; k <= n; k++) w.after(k * STEP, () => {
    if (t.gone || t.flying !== e) return; const q = k / n, y = from.y + d.y * q + G * s * s * q * (1 - q) / 2; t.body.setTranslation({ x: from.x + d.x * q, y, z: from.z + d.z * q }, true); t.face(Math.atan2(d.x, d.z) + (1 - q) * SPINS * s); if (k < n) return;
    t.flying = null; t.room = w.roomAt(t.pos) ?? t.room; solid(w, t); t.cause = e; const v = open ? 0.5 : -0.09; t.body.setLinvel({ x: d.x / s * v, y: 0.4, z: d.z / s * v }, true); t.body.setAngvel({ x: 0, y: SPINS * 0.4, z: 0 }, true);
  });
}
