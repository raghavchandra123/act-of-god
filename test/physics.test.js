import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { THINGS } from '../src/sim/things.js';
import { ROOMS } from '../src/sim/hotel.js';
import { route } from '../src/sim/nav.js';
import { fire } from '../src/sim/gadgets.js';
import { crack } from '../src/sim/habits-outside.js';
import { dangers } from '../src/sim/dangers.js';
import { lab, who } from './bench.js';
import PANES from '../src/world/panes.json' with { type: 'json' };

const hotel = (seed = 7) => { const c = makeContract(seed), b = buildWorld({ ...c, placements: [], guests: [], staff: [], grudges: [], evening: { ...c.evening, owners: [] } }); b.world.timers = []; return b; }, bare = seed => { const { world: w } = hotel(seed); w.people.length = 0; w.run(0.1); return w; };
const box = (o = {}) => { const w = new World({ seed: 3 }); w.addRoom({ id: 'box', min: { x: -12, y: 0, z: -12 }, max: { x: 12, y: 9, z: 12 }, ...o }); return w; };
const person = (x, z, y = 0) => ({ pos: { x, y, z }, hits: [], hurt(h) { this.hits.push(h); } }), kinds = w => w.events.map(e => e.kind), at = (x, y, z) => ({ x, y, z }), mine = (w, e) => w.chain(e).some(c => c.kind === 'shot');
const inside = (r, p, pad = 0.05) => p.x > r.min.x - pad && p.x < r.max.x + pad && p.y > r.min.y - 0.02 && p.y < r.max.y + pad && p.z > r.min.z - pad && p.z < r.max.z + pad;
const watch = (w, things, seconds) => { const top = new Map(things.map(t => [t, 0])); for (let i = 0; i < seconds * 60; i++) { w.step(); for (const t of things) if (!t.gone && !t.out && t.pos.z > 0 && t.pos.x < 34) t.out = { x: t.pos.x, open: w.panes.some(p => p.broken) || w.links.some(l => Math.abs(l.at.z) < 0.1 && Math.abs(l.at.x - t.pos.x) < 0.8) }; for (const t of things) if (!t.gone) top.set(t, Math.max(top.get(t), t.fixed ? 0 : Math.hypot(...Object.values(t.body.linvel())))); } return top; };
const lowest = t => { const q = t.body.rotation(), { x, y, z, w } = q, h = t.half; return t.pos.y - Math.abs(2 * (x * y + w * z)) * h.x - Math.abs(1 - 2 * (x * x + z * z)) * h.y - Math.abs(2 * (y * z - w * x)) * h.z; };

test('a toppled thing falls over and does not fly', () => {
  const bad = []; for (const [type, d] of Object.entries(THINGS)) { if (d.mount !== 'floor' && d.mount !== 'held' && d.mount !== 'bolted') continue; const w = box({ max: { x: 12, y: 12, z: 12 } }), t = w.add(type, at(0, 0.01, 0)); w.run(0.5); w.topple(t, at(1, 0, 0), null); const v = watch(w, [t], 5).get(t), H = Math.hypot(...d.size); if (!d.drives && !d.beast && (v > Math.sqrt(2 * 9.81 * H) || Math.hypot(t.pos.x, t.pos.z) > H)) bad.push(`${type}: ${v.toFixed(1)} m/s, moved ${Math.hypot(t.pos.x, t.pos.z).toFixed(1)} m`); w.physics.free(); } assert.deepEqual(bad, []);
});
test('only something that stands on its feet can be toppled, and only once a second', () => {
  const w = box(), c = w.add('bookcase', at(0, 0, 0)), l = w.add('chandelier', at(5, 5, 0)); w.run(0.3); const cause = w.emit('test'); assert.equal(w.topple(c, at(0, 0, 1), cause).kind, 'topple'); assert.equal(w.topple(c, at(0, 0, 1), cause), cause); w.run(4); assert.ok(c.up < 0.5); assert.equal(w.topple(c, at(0, 0, 1), cause), cause); w.release(l, cause); w.run(3); assert.equal(w.topple(l, at(1, 0, 0), cause), cause); assert.equal(kinds(w).filter(k => k === 'topple').length, 1);
});
test('a chandelier landing on a Christmas tree knocks it over without throwing either of them about', () => {
  for (const x of [0.4, 1.2, 2.2]) { const w = box(), c = w.add('chandelier', at(0, 5.6, 0)), t = w.add('christmas_tree', at(x, 0, 0)); w.run(0.3); w.shoot(c, 'chain'); const top = watch(w, [c, t], 6); assert.ok(Math.max(...top.values()) < 11, `${[...top.values()].map(v => v.toFixed(1))}`); assert.ok(kinds(w).filter(k => k === 'topple').length <= 2); if (x > 1) assert.ok(t.up < 0.7, `the tree stayed up at ${x}: ${t.up}`); assert.ok(w.events.filter(e => ['crash', 'topple', 'rattle'].includes(e.kind)).every(e => mine(w, e))); w.physics.free(); }
});
test('whatever a falling thing lands on, the crash is traced to the shot that began it', () => {
  for (const type of ['grand_piano', 'banquet_table', 'aquarium', 'jukebox', 'gas_hob', 'leather_armchair']) { const w = box(), c = w.add('chandelier', at(0, 6, 0)), o = w.add(type, at(0.3, 0, 0)); w.run(3); w.shoot(c, 'chain'); w.run(3); const loose = w.events.filter(e => ['crash', 'rattle', 'burst_open', 'shatter', 'live_end', 'spill'].includes(e.kind) && e.time > 3 && !mine(w, e)); assert.deepEqual(loose.map(e => `${type}: ${e.kind} ${e.thing?.type}`), []); assert.ok(o.gone || !o.cause || mine(w, o.cause)); w.physics.free(); }
});
test('whatever is reported as toppled does fall over', () => {
  const bad = []; let n = 0; for (const o of ['chandelier', 'double_chandelier', 'grand_piano']) for (const [type, d] of Object.entries(THINGS)) if (d.mount === 'floor' && d.size[1] > 1.2 && !d.drives) for (const x of [0.6, 1.4]) { const w = box(), t = w.add(type, at(x, 0.01, 0)), c = w.add(o, at(0, d.size[1] + 0.8, 0)); w.release(c, w.emit('shot', { at: c.pos })); let low = 1; for (let i = 0; i < 240; i++) { w.step(); if (!t.gone) low = Math.min(low, t.up); } if (w.events.some(e => e.kind === 'topple' && e.thing === t)) { n++; if (low > 0.75 && !t.gone) bad.push(`${o} on ${type} at ${x}: ${low.toFixed(2)}`); } w.physics.free(); } assert.ok(n > 20, `${n}`); assert.ok(bad.length < n * 0.1, `${bad.length} of ${n}: ${bad}`);
});
test('a row of bookcases falls like dominoes, all of it traced to one shot', () => { const w = box(), row = [0, 1, 2, 3, 4].map(i => w.add('bookcase', at(0, 0, -5 + i * 1.6))); w.run(0.3); w.shoot(row[0], 'wall bracket', at(0, 0, 1)); w.run(9); assert.deepEqual(row.map(b => b.up < 0.9), [true, true, true, true, true]); assert.ok(w.events.filter(e => e.kind === 'topple').every(e => mine(w, e))); assert.ok(row.every(b => b.speed < 0.1)); });
test('a thing falls the way it was pushed, also over a corner', () => { for (const [x, z] of [[-1, -1.2], [1, 0.5], [0.4, -1]]) { const w = box(), t = w.add('grandfather_clock', at(0, 0, 0)); w.run(0.3); w.topple(t, at(x, 0, z), null); w.run(3); const n = Math.hypot(x, z), p = t.pos; assert.ok(p.x * x / n + p.z * z / n > 0.6 && Math.abs(p.x * z / n - p.z * x / n) < 0.45, `${x},${z}: ${p.x.toFixed(2)},${p.z.toFixed(2)}`); } });
test('something heavy knocked against makes a noise and disturbs what it hits', () => { const w = box(), b = w.add('beehive', at(0, 0, 0)), s = w.add('bookcase', at(0, 0, -1.2)); w.run(0.3); w.shoot(s, 'wall bracket', at(0, 0, 1)); w.run(4); assert.ok(w.events.some(e => e.thing === b && ['crash', 'rattle'].includes(e.kind) && mine(w, e))); });
test('snow from the roof lands in front of the building and does not stay lying on a railing', () => { for (const [x, y, z] of [[17, 8.96, 1.45], [28, 8.96, 1.45], [-35, 4.56, 1.2]]) { const w = bare(), s = w.add('roof_snow', at(x, y, z)); w.release(s, null, 'slide'); w.run(5); assert.ok(s.pos.y < 0.6 && s.pos.z > 1.4, `height ${s.pos.y.toFixed(2)}, ${s.pos.z.toFixed(2)} in front of the wall at ${x}`); assert.ok(!w.panes.some(p => p.broken)); } });
test('a thing touched long ago is blamed on what moves it now', () => { const w = box(), old = w.emit('test'), b = w.add('bookcase', at(0, 0, 1.2)), a = w.add('bookcase', at(0, 0, 0)); b.cause = old; w.run(3); w.shoot(a, 'wall bracket', at(0, 0, 1)); w.run(4); assert.ok(b.up < 0.9); assert.ok(mine(w, b.cause)); });

test('nothing placed in a hotel starts inside a wall, a ceiling or a step, and nothing moves by itself', () => {
  const bad = []; for (const seed of [7, 100, 137, 211]) { const { world: w } = buildWorld(makeContract(seed)), from = new Map([...w.things.values()].map(t => [t, { ...t.pos }])); w.people.length = 0; w.run(6); for (const [t, p] of from) if (!t.gone && Math.hypot(t.pos.x - p.x, t.pos.y - p.y, t.pos.z - p.z) > 0.04) bad.push(`${seed} ${t.type} in ${t.room.id} moved ${Math.hypot(t.pos.x - p.x, t.pos.y - p.y, t.pos.z - p.z).toFixed(2)}`); for (const t of w.things.values()) if (!t.gone && !t.room.outdoors) for (const b of w.boxes) if (t.def.mount !== 'cable' && b[0] < t.pos.x + t.half.x - 0.02 && b[1] > t.pos.x - t.half.x + 0.02 && b[2] < t.pos.y + t.half.y - 0.02 && b[3] > t.pos.y - t.half.y + 0.02 && b[4] < t.pos.z + t.half.z - 0.02 && b[5] > t.pos.z - t.half.z + 0.02) bad.push(`${seed} ${t.type} in ${t.room.id} overlaps ${b}`); w.physics.free(); } assert.deepEqual(bad, []);
});
test('walls and ceilings hold: nothing thrown about indoors leaves its room, whatever its size', () => {
  const bad = [], w = bare(); for (const r of ROOMS.filter(r => !r.outdoors)) for (const [type, v] of [['grand_piano', 6], ['suitcase', 9], ['wine_glass', 12], ['fire_extinguisher', 14], ['bookcase', 5]]) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, -1], [0.4, 1, -0.4]]) {
    const half = THINGS[type].size.map(v => v / 2), x = (r.min.x + r.max.x) / 2, t = w.add(type, at(x, r.min.y + 0.4, -8.8), { room: r.id }); t.body.setLinvel({ x: dx * v, y: dy * v, z: dz * v }, true); w.run(2.5); if (!inside(r, t.pos, Math.min(...half)) && !w.links.some(l => (l.a.id === r.id || l.b.id === r.id) && inside(l.a.id === r.id ? l.b : l.a, t.pos))) bad.push(`${type} left ${r.id} towards ${dx},${dy},${dz} to ${Object.values(t.pos).map(n => n.toFixed(1))}`); w.remove(t);
  } assert.deepEqual(bad, []);
});
test('doorways are open: a piano rolled at one goes into the next room', () => { const w = bare(), t = w.add('luggage_trolley', at(8, 0.01, -2.6), { room: 'hall' }); w.run(0.3); w.roll(t); w.push(t, at(1, 0, 0), 3, null); w.run(3); assert.equal(t.room.id, 'bar'); assert.ok(t.pos.x > 12); });
test('things come to rest on the stairs, on the steps and not in them', () => {
  const w = bare(); for (const [x, z] of [[-3.2, -7.6], [10.2, -8.5], [-29.2, -6.5]]) for (const type of ['suitcase', 'leather_armchair', 'marble_bust']) { const t = w.add(type, at(x, 4, z)); w.run(5); const way = Math.min(1, Math.max(0, (Math.abs(t.pos.z) - 4.9) / 5.45)); if (t.pos.z < -5.5 && t.pos.z > -10 && Math.abs(t.pos.x - x) < 0.6) assert.ok(t.pos.y - Math.min(...Object.values(t.half)) > way * 5 - 0.45, `${type} at ${Object.values(t.pos).map(n => n.toFixed(2))}`); assert.ok(lowest(t) > -0.03); w.remove(t); }
});

const window = (w, room) => w.panes.filter(p => p.room.id === room && p.y0 - p.room.min.y < 0.5 && p.x1 - p.x0 > 1);
test('something heavy goes through the glass, says which pane, and lets the cold in', () => {
  const w = bare(), r = w.rooms.get('dining'), g = window(w, 'dining')[1], t = w.add('grand_piano', at((g.x0 + g.x1) / 2, 0.01, -3), { room: 'dining' }), candle = w.add('floor_candle', at(g.x0 - 0.6, 0.01, -1), { room: 'dining' }); w.run(0.5); const shot = w.shoot(t, 'wheel brake', at(0, 0, 1)); w.push(t, at(0, 0, 1), 1, shot); w.run(4);
  const e = w.events.find(e => e.kind === 'pane_breaks'); assert.ok(e, 'no pane broke'); assert.equal(e.thing, t); assert.equal(e.dir, 1); assert.equal(e.room, r); assert.ok(mine(w, e)); assert.equal(e.pane, g.index); assert.equal(w.panes.find(p => p.index === e.pane).broken, e); assert.ok(t.pos.z > 1, `z ${t.pos.z}`); assert.equal(t.room.id, 'terrace'); assert.ok(kinds(w).includes('draught')); assert.ok(!candle.lit); const was = r.temp; w.run(30); assert.ok(r.temp < was - 2, `${was} to ${r.temp}`);
});
test('the event names the pane by its place in panes.json, and says inwards or outwards with -1 or 1', () => {
  for (const dir of [1, -1]) for (const room of ['dining', 'suite_e']) { const w = bare(), g = window(w, room)[1], x = (g.x0 + g.x1) / 2, t = w.add('whisky_cask', at(x, g.room.min.y + 0.3, -1.2 * dir)); t.body.setLinvel(at(0, 1, 7 * dir), true); w.run(2); const all = w.events.filter(e => e.kind === 'pane_breaks'), e = all[0], [x0, x1, y0, y1] = PANES[e.pane]; assert.equal(e.dir, dir); assert.equal(e.pane, g.index); assert.ok(e.at.x > x0 - 0.1 && e.at.x < x1 + 0.1 && e.at.y > y0 - 0.1 && e.at.y < y1 + 0.1); assert.ok(e.speed > 3); assert.deepEqual(w.panes.filter(p => p.broken).map(p => p.index).sort(), all.map(q => q.pane).sort()); w.physics.free(); }
});
test('a blast throws whoever it knocks down, through the glass out or in, but not through a wall', () => {
  const blown = (x, z, from) => { const { world: w, target: p } = hotel(); w.run(0.1); p.pos = at(x, 0, z); p.room = w.roomAt(p.pos); p.wander = false; p.path = []; w.explode(at(from.x, 0.6, from.z), 60, w.emit('shot')); w.run(2); return p; };
  const wall = blown(-18.8, -8, { x: -20.2, z: -8 }); assert.ok(wall.pos.x > -18.79 && wall.pos.x < -18.1 && wall.room.id === 'kitchen', `${wall.pos.x}`); const free = blown(-14, -5, { x: -14, z: -6.4 }); assert.ok(free.pos.z > -4.4, `${free.pos.z}`);
  for (const dir of [1, -1]) { const { world: w, target: p } = hotel(); w.run(0.1); const g = window(w, 'dining')[1]; p.pos = at((g.x0 + g.x1) / 2, 0, -0.7 * dir); p.room = w.roomAt(p.pos); p.wander = false; p.path = []; const shot = w.emit('shot'); p.knock(5, shot); w.hurl(p, at(0.1, 0, dir), 5, shot); w.run(2); const e = w.events.find(q => q.kind === 'pane_breaks'); assert.equal(e?.who, p); assert.equal(e.dir, dir); assert.equal(e.pane, g.index); assert.ok(mine(w, e)); assert.ok(p.pos.z * dir > 0.3, `${p.pos.z}`); assert.equal(p.room.id, dir > 0 ? 'terrace' : 'dining'); }
});
test('a broken window stays open to people, noise and gas, and a whole one does not', () => {
  const w = bare(), g = window(w, 'dining')[1], x = (g.x0 + g.x1) / 2, r = w.rooms.get('dining'), out = w.rooms.get('terrace'), through = () => { r.grid = out.grid = null; const path = route(w, at(x, 0, -1.2), r, at(x, 0, 1.6), out); return path.some(p => Math.abs(p.z) < 0.01 && p.x > g.x0 && p.x < g.x1); };
  assert.ok(!through() && !w.joins(r, out)); w.breakPane(g, null, 1, w.emit('test'), at(x, 1, 0), 5); w.run(1); assert.ok(through() && w.joins(out, r) && !w.joins(r, w.rooms.get('kitchen'))); assert.equal(w.panes.filter(p => p.broken).length, 1); r.air.gas = 60; w.run(12); assert.ok(r.air.gas < 45, `${r.air.gas}`);
});
test('something light bounces off the glass', () => { for (const [type, v] of [['dining_chair', 4], ['porcelain_vase', 4], ['champagne_bottle', 8]]) { const w = bare(), g = window(w, 'dining')[1], t = w.add(type, at((g.x0 + g.x1) / 2, 1, -1.5), { room: 'dining' }); t.body.setLinvel(at(0, 1, v), true); w.run(3); assert.ok(!kinds(w).includes('pane_breaks'), type); assert.ok(t.pos.z < 0); w.physics.free(); } });
test('a tall thing falling against the glass breaks it with its top', () => { const w = bare(), g = window(w, 'library')[2], t = w.add('bookcase', at((g.x0 + g.x1) / 2, 5.01, -1.6), { room: 'library' }); w.run(0.3); w.shoot(t, 'wall bracket', at(0, 0, 1)); w.run(4); assert.ok(kinds(w).includes('pane_breaks')); });
test('an explosion blows out the windows of its own room and leaves the rest', () => { const w = bare(); w.explode(at(-24, 1.5, -2), 90, w.emit('test')); const rooms = new Set(w.panes.filter(p => p.broken).map(p => p.room.id)); assert.deepEqual([...rooms], ['kitchen']); assert.ok(w.panes.filter(p => p.broken).every(p => p.broken.dir === 1)); });
test('walls shield people and things from a blast next door', () => { const w = bare(), a = person(-19.5, -10), b = person(-16.5, -10), up = person(-24, -8, 5); w.people.push(a, b, up); w.explode(at(-20, 1, -10), 90, null); assert.ok(a.hits[0].energy > 350); assert.ok((b.hits[0]?.energy ?? 0) < 350 && (up.hits[0]?.energy ?? 0) < 350); });
test('falling glass cuts whoever stands under it on the side it falls, and nobody else', () => { const w = bare(), g = window(w, 'hall')[2], x = (g.x0 + g.x1) / 2, out = person(x, 0.8), far = person(x, 4), side = person(x + 4, 0.8), back = person(x, -1.5); w.people.push(out, far, side, back); w.breakPane(g, null, 1, null, at(x, 2, 0), 5); w.run(1); assert.ok(out.hits.length); assert.ok(!far.hits.length && !side.hits.length && !back.hits.length); });
test('something heavy goes out through a balcony door and takes the railing with it', () => {
  const w = bare(), rail = w.add('balcony_railing', at(16.5, 5, 2.14), { room: 'balcony_e' }), t = w.add('safe', at(16.5, 5.01, -3), { room: 'suite_e' }); w.release(t, w.emit('shot', { at: t.pos })); w.roll(t); t.body.setAngvel(at(0, 0, 0), true); t.body.setLinvel(at(0, 0, 4.5), true); w.run(4); assert.ok(!rail.fixed); assert.ok(t.pos.y < 1, `y ${t.pos.y}`); assert.equal(t.room.id, 'terrace');
});
test('a corked bottle does not shoot through the window, a blade does', () => { const w = bare(), g = window(w, 'bar')[1], x = (g.x0 + g.x1) / 2, e = w.emit('launch', { at: at(x, 1, -2) }), out = w.strike(at(x, 1, -2), at(0, 0, 1), 25, e); assert.ok(Math.abs(out.at.z) < 0.1); assert.deepEqual(e.flew.to, out.at); assert.ok(!w.panes.some(p => p.broken)); const b = w.emit('blade_flies', { at: at(x, 1, -2) }); w.strike(at(x, 1, -2), at(0, 0, 1), 180, b, { sharp: true, reach: 7 }); assert.ok(g.broken); assert.ok(b.flew.to.z > 4 && b.flew.from.z === -2); });

const spot = type => { for (let s = 1; s < 80; s++) { const q = makeContract(s).placements.find(p => p.type === type); if (q) return q; } return null; };
const HUNG = Object.keys(THINGS).filter(k => THINGS[k].mount === 'wall'), SPOTS = [['hall', 3.5], ['bar', 16], ['dining', -11], ['library', -23], ['suite_r', 28]], hang = (w, type, room, x) => { const r = w.rooms.get(room), [, h, d] = THINGS[type].size, y = r.min.y + (h > 2 ? 0.6 : 1.5); return y + h < r.max.y ? w.add(type, at(x, y, r.min.z + d / 2 + 0.05), { room }) : null; }, loose = (w, t) => { for (const p of t.supports()) w.shoot(t, p.name, at(0.05, -0.1, -1)); if (t.fixed) w.release(t, w.emit('shot', { thing: t, at: t.pos })); };
test('every wall-hung thing comes off forwards and lands inside its room, near the wall', () => {
  const bad = []; for (const [room, x] of SPOTS) { const w = bare(), r = w.rooms.get(room); for (const type of HUNG) { const t = hang(w, type, room, x); if (!t) continue; loose(w, t); w.run(4); const front = t.pos.z - r.min.z; if (!inside(r, t.pos) || front < 0.02 || front > Math.max(1.6, t.half.y + 0.9) || Math.abs(t.pos.x - x) > 0.5 || lowest(t) < r.min.y - 0.03) bad.push(`${type} in ${room}: ${(t.pos.x - x).toFixed(2)} aside, ${front.toFixed(2)} in front, bottom at ${(lowest(t) - r.min.y).toFixed(2)}`); w.remove(t); } w.physics.free(); } assert.deepEqual(bad, []);
});
test('a painting, mirror or television hits whoever stands admiring it, more often than not', () => {
  for (const type of ['oil_painting', 'mirror', 'television', 'stag_head', 'back_bar']) { let hits = 0, n = 0; for (const [room, x] of SPOTS) for (const from of [-3, 0.6]) { const { world: w, target: p } = hotel(); const t = hang(w, type, room, x); if (!t) { w.physics.free(); continue; } const r = w.rooms.get(room); p.pos = at(x + from, r.min.y, r.min.z + 3.5); p.room = r; p.wander = false; p.goUse(t, 'admire'); for (let i = 0; i < 80 && !p.using; i++) w.run(0.1); if (!p.using) { w.physics.free(); continue; } n++; loose(w, t); w.run(3); if (w.events.some(e => e.who === p && ['hurt', 'death'].includes(e.kind))) hits++; w.physics.free(); } assert.ok(n >= 6 && hits / n > 0.6, `${type} hit ${hits} of ${n}`); }
});

test('a bullet leaves a painting crooked, sets a chandelier and a lift swaying, and moves nothing that is bolted on', () => {
  const w = bare(), hung = Object.fromEntries([['oil_painting', 1.5, -13.9], ['mirror', 1.5, -13.9], ['chandelier', 6, -6], ['lift', 0.01, -12], ['television', 1.5, -13.9], ['safe', 1.5, -13.6], ['water_heater', 1.5, -13.7], ['ceiling_fan', 8, -6]].map(([type, y, z], i) => [type, w.add(type, at(-1.5 + i * 1.6, y, z), { room: 'hall' })])), from = Object.values(hung).map(t => ({ ...t.pos })); let most = 0;
  for (const t of Object.values(hung)) w.push(t, at(1, 0, -0.3), Math.min(12 / t.def.mass, 2.5), null, true); for (let i = 0; i < 60; i++) { w.step(); most = Math.max(most, 1 - hung.lift.up); } assert.ok(most > 1e-5 && most < 0.002, `${most}`); w.run(14);
  assert.deepEqual(Object.values(hung).filter(t => t.askew).map(t => t.type), ['oil_painting', 'mirror']); assert.ok(Object.values(hung).every(t => t.up === 1 && t.fixed && Math.abs(t.body.rotation().x) + Math.abs(t.body.rotation().z) < 1e-6)); assert.ok(Object.values(hung).every((t, i) => Math.hypot(t.pos.x - from[i].x, t.pos.y - from[i].y, t.pos.z - from[i].z) < 1e-6)); assert.ok(!w.swaying.size);
});
test('the hotel sign comes down on people who stand under it, and not on people two metres out', () => {
  const w = bare(), q = spot('hotel_sign'), t = w.add('hotel_sign', q.at, { room: q.room, yaw: q.yaw }), under = [-2, -1, 0, 1, 2].map(x => person(q.at.x + x, q.at.z)), out = [-2, 0, 2].map(x => person(q.at.x + x, q.at.z + 2.4)); w.people.push(...under, ...out); w.run(0.3); loose(w, t); w.run(4); assert.ok(under.filter(p => p.hits.length).length >= 4, `${under.map(p => p.hits.length)}`); assert.deepEqual(out.map(p => p.hits.length), [0, 0, 0]); assert.ok(t.pos.y < 1.5, `${t.pos.y}`);
});
test('a lift that loses its cable and its brake falls straight down its shaft, onto whoever is under it', () => {
  const w = bare(), l = w.add('lift', at(1, 5, -12), { room: 'hall' }), under = person(1.2, -11.8), beside = person(3, -12); w.people.push(under, beside); w.shoot(l, 'cable', at(1, 0, -1)); w.run(1); assert.ok(l.fixed); w.shoot(l, 'brake', at(1, 0, -1)); w.run(3); assert.ok(l.pos.y - l.half.y < 0.05 && l.up > 0.9999 && Math.hypot(l.pos.x - 1, l.pos.z + 12) < 0.01, Object.values(l.pos).join(' ')); assert.ok(under.hits.some(h => h.energy > 350 && mine(w, h.cause))); assert.equal(beside.hits.length, 0);
});
test('whoever rides a falling lift is hurt when it lands and not on the way', () => {
  const { world: w, target: p } = hotel(), l = w.add('lift', at(1, 0.01, -12), { room: 'hall' }); p.pos = at(1, 0, -10.5); p.room = w.rooms.get('hall'); p.wander = false; p.goUse(l, 'ride'); for (let i = 0; i < 160 && !(l.pos.y - l.half.y > 4.5); i++) w.run(0.1); assert.ok(l.pos.y - l.half.y > 4.5); w.shoot(l, 'brake'); l.runaway = false; w.shoot(l, 'cable'); const t0 = w.time; w.run(3); assert.equal(p.dead?.how, 'crushed'); const d = w.events.find(e => e.kind === 'death' && e.who === p); assert.ok(d.time - t0 > 0.8 && d.time - t0 < 1.3, `${d.time - t0}`);
});

test('a fallen pole hurts where it lands and not where it stood', () => { const w = box({ outdoors: true, max: { x: 12, y: 12, z: 12 } }), f = w.add('flagpole', at(0, 0, 0)), under = person(5, 0), beside = person(0.6, 2), behind = person(-3, 0); w.people.push(under, beside, behind); w.shoot(f, 'base bolt', at(1, 0, 0)); w.run(6); assert.ok(under.hits.some(h => h.energy > 350)); assert.deepEqual([beside.hits.length, behind.hits.length], [0, 0]); assert.ok(f.gap(at(5, 0.1, 0)) < 0.3 && f.gap(at(0.3, 3, 0)) > 1); });
test('something moving away from a person does not hurt them', () => { const w = box(), t = w.add('bookcase', at(0, 0.01, 0)), p = person(0, -0.45); w.people.push(p); w.run(0.3); w.topple(t, at(0, 0, 1), null); w.run(3); assert.equal(p.hits.length, 0); });
test('a trolley lying on its side stops sliding', () => { const w = box(), t = w.add('luggage_trolley', at(-8, 0.01, 0)); w.run(0.3); w.roll(t); w.topple(t, at(0, 0, 1), null); w.push(t, at(1, 0, 0), 3, null); w.run(6); assert.ok(t.speed < 0.1 && !t.rolling, `${t.speed}`); });
test('outdoors, a runaway snowmobile ends in the snow bank and not beyond it', () => { const w = bare(), t = w.add('snowmobile', at(-5, 0.01, 20), { room: 'lake' }); w.run(0.5); w.shoot(t, 'throttle', at(0, 0, -1)); w.run(20); const r = w.rooms.get('lake'); assert.ok(inside(r, t.pos, 0.2), Object.values(t.pos).join(' ')); });
test('a thunderclap over the hill brings the roof snow down', () => { const w = bare(), s = w.add('roof_snow', at(-20, 9, 1.6), { room: 'terrace' }); fire(w, 'thunder', { at: at(0, 40, -90) }); w.run(2); assert.ok(!s.fixed); });

test('every kind of object, dropped, knocked over, rolled or blown up in turn, comes to rest in the building at a believable speed', () => {
  const bad = []; for (const [i, [type, d]] of Object.entries(THINGS).entries()) { if (['frozen_lake', 'cable_car', 'roof_snow', 'flagpole', 'sleigh', 'string_lights', 'stage_curtain'].includes(type)) continue; for (const how of [['drop', 'topple', 'roll', 'blast'][i % 4]]) {
    const w = bare(), t = w.add(type, at(6.5, how === 'drop' ? 4 : 0.02, -8), { room: 'hall' }); if (how !== 'drop') w.run(0.3); if (t.fixed && how !== 'blast') w.release(t, null); if (how === 'topple') w.topple(t, at(1, 0, 0.3), null); if (how === 'roll') { w.roll(t); w.push(t, at(-1, 0, 0.4), 4, null); } if (how === 'blast') w.explode(at(5, 0.4, -8.6), 60, null);
    const top = watch(w, [t], how === 'roll' ? 14 : 7).get(t); if (!t.gone) { const say = why => bad.push(`${type} ${how}: ${why}`); if (top > (how === 'blast' ? 16 : 10.5) && !d.drives) say(`reached ${top.toFixed(1)} m/s`); if (t.out && !t.out.open) say(`went outside through unbroken glass at ${t.out.x.toFixed(1)}`); if (!w.roomAt(t.pos)) say(`left the building to ${Object.values(t.pos).map(n => n.toFixed(1))}`); if (!t.fixed && lowest(t) < t.room.min.y - 0.04) say(`sank ${(t.room.min.y - lowest(t)).toFixed(2)} m`); if (!t.fixed && t.speed > 0.25 && !t.rolling) say(`still moving at ${t.speed.toFixed(2)}`); } w.physics.free();
  } } assert.deepEqual(bad, []);
});

test('a new hotel lists every pane once, whole, in its own room, and every room starts with clean air of every kind', () => {
  const { world: w } = buildWorld(makeContract(7)); assert.deepEqual(w.panes.map(p => p.index).sort((a, b) => a - b), PANES.map((_, i) => i));
  for (const p of w.panes) { const [x0, x1, y0, y1] = PANES[p.index], { min, max } = p.room; assert.deepEqual([p.x0, p.x1, p.y0, p.y1, p.z, p.broken], [x0, x1, y0, y1, 0, null]); assert.ok(!p.room.outdoors && x0 > min.x - 0.2 && x1 < max.x + 0.2 && y0 > min.y - 0.2 && y1 < max.y + 0.2, `${p.index} in ${p.room.id}`); }
  assert.ok(w.boxes.length >= w.rooms.size && w.boxes.every(b => b.length === 6 && b[1] > b[0] && b[3] > b[2] && b[5] > b[4])); w.run(1); assert.ok(!kinds(w).includes('pane_breaks')); for (const r of w.rooms.values()) assert.equal(r.air.coolant, 0);
});
test('a shot says which way it went, and whatever flies off says where from, where to and what it met', () => {
  const at = (x, y, z) => ({ x, y, z }), c = makeContract(7), { world: w } = buildWorld({ ...c, placements: [], guests: [], staff: [], grudges: [], evening: { ...c.evening, owners: [] } }); w.timers = []; w.people.length = 0; w.run(0.1);
  const t = w.add('bookcase', at(-24, 0.01, -9), { room: 'kitchen' }), shot = w.shoot(t, 'books', at(0, 0, -2)); assert.deepEqual(shot.dir, at(0, 0, -1)); w.run(0.1);
  const met = w.emit('test'), hits = []; w.strike(at(-24, 1, -4), at(0, 0, -1), 60, met); assert.equal(met.flew.thing, t); assert.equal(met.flew.who, null); assert.deepEqual(met.flew.from, at(-24, 1, -4)); assert.ok(Math.abs(met.flew.to.z + 8.8) < 0.05, `${met.flew.to.z}`);
  const p = { pos: at(-24, 0, -6), hurt: h => hits.push(h.cause.flew) }, seen = w.emit('test'); w.people.push(p); w.strike(at(-24, 1, -4), at(0, 0, -1), 60, seen); assert.deepEqual(seen.flew, { from: at(-24, 1, -4), to: at(-24, 1, -6), who: p, thing: null }); assert.equal(hits[0], seen.flew); w.strike(at(-24, 1, -4), at(1, 0, 0), 60, null);
});
const HOOKED = Object.keys(THINGS).filter(k => { const d = THINGS[k]; return ['ceiling', 'wall', 'roof', 'cable'].includes(d.mount) && !d.guards_drop && d.parts.filter(p => p.role === 'support').length > 1; });
test('something on its last hook reports its first blow and then keeps quiet, for 100 seconds', () => {
  const bad = []; assert.ok(['double_chandelier', 'hotel_sign', 'roof_snow'].every(k => HOOKED.includes(k))); for (const type of HOOKED) for (const end of [0, 1]) {
    const q = spot(type); if (!q) continue; const w = bare(), t = w.add(type, q.at, { room: q.room, yaw: q.yaw }); w.run(0.5); const s = t.supports(), n = w.events.length; w.shoot(t, s[end ? s.length - 1 : 0].name, at(0.2, 0, -1)); let late = 0; for (let i = 0; i < 6000; i++) { w.step(); if (i > 5400 && !t.fixed) late = Math.max(late, Math.hypot(...Object.values(t.body.linvel()))); }
    const own = w.events.slice(n).filter(e => e.thing === t), often = kind => own.filter(e => e.kind === kind).length, crashes = often('crash'), most = Math.max(...own.map(e => often(e.kind))); if (crashes > 3 || most > 3 || w.events.length - n > 40 || late > 0.3 || t.gone || !t.shed && !t.supports().length) bad.push(`${type}, ${end ? 'far' : 'near'} hook: ${crashes} crashes, ${most} times the same event, ${w.events.length - n} in all, still moving at ${late.toFixed(2)} m/s`); w.physics.free();
  } assert.deepEqual(bad, []);
});
test('roof snow comes down when either hold goes, or after a bang, and lands once', () => {
  for (const act of [(w, t) => w.shoot(t, 'cornice', at(0, 0, -1)), (w, t) => w.shoot(t, 'snow guard', at(0, 0, -1)), w => w.explode(at(14, 0.5, 6), 60, w.emit('shot'))]) { const w = bare(), t = w.add('roof_snow', at(14, 8.96, 1.45), { room: 'terrace' }); w.run(0.3); assert.ok(t.fixed); act(w, t); w.run(8); assert.ok(t.pos.y < 0.6, `${t.pos.y}`); assert.ok(kinds(w).includes('slide') && !kinds(w).includes('swing')); const n = w.events.filter(e => e.kind === 'crash' && e.thing === t).length; assert.ok(n >= 1 && n <= 2, `${n} crashes`); w.physics.free(); }
});
test('nothing happens to an object that is already gone, whatever is still about to reach it', () => {
  const w = bare(), snow = w.add('roof_snow', at(14, 8.96, 1.45)), t = w.add('luggage_trolley', at(6, 0.01, -5), { room: 'hall' }), c = w.add('double_chandelier', at(3, 5, -7), { room: 'hall' }), shot = w.emit('shot'); w.run(0.3); w.explode(at(14, 0.5, 9), 60, shot); w.run(0.2); for (const o of [snow, t, c]) w.remove(o); const n = w.events.length;
  for (const o of [snow, t, c]) { w.release(o, shot); w.roll(o); w.settle(o); w.hangFrom(o, 'left chain', shot); w.push(o, at(1, 0, 0), 3, shot); w.topple(o, at(1, 0, 0), shot); } w.run(3); assert.ok(!w.events.slice(n).some(e => [snow, t, c].includes(e.thing))); assert.ok([snow, t, c].every(o => o.body.rotation().w === 1 && o.speed !== undefined));
});

const MODELS = async () => { const { readFileSync } = await import('node:fs'), { gunzipSync } = await import('node:zlib'), { decode } = await import('../src/world/pack.js'), head = JSON.parse(readFileSync('public/things.json')); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync('public/things.pak')))) }; };
const ends = ({ head, attrs }, type, part) => { const it = head.items[type], k = it.parts.indexOf(part), up = THINGS[type].mount === 'ceiling', out = v => (up ? v[1] : -v[2]), all = []; for (let i = it.v[0]; i < it.v[0] + it.v[1]; i++) if (attrs.S[i * 4 + 1] === k) all.push([0, 1, 2].map(a => attrs.P[i * 3 + a] * it.scale)); const edge = all.reduce((m, v) => Math.max(m, out(v)), -9), face = all.filter(v => out(v) > edge - 0.02); return [0, 1, 2].map(a => (Math.min(...face.map(v => v[a])) + Math.max(...face.map(v => v[a]))) / 2); };
const onBody = (t, [x, y, z]) => { const q = t.body.rotation(), p = t.body.translation(), c = { x: 2 * (q.y * z - q.z * y), y: 2 * (q.z * x - q.x * z), z: 2 * (q.x * y - q.y * x) }; return { x: p.x + x + q.w * c.x + q.y * c.z - q.z * c.y, y: p.y + y + q.w * c.y + q.z * c.x - q.x * c.z, z: p.z + z + q.w * c.z + q.x * c.y - q.y * c.x }; };
const TWICE = Object.entries(THINGS).filter(([, d]) => d.parts.filter(p => p.role === 'support').length > 1 && ['ceiling', 'wall'].includes(d.mount) && !d.guards_drop);
test('what loses one of its supports hangs from the other one, exactly where the model has it, in every position', async () => {
  const models = await MODELS(); assert.ok(TWICE.length >= 3);
  for (const [type, d] of TWICE) for (const yaw of [0, 0.7]) for (const part of d.parts.filter(p => p.role === 'support').map(p => p.name)) {
    const w = box(), t = w.add(type, at(0, 5, 0), { room: 'box', yaw }), was = d.parts.find(p => p.role === 'support' && p.name !== part).name, end = ends(models, type, was), before = onBody(t, end); w.shoot(t, part); assert.ok(t.joint, `${type}: no joint`);
    let worst = 0; for (let i = 0; i < 60 * 12; i++) { w.step(); const a = t.joint.body2().translation(), b = onBody(t, end); worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); }
    assert.ok(worst < 0.03, `${type}, ${part} gone: rope and ${was} up to ${worst.toFixed(2)} m apart`); const g = t.grip(was); assert.ok(Math.hypot(g.x - before.x, g.y - before.y, g.z - before.z) < 0.03, `${type}: the support has moved on the ceiling or wall`); w.physics.free();
  }
});

const HEAVY = Object.entries(THINGS).filter(([, d]) => d.mass > 50 && d.parts.some(p => p.role === 'support'));
test('nothing heavier than 50 kg jumps when it loses a support: an edge of it stays on the ground', () => {
  const bad = []; assert.ok(HEAVY.length > 30); for (const [type, d] of HEAVY) for (const [i, part] of d.parts.filter(p => p.role === 'support').map(p => p.name).entries()) for (const dir of [at(0, 0, -1), at(0.6, -0.3, 0.74)]) {
    const w = box({ outdoors: ['terrace', 'lake', 'station'].includes(d.area) }), high = d.mount === 'floor' ? 0.01 : 9 - d.size[1] - 0.1, t = w.add(type, at(0, high, 0), { room: 'box', yaw: i ? 0.8 : 0 }); w.run(1); const from = lowest(t); w.shoot(t, part, dir); let top = 0; for (let k = 0; k < 300 && !t.gone; k++) { w.step(); top = Math.max(top, lowest(t) - from); } if (top > 0.3) bad.push(`${type}, ${part}: ${top.toFixed(2)} m off the ground`); w.physics.free();
  } assert.deepEqual(bad, []);
});
test('a sleigh whose runner breaks tips over, and its horses never set it upright again or lift it, only drag it along the ground', () => {
  for (const yaw of [0, 1.2]) for (const running of [false, true]) { const w = box({ outdoors: true, min: at(-40, 0, -40), max: at(40, 12, 40) }), s = w.add('sleigh', at(0, 0.01, 0), { room: 'box', yaw }); w.run(0.5); if (running) { w.shoot(s, 'bells'); w.run(1.2); assert.ok(w.animals.some(a => a.harness === s)); assert.ok(s.up > 0.99, 'upright while it stands'); } w.shoot(s, 'runner', at(Math.cos(yaw), 0, -Math.sin(yaw))); let top = 0, over = null, back = 0, pulled = 0; for (let i = 0; i < 480; i++) { w.step(); top = Math.max(top, lowest(s)); if (w.animals.some(a => a.harness === s)) pulled++; if (over === null && s.up < 0.3) over = i / 60; else if (over !== null && s.up > 0.6) back++; }
    const what = `yaw ${yaw}, ${running ? 'running' : 'standing'}`; assert.ok(over !== null && over < 3, `${what}: never tipped over`); assert.ok(top < 0.3, `${what}: ${top.toFixed(2)} m off the ground`); assert.equal(back, 0, `${what}: set upright again`); assert.ok(pulled > 0, 'the horses took fright'); assert.ok(!w.events.some(e => /animal.*(hurt|dies|dead)/.test(e.kind))); w.physics.free(); }
});
test('in a real evening the horses bolt while the sleigh is tipping, and it stays on the ground', () => {
  let seen = 0; for (let k = 1; k <= 20 && seen < 3; k++) { const { world: w } = buildWorld(makeContract(k * 101)), s = [...w.things.values()].find(t => t.type === 'sleigh'); if (!s) { w.physics.free(); continue; } seen++; w.run(1); const y = lowest(s), n = w.events.length; w.shoot(s, 'runner', at(0, 0, -1)); let top = 0; for (let i = 0; i < 360; i++) { w.step(); top = Math.max(top, lowest(s) - y); } assert.ok(w.events.slice(n).some(e => e.kind === 'strains' && e.thing === s), `evening ${k}: the horses stay calm`); assert.ok(top < 0.3, `evening ${k}: ${top.toFixed(2)} m off the ground`); assert.ok(s.up < 0.7, `evening ${k}: it stands`); w.physics.free(); } assert.equal(seen, 3);
});
test('whoever stands where the sleigh tips over is under it', () => { let hit = 0; for (let k = 0; k < 6; k++) { const w = box({ outdoors: true }), s = w.add('sleigh', at(0, 0.01, 0), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(1.6, 0, -1.2 + k * 0.5), traits: {} }); p.wander = false; w.people.push(p); w.run(0.5); w.shoot(s, 'runner', at(1, 0, 0)); w.run(3); if (p.dead || w.events.some(e => e.kind === 'hurt' && e.who === p)) hit++; w.physics.free(); } assert.ok(hit >= 5, `${hit} of 6`); });

const drive = (w, t) => 9.81 * t.pos.y + 0.5 * t.pace(t.body.linvel(), t.body.angvel()) ** 2, rim = t => Math.max(Math.hypot(t.half.x, t.half.y), Math.hypot(t.half.z, t.half.y));
test('a flagpole that falls against the edge of the station comes down there and is not flung away', () => {
  const bad = []; for (const x of [42.4, 42.97, 43.4]) for (const z of [0.8, 1.78, 2.6]) for (const dir of [at(0.6, -0.3, -0.74), at(1, 0, 0), at(0.9, 0, 0.4)]) {
    const w = bare(7), t = w.add('flagpole', at(x, 0.01, z), { room: 'station' }), y = t.pos.y; w.run(0.5); w.shoot(t, 'base bolt', dir); let top = 0, fast = 0, far = 0; for (let i = 0; i < 360; i++) { w.step(); top = Math.max(top, t.pos.y - y); const l = t.body.linvel(); fast = Math.max(fast, Math.hypot(l.x, l.y, l.z)); far = Math.max(far, Math.hypot(t.pos.x - x, t.pos.z - z)); }
    if (top > 0.3 || fast > 11 || far > 7) bad.push(`${x}, ${z}, shot ${dir.x}, ${dir.z}: ${top.toFixed(1)} m up, ${fast.toFixed(1)} m/s, ${far.toFixed(1)} m away`); w.physics.free();
  } assert.deepEqual(bad, []);
});
test('nothing that tips over against a low wall gains more energy than it takes to tip it', () => {
  const bad = []; for (const [type, d] of Object.entries(THINGS)) { if (!['floor', 'bolted'].includes(d.mount) || type === 'sleigh') continue; for (const part of d.parts.filter(p => p.role === 'support').map(p => p.name)) for (const dir of [at(0.6, -0.3, -0.74), at(1, 0, 0.2)]) {
    const w = box({ outdoors: ['terrace', 'lake', 'station'].includes(d.area) }), edge = w.physics.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.6, 6).setTranslation(d.size[0] / 2 + 1.1, 0.6, 0)), t = w.add(type, at(0, 0.01, 0), { room: 'box' }); w.run(0.5); if (t.gone) { w.physics.free(); continue; } const rest = drive(w, t); w.shoot(t, part, dir); let most = 0; for (let i = 0; i < 300; i++) { w.step(); if (t.gone || w.events.some(e => ['explosion', 'bang', 'runaway', 'launch', 'speed_up'].includes(e.kind))) break; most = Math.max(most, drive(w, t) - rest); }
    const allowed = 9.81 * (rim(t) - t.half.y) * 1.8 + 4.5; if (most > allowed) bad.push(`${type}, ${part}: ${most.toFixed(0)} J/kg, allowed ${allowed.toFixed(0)}`); w.physics.free();
  } } assert.deepEqual(bad, []);
});
const beside = (type, part, side, dir, gap = 0.15) => { const w = box({ outdoors: ['terrace', 'lake', 'station'].includes(THINGS[type].area) }), t = w.add(type, at(0, 0.01, 0), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(side[0] * (t.half.x + gap), 0, side[1] * (t.half.z + gap)), traits: {} }); p.wander = false; w.people.push(p); w.run(0.5); return { w, t, p, from: w.time, shoot: () => w.shoot(t, part, dir) }; };
test('nobody is crushed at the moment of the shot: only what falls can crush', () => {
  const bad = []; for (const [type, d] of Object.entries(THINGS)) { if (!['floor', 'bolted'].includes(d.mount)) continue; for (const part of d.parts.filter(p => p.role === 'support').map(p => p.name)) for (const side of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dir of [at(0, 0, -1), at(1, 0, 0)]) { const { w, t, p, shoot } = beside(type, part, side, dir); if (!p.dead && !t.gone) { shoot(); w.run(0.1); if (p.dead?.how === 'crushed' || w.events.some(e => e.kind === 'hurt' && e.who === p && e.how === 'crushed')) bad.push(`${type}, ${part}, beside ${side}`); } w.physics.free(); } } assert.deepEqual([...new Set(bad)], []);
});
test('what falls over still kills whoever it comes down on', () => {
  const missed = []; for (const [type, part, side, dir, gap] of [['billiard_table', 'leg', [0, 1], at(0, 0, 1), 0.6], ['christmas_tree', 'trunk stand', [0, -1], at(0, 0, -1), 0.8], ['bookcase', null, [0, 1], at(0, 0, 1), 0.6], ['wardrobe', null, [0, 1], at(0, 0, 1), 0.6], ['suit_of_armour', null, [0, 1], at(0, 0, 1), 0.6]]) { const name = part ?? THINGS[type].parts.find(p => p.role === 'support').name; let hit = 0; for (const s of [side, side.map(v => -v)]) for (const d of [dir, at(-dir.x, 0, -dir.z)]) { const { w, p, shoot } = beside(type, name, s, d, gap); shoot(); w.run(4); if (p.dead?.how === 'crushed') hit++; w.physics.free(); } if (!hit) missed.push(type); } assert.deepEqual(missed, []);
});
test('a carpet lies: when its rail is shot off it only comes loose, stays on the floor and crushes nobody', () => {
  for (const dir of [at(0, 0, -1), at(1, 0, 0), at(-1, 0, 0.3)]) for (const [x, z] of [[0, 1], [0.9, 1], [1.15, 1], [-1.15, 1], [1.6, 1], [0, 4.65]]) { const w = box(), c = w.add('red_carpet', at(0, 0, 0), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(x, 0, z), traits: {} }); p.wander = false; w.people.push(p); w.run(0.5); const y = c.pos.y; w.shoot(c, 'rail', dir); let top = 0; for (let i = 0; i < 180; i++) { w.step(); top = Math.max(top, c.pos.y - y); }
    assert.ok(top < 0.05, `the carpet rose ${top.toFixed(2)} m`); assert.ok(!p.dead, `${x}, ${z}: ${p.dead?.how}`); assert.ok(!w.events.some(e => e.kind === 'hurt' || e.kind === 'topple')); assert.ok(c.cause && w.chain(c.cause).some(e => e.kind === 'shot'), 'a fall over it is still the player\'s'); w.physics.free(); }
});
test('a carpet blown about by an explosion covers people and crushes nobody', () => {
  let flew = 0; for (const x of [0, 1.4, -1.4]) { const w = box(), c = w.add('red_carpet', at(0, 0, 0), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(x, 0, 2), traits: {} }); p.wander = false; w.people.push(p); w.run(0.5); c.cause = w.emit('shot', { thing: c }); c.body.setLinvel(at(0, 6, 1), true); c.body.setAngvel(at(0, 0, 2.5), true); w.run(4); assert.ok(p.dead?.how !== 'crushed', 'crushed by a carpet'); assert.ok(!w.events.some(e => e.kind === 'hurt' && e.how === 'crushed')); if (w.events.some(e => e.kind === 'covered')) flew++; w.physics.free(); } assert.ok(flew > 0, 'it never came down on anyone');
});
test('something already on the move when it tips over keeps the force of its own speed', () => { const w = box(), t = w.add('wardrobe', at(-3, 0.01, 0), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(-1.4, 0, 0), traits: {} }); p.wander = false; w.people.push(p); w.run(0.5); t.collider.setFriction(0); t.body.setLinvel(at(6, 0, 0), true); w.topple(t, at(0, 0, 1), w.emit('shot', { thing: t })); w.run(0.4); assert.equal(p.dead?.how, 'crushed'); });
test('something that tips over is helped over its edge and not lifted onto what stands beside it', () => {
  for (const dir of [at(0, 0, -1), at(0.6, -0.3, -0.74)]) { const w = box(), t = w.add('revolving_buffet', at(0, 0, 0), { room: 'box' }); w.add('chandelier', at(0.51, 1.94, 1.26), { room: 'box' }); w.add('carving_station', at(0.91, 0, -2.39), { room: 'box' }); w.run(1); const y = t.pos.y; w.shoot(t, 'centre post', dir); let top = 0; for (let i = 0; i < 300; i++) { w.step(); top = Math.max(top, t.pos.y - y); } assert.ok(top < Math.hypot(0.95, 0.675) - 0.675 + 0.3, `${top.toFixed(2)} m up`); w.physics.free(); }
});

const ROLLS = Object.keys(THINGS).filter(t => THINGS[t].mount === 'floor' && (THINGS[t].round || THINGS[t].parts.some(p => ['brake', 'glide'].includes(p.role))) && !THINGS[t].carries && !THINGS[t].jams);
test('whatever rolls into somebody hits them once and rolls on past them, it does not drive them along', () => {
  const wrong = []; let met = 0; for (const type of ROLLS) for (const v of [2.6, 4.5]) {
    const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: at(-30, 0, -30), max: at(30, 9, 30), outdoors: ['terrace', 'lake', 'station'].includes(THINGS[type].area) }); const t = w.add(type, at(0, 0, -5), { room: 'lab' }), p = who(w, 0, 0); p.freeze = 99; w.run(0.3); if (!t.rolling) w.roll(t); w.push(t, at(0, 0, 1), v, w.emit('shot', { thing: t }));
    let far = 0; for (let i = 0; i < 600; i++) { w.step(); far = Math.max(far, Math.hypot(p.pos.x, p.pos.z)); } const blows = w.events.filter(e => e.who === p && ['hurt', 'swept', 'death'].includes(e.kind)); met += +blows.length > 0; if (blows.length > 1 || far > 2 || t.pos.z < 3) wrong.push(`${type} at ${v}: ${blows.map(e => e.kind)}, driven ${far.toFixed(1)} m, ends at ${t.pos.z.toFixed(1)}`); w.physics.free();
  } assert.ok(met > ROLLS.length, `only ${met}`); assert.equal(wrong.length, 0, wrong.join('\n'));
});
test('a log that rolls onto cracked ice goes through it, and stays on sound ice', () => {
  for (const cracked of [false, true]) { const w = new World({ seed: 5 }); w.addRoom({ id: 'lake', min: at(-30, 0, -30), max: at(30, 9, 30), outdoors: true }); w.add('frozen_lake', at(0, -0.25, 0), { room: 'lake' }); if (cracked) for (let i = 0; i < 2; i++) crack(w, at(0, 0, 0), 1, w.emit('shot', {})); const t = w.add('spruce_log', at(0, 0, -5), { room: 'lake' }); w.run(0.3); if (!t.rolling) w.roll(t); w.push(t, at(0, 0, 1), 2.6, null); w.run(6); assert.equal(w.events.some(e => e.kind === 'goes_under' && e.thing === t), cracked, `cracked ${cracked}`); w.physics.free(); }
});
test('what falls past somebody by less than half the width of a body hits them, and what misses them by more does not', () => {
  for (const type of ['grandfather_clock', 'suit_of_armour', 'plinth', 'jukebox']) for (const side of [-1, 1]) for (const [beside, hit] of [[0.02, true], [0.21, true], [0.29, false]]) {
    const w = box(), t = w.add(type, at(0, 0, 0), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(side * (t.half.x + beside), 0, t.half.z + 0.8), traits: {} }); p.wander = false; p.freeze = 99; w.people.push(p); w.run(0.3); w.topple(t, at(0, 0, 1), w.emit('shot', { thing: t })); p.freeze = 99; w.run(4); const past = Math.abs(p.pos.x) - Math.abs(t.nearest({ ...p.pos, y: 0.2 }).x);
    assert.equal(w.events.some(e => e.who === p && ['hurt', 'death'].includes(e.kind)), hit, `${type}, ${beside} m beside it on side ${side}, passed ${past.toFixed(2)} m away`); w.physics.free();
  }
});
test('whatever tips over lands within 20 degrees of the way it was pushed, however it stands', () => {
  const wrong = []; for (const type of ['christmas_tree', 'speaker_stack', 'suit_of_armour', 'grandfather_clock', 'bookcase', 'wardrobe', 'flagpole', 'ice_sculpture']) for (const yaw of [0, 0.2, 0.4, 0.6, 0.785, -0.4, -0.6]) {
    const w = new World({ seed: 3 }); w.addRoom({ id: 'yard', min: at(-20, 0, -20), max: at(20, 14, 20), outdoors: true }); const t = w.add(type, at(0, 0, 0), { room: 'yard', yaw }); w.run(0.3); w.topple(t, at(0, 0, -1), w.emit('shot', { thing: t })); for (let k = 0; k < 240 && t.up > 0.35; k++) w.step(); const q = t.turn, off = Math.abs(Math.atan2(2 * (q.x * q.y - q.w * q.z), -2 * (q.y * q.z + q.w * q.x))) * 180 / Math.PI; if (t.up > 0.35 || off > 20) wrong.push(`${type} at ${yaw}: ${off.toFixed(0)} degrees, upright ${t.up.toFixed(2)}`); w.physics.free();
  } assert.equal(wrong.length, 0, wrong.join('; '));
});
test('the revolving door is as round as it is drawn, jammed or not, and with its glass shot out things fly through it', () => {
  const door = shot => { const w = box(), t = w.add('revolving_door', at(0, 0, 0), { room: 'box' }); w.run(0.2); if (shot) w.shoot(t, shot); w.run(0.3); return { w, t }; }, reach = (w, a, y) => { const d = at(Math.sin(a), 0, Math.cos(a)), hit = w.physics.castRay(new RAPIER.Ray(at(-3 * d.x, y, -3 * d.z), d), 6, true); return hit ? 3 - hit.timeOfImpact : null; };
  for (const shot of [null, 'bearing']) { const { w } = door(shot); for (let a = 0; a < 6.2; a += 0.39) for (const y of [0.1, 1.2, 2.3]) { const r = reach(w, a, y); assert.ok(Math.abs(r - 1.17) < 0.02, `${shot} at ${a.toFixed(2)}, ${y} m up: ${r}`); } w.physics.free(); }
  const { w, t } = door('panes'); assert.ok(t.open); for (let a = 0; a < 6.2; a += 0.39) { assert.ok(Math.abs(reach(w, a, 1.2) - 0.1) < 0.02, `post ${reach(w, a, 1.2)}`); const low = reach(w, a, 0.1); assert.ok(low > 1.1 && low < 1.25, `ring ${low}`); } w.remove(t); assert.equal([...w.byCollider.values()].includes(t), false); w.run(0.2); assert.equal(reach(w, 0, 1.2), null); w.physics.free();
  const fly = shot => { const { w } = door(shot), o = w.add('ice_bucket', at(0.55, 1.1, -3), { room: 'box' }); o.body.setLinvel(at(0, 1.5, 9), true); let past = -9; for (let i = 0; i < 90; i++) { w.step(); past = Math.max(past, o.pos.z); } w.physics.free(); return past; }; assert.ok(fly('panes') > 1.5, `${fly('panes')}`); assert.ok(fly(null) < 0, `${fly(null)}`);
});
test('whoever stands between something heavy that tips over and what stops it is knocked down, not killed', () => {
  for (const [type, stop, far] of [['revolving_buffet', 'banquet_table', 2.8], ['wardrobe', 'billiard_table', 2.4]]) for (const x of [-0.3, 0, 0.4]) { const w = box(), t = w.add(type, at(0, 0, 0), { room: 'box' }), o = w.add(stop, at(0, 0, far), { room: 'box' }), p = new Person(w, { name: 'Test', at: at(x, 0, t.half.z + 0.52), traits: {} }); p.wander = false; p.freeze = 99; w.people.push(p); w.run(0.3); w.topple(t, at(0, 0, 1), w.emit('shot')); w.run(4); assert.ok(t.up > 0.2 && t.up < 0.9, `${type} does not lean on the ${o.type}: ${t.up}`); assert.ok(w.events.some(e => e.kind === 'hurt' && e.who === p), `${type} at ${x}: nothing happened`); assert.ok(!p.dead, `${type}: ${p.dead?.how}`); w.physics.free(); }
});

const goesOver = (heavy, prop, x, z, yaw = 0) => { const w = lab(), t = w.add(heavy, at(0, 0, 0)), o = w.add(prop, at(x, 0, z), { yaw }); w.run(0.3); w.topple(t, at(0, 0, -1), w.emit('shot')); let fast = 0; for (let i = 0; i < 240; i++) { w.step(); if (!o.gone) fast = Math.max(fast, Math.hypot(...Object.values(o.body.linvel()))); } return { w, t, o, fast }; };
test('something light does not stop something heavy that tips onto it: it is thrown aside or crushed', () => {
  const wrong = []; for (const [heavy, off] of [['revolving_buffet', 0.95], ['wardrobe', 0.3]]) for (const prop of ['dining_chair', 'rope_barrier', 'cello', 'library_ladder', 'telescope', 'music_stand', 'bar_stool', 'floor_candle']) for (const x of [-0.76, 0]) for (const z of [0.35, 0.95]) {
    const { w, t, o, fast } = goesOver(heavy, prop, x, -off - z, 0.5); if (t.up > 0.35) wrong.push(`${heavy} rests on a ${prop} at ${x}, ${z}: ${t.up.toFixed(2)}`); if (fast > 9) wrong.push(`${prop} shoots away at ${fast.toFixed(1)} m/s`); if (lowest(o) < -0.1) wrong.push(`${prop} sinks into the floor`); w.physics.free();
  } assert.deepEqual(wrong, []);
});

test('something heavy that comes to rest on something light presses it flat, whichever way it fell', () => {
  const wrong = []; for (const [heavy, prop] of [['speaker_stack', 'cello'], ['speaker_stack', 'telescope'], ['fortune_teller', 'telescope'], ['suit_of_armour', 'telescope'], ['grandfather_clock', 'cello']]) for (const d of [at(1, 0, 0), at(0, 0, -1)]) for (const gap of [0.15, 0.45]) {
    const w = lab(), t = w.add(heavy, at(0, 0, 0)), o = w.add(prop, at(0, 0, 0)), k = l => Math.abs(d.x) * l.x + Math.abs(d.z) * l.z, far = k(t.half) + k(o.half) + gap; o.body.setTranslation({ x: d.x * far + 0.1 * d.z, y: o.pos.y, z: d.z * far + 0.1 * d.x }, true); w.run(0.3); w.topple(t, d, w.emit('shot')); w.run(5); if (t.up > 0.25) wrong.push(`${heavy} on ${prop}, ${gap} ${d.x ? 'x' : 'z'}: ${t.up.toFixed(2)}`); w.physics.free();
  } assert.deepEqual(wrong, []);
});

test('something heavy still stops what tips onto it, and a stone is not crushed', () => {
  for (const [heavy, prop, z] of [['revolving_buffet', 'banquet_table', 2.2], ['wardrobe', 'billiard_table', 1.9]]) { const { w, t, o } = goesOver(heavy, prop, 0, -z); assert.ok(t.up > 0.4, `${heavy} on ${prop}: ${t.up.toFixed(2)}`); assert.ok(!o.flat); w.physics.free(); }
  const { w, o } = goesOver('wardrobe', 'curling_stone', 0, -1); assert.ok(!o.flat); w.physics.free();
});

const drop = (type, prop, from) => { const w = lab(), o = w.add(prop, at(0, 0, 0)), t = w.add(type, at(0, from, 0)); w.release(t, w.emit('shot')); w.run(3); return { w, low: t.pos.y, o, t }; };
test('something heavy that falls on something light goes on down, and something light that falls crushes nothing', () => {
  const c = drop('chandelier', 'dining_chair', 5); assert.ok(c.o.flat, 'the chair stands'); assert.ok(c.o.half.y < 0.12, `${c.o.half.y}`); assert.ok(c.low < 1.3, `lies at ${c.low.toFixed(2)} m`); const s = drop('string_lights', 'dining_chair', 4); assert.ok(!s.o.flat);
});

test('nobody sits down on a chair that is crushed, and a cage with an animal in it is not crushed', () => {
  const { w, o } = drop('chandelier', 'dining_chair', 5), p = who(w, 3, 0); assert.ok(o.flat); assert.ok(!p.goUse(o, 'sit')); w.physics.free(); const c = drop('chandelier', 'parrot_cage', 5); assert.ok(!c.o.flat); c.w.physics.free();
});

test('the ring of something heavy reaches past a light thing in its way, but not past a heavy or fixed one', () => {
  const reaches = prop => { const w = lab(), t = w.add('wardrobe', at(0, 0, 0)), o = prop && w.add(prop, at(0, 0, prop === 'banquet_table' ? 1.2 : 0.8)); if (prop === 'dining_table') o.fixed = true; w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.tips && d.part); w.physics.free(); return d ? d.spot.z + Math.abs(d.span?.z ?? 0) + d.r : 0; }, free = reaches(null);
  assert.ok(free > 1.5, `${free}`); for (const prop of ['dining_chair', 'rope_barrier', 'cello']) assert.ok(Math.abs(reaches(prop) - free) < 0.1, `${prop} ${reaches(prop)}`); assert.ok(reaches('banquet_table') < free - 0.3, `${reaches('banquet_table')}`);
});
