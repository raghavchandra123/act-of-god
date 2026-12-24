import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROOMS } from '../src/sim/hotel.js';
import { FLUIDS } from '../src/sim/materials.js';
import { LIQUID, EDGE, place, over, pool, dress } from '../src/world/effects/puddles.js';

const drawn = (fluid, r, wobble) => EDGE.disc * (EDGE.at - wobble) * r;
test('a puddle is drawn as large as the rule says: nowhere more than an eighth beside the circle in which people slip', () => {
  for (const r of [0.28, 0.5, 0.8, 1.26, 1.55, 3, 5]) { const most = 0.5 * EDGE.wide + 0.5 * EDGE.fine / Math.max(r, 0.5) * 0.5, a = drawn('water', r, most) / r, b = drawn('water', r, -most) / r; assert.ok(a > 0.88 && b < 1.12, `${r} m: from ${a.toFixed(2)} to ${b.toFixed(2)} of the radius`); assert.ok(EDGE.disc > b / 1.02, 'the disc cuts it off'); }
});
test('every liquid that can make somebody slip has a look', () => { for (const [name, f] of Object.entries(FLUIDS)) if (f.slip && !f.airborne) assert.ok(LIQUID[name], name); });

const view = room => ({ r: 1.5, floor: room.min.y, room, flight: null, mesh: { position: new THREE.Vector3(), scale: new THREE.Vector3() }, u: { uBox: { value: new THREE.Vector4() } } }), room = id => ROOMS.find(r => r.id === id);
test('a puddle ends at the walls of the room in which it makes people slip', () => {
  for (const r of ROOMS) { const v = view(r); place(v, { id: 1, at: { x: r.min.x, y: r.min.y, z: r.max.z }, room: r, r: 1.5 }); const b = v.u.uBox.value; assert.ok(Math.abs(b.x - r.min.x) < 0.02 && Math.abs(b.y - r.min.z) < 0.02 && Math.abs(b.z - r.max.x) < 0.02 && Math.abs(b.w - r.max.z) < 0.02, r.id); }
});
test('on a rug it lies on top of the rug, beside it on the floor, and it follows when the rug is pulled away', () => {
  const hall = room('hall'), rug = { room: hall, pos: { x: 0, y: 0.015, z: -5 }, half: { x: 1, y: 0.015, z: 4.5 }, yaw: 0, def: { mount: 'floor' }, gone: false }, table = { ...rug, pos: { x: 0, y: 0.4, z: -5 }, half: { x: 1, y: 0.4, z: 0.5 } }, q = { id: 1, at: { x: 0.5, y: 0, z: -4 }, room: hall, r: 1 };
  assert.ok(Math.abs(over(q, [rug, table]) - 0.03) < 1e-9); assert.equal(over({ ...q, at: { x: 4, y: 0, z: -4 } }, [rug]), 0); assert.equal(over(q, [{ ...rug, gone: true }, table]), 0); assert.equal(over(q, [{ ...rug, pos: { x: 0, y: 1.2, z: -5 } }]), 0, 'a rug in the air');
  const v = view(hall); place(v, q, 0.03); assert.ok(v.mesh.position.y > 0.03 && v.mesh.position.y < 0.055); place(v, q, 0); assert.ok(v.mesh.position.y > 0.005 && v.mesh.position.y < 0.025);
});

const made = (id, more) => pool({ noise: null, lighting: { wrap: m => m }, envs: {}, time: { value: 0 } }, { id: 1, room: room(id), at: { x: 0, y: 0, z: 0 }, flight: null, frozen: true, snow: false, ...more });
test('ice is dark on the pale terrace and pale where the floor under it is dark: on the lake and on every balcony', () => {
  for (const r of ROOMS.filter(r => r.outdoors)) assert.equal(made(r.id).u.uPale.value, r.id === 'lake' || r.id.startsWith('balcony') ? 1 : 0, r.id); assert.ok(ROOMS.some(r => r.id.startsWith('balcony')) && room('lake') && room('terrace'));
});
test('on the red stairs every slippery liquid is either dark and thick or pale, and water darkens them as clearly as a floor', () => {
  const steps = name => { const v = dress({ flight: {}, mesh: {}, u: made('hall', { frozen: false }).u }, name); return { cover: v.u.uLook.value.x, tint: Math.max(v.u.uTintP.value.x ?? v.u.uTintP.value.r, v.u.uTintP.value.y ?? v.u.uTintP.value.g, v.u.uTintP.value.z ?? v.u.uTintP.value.b) }; };
  const weak = Object.entries(FLUIDS).filter(([, f]) => f.slip && !f.airborne).map(([n]) => n).concat('chocolate').map(n => [n, steps(n)]).filter(([, l]) => !(l.tint <= 0.045 && l.cover >= 0.8 || l.tint >= 0.3)); assert.ok(!weak.length, weak.map(([n, l]) => `${n} ${l.tint} ${l.cover}`).join(', '));
  assert.ok(steps('water').cover >= dress(made('hall', { frozen: false }), 'water').u.uLook.value.x);
});
