import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { fire } from '../src/sim/gadgets.js';
import { at, lab, who } from './bench.js';

const FLIGHTS = { west: { x: -3.2, foot: -4.9, top: -10.35, up: at(-8, 5, -11.3), high: 5 }, east: { x: 10.2, foot: -4.9, top: -10.35, up: at(14, 5, -11.3), high: 5 }, kitchen: { x: -29.2, foot: -4.4, top: -10.3, up: at(-26, 5, -10.8), high: 5 } };
const hotel = seed => { const c = makeContract(seed * 31), { world: w } = buildWorld({ ...c, placements: [], guests: [], staff: [], grudges: [], evening: { ...c.evening, owners: [] } }); w.people = []; w.timers = []; return w; };
const step = (f, z) => f.high * Math.min(1, Math.max(0, Math.ceil(28 * (z - f.foot) / (f.top - f.foot)) / 28)), foot = f => at(f.x, 0, f.foot + 1.9), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const down = (w, f, s = 14) => { const p = who(w, f.up.x, f.up.z, { y: 5 }); p.goTo(foot(f)); let from = null; for (let i = 0; i < s * 60 && !(from !== null && !p.tumbling); i++) { const y = p.pos.y; w.step(); if (from === null && p.tumbling) from = y; } return { p, from }; };

test('what is spilled on a flight of stairs lies on its steps, and runs down from where it was spilled', () => {
  for (const [name, f] of Object.entries(FLIGHTS)) for (const k of [0.3, 0.6, 0.9]) {
    const w = hotel(1), z = f.foot + (f.top - f.foot) * k, q = w.pour('oil', 3, at(f.x, step(f, z), z), 15, w.emit('test')); assert.ok(q.flight, `${name}: not on the stairs`); assert.ok(Math.abs(q.at.y - step(f, q.at.z)) < 0.2, `${name}: ${q.at.y.toFixed(2)} m, the step there is at ${step(f, q.at.z).toFixed(2)}`); assert.ok(q.at.z > z && q.at.z - z < q.r, 'it runs down'); w.physics.free();
  }
});
test('what is spilled under the stairs or beside them stays on the floor', () => { const w = hotel(1); for (const [x, z] of [[-3.2, -9], [-1.5, -8], [-3.2, -4]]) { const q = w.pour('oil', 0.5, at(x, 0, z), 15, null); assert.ok(!q.flight); assert.equal(q.at.y, 0); } w.physics.free(); });
for (const [name, f] of Object.entries(FLIGHTS)) for (const [fluid, least] of [['oil', 6], ['wine', 4]]) test(`${fluid} on the ${name} stairs sends people down the lot, and from above three metres it is fatal`, () => {
  let fell = 0; for (let s = 1; s <= 10; s++) { const w = hotel(s), spilt = w.emit('test'), z = f.foot + (f.top - f.foot) * 0.85; const q = w.pour(fluid, 3, at(f.x, step(f, z), z), 15, spilt); w.run(4); const end = step(f, q.at.z + q.r) - q.run * f.high / 28; const { p, from } = down(w, f); if (from !== null) { fell++; assert.ok(from > end - 0.4, `${from}, the run ends at ${end}`); assert.ok(flat(p.pos, at(f.x, 0, f.foot)) < 0.1 && p.pos.y === 0, 'they stop at the foot'); assert.equal(p.dead?.how === 'fell', from > 3); assert.ok(w.web(w.events.find(e => e.kind === 'tumbles')).includes(spilt)); } w.physics.free(); }
  assert.ok(fell >= least, `${fell} of 10 fell`);
});
test('what is spilled at the head of the stairs reaches the first steps', () => {
  for (const [name, x, z] of [['west', -3.2, -10.9], ['east', 10.2, -10.9], ['kitchen', -29.2, -10.6]]) { const f = FLIGHTS[name]; let fell = 0; for (let s = 1; s <= 10; s++) { const w = hotel(s); w.pour('oil', 3, at(x, 5, z), 15, w.emit('test')); w.run(4); const { p, from } = down(w, f); if (from !== null) { fell++; assert.ok(from > 4); assert.equal(p.dead?.how, 'fell'); } w.physics.free(); } assert.ok(fell >= 3, `${name}: ${fell} of 10 went down`); }
});
test('the oil shell works on the stairs', () => { const w = hotel(2), f = FLIGHTS.west, z = -9; const r = fire(w, 'slick', { wall: true, at: at(f.x, step(f, z), z), dir: { x: 0, y: 0, z: -1 } }); assert.ok(r.ok, r.why); assert.ok(w.puddles[0].flight); w.physics.free(); });
test('a spill on the stairs does nothing to whoever walks under or beside them', () => {
  for (let s = 1; s <= 4; s++) { const w = hotel(s); w.pour('oil', 3, at(-3.2, step(FLIGHTS.west, -7), -7), 15, null); w.pour('oil', 3, at(-3.2, 0.2, -5), 15, null); for (const [from, to] of [[at(-2.1, 0, -9), at(-2.1, 0, -5.2)], [at(-3.2, 0, -8), at(-3.2, 0, -7)]]) { const p = who(w, from.x, from.z); p.goTo(to); w.run(5); assert.ok(!w.events.some(e => e.who === p && e.kind === 'slipped')); } w.physics.free(); }
});
test('a lamp on the floor below does not make a spill on the stairs live', () => { const w = hotel(1), l = w.add('desk_lamp', at(-2, 0, -9), { room: 'hall' }); l.live = { cause: w.emit('test') }; const q = w.pour('water', 3, at(-3.2, step(FLIGHTS.west, -9.4), -9.4), 15, null); w.run(1); assert.ok(!q.live); w.physics.free(); });
test('water on the stairs does not wet what stands under them, and a small fire under them does not light the oil high above', () => {
  const w = hotel(1), z = -9.4, l = w.add('desk_lamp', at(-3.2, 0, z), { room: 'hall' }), q = w.pour('water', 3, at(-3.2, step(FLIGHTS.west, z), z), 15, null); w.run(3); assert.ok(!(l.wet > 0), `${l.wet}`); w.puddles = [];
  const o = w.pour('oil', 3, at(-3.2, step(FLIGHTS.west, z), z), 15, null); w.ignite(l, w.emit('test')); w.run(5); assert.ok(o.at.y - l.pos.y > 2.6); assert.ok(!o.burning); assert.ok(o.temp < 40, `${o.temp}`); w.physics.free();
});
test('whoever has seen somebody slip on the stairs takes the other way, and turns back if there is none', () => {
  const w = hotel(1), q = w.pour('oil', 3, at(-3.2, step(FLIGHTS.west, -8), -8), 15, null), p = who(w, 0, -3); p.minds.add(q); assert.ok(p.goTo(at(-10, 5, -6))); const over = p.path.filter(n => n.stairs).map(n => n.link.a.id); assert.deepEqual(over, ['kitchen']);
  const e = w.pour('oil', 3, at(10.2, step(FLIGHTS.east, -8), -8), 15, null); p.minds.add(e); assert.ok(!p.goTo(at(16, 5, -6))); assert.equal(p.path.length, 0); assert.ok(p.goTo(at(16, 5, -6), { run: true }), 'running for their life they still would'); w.physics.free();
});
test('a cleaner mops the stairs from one end of them', () => { const w = hotel(1), c = who(w, 0, -3, { role: 'cleaner' }); w.pour('wine', 3, at(-3.2, step(FLIGHTS.west, -8), -8), 15, w.emit('test')); w.run(0.5); for (const j of w.crowd.jobs) j.knows.add(c); let under = 0; for (let i = 0; i < 1800 && w.puddles.length; i++) { w.step(); if (!c.onStairs && c.pos.x < -2.5 && c.pos.z < -5.2 && c.pos.y < 1) under++; } assert.equal(w.puddles.length, 0, 'never mopped'); assert.equal(under, 0, 'mopped from under the stairs'); w.physics.free(); });
test('a puddle on the stairs is drawn as one flat piece on every step, and nothing hangs over an edge', async () => {
  const { treads } = await import('../src/world/effects/puddles.js'), w = hotel(1), DRAWN = { west: [-3.95, -2.45], east: [9.45, 10.95], kitchen: [-29.95, -28.5] };
  for (const [name, f] of Object.entries(FLIGHTS)) { const l = w.links.find(l => l.end?.top && l.at.x === f.x), all = treads(l), dz = (f.top - f.foot) / 28; assert.equal(all.length, 29);
    for (const [i, p] of all.slice(1).entries()) { assert.ok(p.x0 >= DRAWN[name][0] && p.x1 <= DRAWN[name][1], `${name}: over the side`); assert.ok(p.z0 <= f.foot + dz * i + 0.02 + 1e-9, `${name} step ${i}: over the nose`); if (i < 27) assert.ok(p.z1 >= f.foot + dz * (i + 1) + 0.02, `${name} step ${i}: into the next step`); const top = (name === 'kitchen' ? 4.98 : 5) / 28 * (i + 1); assert.ok(p.y - top > 0.008 && p.y - top < 0.015, `${name} step ${i}: ${(p.y - top).toFixed(3)} m above the step`); }
    assert.ok(all[0].z1 > f.foot && all[0].y < 0.015); } w.physics.free();
});

const climbs = (w, f, h) => { const p = who(w, f.x, f.foot + 2); p.goTo(f.up); for (let i = 0; i < 1200 && p.pos.y < h; i++) w.step(); assert.ok(p.onStairs && Math.abs(p.pos.y - h) < 0.4, `${p.pos.y}`); return p; };
const goesDown = (h, { seed = 1, f = FLIGHTS.west, set = () => {}, wet = false, secs = 6 } = {}) => { const w = hotel(seed); set(w); const p = climbs(w, f, h); if (wet) w.pour('oil', 3, at(f.x, 0, f.foot + 0.5), 15, null); p.trip(w.emit('test')); assert.ok(p.tumbling); w.run(secs); assert.ok(!p.tumbling); return { w, p }; };
test('lying in the wet does not kill: a short fall on the stairs counts like a slip on the floor', () => {
  for (const f of Object.values(FLIGHTS)) for (let seed = 1; seed <= 5; seed++) for (const h of [0.3, 0.8]) { const { w, p } = goesDown(h, { seed, f, secs: 1, wet: true }); assert.ok(!p.dead, `dead from ${h} m`); assert.ok(p.down > 0 && p.down < 5, `down for ${p.down}`); w.physics.free(); }
});
test('from one to three metres they lie at the foot unconscious, and only something hard kills them', () => {
  for (const h of [1.3, 2.7]) { const plain = goesDown(h, { wet: true }); assert.ok(!plain.p.dead, `dead from ${h} m`); assert.ok(plain.p.down > 5); plain.w.physics.free();
    const foot = goesDown(h, { set: w => w.add('safe', at(-2.2, 0, -4.5), { room: 'hall' }) }); assert.equal(foot.p.dead?.how, 'fell'); assert.equal(foot.p.dead.event.thing?.type, 'safe'); foot.w.physics.free(); }
  const way = goesDown(2.7, { set: w => { const s = w.add('stone_gargoyle', at(-3.2, step(FLIGHTS.west, -6), -6), { room: 'hall' }); w.release(s, w.emit('test')); w.run(2); } }); assert.equal(way.p.dead?.how, 'fell', 'hit something hard on the way'); way.w.physics.free();
  const under = goesDown(2.7, { set: w => w.add('safe', at(-3.2, 0, -9.5), { room: 'hall' }) }); assert.ok(!under.p.dead, 'something under the stairs does not count'); under.w.physics.free();
});
test('from above three metres the stairs kill, and a higher fall is never safer than a lower one', () => {
  let last = -1; for (const h of [0.4, 0.9, 1.5, 2.2, 2.8, 3.4, 4.2, 4.8]) { let dead = 0; for (let seed = 1; seed <= 4; seed++) { const { w, p } = goesDown(h, { seed, f: seed % 2 ? FLIGHTS.west : FLIGHTS.east }); if (p.dead) dead++; w.physics.free(); } assert.ok(dead >= last, `${dead} of 4 from ${h} m, ${last} from lower`); if (h > 3.3) assert.equal(dead, 4, `${h} m`); last = dead; }
});
const smash = (w, q) => { const m = w.add('mirror', q, { room: 'hall' }); w.shoot(m, 'glass'); w.run(1); assert.ok(m.shards?.sharp); return m; };
test('broken glass at the foot or on the steps kills whoever falls onto it from one metre up, on its own', () => {
  for (const [name, x, z, h] of [['foot', -3.2, -4.6, 1.5], ['foot', -3.2, -4.6, 2.6], ['steps', -3.2, -6.2, 2.8]]) for (let seed = 1; seed <= 3; seed++) for (const heel of [false, true]) {
    let m = null; const w = hotel(seed), p = climbs(w, FLIGHTS.west, h); p.goTo(at(-3.2, 0, -2)); p.path = []; p.goal = null; p.wander = false; m = smash(w, at(x, name === 'steps' ? step(FLIGHTS.west, z) + 0.1 : 0.1, z)); if (heel) w.shootPerson(p, 'heel'); else p.trip(w.emit('test')); assert.ok(p.tumbling); w.run(4);
    assert.equal(p.dead?.how, 'fell', `${name} from ${h} m`); assert.ok(w.web(p.dead.event).includes(m.shards.cause), 'the glass counts'); w.physics.free();
  }
  for (const h of [1.5, 2.6]) { const w = hotel(1), p = climbs(w, FLIGHTS.west, h); p.path = []; p.goal = null; p.wander = false; smash(w, at(-3.2, 0.1, -8.5)); p.trip(w.emit('test')); w.run(4); assert.ok(!p.dead, 'glass under the stairs does not count'); w.physics.free(); }
});

const spill = (w, f, fluid, litres, k) => { const z = f.foot + (f.top - f.foot) * k; return w.pour(fluid, litres, at(f.x, step(f, z), z), 15, w.emit('test')); };
const stood = async (w, f, q) => { const { steps } = await import('../src/sim/nav.js'), l = q.flight, dz = (f.foot - f.top) / 28, out = []; for (let i = 0; i < 28; i++) { const z = f.foot - dz * (i + 0.5), p = { pos: at(f.x, step(f, z), z), room: l.a, onStairs: true, stair: { link: l } }; if (steps(q, p)) out.push(i); } return out; };
const edge = (f, q) => (f.foot - q.at.z - q.r) / ((f.foot - f.top) / 28);
test('a spill on the stairs runs on down over three to six edges, within about a second', async () => {
  for (const f of Object.values(FLIGHTS)) { let last = 0; for (const litres of [0.4, 1.5, 3, 8]) { const w = hotel(1), q = spill(w, f, 'oil', litres, 0.8); assert.ok(!(q.run > 0.5), 'it starts where it was spilled'); w.run(0.4); const half = q.run; w.run(0.9); assert.ok(half > 0.8 && half < q.run - 0.8, `${half} after 0.4 s, then ${q.run}`); assert.ok(q.run >= 3 && q.run <= 6, `${q.run}`); assert.ok(q.run >= last); last = q.run; const was = q.run; w.run(3); assert.ok(Math.abs(q.run - was) < 0.05, 'then it stands'); w.physics.free(); } }
});
test('whoever steps on a step with a run of the spill on it can slip there, and nobody below its end', async () => {
  for (const f of Object.values(FLIGHTS)) for (const litres of [1.5, 3]) { const w = hotel(1), q = spill(w, f, 'oil', litres, 0.8); w.run(2); const on = await stood(w, f, q), low = edge(f, q); assert.equal(on[0], Math.max(0, Math.floor(low - q.run)), `lowest slippery step ${on[0]}, puddle down to ${low}, run ${q.run}`); for (let i = 1; i < on.length; i++) assert.equal(on[i], on[i - 1] + 1, 'no dry step between'); w.physics.free(); }
  let there = 0; for (let s = 1; s <= 24; s++) { const w = hotel(s), f = FLIGHTS.west, q = spill(w, f, 'oil', 3, 0.7); w.run(4); const p = who(w, f.x, f.foot + 2); p.goTo(f.up); for (let i = 0; i < 900 && !p.tumbling && p.pos.z > q.at.z + q.r; i++) w.step(); if (p.tumbling) { there++; const e = w.events.find(e => e.kind === 'slipped' && e.who === p); assert.ok(e); assert.equal(e.cause, q.cause); assert.ok(p.pos.y > 0.5); } w.physics.free(); } assert.ok(there >= 3, `${there} of 24 slipped on the run below the puddle`);
});
test('a spill near the foot runs no further than the last step', async () => { const w = hotel(1), f = FLIGHTS.west, q = spill(w, f, 'oil', 3, 0.12); w.run(2); const { steps } = await import('../src/sim/nav.js'), p = { pos: at(f.x, 0, q.at.z + q.r + 0.3), room: q.room, onStairs: false }; assert.ok(p.pos.z > f.foot); assert.ok(!steps(q, p), 'the floor beyond the puddle stays dry'); w.physics.free(); });
test('a frozen spill does not run', () => { const w = hotel(1), q = spill(w, FLIGHTS.west, 'water', 3, 0.8); q.frozen = true; q.temp = -10; const was = q.run; w.run(0.5); assert.equal(q.run, was); w.physics.free(); });
test('the run is drawn on the front of the steps, as far down as the rule says', async () => {
  const { risers, place } = await import('../src/world/effects/puddles.js'), THREE = await import('three');
  for (const [name, f] of Object.entries(FLIGHTS)) { const w = hotel(1), l = w.links.find(l => l.end?.top && l.at.x === f.x), all = risers(l), dz = (f.top - f.foot) / 28, dy = (name === 'kitchen' ? 4.98 : 5) / 28; assert.equal(all.length, 28);
    for (const [i, p] of all.entries()) { const face = f.foot + dz * i + 0.02; assert.ok(p.z - face > 0.008 && p.z - face < 0.02, `${name} step ${i}: ${(p.z - face).toFixed(3)} m in front of the step`); assert.ok(Math.abs(p.y0 - dy * i) < 0.02 && Math.abs(p.y1 - dy * (i + 1)) < 0.02, 'from one tread to the next'); assert.ok(p.x0 >= f.x - 0.75 && p.x1 <= f.x + 0.75); }
    for (const litres of [1.5, 3]) { const q = spill(w, f, 'oil', litres, 0.8); w.run(2); const v = { flight: l, r: q.r, floor: 0, mesh: { position: new THREE.Vector3() }, u: { uCut: { value: new THREE.Vector3() }, uRun: { value: new THREE.Vector4() } } }; place(v, q); const { x: mid, y: r, z: run } = v.u.uRun.value, on = await stood(w, f, q); assert.equal(Math.max(0, Math.floor(mid - r - run)), on[0], `${name}: drawn down to ${(mid - r - run).toFixed(2)}, slippery down to ${on[0]}`); w.puddles.length = 0; }
    w.physics.free(); }
});
const paces = (w, p, a, b, s) => { for (let i = 0; i < s * 2; i++) { if (!p.path.length && p.able) p.goTo(Math.hypot(p.pos.x - a.x, p.pos.z - a.z) > 1 ? a : b); w.run(0.5); } return w.events.filter(e => e.kind === 'slipped' && e.who === p).length; };
test('a carpet that something has fallen on is still a carpet: nobody trips over it, only once its rail is gone', () => {
  const lay = () => { const w = lab(), c = w.add('red_carpet', at(0, 0, 0)), p = who(w, 0, 6); w.run(0.3); return { w, c, p }; };
  { const { w, c, p } = lay(), t = w.add('curling_stone', at(0.9, 2.5, 1)); w.release(t, w.emit('test')); w.run(2); assert.ok(c.cause, 'nothing touched it'); assert.equal(paces(w, p, at(0, 0, 6), at(0, 0, -6), 60), 0); w.physics.free(); }
  { const { w, c, p } = lay(); w.shoot(c, 'rail', at(0, -0.1, -1)); assert.ok(paces(w, p, at(0, 0, 6), at(0, 0, -6), 60) > 0); w.physics.free(); }
});
