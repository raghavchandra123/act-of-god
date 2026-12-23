import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { at, lab, who, kinds } from './bench.js';

const facing = t => { const { x, y, z, w } = t.body.rotation(); return Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)); }, apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const AIMS = Object.entries(THINGS).filter(([, d]) => d.aims).map(([type, d]) => [type, d.parts.find(p => p.role === 'aim').name]), high = type => ({ ceiling: 7, wall: 2 })[THINGS[type].mount] ?? 0;
const turnt = t => { const { x, z } = t.half, c = Math.abs(Math.cos(facing(t))), s = Math.abs(Math.sin(facing(t))); return { x: x * c + z * s, z: x * s + z * c }; };

test('whatever is shot round turns its body in view, stays where it is and points where it looks', () => {
  assert.equal(AIMS.length, 7);
  for (const [type, part] of AIMS) for (const side of [1, -1]) for (const yaw of [0, 3]) {
    const w = lab(), t = w.add(type, at(0, high(type), 0), { yaw }); w.run(0.5); const from = { ...t.pos }, was = facing(t); w.shoot(t, part, { x: side, y: 0, z: -0.2 }); w.step(); w.step(); const label = `${type} ${side} ${yaw}`; assert.ok(apart(facing(t), was) < 0.15, `${label} jumped`); w.run(0.12); const half = apart(facing(t), was); assert.ok(half > 0.1 && half < 0.5, `${label} was at ${half} half way`); w.run(0.35);
    const by = apart(facing(t), was); assert.ok(by > 0.5 && by < 0.68, `${label} turned ${by}`); assert.ok(Math.sin(facing(t) - was) * side > 0, `${label} the wrong way`); assert.ok(apart(t.yaw, facing(t)) < 0.02, `${label} looks ${t.yaw} but points ${facing(t)}`); assert.ok(flat(t.pos, from) < 0.05 && Math.abs(t.pos.y - from.y) < 0.05, `${label} moved`); w.run(2); assert.ok(apart(facing(t), was) > 0.5 && apart(t.yaw, facing(t)) < 0.02, `${label} drifted`); w.physics.free();
  }
});
test('a second shot half way turns it further', () => { const w = lab(), t = w.add('telescope', at(0, 0, 0)); w.run(0.5); w.shoot(t, 'swivel', { x: 1, y: 0, z: -0.2 }); w.run(0.1); w.shoot(t, 'swivel', { x: 1, y: 0, z: -0.2 }); w.run(1.5); assert.ok(apart(facing(t), 1.2) < 0.15, `${facing(t)}`); assert.ok(apart(t.yaw, facing(t)) < 0.02); });
test('it never ends up inside a wall or what stands beside it', () => {
  const w = lab(), wall = -13.9; w.addWall(at(0, 2, -14.2), at(14, 2, 0.3)); const t = w.add('telescope', at(0, 0, wall + 0.62)), o = w.add('grand_piano', at(4, 0, 4)), u = w.add('telescope', at(4, 0, 4 + o.half.z + 0.62)); w.run(0.5); for (const x of [t, u]) w.shoot(x, 'swivel', { x: 1, y: 0, z: -0.2 }); w.run(2);
  assert.ok(t.pos.z - turnt(t).z > wall - 0.04, `into the wall by ${wall - t.pos.z + turnt(t).z}`); assert.ok(u.pos.z - turnt(u).z > o.pos.z + o.half.z - 0.04, 'into the piano'); for (const x of [t, u]) assert.ok(apart(x.yaw, facing(x)) < 0.02, `looks ${x.yaw}, points ${facing(x)}`);
});
test('what it fires goes the way it now points', () => { const w = lab(), t = w.add('confetti_cannon', at(0, 0, 0)), aside = who(w, 0, 4), hit = who(w, Math.sin(0.6) * 4, Math.cos(0.6) * 4); w.run(0.5); w.shoot(t, 'swivel', { x: 1, y: 0, z: -0.2 }); w.run(0.6); w.shoot(t, 'tank', { x: 0.1, y: 0, z: -1 }); const e = w.events.findLast(e => e.kind === 'launch'); assert.ok(e, kinds(w).join(' ')); w.run(0.5); assert.ok(!aside.dead); assert.ok(hit.dead || hit.down > 0 || hit.freeze > 0 || hit.fleeing || hit.reaction, kinds(w).join(' ')); });
test('a clamped thing that turns counts as awake, so the picture follows it', () => { for (const type of ['spotlight', 'security_camera']) { const w = lab(), t = w.add(type, at(0, high(type), 0)); w.run(1); assert.ok(t.fixed); w.shoot(t, 'swivel', { x: 1, y: 0, z: -0.2 }); for (let i = 0; i < 12; i++) { w.step(); assert.ok(!t.body.isSleeping(), `${type} sleeps while it turns`); } } });
