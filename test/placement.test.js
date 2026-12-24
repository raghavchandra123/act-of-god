import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { furnish } from '../src/sim/furnish.js';
import { rng } from '../src/sim/world.js';
import { route } from '../src/sim/nav.js';
import { THINGS } from '../src/sim/things.js';
import { ROOMS, ALWAYS } from '../src/sim/hotel.js';
import { height } from '../src/world/landscape.js';
import { stepRides } from '../src/sim/uses.js';
import { stepHoists } from '../src/sim/mishaps.js';
import { audit, boxOf, cuts, deep, inTheWay, jaccard, showing, ways } from './placement.js';

const N = 80, hotels = Array.from({ length: N }, (_, i) => makeContract(101 + i * 7919).placements), found = hotels.map(h => audit(h, THINGS, ROOMS, { fixtures: ALWAYS, ground: height }));
const rare = (kind, most) => { const bad = found.flat().filter(f => f.kind === kind); assert.ok(bad.length / N <= most, `${bad.length} in ${N} hotels: ${bad.slice(0, 6).map(f => `${f.type} in the ${f.room} ${f.what} (${Object.values(f.at ?? {}).map(v => v.toFixed(1))})`).join('; ')}`); };
const bare = (c, placements = c.placements) => ({ ...c, placements, guests: [], staff: [], grudges: [], evening: { ...c.evening, owners: [], quirks: [] } });
const kinds = h => h.map(p => p.type), at = (h, type) => h.filter(p => p.type === type).map(p => boxOf(p, THINGS));

test('nothing overlaps anything else', () => rare('overlap', 0));
test('nothing goes through a wall, a pillar, the glass or a balcony floor', () => rare('wall', 0));
test('staircases and doorways stay clear', () => { rare('stairs', 0); rare('door', 0); });
test('everything stands, hangs or leans on something real', () => rare('held', 0));
test('the lines people walk between doors stay clear', () => rare('walk', 0));
test('nothing large stands right behind the glass or right in front of it', () => rare('view', 0.05));
test('what holds a hanging thing up can be hit from somewhere on the ridge', () => rare('hidden', 0.05));
test('the foot of everything that works outdoors can be seen from somewhere on the ridge', () => rare('bank', 0));
test('hardly anything that works stands behind other things, counting them all as solid boxes', () => rare('covered', 1));
test('from the ridge something can be seen standing at the right end of the terrace', () => { const empty = hotels.flatMap((h, i) => (showing(h, THINGS, height, [15, 34]).length ? [] : [101 + i * 7919])); assert.deepEqual(empty, []); });
const START = { x: -2, y: 10.3, z: 103 }, face = o => [0.1, 0.3, 0.5, 0.7, 0.9].flatMap(u => [0.1, 0.5, 0.9].map(v => ({ x: o.x0 + (o.x1 - o.x0) * u, y: o.y0 + (o.y1 - o.y0) * v, z: o.z1 })));
test('the fuse box hangs at the left end of the boiler room, and nothing stands between it and the place where the player starts', () => {
  const bad = []; for (const [i, h] of hotels.entries()) { const all = h.map(p => boxOf(p, THINGS)), boxes = all.filter(o => o.p.type === 'fuse_box'); assert.equal(boxes.length, 1); const [box] = boxes, { x } = box.p.at; if (box.p.room !== 'service' || x < -39.6 || x > -37) bad.push(`${101 + i * 7919} hangs at ${x.toFixed(1)}`); const front = { ...box, z0: box.z1, z1: box.z1 + 0.4 };
    for (const o of all) if (o !== box && (deep(o, front) > 0 || face(box).some(q => cuts(o, START, q)))) bad.push(`${101 + i * 7919} ${o.p.type}`); } assert.deepEqual(bad, []);
});
test('a bullet from the place where the player starts reaches the fuse box in every hotel', () => {
  const bad = []; for (let i = 0; i < 40; i++) { const c = makeContract(101 + i * 7919), { world: w } = buildWorld(bare(c)); w.step(); const box = [...w.things.values()].find(t => t.type === 'fuse_box'), { pos: p, half: h } = box; let n = 0;
    for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) for (const v of [-0.6, 0, 0.6]) { const d = { x: p.x + h.x * u - START.x, y: p.y + h.y * v - START.y, z: p.z - START.z }, far = Math.hypot(d.x, d.y, d.z), dir = { x: d.x / far, y: d.y / far, z: d.z / far }, q = w.physics.castRay({ origin: START, dir }, far + 1, true, undefined, undefined, undefined, undefined, k => !w.byPane.has(k.handle)); if (q && w.byCollider.get(q.collider.handle) === box) n++; }
    if (n < 5) bad.push(`${c.seed}: ${n} of 15`); w.physics.free(); } assert.deepEqual(bad, []);
});
test('the cable car, the lift and the dumb waiter have a hand of air all along their way', () => { const bad = [], rise = {}; for (const [i, h] of hotels.entries()) for (const m of ways(h, THINGS, { stepRides, stepHoists })) { rise[m.p.type] = m.end.y0 - m.way[0].y0; for (const p of inTheWay(h, THINGS, m)) bad.push(`${101 + i * 7919} ${m.p.type}: ${p.type} ${p.at.x.toFixed(1)},${p.at.y.toFixed(1)},${p.at.z.toFixed(1)}`); } assert.ok(rise.cable_car > 5 && rise.lift > 4.9 && rise.dumbwaiter > 4.9, JSON.stringify(rise)); assert.deepEqual(bad, []); });
test('nothing stands under the seat of the zip line', () => { const bad = []; for (const [i, h] of hotels.entries()) for (const z of at(h, 'zip_line')) for (const p of h) { const o = boxOf(p, THINGS); if (p !== z.p && !THINGS[p.type].guards_drop && o.x0 < z.x1 && o.x1 > z.x0 && o.z0 < z.z1 && o.z1 > z.z0 && o.y1 > z.y0 - 0.9 && o.y0 < z.y0) bad.push(`${101 + i * 7919} ${p.type}`); } assert.deepEqual(bad, []); });
test('there is one of each large thing, and party kit stays out of the bedrooms', () => { rare('twin', 0); rare('taste', 0); });

test('the hotel sign hangs centred over the front door, between the pillars, where it can fall on people', () => { for (const h of hotels) { const [s, ...more] = at(h, 'hotel_sign'); assert.ok(s && !more.length); assert.ok(Math.abs((s.x0 + s.x1) / 2 - 3.5) < 0.05); assert.ok(s.y0 >= 9 && s.z0 > 0.36 && s.z1 < 1.2); } });
test('roof snow lies on the eaves and slides off clear of the floor upstairs', () => { let n = 0; for (const h of hotels) for (const s of at(h, 'roof_snow')) { n++; assert.ok([8.95, 4.55].some(y => Math.abs(s.y0 - y) < 0.05), `${s.y0}`); assert.ok(s.z1 > 1.5 && s.z0 > -0.6); } assert.ok(n > N * 0.4, `only ${n}`); });
test('snow that slides off lands outside, on a balcony or the terrace', () => { let n = 0; for (let s = 1; s < 60 && n < 8; s++) { const c = makeContract(s), snow = c.placements.filter(p => p.type === 'roof_snow'); if (!snow.length) continue; const { world: w } = buildWorld(bare(c, snow)); for (const t of w.things.values()) w.release(t, null, 'slide'); w.run(4); for (const t of w.things.values()) { n++; assert.ok(t.pos.z > 0.8, `came to rest at z ${t.pos.z.toFixed(2)}`); assert.ok(t.pos.y < 5.8, `stopped at height ${t.pos.y.toFixed(2)}`); } w.physics.free(); } assert.ok(n >= 6); });
test('every hotel has something heavy to drop on the terrace besides the sign', () => { for (const h of hotels) assert.ok(h.some(p => ['roof', 'wall', 'ceiling'].includes(THINGS[p.type].mount) && p.type !== 'hotel_sign' && p.at.y > 2 && p.at.z > 0 && p.at.z < 4 && THINGS[p.type].mass > 5)); });

test('the fixtures are always there', () => { for (const [i, h] of hotels.entries()) for (const [room, list] of Object.entries(ALWAYS)) for (const k of list) { const any = [k].flat(); assert.ok(h.some(p => any.includes(p.type) && (p.room === room || ROOMS.find(r => r.id === room).outdoors)), `hotel ${i}: no ${any.join(' or ')} in the ${room}`); } });
test('no room is empty and every hotel is full', () => { const least = { service: 5, kitchen: 9, dining: 12, hall: 18, bar: 11, spa: 9, library: 10, suite_w: 9, suite_e: 9, suite_r: 9, balcony_w: 3, balcony_e: 3, balcony_r: 4, terrace: 11, lake: 2, station: 3 }; for (const [i, h] of hotels.entries()) { assert.ok(h.length >= 150, `hotel ${i} has ${h.length}`); for (const [id, n] of Object.entries(least)) { const got = h.filter(p => p.room === id).length; assert.ok(got >= n, `hotel ${i}: ${got} things in the ${id}`); } } });
test('two hotels in a row differ clearly', () => { const all = [], rooms = []; for (let i = 1; i < N; i++) { all.push(jaccard(kinds(hotels[i - 1]), kinds(hotels[i]))); rooms.push(jaccard(...[hotels[i - 1], hotels[i]].map(h => h.map(p => `${p.room} ${p.type}`)))); } const mean = a => a.reduce((s, v) => s + v, 0) / a.length; assert.ok(mean(all) < 0.6, `kinds shared ${mean(all).toFixed(2)}`); assert.ok(mean(rooms) < 0.32, `rooms shared ${mean(rooms).toFixed(2)}`); });
test('balconies are not the same every time', () => { for (const id of ['balcony_w', 'balcony_e', 'balcony_r']) assert.ok(new Set(hotels.map(h => [...new Set(h.filter(p => p.room === id).map(p => p.type))].sort().join())).size > N / 3, id); });

test('a night can bring things to a room and leave others out', () => {
  const without = new Set(['jukebox', 'aquarium', 'candelabra', 'oil_painting', 'mirror', 'plinth', 'gramophone', 'television', 'chandelier']); for (let s = 1; s <= 20; s++) { const plain = furnish(rng(s)), h = furnish(rng(s), { bring: { dining: ['wedding_cake', 'champagne_tower'], bar: ['wedding_cake'], library: ['grand_piano'] }, without }), has = (room, type) => h.some(p => p.room === room && p.type === type);
    assert.ok(has('dining', 'wedding_cake') && has('dining', 'champagne_tower') && has('bar', 'wedding_cake') && has('library', 'grand_piano'), `seed ${s}`); assert.ok(!h.some(p => without.has(p.type) && !(ALWAYS[p.room] ?? []).flat().includes(p.type) && p.type !== 'plinth')); assert.ok(h.length > plain.length - 15, `${h.length} against ${plain.length}`); }
});
test('spots, rooms, clear space and heights given by a kind are kept', () => {
  const extra = { test_clock: { ...THINGS.oil_painting, area: 'terrace', mount: 'roof', rooms: ['terrace'], spot: { terrace: { x: [-18.6, -17.9], y: 2.2, z: [0.72, 0.74] } }, clear: [{ x: [-1, 1], y: [-2.2, -0.1], z: [0, 1] }] }, test_bob: { ...THINGS.globe, area: 'hall', mount: 'ceiling', rooms: ['hall'], hovers: 0.32 }, test_never: { ...THINGS.globe, spawned: true } }, bring = { terrace: ['test_clock'], hall: ['test_bob'] }; Object.assign(THINGS, extra);
  try { for (let s = 1; s <= 12; s++) { const h = furnish(rng(s), { bring }), c = at(h, 'test_clock')[0], b = at(h, 'test_bob')[0]; assert.ok(!h.some(p => p.type === 'test_never')); assert.ok(c && c.p.at.x >= -18.6 && c.p.at.x <= -17.9 && Math.abs(c.y0 - 2.2) < 0.01); assert.ok(b && Math.abs(b.y0 - 0.32) < 0.01); const zone = { x0: c.p.at.x - 1, x1: c.p.at.x + 1, y0: c.y0 - 2.2, y1: c.y0 - 0.1, z0: c.p.at.z, z1: c.p.at.z + 1 }; assert.ok(!h.some(p => { const o = boxOf(p, THINGS); return p !== c.p && Math.min(o.x1 - zone.x0, zone.x1 - o.x0, o.y1 - zone.y0, zone.y1 - o.y0, o.z1 - zone.z0, zone.z1 - o.z0) > 0.02; })); } } finally { for (const k of Object.keys(extra)) delete THINGS[k]; }
});
test('people can reach what they come to use', () => {
  const used = new Set(['lift', 'frozen_lake', 'cable_car', 'laundry_chute', 'balcony_railing', 'walk_in_freezer', 'hot_tub', 'plunge_pool', 'bathtub', 'four_poster_bed', 'fireplace', 'bar_counter']), bad = []; let tried = 0;
  for (let i = 0; i < 24; i++) { const { world: w } = buildWorld(bare(makeContract(101 + i * 7919))), hall = w.rooms.get('hall'); for (const t of w.things.values()) { if (!used.has(t.type)) continue; tried++; const r = t.room, to = { x: Math.min(r.max.x - 0.3, Math.max(r.min.x + 0.3, t.pos.x)), y: r.min.y, z: Math.min(r.max.z - 0.3, Math.max(r.min.z + 0.3, t.pos.z + (t.def.guards_drop || t.def.bathes ? 0 : t.half.z + 0.55))) }, path = route(w, { x: 3.5, y: 0, z: -1.5 }, hall, to, r), end = path?.at(-1); if (!end || t.gap({ x: end.x, y: t.pos.y, z: end.z }) > 1.3) bad.push(`hotel ${i}: ${t.type} in the ${r.id}`); } w.physics.free(); }
  assert.deepEqual(bad, [], `of ${tried}`);
});
