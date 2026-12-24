import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/sim/contract.js';
import { CLAUSES, clauseMet, clauseThings, clauseWindow } from '../src/play/clauses.js';
import { evening, seek } from './hotels.js';

const offer = { clause: { id: 'gathering', arg: null } }, gong = w => [...w.things.values()].find(t => t.def.summons), has = c => c.placements.some(p => p.type === 'dinner_gong'), rang = seek(has), open = c => { const b = buildWorld(c); b.world.run(4); return b; }, until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); };
const near = (a, b, tell) => assert.ok(Math.abs(a - b) < 0.25, `${tell}: ${a} instead of ${b}`);

test('the gong calls a gathering that counts, and whoever was called stays for it', () => {
  const { world: w, target: t, guests } = open(rang), g = gong(w); assert.ok(!w.evening.gathering); w.shoot(g, 'gong'); assert.ok(until(w, 5, () => w.evening.gathering)); assert.equal(w.evening.gathering.room, g.def.summons); w.run(25); assert.ok(guests.filter(p => p.room?.id === g.def.summons).length >= 4, 'hardly anybody came');
  t.die('crushed', w.emit('fall', { thing: g, cause: null })); assert.ok(clauseMet(offer, { world: w, victim: t, result: {} })); w.physics.free();
});
test('a gathering called by the gong ends like any other, and everybody may leave again', () => {
  const { world: w, guests } = open(rang), was = guests.map(p => [...p.allowed].sort().join()); w.shoot(gong(w), 'gong'); assert.ok(until(w, 5, () => w.evening.gathering)); assert.ok(until(w, 46, () => !w.evening.gathering), 'it never ends'); assert.deepEqual(guests.map(p => [...p.allowed].sort().join()), was); w.physics.free();
});
test('the window says at every moment how long until the gathering opens or closes, and it is right', () => {
  for (const ring of [false, true]) {
    const { world: w, target: t } = open(rang), seen = []; if (ring) { w.run(6); w.shoot(gong(w), 'gong'); assert.ok(until(w, 5, () => w.evening.gathering)); } let at = clauseWindow(offer, w, t), due = w.time + at.left; assert.equal(at.open, ring);
    for (let i = 0; i < 3000 && seen.length < 3; i++) { w.run(0.1); const now = clauseWindow(offer, w, t); assert.equal(now.open, !!w.evening.gathering); assert.ok(now.left >= -1e-6 && now.left <= now.of + 1e-6, `${now.left} of ${now.of}`); if (now.open !== at.open) { near(w.time, due, `change ${seen.length} came`); seen.push(now.open); due = w.time + now.left; } at = now; } assert.deepEqual(seen, ring ? [false, true, false] : [true, false, true]); w.physics.free();
  }
});
test('there is no window for the dead, nor for a clause without a right moment', () => { const { world: w, target: t } = open(rang); assert.equal(clauseWindow({ clause: { id: 'single', arg: null } }, w, t), null); t.die('fell', null); assert.equal(clauseWindow(offer, w, t), null); w.physics.free(); });
test('the gong carries the sign as long as ringing it would do something', () => { const { world: w } = open(rang), g = gong(w), is = l => { const things = clauseThings(offer, w); assert.equal(things.length, l.length); assert.ok(things.every((t, i) => t === l[i])); }; is([g]); w.shoot(g, 'gong'); w.run(1); is([]); w.run(92); is([g]); assert.equal(clauseThings({ clause: { id: 'single', arg: null } }, w).length, 0); w.physics.free(); });
test('the fuse box carries the sign for the dark as long as it still has power to cut', () => { const { world: w } = open(rang), box = [...w.things.values()].find(t => t.type === 'fuse_box'), dark = { clause: { id: 'dark', arg: null } }, is = n => { const l = clauseThings(dark, w); assert.equal(l.length, n); assert.ok(l.every(t => t === box)); }; is(1); w.shoot(box, 'main switch'); w.step(); is(0); w.physics.free(); });
test('the clause is offered exactly where the player can call a gathering', () => { const x = CLAUSES.find(x => x.id === 'gathering'); let no = 0; for (let i = 0; i < 12; i++) { const c = evening(i, 0); assert.equal(x.fits(c, 0), has(c)); if (!has(c)) no++; } assert.equal(x.fits({ ...rang, placements: rang.placements.filter(p => p.type !== 'dinner_gong') }, 0), false); });
