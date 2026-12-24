import { animate } from './habits-public.js';

const G = 9.81, TIPS = 0.45, LIP = 0.15, CLEAR = 0.9, HURRY = 2.6, NOWHERE = { x: 0, z: 0 };
const along = (p, d, k) => ({ x: p.x + d.x * k, y: p.y, z: p.z + d.z * k });

// How far it is to the end of the floor that way, or nothing for somebody who is already past it.
function brink({ room, pos }, d) {
  const far = Math.min(...['x', 'z'].filter(k => Math.abs(d[k]) > 1e-6).map(k => ((d[k] > 0 ? room.max : room.min)[k] - pos[k]) / d[k])); return far > 0 ? far + LIP : 0;
}

// Where somebody lands who goes over the edge that way: on the highest floor below them.
export function overEdge(p, d, speed = 0, edge = brink(p, d)) {
  const { x, y, z } = p.pos, under = k => { const q = along(p.pos, d, k); return [...p.world.rooms.values()].filter(r => r.min.y < y - 1 && q.x >= r.min.x && q.x <= r.max.x && q.z >= r.min.z && q.z <= r.max.z).sort((a, b) => b.min.y - a.min.y)[0]; };
  const room = under(Math.max(1.4, edge + CLEAR)); if (!room) return null; const to = along(p.pos, d, Math.max(1.4, edge + CLEAR, edge + speed * Math.sqrt(2 * (y - room.min.y) / G))), keep = k => Math.min(Math.max(to[k], room.min[k] + 0.3), room.max[k] - 0.3);
  return { room, edge, at: { x: d.x ? keep('x') : x, y: room.min.y, z: d.z ? keep('z') : z } };
}

// The way out through the door of something in the air: it is always at the front.
export function outOf(t, p) {
  const dir = { x: Math.sin(t.yaw), z: Math.cos(t.yaw) }, edge = (t.def.foot?.[1] ?? t.def.size[2]) / 2 + (t.pos.x - p.pos.x) * dir.x + (t.pos.z - p.pos.z) * dir.z + LIP; return { on: t, dir, edge, at: along(p.pos, dir, edge + CLEAR) };
}

// First over the edge, then down for as long as a real fall takes. What they stand on carries them along until they are over its edge. What the fall does to them comes when they land.
export function comeDown(w, p, to, { cause, room = p.room, dir = NOWHERE, edge = 0, hidden = false, on = null, land }) {
  const from = { ...p.pos }, end = { ...to }, was = on && { ...on.pos }, over = hidden || edge > 0 ? Math.max(TIPS, hidden ? 0 : edge / HURRY) : 0, fall = () => Math.sqrt(Math.max(0, 2 * (from.y - end.y) / G)), lip = along(from, dir, hidden ? 0 : edge), since = w.time; let t = 0, down = fall();
  const carried = () => { for (const k of ['x', 'y', 'z']) { const d = on.pos[k] - was[k]; was[k] += d; from[k] += d; lip[k] += d; if (k !== 'y') end[k] += d; } down = fall(); p.plunge.secs = over + down; };
  p.leave(); p.falling = true; p.plunge = { since, leaves: since + over, from, dir, to: end, secs: over + down, cause, hidden };
  animate(w, dt => {
    t += dt; const k = Math.max(0, t - over); if (!k && on) carried(); if (k < down) { if (!k) p.pos = mix(from, lip, t / over); else { p.room = room; p.pos = { ...mix(lip, end, k / down), y: from.y - G * k * k / 2 }; } return true; }
    p.pos = { ...end }; p.room = room; p.falling = false; p.plunge = null; land(); return false;
  });
}
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y, z: a.z + (b.z - a.z) * k });
