import test from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../src/sim/world.js';
import { shove } from '../src/sim/habits-outside.js';
import { at, doing, hotel, lab, mine, who } from './bench.js';

const G = 9.81, secs = h => Math.sqrt(2 * h / G), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const SPOTS = [['balcony_w', -10.5], ['balcony_e', 16.5], ['balcony_r', 25], ['balcony_r', 31]];
const rail = (w, room = 'balcony_w', x = -10.5) => { const { min, max } = w.rooms.get(room), t = w.add('balcony_railing', at(x, min.y, max.z - 0.06), { room }); w.run(0.2); return t; };
const leaning = (room, x) => { const w = hotel(), t = rail(w, room, x), p = who(w, x, 1, { y: 5, target: true }); assert.ok(doing(w, p, t, 'lean')); w.shoot(t, 'left bolt'); return { w, t, p }; };
// Every step of a fall, until the person is dead or down.
const watch = (w, p, most = 8) => { const seen = []; let was = { ...p.pos }; for (let i = 0; i < most / DT && !p.dead && !(p.down > 0 && !p.falling && !w.thrown.has(p)); i++) { w.step(); seen.push({ t: w.time, ...p.pos, step: far(p.pos, was), falling: p.falling, plunge: p.plunge && { ...p.plunge }, room: p.room.id }); was = { ...p.pos }; } return seen; };
const smooth = (seen, name = '', high = 6) => { const worst = seen.reduce((a, b) => (b.step > a.step ? b : a)); assert.ok(worst.step < 1.06 * Math.sqrt(2 * G * high) * DT, `${name}: ${worst.step.toFixed(2)} m in one step at ${worst.y.toFixed(2)} m`); };

for (const [room, x] of SPOTS) test(`a loosened railing takes whoever leans on it over the edge and then down, ${room} at ${x}`, () => {
  const { w, t, p } = leaning(room, x), seen = watch(w, p), air = seen.filter(s => s.plunge), lip = w.rooms.get(room).max.z; assert.equal(p.dead?.how, 'fell'); smooth(seen, room);
  for (const s of air) assert.ok(s.y > 4.99 || s.z > lip, `through the floor at ${s.y.toFixed(2)} m, ${s.z.toFixed(2)}`); const left = air.find(s => s.y < 4.99); assert.ok(Math.abs(w.time - left.t - secs(5)) < 0.1, `${(w.time - left.t).toFixed(2)} s in the air`); const over = left.t - air[0].t; assert.ok(over > 0.3 && over < 0.6, `${over.toFixed(2)} s at the edge`);
  assert.ok(p.pos.y === 0 && p.room.id === 'terrace' && !p.falling && !p.plunge); const thud = w.events.filter(e => e.kind === 'thud' && e.who === p); assert.equal(thud.length, 1); assert.ok(thud[0].time === p.dead.time && thud[0].at.y === 0);
  assert.deepEqual(w.chain(p.dead.event).map(e => e.kind), ['shot', 'snap', 'weaken', 'gives_way', 'death']); assert.ok(t.gone !== true); w.physics.free();
});

for (const [room, x] of SPOTS) test(`the railing itself tips outwards and lands on the terrace, ${room} at ${x}`, () => {
  const { w, t } = leaning(room, x); let tipped = null; for (let i = 0; i < 4 / DT; i++) { w.step(); if (tipped === null && t.up < 0.5) tipped = t.pos.y; }
  assert.ok(tipped > 4.5, `it tips at ${tipped} m`); assert.ok(t.pos.y < 0.7 && t.pos.z > 2.3 && t.pos.z < 7, `it ends at ${t.pos.y.toFixed(2)}, ${t.pos.z.toFixed(2)}`); assert.equal(t.room.id, 'terrace'); w.physics.free();
});

test('the railing hits whoever stands where it lands, and that counts for the shot', () => {
  const land = (() => { const { w, t } = leaning('balcony_w', -10.5); let z = null; for (let i = 0; i < 3 / DT && z === null; i++) { w.step(); if (t.pos.y < 1.5) z = t.pos.z; } w.physics.free(); return z; })();
  const { w, t, p } = leaning('balcony_w', -10.5), q = who(w, -9.7, land, { name: 'Bram Holt' }); w.run(3); assert.equal(p.dead?.how, 'fell'); assert.equal(q.dead?.how, 'crushed'); assert.ok(q.dead.event.thing === t); assert.ok(mine(w, q.dead.event)); assert.ok(w.chain(q.dead.event).some(e => e.kind === 'gives_way')); w.physics.free();
});

test('somebody shot while falling is dead at once and still comes down', () => {
  const { w, p } = leaning('balcony_w', -10.5); for (let i = 0; i < 300 && !(p.plunge && p.pos.y < 3); i++) w.step(); assert.ok(p.pos.y < 3 && p.pos.y > 1 && !p.dead); w.shootPerson(p, 'head'); assert.equal(p.dead?.how, 'shot'); const at = p.pos.y; w.step(); assert.ok(at - p.pos.y < 0.2); w.run(1.5); assert.ok(p.pos.y === 0 && !p.falling && !p.plunge && p.dead.how === 'shot'); assert.equal(w.events.filter(e => e.kind === 'death').length, 1); w.physics.free();
});

test('through the cellar hatch people go down the shaft before they are gone', () => {
  const w = hotel(), t = w.add('cellar_hatch', at(16, 0, -5)), p = who(w, 16, -5); w.run(0.3); w.shoot(t, 'bolt'); const seen = watch(w, p); assert.equal(p.dead?.how, 'fell'); smooth(seen.slice(0, -1), 'hatch'); assert.ok(p.dead.hidden); assert.ok(Math.min(...seen.map(s => s.y)) < -4.5); const start = seen.find(s => s.y < -0.01); assert.ok(Math.abs(w.time - start.t - secs(5.2)) < 0.1, `${(w.time - start.t).toFixed(2)} s`); assert.deepEqual(w.chain(p.dead.event).slice(-2).map(e => e.kind), ['drops_in', 'death']); w.physics.free();
});

test('down the laundry chute nobody is seen on the way', () => {
  const w = lab(); w.addRoom({ id: 'up', min: { x: -10, y: 13, z: -10 }, max: { x: 10, y: 17, z: 10 } }); const c = w.add('laundry_chute', at(0, 14, -9), { room: 'up' }), p = who(w, 0, 0, { y: 13 }); p.room = w.rooms.get('up'); w.shoot(c, 'flap'); p.goUse(c, 'open'); const seen = watch(w, p, 20); assert.equal(p.dead?.how, 'fell'); smooth(seen, 'chute', 13); const inside = seen.filter(s => s.y < 12.9 && s.falling); assert.ok(inside.length > 60 && inside.every(s => s.plunge?.hidden)); assert.ok(p.dead.hidden); w.physics.free();
});

test('pushed through a window, somebody keeps going the way they went', () => {
  for (const speed of [4, 5.5]) { const w = hotel(); w.run(0.1); const g = w.panes.find(g => g.room.id === 'library'), p = who(w, (g.x0 + g.x1) / 2, -0.8, { y: 5 }); w.hurl(p, at(0, 0, 1), speed, w.emit('shove', { at: p.pos })); const seen = watch(w, p); assert.ok(seen.some(s => s.y < 4.9), `${speed}: stays inside`); smooth(seen, `${speed}`); assert.equal(p.dead?.how, 'fell'); for (const s of seen) assert.ok(s.y > 4.99 || s.z > 0, `${s.y}`); w.physics.free(); }
});

const drops = (w, p, name, how, high) => { const seen = watch(w, p, 14); assert.equal(p.dead?.how, how, name); smooth(seen, name, high); assert.ok(seen.some(s => s.plunge && s.y > 1), `${name}: never in the air`); assert.ok(p.pos.y < 0.3); w.physics.free(); };
const until = (w, ok, most = 40) => { for (let t = 0; t < most && !ok(); t += 0.1) w.run(0.1); assert.ok(ok()); };
test('riders who drop come down in the time it takes', () => {
  { const w = hotel(), z = w.add('zip_line', at(-10, 6.15, 1.2), { room: 'balcony_w' }), p = who(w, -12, 0.8, { y: 5 }); p.goUse(z, 'ride'); until(w, () => z.moving?.k > 0.05, 14); w.shoot(z, 'wire clamp'); drops(w, p, 'zip line', 'fell'); }
  { const w = lab({ outdoors: true, max: { x: 14, y: 40, z: 14 } }), b = w.add('gala_balloon', at(0, 0, 0)), p = who(w, 4, 0); p.goUse(b, 'ride'); until(w, () => b.pos.y - b.half.y > 6); w.shoot(b, Object.values(b.parts).find(q => q.role === 'latch').name); drops(w, p, 'balloon', 'fell', 7); }
});
test('staggering through a loose railing keeps its speed', () => {
  const w = hotel(), t = rail(w), p = who(w, -10.5, 1, { y: 5 }); w.shoot(t, 'left bolt'); shove(w, p, at(0, 0, 1), 3, w.emit('butts', { at: p.pos }), true); assert.ok(p.falling); drops(w, p, 'stagger', 'fell'); assert.ok(p.pos.z > 4, `${p.pos.z}`);
});
test('whoever falls onto something soft is hurt, and only once they are down there', () => {
  const w = hotel(), p = who(w, -10.5, 1.9, { y: 5 }); w.add('laundry_cart', at(-10.5, 0, 3.3)); p.fall(w.emit('shove', { at: p.pos })); w.run(1.2); assert.ok(p.falling && !(p.down > 0)); w.run(0.5); assert.ok(!p.dead && p.down > 0 && p.pos.y === 0, `${p.dead?.how} ${p.down} ${p.pos.y} ${p.dead?.event.thing?.type}`); w.physics.free();
});
test('out of a door that swings open in the air, people go through the door and not through the floor', () => {
  const inside = (t, s, [x, z]) => { const a = t.yaw, dx = s.x - t.pos.x, dz = s.z - t.pos.z; return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < x && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < z; };
  const RIDES = [['cable_car', 5.2, 'door latch', [1.1, 1.4], at(0, 0.01, -40)], ['gala_balloon', 5.2, 'basket door', [0.65, 0.65], at(0, 0, 0)]];
  for (const [type, high, latch, foot, spot] of RIDES) {
    const w = lab({ outdoors: true, min: { x: -14, y: 0, z: -44 }, max: { x: 14, y: 40, z: 14 } }), t = w.add(type, spot), p = who(w, spot.x + 3, spot.z + 4); p.goUse(t, 'ride'); until(w, () => p.pos.y > high, 60); w.shoot(t, latch); until(w, () => p.plunge, 60);
    const floor = p.pos.y, seen = watch(w, p, 6); assert.equal(p.dead?.how, 'fell', type); smooth(seen, type, 12); for (const s of seen) assert.ok(s.y > floor - 0.05 || !inside(t, s, foot), `${type}: through the floor at ${s.y.toFixed(2)} of ${floor.toFixed(2)} m`); w.physics.free();
  }
});
test('whoever goes out of a basket that is still rising is carried up with its floor until they step off it', () => {
  const w = lab({ outdoors: true, min: { x: -14, y: 0, z: -14 }, max: { x: 14, y: 40, z: 14 } }), t = w.add('gala_balloon', at(0, 0, 0)), p = who(w, 3, 4); p.goUse(t, 'ride'); until(w, () => p.pos.y > 5.2, 60); w.shoot(t, 'basket door'); until(w, () => p.plunge, 60);
  const floor = () => t.pos.y - t.half.y + t.def.seat.y, was = floor(), aside = p.pos.x - t.pos.x; let n = 0; for (; w.time < p.plunge.leaves - 2 * DT; n++) { w.step(); assert.ok(Math.abs(p.pos.y - floor()) < 0.03 && Math.abs(p.pos.x - t.pos.x - aside) < 0.03, `${(floor() - p.pos.y).toFixed(2)} m under the floor of the basket`); } assert.ok(n > 15 && floor() > was + 0.2, `${n} steps, ${floor() - was}`);
  smooth(watch(w, p, 6), 'basket', 12); assert.equal(p.dead?.how, 'fell'); assert.equal(p.pos.y, 0); w.physics.free();
});
test('a cable car that is shot down far out comes to rest on the snow with whoever is in it', () => {
  const w = hotel(), t = [...w.things.values()].find(t => t.type === 'cable_car') ?? w.add('cable_car', at(40, 0.02, -1), { room: 'station' }), p = who(w, 40, 4); p.goUse(t, 'ride'); until(w, () => t.ride?.in && t.pos.z > 24, 90); w.shoot(t, 'hanger'); w.run(4);
  assert.equal(p.dead?.how, 'fell'); const foot = t.pos.y - t.half.y; assert.ok(foot > -0.05 && foot < 0.4, `its foot is at ${foot.toFixed(2)} m`); w.physics.free();
});
const station = () => { const w = hotel(), t = [...w.things.values()].find(t => t.type === 'cable_car') ?? w.add('cable_car', at(40, 0.02, -1), { room: 'station' }); return { w, t, p: who(w, 40, 4) }; };
const rideOut = (w, t, p) => { p.goUse(t, 'ride'); until(w, () => t.ride?.rider === p && t.pos.y - t.berth > 5.5, 60); w.shoot(t, 'door latch'); until(w, () => p.falling, 60); return { ...t.pos }; };
const home = t => Math.abs(t.pos.y - t.berth) < 0.01 && Math.abs(t.pos.z + 1) < 0.01, count = (w, kind) => w.events.filter(e => e.kind === kind).length;
test('fifteen seconds after somebody has fallen out the cable car comes back empty, and nobody gets in while its door hangs open', () => {
  const { w, t, p } = station(), out = rideOut(w, t, p), since = w.time; w.run(14); assert.ok(far(t.pos, out) < 0.01, 'it left early'); let was = { ...t.pos }, most = 0; while (t.ride && w.time < since + 40) { w.step(); most = Math.max(most, far(t.pos, was)); was = { ...t.pos }; }
  assert.ok(home(t), `it hangs at ${t.pos.y.toFixed(2)}, ${t.pos.z.toFixed(2)}`); assert.ok(most < 0.08, `${most} m in one step`); assert.ok(t.open && t.parts['door latch'].broken); const back = w.events.filter(e => e.kind === 'comes_back'); assert.equal(back.length, 1); assert.ok(mine(w, back[0]));
  const q = who(w, 40, 5, { name: 'Bram Holt' }); assert.ok(!q.options().some(o => o.thing === t && o.verb === 'ride')); q.goUse(t, 'ride'); for (let i = 0; i < 80; i++) { w.run(0.5); assert.ok(!q.aboard && home(t)); } assert.ok(!q.goal && !q.using, 'still waiting for it'); w.physics.free();
});
test('once the engineer has mended the door the next guest rides there and back, and the same trap works a second time', () => {
  const { w, t, p } = station(); who(w, 37, 6, { role: 'engineer', name: 'Bram Holt' }); rideOut(w, t, p); until(w, () => count(w, 'repaired') === 1, 90); assert.ok(home(t) && !t.open && !t.parts['door latch'].broken);
  const q = who(w, 41, 6, { name: 'Cleo Marsh' }); assert.ok(q.options().some(o => o.thing === t && o.verb === 'ride')); q.goUse(t, 'ride'); until(w, () => t.pos.z > 38, 60); until(w, () => home(t) && !q.aboard, 60); assert.ok(!q.dead && !(q.down > 0));
  w.run(5); rideOut(w, t, q); until(w, () => home(t), 60); assert.equal(q.dead?.how, 'fell'); assert.equal(count(w, 'comes_back'), 2); w.physics.free();
});
test('without power, jammed or on fire the empty cable car stays out until that is over, and shot down it stays down', () => {
  const STOPS = { power: (w, t, on) => (w.circuits.get(t.room.circuit).on = !on), jammed: (w, t, on) => (t.jammed = on), fire: (w, t, on) => (t.burning = on ? { cause: w.events[0], left: 9999, total: 9999 } : null) };
  for (const [name, stop] of Object.entries(STOPS)) { const { w, t, p } = station(), out = rideOut(w, t, p); stop(w, t, true); w.run(40); assert.ok(far(t.pos, out) < 0.01, `${name}: it moved`); stop(w, t, false); until(w, () => home(t), 30); w.physics.free(); }
  const { w, t, p } = station(); rideOut(w, t, p); w.shoot(t, 'hanger'); w.run(40); assert.ok(t.pos.y < 3 && !t.fixed && !t.ride); assert.equal(count(w, 'comes_back'), 0); w.physics.free();
});
test('a mended door is shut again wherever people go through it into the air', () => {
  for (const [type, latch] of [['cable_car', 'door latch'], ['gala_balloon', 'basket door'], ['laundry_chute', 'flap']]) {
    const w = lab({ outdoors: true, max: { x: 14, y: 40, z: 14 } }), t = w.add(type, at(0, type === 'laundry_chute' ? 1 : 0.02, -8)); who(w, 3, 4, { role: 'engineer' }); w.run(0.2); const e = w.shoot(t, latch); assert.ok(t.open, type); w.crowd.jobs.push({ role: 'engineer', at: { ...t.pos }, thing: t, room: t.room, cause: e, since: w.time });
    until(w, () => count(w, 'repaired') === 1, 60); assert.ok(!t.parts[latch].broken && !t.open, type); w.physics.free();
  }
});
