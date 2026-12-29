import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { THINGS } from '../src/sim/things.js';
import { registerHooks } from 'node:module';
import { at, hotel } from './bench.js';
import { fire } from '../src/sim/gadgets.js';
import { spread, extent, blaze, fill, look, dustOf, markOf, escape, flight, wicks, tuck, shardsOf, brightest, crown, trail, toward, SPARK_AT, BLOWN, gale, metered, airborne, strikes, clearRun } from '../src/world/effects/plan.js';

registerHooks({ load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context) }); const { Effects } = await import('../src/world/effects.js'), { Air } = await import('../src/world/effects/air.js'), { KIND } = await import('../src/world/effects/sprites.js');
const thing = (type, more = {}) => ({ type, def: THINGS[type], parts: Object.fromEntries(THINGS[type].parts.map(p => [p.name, { ...p, broken: false }])), litres: THINGS[type].holds?.litres ?? 0, leak: 0, ...more });

test('a drawn puddle follows a slow leak exactly and a sudden flood within a second', () => {
  let r = 0.5; for (let want = 0.5; want < 0.6; want += 0.001) { r = spread(r, want, 1 / 60); assert.ok(Math.abs(r - want) < 1e-9); }
  r = 0.05; let t = 0; while (r < 5 && t < 5) { const was = r; r = spread(r, 5, 1 / 60); t += 1 / 60; assert.ok(r - was < 0.35, 'no jump'); } assert.ok(t > 0.4 && t < 1.1, `flood took ${t}`);
  assert.ok(spread(2, 1, 1 / 60) < 2 && spread(2, 1, 1 / 60) > 1);
});

test('a toppled object burns along its new shape', () => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), h = extent({ half: { x: 0.3, y: 1.1, z: 0.2 }, body: { rotation: () => q } });
  assert.ok(Math.abs(h.x - 1.1) < 1e-6 && Math.abs(h.y - 0.3) < 1e-6 && Math.abs(h.z - 0.2) < 1e-6);
});

test('fire has its own scale: a chair, a wardrobe and a room alight', () => {
  const chair = blaze({ x: 0.25, y: 0.5, z: 0.25 }), wardrobe = blaze({ x: 0.7, y: 1.1, z: 0.3 }), room = blaze({ x: 0.7, y: 1.1, z: 0.3 }, { others: 5 }), young = blaze({ x: 0.7, y: 1.1, z: 0.3 }, { grow: 0.1 });
  assert.ok(chair.tall < wardrobe.tall && wardrobe.tall < room.tall && young.tall < wardrobe.tall * 0.6); assert.ok(room.tall <= 3.4);
  for (const f of [chair, wardrobe, room]) { assert.ok(f.sheets.length >= 2 && f.sheets.length <= 27); const s = [...f.sheets].sort((a, b) => a.x - b.x); for (let i = 1; i < s.length; i++) assert.ok(s[i].x - s[i - 1].x < s[i].w * 0.7, 'flames overlap'); }
});

test('gas and flour fill the room exactly when a spark would set them off', () => {
  for (const kind of ['gas', 'flour']) { assert.ok(fill(kind, SPARK_AT * 0.4).level < 0.7, kind); assert.ok(fill(kind, SPARK_AT).level >= 1, kind); assert.ok(fill(kind, SPARK_AT * 0.4).density < fill(kind, SPARK_AT).density); }
  assert.equal(fill('smoke', 0.0001), null); assert.ok(fill('smoke', 0.2).level > fill('smoke', 0.02).level); for (const k of ['smoke', 'steam', 'powder', 'gas', 'flour']) assert.ok(fill(k, 50).density <= 1 && fill(k, 50).level <= 1.2);
});

test('spilled chocolate looks like chocolate, everything else like itself', () => {
  const pour = { kind: 'leak', thing: thing('chocolate_fountain') }, spill = { kind: 'spill', cause: pour };
  assert.equal(look({ fluid: 'cheese', cause: spill }), 'chocolate'); assert.equal(look({ fluid: 'cheese', cause: { thing: thing('fondue_pot') } }), 'cheese'); assert.equal(look({ fluid: 'water', cause: null }), 'water');
});

test('a little steam is a wisp under the ceiling, and a room full of it still leaves the floor clear', () => {
  const little = fill('steam', 0.002), much = fill('steam', 0.09), most = fill('steam', 50); assert.ok(little.density < 0.15 && little.level < 0.2, JSON.stringify(little)); assert.ok(much.density > little.density * 3 && much.level > little.level * 2, JSON.stringify(much)); assert.ok(most.density <= 1 && most.level < 0.9, JSON.stringify(most));
});

test('blown snow lies as snow until it melts, and then as water', () => { const q = { fluid: 'water', snow: true, frozen: true, cause: null }; assert.equal(look(q), 'snow'); assert.equal(look({ ...q, frozen: false }), 'water'); assert.equal(look({ ...q, snow: undefined }), 'water'); });

test('a snow cannon sends the same number of puffs a second at every frame rate, and only flakes once it is empty', () => {
  const sent = (rate, fps) => { let n = 0, carry = 0; for (let i = 0; i < fps * 5; i++) { const m = metered(rate, 1 / fps, carry); n += m.n; carry = m.carry; } return n / 5; };
  for (const fps of [144, 60, 30, 12]) { assert.ok(Math.abs(sent(gale(500, 3).puffs, fps) - 64) < 0.3, `${fps}: ${sent(64, fps)}`); assert.ok(Math.abs(sent(gale(500, 3).flakes, fps) - 40) < 0.3); } assert.equal(gale(0, 3).puffs + gale(0, 3).core + gale(0, 3).grains, 0); assert.ok(gale(0, 3).flakes > 0 && gale(0, 3).flakes < 10); assert.ok(gale(500, 0.1).puffs < 20); assert.ok(metered(64, 4).n < 8, 'no burst after a pause'); assert.ok(64 * airborne(BLOWN.reach) * 1.35 < 120, 'puffs in the air at once'); assert.ok(gale(500, 3).core * 0.2 < 25, 'and near the nozzle');
});

const jetOf = (yaw = Math.PI / 2) => { const w = hotel(), room = w.rooms.get('terrace'), t = thing('snow_cannon', { id: 1, pos: { x: -20, y: 0.85, z: 5 }, half: { x: 0.5, y: 0.85, z: 0.6 }, yaw, room, blew: 3, litres: 400 }), eye = Object.assign(Object.create(Effects.prototype), { world: w, shine: () => 1, lighting: { level: [1] }, spot: () => ({ y: 1.3 }), smoke: { put() {} }, glint: { put() {} } }); eye.warmth = new Map(); eye.clear(); w.people.length = 0; return { w, t, eye, room }; };
test('the blown snow starts at the nozzle at every frame rate', () => {
  for (const fps of [60, 30, 12]) { const { t, eye } = jetOf(); let near = 0; for (let i = 0; i < fps; i++) { eye.cannon(t, 1 / fps); const fresh = eye.puffs.filter(p => p.t === 0).map(p => p.x + p.vx / fps - (t.pos.x + 0.7)); assert.ok(fresh.every(k => k > -0.01), `${fps}`); near += fresh.filter(k => k < 1).length; eye.drift(1 / fps); } assert.ok(near > 40, `${fps}: ${near}`); assert.ok(eye.puffs.length > 60 && eye.puffs.length < 160, `${eye.puffs.length} puffs`); }
});

test('blown snow bursts against whoever stands in it and leaves a gap behind them', () => {
  const run = man => { const { w, t, eye, room } = jetOf(); if (man) w.people.push({ pos: { x: -16, y: 0, z: 5 }, room, down: 0, dead: null }); let behind = 0, burst = 0; for (let i = 0; i < 90; i++) { eye.cannon(t, 1 / 30); eye.drift(1 / 30); if (i > 30) { behind += eye.puffs.filter(p => p.jet && p.x > -15.8 && p.x < -14.5 && Math.abs(p.z - 5) < 0.3).length; burst += eye.puffs.filter(p => p.jet === 0).length; } } return { behind, burst }; };
  const free = run(false), hit = run(true); assert.equal(free.burst, 0); assert.ok(hit.burst > 300, `${hit.burst}`); assert.ok(hit.behind < free.behind * 0.15, `${hit.behind} of ${free.behind}`); assert.ok(strikes(0, 3, 0.1, 1, { k: 2, side: 0, top: 1.8 })); assert.ok(!strikes(0, 3, 0.1, 1.9, { k: 2, side: 0, top: 1.8 })); assert.ok(!strikes(2.5, 3, 0.1, 1, { k: 2, side: 0, top: 1.8 }));
});

test('blown snow reaches ten metres at the speed of the wind, and stops at a wall', () => {
  let x = 0, v = BLOWN.speed; const T = airborne(BLOWN.reach), dt = 1e-4; for (let t = 0; t < T; t += dt) { v *= Math.exp(-dt * BLOWN.drag); x += v * dt; } assert.ok(Math.abs(x - 10) < 0.05, `${x}`); assert.ok(Math.abs(v - 26 * (1 - 10 / 11)) < 0.1);
  const out = { outdoors: true }, room = { min: at(-4, 0, -14), max: at(11, 9, 0) }; assert.equal(clearRun(at(0, 1, 6), { x: 0, z: 1 }, out), 10); assert.equal(clearRun(at(0, 1, 6), { x: 0, z: -1 }, out), 6); assert.equal(clearRun(at(40, 1, 6), { x: 0, z: -1 }, out), 10); assert.equal(clearRun(at(0, 1, -6), { x: 1, z: 0 }, room), 10); assert.equal(clearRun(at(8, 1, -6), { x: 1, z: 0 }, room), 3);
});

test('only snow and ice throw up snow', () => {
  assert.equal(dustOf(thing('roof_snow')), 'snow'); assert.equal(dustOf(thing('icicles')), 'snow'); assert.equal(dustOf(null), 'snow'); assert.equal(dustOf(thing('skis')), 'dust');
});

test('a bullet leaves a mark that suits what it hit', () => {
  for (const [name, mark] of [['damask_green', 'plaster'], ['walnut', 'wood'], ['panel', 'wood'], ['steel', 'metal'], ['brass', 'metal'], ['tile', 'stone'], ['marble', 'stone'], ['snow', 'snow'], ['velvet', 'cloth'], ['leather', 'cloth'], ['ice', 'ice'], ['glass', 'glass']]) assert.equal(markOf(name), mark, name);
  assert.throws(() => markOf('nonsense'));
});

test('what escapes is named, with the part it comes from', () => {
  const press = thing('steam_press', { venting: {} }); press.parts.hose.broken = true; assert.deepEqual(escape(press), { fluid: 'steam', part: 'hose' });
  const fire = thing('fireplace', { venting: {} }); fire.parts.damper.broken = true; assert.deepEqual(escape(fire), { fluid: 'smoke', part: 'damper' });
  const hob = thing('gas_hob', { leak: 10 }); hob.parts['gas pipe'].broken = true; assert.deepEqual(escape(hob), { fluid: 'gas', part: 'gas pipe' });
  const cask = thing('whisky_cask', { leak: 1 }); cask.parts.tap.broken = true; assert.deepEqual(escape(cask), { fluid: 'spirits', part: 'tap' }); cask.litres = 0; assert.equal(escape(cask), null);
  const freezer = thing('walk_in_freezer', { venting: {} }); freezer.parts['coolant pipe'].broken = true; assert.deepEqual(escape(freezer), { fluid: 'coolant', part: 'coolant pipe' }); assert.equal(escape(thing('boiler')), null);
});

test('a falling stream lands on the floor', () => { for (const [h, v] of [[4.3, 0], [0.5, 1], [1, -2]]) { const T = flight(h, v); assert.ok(Math.abs(h + v * T - 4.905 * T * T) < 1e-6 && T > 0); } assert.equal(flight(-0.1, 0), 0); });

const lathe = (x, y, z, r, h) => { const g = new THREE.ConeGeometry(r, h, 8).translate(x, y + h / 2, z); return { P: [...g.attributes.position.array], T: [...g.index.array] }; };
const model = (def, shapes) => { const P = [], S = [], T = []; for (const [s, surface, part] of shapes) { const n = P.length / 3; P.push(...s.P); T.push(...s.T.map(i => i + n)); for (let i = 0; i < s.P.length / 3; i++) S.push(surface, part, 200, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(S), 4)); g.setIndex(T); g.addGroup(0, T.length, 0); return { geometry: g, parts: def.parts.map(p => p.name), surfaces: [['fur'], ['ember']] }; };
const coal = (x, y, z) => { const g = new THREE.SphereGeometry(0.035, 6, 4).translate(x, y, z); return { P: [...g.attributes.position.array], T: [...g.index.array] }; };

test('flames modelled as cones are found and hidden, while coals stay and the shape can still be shot', () => {
  const def = THINGS.fireplace, m = model(def, [[lathe(0, -0.6, 0, 0.06, 0.45), 1, 0], [coal(0.2, -0.8, 0), 1, 0], [lathe(0.2, -0.6, 0, 0.05, 0.4), 1, 0], [coal(0, 0, 0), 0, 2]]), all = m.geometry.index.count, w = wicks(m, def);
  assert.equal(w.flames.length, 2); assert.ok(Math.abs(w.flames[0].h - 0.45) < 1e-6 && Math.abs(w.flames[0].y + 0.6) < 1e-6); assert.ok(w.parts.mantel && Math.abs(w.parts.mantel.x) < 1e-3);
  tuck(m.geometry, w.hide); const g = m.geometry, S = g.attributes.surf, drawn = [...g.index.array].slice(0, g.groups[0].count); assert.equal(g.index.count, all); assert.equal(g.groups[0].count, all - w.hide.size * 3); assert.ok(drawn.some(i => S.getX(i) === 1), 'coals are still drawn'); const P = g.attributes.position; assert.ok(drawn.every(i => S.getX(i) !== 1 || P.getY(i) < -0.7), 'no cone is drawn');
  const hit = g.boundsTree.raycastFirst(new THREE.Ray(new THREE.Vector3(0, -0.4, 5), new THREE.Vector3(0, 0, -1)), THREE.DoubleSide); assert.ok(hit && Math.abs(hit.point.y + 0.4) < 1e-6, 'the flame can still be hit');
});

test('lamps and dials are not flames', () => { const def = THINGS.deep_fryer, m = model(def, [[lathe(0, 0, 0, 0.01, 0.03), 1, 2]]); assert.equal(wicks(m, def).flames.length, 0); });

test('a broken pane falls mostly the way it was struck, and lands on the floor of that side', () => {
  let k = 0; const random = () => { k = (k * 16807 + 11) % 2147483647; return k / 2147483647; }, S = shardsOf({ x0: 0, x1: 2.2, y0: 5.1, y1: 8.6, z: 0 }, { at: { x: 1, y: 7 }, dir: -1, speed: 3 }, { inside: 5, outside: 0 }, random);
  assert.ok(S.length >= 50 && S.length <= 120); assert.ok(S.filter(s => s.vz < 0).length > S.length * 0.7); for (const s of S) { assert.ok(s.x >= 0 && s.x <= 2.2 && s.y >= 5.1 && s.y <= 8.6); assert.equal(s.floor, s.vz < 0 ? 5 : 0); }
});

test('a pane breaks into many splinters and only a few big pieces', () => {
  let k = 5; const random = () => { k = (k * 16807 + 11) % 2147483647; return k / 2147483647; }, S = shardsOf({ x0: 0, x1: 2.4, y0: 0.1, y1: 4.3, z: 0 }, { at: { x: 1, y: 2 }, dir: 1, speed: 3 }, { inside: 0, outside: 0 }, random).map(s => s.s).sort((a, b) => a - b);
  assert.ok(S[S.length >> 1] < 0.09, `half of them are larger than ${S[S.length >> 1]}`); assert.ok(S[Math.floor(S.length * 0.9)] < 0.27); const big = S.filter(s => s > 0.16).length; assert.ok(big >= 3 && big < S.length * 0.2, `${big} big pieces of ${S.length}`);
});

test('flying glass catches the lamp that is brightest where it is', () => {
  const near = { x: 1, y: 2, z: -1, power: 0.5 }, far = { x: 9, y: 2, z: -1, power: 1.7 }, p = { x: 0, y: 1, z: 0.5 }; assert.equal(brightest(p, [far, near]), near); assert.equal(brightest({ ...p, x: 7 }, [far, near]), far); assert.equal(brightest(p, []), null);
});

const BATH = { x: 0.7, z: 0.27, off: 0, floor: 0.17, level: 0.45, rim: 0.54 }, FRYER = { x: 0.21, z: 0.2, off: -0.03, floor: 0.58, level: 0.7, rim: 0.735 }, bath = (yaw = 0) => ({ id: 3, pos: { x: 4, y: 5.35, z: -3 }, half: { x: 0.85, y: 0.35, z: 0.4 }, yaw }), body = (o, mass, x, y, z) => ({ pos: { ...o.pos }, half: { x, y, z }, mass }), PERSON = [75, 0.25, 0.85, 0.2], TUMBLER = [0.3, 0.04, 0.07, 0.04], steps = () => { let k = 11; return () => { k = (k * 16807 + 11) % 2147483647; return k / 2147483647; }; }, peak = c => Math.max(...c.arcs.map(a => a.vy ** 2 / 19.62));
test('a person makes a splash as high as a table and throws drops as big as a fist, a glass makes a small one', () => {
  const o = bath(), big = crown(body(o, ...PERSON), o, BATH, 'water', steps()), small = crown(body(o, ...TUMBLER), o, BATH, 'water', steps()); assert.ok(big.wall.high > 0.75 && big.wall.high < 0.9, `crown ${big.wall.high}`); assert.ok(small.wall.high < 0.25 && small.wall.high > 0.08); assert.ok(peak(big) > 1.2 && peak(big) < 1.6, `drops ${peak(big)}`); assert.ok(peak(small) < 0.5);
  const size = c => c.arcs.map(a => a.thick).sort((a, b) => b - a); assert.ok(size(big)[4] > 0.032 && size(big).at(-1) < 0.010); assert.ok(size(small)[0] < 0.02); assert.ok(big.arcs.length <= 95 && small.arcs.length < big.arcs.length / 2); assert.ok(big.runs.length >= 10 && small.runs.length === 0);
});
test('drops start in the vessel, and what leaves it clears the rim', () => {
  for (const yaw of [0, 0.7, Math.PI / 2]) for (const [m, B, fluid] of [[PERSON, BATH, 'water'], [TUMBLER, BATH, 'water'], [TUMBLER, FRYER, 'oil']]) {
    const o = bath(yaw), c = crown(body(o, ...m), o, B, fluid, steps()), local = p => { const x = p.x - o.pos.x, z = p.z - o.pos.z; return { x: x * Math.cos(yaw) - z * Math.sin(yaw), z: x * Math.sin(yaw) + z * Math.cos(yaw), y: p.y - 5 }; }, inside = q => Math.abs(q.x) <= B.x + 1e-6 && Math.abs(q.z - B.off) <= B.z + 1e-6; if (m === PERSON) assert.ok(c.arcs.some(a => a.over), 'nothing goes over the rim');
    for (const a of c.arcs) { const put = T => local({ x: a.x + a.vx * T, y: a.y + a.vy * T - 4.905 * T * T, z: a.z + a.vz * T }), end = put(a.T); assert.ok(inside(put(0))); assert.equal(inside(end), !a.over); assert.ok(Math.abs(end.y - (a.over ? 0 : B.level)) < 1e-6, `ends at ${end.y}`); if (a.over) for (let T = 0; T < a.T; T += 0.002) if (!inside(put(T))) { assert.ok(put(T).y > B.rim, 'through the wall'); break; } }
    for (const r of c.runs) { const p = local(r); assert.ok(Math.abs(p.y - B.rim) < 0.03 && Math.max(Math.abs(p.x) / o.half.x, Math.abs(p.z) / o.half.z) > 0.99, 'water starts away from the edge'); assert.ok(Math.abs(r.y + r.vy * r.T - 4.905 * r.T ** 2 - 5) < 1e-6); }
  }
});
test('oil stays lower than water but keeps spitting, cheese comes in a few big lumps', () => {
  const o = bath(), of = (f, m = TUMBLER) => crown(body(o, ...m), o, FRYER, f, steps()), [oil, cheese] = ['oil', 'cheese'].map(f => of(f)); assert.ok(of('oil', PERSON).wall.high < of('water', PERSON).wall.high * 0.8); assert.ok(Math.max(...oil.arcs.map(a => a.wait)) > 0.6 && oil.arcs.length >= 24); assert.ok(cheese.arcs.length >= 4 && cheese.arcs.length <= 8 && Math.min(...cheese.arcs.map(a => a.thick)) > 0.018);
});
test('mud comes in lumps, more and bigger ones than cheese from a small pot', () => {
  const o = bath(), mud = crown(body(o, ...PERSON), o, { x: 0.63, z: 0.27, off: -0.075, floor: 0.6, level: 0.735, rim: 0.8 }, 'mud', steps()), cheese = crown(body(o, ...TUMBLER), o, { x: 0.07, z: 0.07, off: 0, floor: 0.13, level: 0.205, rim: 0.218 }, 'cheese', steps()), size = c => Math.max(...c.arcs.map(a => a.thick)); assert.ok(mud.arcs.length > cheese.arcs.length && mud.arcs.length <= 16); assert.ok(size(mud) > size(cheese) * 1.3); assert.equal(mud.runs.length, 0); assert.ok(mud.wall.high < 0.5);
});
test('under a lid the splash stays below the roof and leaves only through the open front', () => {
  const T = { x: 0.85, z: 0.38, off: -0.02, floor: 0.22, level: 0.55, rim: 0.7, lid: 1.12 }; for (const yaw of [0, 0.7]) { const o = { ...bath(yaw), half: { x: 1.1, y: 0.35, z: 0.6 } }, c = crown(body(o, ...PERSON), o, T, 'water', steps()), across = p => { const x = p.x - o.pos.x, z = p.z - o.pos.z; return { x: x * Math.cos(yaw) - z * Math.sin(yaw), z: x * Math.sin(yaw) + z * Math.cos(yaw) }; }; assert.ok(T.level + c.wall.high < T.lid && T.level + peak(c) < T.lid);
    for (const a of c.arcs) if (a.over) { const t = a.T, up = a.vy / 4.905; for (let k = 0; k < t; k += 0.002) { const q = across({ x: a.x + a.vx * k, z: a.z + a.vz * k }); if (Math.abs(q.x) > T.x || q.z < T.off - T.z) assert.ok(q.z > T.off + T.z, 'through a side wall'); if (k > up) break; } } for (const r of c.runs) assert.ok(across(r).z > 0.59, 'runs down where the shell is'); }
});
test('through the ice it splashes where the hole is, and the drops land on the ice', () => {
  const lake = { pos: { x: -5, y: -0.125, z: 32 }, half: { x: 20, y: 0.125, z: 15 }, yaw: 0 }, at = { x: 3, y: 0, z: 27 }, c = crown({ pos: { ...at }, half: { x: 0.25, y: 0.85, z: 0.2 }, mass: 75 }, lake, { x: 0.6, z: 0.6, off: 0, level: 0.2, rim: 0.25, at }, 'water', steps()); assert.ok(Math.hypot(c.wall.x - at.x, c.wall.z - at.z) < 0.05); assert.equal(c.runs.length, 0); assert.ok(Math.abs(c.low) < 1e-9); assert.ok(c.arcs.some(a => a.over));
  for (const a of c.arcs) { assert.ok(Math.max(Math.abs(a.x - at.x), Math.abs(a.z - at.z)) <= 0.6); if (a.over) assert.ok(Math.abs(a.y + a.vy * a.T - 4.905 * a.T ** 2) < 1e-6, 'lands under the ice'); }
});
test('drops stay round while they fall, and only the heavy ones are left at the end', () => {
  const o = bath(), c = crown(body(o, ...PERSON), o, BATH, 'water', steps()); for (const a of c.arcs) for (let s = 0; s < 1; s += 0.1) { const speed = Math.hypot(a.vx, a.vy - 9.81 * s * a.T, a.vz); assert.ok(trail(a, s) * a.T * speed <= 3.21 * a.thick, 'a drop turns into a dash'); }
  const late = c.arcs.filter(a => a.gone === 1), small = c.arcs.filter(a => a.gone < 1), mean = l => l.reduce((n, a) => n + a.thick, 0) / l.length; assert.ok(late.length >= 20 && late.length < c.arcs.length * 0.4, `${late.length} of ${c.arcs.length}`); assert.ok(mean(late) > 2.5 * mean(small)); assert.ok(Math.max(...late.map(a => a.thick)) > 2.5 * Math.min(...late.map(a => a.thick)));
});
test('water runs over the rim only when the rules let some run over', () => { const o = bath(), n = over => crown(body(o, ...PERSON), o, BATH, 'water', steps(), over).runs.length; assert.equal(n(0), 0); assert.ok(n(5) >= 10); });
test('drops shine on the side of the strongest lamp nearby', () => {
  const L = toward([{ x: 3, y: 2, z: 0, power: 1 }, { x: -20, y: 2, z: 0, power: 1.2 }], { x: 0, y: 1, z: 0 }); assert.ok(L.x > 0.9 && Math.abs(L.z) < 1e-9); assert.deepEqual(toward([], { x: 0, y: 0, z: 0 }), { x: 0, z: 0 });
});

test('the effects run through a broken pane, a full bath and a new game, and tidy up after themselves', () => {
  const scene = new THREE.Scene(), fx = new Effects(scene, new THREE.Texture(), { wrap: m => m, level: Array(40).fill(1) }, { inside: null, night: null }), go = (w, s) => { let seen = w.events.length; for (let i = 0; i < s * 60; i++) { fx.step(w, 1 / 60, []); for (; seen < w.events.length; seen++) fx.on(w.events[seen], w); } }, w = hotel(), before = scene.children.length; go(w, 0.1);
  const g = w.panes.find(p => !p.broken && p.x1 - p.x0 > 1), e = { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2, z: 0 }; w.breakPane(g, null, 1, null, e, 4); fx.on(w.events.find(e => e.kind === 'pane_breaks'), w); assert.ok(fx.glass.slabs.count >= 50); go(w, 0.5);
  const o = w.add('bathtub', at(-20, 5, -4)), t = w.add('hair_dryer', at(-20, 5.5, -4)); fx.on({ kind: 'dunked', thing: t, into: o, fluid: 'water', basin: BATH, at: t.pos, room: o.room }, w); assert.equal(fx.ripples.length, 1); go(w, 0.1); assert.ok(fx.streams.n > 3 && fx.rings.n === 1, 'no crown is drawn'); w.pour('water', 3, { x: o.pos.x, y: 5, z: o.pos.z + 0.4 }, 30, { kind: 'dunked', thing: t }, o.room); go(w, 0.05); assert.equal(fx.gushes.length, 0, 'water comes out of what lies in the bath'); go(w, 4); assert.equal(fx.ripples.length + fx.crowns.length, 0);
  const who = { pos: { ...o.pos, y: 5 } }; fx.on({ kind: 'dunked', thing: null, who, into: o, fluid: 'water', basin: BATH, at: who.pos, room: o.room, over: 0 }, w); assert.equal(fx.crowns.length, 1); go(w, 4); assert.equal(fx.crowns.length, 0);
  const pot = w.add('fondue_pot', at(-10, 1, -4)); fx.on({ kind: 'dunked', thing: t, into: pot, fluid: 'cheese', basin: { x: 0.07, z: 0.07, off: 0, floor: 0.13, level: 0.205, rim: 0.218 }, at: t.pos, room: pot.room }, w); go(w, 3); assert.ok(fx.lumps.length > 0 && fx.lumps.length <= 24, 'no cheese sticks'); assert.equal(fx.streams.n, fx.lumps.length);
  fx.on({ kind: 'dunked', thing: t, into: o, fluid: null, basin: BATH, at: t.pos, room: o.room }, w); assert.equal(fx.crowns.length, 0); fx.on({ kind: 'dunked', thing: t, into: o, fluid: 'water', basin: BATH, at: t.pos, room: o.room }, w); const next = hotel(); go(next, 0.2); assert.equal(fx.ripples.length + fx.lumps.length, 0); go(next, 1.2); assert.equal(scene.children.length, before + next.puddles.length);
});

test('water that comes through a ceiling is drawn falling from it to the floor below', () => {
  const w = hotel(), tank = w.add('aquarium', at(28, 5, -6), { room: 'suite_r' }); w.shoot(tank, 'glass'); for (let i = 0; i < 160 && !w.drips.length; i++) w.run(0.25); assert.equal(w.drips.length, 1); const d = w.drips[0], falls = [], lands = [];
  const eye = { time: 0, shine: r => { assert.equal(r, d.room); return 1; }, streams: { put: (from, speed, T, thick, fluid) => falls.push({ from, end: from.y + speed.y * T - 4.905 * T * T, thick, fluid }) }, splash: (x, y, z) => lands.push({ x, y, z }) };
  for (let i = 0; i < 180; i++) { eye.time += 1 / 60; Effects.prototype.drip.call(eye, d, 0, 1 / 60); } assert.ok(falls.length > 60, `${falls.length} drops`); assert.ok(lands.length >= 3, `${lands.length} splashes`);
  for (const f of falls) { assert.ok(Math.hypot(f.from.x - d.at.x, f.from.z - d.at.z) < 0.4); assert.ok(Math.abs(f.from.y - d.room.max.y) < 0.01 && Math.abs(f.end - d.room.min.y) < 0.01); assert.equal(f.fluid, 'water'); assert.ok(f.thick > 0); } for (const l of lands) assert.ok(Math.abs(l.y - d.room.min.y) < 0.01 && Math.hypot(l.x - d.at.x, l.z - d.at.z) < 0.4);
});

test('a bursting vessel hides whoever stands beside it for some seconds, and then the cloud thins out', () => {
  for (const [litres, room, aside] of [[6, 'kitchen', 0.8], [80, 'suite_w', 1], [600, 'service', 1.4]]) {
    const w = hotel(), r = w.rooms.get(room), at = { x: (r.min.x + r.max.x) / 2, y: r.min.y + 1, z: -6 }, seen = { 1: 0, 3: 0, 14: 0 }, runs = 12; let out = 0, most = 0;
    for (let n = 0; n < runs; n++) {
      let drawn = []; const eye = Object.assign(Object.create(Effects.prototype), { world: w, puffs: [], shine: () => 1, smoke: { put: (x, y, z, s, _, seed, dense) => drawn.push({ x, y, z, s, dense }) } }); eye.plume(at, litres); most = Math.max(most, eye.puffs.length);
      for (let i = 1; i <= 14 * 30; i++) { drawn = []; eye.drift(1 / 30); out += drawn.filter(p => p.x < r.min.x || p.x > r.max.x || p.z > r.max.z || p.z < r.min.z).length; if (!(i / 30 in seen)) continue; for (const x of [-0.12, 0.12]) for (const y of [0.4, 0.9, 1.3, 1.65]) { let clear = 1; for (const p of drawn) if (p.z > at.z) { const near = Math.min(1, Math.max(0, ((1 - 2 * Math.hypot(p.x - at.x - aside - x, p.y - r.min.y - y) / p.s) * 1.75 - 0.36) / 0.55)); clear *= 1 - p.dense * near * near * (3 - 2 * near); } seen[i / 30] += clear / 8 / runs; } }
    }
    const say = `${litres} litres: ${JSON.stringify(seen)}`; assert.ok(seen[1] < 0.15, say); assert.ok(seen[3] < 0.2, say); assert.ok(Math.abs(seen[14] - 1) < 1e-9, say); assert.equal(out, 0, 'steam stays in its room'); assert.ok(most <= 26, `${most} puffs`);
  }
});

test('flour and gas are a haze at a third of what explodes and unmistakable from nine tenths', () => {
  for (const kind of ['flour', 'gas']) { const at = k => fill(kind, SPARK_AT * k); assert.equal(at(1 / 3).danger, 0); assert.ok(at(1 / 3).density < 0.6); assert.ok(at(0.9).danger > 0.95, `${kind} ${at(0.9).danger}`); let was = -1; for (let k = 0.05; k < 1.5; k += 0.05) { const f = at(k); assert.ok(f.danger >= was && f.danger <= 1); was = f.danger; } }
});

test('a flour cloud is thickest where the sack broke and is lit from the side of the fire', () => {
  const w = hotel(), r = w.rooms.get('kitchen'), at = { x: r.min.x + 2, y: 1, z: -6 }, eye = Object.assign(Object.create(Effects.prototype), { world: w, shine: () => 1, lights: [], puffs: [], pieces: [], sparks: [], warmth: new Map() }); eye.clear();
  eye.on({ kind: 'cloud', fluid: 'flour', at, room: r, thing: thing('flour_sacks', { half: { x: 0.4, y: 0.4, z: 0.3 } }) }, w); assert.equal(eye.origin.get('kitchen flour'), at.x);
  assert.equal(eye.hearthOf(r), (r.min.x + r.max.x) / 2); eye.lamp(r, r.max.x - 1, 1, -6, 8, 30, [1, 0.46, 0.14]); eye.lamp(r, r.max.x - 3, 1, -6, 8, 30, [1, 0.46, 0.14]); eye.lamp(r, r.min.x, 1, -6, 8, 90, [0.45, 0.7, 1.4]); eye.hearth = eye.fires; assert.ok(Math.abs(eye.hearthOf(r) - (r.max.x - 2)) < 1e-9);
  const air = new Air(null); air.begin(0); air.room({ min: r.min, max: r.max, volume: r.volume, air: { smoke: 0, steam: 0, powder: 0, gas: 0, flour: SPARK_AT * 0.9 * r.volume } }, 1, 0.5, 0.3, { flour: at.x }, r.max.x - 2); assert.equal(air.n, 7); assert.ok(Math.abs(air.hub.getX(0) - at.x) < 1e-3 && air.hub.getY(0) === 1 && Math.abs(air.hub.getZ(0) - r.max.x + 2) < 1e-3 && air.hub.getW(0) > 0.95);
});

test('pepper hangs in the air as far and as long as it makes people sneeze, in a colour of its own', () => {
  const w = hotel(), r = w.rooms.get('dining'), at = { x: r.min.x + 6, y: 1, z: -6 }, eye = Object.assign(Object.create(Effects.prototype), { world: w, shine: () => 1, lights: [], puffs: [], pieces: [], sparks: [], warmth: new Map() }); eye.clear();
  eye.on({ kind: 'dusts', part: 'pepper', r: 2, lasts: 6, at, room: r, thing: thing('pepper_mill', { half: { x: 0.04, y: 0.18, z: 0.04 } }) }, w); assert.ok(eye.puffs.length >= 20 && eye.puffs.length <= 60); assert.ok(eye.puffs.every(p => p.kind === KIND.pepper));
  const far = eye.puffs.map(p => Math.hypot(p.vx, p.vz) / p.drag); assert.ok(Math.max(...far) > 1.7 && Math.max(...far) <= 2.01, `${Math.max(...far)} m`); assert.ok(eye.puffs.every(p => p.life > 4 && p.life < 7)); eye.clear();
  eye.on({ kind: 'dusts', part: 'tin', r: 1, lasts: 2, at, room: r, thing: thing('rat_poison', { half: { x: 0.1, y: 0.15, z: 0.1 } }) }, w); assert.ok(eye.puffs.length && eye.puffs.every(p => p.kind === KIND.dust), 'any other powder is pale');
});

test('flour is drawn darker and thicker in the white kitchen than in front of wallpaper', () => {
  const w = hotel(), white = id => { const r = w.rooms.get(id), air = new Air(null); air.begin(0); air.room({ id, min: r.min, max: r.max, volume: r.volume, air: { smoke: 0, steam: 0, powder: 0, gas: 0.05 * r.volume, flour: 0.07 * r.volume } }, 1, 0.5, 0); return Array.from({ length: air.n }, (_, i) => [air.lo.getW(i), air.more.getW(i)]); };
  assert.ok(white('kitchen').every(([kind, v]) => v === (kind === KIND.flour ? 1 : 0))); assert.ok(white('dining').every(([, v]) => v === 0));
});

test('seasoning is seen as a short puff where it was aimed, on a long table and on a glass in somebody\'s hand', () => {
  const fx = new Effects(new THREE.Scene(), new THREE.Texture(), { wrap: m => m, level: Array(40).fill(1) }, { inside: null, night: null }), w = hotel(), t = w.add('banquet_table', at(-10, 1, -4)), p = w.people[0] ?? { able: true, traits: {}, pos: at(-20, 0, -4), swallow() {} }; fx.step(w, 1 / 60, []);
  for (const [id, hit] of [['seasoning', { thing: t, at: at(-8.2, 1.7, -3.4) }], ['nightcap', { thing: t, at: at(-11.9, 1.7, -3.4) }], ['seasoning', { who: p, what: 'glass', at: at(-20, 1.3, -3.9) }]]) {
    const n = w.events.length; assert.ok(fire(w, id, hit).ok, id); for (const e of w.events.slice(n)) fx.on(e, w); assert.ok(fx.puffs.length >= 6 && fx.puffs.length <= 16, `${id} ${fx.puffs.length} puffs`); for (const q of fx.puffs) assert.ok(Math.hypot(q.x - hit.at.x, q.y - hit.at.y, q.z - hit.at.z) < 0.4, `${id} ${Object.keys(hit)[0]}`); assert.ok(fx.puffs.some(q => q.life > 0.9)); for (let i = 0; i < 100; i++) fx.step(w, 1 / 60, []); assert.equal(fx.puffs.length, 0, 'still there after 1.7 s');
  }
});

test('a leak is drawn and lit in the room where the thing lies now, not where it stood', () => {
  const w = hotel(), kitchen = w.rooms.get('kitchen'), balcony = w.rooms.get('balcony_w'), pos = { x: (kitchen.min.x + kitchen.max.x) / 2, y: 0.4, z: -6 }, eye = Object.assign(Object.create(Effects.prototype), { world: w, shine: () => 1, warmth: new Map() }); eye.clear(); eye.spot = () => ({ ...pos, dx: 0, dz: 1, wide: 0.1 });
  for (let i = 0; i < 20; i++) eye.vent(thing('patio_heater', { pos, room: balcony, half: { x: 0.4, y: 1.1, z: 0.4 } }), { fluid: 'gas', part: 'hose' }, 0.1); assert.ok(eye.puffs.length > 20, `${eye.puffs.length} puffs`); assert.ok(eye.puffs.every(p => p.room === kitchen && p.floor === kitchen.min.y && p.ceil === kitchen.max.y));
});

test('blast smoke travels the same distance when stepping slowly or skipping ahead', () => {
  function plume(frames, wait, drag) {
    const eye = Object.assign(Object.create(Effects.prototype), { puffs: [], smoke: { put() {} } });
    eye.waft({ x: 0, y: 5, z: 0, vx: 19.5, vy: 6, vz: -13, rise: 1.5, size: .5, floor: 0, ceil: 20, wait, drag });
    for (const dt of frames) eye.drift(dt);
    return eye.puffs[0];
  }
  for (const drag of [13, 3.2, 0]) for (const wait of [0, .0625, .14]) {
    const reference = plume(Array(60).fill(1 / 120), wait, drag);
    const age = .5 - wait, flight = drag ? (1 - Math.exp(-age * drag)) / drag : age;
    for (const frames of [[.25, .25], [.05, .12, .15, .18], Array(30).fill(1 / 60)]) {
      const p = plume(frames, wait, drag);
      assert.ok(Math.abs(p.t - age) < 1e-8, 'consume only the part of a frame before emission');
      assert.ok(Math.abs(p.x - flight * 19.5) < 1e-8, 'the first frame includes the fast part of the burst');
      assert.ok(Math.abs(p.y - (5 + age * 1.5 + flight * 4.5)) < 1e-8, 'hot smoke rises after it loses momentum');
      for (const axis of ['x', 'y', 'z', 'vx', 'vy', 'vz']) assert.ok(Math.abs(p[axis] - reference[axis]) < 1e-8, axis);
    }
  }
});

function renderBlast(steam, steps) {
  const room = { id: 'hall', min: { y: 0 }, max: { y: 8 } };
  const world = { roomAt: () => room, rooms: new Map([['terrace', {}]]) };
  const fragments = [], lights = [], glints = [];
  const fx = Object.assign(Object.create(Effects.prototype), {
    world, warmth: new Map(), shine: () => .75,
    shatter: (at, half, material) => fragments.push(material),
    lamp: (...args) => lights.push(args),
    glint: { put: (...args) => glints.push(args) }
  });
  fx.clear();
  fx.blast({ x: 1, y: 1, z: -4 }, 55, room, steam);
  for (const step of steps) {
    glints.length = lights.length = 0;
    fx.after(world, step);
  }
  return { fx, fragments, lights, glints };
}

test('the blast light and expanding cloud show the same instant at 5x', () => {
  const fast = renderBlast(false, [.25]);
  const normal = renderBlast(false, Array(5).fill(.05));
  assert.deepEqual(fast.lights, normal.lights);
  assert.deepEqual(fast.glints, normal.glints);
  assert.ok(fast.lights.length && fast.glints.length);
  assert.ok(fast.fx.puffs.some(p => p.kind === KIND.soot && p.heat > 0));
  assert.ok(fast.fx.sparks.some(s => s.lift));
  assert.ok(renderBlast(false, [.02]).glints.length > fast.glints.length);
});

test('pressure vessels vent steam and droplets with a shock front, without embers or firelight', () => {
  const { fx, fragments, lights, glints } = renderBlast(true, [.08]);
  assert.ok(fx.puffs.some(p => p.kind === KIND.steam && Math.hypot(p.vx, p.vy, p.vz) > 0));
  assert.ok(fx.puffs.every(p => !p.heat && p.kind !== KIND.soot));
  assert.ok(fragments.includes('steel'));
  assert.ok(fx.sparks.length && fx.sparks.every(p => p.kind === 2 && p.lit === .75));
  assert.equal(lights.length, 0);
  assert.deepEqual(glints.map(g => g[5]), [3]);
});
