import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { covers, dangers, ready, soon } from '../src/sim/dangers.js';
import { buildWorld } from '../src/sim/contract.js';
import { evening, HOTELS } from './hotels.js';
import { swingsTo } from '../src/sim/gadgets.js';
import { wields } from '../src/play/short.js';
import { at, lab, who, kinds, mine, story, gadget } from './bench.js';

const HEAVY = [['hanging_carcass', 2.3], ['chandelier', 5.9], ['chandelier', 2], ['sandbag', 3.2], ['sandbag', 7], ['double_chandelier', 6.1]], flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hang = (type, low, rope = low > 4 ? 1.7 : 0.6) => { const tall = THINGS[type].size[1], w = lab({ max: at(14, low + tall + rope, 14) }), t = w.add(type, at(0, low, 0)); w.run(0.1); return { w, t }; };
const gust = (w, t, x = 0.05) => gadget(w, 'gust', { thing: t, part: null, at: { ...t.pos, z: t.pos.z + t.half.z }, dir: at(x, 0, -1) });
// Hit so far from the middle, from -1 at its left edge to 1 at its right one, as seen from across the valley.
const edge = (t, k) => ({ thing: t, part: null, at: at(t.pos.x + k * t.half.x, t.pos.y, t.pos.z + t.half.z), dir: at(0, 0, -1) }), knock = (w, t, k) => gadget(w, 'gust', edge(t, k));
const cut = (w, t) => { for (const p of t.supports()) w.shoot(t, p.name); }, ring = (w, t) => dangers(w, undefined, t).filter(d => d.kind === 'falls' && t.supports().some(p => p.name === d.part)).sort((a, b) => b.live - a.live)[0];
const lowest = t => { const q = t.turn ?? { x: 0, y: 0, z: 0, w: 1 }; return t.pos.y - 2 * Math.abs(q.x * q.y + q.z * q.w) * t.half.x - Math.abs(1 - 2 * (q.x * q.x + q.z * q.z)) * t.half.y - 2 * Math.abs(q.y * q.z - q.x * q.w) * t.half.z; }, fall = (w, t, to) => { for (let i = 0; i < 180 && lowest(t) > to; i++) w.step(); };
const phases = Array.from({ length: 40 }, (_, i) => 0.1 + i * 0.087);

test('cut loose in the middle of a swing it flies on the way it was going, and the ring lies where it comes down', () => {
  for (const [type, low] of HEAVY) { const off = []; let far = 0; for (const s of phases) { const { w, t } = hang(type, low), home = { ...t.pos }; gust(w, t); w.run(s); if (t.supports().length > 1) w.shoot(t, t.supports()[0].name); const d = ring(w, t); assert.ok(d, `${type} from ${low} m, ${s.toFixed(2)} s: no ring`); cut(w, t); fall(w, t, 1); off.push(flat(t.pos, d.spot)); far = Math.max(far, flat(t.pos, home)); w.physics.free(); } assert.ok(Math.max(...off) <= 0.4, `${type} from ${low} m: ${off.map(v => v.toFixed(2)).join(' ')}`); assert.ok(far > 0.4, `${type} from ${low} m gets ${far.toFixed(2)} m to the side`); }
});
test('nobody in a deadly ring under a swinging thing gets away, and nobody two rings further on is hit, with time stopped and with a ring that is a moment old', () => {
  const count = [0, 0]; for (const [type, low] of HEAVY) for (const late of [0, 1]) { let n = 0, dead = 0, hit = 0; const spared = []; phases.forEach((s, i) => {
    const { w, t } = hang(type, low); gust(w, t); w.run(s); if (t.supports().length > 1) w.shoot(t, t.supports()[0].name); let d = ring(w, t); if (late) { [d] = soon([d]); w.run(1 / 60 * (i * 5 % 13)); } if (!ready(d)) { w.physics.free(); return; } const a = i * 2.4, k = 0.97 * d.r * Math.sqrt((i % 5) / 4), p = who(w, d.spot.x + Math.sin(a) * k, d.spot.z + Math.cos(a) * k), x = d.spot.x + 2 * (d.r + Math.abs(d.span.x)) + 1, q = who(w, x, d.spot.z); assert.ok(covers(d, p.pos)); cut(w, t); w.run(2); n++; if (p.dead) dead++; else spared.push(s.toFixed(2)); if (q.dead) hit++; w.physics.free();
  }); count[late] += n; assert.ok(n - dead <= n / 20, `${type} from ${low} m spared ${spared.length} of ${n}, at ${spared.join(' ')} s`); assert.equal(hit, 0); }
  assert.ok(count[0] >= 36 * HEAVY.length && count[1] >= 40, `${count} deadly rings`);
});
test('it hits somebody who never stood under it, and the report tells it from the air shell to the hit', () => {
  const { w, t } = hang('hanging_carcass', 2.3), home = { ...t.pos }; gust(w, t); let d = null; for (let i = 0; i < 90 && !d; i++) { w.step(); const o = ring(w, t); if (o && ready(o) && flat(o.spot, home) > 0.85) d = o; } assert.ok(d, 'the ring never leaves the place under the hook');
  const p = who(w, d.spot.x, d.spot.z); assert.ok(Math.abs(p.pos.z - home.z) > t.half.z + 0.25); cut(w, t); w.run(2.5); assert.equal(p.dead?.how, 'crushed', kinds(w).join(' ')); assert.ok(mine(w, p.dead.event)); const web = w.web(p.dead.event).map(e => e.kind); for (const k of ['gadget', 'swings', 'shot', 'snap', 'fall', 'death']) assert.ok(web.includes(k), `${k} is missing in ${web.join(' ')}`); assert.match(story(w, p), /began to swing/); w.physics.free();
});
test('a thing that hangs still falls straight down, and its ring lies under it', () => {
  for (const [type, low] of HEAVY.slice(0, 5)) { const { w, t } = hang(type, low), home = { ...t.pos }, d = ring(w, t); assert.ok(flat(d.spot, home) < 1e-6); cut(w, t); fall(w, t, 0.8); assert.ok(flat(t.pos, home) < 0.05, type); assert.ok(!w.web(t.cause).some(e => e.kind === 'swings')); w.physics.free(); }
});
test('a second push or a bullet in the middle of a swing does not throw it back under its hook', () => {
  const { w, t } = hang('chandelier', 5.9), home = { ...t.pos }, track = []; gust(w, t); for (let i = 0; i < 200; i++) { if (i === 40) w.push(t, at(1, 0, 0), 0.05, null, true); if (i === 110) gust(w, t); w.step(); track.push({ ...t.pos }); }
  const jump = Math.max(...track.slice(1).map((q, i) => Math.hypot(q.x - track[i].x, q.y - track[i].y, q.z - track[i].z))); assert.ok(jump < 0.06, `${jump.toFixed(3)} m in one step`); w.run(30); assert.ok(!w.swaying.size); assert.ok(flat(t.pos, home) < 1e-6 && t.up === 1); w.physics.free();
});
test('it bumps against a wall and never swings through it', () => {
  for (const z of [13, -13]) { const { w } = hang('sandbag', 7), t = w.add('sandbag', at(3, 7, z)); w.run(0.1); gust(w, t); let most = 0, least = 99; for (let i = 0; i < 300; i++) { w.step(); most = Math.max(most, Math.abs(t.pos.z)); least = Math.min(least, Math.abs(t.pos.z)); } assert.ok(most < 14 - t.half.z + 0.12, `${most.toFixed(2)}`); assert.ok(least < 12.9, `${least.toFixed(2)}`); w.physics.free(); }
});
test('in three hotels: air shell, wait for the ring, cut the rope, and whoever stands there is dead', () => {
  let n = 0; for (let i = 0; i < HOTELS && n < 3; i++) {
    const { world: w, target: p } = buildWorld(evening(i, 1)), t = [...w.things.values()].find(t => ['hanging_carcass', 'chandelier', 'sandbag'].includes(t.type) && t.fixed && !t.room.outdoors); if (!t) { w.physics.free(); continue; }
    w.run(0.2); w.people = []; const home = { ...t.pos }; gust(w, t); let far = 0, d = null; for (let k = 0; k < 240; k++) { w.step(); const o = ring(w, t), now = o && ready(o) ? flat(o.spot, home) : 0; if (now < far && far > 0.5) break; if (now > far) { far = now; d = o; } }
    if (far <= 0.5) { w.physics.free(); continue; } d = ring(w, t); w.people = [p]; p.leave?.(); p.path = []; p.goal = null; p.freeze = 5; p.room = d.room; p.pos = { ...d.spot }; cut(w, t); w.run(2.5); assert.equal(p.dead?.how, 'crushed', `evening ${i}, ${t.type} in ${t.room.id}: ${kinds(w).slice(-8).join(' ')}`); n++; w.physics.free();
  } assert.equal(n, 3);
});
test('where the air shell hits it decides which way it swings: from the left edge to the right, from the right edge to the left, from the middle back into the room, and evenly in between', () => {
  for (const type of ['hanging_carcass', 'chandelier', 'sandbag', 'disco_ball']) { const { w, t } = hang(type, 3), way = k => swingsTo(t, edge(t, k)); let last = 1.01;
    for (const [k, x, z] of [[-1, 1, 0], [1, -1, 0], [0, 0, -1], [-0.62, 1, 0], [0.62, -1, 0], [0.3, -0.707, -0.707]]) { const d = way(k); assert.ok(Math.abs(d.x - x) < 0.02 && Math.abs(d.z - z) < 0.02, `${type} ${k}: ${d.x.toFixed(2)} ${d.z.toFixed(2)}`); } for (let k = -0.6; k <= 0.6; k += 0.1) { const d = way(k); assert.ok(d.x < last); last = d.x; } w.physics.free();
    for (const side of [-1, 1]) { const { w, t } = hang(type, 3), home = { ...t.pos }; knock(w, t, side); w.run(0.2); assert.ok(-side * (t.pos.x - home.x) > 0.03, type); assert.ok(Math.abs(t.pos.z - home.z) < 0.02); w.physics.free(); } }
});
test('a burst beside a hanging thing pushes it away from there, on whichever side that is', () => {
  for (const [x, z] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0.9, -0.9]]) { const { w, t } = hang('hanging_carcass', 2.3), home = { ...t.pos }, p = who(w, 6, 6); gadget(w, 'gust', { thing: null, part: null, wall: true, at: at(x, 2.6, z), dir: at(0, 0, -1) }); w.run(0.2); const dx = t.pos.x - home.x, dz = t.pos.z - home.z, n = Math.hypot(dx, dz); assert.ok(n > 0.1); assert.ok((dx * x + dz * z) / (n * Math.hypot(x, z)) < -0.99, `${x} ${z}: ${dx.toFixed(2)} ${dz.toFixed(2)}`); assert.ok(!p.dead); w.physics.free(); }
});
test('sideways the ring lies just as true, and it reaches somebody in the aisle beside it', () => {
  for (const side of [-1, 1]) for (const [type, low] of HEAVY) { let n = 0, far = 0; phases.filter((_, i) => i % 2).forEach((s, i) => { const { w, t } = hang(type, low), home = { ...t.pos }; knock(w, t, side); w.run(s); if (t.supports().length > 1) w.shoot(t, t.supports()[0].name); const d = ring(w, t); assert.ok(ready(d), `${type}, ${s} s`); const a = i * 2.4, k = 0.97 * d.r * Math.sqrt((i % 5) / 4), p = who(w, d.spot.x + Math.sin(a) * k, d.spot.z + Math.cos(a) * k); cut(w, t); fall(w, t, 1); assert.ok(flat(t.pos, d.spot) <= 0.4, type); far = Math.max(far, -side * (d.spot.x - home.x)); w.run(2); if (p.dead) n++; w.physics.free(); }); assert.ok(n >= 19, `${type}: ${n} of 20`); }
});
test('the scope says whom it swings into from the edge that is aimed at', () => {
  const { w, t } = hang('hanging_carcass', 1); who(w, t.half.x + 1.15, 0); assert.equal(wields(w, 'gust', edge(t, -1)).text, 'Swings into them'); assert.notEqual(wields(w, 'gust', edge(t, 1)).text, 'Swings into them'); w.physics.free();
});
test('where something tall stands in the way of its flight the ring is not deadly, and beside that it still lies true', () => {
  for (const [type, low] of [['sandbag', 7], ['hanging_carcass', 2.3]]) for (const tall of ['wardrobe', 'bookcase']) for (const side of [-1, 1]) { let deadly = 0, dead = 0; const off = []; phases.filter((_, i) => i % 2).forEach((s, i) => { const { w, t } = hang(type, low); w.add(tall, at(side * (t.half.x + 0.8 + THINGS[tall].size[0] / 2), 0, 0)); w.run(0.1); knock(w, t, -side); w.run(s); const d = ring(w, t); if (d && ready(d)) { deadly++; const a = i * 2.4, k = 0.97 * d.r * Math.sqrt((i % 5) / 4), p = who(w, d.spot.x + Math.sin(a) * k, d.spot.z + Math.cos(a) * k); cut(w, t); fall(w, t, 1); off.push(flat(t.pos, d.spot)); w.run(2); if (p.dead) dead++; } w.physics.free(); }); assert.ok(deadly >= 10 && deadly - dead <= 1, `${type}, ${tall}: ${dead} of ${deadly}`); assert.ok(off.filter(o => o > 0.4).length <= 1, `${type}, ${tall}: ${Math.max(...off).toFixed(2)} m`); }
});
