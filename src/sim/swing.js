export const WIDEST = 0.6;
const FADES = 2.5;

// Angle and speed of a hanging thing, `a` and `b` being how far it leans and how fast it goes when the count begins.
export function bent(s, time) {
  const age = time - s.from, e = Math.exp(-age / FADES), c = Math.cos(s.rate * age), n = Math.sin(s.rate * age), a = k => e * (s.a[k] * c + s.b[k] * n), v = k => e * s.rate * (s.b[k] * c - s.a[k] * n) - a(k) / FADES;
  return { a: { x: a('x'), z: a('z') }, v: { x: v('x'), z: v('z') }, left: e * Math.hypot(s.a.x, s.a.z, s.b.x, s.b.z) };
}
export function restart(s, time, { a, v }) { const b = k => (v[k] + a[k] / FADES) / s.rate; s.from = time; s.a = { ...a }; s.b = { x: b('x'), z: b('z') }; }

// Where it is when it leans that far, turning about a hook so high above its top edge.
export function swung(t, a, home, rope) {
  const n = Math.hypot(a.x, a.z), x = n ? a.x / n : 0, z = n ? a.z / n : 0, k = Math.sin(n / 2), c = Math.cos(n / 2), S = Math.sin(t.yaw / 2), C = Math.cos(t.yaw / 2), arm = t.half.y + rope, far = arm * Math.sin(n);
  return { turn: { x: -z * k * C - x * k * S, y: c * S, z: x * k * C - z * k * S, w: c * C }, pos: { x: home.x + x * far, y: home.y + arm * (1 - Math.cos(n)), z: home.z + z * far } };
}
