import test from 'node:test';
import assert from 'node:assert/strict';
import { at20, lesson, mistake, PLAN, pull, until, verdict, visible, winch } from './school.js';

const chest = p => ({ ...p.pos, y: 1.1 }), end = b => b.w.physics.free();

test('chain: the glasses, then the cable, whenever and however slowly', () => {
  for (const k of at20) {
    const b = lesson('chain', 4 + k * 3), { w, p, r, lost } = b, gap = 2 + k * 13 / 19; assert.ok(visible(r.first.thing.pos) && visible(r.second.thing.pos) && visible(chest(p))); pull(w, r.first); w.run(gap); assert.ok(!p.dead); assert.equal(lost(), null); pull(w, r.second); assert.ok(until(w, 2, () => p.dead), `${gap.toFixed(1)} s apart, after ${4 + k * 3} s`);
    assert.equal(p.dead.how, 'electrocuted'); const { verdict: v, links } = verdict(w, p); assert.equal(v, 'accident'); assert.ok(links >= 2, `${links} links`); end(b);
  }
});
test('chain: one of the two is never enough, and the lesson stays open', () => { for (const role of ['first', 'second']) for (const wait of [4, 20, 50]) { const b = lesson('chain', wait); pull(b.w, b.r[role]); b.w.run(30); assert.ok(!b.p.dead, role); assert.equal(b.lost(), null, role); end(b); } });
test('chain: the other way round works as well, or the lesson is lost', () => { for (const gap of [1, 2, 4, 7, 11, 15]) { const b = lesson('chain', 8); pull(b.w, b.r.second); b.w.run(gap); pull(b.w, b.r.first); until(b.w, 15, () => b.p.dead || b.lost()); assert.ok(b.p.dead || b.lost() === 'missed', `${gap} s apart`); if (b.p.dead) assert.equal(verdict(b.w, b.p).verdict, 'accident'); end(b); } });
test('chain: without the armchair or the power it is lost', () => { for (const spoil of [b => pull(b.w, { thing: b.p.using.thing, part: 'leg' }), b => { b.w.circuits.get('hall').on = false; }]) { const b = lesson('chain', 8); spoil(b); assert.ok(mistake(b)); assert.equal(b.lost(), 'missed'); assert.ok(!b.p.dead); end(b); } });

test('tools: the winch pulls the bear over them, also 0.6 m beside them, and leaves no hole', () => {
  for (const k of at20) for (const aside of [null, { x: Math.cos(k * 2.4) * 0.6, y: Math.sin(k * 2.4) * 0.6 }]) {
    const b = lesson('tools', 5 + k * 3), { w, p, r, lost } = b, why = `after ${5 + k * 3} s, ${aside ? `${aside.x.toFixed(2)}, ${aside.y.toFixed(2)} aside` : 'on them'}`; assert.ok(visible(r.pull.thing.pos) && visible(r.to.at)); assert.ok(Math.hypot(r.to.at.x - p.pos.x, r.to.at.z - p.pos.z) < 0.4); assert.equal(lost(), null); winch(w, r, aside);
    assert.ok(until(w, 4, () => p.dead), why); assert.ok(['crushed', 'stabbed'].includes(p.dead.how), p.dead.how); assert.equal(verdict(w, p).verdict, 'accident'); assert.ok(!w.events.some(e => e.kind === 'shot')); end(b);
  }
});
test('tools: no single shot at the bear kills', () => { for (const part of ['plinth bolt', 'hide', 'claws']) for (const wait of [5, 30]) { const b = lesson('tools', wait); pull(b.w, { thing: b.r.pull.thing, part }); b.w.run(30); assert.ok(!b.p.dead, part); end(b); } });
test('tools: a bear that lies on the floor is of no use to anybody', () => {
  const b = lesson('tools', 8); pull(b.w, { thing: b.r.pull.thing, part: 'plinth bolt' }); assert.ok(mistake(b)); assert.equal(b.lost(), 'missed'); end(b);
  const c = lesson('tools', 8); winch(c.w, c.r, { x: 6, y: 0 }); until(c.w, 12, () => c.p.dead || c.lost()); assert.ok(!c.p.dead); if (!c.lost()) { winch(c.w, c.r); assert.ok(until(c.w, 6, () => c.p.dead), 'pulled aside, still standing and still of use'); } end(c);
});
test('nothing happens in five minutes without the player', () => { for (const id of ['chain', 'tools']) { const b = lesson(id, 5), { w, p, lost } = b, { verb, thing } = p.using ?? {}; assert.ok(verb, id); for (let i = 0; i < 30; i++) { w.run(10); assert.ok(w.people.every(q => q === p || q.room.id !== 'hall')); assert.ok(!p.dead && p.using?.verb === verb && p.using.thing === thing, `${id} after ${i * 10} s`); assert.equal(lost(), null); } end(b); } });
test('called away by a shot into the wall she comes back, the heavy sleeper stays in the chair, and the planned way still works', () => { for (const id of ['chain', 'tools']) { const b = lesson(id, 8), at = { ...b.p.pos }; b.w.emit('shot', { at: { x: 3.5, y: 1.5, z: -14 }, part: 'wall', dir: { x: 0, y: 0, z: -1 }, loud: 0.45 }); assert.equal(until(b.w, 8, () => Math.hypot(b.p.pos.x - at.x, b.p.pos.z - at.z) > 1), id === 'tools', id); assert.ok(until(b.w, 25, () => b.p.using && !b.p.path.length)); assert.equal(b.lost(), null); b.w.run(1); PLAN[id](b); assert.ok(until(b.w, 6, () => b.p.dead), id); end(b); } });
