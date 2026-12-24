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
import { shove } from '../src/sim/quarrel.js';
import { DT } from '../src/sim/world.js';
import { at, hotel, lab, who } from './bench.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps();

const SPOTS = [['balcony_w', -10.5], ['balcony_e', 16.5], ['balcony_r', 25], ['balcony_r', 31]], NAMES = ['Mei Brandt', 'Bob Drax', 'Zadie Quill', 'Anton Moss', 'Ingrid Szabo', 'Tobias Quill'];
const ALL = ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'shinL', 'shinR', 'foreL', 'foreR'], BONES = [['head', 'chest'], ['chest', 'hips'], ['hips', 'shinL'], ['hips', 'shinR'], ['shinL', 'footL'], ['shinR', 'footR'], ['chest', 'foreL'], ['chest', 'foreR'], ['foreL', 'handL'], ['foreR', 'handR']];
const body = a => { a.root.updateMatrixWorld(true); return Object.fromEntries(ALL.map(n => [n, a.human.bones[n].getWorldPosition(new THREE.Vector3())])); };
const play = (w, a, p, s) => { for (let i = 0; i < Math.round(s * 60); i++) { w.step(); a.update(DT, p, w); } };
const railing = (w, room, x) => { const { min, max } = w.rooms.get(room), t = w.add('balcony_railing', at(x, min.y, max.z - 0.06), { room }); w.run(0.2); return t; };
const span = list => Math.max(...list) - Math.min(...list);

// Everything the body does from just before the fall until it has come to rest.
function film(w, a, p, after = 2.5, most = 10) {
  const all = []; let was = body(a), land = null; for (let i = 0; i < most * 60 && !(land && w.time > land + after); i++) { const from = { ...p.pos }; w.step(); a.update(DT, p, w); const S = p.plunge && { ...p.plunge }, J = body(a), pace = {}; if (all.some(f => f.S) && !S) land ??= w.time; if (!S && !land) { was = J; continue; }
    for (const n of ALL) pace[n] = J[n].distanceTo(was[n]) * 60; const fast = ALL.reduce((m, n) => (pace[n] > pace[m] ? n : m)); all.push({ t: w.time, S, J, q: a.human.bones.chest.getWorldQuaternion(new THREE.Quaternion()), mode: a.mode, seen: a.root.visible, fast: pace[fast], which: fast, own: Math.max(Math.hypot(p.pos.x - from.x, p.pos.y - from.y, p.pos.z - from.z) * 60, ...all.slice(-5).map(f => f.pace)), pace: Math.hypot(p.pos.x - from.x, p.pos.y - from.y, p.pos.z - from.z) * 60, pos: { ...p.pos } }); was = J; }
  const air = all.filter(f => f.S); return { all, air, lies: all.filter(f => !f.S) };
}
// Limbs that move about, a body that turns over, no jump on the way or at the landing, and then it lies there.
function reads(label, { all, air, lies }, wrong, { still = false, short = 20 } = {}) {
  if (air.length < short || !lies.length) { wrong.push(`${label}: no fall, ${air.length} frames`); return {}; }
  const quick = all.reduce((m, f) => (f.fast - f.own > m.fast - m.own ? f : m)), low = lies.at(-1), touch = lies.find(f => f.t > lies[0].t + 0.35) ?? low, drift = Math.hypot(low.J.hips.x - touch.J.hips.x, low.J.hips.z - touch.J.hips.z), free = air.filter(f => f.t > f.S.leaves + 0.1), rel = (n, m, some = air) => some.map(f => f.J[n].y - f.J[m].y), stirs = (n, m) => Math.max(...['x', 'y', 'z'].map(k => span(free.map(f => f.J[n][k] - f.J[m][k]))));
  if (quick.fast - quick.own > 11) wrong.push(`${label}: ${quick.which} moves at ${quick.fast.toFixed(1)} m/s when the fall is ${quick.own.toFixed(1)}, ${(quick.t - air[0].t).toFixed(2)} s in, ${quick.mode}`); if (low.J.hips.y > 0.36 || low.J.head.y > 0.5) wrong.push(`${label}: ends with hips at ${low.J.hips.y.toFixed(2)}, head at ${low.J.head.y.toFixed(2)}`); if (drift > 0.6) wrong.push(`${label}: slides ${drift.toFixed(2)} m after landing`);
  if (!still) { for (const n of ['handL', 'handR']) if (stirs(n, 'chest') < 0.4) wrong.push(`${label}: ${n} keeps still, ${stirs(n, 'chest').toFixed(2)} m`); for (const n of ['footL', 'footR']) if (stirs(n, 'hips') < 0.4) wrong.push(`${label}: ${n} keeps still, ${stirs(n, 'hips').toFixed(2)} m`); if (span(rel('head', 'hips')) < 0.4) wrong.push(`${label}: does not turn, ${span(rel('head', 'hips')).toFixed(2)} m`); const end = air.at(-1).J; if (Math.abs(end.head.y - end.hips.y) > 0.6) wrong.push(`${label}: lands upright, head ${(end.head.y - end.hips.y).toFixed(2)} m above the hips`); }
  return { quick: quick.fast - quick.own, drift };
}

test('whoever leans on a loosened railing tips over the edge head first, flails on the way down and lies where they land', () => {
  const wrong = [], worst = { quick: 0, drift: 0, tip: 9, floor: 9 }; for (let k = 0; k < 24; k++) { const w = hotel(), [room, x] = SPOTS[k % 4], lip = w.rooms.get(room).max.z, t = railing(w, room, x), p = who(w, x, 1, { y: 5, target: true, name: NAMES[(k + (k >> 2)) % 6] }), a = createActor(p), label = `moment ${k}, ${p.name}`; p.goUse(t, 'lean'); for (let i = 0; i < 20 && p.using?.verb !== 'lean'; i++) play(w, a, p, 0.25); play(w, a, p, 0.3 + k * 0.11); w.shoot(t, 'left bolt');
    const f = film(w, a, p), r = reads(label, f, wrong); if (!f.air.length) continue; worst.quick = Math.max(worst.quick, r.quick); worst.drift = Math.max(worst.drift, r.drift); if (f.air.some(g => g.mode !== 'tumble')) wrong.push(`${label}: ${f.air.find(g => g.mode !== 'tumble').mode} while falling`); const go = f.air.find(g => g.t >= g.S.leaves).J, tip = go.chest.z - (go.footL.z + go.footR.z) / 2; worst.tip = Math.min(worst.tip, tip); if (tip < 0.6) wrong.push(`${label}: chest only ${tip.toFixed(2)} m past the feet when they leave the edge`);
    for (const g of f.air) for (const n of ALL) if (g.J[n].z < lip - 0.03) { worst.floor = Math.min(worst.floor, g.J[n].y - 5); if (g.J[n].y < 5.02) { wrong.push(`${label}: ${n} in the floor at ${g.J[n].y.toFixed(2)}`); break; } } assert.equal(p.dead?.how, 'fell'); w.physics.free(); }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults; ${JSON.stringify(worst)}`);
});
test('whoever is shoved over a sound railing goes over the top of it, whichever way they face', () => {
  const wrong = [], worst = { quick: 0, drift: 0, bar: 9 }; for (let k = 0; k < 24; k++) { const w = hotel(), [room, x] = SPOTS[k % 4], t = railing(w, room, x), b = who(w, x, 1.0, { y: 5, target: true, name: NAMES[(k + (k >> 2)) % 6] }), o = who(w, x, 0.1, { y: 5, name: 'Bram Holt' }), a = createActor(b), label = `moment ${k}, ${b.name}`; b.yaw = [Math.PI, 0, Math.PI / 2, -2.4][(k >> 1) % 4]; b.idle = o.idle = 99; play(w, a, b, 0.4 + k * 0.07); const shot = w.emit('shot', { at: { x: x + 2, y: 6, z: 0.3 }, part: 'wall', loud: 0.1 }); shove(w, o, b, w.emit('argument', { who: o, with: b, at: o.pos, cause: shot }));
    const f = film(w, a, b), r = reads(label, f, wrong); if (!f.air.length) continue; worst.quick = Math.max(worst.quick, r.quick); worst.drift = Math.max(worst.drift, r.drift); const top = t.pos.y + t.half.y; assert.ok(t.fixed);
    for (const g of f.air.filter(q => q.t > f.air[0].t + 0.09)) for (const [m, n] of BONES) { const p = g.J[m], q = g.J[n], s = (t.pos.z - p.z) / (q.z - p.z); if (s < 0 || s > 1 || !Number.isFinite(s)) continue; const y = p.y + (q.y - p.y) * s - top; worst.bar = Math.min(worst.bar, y); if (y < -0.10) { wrong.push(`${label}: ${m} to ${n} ${(-y).toFixed(2)} m below the top bar, ${(g.t - g.S.leaves).toFixed(2)} s after the edge`); break; } } w.physics.free(); }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults; ${JSON.stringify(worst)}`);
});
test('whoever is knocked through a window stays a loose body all the way down and never stands up in the air', () => {
  const wrong = [], worst = { quick: 0, drift: 0, turn: 9 }; for (let k = 0; k < 20; k++) { const w = hotel(); w.run(0.1); const g = w.panes.find(q => q.room.id === 'library'), p = who(w, (g.x0 + g.x1) / 2, -0.8 - (k % 5) * 0.12, { y: 5, name: NAMES[k % 6] }), a = createActor(p), label = `moment ${k}, ${p.name}`; p.yaw = k * 0.9; play(w, a, p, 0.4 + k * 0.1); const e = w.emit('shove', { at: { ...p.pos } }); p.knock(6, e); w.hurl(p, at(0, 0, 1), 5.5, e);
    const f = film(w, a, p), r = reads(label, f, wrong, { still: true }); if (!f.air.length) continue; worst.quick = Math.max(worst.quick, r.quick); worst.drift = Math.max(worst.drift, r.drift); if (f.air.some(q => q.mode !== 'ragdoll')) wrong.push(`${label}: ${f.air.find(q => q.mode !== 'ragdoll').mode} in the air`); const turn = Math.max(...f.air.map(q => q.q.angleTo(f.air[0].q))); worst.turn = Math.min(worst.turn, turn); if (turn < 1) wrong.push(`${label}: does not turn, ${turn.toFixed(2)}`); w.physics.free(); }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults; ${JSON.stringify(worst)}`);
});
test('through the cellar hatch people drop upright between its sides, and in the laundry chute they are not drawn', () => {
  const wrong = []; for (let k = 0; k < 20; k++) { const w = hotel(), t = w.add('cellar_hatch', at(16, 0, -5)), p = who(w, 16, -5, { name: NAMES[k % 6] }), a = createActor(p); p.yaw = k; play(w, a, p, 0.3 + k * 0.1); w.shoot(t, 'bolt'); const { air } = film(w, a, p, 0.5); if (air.length < 30) { wrong.push(`moment ${k}: ${air.length} frames`); continue; } for (const g of air) for (const n of ALL) { const q = g.J[n]; if (q.y < -0.1 && (Math.abs(q.x - t.pos.x) > t.half.x + 0.05 || Math.abs(q.z - t.pos.z) > t.half.z + 0.05)) { wrong.push(`moment ${k}: ${n} in the side of the shaft at ${(q.x - t.pos.x).toFixed(2)}, ${(q.z - t.pos.z).toFixed(2)}`); break; } } assert.ok(!a.root.visible, 'still seen after the shaft'); w.physics.free(); }
  { const w = lab(); w.addRoom({ id: 'up', min: { x: -10, y: 13, z: -10 }, max: { x: 10, y: 17, z: 10 } }); const c = w.add('laundry_chute', at(0, 14, -9), { room: 'up' }), p = who(w, 0, 0, { y: 13 }), a = createActor(p); p.room = w.rooms.get('up'); w.shoot(c, 'flap'); p.goUse(c, 'open'); const { all, air } = film(w, a, p, 1, 20); assert.ok(air.length > 60); if (all.some(g => g.seen)) wrong.push('drawn in the chute'); w.physics.free(); }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults`);
});
test('whoever is shot on the way down goes limp, keeps falling and lies where they land', () => {
  const wrong = []; for (let k = 0; k < 20; k++) { const w = hotel(), [room, x] = SPOTS[k % 4], t = railing(w, room, x), p = who(w, x, 1, { y: 5, target: true, name: NAMES[k % 6] }), a = createActor(p), label = `moment ${k}`; p.goUse(t, 'lean'); for (let i = 0; i < 20 && p.using?.verb !== 'lean'; i++) play(w, a, p, 0.25); play(w, a, p, 0.4); w.shoot(t, 'left bolt'); for (let i = 0; i < 400 && !(p.plunge && p.pos.y < 4.8 - (k % 5) * 0.6); i++) play(w, a, p, DT); w.shootPerson(p, 'chest'); if (!p.dead) p.die('shot', null); const f = film(w, a, p); reads(label, f, wrong, { still: true, short: 8 });
    const late = f.air.slice(12), stir = late.length > 8 ? Math.max(...['handL', 'handR'].map(n => span(late.map(g => g.J[n].distanceTo(g.J.chest))))) : 0; if (stir > 0.12) wrong.push(`${label}: hands still wave, ${stir.toFixed(2)} m`); w.physics.free(); }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults`);
});
test('whoever lands on something soft lies there first and then gets up from that spot', () => {
  const wrong = []; for (let k = 0; k < 20; k++) { const w = hotel(), p = who(w, -10.5, 1.9, { y: 5, name: NAMES[k % 6] }), a = createActor(p), label = `moment ${k}, ${p.name}`; w.add('laundry_cart', at(-10.5, 0, 3.3)); play(w, a, p, 0.3 + k * 0.1); p.fall(w.emit('shove', { at: p.pos })); const f = film(w, a, p, 1); if (f.air.length < 30) { wrong.push(`${label}: ${f.air.length} frames`); continue; } if (p.dead) { wrong.push(`${label}: dead`); continue; } const quick = f.all.reduce((m, g) => (g.fast - g.own > m.fast - m.own ? g : m)); if (quick.fast - quick.own > 11) wrong.push(`${label}: ${quick.which} at ${quick.fast.toFixed(1)} m/s, ${quick.mode}`); for (let i = 0; i < 40 && (p.down > 0 || a.rise); i++) play(w, a, p, 0.5); play(w, a, p, 1); const J = body(a); if (J.head.y < 1.3) wrong.push(`${label}: head at ${J.head.y.toFixed(2)} m after getting up, ${a.mode}`); if (a.air) wrong.push(`${label}: still falling for the drawing`); w.physics.free(); }
  assert.deepEqual(wrong.slice(0, 16), [], `${wrong.length} faults`);
});
