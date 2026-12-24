import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import * as THREE from 'three'; import { page } from './page.js';
page('desk', 'hud', 'coach'); globalThis.fetch = async path => new Response(readFileSync(`public/${path}`));
const { Coach } = await import('../src/play/coach.js'), { Glow } = await import('../src/play/glow.js'), { loadModels } = await import('../src/world/props.js'), { wicks } = await import('../src/world/effects/plan.js'), { DOOR, lesson } = await import('./school.js'), { LESSONS } = await import('../src/sim/lessons.js');
const models = await loadModels();

test('the arrow points at the part itself: a bullet along it hits that part, also when the part is bent around something else', () => {
  for (const { id } of LESSONS) for (const role of Object.values(lesson(id).r)) {
    if (!role.thing || !role.part) continue; const { thing: t, part } = role, m = models.things[t.type], mesh = new THREE.Mesh(m.geometry), turn = t.body.rotation(), k = wicks(m, t.def).parts[part]; mesh.position.copy(t.pos); mesh.quaternion.set(turn.x, turn.y, turn.z, turn.w); mesh.updateMatrixWorld();
    const middle = new THREE.Vector3(k.x, k.y, k.z).applyMatrix4(mesh.matrixWorld), glow = new Glow(new THREE.Scene()), coach = Object.assign(Object.create(Coach.prototype), { glow, stage: { effects: { spot: () => ({ x: middle.x, y: middle.y, z: middle.z }) } } }); glow.show({ mesh, parts: m.parts, hidden: new Set() }, part, 1);
    const at = coach.spot(role), eye = new THREE.Vector3(DOOR.x, DOOR.y, DOOR.z), hit = new THREE.Raycaster(eye, new THREE.Vector3(at.x, at.y, at.z).sub(eye).normalize()).intersectObject(mesh)[0]; assert.equal(m.parts[m.geometry.attributes.surf.getY(hit?.face.a ?? 0)], part, `${id}: ${t.type}`);
  }
});
