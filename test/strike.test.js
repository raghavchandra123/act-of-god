import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES } from '../src/actors/cast.js';
import { buildProps, createProp, hilt, LENGTH } from '../src/actors/props.js';
import { createActor } from '../src/actors/people.js';
import { HANDS } from '../src/actors/hands.js';
import { Crowd } from '../src/play/crowd.js';
import { shove } from '../src/sim/habits-outside.js';
import { DT } from '../src/sim/world.js';
import { at, lab, who } from './bench.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps();

const NAMES = ['Mei Brandt', 'Bob Drax', 'Zadie Quill', 'Anton Moss', 'Ingrid Szabo', 'Tobias Quill'], ALL = ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'foreL', 'foreR'];
const body = a => { a.root.updateMatrixWorld(true); return Object.fromEntries(ALL.map(n => [n, a.human.bones[n].getWorldPosition(new THREE.Vector3())])); };
const play = (w, a, p, s, each) => { for (let i = 0; i < Math.round(s * 60); i++) { w.step(); a.update(DT, p, w); each?.(i); } };

test('whoever is hit by a cart reels in the direction of the push with their arms out, and does not glide along at rest', () => {
  const wrong = [], worst = { lean: 9, hands: 9, fast: 0 };
  for (let k = 0; k < 24; k++) {
    const w = lab(), p = who(w, 0, 0, { name: NAMES[k % 6] }), a = createActor(p), label = `moment ${k}, ${p.name}`, d = at(Math.sin(k * 1.1), 0, Math.cos(k * 1.1)), hard = k % 3 === 0; p.yaw = k * 0.7; play(w, a, p, 0.4 + k * 0.13);
    shove(w, p, d, [1.2, 2.2, 3.4][k % 3], w.emit('butts', { at: { ...p.pos }, loud: 0.5 }), hard); let n = 0, lean = -9, hands = -9, was = body(a), fast = 0, which = '', modes = new Set();
    for (let i = 0; i < 120 && p.staggering; i++) { const from = { ...p.pos }; w.step(); a.update(DT, p, w); if (!p.staggering) break; n++; modes.add(a.mode); const J = body(a), own = Math.hypot(p.pos.x - from.x, p.pos.z - from.z) * 60, feet = J.footL.clone().add(J.footR).multiplyScalar(0.5); lean = Math.max(lean, (J.chest.x - feet.x) * d.x + (J.chest.z - feet.z) * d.z); hands = Math.max(hands, Math.min(J.handL.y, J.handR.y) - J.chest.y); for (const j of ALL) { const v = J[j].distanceTo(was[j]) * 60 - own; if (v > fast) { fast = v; which = `${j} in frame ${n}`; } } was = J; }
    worst.lean = Math.min(worst.lean, lean); worst.hands = Math.min(worst.hands, hands); worst.fast = Math.max(worst.fast, fast);
    if (n < 12) wrong.push(`${label}: reels for ${n} frames`); if (modes.size !== 1 || !modes.has('stagger')) wrong.push(`${label}: drawn as ${[...modes]}`); if (lean < 0.25) wrong.push(`${label}: chest ${lean.toFixed(2)} m past the feet`); if (hands < 0.05) wrong.push(`${label}: hands ${hands.toFixed(2)} m above the chest`); if (fast > 9) wrong.push(`${label}: ${which} at ${fast.toFixed(1)} m/s`);
    w.physics.free();
  }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults; ${JSON.stringify(worst)}`);
});
test('whoever a curling stone sweeps off the feet reels', () => {
  const w = lab(), p = who(w, 0, 0, { name: 'Mei Brandt' }), a = createActor(p), t = w.add('curling_stone', at(-2.4, 0, 0)); play(w, a, p, 0.5); w.roll(t); t.body.setLinvel(at(3.2, 0, 0), true); const modes = new Set(); let n = 0; play(w, a, p, 3, () => { if (p.staggering) { n++; modes.add(a.mode); } });
  assert.ok(n > 8, `${n} frames`); assert.deepEqual([...modes], ['stagger']);
});

const AT = { champagne_bottle: 0.95, candelabra: 1.1, cream_siphon: 0.95 }, STANDS = { knife_block: [1.10, 'knives', 'knife'], carving_station: [0.55, 'knife', 'knife'], crossed_swords: [1.55, 'blades', 'sword'], shaving_stand: [0.8, 'razor', 'razor'], back_bar: [1.8, 'bottles', 'bottle'] };
// Sets p.wields the way src/sim/quarrel.js does: he reaches, waits, strikes and lets go.
function rival(k, type, o = {}) {
  const w = lab(), part = STANDS[type]?.[1] ?? null, name = STANDS[type]?.[2] ?? null, turn = k * 1.3, A = who(w, 0, 0, { name: NAMES[k % 6] }), B = who(w, 0, 0, { name: NAMES[(k + 1 + (k >> 2)) % 6] }), d = at(Math.sin(turn), 0, Math.cos(turn)), far = 0.62 + (k % 5) * 0.07; B.pos = { x: d.x * far, y: 0, z: d.z * far }; B.yaw = turn + Math.PI;  B.freeze = A.freeze = 99;
  const side = turn - 1.1 - (k % 2) * 0.5, reach = o.reach ?? (type === 'back_bar' ? 0.62 + (k % 3) * 0.17 : 0.55 + (k % 3) * 0.1), t = w.add(type, at(Math.sin(side) * reach, 0, Math.cos(side) * reach), { yaw: side + Math.PI }); t.body.setTranslation({ x: t.pos.x, y: type === 'crossed_swords' ? 1.81 + (k % 5) * 0.12 : AT[type] ?? STANDS[type][0], z: t.pos.z }, true); t.body.setBodyType(1, true); t.collider.setSensor(true); A.yaw = k % 4 === 3 ? side + Math.PI - 0.1 : turn + (k % 3 - 1) * 0.8;
  const a = createActor(A), b = createActor(B), scene = new THREE.Scene(), mesh = new THREE.Mesh(); scene.add(a.root, b.root, mesh); const S = { w, A, B, a, b, t, name, part, mesh, d, side, kind: name === 'bottle' || !name ? 'heavy' : 'blade', step() { w.step(); if (A.wields && !part && w.time >= A.wields.since + 0.35) { const s = Math.sin(A.yaw), c = Math.cos(A.yaw); t.body.setTranslation({ x: A.pos.x + s * 0.42 - c * 0.16, y: 1.05, z: A.pos.z + c * 0.42 + s * 0.16 }, true); } a.update(DT, A, w); b.update(DT, B, w); mesh.position.copy(t.body.translation()); mesh.quaternion.copy(t.body.rotation()); if (a.grasp === t) a.hold(mesh); a.root.updateMatrixWorld(true); mesh.updateMatrixWorld(); } };
  for (let i = 0; i < 20 + k * 7; i++) S.step(); A.wields = { thing: t, part, kind: S.kind, on: B, since: w.time, at: null }; A.yaw = side; return S;
}
const PARTS = ['knife_block', 'carving_station', 'shaving_stand', 'crossed_swords', 'back_bar'], WHOLE = ['champagne_bottle', 'candelabra', 'cream_siphon'], joint = (a, n) => a.human.bones[n].getWorldPosition(new THREE.Vector3());
const fist = a => joint(a, 'handR').lerp(joint(a, 'fingR'), 0.9), tool = S => (S.name ? S.a.props[S.name] : S.mesh), hiltOf = S => (S.name ? { at: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), long: LENGTH[S.name] } : hilt(S.t)), ends = S => { const h = hiltOf(S), g = tool(S); g.updateWorldMatrix(true, false); return [g.localToWorld(h.at.clone()), g.localToWorld(h.at.clone().addScaledVector(h.axis, h.long))]; };

test('the hand closes on the thing where it stands, and from then on it never leaves the hand', () => {
  const wrong = [], worst = { reach: 0, slip: 0, fast: 0 }; for (const type of [...WHOLE, ...PARTS]) for (let k = 0; k < 12; k++) {
    const S = rival(k, type), label = `${type} ${k}`; let spot = null, reach = 9, slip = 0, turned = 0, was = null, J = body(S.a), fast = 0, which = ''; for (let i = 0; i < 90; i++) { S.step(); const now = body(S.a); for (const n of ['handR', 'foreR', 'handL', 'foreL']) { const v = now[n].distanceTo(J[n]) * 60; if (v > fast) { fast = v; which = `${n} after ${(i / 60).toFixed(2)}`; } } J = now; const held = S.w.time - S.A.wields.since; spot ??= S.a.arm?.spot.clone(); if (held > 0.25 && held < 0.42) reach = Math.min(reach, fist(S.a).distanceTo(spot)); if (held > 0.5) { const [g, e] = ends(S), way = e.sub(g).normalize(); slip = Math.max(slip, g.distanceTo(fist(S.a))); if (was) turned = Math.max(turned, way.angleTo(was)); was = way; if (S.name && !tool(S).visible) wrong.push(`${label}: not in the hand`); } }
    worst.reach = Math.max(worst.reach, reach); worst.slip = Math.max(worst.slip, slip); worst.fast = Math.max(worst.fast, fast); if (fast > 14) wrong.push(`${label}: ${which} s at ${fast.toFixed(1)} m/s`); if (reach > 0.09) wrong.push(`${label}: hand ${(reach * 100).toFixed(0)} cm from it`); if (slip > 0.06) wrong.push(`${label}: slips ${(slip * 100).toFixed(0)} cm`); if (turned > 0.45) wrong.push(`${label}: turns ${turned.toFixed(2)} in a frame`); S.w.physics.free();
  } assert.deepEqual(wrong.slice(0, 24), [], `${wrong.length} faults; ${JSON.stringify(worst)}`);
});
test('the wind-up can be read from far away, and the blow lands at its time: a blade in the chest, a heavy thing on the head', () => {
  const wrong = [], worst = { raised: 9, miss: 0, fast: 0 }; for (const type of [...WHOLE, ...PARTS]) for (let k = 0; k < 12; k++) {
    const S = rival(k, type), { w, A, B, a, b } = S, label = `${type} ${k}`; for (let i = 0; i < 50 + k; i++) S.step(); const T = w.time + 1.2; A.wields.at = T; let raised = 0, own = 9, was = null, fast = 0, which = '', tip = 9, clear = 9;
    while (w.time < T + 0.45) { const near = w.time + DT; if (near >= T && !B.wasHit) { B.wasHit = true; const J = joint(b, S.kind === 'heavy' ? 'head' : 'chest'); if (S.kind === 'heavy') J.y += 0.12; S.goal = J; } S.step(); const x = w.time - T, h = fist(a), c = joint(a, 'chest'), head = joint(a, 'head'), [g, e] = ends(S), back = (c.x - h.x) * S.d.x + (c.z - h.z) * S.d.z;
      if (x > -0.6 && x < -0.12 && (S.kind === 'heavy' ? h.y > head.y + 0.12 && e.y > head.y + 0.2 : back > 0.02 && h.y > c.y)) raised++; if (Math.abs(x) < 0.05 && S.goal) { const line = new THREE.Line3(g, e), q = line.closestPointToPoint(S.goal, true, new THREE.Vector3()); tip = Math.min(tip, q.distanceTo(S.goal)); }
      const L = new THREE.Line3(g, e), q = L.closestPointToPoint(head.clone().setY(head.y + 0.05), true, new THREE.Vector3()); own = Math.min(own, q.distanceTo(head.clone().setY(head.y + 0.05))); const J = body(a); if (was) for (const n of ALL) { const v = J[n].distanceTo(was[n]) * 60; if (v > fast) { fast = v; which = `${n} at ${x.toFixed(2)}`; } } was = J; }
    worst.raised = Math.min(worst.raised, raised); worst.miss = Math.max(worst.miss, tip); worst.fast = Math.max(worst.fast, fast); if (raised < 18) wrong.push(`${label}: raised for ${raised} frames`); if (tip > (S.kind === 'heavy' ? 0.14 : 0.16)) wrong.push(`${label}: misses by ${(tip * 100).toFixed(0)} cm`); if (own < 0.13) wrong.push(`${label}: ${(own * 100).toFixed(0)} cm from his own head`); if (fast > 14) wrong.push(`${label}: ${which} s at ${fast.toFixed(1)} m/s`); w.physics.free();
  } assert.deepEqual(wrong.slice(0, 24), [], `${wrong.length} faults; ${JSON.stringify(worst)}`);
});
test('what he lets go falls to the floor: a drawn knife by itself, a real piece with its body, a bottle without a jump', () => {
  const wrong = []; for (const type of [...WHOLE, ...PARTS]) for (let k = 0; k < 6; k++) {
    const S = rival(k, type), { w, A, a, t } = S, label = `${type} ${k}`; for (let i = 0; i < 50; i++) S.step(); A.wields.at = w.time + 1.2; for (let i = 0; i < 102; i++) S.step(); let piece = null; if (S.name && k % 2) { piece = w.add('champagne_bottle', at(5, 0, 5)); } if (S.name) w.emit('drops_weapon', { who: A, thing: t, part: S.part, at: { ...A.pos }, ...(piece ? { piece } : {}) }); else { t.body.setBodyType(0, true); t.collider.setSensor(false); } A.wields = null;
    let was = tool(S).getWorldPosition(new THREE.Vector3()), jump = 0; for (let i = 0; i < 120; i++) { S.step(); const at_ = tool(S).getWorldPosition(new THREE.Vector3()); if (!piece) jump = Math.max(jump, at_.distanceTo(was)); was = at_; } if (a.arm || a.grasp) wrong.push(`${label}: still in the hand`); if (jump > 0.16) wrong.push(`${label}: jumps ${jump.toFixed(2)} m`); if (!piece && was.y > 0.4) wrong.push(`${label}: hangs at ${was.y.toFixed(2)} m`); if (S.name && !tool(S).visible) wrong.push(`${label}: gone`); if (piece && was.distanceTo(new THREE.Vector3().copy(piece.body.translation())) > 0.01) wrong.push(`${label}: not at the real piece`); w.physics.free();
  } assert.deepEqual(wrong.slice(0, 24), [], `${wrong.length} faults`);
});
test('whoever is knocked over with the weapon in hand lets go of it at once, and the simulation is only read', () => {
  for (const type of ['champagne_bottle', 'knife_block']) { const S = rival(3, type), { w, A, a } = S; for (let i = 0; i < 40; i++) S.step(); const before = JSON.stringify({ ...A.wields, thing: 0, on: 0 }), pos = { ...S.t.pos }; if (S.part) assert.deepEqual({ ...S.t.pos }, pos); for (let i = 0; i < 10; i++) a.update(DT, A, w); assert.equal(JSON.stringify({ ...A.wields, thing: 0, on: 0 }), before); A.knock(3, w.emit('butts', { at: A.pos })); A.wields = null; for (let i = 0; i < 60; i++) S.step(); assert.equal(a.grasp, null); assert.ok(!a.held.has('knife')); w.physics.free(); }
});
test('he reaches across a table without folding flat over it', () => {
  const wrong = []; for (const type of ['champagne_bottle', 'candelabra', 'shaving_stand']) for (const reach of [0.6, 0.75, 0.9]) for (let k = 0; k < 3; k++) { const S = rival(k, type, { reach }); let bow = 0, near = 9; for (let i = 0; i < 30; i++) { S.step(); const J = body(S.a), up = J.head.sub(J.hips); bow = Math.max(bow, Math.acos(up.y / up.length()) * 57.3); near = Math.min(near, fist(S.a).distanceTo(S.a.arm.spot)); } if (bow > 38 || near > 0.09) wrong.push(`${type} at ${reach} m, ${k}: bows ${bow.toFixed(0)} degrees, hand ${(near * 100).toFixed(0)} cm from it`); }
  assert.deepEqual(wrong, []);
});
test('a blade is pale metal and no mirror, so it can be seen in front of a dark dress in a dark room', () => {
  for (const n of ['knife', 'sword', 'razor']) { let pale = 0; createProp(n).traverse(o => { if (o.isMesh) pale = Math.max(pale, o.material.color.g * (1 - o.material.metalness)); }); assert.ok(pale > 0.4, `${n}: ${pale.toFixed(2)}`); }
});
test('while nobody holds anything there is one empty map, and no crowd or stage can be without it', () => {
  const w = lab(), p = who(w, 0, 0), group = new THREE.Group(), open = () => ({ groups: new Proxy({}, { get: () => group }) }), c = new Crowd(open(), w), run = (c, n) => { for (let i = 0; i < n; i++) { w.step(); c.update(DT, 1); } }; run(c, 5); assert.equal(HANDS.size, 0); const t = w.add('champagne_bottle', at(0.5, 0, 0.3)); p.wields = { thing: t, part: null, kind: 'heavy', on: p, since: w.time, at: null }; run(c, 40); assert.deepEqual([...HANDS.keys()], [t]);
  c.stage = open(); run(c, 1); assert.deepEqual([...HANDS.keys()], [t], 'a new stage'); const bare = Object.assign(Object.create(Crowd.prototype), { stage: open(), world: w, animals: { update() {} }, actors: c.actors, prev: new Map() }); run(bare, 1); assert.deepEqual([...HANDS.keys()], [t], 'a crowd without its constructor'); p.wields = null; run(c, 20); assert.equal(HANDS.size, 0); p.wields = { thing: t, part: null, kind: 'heavy', on: p, since: w.time, at: null }; run(c, 40); assert.equal(HANDS.size, 1); c.dispose(); assert.equal(HANDS.size, 0);
});
