import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { dangers, catches, picks } from '../src/sim/dangers.js';
import { lit } from '../src/play/plan.js';
import { HOTELS, evening } from './hotels.js';
import { at, lab, who } from './bench.js';
import { aimAt, bare, harmed, plant, standable, trigger, twin } from './spots.js';

const EVENINGS = 24, MARKS = 3, PEOPLE = 6, INNER = 0.88, SOON = 5;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), nearest = (q, list) => Math.min(...list.map(o => flat(o, q))), sorted = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const kindOf = d => `${d.thing.type} ${d.part} ${d.kind}${d.verbs ? ` ${d.verbs[0]}` : ''}`, lights = d => d.live && d.part && !d.mild && !d.walks && d.kind !== 'fire' && d.wait <= SOON;

function spread(w, d) {
  const s = Math.hypot(d.span.x, d.span.z), u = s ? { x: d.span.x / s, z: d.span.z / s } : { x: 1, z: 0 }, wide = d.r * INNER, far = s + wide, step = Math.max(0.15, far / 9), all = [];
  for (let a = -far; a <= far; a += step) for (let b = -wide; b <= wide; b += step) { const q = { x: d.spot.x + u.x * a - u.z * b, y: d.spot.y, z: d.spot.z + u.z * a + u.x * b }; if (catches({ ...d, r: d.r * 0.9 }, { world: w, room: w.roomAt({ ...q, y: q.y + 0.1 }), path: [] }, q) && picks(d, { pos: q }) && standable(w, d, q)) all.push(q); }
  if (!all.length) return all; const out = [all.reduce((a, b) => (flat(b, d.spot) < flat(a, d.spot) ? b : a))]; while (out.length < Math.min(PEOPLE, all.length)) out.push(all.reduce((a, b) => (nearest(b, out) > nearest(a, out) ? b : a))); return out;
}

export function standing(mine) {
  const sum = {}, taken = {};
  for (let k = 0; k < EVENINGS; k++) {
    const c = evening(k % HOTELS, Math.floor(k / HOTELS), 1 + k % 6), first = bare(c), list = dangers(first).filter(d => lights(d) && !d.verbs && d.thing.parts[d.part].role !== 'step' && mine(kindOf(d)) && (taken[kindOf(d)] = (taken[kindOf(d)] ?? 0) + 1) <= MARKS); first.physics.free();
    for (const d of list) {
      const w = bare(c), e = twin(w, d), spots = e ? spread(w, e) : [], groups = [], S = (sum[kindOf(d)] ??= { stood: 0, hurt: 0, missed: [] }); w.physics.free();
      for (const q of spots) { const g = !d.seeks && !d.rolls && d.kind !== 'blade' && d.wait < 0.7 && groups.find(g => nearest(q, g) > 1.2); if (g) g.push(q); else groups.push([q]); }
      for (const g of groups) { const w = bare(c), e = twin(w, d), people = g.map(q => plant(w, { spot: q })), on = people.map(p => lit([e], p).length > 0); trigger(w, e, 3); people.forEach((p, i) => { if (!on[i]) return; S.stood++; if (harmed(w, p)) S.hurt++; else S.missed.push(`evening ${k} at ${(g[i].x - d.spot.x).toFixed(1)}, ${(g[i].z - d.spot.z).toFixed(1)}`); }); w.physics.free(); }
    }
  }
  return sum;
}

export function using(mine) {
  const sum = {}, high = { ceiling: 2.6, wall: 1.2, roof: 4 };
  for (const [type, d0] of Object.entries(THINGS)) if (mine(type)) for (const verb of new Set(d0.draws)) for (let go = 0, taken = {}; go < 9; go++) {
    const w = lab({ min: at(-7, 0, -7), max: at(7, 12, 7), seed: 5 + go }); let t, d; try { t = w.add(type, at(0, high[d0.mount] ?? 0, d0.mount === 'wall' ? -6.8 : 0)); } catch { w.physics.free(); break; } w.run(0.5);
    const p = who(w, Math.min(t.half.x + 0.8, 6.5), Math.min(t.pos.z + t.half.z + 0.8, 6.5)); p.goUse(t, verb); for (let k = 0; k < 90 && !d && !p.dead; k++) { w.run(0.2); if (p.using) p.using.left = 60; d = lit(dangers(w), p).find(d => d.part && d.verbs && (taken[d.part + d.kind] ?? 0) < MARKS); } if (!d) { w.physics.free(); break; }
    taken[d.part + d.kind] = (taken[d.part + d.kind] ?? 0) + 1; const S = (sum[kindOf(d)] ??= { stood: 0, hurt: 0, missed: [] }); w.shoot(d.thing, d.part, aimAt(d.thing)); w.run(d.wait + 4); S.stood++; if (harmed(w, p)) S.hurt++; else S.missed.push(`${verb}, try ${go}`); w.physics.free();
  }
  return sum;
}

export const every = (what, find, part, parts, least) => test(`each kind of mark by itself, part ${part + 1} of ${parts}: whoever ${what} while its ring is lit is hurt`, () => {
  const sum = find(k => sorted(k) % parts === part), bad = Object.entries(sum).filter(([, s]) => s.hurt < s.stood * least); console.log(Object.entries(sum).map(([k, s]) => `${s.hurt}/${s.stood} ${k}`).sort().join('\n')); assert.ok(Object.keys(sum).length > 3); assert.deepEqual(bad.map(([k, s]) => `${k}: ${s.hurt} of ${s.stood}, not ${s.missed.slice(0, 4).join('; ')}`), []);
});
