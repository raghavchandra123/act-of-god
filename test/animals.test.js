import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/actors/pack.js';
import { registerAnimals, Animals, BUDGET, triangles } from '../src/actors/animals.js';
import { ROOMS } from '../src/sim/hotel.js';
import { World, DT } from '../src/sim/world.js';

const head = JSON.parse(readFileSync('public/animals.json')), attrs = decode(head, new Uint8Array(gunzipSync(readFileSync('public/animals.pak')))); registerAnimals(head, attrs);
const HOME = { dog: ['dog_kennel', 'lead clip'], horses: ['sleigh', 'harness'], bees: ['beehive', 'lid'], eel: ['aquarium', 'glass'], crows: ['bird_table', 'seed'] };
const yard = (seed = 5) => { const world = new World({ seed }); world.addRoom({ ...ROOMS.find(r => r.id === 'terrace') }); return { world, stage: { groups: ROOMS.map(() => new THREE.Group()), props: { views: new Map() } } }; };
const drawn = s => s.stage.groups.reduce((n, g) => n + g.children.length, 0);
const play = (s, seconds, each = () => {}) => { for (let i = 0; i < Math.round(seconds * 60); i++) { s.herd.mark(); s.world.step(); s.herd.update(DT, 1); each(i * DT); } };
const open = (type, at = { x: 0, y: 0, z: 7 }, seed) => { const s = yard(seed); s.thing = type && s.world.add(type, at); s.herd = new Animals(s.stage, s.world); return s; };
const loose = (kind, seed) => { const [type, part] = HOME[kind], s = open(type, undefined, seed); play(s, 0.5); s.world.shoot(s.thing, part); assert.equal(s.world.animals.length, 1); return s; };
const flock = (s, kind) => s.herd.packs.find(p => p.kind === kind);
const middle = p => p.rigs.reduce((v, r) => v.add(r.root.position), new THREE.Vector3()).divideScalar(p.rigs.length);
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('models: every animal is within its triangle budget and has all its bones', () => {
  for (const kind of ['dog', 'horse', 'goat', 'crow', 'eagle', 'eel']) assert.ok(triangles(kind) > BUDGET[kind] * 0.4 && triangles(kind) <= BUDGET[kind], `${kind}: ${triangles(kind)}`);
  for (const [kind, item] of Object.entries(head.items)) { const names = new Set(item.bones.map(b => b.name)); for (const b of item.bones) assert.ok(!b.parent || names.has(b.parent), `${kind} ${b.name}`); }
  for (const a of ['P', 'N', 'F']) assert.ok(attrs[a].every(Number.isFinite), a);
});

test('nothing is drawn or kept for a contract without animals', () => { for (const type of [null, 'snowman']) { const s = open(type); play(s, 0.2); assert.equal(s.herd.packs.length, 0); assert.equal(drawn(s), 0); } });

test('calm animals wait at their object until it lets them go', () => {
  for (const [type, kind, n] of [['dog_kennel', 'dog', 1], ['sleigh', 'horses', 2], ['bird_table', 'crows', 3], ['beehive', 'bees', 0], ['aquarium', 'eel', 1]]) {
    const s = open(type); play(s, 2); const p = flock(s, kind); assert.ok(p, type); assert.ok(p.rigs.length >= n, `${type} ${p.rigs.length}`); assert.ok(drawn(s) > 0); assert.equal(p.animal, null);
    for (const r of p.rigs) { const q = r.root.position; assert.ok(Math.hypot(q.x, q.z - 7) < 4.2, `${kind} waits ${Math.hypot(q.x, q.z - 7).toFixed(1)} m away`); }
  }
});
test('once let go, an animal is drawn loose and no longer at home', () => { for (const kind in HOME) { const s = loose(kind); play(s, 1); assert.ok(s.thing.fled, kind); assert.equal(s.herd.packs.length, 1, kind); assert.equal(s.herd.packs[0].animal, s.world.animals[0]); } });
test('an object whose animals have already gone is drawn without them', () => { const s = yard(), t = s.world.add('dog_kennel', { x: 0, y: 0, z: 7 }); t.fled = { kind: 'animal_loose' }; s.herd = new Animals(s.stage, s.world); play(s, 0.2); assert.equal(drawn(s), 0); });

test('calm animals do not stand in other objects or outside the terrace', () => {
  for (const at of [{ x: 0, y: 0, z: 7 }, { x: -38.5, y: 0, z: 13.5 }, { x: 32, y: 0, z: 14 }]) for (const type of ['sleigh', 'dog_kennel']) {
    const s = yard(); s.thing = s.world.add(type, at); const block = at.x === 0 && s.world.add('snowman', { x: 0, y: 0, z: type === 'sleigh' ? 10 : 8 }); s.herd = new Animals(s.stage, s.world); play(s, 0.3);
    for (const r of s.herd.packs[0].rigs) { const q = r.root.position; assert.ok(q.x > -40 && q.x < 34 && q.z > 0 && q.z < 16, `${type} at ${q.x.toFixed(1)} ${q.z.toFixed(1)}`); if (block) assert.ok(Math.hypot(q.x - block.pos.x, q.z - block.pos.z) > 0.6, `${type} in the snowman`); }
  }
});

test('the dog makes room for a guest at its kennel, greets them on its feet and lies down again', () => {
  for (const angle of [0, 0.5, 1.6, 3.1, -1.2]) {
    const s = open('dog_kennel'), room = s.world.rooms.get('terrace'), guest = { pos: { x: Math.sin(angle) * 1.15, y: 0, z: 7 + Math.cos(angle) * 1.15 }, room }, tick = n => { for (let i = 0; i < n * 60; i++) { s.herd.mark(); s.herd.update(DT, 1); assert.ok(Math.hypot(r.root.position.x, r.root.position.z - 7) > 0.95, 'walks round the kennel, not through it'); } }, r = flock(s, 'dog').rigs[0]; tick(2); assert.equal(r.lie, 1);
    s.world.people.push(guest); tick(5); const q = r.root.position, d = Math.hypot(q.x - guest.pos.x, q.z - guest.pos.z); assert.ok(d > 0.75 && d < 1.3, `${d.toFixed(2)} m from the guest at ${angle}`); assert.equal(r.lie, 0); assert.equal(r.gait, 'stand'); assert.ok(turned(r.root.rotation.y, Math.atan2(guest.pos.x - q.x, guest.pos.z - q.z)) < 0.3); s.world.people.length = 0; tick(9); assert.equal(r.lie, 1, `lies down again from ${angle}`);
  }
});
test('crows on the ground keep clear of a guest at the table', () => { const s = open('bird_table'), room = s.world.rooms.get('terrace'), p = flock(s, 'crows'), guest = { pos: { x: 0.85, y: 0, z: 7 }, room }; const tick = n => { for (let i = 0; i < n * 60; i++) { s.herd.mark(); s.herd.update(DT, 1); } }; tick(1); s.world.people.push(guest); tick(4); for (const r of p.rigs.slice(3)) assert.ok(Math.hypot(r.root.position.x - guest.pos.x, r.root.position.z - guest.pos.z) > 0.8); s.world.people.length = 0; });

test('loose animals are drawn exactly where the simulation has them', () => {
  for (const kind of ['dog', 'horses', 'bees']) for (const seed of [5, 11]) { const s = loose(kind, seed), a = s.world.animals[0], p = flock(s, kind); play(s, 8, t => { if (t < 1) return; const m = kind === 'bees' ? p.cloud.position : middle(p); assert.ok(Math.hypot(m.x - a.pos.x, m.z - a.pos.z) < 1e-3, `${kind} is ${Math.hypot(m.x - a.pos.x, m.z - a.pos.z).toFixed(3)} m off at ${t.toFixed(2)}`); }); }
});
test('the eel spills out in front of its tank and is then exactly where the simulation has it', () => { for (const seed of [5, 11, 23]) { const s = loose('eel', seed), a = s.world.animals[0], r = flock(s, 'eel').rigs[0], under = p => Math.abs(p.x) < 1.2 && Math.abs(p.z - 7) < 0.35; let clear = 0; play(s, 20, t => { const q = r.root.position, d = Math.hypot(q.x - a.pos.x, q.z - a.pos.z); assert.ok(d < 1.17, `${d}`); clear = Math.abs(a.pos.x - s.thing.pos.x) > 1.33 || Math.abs(a.pos.z - s.thing.pos.z) > 0.48 ? clear + DT : 0; if (t > 0.6 && t < 1.2) assert.ok(!under(q), 'still hidden under the cabinet'); if (clear > 1.6) assert.ok(d < 1e-3, `${d} m off`); }); } });
test('slow motion glides between simulation steps', () => { const s = loose('dog'), a = s.world.animals[0]; play(s, 1.5); s.herd.mark(); const was = { ...a.pos }; s.world.step(); const r = flock(s, 'dog').rigs[0]; for (const k of [0, 0.25, 0.5, 1]) { s.herd.update(DT / 4, k); assert.ok(Math.abs(r.root.position.x - (was.x + (a.pos.x - was.x) * k)) < 1e-3); } });

test('the dog and horses face where they run and never snap round', () => {
  for (const [kind, fastest] of [['dog', 10], ['horses', 7]]) { const s = loose(kind), a = s.world.animals[0], r = flock(s, kind).rigs[0]; let yaw = null, last = null, dir = 0, since = 0, facing = 0; play(s, 14, t => { const now = r.root.rotation.y; if (yaw !== null) assert.ok(turned(now, yaw) <= fastest * DT + 1e-6, `${kind} turned ${turned(now, yaw).toFixed(2)} in a frame`); yaw = now; if (last) { const d = Math.atan2(a.pos.x - last.x, a.pos.z - last.z), v = Math.hypot(a.pos.x - last.x, a.pos.z - last.z) / DT; since = v > 1 && turned(d, dir) < 0.02 ? since + DT : 0; dir = d; if (since > 0.75 && t > 1.7) { facing++; assert.ok(turned(now, d) < 0.25, `${kind} faces ${turned(now, d).toFixed(2)} away`); } } last = { ...a.pos }; }); assert.ok(facing > 60, `${kind} ${facing}`); }
});

const toe = (r, leg) => { r.root.updateMatrixWorld(true); return new THREE.Vector3(...r.toes[leg]).sub(r.rest[`${leg}3`]).applyMatrix4(r.bones[`${leg}3`].matrixWorld); }, LEGS = ['HL', 'HR', 'FL', 'FR'];
test('planted feet stay on the ground and do not slide', () => {
  for (const kind of ['dog', 'horses']) { const s = loose(kind), r = flock(s, kind).rigs[0], prev = {}; let planted = 0, slid = 0, off = 0, up = 0, low = 0; play(s, 9, t => { if (t < 1) return; let down = 0; for (const leg of LEGS) { const p = toe(r, leg), f = r.feet[leg]; low = Math.min(low, p.y); if (!f.air && prev[leg]) { planted++; down++; if (p.y > 0.04) off++; if (Math.hypot(p.x - prev[leg].x, p.z - prev[leg].z) > 0.02) slid++; } prev[leg] = f.air ? null : p; } if (!down) up++; }); assert.ok(low > -0.035, `${kind} is ${low.toFixed(3)} under the ground`); assert.ok(planted > 300, `${kind} ${planted}`); assert.ok(off / planted < 0.08, `${kind} floats in ${off} of ${planted}`); assert.ok(slid / planted < 0.12, `${kind} slides in ${slid} of ${planted}`); assert.ok(up > 10, `${kind} never leaves the ground at a run`); }
});
test('standing horses and the lying dog keep all four feet down', () => { for (const [type, kind] of [['sleigh', 'horses'], ['dog_kennel', 'dog']]) { const s = open(type); play(s, 1.5); let worst = 0, i = 0; play(s, 4, () => { if (i++ % 10) return; for (const r of flock(s, kind).rigs) for (const leg of LEGS) if (r.feet[leg].step >= 1) worst = Math.max(worst, Math.abs(toe(r, leg).y)); }); assert.ok(worst < 0.05, `${kind} ${worst.toFixed(3)}`); } });

test('no bone ever breaks, even at speed, paused or after the animal has tired', () => {
  for (const kind of ['dog', 'horses', 'eel']) { const s = loose(kind), p = flock(s, kind), ok = () => { for (const r of p.rigs) for (const n in r.bones) { const { position: a, quaternion: q } = r.bones[n]; assert.ok([a.x, a.y, a.z, q.x, q.y, q.z, q.w].every(Number.isFinite), `${kind} ${n}`); } }; play(s, 3); s.herd.update(0, 0.5); ok(); for (let i = 0; i < 60; i++) { for (let k = 0; k < 9; k++) s.world.step(); s.herd.mark(); s.herd.update(DT * 9, 1); } ok(); play(s, 36); ok(); assert.ok(s.world.animals[0].left <= 0); const at = p.rigs[0].root.position.clone(); play(s, 2); assert.ok(p.rigs[0].root.position.distanceTo(at) < 0.05); }
});
test('the lying dog folds its hind legs: hocks on the ground, knees forward', () => {
  const s = open('dog_kennel'); play(s, 3); const D = flock(s, 'dog').dog, at = n => D.root.worldToLocal(D.bones[n].getWorldPosition(new THREE.Vector3())); D.root.updateMatrixWorld(true); assert.equal(D.lie, 1);
  for (const l of ['HL', 'HR']) { const knee = at(`${l}1`), hock = at(`${l}2`), foot = at(`${l}3`); assert.ok(hock.y > 0.02 && hock.y < 0.10, `${l} hock ${hock.y.toFixed(3)}`); assert.ok(knee.z - hock.z > 0.18, `${l} knee ${(knee.z - hock.z).toFixed(3)} ahead`); assert.ok(foot.z - hock.z > 0.10, `${l} foot ${(foot.z - hock.z).toFixed(3)} ahead`); }
});

test('the dog dozes with its chin on its forelegs, not in the air or in the floor', () => {
  const s = open('dog_kennel'); play(s, 3); const D = flock(s, 'dog').dog; D.t = 4.71 / 0.21; play(s, 2); D.root.updateMatrixWorld(true); const chin = D.root.worldToLocal(D.bones.head.localToWorld(new THREE.Vector3(0, -0.092, 0.23))); assert.ok(chin.y > 0.06 && chin.y < 0.19, `chin ${chin.y.toFixed(3)}`); assert.ok(chin.z > 0.45, `chin ${chin.z.toFixed(3)} ahead`);
});

test('the sleigh takes its horses along while they are harnessed', () => { const s = open('sleigh'); play(s, 0.5); const p = flock(s, 'horses'), gap = () => middle(p).distanceTo(new THREE.Vector3(s.thing.pos.x, 0, s.thing.pos.z)), was = gap(); s.world.roll(s.thing); s.world.push(s.thing, { x: 0, y: 0, z: 1 }, 4, null); play(s, 0.8); assert.ok(s.thing.pos.z > 7.8, `${s.thing.pos.z}`); assert.ok(Math.abs(gap() - was) < 0.25, `${gap()} ${was}`); });

test('crows wheel around the point the simulation gives and then leave', () => {
  const s = loose('crows'), a = s.world.animals[0], p = flock(s, 'crows'), from = p.rigs.map(r => r.root.position.clone()); let high = 0, exact = 0; play(s, 6, t => { if (t < 2) return; const m = middle(p); for (const r of p.rigs) { const q = r.root.position; assert.ok(Math.hypot(q.x - a.pos.x, q.z - a.pos.z) < 4.8, `${Math.hypot(q.x - a.pos.x, q.z - a.pos.z)}`); assert.ok(q.y > 0.3 && q.y < 6); high = Math.max(high, q.y); } exact = Math.max(exact, Math.hypot(p.rigs[0].root.position.x - a.pos.x, p.rigs[0].root.position.z - a.pos.z)); assert.ok(Math.hypot(m.x - a.pos.x, m.z - a.pos.z) < 2.6); }); assert.ok(high > 1.5); assert.ok(exact < 1e-3, `${exact}`); p.rigs.forEach((r, i) => assert.ok(r.root.position.distanceTo(from[i]) > 0.5)); play(s, 48); assert.ok(p.rigs.every(r => !r.root.visible));
});
test('the eel glows blue only when it shocks somebody', () => { const s = loose('eel'), p = flock(s, 'eel'), r = p.rigs[0]; play(s, 1); assert.equal(r.shock.value, 0); s.world.emit('death', { at: r.root.position, how: 'electrocuted', cause: s.world.animals[0].cause }); let lit = 0; play(s, 0.5, () => { lit = Math.max(lit, r.shock.value); }); assert.ok(lit > 0.5); play(s, 1); assert.equal(r.shock.value, 0); });

test('drawing only reads: the simulation runs the same with and without it', () => {
  const run = watch => { const s = yard(3), k = s.world.add('dog_kennel', { x: 0, y: 0, z: 7 }), l = s.world.add('sleigh', { x: 9, y: 0, z: 6 }); s.world.add('beehive', { x: -8, y: 0, z: 6 }); s.world.add('bird_table', { x: -12, y: 0, z: 6 }); if (watch) s.herd = new Animals(s.stage, s.world); const go = n => { for (let i = 0; i < n; i++) { s.world.step(); if (watch) { s.herd.mark(); s.herd.update(DT, 1); } } }; go(60); s.world.shoot(k, 'lead clip'); s.world.shoot(l, 'harness'); go(400); return JSON.stringify([s.world.animals.map(a => [a.pos, a.yaw, a.left]), s.world.random(), s.world.events.length]); }; assert.equal(run(true), run(false));
});
test('closing a contract releases every animal', () => {
  const s = yard(); for (const [i, type] of ['dog_kennel', 'sleigh', 'beehive', 'bird_table', 'aquarium'].entries()) s.world.add(type, { x: -15 + i * 8, y: 0, z: 6 }); s.herd = new Animals(s.stage, s.world); play(s, 0.5); assert.ok(drawn(s) >= 10, `${drawn(s)}`); let freed = 0, coats = 0; const rigs = s.herd.packs.flatMap(p => p.rigs), count = rigs.length; for (const r of rigs) { const d = r.mesh.skeleton.dispose; r.mesh.skeleton.dispose = function () { freed++; d.call(this); }; r.mesh.material.addEventListener('dispose', () => coats++); } s.herd.dispose(); assert.equal(drawn(s), 0); assert.equal(freed, count); assert.equal(coats, count); assert.equal(s.herd.packs.length, 0); s.herd.update(DT, 1); assert.equal(drawn(s), 0);
});

test('stand-in goat and eagle: drawn at their thing, static parts hidden but still there to shoot', () => {
  const s = yard(), body = (x, z) => ({ at: { x, y: 0.6, z }, a: 0, translation() { return this.at; }, rotation() { return { x: 0, y: Math.sin(this.a / 2), z: 0, w: Math.cos(this.a / 2) }; } }), fake = (type, def, parts, x) => { const t = { type, def, parts: Object.fromEntries(parts.map(n => [n, { broken: false }])), body: body(x, 7), half: { x: 0.25, y: 0.6, z: 0.6 }, room: s.world.rooms.get('terrace'), get pos() { return this.body.at; }, id: type }; s.world.things.set(type, t); s.stage.props.views.set(type, { parts, state: { uHide: { value: 0 } }, mesh: { castShadow: true, geometry: new THREE.BoxGeometry().setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(96).fill(2), 4)) }, hidden: new Set() }); return t; };
  const goat = fake('mountain_goat', { roams: { speed: 2.1 } }, ['tether', 'bell', 'horns', 'coat'], 0), perch = fake('eagle_perch', { keeps: 'golden_eagle' }, ['leash', 'hood', 'eagle', 'perch'], 4); fake('floor_polisher', { roams: 5.5 }, ['brush'], 8); fake('parrot', { flies: true }, ['feathers'], 9); s.herd = new Animals(s.stage, s.world); const tick = (n, f = () => {}) => { for (let i = 0; i < n; i++) { s.herd.mark(); f(i); s.herd.update(DT, 1); } }; tick(30); assert.equal(s.herd.packs.length, 2); assert.equal(s.stage.props.views.get('mountain_goat').state.uHide.value, 0b1110); assert.equal(s.stage.props.views.get('eagle_perch').state.uHide.value, 0b0110); assert.equal(s.stage.props.views.get('mountain_goat').hidden.size, 0);
  goat.act = 'run'; goat.body.a = 0; tick(90, () => { goat.body.at.z += 5.5 * DT; }); const r = flock(s, 'mountain_goat').rigs[0]; assert.ok(Math.abs(r.root.position.z - goat.pos.z) < 1e-6); assert.equal(r.gait, 'run'); assert.equal(r.root.position.y, 0);
  perch.flown = true; const bird = fake('golden_eagle', { flies: { speed: 7 } }, ['talons', 'wings'], 4); bird.act = 'fly'; bird.body.at.y = 3; tick(60, () => { bird.body.at.x += 7 * DT; }); assert.equal(flock(s, 'eagle_perch').rigs[0].root.visible, false); const e = flock(s, 'golden_eagle').rigs[0]; assert.ok(Math.abs(e.root.position.x - bird.pos.x) < 1e-6); assert.ok(turned(e.root.rotation.y, Math.PI / 2) < 0.2); s.herd.dispose(); assert.equal(drawn(s), 0);
});
