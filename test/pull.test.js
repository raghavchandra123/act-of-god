import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { catches, covers } from '../src/sim/dangers.js';
import { check, fire, moves } from '../src/sim/gadgets.js';
import { lit } from '../src/play/plan.js';
import { Foresight } from '../src/sim/pull.js';
import { World } from '../src/sim/world.js';
import { evening } from './hotels.js';
import { at, gadget, lab, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), end = (t, o = {}) => ({ thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, ...o }), chest = p => ({ who: p, at: { ...p.pos, y: p.pos.y + 1.3 } });
const line = (a, b) => ({ ...a, to: b }), foresee = (w, hit) => { const f = new Foresight(w); let r = f.ask(hit); for (let i = 0; i < 400 && r.busy; i++) { f.step(9); r = f.ask(hit); } assert.ok(!r.busy, 'never done'); return r; };
const real = (w, hit) => { const n = w.events.length; gadget(w, 'winch', hit); w.run(4.5); return w.events.slice(n); };

test('the end shown is the end that moves, for every pair of weights and in both orders', () => {
  const types = ['marble_bust', 'writing_desk', 'bookcase', 'grand_piano', 'fireplace', 'red_carpet', 'banquet_table'];
  for (const a of types) for (const b of types) if (a !== b) {
    const w = lab(), s = w.add(a, at(-7, 0, 0)), t = w.add(b, at(7, 0, 0)), hit = line(end(s), end(t)); w.run(0.3); const m = moves(hit), e = real(w, hit).find(e => ['dragged', 'pulled_off', 'strung'].includes(e.kind));
    assert.equal({ dragged: ['drag', 'whip'], pulled_off: ['strip'], strung: ['string'] }[e.kind].includes(m.how), true, `${a} ${b}: ${m.how}, but ${e.kind}`); if (e.thing) assert.ok(m.thing === e.thing, `${a} ${b}: shows the wrong end`); w.physics.free();
  }
});

test('a bookcase first and a desk second: the lighter desk moves, and the bookcase stays', () => {
  const w = lab(), b = w.add('bookcase', at(-6, 0, 0)), d = w.add('writing_desk', at(6, 0, 0)); w.run(0.3); const r = foresee(w, line(end(b), end(d))); assert.equal(r.how, 'drag'); assert.ok(r.thing === d); assert.ok(r.stop.at.x < 4, `x ${r.stop.at.x}`); w.physics.free();
});

test('what is shown is where it stops, in the open, at a wall, at something heavy, from the ceiling and through a window', () => {
  const house = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: at(-30, 0, -14), max: at(0, 5, 0) }); w.addRoom({ id: 'terrace', outdoors: true, min: at(-30, 0, 0), max: at(0, 9, 14) }); return w; };
  const cases = {
    'ground, bookcase': () => { const w = lab(); return [w, w.add('bookcase', at(-9, 0, 0)), { at: at(-2, 0, 3) }]; },
    'ground, desk': () => { const w = lab(); return [w, w.add('writing_desk', at(-9, 0, 0)), { at: at(-4, 0, 1) }]; },
    'wall, armchair': () => { const w = lab(); return [w, w.add('leather_armchair', at(-3, 0, 0)), { wall: true, at: at(-3, 1, -14) }]; },
    'piano, bookcase': () => { const w = lab(), g = w.add('grand_piano', at(5, 0, 0)); return [w, w.add('bookcase', at(-5, 0, 0)), end(g)]; },
    'fireplace, piano': () => { const w = lab(), g = w.add('fireplace', at(8, 0, 2)); return [w, w.add('grand_piano', at(-5, 0, 0)), end(g)]; },
    'ceiling, chandelier': () => { const w = lab(), g = w.add('billiard_table', at(5, 0, 0)); return [w, w.add('chandelier', at(0, 6, 0)), end(g)]; },
    'window, bookcase': () => { const w = house(); return [w, w.add('bookcase', at(-14.9, 0, -4)), { at: at(-14.9, 0.5, 7) }]; },
    'broken window, bust': () => { const w = house(), t = w.add('marble_bust', at(-14.9, 0, -6)); for (const g of w.panes) if (g.x0 < -14.9 && g.x1 > -14.9) w.breakPane(g, null, 1, null, at(-14.9, 1, 0), 5); return [w, t, { at: at(-14.9, 0.5, 7) }]; },
    'off a table, bust': () => { const w = lab(), t = w.add('billiard_table', at(-3, 0, 0)), s = w.add('marble_bust', at(-3, t.half.y * 2, 0)); return [w, s, { at: at(6, 1, 0) }]; }
  };
  for (const [name, make] of Object.entries(cases)) { const [w, t, to] = make(); w.run(0.4); const from = { ...t.pos }, r = foresee(w, line(end(t), to)); assert.equal(r.how, 'drag', name); real(w, line(end(t), to)); assert.ok(!t.gone, name); assert.ok(flat(t.pos, from) > 1, `${name}: did not move`); assert.ok(flat(r.stop.at, t.pos) < 0.5, `${name}: shown ${r.stop.at.x.toFixed(2)} ${r.stop.at.z.toFixed(2)}, stops ${t.pos.x.toFixed(2)} ${t.pos.z.toFixed(2)}`); w.physics.free(); }
});

test('what goes into the water is shown in the water', () => {
  const w = lab(), tub = w.add('bathtub', at(3, 0, 0)), stand = w.add('plinth', at(-3, 0, 0)), h = w.add('hair_dryer', at(-3, stand.half.y * 2, 0)); w.run(0.3); const hit = line(end(h), { thing: tub, part: 'tub', at: at(tub.pos.x - 0.6, 0.3, 0) }), r = foresee(w, hit); assert.ok(flat(r.stop.at, tub.pos) < 0.8, `${r.stop.at.x}`); real(w, hit); assert.ok(h.within === tub); w.physics.free();
});

test('asking changes nothing in the real hotel', () => {
  const run = ask => { const { world: w } = buildWorld(makeContract(8020)); w.run(3); const things = [...w.things.values()], list = things.filter(t => !t.gone && !t.fixed && t.def.mass > 30), said = []; w.listeners.push(e => said.push(`${e.kind} ${e.time.toFixed(3)}`)); for (let i = 0; i < 240; i++) { if (ask && i % 40 === 0) foresee(w, line(end(list[i / 40 * 3 % list.length]), { at: at(list[0].pos.x, 1, -3) })); w.step(); } const out = things.map(t => [t.id, t.gone, +t.pos.x.toFixed(4), +t.pos.y.toFixed(4), +t.pos.z.toFixed(4)]).concat(w.people.map(p => [p.name, p.pos.x, p.pos.z, p.down])); w.physics.free(); return JSON.stringify([out, said, w.nextId]); };
  assert.ok(run(false) === run(true));
});

test('when nothing would move it says so: a tripwire, and a line that is refused', () => {
  const w = lab(), a = w.add('fireplace', at(0, 0, -5)), b = w.add('fireplace', at(0, 0, 5)); w.run(0.3); const low = o => ({ ...o, at: { ...o.at, y: 0.4 } }), high = o => ({ ...o, at: { ...o.at, y: 2.5 } });
  let r = foresee(w, line(low(end(a)), low(end(b)))); assert.equal(r.how, 'string'); assert.ok(r.stop === null); assert.ok(r.danger === null); for (const hit of [line(high(end(a)), high(end(b))), line(end(a), end(a)), line({ at: at(0, 0, 0) }, { at: at(3, 0, 0) })]) { assert.equal(check(w, 'winch', hit).ok, false); r = foresee(w, hit); assert.equal(r.how, 'nothing'); assert.ok(r.stop === null); } w.physics.free();
});

test('somebody hooked by the clothes is shown where they stand, and a cloth on its way', () => {
  const w = lab(), post = w.add('fireplace', at(8, 0, 0)), p = who(w, 0, 0), t = w.add('banquet_table', at(-6, 0, 0)); w.run(0.3); let r = foresee(w, line(chest(p), end(post))); assert.equal(r.how, 'hook'); assert.ok(r.who === p); assert.ok(r.danger === null);
  r = foresee(w, line({ ...end(t), part: 'cloth' }, end(post))); assert.equal(r.how, 'strip'); assert.ok(r.thing === t); assert.ok(r.stop.at.x > -6); assert.ok(!t.parts.cloth.broken); w.physics.free();
});

test('the lane reaches as far as the thing really goes, and only where it is low enough to hit', () => {
  let w = lab(), b = w.add('bookcase', at(-9, 0, 0)), r; w.run(0.3); r = foresee(w, line(end(b), { at: at(-4, 1, 0) })); assert.ok(r.danger); assert.ok(covers(r.danger, at(-4, 0, 0))); assert.ok(!covers(r.danger, at(-4, 0, 1.5))); const stop = r.stop.at.x; assert.ok(covers(r.danger, at(stop - 0.8, 0, 0))); assert.ok(!covers(r.danger, at(stop + 1.6, 0, 0))); w.physics.free();
  w = lab(); b = w.add('bookcase', at(-8, 0, 0)); const p = who(w, 2.9, 0); w.run(0.3); const hit = line(end(b), { at: at(0, 0.02, 0) }); r = foresee(w, hit); assert.ok(covers(r.danger, p.pos), 'the top of a bookcase that falls over at the end'); real(w, hit); assert.ok(b.up < 0.3); assert.ok(p.dead || p.down > 0, 'nobody hit by the falling top'); w.physics.free();
  w = lab(); const c = w.add('chandelier', at(-6, 7, 0)); r = foresee(w, line(end(c), { at: at(8, 1, 0) })); assert.ok(r.danger); assert.ok(!covers(r.danger, at(-5, 0, 0)), 'it is still above their heads there'); w.physics.free();
  w = lab(); const l = w.add('reception_bell', at(-6, 0, 0)); w.run(0.3); r = foresee(w, line(end(l), { at: at(0, 1, 0) })); assert.equal(r.how, 'drag'); assert.ok(r.danger === null); w.physics.free();
});

test('a furnished hotel: nine of ten pulls stop within half a metre of what was shown', () => {
  let n = 0, good = 0; const bad = []; for (const seed of [101, 8020, 15939]) for (let k = 0; k < 6; k++) {
    const { world: w } = buildWorld(makeContract(seed)); w.run(2 + k); const list = [...w.things.values()].filter(t => !t.gone && !t.fixed && !t.within && t.def.mass > 25 && !t.room.outdoors), t = list[(k * 7 + 3) % list.length], r0 = t.room, to = { at: at(k % 2 ? r0.min.x + 1.5 : r0.max.x - 1.5, r0.min.y + 0.9, (r0.min.z + r0.max.z) / 2) }, hit = line(end(t), to);
    if (!check(w, 'winch', hit).ok || flat(t.pos, to.at) < 2) { w.physics.free(); continue; } const r = foresee(w, hit); n++; real(w, hit); const off = t.gone ? 0 : flat(r.stop.at, t.pos); if (off < 0.5) good++; else bad.push(`${seed}/${k} ${t.type} ${off.toFixed(2)}`); w.physics.free();
  } assert.ok(n >= 12, `only ${n} pulls`); assert.ok(good / n >= 0.9, `${good} of ${n}: ${bad.join(', ')}`);
});

test('a furnished hotel: whoever the pull kills stands in the lane, also when the thing bounces off something afterwards', () => {
  let n = 0, good = 0; const bad = []; for (const i of [2, 6, 9, 13]) {
    const start = () => { const { world: w } = buildWorld(evening(i, 0, 1 + i % 6)); w.run(5); return w; }, w = start(), pairs = []; for (const [k, p] of w.people.entries()) for (const t of w.things.values()) if (!p.dead && !t.gone && !t.fixed && !t.joint && !t.within && !t.carrier && t.room === p.room && t.def.mass > 30 && p.using?.thing !== t && flat(t.pos, p.pos) > 3 && flat(t.pos, p.pos) < 7.5 && Math.abs(t.nearest({ ...t.pos, y: -99 }).y - p.pos.y) < 0.4 && !pairs.some(q => q.id === t.id)) pairs.push({ k, id: t.id }); w.physics.free();
    for (const { k, id } of pairs.slice(0, 6)) { const w = start(), p = w.people[k], t = w.things.get(id), hit = line(end(t), chest(p)); if (!check(w, 'winch', hit).ok) { w.physics.free(); continue; } const r = foresee(w, hit); real(w, hit); if (p.dead && r.danger) { n++; if (catches(r.danger, p)) good++; else bad.push(`${i} ${t.type}`); } w.physics.free(); }
  } assert.ok(n >= 12, `only ${n} deaths`); assert.ok(good / n >= 0.9, `${good} of ${n}: ${bad.join(', ')}`);
});

test('the work is spread: one call never does more steps than it was allowed, and a moved aim starts again', () => {
  const w = lab(), b = w.add('bookcase', at(-9, 0, 0)), f = new Foresight(w); w.run(0.3); let r = f.ask(line(end(b), { at: at(0, 1, 0) })); assert.ok(r.busy); assert.ok(r.thing === b, 'the arrow does not wait'); assert.equal(f.step(5), 5); const same = f.ask(line(end(b), { at: at(0.02, 1, 0) })); assert.ok(same === r, 'a tremor of the hand starts nothing new'); r = f.ask(line(end(b), { at: at(0, 1, 6) })); assert.ok(r !== same); assert.ok(r.busy); f.clear(); assert.equal(f.step(5), 0); w.physics.free();
});

test('aiming at somebody who walks: the stop is there within half a second, stays, and is never for an aim far from the one now', () => {
  for (const [speed, most] of [[1.2, 0.65], [2.4, 1]]) {
    const w = lab(), b = w.add('bookcase', at(-9, 0, 0)), f = new Foresight(w); w.run(0.3); let seen = null, blank = 0, old = 0; const off = []; for (let i = 0; i < 180; i++) {
      const to = at(0, 1.2, -4 + i * speed / 60), hit = line(end(b), { at: to }), r = f.ask(hit); assert.ok(r.how === 'drag'); f.step(20); if (r.stop) { seen ??= i; old = Math.max(old, Math.abs(f.shown.z - to.z)); if (i % 12 === 0) off.push(flat(r.stop.at, foresee(w, hit).stop.at)); } else if (seen !== null) blank++;
    } assert.ok(seen !== null && seen <= 30, `${speed} m/s: first shown after ${seen} frames`); assert.equal(blank, 0, `${speed} m/s: gone for ${blank} frames`); assert.ok(old <= most, `${speed} m/s: for an aim ${old.toFixed(2)} m away`); off.sort((a, b) => a - b); assert.ok(off[Math.floor(off.length * 0.8)] < most * 1.5, `${speed} m/s: off by ${off.map(x => x.toFixed(2)).join(' ')}`); w.physics.free();
  }
});

test('an aim that jumps, or another thing, clears the old stop at once', () => {
  const w = lab(), b = w.add('bookcase', at(-9, 0, 0)), d = w.add('writing_desk', at(-9, 0, 5)), f = new Foresight(w); w.run(0.3); const show = hit => { let r = f.ask(hit); for (let i = 0; i < 60 && r.busy; i++) { f.step(20); r = f.ask(hit); } return r; }; assert.ok(show(line(end(b), { at: at(0, 1, 0) })).stop); assert.ok(f.ask(line(end(b), { at: at(0, 1, 3) })).stop === null); assert.ok(show(line(end(b), { at: at(0, 1, 3) })).stop); assert.ok(f.ask(line(end(d), { at: at(0, 1, 3) })).stop === null); f.clear(); w.physics.free();
});

test('an aim that comes to rest is worked out for exactly where it rests', () => {
  const w = lab(), b = w.add('bookcase', at(-9, 0, 0)), f = new Foresight(w); w.run(0.3); let r; for (let i = 0; i < 90; i++) { r = f.ask(line(end(b), { at: at(0, 1.2, Math.min(1, i * 0.02)) })); f.step(20); } const still = foresee(w, line(end(b), { at: at(0, 1.2, 1) })); assert.ok(r.stop && !r.busy); assert.ok(flat(r.stop.at, still.stop.at) < 0.15, `${flat(r.stop.at, still.stop.at).toFixed(2)} m apart`); f.clear(); w.physics.free();
});

test('a sleigh with its horses: they bolt, and the preview goes where they take it', () => {
  const yard = () => lab({ outdoors: true, temp: 8, min: at(-30, 0, -30), max: at(30, 9, 30) }); for (const [yaw, to] of [[0, at(6, 1, 0)], [1.2, at(-6, 1, 3)], [Math.PI / 2, at(0, 1, 7)], [0, at(0, 1, 6)]]) {
    let w = yard(), t = w.add('sleigh', at(0, 0, -8), { yaw }); w.run(0.3); const hit = line(end(t), { at: { ...to, z: to.z - 8 } }), r = foresee(w, hit); assert.equal(w.animals.length, 0, 'the real horses heard the preview'); gadget(w, 'winch', hit); w.run(0.3); assert.equal(w.animals.length, 1, 'the horses stay calm'); w.run(9); assert.ok(flat(r.stop.at, t.pos) < 1, `${yaw}: shown ${r.stop.at.x.toFixed(1)} ${r.stop.at.z.toFixed(1)}, stops ${t.pos.x.toFixed(1)} ${t.pos.z.toFixed(1)}`); const stop = { ...t.pos }; w.physics.free();
    const mid = at(stop.x / 2, 0, (stop.z - 8) / 2); w = yard(); t = w.add('sleigh', at(0, 0, -8), { yaw }); const p = who(w, mid.x, mid.z); p.yaw = yaw; w.run(0.3); const q = foresee(w, line(end(t), hit.to)); assert.ok(q.danger && catches(q.danger, p), `${yaw}: the lane misses who stands before the horses`); assert.ok(q.danger.mild, 'sure of somebody who can jump aside'); gadget(w, 'winch', line(end(t), hit.to)); w.run(6); assert.ok(p.dead || p.down > 0, `${yaw}: nobody hurt`); w.physics.free();
  }
});

test('a sleigh with a wall before its horses: the preview turns to the same side as they do', () => {
  for (const x of [-12, 0, 12]) { const w = lab({ outdoors: true, temp: 8, min: at(-30, 0, -30), max: at(30, 9, 30), seed: 5 + x }), t = w.add('sleigh', at(x, 0, 26), { yaw: 0 }); w.run(0.3); const hit = line(end(t), { at: at(x + 6, 1, 24) }), r = foresee(w, hit); gadget(w, 'winch', hit); w.run(9); assert.ok(Math.abs(t.pos.x - x) > 5, `${x}: stays`); assert.ok(flat(r.stop.at, t.pos) < 1, `${x}: shown ${r.stop.at.x.toFixed(1)} ${r.stop.at.z.toFixed(1)}, stops ${t.pos.x.toFixed(1)} ${t.pos.z.toFixed(1)}`); assert.ok(r.danger); w.physics.free(); }
});

test('a sleigh without its harness goes where the line pulls it', () => {
  const w = lab({ outdoors: true, temp: 8, min: at(-30, 0, -30), max: at(30, 9, 30) }), t = w.add('sleigh', at(-6, 0, 0)); w.run(0.3); w.shoot(t, 'harness'); w.run(4); const hit = line(end(t), { at: at(2, 1, 0) }), r = foresee(w, hit); real(w, hit); assert.ok(flat(r.stop.at, t.pos) < 0.5, `${flat(r.stop.at, t.pos).toFixed(2)} m`); assert.ok(r.danger && covers(r.danger, at(0, 0, 0))); w.physics.free();
});

const POINTS = { floor: x => at(x, 0.02, 0), height: x => at(x, 1.2, 0) }, past = (w, t, x) => { gadget(w, 'winch', line(end(t), { at: x })); let v = 0; for (let i = 0; i < 300; i++) { w.step(); if (t.pos.x < x.x - t.half.x - 0.5) v = Math.max(v, t.body.linvel().x); } return { v, front: t.nearest({ ...t.pos, x: 99 }).x - x.x, on: t.pos.x - x.x }; };

test('the pull ends at the second point: the thing gets there at full speed and only slides on a little', () => {
  for (const type of ['bookcase', 'grand_piano', 'jukebox', 'writing_desk', 'leather_armchair', 'marble_bust', 'dining_chair']) for (const [name, point] of Object.entries(POINTS)) {
    const w = lab(), t = w.add(type, at(-8, 0, 0)); w.run(0.3); const r = past(w, t, point(0)), fast = Math.min(8.5, Math.max(3.2, 9.5 - t.def.mass / 110)); assert.ok(r.v > fast * 0.85, `${type} ${name}: only ${r.v.toFixed(1)} m/s on the way`); assert.ok(r.front > -0.4, `${type} ${name}: stops ${(-r.front).toFixed(2)} m short`); assert.ok(r.on < (t.def.mass >= 100 ? 2.5 : 3.5), `${type} ${name}: slides ${r.on.toFixed(2)} m on`); w.physics.free();
  }
});

test('the line is gone when the pull is over, at the point or at something it cannot pass', () => {
  for (const wall of [false, true]) { const w = lab(), t = w.add('writing_desk', at(-6, 0, 0)); if (wall) w.add('fireplace', at(-2, 0, 0)); w.run(0.3); gadget(w, 'winch', line(end(t), { at: at(wall ? 6 : -1, 0.02, 0) })); w.run(0.2); assert.ok(w.line.until > w.time); w.run(1.1); assert.ok(w.line.until <= w.time, `${wall}`); assert.ok(!t.rolling, `${wall}: still without a grip on the floor`); w.physics.free(); }
});

test('whoever stands between the points is hit at full speed, and whoever stands just behind the point by the sliding on', () => {
  for (const type of ['bookcase', 'writing_desk', 'grand_piano']) for (const [x, kill] of [[-2, true], [0.9, false], [7, null]]) {
    const w = lab(), t = w.add(type, at(-8, 0, 0)), p = who(w, x, 0); w.run(0.3); gadget(w, 'winch', line(end(t), { at: at(0, 0.02, 0) })); w.run(4); if (kill) assert.ok(p.dead, `${type}: alive between the points`); else if (kill === false) assert.ok(p.dead || p.down > 0 || w.events.some(e => e.who === p && e.kind === 'hurt'), `${type}: nothing just behind the point`); else assert.ok(!p.dead && !p.down, `${type}: hit 7 m behind the point`); w.physics.free();
  }
});

test('a thing lower than the point stops under it, and the line lets go', () => {
  const w = lab(), t = w.add('writing_desk', at(-8, 0, 0)); w.run(0.3); gadget(w, 'winch', line(end(t), { at: at(-4, 1.2, 0) })); w.run(1); assert.ok(!t.hauled, 'still on the line'); w.run(2); assert.ok(Math.abs(t.pos.x + 4) < 0.5, `x ${t.pos.x.toFixed(2)}`); w.physics.free();
});

test('what is pulled up to a point falls from it as hard as ever', () => {
  const w = lab(), t = w.add('marble_bust', at(-4, 0, 0)); w.run(0.3); gadget(w, 'winch', line(end(t), { wall: true, at: at(0, 6, 0) })); let top = 0, fast = 0; for (let i = 0; i < 300; i++) { w.step(); top = Math.max(top, t.pos.y); fast = Math.max(fast, -t.body.linvel().y); } assert.ok(top > 4.5, `only up to ${top.toFixed(1)}`); assert.ok(fast > 0.85 * Math.sqrt(2 * 9.81 * (top - t.half.y)), `falls at ${fast.toFixed(1)} m/s from ${top.toFixed(1)} m`); w.physics.free();
});

test('a second line on the same thing takes over, and the thing still comes to rest', () => {
  const w = lab(), t = w.add('writing_desk', at(-8, 0, 0)); w.run(0.3); gadget(w, 'winch', line(end(t), { at: at(6, 0.02, 0) })); w.run(0.5); const x = t.pos.x; gadget(w, 'winch', line(end(t), { at: at(x, 0.02, 9) })); w.run(4); assert.ok(!t.rolling); assert.ok(t.pos.z > 7 && t.pos.z < 13, `z ${t.pos.z.toFixed(2)}`); assert.ok(Math.abs(t.pos.x - x) < 2.5, `x ${(t.pos.x - x).toFixed(2)}`); w.physics.free();
});

test('the winch counts as deadly only if the thing really gets to him: not when it catches on something on its way', () => {
  for (const [type, post, off, sure] of [['bookcase', 'grand_piano', -1, false], ['treadmill', 'billiard_table', 1, false], ['treadmill', 'grand_piano', -2.2, true], ['bookcase', 'fireplace', 9, true]]) {
    const w = lab(), t = w.add(type, at(-5, 0, 0)); w.add(post, at(-2.5, 0, off)); const p = who(w, 1.4, 0); p.freeze = 99; w.run(0.3); const hit = line(end(t), { at: at(5, 0.6, 0) }), { danger } = foresee(w, hit); assert.equal(lit([danger], p).length > 0, sure, `${type}, ${post} at ${off}`); real(w, hit); assert.equal(!!p.dead, sure, `${type}, ${post} at ${off}, for real`); w.physics.free();
  }
});

test('the winch counts as deadly only if the thing is there before he can be gone', () => {
  const pull = away => { const w = lab(), t = w.add('mud_bath', at(-away, 0, 0)), p = who(w, 0, 0); p.freeze = 99; w.run(0.3); const { danger } = foresee(w, line(end(t), { at: at(4, 0.6, 0) })), sure = lit([danger], p).length > 0; assert.ok(catches(danger, p)); w.physics.free(); return sure; };
  assert.ok(pull(2.6)); assert.ok(!pull(6));
});
