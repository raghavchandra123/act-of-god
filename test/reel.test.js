import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES } from '../src/actors/cast.js';
import { buildProps } from '../src/actors/props.js';
import { createActor } from '../src/actors/people.js';
import { DT, World } from '../src/sim/world.js';
import { at, gadget, hotel, lab, who } from './bench.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps();

const NAMES = ['Mei Brandt', 'Bob Drax', 'Zadie Quill', 'Anton Moss', 'Ingrid Szabo', 'Tobias Quill'], ALL = ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'foreL', 'foreR'], FARS = [0, 0.15, 0.4, 0.9, 1.4, 2], STILL = 0.15, WALKS = 1, LASTS = 1.5;
const body = a => { a.root.updateMatrixWorld(true); return Object.fromEntries(ALL.map(n => [n, a.human.bones[n].getWorldPosition(new THREE.Vector3())])); };
// Sets p.reels and moves p.pos the way src/sim/quarrel.js does after a blow with something heavy.
function struck(k, far, turned = 0, put = null) {
  const w = lab(), p = who(w, 0, 0, { name: NAMES[k % 6] }), a = createActor(p), h = k * 1.1, d = at(Math.sin(h), 0, Math.cos(h)); p.yaw = h + Math.PI + turned; put?.(w, p, d); p.freeze = 99; for (let i = 0; i < 25 + k * 7; i++) { w.step(); a.update(DT, p, w); }
  const from = { ...p.pos }, R = p.reels = { dir: d, far, since: w.time, until: w.time + LASTS, cause: null }; p.falling = true;
  return { w, p, a, d, R, from, along: q => (q.x - from.x) * d.x + (q.z - from.z) * d.z, step(more) { w.step(); if (p.reels) { const s = far * Math.min(1, Math.max(0, w.time - R.since - STILL) / WALKS); p.pos = { x: from.x + d.x * s, y: from.y, z: from.z + d.z * s }; } more?.(); a.update(DT, p, w); return w.time - R.since; } };
}
const CASES = FARS.flatMap(far => [...Array(8).keys()].map(k => [k, far, [0, 0.5, -0.5, 1.05][k % 4]]));

test('a heavy blow throws head and shoulders back, three steps carry them off, and they teeter at the end', () => {
  const wrong = [], worst = { head: 9, slip: 0, fast: 0, arms: 9 };
  for (const [k, far, turned] of CASES) {
    const S = struck(k, far, turned), label = `${far} m, moment ${k}, ${S.p.name}`, modes = new Set(), ups = { L: false, R: false }, span = { L: [9, -9], R: [9, -9] }, lean = []; let was = body(S.a), steps = 0, slip = 0, head = -9, fast = 0, which = '', wide = 0, frames = 0; const rest = Math.min(was.footL.y, was.footR.y);
    for (let t = 0; t < LASTS - 2 * DT;) { const from = S.p.pos; t = S.step(); const J = body(S.a), own = S.along(S.p.pos) - S.along(from); modes.add(S.a.mode); frames++; const off = q => S.along(q) - S.along(J.hips); if (t < 0.3) head = Math.max(head, off(J.head));
      for (const j of ALL) { const v = (J[j].distanceTo(was[j]) - own) * 60; if (v > fast) { fast = v; which = `${j} after ${t.toFixed(2)} s`; } }
      for (const s of ['L', 'R']) { const y = J[`foot${s}`].y; if (y > 0.155 && !ups[s]) { ups[s] = true; if (t < 1.2) steps++; } else if (y < 0.125) ups[s] = false; if (t > 0.35) { span[s][0] = Math.min(span[s][0], J[`hand${s}`].y); span[s][1] = Math.max(span[s][1], J[`hand${s}`].y); } }
      for (const n of ['footL', 'footR']) if (J[n].y < rest + 0.008 && was[n].y < rest + 0.008) slip += Math.hypot(J[n].x - was[n].x, J[n].z - was[n].z); if (t > 0.35 && Math.min(J.handL.distanceTo(J.chest), J.handR.distanceTo(J.chest)) > 0.36) wide++; if (t > 1.15) lean.push(S.along(J.chest) - S.along(J.footL.clone().add(J.footR).multiplyScalar(0.5))); was = J; }
    const arms = Math.min(span.L[1] - span.L[0], span.R[1] - span.R[0]), sway = Math.max(...lean) - Math.min(...lean); worst.head = Math.min(worst.head, head); worst.slip = Math.max(worst.slip, slip); worst.fast = Math.max(worst.fast, fast); worst.arms = Math.min(worst.arms, arms);
    if (modes.size !== 1 || !modes.has('reels')) { wrong.push(`${label}: drawn as ${[...modes]}`); continue; } if (head < 0.22) wrong.push(`${label}: head ${head.toFixed(2)} m behind the hips`); if (steps < 2 || steps > 4) wrong.push(`${label}: ${steps} steps`); if (slip > 0.15) wrong.push(`${label}: feet slide ${slip.toFixed(2)} m`); if (arms < 0.4) wrong.push(`${label}: arms swing over ${arms.toFixed(2)} m`); if (wide < 0.8 * (frames - 21)) wrong.push(`${label}: arms out for ${wide} of ${frames} frames`);
    if (Math.max(...lean) < 0.12 || sway < 0.06) wrong.push(`${label}: teeters over ${sway.toFixed(2)} m, at most ${Math.max(...lean).toFixed(2)} m past the feet`); if (fast > 12) wrong.push(`${label}: ${which} at ${fast.toFixed(1)} m/s`); S.w.physics.free();
  }
  assert.deepEqual(wrong.slice(0, 24), [], `${wrong.length} faults in ${CASES.length} runs; ${JSON.stringify(worst)}`);
});

test('the stagger turns into whatever ends it without a jump: a knock, a death, or an early end', () => {
  const wrong = []; for (const [name, end] of [['knock', (p, d, w) => p.knock(4, w.emit('clubs', { thing: w.add('back_bar', at(p.pos.x + d.x * 6, 0, p.pos.z + d.z * 6)), part: 'bottles', at: { ...p.pos }, loud: 0.4 }))], ['death', (p, d, w) => p.die('cracked their head', w.emit('clubs', { at: { ...p.pos }, loud: 0.4 }))], ['early', () => {}]]) for (let k = 0; k < 12; k++) {
    const S = struck(k, [1.2, 0][k % 2]), label = `${name} ${k}`, stop = name === 'early' ? 0.7 : LASTS; let was = null, jump = 0, which = '', mode = '', lies = 0; for (let i = 0; i < 200; i++) { const t = S.step(() => { if (S.p.reels && S.w.time >= S.R.since + stop) { S.p.reels = null; S.p.falling = false; S.p.freeze = 1; end(S.p, S.d, S.w); } }), J = body(S.a); if (was && t > stop - 0.05 && t < stop + 0.12) for (const j of ALL) { const v = J[j].distanceTo(was[j]); if (v > jump) { jump = v; which = j; } } was = J; if (t < stop + 0.05) mode = S.a.mode; if (['knock', 'death'].includes(name) && t < stop + 1.1) lies = S.along(J.head) - S.along(J.footL); }
    if (jump > 0.2) wrong.push(`${label}: ${which} jumps ${jump.toFixed(2)} m`); if (mode === 'reels' || S.a.mode === 'reels') wrong.push(`${label}: still reels`); if (['knock', 'death'].includes(name) && lies < 0.5) wrong.push(`${label}: lies with the head ${lies.toFixed(2)} m in the direction of the blow`); S.w.physics.free();
  }
  assert.deepEqual(wrong, []);
});

test('whoever staggers into a railing goes over the top of it in one movement with the arms still up', () => {
  const wrong = [], worst = { jump: 0, arms: 9, bar: 9 }; for (let k = 0; k < 12; k++) {
    const w = hotel(), [room, x] = [['balcony_w', -10.5], ['balcony_e', 16.5], ['balcony_r', 25], ['balcony_r', 31]][k % 4], { min, max } = w.rooms.get(room), rail = w.add('balcony_railing', at(x, min.y, max.z - 0.06), { room }), p = who(w, x, 0.9, { y: 5, target: true, name: NAMES[(k + (k >> 2)) % 6] }), a = createActor(p), label = `moment ${k}, ${p.name}`, z0 = 0.9, far = max.z - 0.06 - rail.half.z - 0.2 - z0, top = rail.pos.y + rail.half.y; w.run(0.2); p.yaw = Math.PI + [0, 0.5, -0.5][k % 3]; p.freeze = 99; for (let i = 0; i < 20 + k * 5; i++) { w.step(); a.update(DT, p, w); }
    const R = p.reels = { dir: at(0, 0, 1), far, since: w.time, until: w.time + LASTS, cause: null }; p.falling = true; let was = null, jump = 0, which = '', arms = 9, bar = 9, tumbles = false; for (let i = 0; i < 240 && !p.dead; i++) { w.step(); const t = w.time - R.since; if (p.reels) { p.pos = { ...p.pos, z: z0 + far * Math.min(1, Math.max(0, t - STILL) / WALKS) }; if (w.time >= R.until) { p.reels = null; p.falling = false; p.fall(null, null, { dir: R.dir, speed: 4.5 }); } } a.update(DT, p, w); const J = body(a), after = t - LASTS; tumbles ||= a.mode === 'tumble';
      if (was && after > -0.05 && after < 0.3) { for (const n of ALL) { const v = J[n].distanceTo(was[n]); if (v > jump) { jump = v; which = `${n} ${after.toFixed(2)} s after`; } } if (after > 0) arms = Math.min(arms, (J.handL.y + J.handR.y) / 2 - J.chest.y); } if (was && after > 0) for (const n of ['hips', 'chest', 'head']) if (Math.abs(J[n].z - rail.pos.z) < 0.12 && J[n].y > min.y - 0.5) bar = Math.min(bar, J[n].y - top); was = J; }
    worst.jump = Math.max(worst.jump, jump); worst.arms = Math.min(worst.arms, arms); worst.bar = Math.min(worst.bar, bar); if (!tumbles) wrong.push(`${label}: does not go over`); if (jump > 0.2) wrong.push(`${label}: ${which} jumps ${jump.toFixed(2)} m`); if (arms < -0.12) wrong.push(`${label}: arms ${arms.toFixed(2)} m from the chest`); if (bar < -0.05) wrong.push(`${label}: ${bar.toFixed(2)} m from the top of the railing`); if (p.dead?.how !== 'fell') wrong.push(`${label}: ${p.dead?.how}`); w.physics.free();
  }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults; ${JSON.stringify(worst)}`); if (process.env.SHOW) console.log(JSON.stringify(worst));
});

test('a blast in the middle of the stagger throws them away from the blast, not along the blow', () => {
  const wrong = []; for (let k = 0; k < 8; k++) { const S = struck(k, 1.2), label = `moment ${k}`; let done = false, hips = 0, own = 0; for (let i = 0; i < 90; i++) { S.step(() => { if (!done && S.w.time >= S.R.since + 0.6) { done = true; S.p.reels = null; S.p.falling = false; own = S.along(S.p.pos); const q = S.p.pos; S.p.die('explosion', S.w.emit('explosion', { at: { x: q.x + S.d.x * 1.5, y: q.y + 0.4, z: q.z + S.d.z * 1.5 }, loud: 1 })); } }); if (done) hips = S.along(body(S.a).hips) - own; } if (hips > -0.3) wrong.push(`${label}: hips ${hips.toFixed(2)} m along the blow`); S.w.physics.free(); }
  assert.deepEqual(wrong, []);
});

// How far the skin reaches past the front of what stands there, below its top, split into trunk, arms and hem. A long gown is wider than the gap people stand in, so its hem is compared with how it hung before the blow.
function pokes(a, d, front, top, most, thick) {
  const m = a.human.mesh, names = new Map(Object.entries(a.human.bones).map(([n, q]) => [q, n])), P = m.geometry.attributes.position, I = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight, v = new THREE.Vector3(); m.skeleton.update();
  for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (v.y > top || v.y < 0.04) continue; const far = v.x * d.x + v.z * d.z - front; if (far < 0 || far > thick) continue; let b = 0; for (let q = 1; q < 4; q++) if (W.getComponent(i, q) > W.getComponent(i, b)) b = q; const n = names.get(m.skeleton.bones[I.getComponent(i, b)]) ?? '?', part = /^(arm|fore|hand|fing|thumb)/.test(n) ? 'arms' : /^(shin|foot|toe)/.test(n) ? 'hem' : 'trunk'; if (far > most[part][0]) most[part] = [far, n, v.y]; }
}
test('nobody staggers through what stands behind them: they lean over a railing and bump against a wall', () => {
  const wrong = [], worst = {}; for (const [name, type, top] of [['railing', 'balcony_railing', 1.04], ['wardrobe', 'wardrobe', 1.9], ['wall', null, 2.2]]) for (const far of [0, 0.4, 1.2]) for (let k = 0; k < 4; k++) {
    let t = null; const S = struck(k, far, 0, (w, p, d) => { if (!type) { const R = p.room, q = Math.abs(d.x) > Math.abs(d.z) ? 'x' : 'z'; d.x = q === 'x' ? Math.sign(d.x) : 0; d.z = q === 'z' ? Math.sign(d.z) : 0; p.pos = { x: 0, y: 0, z: 0, [q]: (d[q] > 0 ? R.max[q] : R.min[q]) - d[q] * (far + 0.22) }; p.yaw = Math.atan2(-d.x, -d.z); return; } t = w.add(type, at(0, 0, 0), { yaw: Math.atan2(-d.x, -d.z) }); const thick = Math.min(t.half.x, t.half.z); t.body.setTranslation({ x: d.x * (far + 0.22 + thick), y: t.pos.y, z: d.z * (far + 0.22 + thick) }, true); }), label = `${name} at ${far} m, ${S.p.name}`, front = S.from.x * S.d.x + S.from.z * S.d.z + far + 0.22, none = () => ({ trunk: [0, '', 0], arms: [0, '', 0], hem: [0, '', 0] }), most = none(), rest = none(), thick = type === 'balcony_railing' ? 0.1 : 9; body(S.a); pokes(S.a, S.d, front - far, top, rest, 9);
    for (let i = 0, time = 0; time < LASTS - 2 * DT; i++) { time = S.step(); if (i % 3 === 0 && time > 0.05) { body(S.a); pokes(S.a, S.d, front, top, most, thick); } } for (const n in most) { const w = (worst[name] ??= {}); w[n] = Math.max(w[n] ?? 0, +most[n][0].toFixed(3)); if (most[n][0] > ({ trunk: 0.05, arms: 0.05, hem: Math.max(0.05, rest.hem[0] + 0.05) })[n]) wrong.push(`${label}: ${most[n][1]} ${most[n][0].toFixed(2)} m inside at height ${most[n][2].toFixed(2)}, ${rest[n][0].toFixed(2)} before the blow`); } S.w.physics.free();
  }
  assert.deepEqual(wrong.slice(0, 14), [], `${wrong.length} faults; ${JSON.stringify(worst)}`); if (process.env.SHOW) console.log(JSON.stringify(worst));
});

test('somebody struck from behind stumbles forwards, and the drawing only reads the simulation', () => {
  const S = struck(1, 1.2, Math.PI), seen = p => JSON.stringify({ pos: p.pos, yaw: p.yaw, falling: p.falling, freeze: p.freeze, R: { ...p.reels, cause: 0 } }); let lean = -9; for (let t = 0; t < 1.4;) { t = S.step(); const before = seen(S.p); S.a.update(0, S.p, S.w); assert.equal(seen(S.p), before); const J = body(S.a); if (t > 0.3 && t < 1) lean = Math.max(lean, S.along(J.chest) - S.along(J.footL.clone().add(J.footR).multiplyScalar(0.5))); assert.equal(S.a.anim.way, 1); assert.equal(S.a.mode, 'reels'); } assert.ok(lean > 0.12, `${lean}`);
});

test('with the real rule one blow is one stagger, and what lies behind them takes over without a jump', () => {
  const wrong = []; for (const [name, stands, thing, then, x = 0] of [['open floor', null, null, 'ragdoll'], ['railing', 'balcony_railing', at(7.9, 6, 0), 'tumble', 6.4], ['fire', 'fireplace', at(2, 6, 0), 'flail'], ['hot tub', 'hot_tub', at(2.4, 6, 0), 'ragdoll'], ['wardrobe', 'wardrobe', at(1.2, 6, 0), 'ragdoll']]) for (let k = 0; k < 4; k++) {
    const w = new World({ seed: 5 + k }); w.addRoom({ id: 'hall', min: { x: -14, y: 6, z: -8 }, max: { x: 8, y: 11, z: 8 }, outdoors: true }); w.addRoom({ id: 'below', min: { x: -14, y: 0, z: -14 }, max: { x: 24, y: 6, z: 14 }, outdoors: true });
    const s = w.add('writing_desk', at(-6, 6, 0)), t = w.add(k % 2 ? 'candelabra' : 'champagne_bottle', at(-6, 6.9, 0)), a = who(w, -6, s.half.z + 0.4, { y: 6, name: 'Ada Quill', role: 'guest' }), b = who(w, x, 0, { y: 6, name: NAMES[k], role: 'guest', target: true }), label = `${name}, ${b.name}`; t.body.setTranslation({ x: -6, y: s.pos.y + s.half.y + t.half.y, z: s.half.z - t.half.z }, true); if (stands) { const q = w.add(stands, thing, stands === 'balcony_railing' ? { yaw: Math.PI / 2 } : {}); if (name === 'fire') q.lit = true; }
    a.feelings.set(b, -0.6); b.idle = 60; b.yaw = k * 1.3; w.run(0.2); const A = createActor(a), B = createActor(b), modes = new Set(); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 7.2 } }); let was = null, since = 0, ends = 0, next = '', jump = 0, which = ''; for (let i = 0; i < 960 && !(ends && w.time > ends + 0.3); i++) { w.step(); A.update(DT, a, w); B.update(DT, b, w); const J = body(B); if (b.reels) { since ||= w.time; modes.add(B.mode); } else if (since && !ends) { ends = w.time; next = B.mode; } if (since && w.time < (ends || w.time) + 0.12) for (const n of ALL) { const v = J[n].distanceTo(was[n]); if (v > jump) { jump = v; which = `${n} after ${(w.time - since).toFixed(2)} s`; } } was = J; }
    if (!ends) { wrong.push(`${label}: no blow`); continue; } if (Math.abs(ends - since - LASTS) > 0.03) wrong.push(`${label}: ${(ends - since).toFixed(2)} s`); if (modes.size !== 1 || !modes.has('reels')) wrong.push(`${label}: drawn as ${[...modes]}`); if (next !== then) wrong.push(`${label}: turns into ${next}`); if (jump > 0.2) wrong.push(`${label}: ${which} jumps ${jump.toFixed(2)} m`); w.physics.free();
  }
  assert.deepEqual(wrong, []);
});
