import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, makeContract } from '../src/sim/contract.js';
import { drawn } from '../src/sim/lure.js';
import { vacant } from '../src/sim/nav.js';
import { at, gadget, hotel, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), same = (a, b) => assert.ok(a === b, `${a?.name ?? a?.type} instead of ${b?.name ?? b?.type}`), DOWN = { x: 0, y: -1, z: -0.3 }, SPOT = at(-9, 0, 4);
const until = (w, s, ok) => { for (let i = 0; i < s * 10 && !ok(); i++) w.run(0.1); return ok(); }, leans = (p, rail) => p.using?.verb === 'lean' && p.using.thing === rail;
const upstairs = traits => { const w = hotel(), rail = w.add('balcony_railing', at(-10.5, 5, 2.14), { room: 'balcony_w' }), p = who(w, -10, -4, { y: 5, target: true, traits: { curious: 1, nervous: 0.1, ...traits } }); w.run(0.2); return { w, rail, p }; };
const calls = { whistle: { aim: { gadget: 'whistler' }, go: (w, q) => gadget(w, 'whistler', { at: q }) }, bullet: { aim: { dir: DOWN }, go: (w, q) => w.emit('shot', { at: q, part: 'ground', dir: DOWN, loud: 0.45 }) } };

for (const [name, { aim, go }] of Object.entries(calls)) test(`a ${name} on the terrace brings whoever is upstairs to the railing they can see it from, and the scope shows that place`, () => {
  const { w, rail, p } = upstairs(), says = drawn(w, SPOT, aim); same(says?.who, p); assert.ok(says.to, 'a place'); assert.equal(w.roomAt(says.to)?.id, 'balcony_w'); go(w, SPOT); assert.ok(until(w, 9, () => leans(p, rail)), `${p.using?.verb} in ${p.room.id}`); w.run(1.5); assert.ok(leans(p, rail)); assert.ok(flat(p.pos, says.to) < 0.4, `${flat(p.pos, says.to).toFixed(2)} m off`);
  w.shoot(rail, 'left bolt'); w.run(2); assert.equal(p.dead?.how, 'fell'); w.physics.free();
});
test('a jumpy person upstairs backs away and does not go to the railing', () => { const { w, rail, p } = upstairs({ nervous: 0.85 }); gadget(w, 'whistler', { at: SPOT }); assert.ok(!until(w, 9, () => leans(p, rail))); w.physics.free(); });
test('in real hotels a whistle below a balcony brings the target from the suite to the railing, when nobody nearer hears it', t => {
  const tried = [], missed = []; for (let seed = 1; seed <= 18; seed++) {
    const { world: w, target: p } = buildWorld(makeContract(seed * 7919, { level: 1 })); w.run(4); const rail = [...w.things.values()].find(q => q.def.guards_drop && !q.gone && q.fixed && q.room.id === ['balcony_w', 'balcony_e', 'balcony_r'][seed % 3]), link = rail && w.links.find(l => l.open && (l.a === rail.room || l.b === rail.room) && !(l.a === rail.room ? l.b : l.a).outdoors), suite = link && (link.a === rail.room ? link.b : link.a);
    const spot = suite && [...Array(60).keys()].map(i => ({ x: link.at.x + Math.sin(i * 2.4) * (2 + i / 20), y: suite.min.y, z: link.at.z + Math.cos(i * 2.4) * (2 + i / 20) })).find(q => q.x > suite.min.x + 0.5 && q.x < suite.max.x - 0.5 && q.z > suite.min.z + 0.5 && q.z < suite.max.z - 0.5 && vacant(w, suite, q)); if (!spot || p.traits.nervous > 0.7 || p.traits.curious < 0.2) { w.physics.free(); continue; }
    p.leave(); Object.assign(p, { pos: spot, room: suite, onStairs: false, stair: null, job: null, fleeing: null, idle: 3 }); for (const q of w.people) if (q !== p) q.deaf = w.time + 60; w.run(0.2); const hole = { x: rail.pos.x + 1, y: 0.05, z: rail.pos.z + 2 }, says = drawn(w, hole, { gadget: 'whistler' }), place = [says, ...(says?.also ?? [])].find(a => a?.who === p)?.to; gadget(w, 'whistler', { at: hole }); const there = until(w, 12, () => p.using?.verb === 'lean' && p.using.thing.def.guards_drop); w.run(1.5);
    tried.push(seed); if (!there || !place || flat(place, p.pos) > 0.4) missed.push(`${seed} ${rail.room.id}: says ${says?.who?.name} ${says?.mood} ${place ? flat(place, p.pos).toFixed(2) : 'no place'}, ${there ? 'leans' : `${p.using?.verb ?? p.state} in ${p.room.id}`}, first ${w.events.find(e => e.kind === 'lured' || e.kind === 'investigates')?.who?.name}`); w.physics.free();
  } t.diagnostic(`${tried.length - missed.length} of ${tried.length} houses: ${missed.join('; ')}`); assert.ok(tried.length >= 10, String(tried.length)); assert.ok(missed.length <= 1, missed.join('\n'));
});
