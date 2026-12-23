import { World } from './world.js';
import { soak } from './fields.js';
import { THINGS } from './things.js';

export const STIMULI = ['bullet', 'impact', 'push', 'heat', 'water', 'cold', 'shock'];

const APPLY = {
  bullet: (w, t, part) => w.shoot(t, part ?? t.def.parts[0].name, { x: 0.3, y: -0.2, z: -1 }),
  impact: (w, t, _, cause) => w.impact(t, 1500, cause),
  push: (w, t, _, cause) => w.push(t, { x: 1, y: 0, z: 0 }, 2.5, cause, true),
  heat: (w, t, _, cause) => { t.heatCause = cause; w.embers.push({ at: { ...t.pos }, r: 1, heat: 260, left: 6, cause }); },
  water: (w, t, _, cause) => { for (let i = 0; i < 4; i++) soak(w, t, 0.25, cause); },
  cold: (w, t, _, cause) => { t.cause = cause; t.room.temp = t.temp = -30; w.pour('water', 2, t.pos, 0.5, cause, t.room); },
  shock: (w, t, _, cause) => { const lamp = w.add('desk_lamp', { x: t.pos.x + t.half.x + 0.2, y: Math.max(t.pos.y - 0.25, 0), z: t.pos.z }, { room: 'lab' }); lamp.live = { cause }; w.pour('water', 1, { x: t.pos.x + t.half.x, y: 0, z: t.pos.z }, 15, cause, t.room); }
};

export function probe(name, stimulus, part) {
  const w = new World({ seed: 7 }), [, h] = THINGS[name].size;
  w.addRoom({ id: 'lab', min: { x: -30, y: 0, z: -30 }, max: { x: 30, y: 12, z: 30 } });
  const raised = ['ceiling', 'wall', 'roof', 'cable'].includes(THINGS[name].mount), t = w.add(name, { x: 0, y: raised ? Math.max(3, h) : 0.01, z: 0 });
  w.run(0.5); const start = w.events.length, cause = w.emit('stimulus', { thing: t }), from = { ...t.pos };
  APPLY[stimulus](w, t, part, cause); w.run(stimulus === 'cold' ? 5 : 2);
  const seen = w.events.slice(start).filter(e => !['stimulus', 'shot'].includes(e.kind) && (e.thing === t || e.puddle) && w.chain(e).some(c => c === cause || c.kind === 'shot')).map(e => e.kind);
  if (!t.gone && Math.hypot(t.pos.x - from.x, t.pos.y - from.y, t.pos.z - from.z) > 0.15) seen.push('moved');
  w.physics.free(); return [...new Set(seen)];
}
