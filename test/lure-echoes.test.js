import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from '../src/sim/lure.js';
import { at, doing, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), DOWN = { x: 0, y: -0.1, z: -1 };
const front = t => ({ x: t.pos.x, y: t.pos.y, z: t.pos.z + t.half.z }), until = (w, s, ok) => { for (let i = 0; i < s * 10 && !ok(); i++) w.run(0.1); return ok(); };
const rolling = guarded => { const w = lab(), t = w.add('whisky_cask', at(0, 0, 0)), guard = guarded ? who(w, 12.5, 12.5, { role: 'guard', name: 'Lucian Mirza', traits: { curious: 0.5, nervous: 0.3 } }) : null; w.add('aquarium', at(0, 0, -4)); w.run(0.4); return { w, t, guard, hole: front(t), says: drawn(w, front(t), { thing: t, part: 'chock', dir: DOWN }) }; };

test('a cask that rolls away after a quiet hit may crash into something: the scope does not say that nobody comes', () => {
  const { w, t, guard, hole, says } = rolling(true); assert.ok(says, 'not nobody'); assert.ok(!says.who, 'and no name'); w.shoot(t, 'chock', DOWN, null, hole); assert.ok(until(w, 9, () => guard.job), 'he goes'); assert.equal(guard.job.cause.kind, 'crash'); w.physics.free();
});
test('a cask that rolls away where nobody would hear it: nobody', () => { const { w, says } = rolling(false); assert.ok(!says); w.physics.free(); });
test('a shot that makes the horses bolt: a jumpy person is marked without a place, because the crash of the sleigh drives them somewhere else', () => {
  const dir = { x: 0, y: -1, z: -0.2 }, scene = sleigh => { const w = lab({ outdoors: true }), t = sleigh ? w.add('sleigh', at(-3, 0, 0)) : null, rider = who(w, -1.5, 0.2, { name: 'Milos Quill' }), noor = who(w, 5, 4, { name: 'Noor Van Aldin', traits: { curious: 0.5, nervous: 0.8 } }); w.run(0.3); if (t) assert.ok(doing(w, rider, t, 'ride')); const hole = at(1.2, 0, 1); return { w, noor, hole, says: drawn(w, hole, { dir }) }; };
  const mark = s => [s.says, ...(s.says?.also ?? [])].find(a => a?.who === s.noor), calm = scene(false), wild = scene(true); assert.ok(mark(calm)?.to, 'without a sleigh there is a place'); calm.w.physics.free(); assert.ok(mark(wild), 'she is still marked'); assert.equal(mark(wild).to, null);
  const { w, noor, hole } = wild, n = w.events.length, was = { ...noor.pos }; w.emit('shot', { at: hole, part: 'ground', dir, loud: 0.45 }); w.run(3); assert.ok(w.events.slice(n).some(e => e.kind === 'bolts'), 'the horses bolt'); assert.ok(flat(was, noor.pos) > 1, 'and she runs'); w.physics.free();
});
