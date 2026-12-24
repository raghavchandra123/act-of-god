import { Animals } from '../actors/animals.js';
import { createActor, bulgesUnder } from '../actors/people.js';
import { HANDS } from '../actors/hands.js';
import { INDEX } from '../world/light.js';

export const levels = (zoom, off, wide) => { const near = zoom > 7 ? off.map((o, i) => [o, i]).filter(([o]) => o < wide * 0.62).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, i]) => i) : []; return off.map((_, i) => zoom < 2.8 ? 0 : near.includes(i) ? 2 : 1); };

export class Crowd {
  constructor(stage, world) { this.stage = stage; this.world = world; this.animals = new Animals(stage, world); this.actors = new Map(); this.prev = new Map(); for (const p of world.people) { const a = createActor(p); a.person = p; a.room = p.room; this.actors.set(p, a); stage.groups[INDEX[p.room.id]].add(a.root); } }
  mark() { this.animals.mark(); for (const p of this.world.people) { const q = this.prev.get(p); if (q && Math.hypot(q.x - p.pos.x, q.y - p.pos.y, q.z - p.pos.z) < 1) { q.x = p.pos.x; q.y = p.pos.y; q.z = p.pos.z; } else this.prev.set(p, { ...p.pos }); } }
  update(dt, blend, view = null) {
    const cam = view?.camera.position, wide = view ? view.camera.fov * Math.PI / 180 : 0;
    for (const [p, a] of this.actors) { a.update(dt, p, this.world); const q = this.prev.get(p), k = 1 - blend; if (q && !p.trapped && Math.hypot(q.x - p.pos.x, q.y - p.pos.y, q.z - p.pos.z) < 1) { a.root.position.x += (q.x - p.pos.x) * k; a.root.position.y += (q.y - p.pos.y) * k; a.root.position.z += (q.z - p.pos.z) * k; } if (a.room !== p.room && p.room) { this.stage.groups[INDEX[p.room.id]].add(a.root); a.room = p.room; } a.off = view ? Math.hypot(Math.atan2(cam.x - p.pos.x, cam.z - p.pos.z) - view.yaw, Math.atan2(p.pos.y + 1 - cam.y, cam.z - p.pos.z) - view.pitch) : 9; }
    const all = [...this.actors.values()], level = levels(view?.zoom ?? 1, all.map(a => a.off), wide); all.forEach((a, i) => a.detail(level[i])); this.animals.update(dt, blend); this.stage.bulges = bulgesUnder(this.actors.values()); if (HANDS.size) HANDS.clear(); for (const a of all) if (a.grasp) HANDS.set(a.grasp, a);
  }
  dispose() { this.stage.bulges = null; this.animals.dispose(); for (const a of this.actors.values()) a.dispose(); this.actors.clear(); HANDS.clear(); }
}
