import assert from 'node:assert/strict';
import { Ready } from '../src/play/ready.js';
import { seen, lit } from '../src/play/plan.js';
import { dangers, gap } from '../src/sim/dangers.js';
import { check, fire } from '../src/sim/gadgets.js';
import { inspect } from '../src/sim/inspector.js';
import { LESSONS, lessonContract, lost, roles } from '../src/sim/lessons.js';

export const DOOR = { x: -2, y: 10.3, z: 103 }, at20 = [...Array(20).keys()];
export function lesson(id, wait = 0) { const { world: w, target: p } = new Ready(lessonContract(LESSONS.findIndex(l => l.id === id)), 0).finish(); if (wait) w.run(wait); return { w, p, r: roles(w, id), lost: () => lost(w, id, p) }; }
export const dir = to => { const x = to.x - DOOR.x, y = to.y - DOOR.y, z = to.z - DOOR.z, l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
export const pull = (w, { thing, part }) => w.shoot(thing, part, dir(thing.pos));
export const wall = (w, at) => w.emit('shot', { at, part: 'wall', dir: dir(at), loud: 0.45 });
export const until = (w, seconds, ok) => { for (const end = w.time + seconds; w.time < end;) { if (ok()) return true; w.run(0.1); } return ok(); };
export const ring = (w, { thing, part }) => dangers(w).find(d => d.thing === thing && d.part === part), off = (w, p, hang) => { const d = ring(w, hang); return d ? gap(d, p.pos) : Infinity; };
export const under = (w, p, hang) => lit(dangers(w), p).some(d => d.thing === hang.thing);
export const verdict = (w, p) => { const { verdict, links } = inspect(w, p, [], { strictness: 0.8 }); return { verdict, links }; };
export const visible = at => [-2, -8, 4].every(x => seen({ ...DOOR, x }, at));
export const mistake = b => until(b.w, 12, () => b.lost());
// The winch from the hook to wherever a line of sight that passes the target ends: on the fireplace, the wall or the floor.
export function winch(w, { pull: { thing }, to }, aside = null) {
  const c = to.at, through = { x: c.x + (aside?.x ?? 0), y: c.y + (aside?.y ?? 0), z: c.z }, d = dir(through), on = z => { const s = (z - through.z) / d.z; return { x: through.x + d.x * s, y: through.y + d.y * s, z }; };
  const hearth = inHall(w).find(t => t.type === 'fireplace'), front = on(hearth.pos.z + hearth.half.z), hits = Math.abs(front.x - hearth.pos.x) < hearth.half.x && Math.abs(front.y - hearth.pos.y) < hearth.half.y, end = !aside ? { who: to.who, at: c } : hits ? { thing: hearth, part: 'mantel', at: front } : { at: on(-14), wall: true };
  const hit = { thing, part: 'hide', at: { ...thing.pos }, dir: dir(thing.pos), to: end }; assert.deepEqual(check(w, 'winch', hit), { ok: true }); fire(w, 'winch', hit);
}
export const inHall = w => [...w.things.values()].filter(t => t.room.id === 'hall');
export const home = (w, p) => { const { things, E } = w.evening.programme, { thing } = E.habits[0].steps[0]; return p.using?.thing === things[thing]; };
export const PLAN = {
  drop: b => pull(b.w, b.r.hang), tools: b => winch(b.w, b.r),
  lure(b) { wall(b.w, b.r.wall.at); until(b.w, 10, () => under(b.w, b.p, b.r.hang) && !b.p.path.length); pull(b.w, b.r.hang); },
  chain(b) { const { first, second } = b.r; if (!first.thing.parts[first.part].broken) { pull(b.w, first); b.w.run(3); } pull(b.w, second); }
};
const SPOTS = ({ x, z }) => [[x, 0, z + 0.6], [x + 1, 0, z], [x - 1.2, 0, z], [x, 2.4, -14], [x + 0.5, 1.7, -14], [x - 1, 1.2, -14], [4, 5, -14], [-1, 0, -2], [8, 0, -3]].map(([x, y, z]) => ({ x, y, z }));
// One wrong shot, then the planned way as soon as they are back in their place. What comes back is everything that leaves the player stuck.
export function sweep(id) {
  const seen = lesson(id, 5), shots = [...inHall(seen.w).flatMap(t => Object.keys(t.parts).map(part => ({ id: t.id, part }))), ...SPOTS(seen.p.pos).map(at => ({ at }))], stuck = []; seen.w.physics.free();
  for (const s of shots) {
    const b = lesson(id, 5), { w, p, lost } = b, name = s.at ? `wall ${s.at.x.toFixed(1)}, ${s.at.y}, ${s.at.z.toFixed(1)}` : `${w.things.get(s.id).type} ${s.part}`, over = () => p.dead || lost(); if (s.at) wall(w, s.at); else pull(w, { thing: w.things.get(s.id), part: s.part });
    until(w, 15, over); if (!over()) { until(w, 60, () => over() || home(w, p)); w.run(1); } if (!over()) { PLAN[id](b); until(w, 20, over); if (!over()) stuck.push(`${name}: neither dead nor lost`); } if (p.dead && verdict(w, p).verdict !== 'accident') stuck.push(`${name}: ${verdict(w, p).verdict}`); w.physics.free();
  }
  return { shots: shots.length, stuck };
}
