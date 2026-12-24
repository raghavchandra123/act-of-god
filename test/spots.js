import test from 'node:test';
import assert from 'node:assert/strict';
import { HOTELS, evening } from './hotels.js';
import { dangers, catches, shares, EYE } from '../src/sim/dangers.js';
import { buildWorld } from '../src/sim/contract.js';
import { who } from './bench.js';

export const aimAt = t => ({ x: t.pos.x - EYE.x || 0.01, y: t.pos.y - EYE.y, z: t.pos.z - EYE.z });
export const of = (w, t, kind = null) => dangers(w).filter(d => (d.thing === t || d.use === t) && (!kind || d.kind === kind));
export const live = (w, t, kind = null) => of(w, t, kind).filter(d => d.live);
export const plant = (w, d, dx = 0, dz = 0) => { const p = who(w, d.spot.x + dx, d.spot.z + dz, { y: d.spot.y }); Object.assign(p, { freeze: 99, drunk: 0.6 }); return p; };

export function away(d, k = 2) { const i = d.way && Math.max(1, d.way.length >> 1), s = i ? { x: d.way[i].x - d.way[i - 1].x, z: d.way[i].z - d.way[i - 1].z } : d.span, n = Math.hypot(s.x, s.z), a = n ? { x: -s.z / n, z: s.x / n } : { x: 1, z: 0 }; return [1, -1].map(s => ({ x: a.x * s * d.r * k, z: a.z * s * d.r * k })); }

export function trigger(w, d, more = 1.5) { w.shoot(d.thing, d.part, aimAt(d.thing), null, d.aim ?? null); w.run(Math.max(d.wait, (d.rolls || d.way) && d.reaches ? d.reaches(0, d.spot) : 0) + more); }
export const harmed = (w, p) => !!p.dead || p.down > 0 || p.exposure > 0.3 || w.events.some(e => e.who === p && ['hurt', 'thrown', 'staggers'].includes(e.kind));
export { dangers, catches, EYE };

const shape = d => `${d.thing?.type ?? 'floor'} ${d.part ?? ''} ${d.kind}${d.verbs ? ` ${d.verbs[0]}` : ''}`;
export const bare = c => { const { world } = buildWorld(c); world.people.length = 0; world.run(0.4); return world; };
export const twin = (w, d) => dangers(w).find(e => e.thing?.id === d.thing?.id && e.part === d.part && e.kind === d.kind && !e.verbs && Math.hypot(e.spot.x - d.spot.x, e.spot.z - d.spot.z) < 0.3);
const blocked = (w, q) => [...w.things.values()].some(o => !o.gone && !o.carrier && o.half.y > 0.12 && !o.has('ice_sheet') && o.pos.y - o.half.y < q.y + 1.2 && o.pos.y + o.half.y > q.y + 0.25 && o.gap({ x: q.x, y: o.pos.y, z: q.z }) < 0.05);
export const standable = (w, e, q) => { const r = w.roomAt({ ...q, y: q.y + 0.1 }); return !!r && shares(e, r) && q.x > r.min.x + 0.25 && q.x < r.max.x - 0.25 && q.z > r.min.z + 0.25 && q.z < r.max.z - 0.25 && !blocked(w, q); };

const footing = (w, e) => { const { spot: s, span: v, r } = e, at = (k, a, f) => ({ x: s.x + v.x * k + Math.sin(a) * r * f, y: s.y, z: s.z + v.z * k + Math.cos(a) * r * f }); for (const f of [0, 0.4, 0.7]) for (const k of [0, 0.5, -0.5]) for (let i = 0; i < (f ? 8 : 1); i++) { const q = at(k, i * Math.PI / 4, f); if (standable(w, e, q)) return q; } return null; };

export function proved(c, list = null) {
  const first = bare(c), marks = dangers(first).filter(d => d.live && d.part && !d.verbs && !d.walks && d.thing.parts[d.part].role !== 'step' && (!list || list.includes(d.thing.type))), out = []; first.physics.free();
  for (const d of marks) {
    const row = { name: shape(d), id: d.thing.id, spot: d.spot, r: d.r }; let w = bare(c), e = twin(w, d), on = footing(w, e); if (!on) { w.physics.free(); continue; }
    const p = plant(w, { spot: on }); trigger(w, e, 2); row.hit = !!p.dead; row.hurt = harmed(w, p); row.how = p.dead?.how; w.physics.free();
    w = bare(c); e = twin(w, d); const others = dangers(w).filter(o => !o.verbs && (o.thing === e.thing && o.part === e.part || o.live)), far = away(e).map(q => ({ x: e.spot.x + q.x, y: e.spot.y, z: e.spot.z + q.z })).filter(q => standable(w, e, q) && !others.some(o => [[], [q]].some(path => catches(o, { world: w, room: w.roomAt({ ...q, y: q.y + 0.1 }), path }, q)))), stood = far.map(q => plant(w, { spot: q })); trigger(w, e, 2); row.far = stood.length; row.spared = stood.filter(q => !q.dead).length; w.physics.free(); out.push(row);
  }
  return out;
}

export function trusty(from, to) {
  const all = []; for (let k = from; k < to; k++) test(`evening ${k}: whoever stands where dangers() says is hurt, whoever stands two rings away is not`, () => {
    const rows = proved(evening(k % HOTELS, Math.floor(k / HOTELS), 1 + k % 6)), bad = rows.filter(r => !r.hurt).map(r => r.lost ? `${r.name} #${r.id} is gone in the second world` : `${r.name} #${r.id}`); all.push(...rows); assert.ok(rows.length > 20); assert.ok(bad.length <= rows.length * 0.1, bad.join(', '));
  });
  test(`evenings ${from} to ${to - 1} together`, () => {
    const share = (a, b) => all.reduce((s, r) => s + a(r), 0) / all.reduce((s, r) => s + b(r), 0), hurt = share(r => +!!r.hurt, () => 1), dead = share(r => +!!r.hit, () => 1), spared = share(r => r.spared ?? 0, r => r.far ?? 0); console.log(`marks ${all.length}, hurt ${(hurt * 100).toFixed(1)}%, dead ${(dead * 100).toFixed(1)}%, spared two rings away ${(spared * 100).toFixed(1)}%`);
    assert.ok(hurt > 0.95, `hurt ${hurt}`); assert.ok(dead > 0.85, `dead ${dead}`); assert.ok(spared > 0.85, `spared ${spared}`);
  });
}
