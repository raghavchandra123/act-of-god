import test from 'node:test';
import assert from 'node:assert/strict';
import { at, hotel, kinds, lab, mine, story, who } from './bench.js';
import { route } from '../src/sim/nav.js';
import { buildWorld, makeContract } from '../src/sim/contract.js';

const door = w => w.add('revolving_door', { x: 3.5, y: 0, z: -1.4 }, { room: 'hall' }), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const walks = (w, p, to, seconds, each = () => {}) => { p.goTo(to, {}); for (let i = 0; i < seconds * 30 && !p.trapped && (p.path.length || p.goal); i++) { w.run(1 / 30); each(p); } return flat(p.pos, to) < 0.5; };
const inIt = (w, d, x = 3.5) => { const p = who(w, x, -6); walks(w, p, at(3.5, 0, 5), 20, () => { if (flat(p.pos, d.pos) < 0.7 && !d.jammed) w.shoot(d, 'bearing'); }); return p; };

test('door-round: people go through a revolving door the way it turns, in at one mouth and out at the other, never through its walls or its post', () => {
  for (const [from, to] of [[at(3.5, 0, -6), at(3.5, 0, 5)], [at(9, 0, -1.5), at(-3, 0, 6)], [at(3.5, 0, 6), at(0, 0, -8)]]) {
    const w = hotel(), d = door(w), p = who(w, from.x, from.z); let near = 9, sides = 0, inside = 0; const turned = d.wings;
    assert.ok(walks(w, p, to, 25, () => { const r = flat(p.pos, d.pos); near = Math.min(near, r); if (r < 1.1) inside++; if (r > 0.95 && r < 1.25 && Math.abs(p.pos.x - 3.5) > 0.85) sides++; }), `${JSON.stringify(p.pos)}`);
    assert.ok(near > 0.45, `came within ${near}`); assert.equal(sides, 0); assert.ok(inside > 10); assert.ok(d.wings !== turned);
  }
});

test('door-round: whoever stands in the hall never stands inside the door', () => {
  const w = hotel(), d = door(w), p = who(w, 6.5, -1.4); walks(w, p, at(0.5, 0, -1.4), 15, () => assert.ok(flat(p.pos, d.pos) > 1.2)); assert.ok(flat(p.pos, at(0.5, 0, -1.4)) < 0.5);
});

test('door-jam: whoever is inside when the bearing goes is locked in behind the glass', () => {
  const w = hotel(), d = door(w), p = inIt(w, d); assert.ok(p.trapped?.thing === d); assert.ok(!p.trapped.hidden); w.run(1); const was = { ...p.pos }; w.run(12);
  assert.ok(p.trapped); assert.ok(flat(p.pos, was) < 0.01); const e = w.events.find(e => e.kind === 'trapped'); assert.ok(e.who === p && mine(w, e)); assert.ok(kinds(w).includes('banging'));
});

test('door-jam: nobody else goes through a stuck door, they take the next one', () => {
  const w = hotel(), d = door(w); w.shoot(d, 'bearing'); w.run(0.2); const p = who(w, 3.5, -6); let nearest = 9;
  assert.ok(walks(w, p, at(3.5, 0, 5), 40, () => { nearest = Math.min(nearest, flat(p.pos, d.pos)); })); assert.ok(nearest > 1.2, `${nearest}`); assert.ok(!p.trapped);
});

test('door-jam: whoever was on the way to it turns round in front of it and still gets there', () => {
  const w = hotel(), d = door(w), p = who(w, 3.5, -6); let nearest = 9, then = 0; p.goTo(at(3.5, 0, 5), { then: () => then++ }); w.run(1); w.shoot(d, 'bearing');
  for (let i = 0; i < 1200 && !then; i++) { w.run(1 / 30); nearest = Math.min(nearest, flat(p.pos, d.pos)); } assert.equal(then, 1); assert.ok(nearest > 1.2, `${nearest}`); assert.ok(flat(p.pos, at(3.5, 0, 5)) < 0.5);
});

test('door-jam: an engineer frees whoever is inside, and they walk out of it', () => {
  const w = hotel(), d = door(w), p = inIt(w, d), eng = who(w, 0, -6, { role: 'engineer', name: 'Bram Holt' }); w.run(45); assert.ok(!p.trapped); const e = w.events.find(e => e.kind === 'freed'); assert.ok(e?.by === eng); assert.ok(!d.jammed); w.run(5); assert.ok(flat(p.pos, d.pos) > 1.2);
});

test('door-jam: with no engineer about, another guest heaves it open after a while', () => {
  const w = hotel(), d = door(w), p = inIt(w, d), other = who(w, 0, -6, { name: 'Bram Holt' }); w.run(15); assert.ok(p.trapped); w.run(35); assert.ok(!p.trapped); const e = w.events.find(e => e.kind === 'freed'); assert.ok(e?.by === other); assert.ok(e.time - w.events.find(e => e.kind === 'trapped').time > 20);
});

test('door-jam: nobody about means they stay in there', () => { const w = hotel(), d = door(w), p = inIt(w, d); w.run(90); assert.ok(p.trapped && !p.dead); });

test('door-jam: shooting the glass out lets them go, and the way is open again', () => {
  const w = hotel(), d = door(w), p = inIt(w, d); w.shoot(d, 'panes'); w.run(0.3); assert.ok(!p.trapped); assert.ok(w.events.some(e => e.kind === 'freed' && !e.by)); w.run(4); assert.ok(flat(p.pos, d.pos) > 1.2); const q = who(w, 3.5, -6, { name: 'Bram Holt' }), path = route(w, q.pos, q.room, at(3.5, 0, 5), w.rooms.get('terrace')); assert.ok(path.some(n => n.door === d));
});

test('door-jam: somebody going round in it for fun is caught as well', () => {
  const w = lab(), d = w.add('revolving_door', at(0, 0, 0)), p = who(w, 0, 5); p.goUse(d, 'walk'); for (let i = 0; i < 300 && !(p.using && flat(p.pos, d.pos) < 0.7); i++) w.run(1 / 30); assert.ok(flat(p.pos, d.pos) < 0.7); w.shoot(d, 'bearing'); w.run(0.5); assert.ok(p.trapped?.thing === d);
});

test('door-jam: whoever goes round in it comes out again by themselves', () => {
  const w = lab(), d = w.add('revolving_door', at(0, 0, 0)), p = who(w, 0, 5); p.goUse(d, 'walk'); w.run(16); assert.ok(!p.using); assert.ok(flat(p.pos, d.pos) > 1.2); assert.ok(!p.dead);
});

test('door-flood: water that carries current reaches whoever is locked in the door', () => {
  const w = hotel(), d = door(w), p = inIt(w, d), e = w.shoot(d, 'bearing'); w.pour('water', 40, d.pos, 15, e, w.rooms.get('hall')); w.run(0.3); w.puddles.at(-1).live = { cause: e }; w.run(0.5); assert.equal(p.dead?.how, 'electrocuted'); assert.match(story(w, p), /revolving door/i);
});

test('door-round: when the alarm goes everybody gets out through it', () => {
  const w = hotel(), d = door(w), ps = [0, 1, 2, 3].map(i => who(w, i * 2, -7, { name: `Guest ${i}` })); w.emit('alarm', { at: at(3, 1, -8), room: w.rooms.get('hall'), loud: 1.6 }); w.run(20); assert.ok(ps.every(p => p.room.id === 'terrace'), ps.map(p => p.room.id).join(' ')); assert.ok(d.wings > 0);
});

const Q = Math.PI / 2, blade = (d, p) => { const a = Math.atan2(p.pos.x - d.pos.x, p.pos.z - d.pos.z) - d.yaw - 0.42 - d.wings, off = Math.abs(a - Math.round(a / Q) * Q); return flat(p.pos, d.pos) * Math.sin(off); };
test('door-round: nobody ever touches a wing, alone or in a crowd, from both sides, at a walk or a run', () => {
  for (const [name, starts] of [['one', [[3.5, -6]]], ['two behind each other', [[3.5, -6], [3.5, -6.8]]], ['two against each other', [[3.5, -6], [3.5, 3.2]]], ['four', [[3.5, -6], [4.5, -6.2], [3.5, 3.2], [2.6, 3.4]]]]) for (const run of [false, true]) {
    const w = hotel(), d = door(w), ps = starts.map(([x, z], i) => who(w, x, z, { name: `Guest ${i}` })); ps.forEach((p, i) => p.goTo(at(3.5 + i * 0.7, 0, starts[i][1] < 0 ? 6 : -8), { run })); let least = 9;
    for (let i = 0; i < 30 * 30; i++) { w.run(1 / 30); for (const p of ps) if (p.room.id === 'hall' && flat(p.pos, d.pos) < 1.05) least = Math.min(least, blade(d, p)); }
    assert.ok(least > 0.25 && least < 9, `${name}${run ? ' running' : ''}: ${least}`); ps.forEach((p, i) => assert.ok(!p.path.length && p.room.id === (starts[i][1] < 0 ? 'terrace' : 'hall'), `${name}${run ? ' running' : ''}: ${i} is in the ${p.room.id}`));
  }
});

test('door-jam: the door runs on to its next stop, wings crosswise, and whoever is held stands in the middle of a closed side', () => {
  for (let n = 0; n < 8; n++) {
    const w = hotel(), d = door(w), p = who(w, 3.5, -6); let least = 9, gap = 0; p.goTo(at(3.5, 0, 5), {}); for (let i = 0; i < 600 && flat(p.pos, d.pos) > 1.1; i++) w.run(1 / 60); w.run(n * 0.25); if (flat(p.pos, d.pos) > 1.1 || p.room.id !== 'hall') continue; const before = d.wings; w.shoot(d, 'bearing');
    for (let i = 0; i < 60; i++) { const was = { ...p.pos }; w.run(1 / 60); least = Math.min(least, blade(d, p)); gap = Math.max(gap, flat(was, p.pos)); } assert.ok(p.trapped, `${n}`); assert.ok(least > 0.25, `${n}: ${least}`); assert.ok(gap < 0.08, `${n}: ${gap}`); assert.ok(Math.abs(d.wings - before) < Q + 0.01);
    const x = (0.42 + d.wings - Q / 2) / Q; assert.ok(Math.abs(x - Math.round(x)) < 0.01, `${n}: ${x}`); assert.ok(Math.abs(Math.abs(p.pos.x - 3.5) - 0.65) < 0.02 && Math.abs(p.pos.z + 1.4) < 0.02, JSON.stringify(p.pos));
  }
});

test('door-jam: of two people in the door only those on a closed side are held, the other walks out', () => {
  let held = 0, out = 0; for (let n = 0; n < 6; n++) { const w = hotel(), d = door(w), ps = [who(w, 3.5, -6, { name: 'First' }), who(w, 3.5, -6.8, { name: 'Second' })]; ps.forEach(p => p.goTo(at(3.5, 0, 5), {})); const within = () => ps.filter(p => p.room.id === 'hall' && flat(p.pos, d.pos) < 1).length; for (let i = 0; i < 900 && within() < 2; i++) w.run(1 / 60); assert.equal(within(), 2); w.run(n * 0.1); w.shoot(d, 'bearing'); w.run(8); for (const p of ps) if (p.trapped) held++; else { out++; assert.ok(flat(p.pos, d.pos) > 1.2, `${p.name} ${JSON.stringify(p.pos)}`); } } assert.ok(held >= 6 && out > 0, `${held} held, ${out} out`);
});

test('door-jam: of two, it is the target that is held', () => { const w = hotel(), d = door(w), a = who(w, 3.5, -6, { name: 'First' }), b = who(w, 3.5, -6.8, { name: 'Second', target: true }); for (const p of [a, b]) p.goTo(at(3.5, 0, 5), {}); for (let i = 0; i < 900 && !(flat(b.pos, d.pos) < 1); i++) w.run(1 / 60); w.shoot(d, 'wings'); w.run(1); assert.ok(b.trapped); });

test('door-round: somebody lying in the door stops it, and the others take the next one', () => { const w = hotel(), d = door(w), a = who(w, 3.5, -6, { name: 'First' }); a.goTo(at(3.5, 0, 5), {}); for (let i = 0; i < 600 && flat(a.pos, d.pos) > 0.7; i++) w.run(1 / 60); a.die('fell', w.emit('thud', { at: a.pos })); const b = who(w, 3.5, -6, { name: 'Second' }), was = d.wings; let near = 9; assert.ok(walks(w, b, at(3.5, 0, 5), 40, () => { near = Math.min(near, flat(b.pos, d.pos)); })); assert.ok(near > 1.2); assert.equal(d.wings, was); });

test('door-jam: a shot through the glass of a wing opens the way too', () => { const w = hotel(), d = door(w), p = inIt(w, d); w.shoot(d, 'wing glass'); w.run(5); assert.ok(!p.trapped); assert.ok(flat(p.pos, d.pos) > 1.2); });

const waits = p => !p.slot && p.able && p.speed === 0 && p.path.some(n => n.through), close = ps => { let near = 9; for (const [i, p] of ps.entries()) for (const q of ps.slice(i + 1)) if (waits(p) && waits(q)) near = Math.min(near, flat(p.pos, q.pos)); return near; };
const line = (n, run = false, starts = i => [3.5 + (i % 3 - 1) * 1.2, -6 - Math.floor(i / 3) * 0.9]) => { const w = hotel(), d = door(w), ps = [...Array(n).keys()].map(i => who(w, ...starts(i), { name: `Guest ${i}` })); ps.forEach((p, i) => p.goTo(at(0.5 + i * 1.1, 0, 6), { run })); return { w, d, ps }; }, out = ps => ps.filter(p => p.room.id === 'terrace').length;
test('door-line: whoever waits at the revolving door stands behind the one in front, half a metre apart, and everybody gets through', () => {
  for (const n of [2, 4, 7]) for (const run of [false, true]) { const { w, ps } = line(n, run); let near = 9, all = null; for (let i = 0; i < 40 * 30 && all === null; i++) { w.run(1 / 30); near = Math.min(near, close(ps)); if (out(ps) === n) all = i / 30; } const label = `${n}${run ? ' running' : ''}`; assert.ok(near > 0.45, `${label}: ${near.toFixed(2)} m apart`); assert.ok(all !== null, `${label}: only ${out(ps)} got out`); assert.ok(all < 8 + n * 1.6, `${label}: ${all.toFixed(1)} s`); }
});
test('door-line: in a real evening nobody waits at the door on the same spot as somebody else', () => {
  let most = 0; for (let i = 1; most < 2; i++) { assert.ok(i < 25, 'nobody has to wait'); const { world: w } = buildWorld(makeContract(i * 7919)); w.run(15); const near = p => w.people.filter(q => q.room === p.room && flat(q.pos, p.pos) < 6).length, g = w.people.filter(p => p.able && !p.trapped).sort((a, b) => near(b) - near(a))[0]; w.emit('explosion', { at: { x: g.pos.x + 1.2, y: g.pos.y + 1, z: g.pos.z - 0.6 }, room: g.room, loud: 1.6 }); let least = 9;
    for (let k = 0; k < 12 * 60; k++) { w.run(1 / 60); least = Math.min(least, close(w.people)); most = Math.max(most, w.people.filter(p => waits(p)).length); } assert.ok(least > 0.45, `contract ${i * 7919}: ${least.toFixed(2)} m apart`); w.physics.free();
  }
});
test('door-line: the others go on when the first in line dies, turns round, freezes or is locked in, and when the door is blocked for good', () => {
  const first = ps => ps.filter(p => waits(p)).sort((a, b) => b.pos.z - a.pos.z)[0];
  for (const [how, act, scared] of [['dies', (w, p) => p.die('fell', w.emit('thud', { at: p.pos })), true], ['turns round', (w, p) => p.goTo(at(-2, 0, -8), {})], ['stops', (w, p) => p.leave()], ['freezes', (w, p) => { p.wander = false; w.after(0.01, function hold() { p.freeze = 0.5; w.after(0.2, hold); }); }], ['faints', (w, p) => p.knock(60, null)]]) {
    const { w, ps } = line(4); let p = null; for (let i = 0; i < 900 && !(p && ps.filter(waits).length > 1); i++) { w.run(1 / 60); p = first(ps); } assert.ok(p, `${how}: nobody waits`); act(w, p); w.run(30); const rest = ps.filter(q => q !== p), left = rest.filter(q => q.path.length || !scared && q.room.id !== 'terrace'); assert.equal(left.length, 0, `${how}: ${left.map(q => `${q.name} at ${q.pos.x.toFixed(1)}, ${q.pos.z.toFixed(1)}`).join('; ')}`);
  }
  for (const [how, act] of [['is locked in', (w, d) => w.shoot(d, 'bearing')], ['lies in it', (w, d, p) => p.die('fell', w.emit('thud', { at: p.pos }))]]) { const { w, d, ps } = line(4); let p = null; for (let i = 0; i < 1800 && !p; i++) { w.run(1 / 60); p = ps.find(q => flat(q.pos, d.pos) < 0.7 && ps.some(waits)); } assert.ok(p, `${how}: nobody inside`); act(w, d, p); w.run(40); const rest = ps.filter(q => q !== p), left = rest.filter(q => q.path.length || how === 'is locked in' && q.room.id !== 'terrace'); assert.equal(left.length, 0, `${how}: ${left.map(q => `${q.name} at ${q.pos.x.toFixed(1)}, ${q.pos.z.toFixed(1)}`).join('; ')}`); }
});
test('door-line: people coming in from the snow queue outside just the same', () => {
  for (const run of [false, true]) { const w = hotel(), ps = [0, 1, 2, 3, 4].map(i => who(w, 1.5 + i, 4 + i % 2, { name: `Guest ${i}` })); door(w); ps.forEach((p, i) => p.goTo(at(1 + i * 1.2, 0, -8), { run })); let near = 9; for (let i = 0; i < 60 * 18; i++) { w.run(1 / 60); near = Math.min(near, close(ps)); } assert.equal(ps.filter(p => p.room.id === 'hall').length, 5); assert.ok(near > 0.45 && near < 9, `${near.toFixed(2)} m apart`); }
});
test('door-line: people from both sides at once all get through', () => { const { w, ps } = line(6, true, i => [3.5 + (i % 3 - 1) * 1.1, i < 3 ? -6 : 3.4]); ps.forEach((p, i) => i > 2 && p.goTo(at(i, 0, -8), { run: true })); w.run(30); assert.deepEqual(ps.map(p => p.room.id), ['terrace', 'terrace', 'terrace', 'hall', 'hall', 'hall']); });
