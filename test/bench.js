import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { inspect } from '../src/sim/inspector.js';
import { fire } from '../src/sim/gadgets.js';

export const at = (x, y, z) => ({ x, y, z });
export const lab = (o = {}) => { const { weather, seed = 5, ...room } = o, w = new World({ seed }); w.addRoom({ id: 'lab', min: { x: -14, y: 0, z: -14 }, max: { x: 14, y: 9, z: 14 }, ...room }); w.weather = weather; return w; };
export const who = (w, x, z, o = {}) => { const { y = 0, ...rest } = o, p = new Person(w, { name: 'Ada Quill', traits: { curious: 0, nervous: 0 }, ...rest, at: { x, y, z } }); p.wander = false; w.people.push(p); return p; };
export const hotel = (weather = 'clear') => { const c = makeContract(7), { world } = buildWorld({ ...c, weather, placements: [], guests: [], staff: [], grudges: [], evening: { ...c.evening, owners: [] } }); world.people = []; world.timers = []; return world; };
export const doing = (w, p, t, verb, s = 5, hold = 60) => { p.goUse(t, verb); for (let i = 0; i < s * 4 && p.using?.verb !== verb; i++) w.run(0.25); if (p.using) p.using.left = hold; w.run(0.2); return p.using?.thing === t; };
export const kinds = w => w.events.map(e => e.kind);
export const mine = (w, e) => !!e && w.web(e).some(c => c.kind === 'shot' || c.kind === 'gadget');
export const story = (w, p) => inspect(w, p, []).story.join(' ');
export const gadget = (w, id, hit) => { const r = fire(w, id, hit); if (!r.ok) throw new Error(r.why); return r; };
export const dir = (a, b) => ({ x: b.x - a.x || 0.01, y: 0, z: b.z - a.z || 0.01 });
