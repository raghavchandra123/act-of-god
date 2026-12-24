import { World, DT } from './world.js';

export const STEP = 0.4;
const CRUSHES = 350, SIDES = [-2.4, -1.2, 0, 1.2, 2.4], AHEAD = 9, LONGEST = 200, known = new WeakMap(), half = v => Math.round(v * 2) / 2;

function around(w, t, ground) {
  const c = t.pos; return [...w.things.values()].filter(o => o === t || !o.gone && !o.carrier && o.pos.y + o.half.y > ground + 2 && Math.abs(o.pos.x - c.x) < t.half.x + o.half.x + 1.5 && o.pos.z + o.half.z > c.z - 2 && o.pos.z - o.half.z < c.z + AHEAD);
}

// What slides off a roof bounces off balconies and catches on gargoyles, so it falls once in a small world of its own, with the same rooms and whatever is solid on its way, and the real rule says whom it hits. People run sideways when they see it coming, so only where it hits across its whole width is nobody spared; from a balcony they are back inside in time. That is remembered until something up there changes and has come to rest.
export function landing(w, t, floor) {
  const c = { ...t.pos }, ground = floor(c.x, c.z + AHEAD), near = around(w, t, ground), key = near.map(o => `${o.id} ${o.fixed} ${half(o.pos.x)} ${half(o.pos.y)} ${half(o.pos.z)}`).join('|'), old = known.get(t); if (old && (old.key === key || near.some(o => w.moving.get(o)?.was > 0.3))) return old.runs;
  const lab = new World({ seed: 1 }); lab.weather = w.weather; for (const r of w.rooms.values()) if (r.min.x < c.x + 5 && r.max.x > c.x - 5) lab.addRoom({ ...r }); let twin = null;
  for (const o of near) { if (!lab.rooms.has(o.room.id)) continue; const q = lab.add(o.type, { ...o.pos, y: o.pos.y - o.half.y }, { yaw: o.yaw, room: o.room.id }); q.body.setRotation(o.body.rotation(), true); if (q.fixed !== o.fixed) q.body.setBodyType(o.body.bodyType(), true); q.weak = o.weak; if (o === t) twin = q; }
  const rows = Array.from({ length: Math.ceil((AHEAD + 1.5) / STEP) }, (_, i) => { const z = c.z - 1.5 + i * STEP; return { z, y: floor(c.x, z), hits: [], spots: SIDES.map(x => ({ x: c.x + x, z })) }; }).filter(r => r.y === ground);
  const crowd = rows.flatMap(r => r.spots.map(s => ({ pos: { ...s, y: r.y }, down: 0, falling: false, hit: false, hurt({ energy }) { if (energy < CRUSHES || this.hit) return; this.hit = true; r.hits.push(lab.time); } })));
  lab.release(twin, null, 'slide'); for (let k = 0, still = 0; k < LONGEST && still < 90 && !twin.gone; k++) { lab.run(DT); const m = lab.moving.get(twin), at = twin.pos, reach = twin.reach + 0.6; if (m?.was > 1) { still = 0; if (at.y - reach < ground + 2) for (const p of crowd) if (!p.hit && Math.abs(p.pos.z - at.z) <= reach) lab.crush(twin, m, p); } else still++; } lab.physics.free();
  const runs = []; let run = null; for (const r of rows) { if (r.hits.length < SIDES.length) { run = null; continue; } if (!run) runs.push((run = { y: r.y, from: r.z, to: r.z, after: r.hits[0], rows: [] })); run.to = r.z; run.rows.push(r.hits[SIDES.length >> 1]); run.after = Math.min(run.after, r.hits[0]); }
  const long = runs.filter(r => r.to - r.from >= STEP); known.set(t, { key, runs: long }); return long;
}
