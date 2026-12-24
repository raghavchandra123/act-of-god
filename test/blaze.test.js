import test from 'node:test';
import assert from 'node:assert/strict';
import { at, lab, who, mine } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (w, kind) => w.events.filter(e => e.kind === kind);
const room = (o = {}) => { const w = lab(o); w.addRoom({ id: 'next', min: at(14, 0, -14), max: at(42, 9, 14) }); w.link('lab', 'next', at(14, 0, 0), { width: 2 }); return w; };
const alight = (w, type = 'banquet_table', x = 0) => { const t = w.add(type, at(x, 0, 0)); w.run(0.2); w.ignite(t, w.emit('shot', { at: at(12, 0, 12) })); w.run(3); return t; };
const comes = (w, x, look = -1, o = {}) => { const p = who(w, x, 0, o); p.yaw = Math.PI / 2 * look; return p; };

test('whoever has something burning within five metres before their eyes runs, long after it caught fire', () => {
  for (const [x, look, runs] of [[4.5, -1, true], [3, -1, true], [4.8, 1, false], [9, -1, false]]) { const w = room(), t = alight(w), p = comes(w, x, look); w.run(1.2); assert.equal(!!p.fleeing, runs, `${x} m away, ${look < 0 ? 'facing it' : 'back turned'}`); if (runs) { assert.ok(mine(w, of(w, 'flees').find(e => e.who === p))); w.run(6); assert.ok(flat(p.pos, t.pos) > 7, `only ${flat(p.pos, t.pos).toFixed(1)} m away after that`); } w.physics.free(); }
  const w = room(), q = w.pour('spirits', 8, at(0, 0, 0), 20, null); w.embers.push({ at: at(0, 0, 0), r: 0.8, heat: 200, left: 2, cause: null }); w.run(1.5); assert.ok(q.burning); const p = comes(w, 5); w.run(0.8); assert.ok(p.fleeing, 'burning spirits');
});
test('a fire behind somebody is smelled and heard after about two seconds', () => {
  for (const x of [2.6, 4.2]) { const w = room(); alight(w); const p = comes(w, x, 1); w.run(1.5); assert.ok(!p.fleeing, `${x} m, not at once`); w.run(1.5); assert.ok(p.fleeing, `${x} m behind`); w.physics.free(); }
  const w = room(); alight(w); const p = comes(w, 9, 1); w.run(4); assert.ok(!p.fleeing, 'nine metres are far enough');
});
test('two seconds near a fire count only in one piece', () => { const w = room(); alight(w); const p = comes(w, 4.2, 1); for (let i = 0; i < 4; i++) { p.pos.x = 4.2; w.run(1); p.pos.x = 11; w.run(0.6); } assert.ok(!p.fleeing); });
test('fires that belong there frighten nobody and keep nobody away', () => {
  for (const type of ['fireplace', 'fire_pit', 'candelabra', 'floor_candle', 'gas_hob', 'sauna_stove', 'patio_heater']) { const w = room(), t = w.add(type, at(0, 0, 0)); w.run(0.3); const p = comes(w, 2.2); w.run(3); assert.ok(t.lit && !t.burning, type); assert.ok(!p.fleeing, type); assert.ok(p.goTo(at(-6, 0, 0)), type); w.physics.free(); }
});
test('nobody chooses to go into a room where something large burns, until it is out', () => {
  const w = room(), seat = w.add('leather_armchair', at(-9, 0, 0)), t = alight(w), p = who(w, 25, 0, { traits: { curious: 1, nervous: 0 } }); p.idle = 99; const wants = () => p.options().some(o => o.thing.room.id === 'lab');
  assert.ok(!p.goUse(seat, 'sit')); assert.ok(!p.goTo(at(-8, 0, 4))); assert.ok(!wants()); assert.ok(p.goTo(at(30, 0, 0)), 'the other room is still open'); p.path = []; p.goal = null; w.emit('crash', { thing: seat, at: at(8, 0, 0), loud: 2 }); w.run(1); assert.ok(!of(w, 'investigates').some(e => e.who === p), 'comes to look at a crash in there');
  t.burning.left = 0.1; w.run(1); assert.ok(!t.burning || t.gone); assert.ok(wants()); assert.ok(p.goUse(seat, 'sit'));
});
test('something small that burns keeps nobody out of the room', () => { const w = room(), t = w.add('secret_letter', at(0, 0, 0)), p = who(w, 25, 0); w.run(0.2); w.ignite(t, null); w.run(0.5); assert.ok(t.burning); assert.ok(p.goTo(at(-8, 0, 4))); });
test('the drunk and the sleeping do not see it, so a fire still catches them', () => {
  for (const [why, set] of [['drunk', p => { p.drunk = 0.8; }], ['asleep', (p, w) => { p.using = { thing: w.add('leather_armchair', at(3, 0, 0)), verb: 'sleep', left: 60 }; }]]) { const w = room(); alight(w); const p = comes(w, 3); set(p, w); w.run(2); assert.ok(!p.fleeing, why); w.physics.free(); }
  const w = room(); alight(w); const p = who(w, 25, 0); p.drunk = 0.8; assert.ok(p.goTo(at(-8, 0, 4)), 'a drunk walks in');
});
test('the drunk leave when they stand right beside it, the sleeping do not', () => {
  for (const [name, set, runs] of [['drunk', p => { p.drunk = 0.8; }, true], ['asleep', (p, w) => { p.using = { thing: w.add('leather_armchair', at(1.9, 0, 0)), verb: 'sleep', left: 60 }; }, false]]) { const w = room(), t = alight(w), p = comes(w, 0); p.pos.x = t.half.x + 0.9; set(p, w); w.run(1); assert.ok(!p.fleeing, `${name}, not at once`); w.run(2); assert.equal(!!p.fleeing, runs, name); w.physics.free(); }
});
test('the engineer and the guard still go in to do their work, the cleaner who has seen the mess waits until the fire is out', () => {
  for (const [role, kind, goes, x] of [['engineer', 'leak', true, 25], ['guard', 'crash', true, 25], ['cleaner', 'spill', false, 15.5]]) { const w = room(); w.add('chandelier', at(8, 7, 11)); const t = alight(w), p = comes(w, x, -1, { role }); p.idle = 99; w.emit(kind, { at: at(3, 0, 0), room: w.rooms.get('lab'), loud: 0.3 }); w.run(1.5); assert.equal(!!p.job && p.goal?.room.id === 'lab', goes, role); if (!goes) assert.ok(w.crowd.jobs.some(j => j.role === role && j.knows.has(p)), 'the cleaner has not seen it'); if (goes) { for (let i = 0; i < 40 && flat(p.pos, t.pos) > 4.5; i++) w.run(0.5); assert.ok(flat(p.pos, t.pos) <= 4.5, `${role} never gets there`); w.run(0.6); assert.ok(!p.fleeing, `${role} runs away`); } else { t.burning.left = 0.1; w.run(2); assert.ok(p.job && p.goal?.room.id === 'lab', 'the cleaner never comes'); } w.physics.free(); }
});
