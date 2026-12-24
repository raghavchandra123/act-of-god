import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { haven } from '../src/sim/flight.js';
import { vacant } from '../src/sim/nav.js';
import { rage } from '../src/sim/quarrel.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), at = (x, z, y = 0) => ({ x, y, z }), TICK = 1 / 60;
const suite = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -8, y: 0, z: -6 }, max: { x: 8, y: 5, z: 6 } }); w.addRoom({ id: 'bar', min: { x: 8, y: 0, z: -6 }, max: { x: 24, y: 5, z: 6 } }); w.link('hall', 'bar', at(8, 0)); return w; };
const who = (w, x, z, more = {}) => { const p = new Person(w, { name: `Guest ${w.people.length}`, role: 'guest', traits: { curious: 0, nervous: 0.3 }, ...more, at: at(x, z) }); p.wander = false; w.people.push(p); return p; };
const crowd = (w, n) => [...Array(n).keys()].map(i => who(w, -3 + (i % 3) * 0.7, Math.floor(i / 3) * 0.7 - 0.7)), all = w => w.people.forEach(p => p.flee(at(-6, 0), null));
const clear = (w, s, crew = w.people) => { const out = new Map(); let near = 0, runs = 0; for (let i = 0; i < s * 60; i++) { w.run(TICK); for (const p of crew) if (p.room.id === 'bar' && !out.has(p)) out.set(p, i * TICK); if (i > 30) for (let a = 0; a < crew.length; a++) for (let b = a + 1; b < crew.length; b++) if (crew[a].path.length && crew[b].path.length) { runs++; if (flat(crew[a].pos, crew[b].pos) < 0.35) near++; } } return { out, near: near / Math.max(1, runs) }; };

test('everybody who flees into the next room has a place of their own there, a metre from the next and clear of the furniture', () => {
  const w = suite(); w.add('grand_piano', at(16, 0)); w.add('leather_armchair', at(14.6, 1.4)); w.run(0.3); const crew = crowd(w, 16), spots = crew.map(p => haven(w, p, at(-6, 0))); for (const s of spots) { assert.equal(s.room.id, 'bar'); assert.ok(vacant(w, s.room, s.at), JSON.stringify(s.at)); assert.ok(s.at.x > 8.4 && s.at.x < 23.6 && Math.abs(s.at.z) < 5.6); }
  for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) assert.ok(flat(spots[a].at, spots[b].at) > 0.95, `${a} and ${b}: ${flat(spots[a].at, spots[b].at).toFixed(2)}`);
});
test('the first of them still runs to the middle of an empty room, and asking changes nothing', () => {
  const w = suite(), crew = crowd(w, 5), n = w.nextId, first = crew.map(p => haven(w, p, at(-6, 0)).at); assert.deepEqual(first[0], at(16, 0)); assert.deepEqual(crew.map(p => haven(w, p, at(-6, 0)).at), first); assert.equal(w.nextId, n); assert.ok(!w.rooms.get('bar').grid, 'it leaves a map behind'); const twin = suite(); crowd(twin, 5); assert.equal(twin.random(), w.random());
});
test('whoever looked through the scope before changes nothing about where they run, also when the furniture has just moved', () => {
  const run = asks => { const w = suite(), t = w.add('leather_armchair', at(16, 0)), crew = crowd(w, 5); w.run(1); if (asks) for (const p of crew) haven(w, p, at(-6, 0)); t.body.setTranslation(at(17.1, 0, t.pos.y), true); w.run(0.5); if (asks) for (const p of crew) haven(w, p, at(-6, 0)); all(w); w.run(4); return crew.map(p => [p.fleeing?.to, p.pos]); }; assert.deepEqual(run(true), run(false));
});
test('a crowd that flees from one spot runs one behind the other, all of them get out, and nobody loses more than half a second', () => {
  const alone = ({ x, z }) => { const w = suite(), p = who(w, x, z); p.flee(at(-6, 0), null); return clear(w, 6).out.get(p); };
  for (const n of [3, 5, 8]) { const w = suite(), crew = crowd(w, n), from = new Map(crew.map(p => [p, { ...p.pos }])); all(w); const { out, near } = clear(w, 9), late = Math.max(...crew.map(p => out.get(p) - alone(from.get(p)))); assert.equal(out.size, n, 'somebody is stuck'); assert.ok(late < 0.5, `${n} people: one of them ${late.toFixed(2)} s later than alone`); assert.ok(near < 0.06, `${n} people: ${(near * 100).toFixed(0)} % of the time in each other`); for (const p of crew) assert.ok(!p.path.length, `${p.name} never arrives`); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) assert.ok(flat(crew[a].pos, crew[b].pos) > 0.8, `${n} people: two stand in one place`); }
});
test('whoever flees does not wait for somebody who stands, lies or comes the other way', () => {
  for (const set of [() => {}, o => o.knock(20, null), o => o.goTo(at(-6, 0))]) { const w = suite(), p = who(w, -3, 0), o = who(w, 2, 0.1), alone = suite(), q = who(alone, -3, 0); set(o); w.run(0.1); alone.run(0.1); p.flee(at(-6, 0), null); q.flee(at(-6, 0), null); w.run(3); alone.run(3); assert.ok(Math.abs(p.pos.x - q.pos.x) < 0.3, `${p.pos.x} ${q.pos.x}`); }
});
test('nobody holds back for more than half a second in all, however slow the one in front is', () => {
  const w = suite(), slow = who(w, -2.6, 0), p = who(w, -3, 0), alone = suite(), q = who(alone, -3, 0); slow.drunk = 2; all(w); q.flee(at(-6, 0), null); const t = clear(w, 9).out.get(p), u = clear(alone, 9).out.get(q); assert.ok(t - u < 0.5, `${(t - u).toFixed(2)} s behind a slow one`);
});
test('whoever is frightened out of a seat runs as fast as anybody else', () => {
  const run = sits => { const w = suite(), t = w.add('leather_armchair', at(0, 0)), p = who(w, 0, 1.2); w.run(0.2); if (sits) { p.use(t, 'relax'); w.run(2); assert.ok(p.using, 'nobody sits'); } p.freeze = 0.7; p.flee(at(-6, 0), null); w.run(0.6); const a = { ...p.pos }; w.run(0.5); return flat(a, p.pos); }; const up = run(true), stood = run(false); assert.ok(up > 1.8 && Math.abs(up - stood) < 0.1, `${up.toFixed(2)} m in half a second, others ${stood.toFixed(2)}`);
});
test('two who flee through one door from both sides both get through', () => { const w = suite(), a = who(w, 5, 0), b = who(w, 11, 0); a.flee(at(2, 0), null); b.flee(at(14, 0), null); w.run(6); assert.equal(a.room.id, 'bar'); assert.equal(b.room.id, 'hall'); });
test('whoever quarrels or stands there with a drawn gun takes no place in the flight, slows down for nobody and slows nobody down', () => {
  const scene = (flight, more) => { const w = suite(), crew = flight ? crowd(w, 5) : [], own = more?.(w); w.run(1); for (const p of crew) p.flee(at(-6, 0), null); const { out } = clear(w, 4, crew); return { w, crew, own, out: crew.map(p => out.get(p)), to: crew.map(p => p.fleeing?.to) }; };
  const angry = w => { const p = who(w, -3.4, 0.1, { name: 'Ada' }), other = who(w, 15, -3, { name: 'Bo' }); w.after(1, () => rage(p, other, w.emit('shot', { at: p.pos, part: 'wall', loud: 0.1 }), { off: true })); const seen = []; w.after(1.05, () => { p.flee(at(-6, 0), null); const look = () => { seen.push({ x: p.pos.x, z: p.pos.z, v: p.speed, flees: !!p.fleeing, waits: p.fleeing?.waited }); if (seen.length < 120) w.after(TICK, look); }; look(); }); return { p, seen }; };
  const armed = w => { const p = who(w, 1, 0.1, { name: 'Bob Drax', role: 'guard', traits: { curious: 0.5, nervous: 0.2, jumpy: 0.9 } }); w.emit('shot', { at: { x: 1, y: 1, z: 1 }, part: 'wall', dir: { x: 0, y: 0, z: -1 }, loud: 0.45 }); return { p }; };
  const plain = scene(true); assert.equal(plain.out.filter(t => t > 0).length, 5);
  const row = scene(true, angry), quiet = scene(false, angry); assert.ok(row.own.seen.length > 100 && row.own.seen.some(q => q.v > 3), 'she never runs after him'); assert.ok(row.own.seen.every(q => !q.flees), 'she flees'); assert.deepEqual(row.own.seen, quiet.own.seen); assert.deepEqual(row.out, plain.out); assert.deepEqual(row.to, plain.to);
  const gun = scene(true, armed), g = gun.own.p; assert.ok(g.drawn && !g.fleeing && !g.fired, 'he holds the gun and stays'); assert.ok(flat(g.pos, at(1, 0.1)) < 0.01); assert.deepEqual(gun.out, plain.out); assert.deepEqual(gun.to, plain.to);
  g.flee(at(-1, 0), null); gun.w.run(0.1); assert.ok(g.fleeing && !g.drawn, 'he runs with the gun in his hand');
});
