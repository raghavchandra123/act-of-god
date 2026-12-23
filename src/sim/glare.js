import { spillHand } from './uses.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), MOVES = new Set(['turned', 'switched_on', 'lights_on', 'swing', 'askew', 'fall', 'topple']), HOLDS = 12, WIDE = 0.2, FAR = 12;
const unit = (x, z) => { const n = Math.hypot(x, z) || 1; return { x: x / n, z: z / n }; }, along = (a, d, b, far) => { const x = b.x - a.x, z = b.z - a.z, k = x * d.x + z * d.z; return k > 0.2 && k < far && Math.abs(x * d.z - z * d.x) < 0.35 + k * Math.tan(WIDE / 2); };
const lamp = t => t.def.aims && t.def.power && Object.values(t.parts).some(p => p.role === 'light'), lit = (w, t) => !t.gone && !t.dark && w.powered(t), whole = t => !t.gone && Object.values(t.parts).every(p => p.role !== 'shatter' || !p.broken);

export function shine(w, e) { const t = e.thing; if (!MOVES.has(e.kind) || !(t.def.reflects || lamp(t)) || !w.chain(e).some(c => c.kind === 'shot' || c.kind === 'gadget')) return; t.shone = { cause: e, until: w.time + HOLDS }; w.glare = w.time + HOLDS; }

export function stepGlare(w) {
  if (!(w.glare > w.time)) return; const things = [...w.things.values()], lamps = things.filter(t => lamp(t) && lit(w, t)), fresh = t => (t.shone?.until > w.time ? t.shone.cause : null);
  for (const l of lamps) {
    const d = { x: Math.sin(l.yaw), z: Math.cos(l.yaw) }, own = fresh(l), here = w.people.filter(p => p.able && p.room === l.room); if (own) for (const p of here) if (along(l.pos, d, p.pos, FAR)) dazzle(w, p, l, l, own);
    for (const m of things) {
      if (!m.def.reflects || !whole(m) || m.room !== l.room || !along(l.pos, d, m.pos, FAR)) continue; const cause = own ?? fresh(m); if (!cause) continue;
      const to = unit(m.pos.x - l.pos.x, m.pos.z - l.pos.z), n = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) }, dot = to.x * n.x + to.z * n.z, round = m.half.y >= m.half.z * 0.9 && m.half.x < m.half.y * 1.2 && m.def.mount === 'ceiling', flatways = m.half.y < 0.05; if (!round && !flatways && dot > -0.05) continue;
      const out = { x: to.x - 2 * dot * n.x, z: to.z - 2 * dot * n.z }; for (const p of here) if (round ? flat(p.pos, m.pos) < 4.5 : flatways ? flat(p.pos, m.pos) < 1.6 : along(m.pos, out, p.pos, 8)) dazzle(w, p, m, l, cause);
    }
  }
}

function dazzle(w, p, by, from, cause) {
  if (p.dazzled > w.time) return; p.dazzled = w.time + 8; const e = w.emit('dazzled', { thing: from, by, at: p.pos, who: p, loud: 0.2, cause }), d = unit(p.pos.x - by.pos.x, p.pos.z - by.pos.z), r = p.room; p.reaction = { kind: 'dazzle', left: 1.2, at: { ...by.pos } }; p.blind = w.time + 4; p.blindBy = e; if (['smoke', 'drink'].includes(p.using?.verb)) spillHand(w, p, e);
  const to = { x: clamp(p.pos.x + d.x * 1.3, r.min.x + 0.3, r.max.x - 0.3), y: r.min.y, z: clamp(p.pos.z + d.z * 1.3, r.min.z + 0.3, r.max.z - 0.3) }, mid = { x: (p.pos.x + to.x) / 2, y: p.pos.y + 0.4, z: (p.pos.z + to.z) / 2 };
  if (p.onStairs || w.near(mid, 0.5, t => t !== p.using?.thing && !t.def.soft && t.def.mass > 2 && (!t.fixed || t.def.guards_drop && t.weak)).length || p.path.length && w.random() < 0.5) return p.trip(e); p.goTo(to, { why: e, then: () => { p.idle = 3; } });
}
