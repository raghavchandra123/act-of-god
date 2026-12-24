import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { World, DT, rng } from '../src/sim/world.js';
import { THINGS } from '../src/sim/things.js';
import { ROOMS } from '../src/sim/hotel.js';
import { dangers, picks, catches } from '../src/sim/dangers.js';
import { buildWorld, makeContract } from '../src/sim/contract.js';
import { planNight } from '../src/sim/evening.js';
import { weapon } from '../src/sim/quarrel.js';
import { inspect } from '../src/sim/inspector.js';
import { effect, wields } from '../src/play/short.js';
import { loadModels, Props } from '../src/world/props.js';
import { Form, Pieces } from '../src/world/pieces.js';
import { markOf } from '../src/world/effects/plan.js';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES } from '../src/actors/cast.js';
import { buildProps } from '../src/actors/props.js';
import { HANDS } from '../src/actors/hands.js';
import { Aim } from '../src/play/aim.js';
import { createActor } from '../src/actors/people.js';
import { at, gadget, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), told = (w, kind) => w.events.find(e => e.kind === kind), all = (w, kind) => w.events.filter(e => e.kind === kind), until = (w, s, ok) => { for (let t = 0; t < s; t += DT) { w.step(); if (ok()) return true; } return false; };
const SOURCES = { carving_station: ['knife', 'knife', 0], knife_block: ['knives', 'knife', 0.9], crossed_swords: ['blades', 'sword', 1.3], shaving_stand: ['razor', 'razor', 0], back_bar: ['bottles', 'bottle', 0] }, BLADES = Object.keys(SOURCES).filter(k => k !== 'back_bar'), WHOLE = { candelabra: 0.9, champagne_bottle: 0.9 }, AWAY = at(0, 0, -1);
const hall = (seed = 5) => { const w = new World({ seed }); w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -8 }, max: { x: 14, y: 5, z: 8 } }); return w; };
function rival(type, { seed = 5, far = 9, z = 0, more } = {}) {
  const w = hall(seed), a = who(w, -6, 1, { name: 'Ada Quill', role: 'guest' }), b = who(w, -6 + far, z, { name: 'Bo Drax', role: 'guest', target: true }), high = SOURCES[type]?.[2] ?? WHOLE[type], desk = high === 0.9 && w.add('writing_desk', at(-6, 0, 0)), t = w.add(type, at(-6, high, 0));
  if (desk) { a.pos = { x: -6, y: 0, z: desk.half.z + 0.4 }; t.body.setTranslation({ x: -6, y: desk.pos.y + desk.half.y + t.half.y, z: desk.half.z - t.half.z }, true); } else a.pos = { x: -6, y: 0, z: t.half.z + 0.45 }; a.feelings.set(b, -0.6); b.idle = 99; more?.(w, a, b); w.run(0.2); return { w, a, b, t };
}
const angry = (w, a) => gadget(w, 'letter', { who: a, at: { ...a.pos, y: a.pos.y + 1.2 } }), armed = S => { angry(S.w, S.a); assert.ok(until(S.w, 4, () => S.a.wields?.held), `${S.t.type}: never took it`); return S.a.wields.thing; };
const still = (w, t) => { const v = t.body.linvel(); return Math.hypot(v.x, v.y, v.z) < 0.05; }, lies = (w, t) => { const low = t.nearest({ ...t.pos, y: -99 }); return low.y < 0.06 || [low, { ...t.pos, y: low.y }].some(p => w.near(p, 0.12, o => o !== t).length > 0); };

test('what somebody takes as a weapon is a thing of its own in their hand, and where it came from still has the rest', () => {
  for (const [type, [part, name]] of Object.entries(SOURCES)) {
    const S = rival(type), { w, a, t } = S, before = w.things.size, k = armed(S); assert.equal(k.type, name, type); assert.notEqual(k, t); assert.equal(k.carrier, a); assert.equal(a.wields.part, null); assert.equal(a.wields.from, t); assert.ok(!k.owner, 'nobody misses it'); assert.equal(w.things.size, before + 1); assert.ok(flat(k.pos, a.pos) < 0.6 && k.pos.y > 0.8 && k.pos.y < 1.4, `${type}: ${JSON.stringify(k.pos)}`);
    const many = t.def.sets?.[part] ?? 1, p = t.parts[part]; assert.equal(p.broken, many === 1, type); if (many > 1) assert.equal(p.left, many - 1); const e = told(w, 'takes_weapon'); assert.equal(e.thing, t); assert.equal(e.part, part); assert.equal(k.cause, e); w.physics.free();
  }
});
test('a bullet at the blade in somebody\'s hand sends the blade off and leaves them unhurt, at any moment and from any side', () => {
  const wrong = []; for (const type of BLADES) for (let i = 0; i < 24; i++) {
    const S = rival(type, { seed: i + 1 }), { w, a } = S, label = `${type} ${i}`, k = armed(S); w.run(0.05 + i * 0.07); if (a.wields?.thing !== k) { wrong.push(`${label}: let go by himself`); continue; } const turn = (i % 7 - 3) * 0.22, from = { ...k.pos }; w.shoot(k, 'blade', at(Math.sin(turn), -0.02, -Math.cos(turn)));
    const let_go = told(w, 'drops_weapon'), off = told(w, 'blade_flies'); if (a.dead || a.down > 0 || told(w, 'hurt')) wrong.push(`${label}: hurt himself`); if (a.wields || k.carrier) wrong.push(`${label}: still holds it`); if (let_go?.thing !== k || let_go.who !== a) wrong.push(`${label}: nobody let go`); if (off?.thing !== k || off.cause !== told(w, 'shot')) wrong.push(`${label}: did not fly off`);
    if (k.gone || k.parts.blade.broken) wrong.push(`${label}: the blade is used up`); w.run(4); if (!off?.flew.thing && !off?.flew.who && flat(k.pos, from) < 1) wrong.push(`${label}: only ${flat(k.pos, from).toFixed(2)} m away with nothing in its way`); if (k.ghost || k.carrier) wrong.push(`${label}: not there for real`); if (!still(w, k) || !lies(w, k)) wrong.push(`${label}: does not lie, ${JSON.stringify(k.pos)}`); const { min, max } = w.rooms.get('hall'), out = Math.max(min.x - k.pos.x, k.pos.x - max.x, min.z - k.pos.z, k.pos.z - max.z, min.y - k.pos.y); if (out > 0.05 || k.room?.id !== 'hall') wrong.push(`${label}: ${out.toFixed(2)} m out of the room`); w.physics.free();
  } assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} faults`);
});
test('a blade stuck a finger deep in the wall or the floor still flies into the room and is not lost', () => {
  for (const [x, y, z] of [[-3, 0.6, -8.03], [-3, -0.03, -8.01], [4, -0.04, 2], [14.03, 1, 0]]) for (const type of ['knife', 'sword', 'razor']) { const w = hall(), k = w.add(type, at(x > 13 ? 13.5 : x, 1, z < -7 ? -7.5 : z)); w.run(0.02); k.body.setBodyType(1, true); k.body.setTranslation({ x, y, z }, true); for (const way of [AWAY, at(1, 0, -0.2), at(0.3, -0.6, -1)]) { w.shoot(k, 'blade', way); w.run(3); const { min, max } = w.rooms.get('hall'), p = k.pos; assert.ok(p.x > min.x - 0.05 && p.x < max.x + 0.05 && p.z > min.z - 0.05 && p.z < max.z + 0.05 && p.y > -0.05, `${type} from ${x}, ${y}, ${z}: ${JSON.stringify(p)}`); } w.physics.free(); }
});
test('it flies as a blade that is shot off a table does: the same people are hit, and never the one who held it', () => {
  let hits = 0; const wrong = []; for (const type of BLADES) for (let i = 0; i < 30; i++) {
    const S = rival(type, { seed: 40 + i }), { w, a } = S, k = armed(S); w.run(0.3 + (i % 5) * 0.1); if (a.wields?.thing !== k) continue; const spot = i % 3 ? 0.2 : 1.4, c = who(w, k.pos.x + (i % 2 ? spot : -spot), k.pos.z - 1.5 - (i % 4) * 0.5, { name: 'Cy Marl', role: 'guest' }); c.idle = 99; const here = { ...k.pos };
    const lab = hall(99); for (const o of w.things.values()) if (o !== k && !o.gone) lab.add(o.type, at(o.pos.x, o.pos.y - o.half.y, o.pos.z)).body.setBodyType(1, true); const kb = lab.add('knife_block', at(0, 0, 0)), d = who(lab, c.pos.x, c.pos.z, { name: 'Dee Marl' }), others = [a, S.b].map((p, n) => n && who(lab, p.pos.x, p.pos.z, { name: 'Eve' })); kb.body.setBodyType(1, true); lab.step(); d.pos = { ...c.pos }; others.forEach((o, n) => o && (o.pos = { ...[a, S.b][n].pos })); kb.body.setTranslation(here, true); let state = 7 + i; const same = () => { state = (state * 16807) % 2147483647; return state / 2147483647; }; w.random = same; w.shoot(k, 'blade', AWAY); state = 7 + i; lab.random = same; lab.shoot(kb, 'knives', AWAY);
    if (!!c.dead !== !!d.dead) wrong.push(`${type} ${i}: ${c.dead ? 'hit' : 'missed'}, off a table ${d.dead ? 'hit' : 'missed'}`); if (a.dead) wrong.push(`${type} ${i}: the holder`); if (c.dead) { hits++; assert.equal(c.dead.how, 'stabbed'); assert.ok(w.chain(c.dead.cause ?? told(w, 'death')).some(e => e.kind === 'shot') || w.web(told(w, 'death')).some(e => e.kind === 'shot')); } others.length = 0; w.physics.free(); lab.physics.free();
  } assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} faults`); assert.ok(hits > 30, `only ${hits} hits`);
});
test('the scope says before the shot what the blade in the hand does and who it reaches, and it is right', () => {
  let shown = 0, bare = 0; const wrong = []; for (const type of BLADES) for (let i = 0; i < 24; i++) {
    const S = rival(type, { seed: 80 + i }), { w, a, b } = S, k = armed(S); w.run(0.3 + (i % 5) * 0.1); if (a.wields?.thing !== k) continue; const c = who(w, k.pos.x + (i % 3 - 1) * 0.5, k.pos.z - 2 - (i % 4) * 0.4, { name: 'Cy Marl', role: 'guest', target: true }); b.target = false; c.idle = 99; const eye = at(k.pos.x, k.pos.y + 0.4, 100), list = dangers(w, eye).filter(d => d.thing === k); if (!list.length) { bare++; continue; }
    const d = list.find(d => d.part === 'blade'); assert.ok(d && d.kind === 'blade' && d.live, `${type} ${i}`); const said = effect(w, k, 'blade', d); assert.equal(said.icon, 'blade'); assert.equal(said.text, 'Flies off'); if (picks(d, a)) wrong.push(`${type} ${i}: points at the holder`); const sure = picks(d, c) && catches({ ...d, r: d.r * 0.6 }, c); if (!sure) continue; shown++; w.shoot(k, 'blade', at(k.pos.x - eye.x, k.pos.y - eye.y, k.pos.z - eye.z)); if (!c.dead) wrong.push(`${type} ${i}: promised and missed`); w.physics.free();
  } assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} faults`); assert.ok(shown > 30, `only ${shown} shown`); assert.ok(bare < 12, `${bare} without a sign`);
});
test('whatever a hand lets go of lies there for real: it can be shot, and the winch pulls it', () => {
  for (const [type, [, name]] of Object.entries(SOURCES)) for (let i = 0; i < 5; i++) {
    const S = rival(type, { seed: 120 + i }), { w, a } = S, k = armed(S); w.run(0.1 + i * 0.1); a.knock(4, w.emit('butts', { at: a.pos })); assert.ok(until(w, 0.3, () => !a.wields)); w.run(3); const label = `${type} ${i}`; assert.ok(!k.gone && !k.carrier && !k.ghost, label); assert.ok(still(w, k) && lies(w, k), `${label}: ${JSON.stringify(k.pos)}`); assert.ok(flat(k.pos, a.pos) < 2.5, label);
    const was = { ...k.pos }, to = at(was.x + (was.x > 0 ? -4 : 4), 0.1, was.z + 2); gadget(w, 'winch', { thing: k, part: Object.keys(k.parts)[0], at: was, to: { at: to, thing: null, wall: true } }); w.run(3); assert.ok(flat(k.pos, to) < flat(was, to) - 1.5, `${label}: the winch moved it ${flat(k.pos, was).toFixed(2)} m`); const n = w.events.length; w.shoot(k, Object.keys(k.parts)[0], AWAY); assert.ok(w.events.slice(n).some(e => e.kind === (name === 'bottle' ? 'shatter' : 'blade_flies') && e.thing === k), label); w.physics.free();
  }
});
test('the winch pulls any weapon out of a hand, from either end of the line, breaks nothing and hurts nobody; the scope says so', () => {
  for (const type of [...Object.keys(SOURCES), ...Object.keys(WHOLE)]) for (const first of [true, false]) { const S = rival(type, { seed: 61 }), { w, a } = S, k = armed(S), part = Object.keys(k.parts)[0], label = `${type} ${first}`; w.run(0.3); assert.equal(a.wields?.thing, k); const end = { kind: 'thing', thing: k, part, at: { ...k.pos } }, far = { kind: 'wall', wall: true, thing: null, at: at(k.pos.x + 3, 0.1, 6) }; assert.equal(wields(w, 'winch', end).text, 'Pulls it along', label); const n = w.events.length, [h, to] = first ? [end, far] : [far, end]; gadget(w, 'winch', { ...h, to }); w.run(2.5); const kinds = w.events.slice(n).map(e => e.kind);
    assert.ok(kinds.includes('dragged') && !kinds.includes('strung') && !kinds.includes('snap') && !kinds.includes('hurt'), `${label}: ${kinds}`); const e = w.events.slice(n).find(e => e.kind === 'drops_weapon'); assert.ok(e?.thing === k && e.who === a && w.chain(e).some(c => c.kind === 'gadget'), label); assert.equal(a.wields?.thing === k, false); assert.ok(k.gone || flat(k.pos, far.at) < flat(end.at, far.at) - 3, `${label}: pulled ${(flat(end.at, far.at) - flat(k.pos, far.at)).toFixed(1)} of ${flat(end.at, far.at).toFixed(1)} m`); w.physics.free(); }
});
test('an angry person picks a dropped weapon up from the floor, whatever it is, and uses it', () => {
  for (const type of [...Object.keys(SOURCES), ...Object.keys(WHOLE)]) for (let i = 0; i < 4; i++) {
    const S = rival(type, { seed: 160 + i, far: 11, z: 5 }), { w, a, b } = S, k = armed(S), label = `${type} ${i}`; w.run(0.1); a.knock(200, w.emit('butts', { at: a.pos })); w.run(2.5); assert.ok(!k.carrier && lies(w, k), label); k.body.setTranslation({ x: -6, y: k.half.y + 0.02, z: 1.6 }, true); w.run(0.5); a.pos = at(-13, 0, -7); if (!SOURCES[type] || S.t !== k) for (const o of [...w.things.values()]) if (o !== k) w.remove(o);
    const c = who(w, k.pos.x + 1.6, k.pos.z + 1.2, { name: 'Cy Marl', role: 'guest' }); c.feelings.set(b, -0.6); c.idle = 99; w.run(0.1); assert.equal(weapon(w, c.room, k.pos, new Set(), [c, b])?.thing, k, `${label}: not seen as a weapon`); angry(w, c); assert.ok(until(w, 8, () => c.wields?.held), `${label}: left it lying, ${w.events.slice(-6).map(e => e.kind)}`); assert.equal(c.wields.thing, k); assert.equal(k.carrier, c); assert.equal(w.events.findLast(e => e.kind === 'takes_weapon').who, c);
    assert.ok(until(w, 14, () => told(w, 'stabs') || told(w, 'clubs')), `${label}: never used it, ${w.events.slice(-6).map(e => e.kind)}`); const e = told(w, 'stabs') ?? told(w, 'clubs'); assert.equal(e.who, c); assert.equal(e.thing, k); w.physics.free();
  }
});
test('what lies on the floor and was never in a hand is still no weapon', () => {
  const w = hall(), t = w.add('champagne_bottle', at(0, 0, 0)), c = who(w, 0.4, 0.4), b = who(w, 5, 0); w.run(0.5); assert.equal(weapon(w, c.room, c.pos, new Set(), [c, b]), null); t.wielded = true; assert.equal(weapon(w, c.room, c.pos, new Set(), [c, b])?.thing, t); w.physics.free();
});
test('of two swords on the wall the second stays and arms the next one; when both are gone the wall is bare', () => {
  const S = rival('crossed_swords', { far: 11, z: 4 }), { w, a, b, t } = S, first = armed(S); w.run(0.1); a.knock(200, w.emit('butts', { at: a.pos })); w.run(1); a.pos = at(-13, 0, -7); first.body.setTranslation(at(12, 0.1, -7), true); assert.equal(t.parts.blades.broken, false); const c = who(w, -6.2, 0.7, { name: 'Cy Marl', role: 'guest' }); c.feelings.set(b, -0.6); c.idle = 99; w.run(0.1); angry(w, c); assert.ok(until(w, 4, () => c.wields?.held)); const second = c.wields.thing; assert.equal(second.type, 'sword'); assert.notEqual(second, first); assert.equal(c.wields.from, t); assert.equal(t.parts.blades.broken, true);
  c.knock(200, w.emit('butts', { at: c.pos })); w.run(1); second.body.setTranslation(at(12, 0.1, -6), true); assert.equal(weapon(w, a.room, at(-6, 0, 0.6), new Set(), [b]), null); assert.equal([...w.things.values()].filter(o => o.type === 'sword').length, 2); w.physics.free();
});
test('whoever has it shot away is still to blame for what he did before, and a stabbing still names him', () => {
  const S = rival('knife_block', { far: 4 }), { w, a, b } = S, k = armed(S); assert.ok(until(w, 12, () => b.dead)); assert.equal(b.dead.how, 'stabbed'); const r = inspect(w, b); assert.equal(r.framed, 'Ada Quill'); assert.ok(r.evidence.some(e => /Ada Quill/.test(e.text))); w.run(2); assert.ok(!k.carrier && !k.gone); w.physics.free();
});

globalThis.fetch = async path => new Response(readFileSync(`public/${path}`)); const models = await loadModels(), pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); } buildProps();
const surfaces = () => ({ state: () => ({ uHide: { value: 0 }, uGlow: { value: new THREE.Vector2(1, 0) }, uChar: { value: 0 }, uWet: { value: 0 }, uSeed: { value: 0 }, uSlide: { value: new THREE.Vector4(0, 0, 0, -1) }, uBuck: { value: 0 }, uBend: { value: new THREE.Vector4() } }), solid: () => ({ dispose() {} }), glass: () => ({ dispose() {} }) });
function drawn(S) {
  const { w } = S, groups = ROOMS.map(() => new THREE.Group()), props = new Props(models, surfaces(), groups), stage = { models, surfaces: props.surfaces, groups, props, effects: { shatter() {} } }, pieces = new Pieces(stage, rng(7)); for (const t of w.things.values()) props.add(t); pieces.open(w); w.listeners.push(e => { if (e.kind === 'appears') props.add(e.thing); pieces.hear(e, e.thing && props.views.get(e.thing.id)); });
  const people = [S.a, S.b], actors = people.map(p => createActor(p)); for (const a of actors) groups[0].add(a.root); return { props, pieces, actors, step() { w.step(); actors.forEach((a, i) => a.update(DT, people[i], w)); HANDS.clear(); for (const a of actors) if (a.grasp) HANDS.set(a.grasp, a); props.update(w, w.time); pieces.update(DT); groups[0].updateMatrixWorld(true); } };
}
test('every weapon has its shape in the hand and on the floor, as big as its rules say', () => {
  for (const [, name] of Object.values(SOURCES)) { const m = models.things[name], size = THINGS[name].size; assert.ok(m, name); assert.deepEqual(m.parts, THINGS[name].parts.map(p => p.name)); const b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position), d = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); [d.x, d.y, d.z].forEach((v, i) => assert.ok(Math.abs(v - size[i]) < 0.012, `${name}: ${v.toFixed(3)} for ${size[i]}`)); assert.ok(c.length() < 0.006, `${name}: off centre`); }
});
test('a thing has as many to take in the rules as in the picture', () => {
  for (const [type, def] of Object.entries(THINGS)) for (const [part, n] of Object.entries(def.sets ?? {})) { const f = new Form(models.things[type]), k = models.things[type].parts.indexOf(part); assert.equal(f.flying(def.parts.find(p => p.name === part), k).length, n, `${type} ${part}`); }
});
test('the hand goes down to a weapon on the floor, and it does not jump into the hand', () => {
  const wrong = []; for (const type of ['knife', 'sword', 'razor', 'bottle', 'champagne_bottle']) for (let i = 0; i < 20; i++) {
    const w = hall(i + 1), a = who(w, -6, 1, { name: i % 2 ? 'Ada Quill' : 'Bob Drax' }), b = who(w, 3, 0, { name: 'Bo Drax', target: true }), turn = i * 1.7, far = 0.35 + (i % 4) * 0.1, t = w.add(type, at(-6 + Math.sin(turn) * far, 0, 1 + Math.cos(turn) * far), { yaw: i * 0.9 }); t.wielded = true; a.feelings.set(b, -0.6); a.yaw = turn + (i % 3 - 1) * 0.6; b.idle = 99; const S = { w, a, b, t }, D = drawn(S), A = D.actors[0], label = `${type} ${i}`; for (let n = 0; n < 15; n++) D.step(); angry(w, a);
    let near = 9, jump = 0, was = null, head = 9, faced = 0; const mesh = D.props.views.get(t.id).mesh, palm = () => A.human.bones.handR.getWorldPosition(new THREE.Vector3()).lerp(A.human.bones.fingR.getWorldPosition(new THREE.Vector3()), 0.9); for (let n = 0; n < 80; n++) { D.step(); if (!a.wields) continue; const since = w.time - a.wields.since; if (since > 0.25 && since < 0.42) near = Math.min(near, palm().distanceTo(A.arm.spot)); if (was && since < 0.62 && Math.abs(A.yaw - faced) < 0.05) jump = Math.max(jump, mesh.position.distanceTo(was)); was = mesh.position.clone(); faced = A.yaw; head = Math.min(head, A.human.bones.head.getWorldPosition(new THREE.Vector3()).y); }
    if (near > 0.09) wrong.push(`${label}: hand ${(near * 100).toFixed(0)} cm from it at ${far.toFixed(2)} m`); if (jump > 0.2) wrong.push(`${label}: jumps ${(jump * 100).toFixed(0)} cm in a frame`); if (head < 0.55) wrong.push(`${label}: head down at ${head.toFixed(2)} m`); w.physics.free();
  } assert.deepEqual(wrong.slice(0, 24), [], `${wrong.length} faults`);
});
test('the weapon is drawn once, sits in the fist, and stays where it was when the hand opens', () => {
  const wrong = []; for (const type of Object.keys(SOURCES)) for (let i = 0; i < 20; i++) {
    const S = rival(type, { seed: 200 + i }), D = drawn(S), { w, a } = S, A = D.actors[0], label = `${type} ${i}`; for (let n = 0; n < 20 + i * 3; n++) D.step(); angry(w, a); let fist = 0, seen = 0, jump = 0, was = null; const palm = () => A.human.bones.handR.getWorldPosition(new THREE.Vector3()).lerp(A.human.bones.fingR.getWorldPosition(new THREE.Vector3()), 0.9);
    for (let n = 0; n < 120; n++) { D.step(); const g = a.wields; if (!g?.held) continue; const mesh = D.props.views.get(g.thing.id)?.mesh; if (!mesh) { wrong.push(`${label}: not drawn`); break; } if (w.time - g.since < 0.5) continue; seen++; const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position), p = palm().applyMatrix4(mesh.matrixWorld.clone().invert()); fist = Math.max(fist, box.distanceToPoint(p)); if (['knife', 'sword', 'bottle'].some(k => A.held.has(k))) { wrong.push(`${label}: drawn twice`); break; } }
    const k = a.wields?.thing; if (!k || seen < 20) { wrong.push(`${label}: held for ${seen} frames`); w.physics.free(); continue; } if (fist > 0.05) wrong.push(`${label}: ${(fist * 100).toFixed(0)} cm from the fist`); a.knock(4, w.emit('butts', { at: a.pos })); const m = D.props.views.get(k.id).mesh; for (let n = 0; n < 60; n++) { D.step(); if (was) jump = Math.max(jump, m.position.distanceTo(was)); was = m.position.clone(); } if (jump > 0.16) wrong.push(`${label}: jumps ${(jump * 100).toFixed(0)} cm`); if (!m.visible) wrong.push(`${label}: gone`); if (A.loose.some(l => ['knife', 'sword', 'razor', 'bottle'].includes(l.n))) wrong.push(`${label}: a second one falls`); w.physics.free();
  } assert.deepEqual(wrong.slice(0, 20), [], `${wrong.length} faults`);
});
test('the scope finds a weapon in a hand and one on the floor as easily as other small things', () => {
  for (const type of ['carving_station', 'crossed_swords', 'shaving_stand', 'back_bar']) {
    const S = rival(type, { seed: 31 }), D = drawn(S), { w, a } = S, camera = new THREE.PerspectiveCamera(34 / 6, 1.6, 0.5, 900); D.actors.forEach((A, i) => { A.person = [S.a, S.b][i]; }); for (let n = 0; n < 20; n++) D.step(); angry(w, a); for (let n = 0; n < 80; n++) D.step(); const k = a.wields.thing, mesh = D.props.views.get(k.id).mesh, ground = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, 16).translate(0, -0.2, 0)), stage = { hotel: [ground], hung: [], props: D.props, models, world: w }; ground.updateMatrixWorld(true);
    const share = (off, help) => { camera.position.set(k.pos.x, 10.3, 100); camera.lookAt(mesh.position); camera.updateMatrixWorld(true); const aim = new Aim(stage, { zoom: 6, camera, dir: camera.getWorldDirection(new THREE.Vector3()) }, new Map(D.actors.map(A => [A.person, A]))), open = (aim.ground = () => null), P = mesh.geometry.attributes.position, right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1); let found = 0, n = 0; assert.equal(open(), null); for (let i = 0; i < P.count; i += Math.max(1, Math.floor(P.count / 40))) for (let q = 0; q < 6; q++) { const at = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld).addScaledVector(right, Math.cos(q * 1.05) * off).addScaledVector(up, Math.sin(q * 1.05) * off), h = aim.cast(camera.position.clone(), at.sub(camera.position).normalize(), help); n++; if (h?.kind === 'thing' && h.thing === k && k.parts[h.part]) found++; } return found / n; };
    const held = share(0.008, true); assert.ok(held > 0.85, `${type} in the hand: ${(held * 100).toFixed(0)} in 100`); a.knock(60, w.emit('butts', { at: a.pos })); for (let n = 0; n < 150; n++) D.step(); assert.ok(!k.carrier); a.pos = at(-13, 0, -7); for (let n = 0; n < 5; n++) D.step(); const down = share(0.012, true); assert.ok(down > 0.9, `${type} on the floor: ${(down * 100).toFixed(0)} in 100`); w.physics.free();
  }
});
test('one sword leaves the wall in the picture too, and the other hangs on', () => {
  for (const [type, [part]] of Object.entries(SOURCES)) { const S = rival(type), D = drawn(S), { w, a, t } = S, many = t.def.sets?.[part] ?? 1; for (let n = 0; n < 10; n++) D.step(); const v = D.props.views.get(t.id), key = `${t.id} ${part}`, here = () => (!v.hidden.has(v.parts.indexOf(part)) ? many : D.pieces.fixed.has(key) ? D.pieces.few.get(key).length : 0); assert.equal(here(), many); angry(w, a); for (let n = 0; n < 180 && !a.wields?.held; n++) D.step(); for (let n = 0; n < 40; n++) D.step(); assert.ok(a.wields?.held, type); assert.equal(here(), many - 1, type); assert.equal(D.pieces.loose.length, 0, `${type}: nothing falls off`); w.physics.free(); }
});
test('a hotel is furnished as if the single weapons did not exist: none is ever among what is missing tonight, or stands about before somebody took it', () => {
  const loose = new Set(['knife', 'sword', 'razor', 'bottle']); for (let k = 0; k < 200; k++) { const { without } = planNight(rng(k)); assert.ok(without.size > 20, `evening ${k}`); assert.deepEqual([...without].filter(n => loose.has(n)), [], `evening ${k}`); }
  for (let k = 0; k < 6; k++) { const { world: w } = buildWorld(makeContract(k)); assert.deepEqual([...w.things.values()].map(t => t.type).filter(n => loose.has(n)), [], `evening ${k}`); w.physics.free(); }
});
test('a bullet leaves its mark on every surface there is, the edge of a blade included', () => {
  const names = [...new Set([...Object.values(models.things), ...Object.values(models.hotel)].flatMap(m => m.surfaces.map(s => s[0])))], none = names.filter(n => { try { return !markOf(n); } catch { return true; } }); assert.ok(names.includes('edge')); assert.deepEqual(none, []);
});
