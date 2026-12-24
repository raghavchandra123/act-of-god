import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { arrives, catches, dangers, EYE } from '../src/sim/dangers.js';
import { at, hotel, lab, who } from './bench.js';

const PARKED = [['whisky_cask', 'chock'], ['grand_piano', 'wheel brake'], ['carving_station', 'wheel'], ['snowmobile', 'brake line', { outdoors: true }], ['signal_cannon', 'wheel chock', { outdoors: true }]];
const lanes = (w, t, part) => dangers(w, EYE, t).filter(d => d.part === part && d.rolls), shown = (w, t, part, p) => lanes(w, t, part).filter(d => catches(d, p));
const loose = (w, t, part, { d }) => w.shoot(t, part, { x: d.x, y: -0.1, z: d.z }, null, { x: t.pos.x, y: t.pos.y, z: t.pos.z + t.half.z }), dies = (w, p, s) => { for (let i = 1; i <= s * 20; i++) { w.run(0.05); if (p.dead) return i / 20; } return null; };
const scene = (type, part, k, o = {}, more = {}, build = () => lab({ seed: 5, ...o })) => { const w = build(), t = w.add(type, at(0, 0, 10)); w.run(0.3); const { from, d } = lanes(w, t, part)[0].rolls, p = who(w, from.x + d.x * k, from.z + d.z * k, more); w.run(0.1); return { w, t, p, from, d }; };

for (const [type, part, o] of PARKED) test(`${type}: whoever stands in its way is marked as far as it rolls hard enough to kill, and the time is right`, () => {
  for (const k of [2, 5.5, 9, 11.5]) { const { w, t, p, d } = scene(type, part, k, o); p.freeze = 99; const [mark] = shown(w, t, part, p); assert.ok(mark, `no mark at ${k} m`); const says = arrives(mark, p); loose(w, t, part, { d }); const s = dies(w, p, says + 2); assert.ok(s, `alive at ${k} m`); assert.ok(Math.abs(s - says) < 0.35, `${k} m: said ${says.toFixed(2)} s, was ${s.toFixed(2)} s`); w.physics.free(); }
});
test('where it has become too slow to kill, nobody is marked', () => {
  const { w, t, p } = scene('whisky_cask', 'chock', 18); assert.equal(shown(w, t, 'chock', p).length, 0); w.physics.free();
});
for (const [type, part, o] of PARKED) test(`${type}: what is light is pushed along and the lane goes on behind it, what is heavy ends it`, () => {
  const ends = {}; for (const other of ['dining_chair', 'billiard_table']) for (const [more, marked] of [[-0.4, true], [0.9, false]]) {
    const w = lab({ seed: 5, ...o }), t = w.add(type, at(0, 0, 10)); w.run(0.3); const { from, d } = lanes(w, t, part)[0].rolls; w.add(other, at(from.x + d.x * 2.5, 0, from.z + d.z * 2.5)); w.run(0.3); const [l] = lanes(w, t, part), end = Math.hypot(l.span.x, l.span.z) + l.r + (l.spot.x - from.x) * d.x + (l.spot.z - from.z) * d.z + 0.1; ends[other] = end;
    if (other === 'billiard_table' && marked) { w.physics.free(); continue; } const k = end + more + (other === 'billiard_table' ? 1.2 : 0), p = who(w, from.x + d.x * k, from.z + d.z * k); p.freeze = 99; w.run(0.1); const says = `${other}, lane ${end.toFixed(1)} m, stands at ${k.toFixed(1)} m`; assert.equal(shown(w, t, part, p).length, marked ? 1 : 0, says); loose(w, t, part, { d }); assert.equal(!!dies(w, p, 9), marked, says); w.physics.free();
  }
  assert.ok(ends.dining_chair > 2.5 && ends.billiard_table < 2.5, JSON.stringify(ends));
});
test('through an opening it rolls on: one lane in each room, and whoever stands in the next one is marked and dies', () => {
  const build = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: at(-8, 0, 2), max: at(8, 5, 14) }); w.addRoom({ id: 'next', min: at(-8, 0, -14), max: at(8, 5, 2) }); w.link('lab', 'next', at(0, 0, 2)); return w; };
  for (const [k, id] of [[4, 'lab'], [7.9, 'next'], [10, 'next']]) { const { w, t, p, d } = scene('whisky_cask', 'chock', k, {}, {}, build); assert.equal(p.room.id, id); p.freeze = 99; const all = lanes(w, t, 'chock'); assert.equal(all.map(l => l.room.id).join(' '), 'lab next'); const [mark] = shown(w, t, 'chock', p); assert.ok(mark, `${k} m`); const says = arrives(mark, p); loose(w, t, 'chock', { d }); const s = dies(w, p, 7); assert.ok(s && Math.abs(s - says) < 0.35, `${k} m: said ${says.toFixed(2)}, was ${s}`); w.physics.free(); }
});
for (const [type, part] of [['grand_piano', 'wheel brake'], ['carving_station', 'wheel']]) test(`${type}: too wide for a door, its lane ends at the frame`, () => {
  const build = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: at(-8, 0, 2), max: at(8, 5, 14) }); w.addRoom({ id: 'next', min: at(-8, 0, -14), max: at(8, 5, 2) }); w.link('lab', 'next', at(0, 0, 2)); return w; };
  const { w, t, p, d, from } = scene(type, part, 4, {}, {}, build), all = lanes(w, t, part); assert.equal(all.map(l => l.room.id).join(' '), 'lab'); const [l] = all, end = Math.hypot(l.span.x, l.span.z) + l.r + (l.spot.x - from.x) * d.x + (l.spot.z - from.z) * d.z + 0.1; assert.ok(Math.abs(end - (from.z - 2)) < 0.4, `ends at ${end.toFixed(2)}, frame at ${(from.z - 2).toFixed(2)}`); assert.equal(shown(w, t, part, p).length, 1); w.physics.free();
});
for (const [type, part] of [['signal_cannon', 'wheel chock'], ['snowmobile', 'brake line'], ['whisky_cask', 'chock']]) test(`${type}: through the glass front it rolls on, and whoever stands behind it is marked and dies`, () => {
  for (const [x, z] of [[-9.15, -1.5], [-7.05, -4], [-8.1, -4]]) {
    const w = hotel(), t = w.add(type, at(x, 0, 6), { room: 'terrace' }); w.run(0.3); const { from, d } = lanes(w, t, part)[0].rolls, p = who(w, from.x + d.x * (z - from.z) / d.z, z); p.freeze = 99; w.run(0.1); const [mark] = shown(w, t, part, p), note = `from x ${x}, stands at z ${z}`; assert.ok(mark, `no mark ${note}`); assert.equal(mark.room.id, 'dining'); const says = arrives(mark, p); loose(w, t, part, { d }); const s = dies(w, p, 7); assert.ok(s && Math.abs(s - says) < 0.35, `${note}: said ${says.toFixed(2)}, was ${s}`); w.physics.free();
  }
});
test('what stands right behind the glass still ends the lane', () => {
  const w = hotel(), t = w.add('signal_cannon', at(-9.15, 0, 6), { room: 'terrace' }); w.add('billiard_table', at(-9.6, 0, -2)); w.run(0.3); const all = lanes(w, t, 'wheel chock'), last = all.find(l => l.room.id === 'dining'); const p = who(w, -10, -4); w.run(0.1); assert.ok(!last || last.spot.z - Math.abs(last.span.z) - last.r > -1.4); assert.equal(shown(w, t, 'wheel chock', p).length, 0); w.physics.free();
});
test('beside the opening the wall ends it', () => {
  const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: at(-8, 0, 2), max: at(8, 5, 14) }); w.addRoom({ id: 'next', min: at(-8, 0, -14), max: at(8, 5, 2) }); w.link('lab', 'next', at(0, 0, 2)); const t = w.add('whisky_cask', at(0.6, 0, 10)); w.run(0.3); assert.equal(lanes(w, t, 'chock').map(l => l.room.id).join(' '), 'lab'); w.physics.free();
});
test('at the edge of a floor the lane ends', () => {
  const w = new World({ seed: 5 }); w.addRoom({ id: 'deck', min: at(-8, 3, 4), max: at(8, 8, 14), outdoors: true }); w.addRoom({ id: 'yard', min: at(-8, 0, -14), max: at(8, 8, 4), outdoors: true }); const t = w.add('whisky_cask', at(0, 3, 10), { room: 'deck' }); w.run(0.3);
  const all = lanes(w, t, 'chock'); assert.equal(all.length, 1); const { from, d } = all[0].rolls, up = who(w, from.x + d.x * 3, from.z + d.z * 3, { y: 3 }), down = who(w, from.x + d.x * 9, from.z + d.z * 9); w.run(0.1); assert.ok(catches(all[0], up)); assert.ok(!catches(all[0], down)); w.physics.free();
});
for (const [type, part, o] of PARKED) test(`${type}: whoever its corners catch right beside it is marked, however it stands, and nobody whom it misses`, () => {
  let dead = 0; const wrong = []; for (const yaw of [0, 0.5, -0.9]) for (const on of [-0.3, 0.1, 0.4]) for (const side of [-1.2, -0.9, -0.6, 0.6, 0.9, 1.2]) {
    const w = lab({ seed: 5, ...o }), t = w.add(type, at(0, 0, 10), { yaw }); w.run(0.3); const { from, d } = lanes(w, t, part)[0].rolls, p = who(w, from.x + d.x * on + d.z * side, from.z + d.z * on - d.x * side); if (t.gap({ ...p.pos, y: 0.5 }) < 0.2) { w.physics.free(); continue; }
    Object.assign(p, { freeze: 99, drunk: 0.6 }); w.run(0.05); const said = shown(w, t, part, p).length > 0; loose(w, t, part, { d }); w.run(4); const over = p.dead?.how === 'crushed'; dead += !!p.dead; if (over ? !said : said && !p.dead) wrong.push(`turned ${yaw}, ${on} on, ${side} beside: ${over ? 'run over, not marked' : 'marked and alive'}`); w.physics.free();
  }
  assert.ok(dead > 15, `only ${dead} died`); assert.equal(wrong.length, 0, wrong.join('; '));
});
test('whoever touches a parked thing is marked where it hits them, and not from behind or at a side it leaves', () => {
  let alive = 0, dead = 0, unsaid = 0; const wrong = []; for (const [type, part, o] of PARKED) for (const yaw of [0, 0.5]) for (let k = 0; k < 12; k++) for (const g of [0.03, 0.12]) {
    const w = lab({ seed: 5, ...o }), t = w.add(type, at(0, 0, 10), { yaw }); w.run(0.3); const { d } = lanes(w, t, part)[0].rolls, u = { x: Math.sin(k * Math.PI / 6), z: Math.cos(k * Math.PI / 6) }; let r = 0.2; while (t.gap({ x: t.pos.x + u.x * r, y: 0.5, z: t.pos.z + u.z * r }) < g) r += 0.01;
    const p = who(w, t.pos.x + u.x * r, t.pos.z + u.z * r); Object.assign(p, { freeze: 99, drunk: 0.6 }); w.run(0.05); const said = shown(w, t, part, p).length > 0; loose(w, t, part, { d }); w.run(4); if (p.dead) { dead++; if (!said) unsaid++; } else { alive++; if (said) wrong.push(`${type} turned ${yaw}, ${k * 30} degrees round, ${g} m off`); } w.physics.free();
  }
  assert.ok(alive > 60 && dead > 100, `${alive} alive, ${dead} dead`); assert.ok(wrong.length <= (dead - unsaid + wrong.length) * 0.05, `${wrong.length} marked and alive: ${wrong.join('; ')}`); assert.ok(unsaid <= dead * 0.05, `${unsaid} of ${dead} dead were not marked`);
});
