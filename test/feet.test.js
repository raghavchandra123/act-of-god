import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { DT, rng } from '../src/sim/world.js';
import { at, lab, who, hotel } from './bench.js';

// The flights as blender/hotel.py draws them: where the first and the last of 28 steps begin and end, and how high they go.
const DRAWN = { hall: [-4.9, -10.35, 5], kitchen: [-4.4, -10.3, 4.98] }, STEP = 5 / 28;
const tread = (id, z) => { const [a, b, high] = DRAWN[id], k = Math.min(1, Math.max(0, (z - a) / (b - a))); return Math.ceil(k * 28 - 1e-6) / 28 * high; };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), foot = t => t.pos.y - t.half.y, flightOf = p => { const l = p.stair?.link ?? p.path[0]?.link; return l && Math.abs(l.end.z - l.at.z) > 1 ? l.a.id : null; };
const off = (w, p) => {
  if (p.dead || p.falling || p.sinking || p.aboard?.def.tour) return null; const id = flightOf(p); if (p.onStairs && !id) return null;
  if (p.onStairs || p.tumbling && id) { const d = Math.abs(p.pos.y - tread(id, p.pos.z)); return d > STEP ? `${d.toFixed(2)} m off the ${id} stairs` : null; }
  const car = w.rides.find(t => t.ride.rider === p); if (car && Math.abs(p.pos.y - foot(car) - (car.type === 'cable_car' ? 0.255 : 0.05)) < 0.02 && flat(p.pos, car.pos) < 1.3) return p.path.length && Math.abs(foot(car) - p.room.min.y) > 0.3 ? 'walking inside a moving car' : null;
  const d = Math.abs(p.pos.y - p.room.min.y); return d > 0.05 ? `${d.toFixed(2)} m off the floor of the ${p.room.id}` : null;
};
const lift = (w, x = 2.2) => w.add('lift', at(x, 0.01, -13.15), { room: 'hall' }), inHall = (w, x, z) => who(w, x, z, { y: 0 });
const until = (w, s, ok) => { for (let i = 0; i < s * 60; i++) { if (ok()) return i / 60; w.step(); } return ok() ? s : null; };

test('away from the stairs a walker stays on the floor, however high the next point of the way is', () => {
  const w = hotel(), p = inHall(w, 2.2, -11); p.path = [at(-3, 5, -11), at(2, 5, -9)]; p.state = 'walk'; for (let i = 0; i < 600; i++) { w.step(); assert.ok(Math.abs(p.pos.y) < 0.05, `${p.pos.y.toFixed(2)} m up after ${(i / 60).toFixed(1)} s`); } assert.ok(!p.path.length, 'never got there'); w.physics.free();
});
test('on the stairs the feet are on the steps as they are drawn, up, down, running and tumbling', () => {
  for (const [from, to] of [[at(0, 0, -3), at(-10, 5, -6)], [at(-10, 5, -6), at(0, 0, -3)], [at(8, 0, -3), at(16, 5, -6)], [at(-26, 0, -3), at(-24, 5, -6)], [at(-24, 5, -6), at(-26, 0, -3)]]) for (const how of ['walk', 'run', 'fall']) {
    const w = hotel(), p = who(w, from.x, from.z, { y: from.y }), seen = []; let climbed = 0; p.goTo(to, { run: how === 'run' }); for (let i = 0; i < 1800 && (p.path.length || p.tumbling); i++) { w.step(); if (p.onStairs) climbed++; const bad = off(w, p); if (bad) seen.push(`${bad} at z ${p.pos.z.toFixed(2)}`); if (how === 'fall' && p.onStairs && p.pos.y > 3 && p.pos.y < 4) p.trip(w.emit('blown_over', { at: p.pos, who: p })); }
    assert.ok(climbed > 60); assert.deepEqual(seen.slice(0, 2), [], `${how} from ${from.x} to ${to.x}`); if (how !== 'fall') assert.ok(flat(p.pos, to) < 0.7, 'never got there'); w.physics.free();
  }
});
test('whoever wants the lift walks to its door, waits there while it is up, and gets in when it is level', () => {
  const w = hotel(), l = lift(w), a = inHall(w, 2.2, -10), b = inHall(w, 5, -8); a.goUse(l, 'ride'); assert.ok(until(w, 10, () => foot(l) > 1) !== null, 'the lift never left'); assert.ok(flat(a.pos, l.pos) < 0.1); b.goUse(l, 'ride'); let was = { ...b.pos }, waited = 0;
  assert.ok(until(w, 40, () => { assert.ok(Math.hypot(b.pos.x - was.x, b.pos.y - was.y, b.pos.z - was.z) < 0.12, `jumps from ${was.z.toFixed(2)} to ${b.pos.z.toFixed(2)}`); was = { ...b.pos }; if (foot(l) > 0.3 && l.ride?.rider !== b) { assert.ok(b.pos.z > l.pos.z + l.half.z, 'walked into the empty shaft'); assert.ok(b.pos.y < 0.05); if (!b.path.length) waited++; } return l.ride?.rider === b && foot(l) > 1; }) !== null, 'the second one never got a ride'); assert.ok(waited > 120, `${waited}`); assert.ok(flat(b.pos, l.pos) < 0.1);
  assert.ok(until(w, 30, () => { assert.ok(Math.hypot(b.pos.x - was.x, b.pos.y - was.y, b.pos.z - was.z) < 0.12, `jumps out from ${was.z.toFixed(2)} to ${b.pos.z.toFixed(2)}`); was = { ...b.pos }; return !l.ride && b.pos.z > l.pos.z + l.half.z + 0.3; }) !== null, 'never got out'); w.physics.free();
});
test('people waiting for the same lift do not stand in the same place', () => { const w = hotel(), l = lift(w), all = [0, 1, 2, 3].map(i => inHall(w, 1 + i, -9)); for (const p of all) p.goUse(l, 'ride'); until(w, 12, () => foot(l) > 2); const waiting = all.filter(p => l.ride?.rider !== p); assert.equal(waiting.length, 3); for (const p of waiting) for (const q of waiting) if (p !== q) assert.ok(flat(p.pos, q.pos) > 0.45, `${flat(p.pos, q.pos)}`); w.physics.free(); });
test('a lift that does not come is given up on: cable cut, no power, or stuck at the top', () => {
  for (const [name, spoil] of Object.entries({ 'cable cut with somebody in it': (w, l) => { const a = inHall(w, 2.2, -11); a.goUse(l, 'ride'); until(w, 15, () => foot(l) > 2); w.shoot(l, 'cable'); }, 'no power': (w, l) => w.shoot(l, 'control box'), 'left at the top': (w, l) => l.body.setTranslation({ x: l.pos.x, y: l.pos.y + 5, z: l.pos.z }, true) })) {
    const w = hotel(), l = lift(w); w.run(0.2); spoil(w, l); const b = inHall(w, 5, -8); b.goUse(l, 'ride'); assert.ok(until(w, 12, () => !b.path.length && !b.goal) !== null); assert.ok(b.using?.thing === l, `${name}: does not wait at all`); const s = until(w, 40, () => { assert.ok(b.pos.y < 0.05 && b.pos.z > l.pos.z + l.half.z, `${name}: ${JSON.stringify(b.pos)}`); return !b.using; }); assert.ok(s > 8 && s < 32, `${name}: gave up after ${s}`); assert.ok(b.able); w.physics.free();
  }
});
test('somebody freed by a repair rides on instead of walking on the spot, and gets out at the bottom', () => {
  const w = hotel(), l = lift(w), p = inHall(w, 2.2, -11); for (const [t, x] of [['writing_desk', 5], ['bookcase', 7], ['leather_armchair', 0], ['grand_piano', 8]]) w.add(t, at(x, 0.01, -7), { room: 'hall' }); p.wander = true; p.goUse(l, 'ride'); until(w, 15, () => foot(l) > 2); w.shoot(l, 'cable'); w.run(2); assert.ok(p.trapped); for (const q of Object.values(l.parts)) q.broken = false; l.jammed = false; let up = 0; assert.ok(until(w, 30, () => { if (foot(l) > 0.3) { up++; assert.equal(p.path.length, 0, 'walks inside the car'); } return !l.ride; }) !== null); assert.ok(up > 60); until(w, 2, () => false); assert.ok(p.pos.y < 0.05); w.physics.free();
});
test('a lift that stops just above the floor lets its passenger step out', () => { const w = hotel(), l = lift(w), p = inHall(w, 2.2, -11); p.goUse(l, 'ride'); until(w, 15, () => foot(l) > 0.15); w.shoot(l, 'cable'); for (let i = 0; i < 180; i++) { w.step(); if (i > 1) assert.equal(off(w, p), null); } assert.ok(p.able && !p.trapped && p.pos.z > l.pos.z + l.half.z, JSON.stringify(p.pos)); w.physics.free(); });
test('nobody runs away inside a lift that is on its way', () => { const w = hotel(), l = lift(w), p = inHall(w, 2.2, -11); p.goUse(l, 'ride'); until(w, 15, () => foot(l) > 2); p.flee(at(0, 0, -11), w.emit('explosion', { at: at(0, 0, -11) })); for (let i = 0; i < 120; i++) { w.step(); assert.equal(off(w, p), null); assert.ok(!p.path.length); } w.physics.free(); });

// Nobody alive gets anywhere faster than running, unless they fall, are thrown or carried, or get into something right beside them.
const RUN = 3.8;
const rushed = (w, p, was) => {
  const far = flat(p.pos, was); if (far <= RUN * DT * 1.1 + 0.02 || p.dead || p.falling || p.tumbling || p.down > 0 || p.sinking || w.thrown.has(p) || (w.movers ?? []).some(m => m.p === p)) return null;
  const ride = p.aboard ?? p.using?.thing; if (p.aboard && was.aboard || was.aboard?.def.tour) return null; if (p.using && far < 1 && !p.aboard && !ride?.def.carries) return null; return `${far.toFixed(2)} m sideways in one step`;
};

// A whole evening with riders, a shot cable, a dead control box, repairs and frights: the feet of everyone alive, at every step.
for (let seed = 1; seed <= 20; seed++) test(`evening ${seed}: nobody is ever off the floor, the stairs or the car they are in, or faster than they can run`, () => {
  const { world: w } = buildWorld(makeContract(seed * 101)), r = rng(seed), [l, c] = ['lift', 'cable_car'].map(k => [...w.things.values()].find(t => t.type === k)), bad = new Map(), was = new Map(); let looked = 0;
  for (let i = 0; i < 100 / DT; i++) {
    for (const p of w.people) was.set(p, { ...p.pos, aboard: p.aboard }); w.step(); const able = w.people.filter(p => p.able); if (c && !c.gone && i % 1200 === 600) able.find(p => !p.using && !p.goal?.use && p.pos.x > 5)?.goUse(c, 'ride'); if (l && !l.gone && i % 900 === 300) { const p = able[Math.floor(r() * able.length)]; if (p && !p.using) p.goUse(l, 'ride'); } if (l && i === 2700) w.shoot(l, r() < 0.5 ? 'cable' : 'control box'); if (i % 1500 === 1200) { const p = able[Math.floor(r() * able.length)]; p?.flee(p.pos, w.emit('bang', { at: p.pos, loud: 1 })); }
    for (const p of w.people) { looked++; const how = off(w, p) ?? rushed(w, p, was.get(p)); if (!how) continue; const k = `${p.name}, ${p.role}`, b = bad.get(k) ?? bad.set(k, { n: 0, how: `${how} at ${w.time.toFixed(1)} s, ${p.state} ${p.using?.verb ?? ''} ${p.using?.thing?.type ?? ''}` }).get(k); b.n++; }
  }
  w.physics.free(); assert.ok(looked > 50000); assert.deepEqual([...bad].map(([k, b]) => `${k}: ${b.how}, ${b.n} steps`), []);
});
