import { World } from './world.js';

const known = new Map(), DOWN = { x: 0, y: -0.1, z: -1 }, AFTER = 4;
const near = (v, step) => Math.round(v / step) * step, KEPT = ['on', 'lit', 'open', 'jammed', 'weak', 'cut', 'runaway'];
const likeness = (w, t) => ({
  type: t.type, high: t.fixed ? Math.max(0, near(t.pos.y - t.half.y - t.room.min.y, 0.05)) : 0, ceiling: near(t.room.max.y - t.room.min.y, 0.1), outdoors: !!t.room.outdoors, weather: w.weather, carry: w.carry,
  temp: near(t.room.temp, 5), fluidTemp: near(t.fluidTemp, 10), litres: t.litres > 0 ? Math.max(0.1, near(t.litres, t.litres > 10 ? 10 : 0.5)) : 0, power: w.circuits.get(t.room.circuit)?.on ?? true, kept: KEPT.map(k => t[k]), broken: Object.values(t.parts).filter(p => p.broken).map(p => p.name)
});

// The same hit in an empty room of a world of its own: what it sets off at once, what only follows, and whether the thing stays where it is. Only what is in the likeness may matter, or the answer would depend on what was looked at before.
export function rehearse(w, t, part) {
  const like = likeness(w, t), key = `${JSON.stringify(like)}|${part}`; let seen = known.get(key); if (seen) return seen;
  const lab = new World({ seed: 1 }); lab.weather = like.weather; lab.carry = like.carry; lab.addRoom({ id: 'lab', min: { x: -15, y: 0, z: -15 }, max: { x: 15, y: like.ceiling, z: 15 }, outdoors: like.outdoors, temp: like.temp });
  const o = lab.add(like.type, { x: 0, y: like.high, z: 0 }, { room: 'lab' }); KEPT.forEach((k, i) => { o[k] = like.kept[i]; }); o.litres = like.litres; o.fluidTemp = like.fluidTemp; for (const p of like.broken) o.parts[p].broken = true; Object.assign(lab.circuits.get(o.room.circuit), { on: like.power });
  lab.run(0.2); const from = { ...o.pos }, n = lab.events.length, time = lab.time; lab.shoot(o, part, DOWN); lab.run(AFTER); const e = lab.events.slice(n + 1).map(({ kind, loud, time, fluid, what, thing, puddle: q }) => ({ kind, loud, time, fluid, what, own: thing === o, ...(q && { wet: { x: q.at.x - from.x, z: q.at.z - from.z, r: q.r } }) }));
  seen = { now: e.filter(x => x.time === time), later: e.filter(x => x.time > time), slick: lab.puddles.length > 0 || !!o.scattered, sharp: o.shards?.sharp ? o.shards.r : 0, moves: o.gone || Math.hypot(o.pos.x - from.x, o.pos.y - from.y, o.pos.z - from.z) > 0.3 }; lab.physics.free(); known.set(key, seen); return seen;
}
