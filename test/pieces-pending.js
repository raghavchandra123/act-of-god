import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { World, DT, rng } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { THINGS } from '../src/sim/things.js';
import { MATERIALS } from '../src/sim/materials.js';
import { ROOMS } from '../src/sim/hotel.js';
import { loadModels, Props } from '../src/world/props.js';
import { Effects } from '../src/world/effects.js';
import { MAX, Pieces, Form, shells, items, spines, rung, leaf, lid, cut, slice, parcels, crumble, bite, fate, fine, flatten, relief, hull, extent, join } from '../src/world/pieces.js';

globalThis.fetch = async path => new Response(readFileSync(`public${path}`)); const models = await loadModels(), forms = new Map(), form = type => { if (!forms.has(type)) forms.set(type, new Form(models.things[type])); return forms.get(type); };
const mesh = shapes => { const P = [], N = [], S = [], T = []; for (const [g, surface = 0, part = 0] of shapes) { const n = P.length / 3, a = g.attributes; P.push(...a.position.array); for (let i = 0; i < a.position.count; i++) { N.push(...[0, 1, 2].map(k => Math.round(a.normal.array[i * 3 + k] * 127)), 0); S.push(surface, part, 200, 0); } T.push(...[...g.index.array].map(i => i + n)); } return { P: Float32Array.from(P), N: Int8Array.from(N), S: Uint8Array.from(S), T: Uint32Array.from(T) }; };
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), volume = l => { let v = 0; for (let t = 0; t < l.T.length; t += 3) { const [a, b, c] = [0, 1, 2].map(j => l.T[t + j] * 3), P = l.P; v += (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6; } return v; };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? 'value'} ${a}, wanted ${b}`), only = list => { assert.equal(list.length, 1); return list[0]; };

const surfaces = made => { const coat = () => { const m = { dispose() { m.freed = true; } }; made.push(m); return m; }; return { state: () => ({ uHide: { value: 0 }, uGlow: { value: new THREE.Vector2(1, 0) }, uChar: { value: 0 }, uWet: { value: 0 }, uSeed: { value: 0 } }), solid: coat, glass: coat }; };
function scene(seed = 1, draw = true) {
  const world = new World({ seed }), made = [], bits = [], groups = ROOMS.map(() => new THREE.Group()); world.addRoom({ id: 'library', min: { x: -6, y: 0, z: -5 }, max: { x: 6, y: 6, z: 5 } }); if (!draw) return { world };
  const props = new Props(models, surfaces(made), groups), stage = { models, surfaces: props.surfaces, groups, props, effects: { shatter: (...a) => bits.push(a) } }, pieces = new Pieces(stage, rng(7)), s = { world, props, stage, pieces, groups, made, bits };
  s.add = (type, at = { x: 0, z: 0 }, more) => { const t = world.add(type, { y: 0, ...at }, more); props.add(t); return t; }; s.open = () => { world.step(); pieces.open(world); world.listeners.push(e => pieces.hear(e, e.thing && props.views.get(e.thing.id))); }; s.run = seconds => { for (let i = Math.round(seconds / DT); i > 0; i--) { world.step(); props.update(world, world.time); pieces.update(DT); } };
  s.ready = () => { for (let i = 0; i < 600 && pieces.work.length; i++) pieces.update(1e-6); assert.equal(pieces.work.length, 0, 'still cutting after 600 frames'); };
  s.hidden = (t, part) => props.views.get(t.id).hidden.has(props.views.get(t.id).parts.indexOf(part)); s.guest = at => { const p = new Person(world, { name: 'Guest', at: { y: 0, ...at } }); p.wander = false; world.people.push(p); return p; }; return s;
}

test('a part falls apart into the bodies it was modelled from, and other parts stay out of it', () => {
  const src = mesh([[box(1, 1, 1)], [box(0.5, 0.5, 0.5, 3)], [box(1, 1, 1, 9), 0, 1]]), got = shells(src, 0); assert.equal(got.length, 2); near(volume(join(got)), 1.125, 1e-4); assert.equal(only(shells(src, 1)).T.length, 36);
});

test('boards, pages and gilding make one book, and books side by side stay separate', () => {
  const book = x => [[box(0.004, 0.22, 0.16, x - 0.016)], [box(0.004, 0.22, 0.16, x + 0.016)], [box(0.028, 0.21, 0.15, x), 1], [box(0.037, 0.22, 0.004, x, 0, 0.077)], [box(0.0374, 0.006, 0.001, x, 0.05, 0.0795), 2]], src = mesh([0, 1, 2, 3].flatMap(i => book(i * 0.0385))), got = items(shells(src, 0)); assert.equal(got.length, 4); for (const b of got) { assert.equal(b.T.length, 180); assert.ok(extent(b)[0] < 0.04); }
  const stack = items(shells(mesh([0, 1, 2].map(i => [box(0.1, 0.02, 0.1, 0, i * 0.02 + i * 1e-3)])), 0)); assert.equal(stack.length, 3);
});

test('crossed swords come apart as two swords, a ladder loses the rung that was hit', () => {
  const sword = a => [[box(0.03, 0.9, 0.004).rotateZ(a)], [box(0.16, 0.02, 0.02).translate(0, -0.3, 0).rotateZ(a)], [box(0.03, 0.12, 0.03).translate(0, -0.37, 0).rotateZ(a)]], two = spines(shells(mesh([...sword(0.7), ...sword(-0.7)]), 0)); assert.equal(two.length, 2); assert.ok(two.every(s => s.T.length === 108)); assert.equal(spines(shells(mesh([[box(0.3, 0.3, 0.02)], [box(0.02, 0.6, 0.02)]]), 0)).length, 1);
  const ladder = shells(mesh([[box(0.04, 3, 0.04, -0.2, 1.5)], [box(0.04, 3, 0.04, 0.2, 1.5)], ...[0.5, 1, 1.5, 2].map(y => [box(0.4, 0.03, 0.03, 0, y)])]), 0), { gone, left } = rung(ladder, [0.05, 1.1, 0]); near(only(gone).lo[1], 0.985, 1e-4); assert.equal(left.length, 5); assert.equal(rung([ladder[0]], [0, 0, 0]), null);
});

test('only the door of a cabinet swings, and a press closes on what is under it', () => {
  const real = (type, part, fn) => { const f = form(type), k = models.things[type].parts.indexOf(part); return { ...fn(f.shells(k), f.parts[k].size), own: f.parts[k] }; }, thick = list => extent(join(list))[2];
  for (const [type, part, door] of [['minibar', 'door', true], ['safe', 'dial', true], ['dumbwaiter', 'hatch', false], ['dishwasher', 'door', false], ['laundry_chute', 'flap', false]]) { const got = real(type, part, leaf); assert.equal(got.door, door, type); assert.ok(thick(got.gone) < 0.24, `${type} ${thick(got.gone)}`); assert.ok(got.gone.length > 1, type); }
  assert.ok(real('minibar', 'door', leaf).left.length > 8); assert.equal(leaf(shells(mesh([[box(1, 1, 1)]]), 0), [1, 1, 1]), null); const press = real('steam_press', 'hinge', lid), bed = real('sun_bed', 'hinge', lid); assert.ok(press.angle > 0.3 && press.angle < 0.9, `press ${press.angle}`); assert.ok(bed.angle > 0.08 && bed.angle < 0.7, `bed ${bed.angle}`); assert.ok(press.left.length > 5 && bed.left.length > 5);
});

test('the real shelves, tables and boards come apart into a believable number of things', () => {
  const count = (type, part) => form(type).items(models.things[type].parts.indexOf(part)).length, between = (type, part, a, b) => { const n = count(type, part); assert.ok(n >= a && n <= b, `${type} ${part}: ${n}`); };
  between('billiard_table', 'balls', 16, 22); between('chess_set', 'pieces', 20, 34); between('bookcase', 'books', 60, 200); between('hot_stones', 'stones', 10, 20); const blades = (type, part) => form(type).blades(models.things[type].parts.indexOf(part), false).length; assert.equal(blades('crossed_swords', 'blades'), 2); assert.equal(blades('dartboard', 'darts'), 3); assert.equal(blades('halberd', 'blade'), 1); assert.equal(blades('ceiling_fan', 'blades'), 5);
});

test('a cut leaves two closed halves with the inside showing', () => {
  for (const g of [box(1, 1, 1), new THREE.SphereGeometry(0.5, 16, 12)]) { const l = only(shells(mesh([[g]]), 0)), [low, high] = cut(l, [0.6, 0.8, 0], 0.1, 5), all = volume(l); near(volume(low) + volume(high), all, 1e-3, 'both halves'); assert.ok(volume(low) > volume(high) && volume(high) > all * 0.1); assert.ok([low, high].every(h => h.S.some((s, i) => i % 4 === 0 && s === 5))); }
  const l = only(shells(mesh([[box(1, 1, 1)]]), 0)); assert.deepEqual(cut(l, [0, 1, 0], 2), [l, null]); assert.deepEqual(cut(l, [0, 1, 0], -2), [null, l]);
});

test('a rope is cut into lengths, a pudding into crumbs, and a cake loses only a slice', () => {
  const rope = only(shells(mesh([[box(0.03, 2, 0.03)]]), 0)), bits = slice(rope, 3); assert.equal(bits.length, 3); for (const b of bits) near(extent(b)[1], 2 / 3, 1e-3); const roast = only(shells(mesh([[new THREE.SphereGeometry(0.15, 12, 10)]]), 0)), crumbs = crumble(roast, 8, 0, rng(3)); assert.equal(crumbs.length, 8); near(crumbs.reduce((s, c) => s + volume(c), 0), volume(roast), 1e-4);
  const tiers = shells(mesh([[new THREE.CylinderGeometry(0.4, 0.4, 0.3, 24)], [new THREE.CylinderGeometry(0.25, 0.25, 0.3, 24).translate(0, 0.31, 0)]]), 0), { gone, left } = bite(tiers, [0, 0.05, 0.4], 0.16, 0, rng(3)), all = volume(join(tiers)); near(volume(join(gone)) + volume(join(left)), all, 1e-3, 'cake'); assert.ok(volume(join(gone)) > all * 0.01 && volume(join(gone)) < all * 0.25);
});

test('what happens to a part depends on its job, its material and its size', () => {
  const at = (type, name) => { const p = THINGS[type].parts.find(p => p.name === name); return fate(p, THINGS[type], form(type).parts[models.things[type].parts.indexOf(name)]); };
  for (const [type, part, want] of [['roof_snow', 'cornice', 'stay'], ['roof_snow', 'snow guard', 'fly'], ['snowman', 'body', 'stay'], ['snowman', 'head', 'fly'], ['suit_of_armour', 'helmet', 'fly'], ['bookcase', 'books', 'spill'], ['dinner_plate', 'meal', 'burst'], ['wedding_cake', 'tiers', 'bite'], ['dishwasher', 'door', 'swing'], ['minibar', 'door', 'swing'], ['ladder', 'rung', 'rung'], ['balcony_railing', 'left bolt', 'fly'], ['knife_block', 'block', 'stay'], ['flagpole', 'base bolt', 'stay'], ['champagne_tower', 'bottom glass', 'gone'], ['ice_sculpture', 'base', 'stay'], ['steam_press', 'hinge', 'shut'], ['hot_tub', 'cover hinge', 'fly'], ['whisky_cask', 'chock', 'fly'], ['sauna_door', 'handle', 'bite'], ['bay_window', 'latch', 'bite'], ['revolving_door', 'bearing', 'spin'], ['gas_hob', 'gas pipe', 'bite'], ['plunge_pool', 'drain grate', 'fly'], ['wall_menu', 'slate', 'bite'], ['telephone', 'handset', 'fly']]) assert.equal(at(type, part), want, `${type} ${part}`);
  for (const [type, d] of Object.entries(THINGS)) for (const p of d.parts) { const own = form(type).parts[models.things[type].parts.indexOf(p.name)]; assert.ok(own, `${type} ${p.name} has a shape`); const f = fate(p, d, own); if (['blade', 'loose', 'scatter', 'dish', 'cable', 'grip', 'latch'].includes(p.role)) assert.notEqual(f, 'stay', `${type} ${p.name}`); if (p.role === 'support' && MATERIALS[p.material].becomes && own.bulk >= 0.5) assert.equal(f, 'stay', `${type} ${p.name}`); if (p.role === 'body') assert.ok(f === 'stay' || MATERIALS[p.material].shards, `${type} ${p.name}`); }
});

test('furniture is felt as it looks: high on top, floor beside it, and lower where a part has gone', () => {
  const src = mesh([[box(2, 0.1, 1, 0, 0.75)], [box(0.1, 0.7, 0.1, 0, 0.35)], [box(0.4, 0.3, 0.4, 0.5, 0.95), 0, 1]]), all = relief(src, 0), less = relief(src, 2); near(all.top(0.5, 0), 1.1, 1e-4); near(less.top(0.5, 0), 0.8, 1e-4); near(all.top(-0.6, 0.2), 0.8, 1e-4); near(all.top(-1.04, 0), 0, 1e-4); assert.ok(all.H.length === (all.nx + 1) * (all.nz + 1));
});

test('balls roll and books lie flat', () => { assert.ok(hull(only(shells(mesh([[new THREE.SphereGeometry(0.03, 12, 10)]]), 0))).round); assert.ok(!hull(only(shells(mesh([[box(0.1, 0.1, 0.1)]]), 0))).round); assert.ok(hull(only(shells(mesh([[box(0.2, 0.001, 0.1)]]), 0))).desc.shape.halfExtents.y >= 0.005); });

test('a shot helmet leaves the armour from where it sat, flies on with the bullet and comes to rest', () => {
  const s = scene(), t = s.add('suit_of_armour'); s.open(); const k = models.things.suit_of_armour.parts.indexOf('helmet'), own = form('suit_of_armour').parts[k], view = s.props.views.get(t.id), sat = new THREE.Vector3(...[0, 1, 2].map(a => (own.lo[a] + own.hi[a]) / 2)).applyMatrix4(view.mesh.matrixWorld);
  s.world.shoot(t, 'helmet', { x: 0.3, y: 0, z: -1 }); s.ready(); assert.ok(s.hidden(t, 'helmet')); const p = s.pieces.loose[0]; assert.ok(p.mesh.position.distanceTo(sat) < 0.12, 'starts in place'); s.run(0.25); assert.ok(p.pos.z < sat.z - 0.2, 'goes the way of the bullet'); s.run(6); assert.ok(p.still, 'has come to rest'); assert.ok(p.pos.y > 0 && p.pos.y < 1.2); const n = s.pieces.ticks; s.run(1); assert.equal(s.pieces.ticks, n, 'no work at rest'); s.pieces.close();
});

test('a blade is seen to fly to the person it hurts, and drops at their feet', () => {
  const s = scene(), t = s.add('halberd'), g = s.guest({ x: 0, z: -3 }); s.open(); s.world.shoot(t, 'blade', { x: 0, y: 0, z: -1 }); s.ready(); const e = s.world.events.find(e => e.kind === 'blade_flies'); assert.equal(e.flew?.who, g); let close = 9; for (let i = 0; i < 50; i++) { s.run(DT); const p = s.pieces.loose[0]; close = Math.min(close, Math.hypot(p.pos.x - e.flew.to.x, p.pos.y - e.flew.to.y, p.pos.z - e.flew.to.z)); } assert.ok(close < 0.4, `passed ${close} m away`); s.run(6); const p = s.pieces.loose[0]; assert.ok(p.still && Math.hypot(p.pos.x - g.pos.x, p.pos.z - g.pos.z) < 1.6, 'near the guest'); s.pieces.close();
});

test('scattered things lie over the floor the rules call slippery', () => {
  for (const [type, part, least] of [['billiard_table', 'balls', 12], ['bookcase', 'books', 20], ['chess_set', 'pieces', 15], ['hot_stones', 'stones', 8]]) {
    const s = scene(), t = s.add(type, type === 'bookcase' ? { x: 0, z: -4.7 } : { x: 0, z: 0 }); s.open(); s.world.shoot(t, part); s.run(8); const far = s.pieces.loose.map(p => Math.hypot(p.pos.x - t.pos.x, p.pos.z - t.pos.z)); assert.ok(far.length >= least && far.length <= MAX, `${type} ${far.length}`); assert.ok(far.filter(d => d < t.scattered.r + 1).length >= far.length * 0.85, `${type} ${far.map(d => d.toFixed(1))}`); assert.ok(far.filter(d => d > 0.4).length >= far.length * 0.5, `${type} spreads`);
    for (const p of s.pieces.loose) assert.ok(p.pos.y > -0.02 && Math.abs(p.pos.x) < 6 && Math.abs(p.pos.z) < 5, `${type} left the room`); assert.ok(s.pieces.loose.filter(p => p.pos.y < 0.4).length >= far.length * 0.5, `${type} reaches the floor`); s.pieces.close();
  }
});

test('a small dish bursts off its plate in its own colour and a wedding cake loses a piece', () => {
  const s = scene(), plate = s.add('dinner_plate', { x: -2, z: 0 }), cake = s.add('wedding_cake', { x: 2, z: 0 }); s.open(); s.world.shoot(plate, 'meal'); s.ready(); assert.ok(s.hidden(plate, 'meal')); assert.ok(s.bits.length && s.bits[0][2].length === 3); assert.equal(s.props.views.get(plate.id).mesh.children.length, 0); s.world.shoot(cake, 'tiers', { x: 0, y: 0, z: -1 }, null, { ...cake.pos, z: cake.pos.z + cake.half.z }); s.ready(); const rest = s.props.views.get(cake.id).mesh.children; assert.ok(rest.length && rest.reduce((n, m) => n + m.geometry.index.count, 0) > 300); s.run(4); assert.ok(s.pieces.loose.length >= 4); s.pieces.close(); assert.equal(s.props.views.get(cake.id).mesh.children.length, 0);
});

test('a piece that has lain about for a while still falls when what it lay on goes', () => { const s = scene(), t = s.add('suit_of_armour'); s.open(); s.world.shoot(t, 'helmet'); s.run(14); const p = s.pieces.loose[0]; assert.ok(p.still); p.body.setTranslation({ x: p.pos.x, y: 2, z: p.pos.z }, true); s.pieces.wake(p); s.run(3); assert.ok(p.still && p.pos.y < 1, `hangs at ${p.pos.y}`); s.pieces.close(); });

test('a slab of roof snow slides off whole', () => { const s = scene(), t = s.add('roof_snow', { x: 0, y: 2.5, z: 0 }); s.open(); s.world.shoot(t, 'cornice'); s.run(1); assert.ok(!s.hidden(t, 'cornice')); s.pieces.close(); });

test('a shot door swings open and stays on its hinges', () => { const s = scene(), t = s.add('dishwasher'); s.open(); s.world.shoot(t, 'door'); const door = s.pieces.doors[0].mesh; s.run(3); assert.ok(2 * Math.acos(Math.min(1, Math.abs(door.quaternion.w))) > 1.3); const was = door.quaternion.clone(); s.run(1); assert.ok(was.equals(door.quaternion)); s.pieces.close(); });

const panel = (type, part) => { const f = form(type), k = models.things[type].parts.indexOf(part), l = join(leaf(f.shells(k), f.parts[k].size).gone); return new THREE.Vector3(...[0, 1, 2].map(a => (l.lo[a] + l.hi[a]) / 2)); };
test('an open cabinet can be shot through, and its door is hit where it now hangs', () => {
  const s = scene(), t = s.add('minibar'); s.open(); const v = s.props.views.get(t.id), k = v.parts.indexOf('door'), ray = new THREE.Raycaster(), look = (x, y, z, way) => { s.groups.forEach(g => g.updateMatrixWorld()); ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(...way)); return s.props.pick(ray); }, mid = panel('minibar', 'door').applyMatrix4(v.mesh.matrixWorld);
  const shut = look(mid.x, mid.y, 3, [0, 0, -1]); assert.equal(shut.part, 'door'); s.world.shoot(t, 'door'); s.run(3); const open = look(mid.x, mid.y, 3, [0, 0, -1]); assert.equal(open?.part, 'miniatures', 'what is inside can be hit'); const leaf = v.kept.get(k)[0], c = new THREE.Box3().setFromObject(leaf).getCenter(new THREE.Vector3()), down = look(c.x, 3, c.z, [0, -1, 0]), side = look(c.x + 3, c.y, c.z, [-1, 0, 0]); assert.ok([down, side].some(h => h?.part === 'door' && h.view === v), 'the door where it hangs'); s.pieces.close(); assert.equal(v.kept.size, 0);
});

test('a bullet mark swings along with the door it is on, and none hangs where a slice of cake was', () => {
  const s = scene(), t = s.add('dishwasher', { x: -2, z: 0 }), c = s.add('wedding_cake', { x: 2, z: 0 }); s.open(); const set = new Map(), fx = Object.assign(Object.create(Effects.prototype), { models, known: new Map(), marks: [], holeN: -1, scars: { set() {} }, holeMesh: { count: 0, instanceMatrix: {}, setMatrixAt: (i, m) => set.set(i, m.clone()) }, glass: { gone: () => false } }), shot = (thing, part) => { const v = s.props.views.get(thing.id), y = part === 'door' ? panel(thing.type, part).applyMatrix4(v.mesh.matrixWorld).y : thing.pos.y, ray = new THREE.Raycaster(new THREE.Vector3(thing.pos.x, y, 4), new THREE.Vector3(0, 0, -1)); s.groups.forEach(g => g.updateMatrixWorld()); const h = s.props.pick(ray); assert.equal(h.part, part); s.world.shoot(thing, part, { x: 0, y: 0, z: -1 }, null, h.point); fx.hole(h.point, h.normal, false, v, part); return h; };
  const h = shot(t, 'door'), at = () => new THREE.Vector3().setFromMatrixPosition(set.get(0)); assert.equal(fx.marks.length, 1); s.world.step(); s.props.update(s.world, 0); s.pieces.update(DT); fx.stick(); const first = at(); assert.ok(first.distanceTo(h.point) < 0.1); for (let i = 0; i < 180; i++) { s.world.step(); s.props.update(s.world, 0); s.pieces.update(DT); fx.stick(); } const leaf = s.props.views.get(t.id).kept.get(models.things.dishwasher.parts.indexOf('door'))[0], gap = leaf.geometry.boundsTree.closestPointToPoint(at().applyMatrix4(leaf.matrixWorld.clone().invert())).distance; assert.ok(at().distanceTo(first) > 0.15, 'moved'); assert.ok(gap < 0.02, `${gap} m off the door`);
  shot(c, 'tiers'); s.ready(); fx.stick(); assert.equal(fx.marks.filter(Boolean).length, 1, 'no mark in the air'); s.pieces.close();
});

test('cutting takes a little of each frame, and nothing is gone before its pieces are there', () => {
  const s = scene(), t = s.add('wedding_cake'), now = performance.now; s.open(); s.run(0.1); let clock = 0; performance.now = () => (clock += 1); try {
    s.world.shoot(t, 'tiers', { x: 0, y: 0, z: -1 }, null, { ...t.pos, z: t.pos.z + t.half.z }); s.pieces.update(1e-6); assert.ok(!s.hidden(t, 'tiers') && !s.pieces.loose.length, 'whole until ready'); let frames = 1; while (s.pieces.work.length && frames < 600) { s.pieces.update(1e-6); frames++; } assert.ok(frames > 3 && frames < 600, `${frames} frames`); } finally { performance.now = now; } assert.ok(s.hidden(t, 'tiers') && s.pieces.loose.length); s.pieces.close();
});

test('a repair or the end of the contract stops a break that is still being cut', () => {
  const s = scene(), t = s.add('wedding_cake'), now = performance.now; s.open(); let clock = 0; performance.now = () => (clock += 1); try { const at = { ...t.pos, z: t.pos.z + t.half.z }; s.world.shoot(t, 'tiers', { x: 0, y: 0, z: -1 }, null, at); s.pieces.update(1e-6); t.parts.tiers.broken = false; s.world.emit('repaired', { thing: t }); assert.equal(s.pieces.work.length, 0); s.world.shoot(t, 'tiers', { x: 0, y: 0, z: -1 }, null, at); assert.equal(s.pieces.work.length, 1); s.pieces.close(); assert.equal(s.pieces.work.length, 0); s.pieces.update(DT); } finally { performance.now = now; } assert.ok(!s.hidden(t, 'tiers'));
});

test('big shapes are drawn in parcels that together are the whole', () => { const big = shells(mesh([[new THREE.SphereGeometry(1, 80, 60)]]), 0)[0], small = shells(mesh([[box(0.1, 0.1, 0.1, 3)], [box(0.1, 0.1, 0.1, 4)]]), 0), got = [...parcels([big, ...small], 2500)]; assert.ok(got.every(l => l.T.length <= 7500)); assert.equal(got.reduce((n, l) => n + l.T.length, 0), [big, ...small].reduce((n, l) => n + l.T.length, 0)); near(got.reduce((v, l) => v + volume(l), 0), [big, ...small].reduce((v, l) => v + volume(l), 0), 1e-4); });

test('shapes are prepared behind the loading screen, once', async () => {
  const s = scene(), told = [], defs = Object.fromEntries(['stage_curtain', 'bookcase', 'minibar'].map(k => [k, THINGS[k]])); await s.pieces.warm(defs, k => told.push(k)); assert.ok(told.length); const own = s.pieces.forms.get('stage_curtain'), cloth = own.cloth(own.parts.findIndex(p => p?.name === 'cloth')); assert.ok(cloth.seat.boundsTree, 'the curtain can lie down at once'); const was = [...own.memo.keys()].length; own.ready(THINGS.stage_curtain); assert.equal([...own.memo.keys()].length, was);
});

test('repairing something puts the part back and clears its pieces away', () => {
  const s = scene(), t = s.add('suit_of_armour'); s.open(); s.world.shoot(t, 'helmet'); s.run(1); assert.equal(s.pieces.loose.length, 1); t.parts.helmet.broken = false; s.world.emit('repaired', { thing: t }); assert.equal(s.pieces.loose.length, 0); assert.ok(!s.hidden(t, 'helmet')); s.world.shoot(t, 'helmet'); s.run(0.5); assert.equal(s.pieces.loose.length, 1, 'and it can come off again'); s.pieces.close();
});

test('never more than sixty loose pieces, and the small old ones go first', () => {
  const s = scene(), all = ['bookcase', 'billiard_table', 'chess_set', 'hot_stones'].map((type, i) => s.add(type, { x: -4 + i * 2.6, z: i ? 0 : -4.7 })), helmet = s.add('suit_of_armour', { x: 5, z: 4 }); s.open(); s.world.shoot(helmet, 'helmet'); s.run(1); for (const t of all) { s.world.shoot(t, Object.values(t.parts).find(p => p.role === 'scatter').name); s.run(1); assert.ok(s.pieces.loose.length <= MAX, `${s.pieces.loose.length}`); } assert.ok(s.pieces.loose.some(p => p.thing === helmet), 'the helmet is still there'); s.pieces.close();
});

test('a loose piece is stopped by a window until the window breaks', () => {
  const s = scene(), kitchen = s.world.addRoom({ id: 'kitchen', min: { x: -30, y: 0, z: -12 }, max: { x: -18, y: 4.4, z: 0 } }); s.world.addRoom({ id: 'terrace', min: { x: -40, y: 0, z: 0 }, max: { x: 34, y: 18, z: 16 }, outdoors: true }); const t = s.add('suit_of_armour', { x: -21.8, z: -1.6 }, { room: 'kitchen' }); s.open(); s.world.shoot(t, 'helmet'); s.ready(); const p = s.pieces.loose[0], pane = s.world.panes.find(q => q.room === kitchen && -21.8 > q.x0 && -21.8 < q.x1), toss = () => { p.body.setTranslation({ x: -21.8, y: 1.6, z: -1 }, true); s.pieces.wake(p); s.pieces.free(p); p.body.setLinvel({ x: 0, y: 1, z: 6 }, true); s.run(3); return p.pos.z; }; assert.ok(pane); assert.ok(toss() < 0, 'stopped'); s.world.emit('pane_breaks', { at: { x: -21.8, y: 1.6, z: 0 }, pane: pane.index, dir: 1 }); assert.ok(toss() > 0.3, 'flies out'); s.pieces.close();
});

test('loose pieces never change what happens in the hotel', () => {
  const play = draw => { const s = scene(11, draw), list = [['bookcase', { x: 0, z: -4.7 }], ['suit_of_armour', { x: 2, z: 0 }], ['billiard_table', { x: -3, z: 1 }], ['chandelier', { x: 0, y: 2.4, z: 2 }]].map(([type, at]) => (draw ? s.add(type, at) : s.world.add(type, { y: 0, ...at }))); draw ? s.open() : s.world.step(); s.world.shoot(list[0], 'books'); s.world.shoot(list[1], 'helmet'); s.world.shoot(list[2], 'balls'); s.world.shoot(list[3], 'chain'); draw ? s.run(3) : s.world.run(3); return JSON.stringify([s.world.events.map(e => [e.id, e.kind, e.at]), [...s.world.things.values()].map(t => t.pos), s.world.random()]); };
  assert.equal(play(true), play(false));
});

test('closing the contract gives everything back', () => {
  const s = scene(), t = s.add('bookcase', { x: 0, z: -4.7 }), c = s.add('wedding_cake'); s.open(); const before = s.made.length; s.world.shoot(t, 'books'); s.world.shoot(c, 'tiers'); s.run(1); let freed = 0; const shapes = new Set(s.pieces.loose.map(p => p.mesh.geometry)); for (const g of shapes) g.addEventListener('dispose', () => freed++); s.pieces.close(); assert.equal(freed, shapes.size); assert.ok(s.made.length > before && s.made.slice(before).every(m => m.freed)); assert.equal(s.pieces.loose.length, 0); assert.equal(s.pieces.yard, null); assert.equal(s.groups.reduce((n, g) => n + g.children.length, 0), 2);
});

test('a contract that opens with something already broken shows it gone, without a second bang', () => { const s = scene(), t = s.add('suit_of_armour'); s.world.shoot(t, 'helmet'); s.world.run(1); s.open(); assert.ok(s.hidden(t, 'helmet')); s.run(0.2); assert.equal(s.pieces.loose.length, 0); s.pieces.close(); });

test('a shot swivel is seen to turn, clamped or not', () => {
  for (const [type, part] of [['spotlight', 'swivel'], ['security_camera', 'swivel'], ['telescope', 'swivel'], ['confetti_cannon', 'swivel'], ['snow_cannon', 'swivel'], ['fireworks_crate', 'wedge']]) { const s = scene(), t = s.add(type, { x: 0, y: { ceiling: 6 - THINGS[type].size[1], wall: 1.5 }[THINGS[type].mount] ?? 0, z: 0 }); s.open(); s.run(1); const mesh = s.props.views.get(t.id).mesh, was = mesh.quaternion.clone(); s.world.shoot(t, part, { x: 0.3, y: 0, z: -1 }); s.run(1.5); assert.ok(was.angleTo(mesh.quaternion) > 0.3, `${type} ${was.angleTo(mesh.quaternion).toFixed(2)}`); s.pieces.close(); }
});

test('cloth gets fine enough to bend without tearing', () => {
  const src = shells(mesh([[box(0.1, 4.4, 0.02)], [box(0.5, 0.2, 0.02, 1, 0, 0)]]), 0); for (const l of src) { const m = fine(l, 0.3), at = i => [0, 1, 2].map(a => m.P[i * 3 + a]), gaps = new Map(); near(volume(m), volume(l), 1e-6); for (let t = 0; t < m.T.length; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const p = at(m.T[t + i]), q = at(m.T[t + j]); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= 0.3 + 1e-6); const [a, b] = [p, q].map(v => v.map(x => x.toFixed(4)).join()), way = a < b ? 1 : -1, key = a < b ? `${a}|${b}` : `${b}|${a}`; gaps.set(key, (gaps.get(key) ?? 0) + way); } assert.ok([...gaps.values()].every(v => v === 0), 'closed'); }
});

test('a fallen curtain rises over the person beneath it and lies down again', () => {
  for (const type of ['stage_curtain', 'long_curtains']) {
    const s = scene(), t = s.add(type, { x: 0, y: 6 - THINGS[type].size[1], z: 0 }); s.open(); s.world.release(t, null, 'fall'); s.run(5); const v = s.props.views.get(t.id), spot = { x: t.pos.x, z: t.pos.z }; s.groups.forEach(g => g.updateMatrixWorld()); const n = s.pieces.cloths.length; s.world.emit('covered', { thing: t }); s.world.emit('covered', { thing: t }); assert.equal(s.pieces.cloths.length, n + 1); const { mesh, rest } = s.pieces.cloths[0], lying = mesh.geometry.attributes.position.array.slice(); s.run(0.2); assert.deepEqual(mesh.geometry.attributes.position.array, lying, 'still while nobody moves');
    const ball = { ...spot, y: 0.3, r: 0.16 }, points = () => { s.groups.forEach(g => g.updateMatrixWorld()); const p = mesh.geometry.attributes.position, out = []; for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)); return out; }, before = points(); s.stage.bulges = new Map([[t.id, [ball]]]); s.run(1); const after = points(), off = after.map(p => Math.hypot(p.x - ball.x, p.z - ball.z)); assert.ok(off.some(d => d < 0.2), `${type} covers the spot`);
    after.forEach((p, i) => { if (off[i] < 0.08) assert.ok(p.y > ball.y + ball.r, `${type} ${p.y.toFixed(2)} covers the back`); if (off[i] > 0.75) assert.ok(p.distanceTo(before[i]) < 1e-3, 'the rest lies still'); assert.ok(Math.abs(p.x - before[i].x) + Math.abs(p.z - before[i].z) < 1e-3, 'straight up'); }); const N = mesh.geometry.attributes.normal; for (let i = 0; i < N.count; i += 7) near(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)), 1, 0.03);
    s.stage.bulges = null; s.run(0.1); assert.ok(Math.max(...points().map((p, i) => p.y - before[i].y)) > 0.1, 'sinks gently'); s.run(4); assert.deepEqual(mesh.geometry.attributes.position.array, lying, 'and lies down again'); assert.ok(!s.pieces.cloths[0].busy); assert.ok(rest.T.length < 150000, `${rest.T.length / 3} triangles`); s.pieces.close(); assert.equal(s.pieces.cloths.length, 0); assert.equal(v.kept.size, 0);
  }
});

test('a table cloth pulled away goes where it is pulled and lies flat on the floor', () => {
  const [type, part] = Object.entries(THINGS).flatMap(([type, d]) => d.parts.filter(p => p.material === 'fabric' && d.mount === 'floor' && type.includes('banquet')).map(p => [type, p.name]))[0], s = scene(), t = s.add(type, { x: -2, z: 0 }); s.open(); const to = { x: 3, y: 1, z: 1 }, p = t.parts[part]; p.broken = true; p.role = 'loose'; s.world.emit('pulled_off', { thing: t, part, to, load: 100 }); s.ready(); assert.ok(s.hidden(t, part)); s.run(8); const q = only(s.pieces.loose); assert.ok(q.still && !q.lies); assert.ok(Math.hypot(q.pos.x - to.x, q.pos.z - to.z) < 1.6, `${q.pos.x.toFixed(1)} ${q.pos.z.toFixed(1)}`); s.groups.forEach(g => g.updateMatrixWorld()); const b = new THREE.Box3().setFromObject(q.mesh, true); assert.ok(b.max.y < 0.16 && b.min.y > -0.05, `from ${b.min.y.toFixed(2)} to ${b.max.y.toFixed(2)}`); assert.ok(b.max.x - b.min.x > 1); s.pieces.close();
});

const DRAWN = new Set(['shatter', 'burst_open', 'explosion', 'spark', 'short', 'live_end', 'eruption', 'bang', 'launch', 'cloud', 'slide', 'flame_out', 'fire_out', 'leak', 'spill', 'ignite', 'tear', 'ping', 'melted', 'embers']);
test('whatever is shot looks different afterwards', () => {
  const dull = []; for (const [type, def] of Object.entries(THINGS)) for (const p of def.parts) {
    if (p.role === 'body' || fate(p, def, form(type).parts[models.things[type].parts.indexOf(p.name)]) !== 'stay') continue; const { world: w } = scene(1, false), y = def.mount === 'ceiling' ? 6 - def.size[1] : ['wall', 'roof'].includes(def.mount) ? 1.5 : 0, t = w.add(type, { x: 0, y, z: 0 }, { room: 'library' }); w.run(0.3); const n = w.events.length, was = { ...t.pos }, q = { ...t.body.rotation() }, on = w.powered(t), lit = t.lit; w.shoot(t, p.name, { x: 0.05, y: -0.1, z: -1 }); w.run(1.5);
    const r = t.gone ? q : t.body.rotation(), turned = Math.abs(q.x * r.x + q.y * r.y + q.z * r.z + q.w * r.w) < 0.998, moved = t.gone || Math.hypot(t.pos.x - was.x, t.pos.y - was.y, t.pos.z - was.z) > 0.08; if (!turned && !moved && on === w.powered(t) && lit === t.lit && !w.events.slice(n).some(e => DRAWN.has(e.kind))) dull.push(`${type}.${p.name}`); w.physics.free();
  } assert.deepEqual(dull, []);
});
