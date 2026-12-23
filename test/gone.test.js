import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { THINGS } from '../src/sim/things.js';
import { HOLD } from '../src/sim/uses.js';

const verbs = Object.keys(HOLD).map(verb => [verb, Object.keys(THINGS).find(k => THINGS[k].draws.includes(verb))]).filter(([, kind]) => kind);

test('when an object vanishes while somebody uses it, they let go and the evening goes on', () => {
  const failed = []; let used = 0;
  for (const [verb, kind] of verbs) {
    const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: { x: -14, y: 0, z: -14 }, max: { x: 14, y: 12, z: 14 } });
    const t = w.add(kind, { x: 0, y: 0, z: 0 }), p = new Person(w, { name: 'Test', at: { x: 3, y: 0, z: 3 }, traits: {} }); p.wander = false; w.people.push(p);
    p.goUse(t, verb); for (let i = 0; i < 90 && p.using?.thing !== t; i++) w.run(0.1); if (p.using?.thing !== t) continue; w.run(0.5); if (p.using?.thing !== t) continue; used++;
    w.remove(t); try { w.run(2); } catch (e) { failed.push(`${verb} ${kind}: ${e.message}`); continue; } if (p.using?.thing === t) failed.push(`${verb} ${kind}: still holds on`);
  }
  assert.deepEqual(failed, []); assert.ok(used >= verbs.length * 0.6, `only ${used} of ${verbs.length} uses could be tried`);
});
