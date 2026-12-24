import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { decode } from '../src/actors/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES } from '../src/actors/cast.js';
import { buildProps } from '../src/actors/props.js';
import { createActor } from '../src/actors/people.js';
import { World, DT } from '../src/sim/world.js';
import { THINGS } from '../src/sim/things.js';
import { ONLY } from '../src/sim/uses.js';
import { SEATS, body, chest, feet, seatOf, shown, spotOn } from '../src/sim/seats.js';
import { dangers, catches } from '../src/sim/dangers.js';
import { vacant } from '../src/sim/nav.js';
import { at, gadget, lab, who } from './bench.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return { head, attrs: decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`)))) }; };
for (const b of BODIES) { const { head, attrs } = pack(`${b}_far`), tiny = pack(`${b}_tiny`); register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps();

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const room = (outdoors = false) => { const w = new World({ seed: 5 }); w.addRoom({ id: 'lab', min: at(-14, 0, -14), max: at(14, 9, 14), outdoors }); return w; };
const put = (w, type, x = 0, z = 0, yaw = 0) => { const d = THINGS[type], t = w.add(type, at(x, d.mount === 'table' || d.mount === 'held' ? 0.8 : d.mount === 'wall' ? 1.4 : 0, z), { room: 'lab', yaw }); w.run(0.3); return t; };
const begin = (w, t, verb, x, z, a = null) => { const p = who(w, x, z, { role: ONLY[verb] ?? 'guest' }); a &&= createActor(p); p.goUse(t, verb); for (let i = 0; i < 900 && p.using?.verb !== verb; i++) { w.step(); a?.update(DT, p, w); } const from = p.pos; if (p.using) p.using.left = 99; for (let i = 0; i < 120 && p.using; i++) { w.step(); a?.update(DT, p, w); } return { p, a, from }; };
const bone = (a, n) => { a.root.updateMatrixWorld(true); return a.human.bones[n].getWorldPosition(new THREE.Vector3()); };
const outside = type => ['terrace', 'lake', 'station'].includes(THINGS[type].area);

test('whoever sits, lies or rides is where they are drawn, with every part of the body', () => {
  const wrong = []; let seen = 0;
  for (const type of Object.keys(SEATS)) for (const verb of THINGS[type].draws) {
    if (!seatOf({ type }, verb)) continue; for (const [x, z] of [[4, 0.3], [-0.2, -4]]) {
      const w = room(outside(type)), t = put(w, type, 0, 0, 0.6), { p, a } = begin(w, t, verb, x, z, true); if (p.using?.verb !== verb) { wrong.push(`${type} ${verb}: nobody got there`); w.physics.free(); continue; } seen++;
      const parts = body(p), off = { hips: far(parts.at(-3), bone(a, 'hips')), chest: far(parts.at(-2), bone(a, 'chest')), head: far(parts.at(-1), bone(a, 'head')) }, away = flat(p.pos, a.root.position); for (const [n, d] of Object.entries(off)) if (d > 0.16) wrong.push(`${type} ${verb}: ${n} ${d.toFixed(2)} m`); if (away > 0.08) wrong.push(`${type} ${verb}: stands ${away.toFixed(2)} m away`); w.physics.free();
    }
  }
  assert.ok(seen > 50, `only ${seen}`); assert.equal(wrong.length, 0, wrong.join('\n'));
});

test('whoever touches something stands where they are drawn, near enough to reach it, and not inside it', () => {
  const wrong = []; for (const [type, verb] of [['massage_table', 'use'], ['wardrobe', 'open'], ['steel_worktop', 'cook'], ['bar_counter', 'lean'], ['generator', 'repair'], ['marble_bust', 'clean'], ['towel_stack', 'carry'], ['floor_candle', 'light']]) for (const [x, z] of [[4, 0.3], [0.2, -4]]) {
    const w = room(), t = put(w, type, 0, 0, 0.6), { p, a, from } = begin(w, t, verb, x, z, true), away = flat(p.pos, a.root.position), gap = t.gap({ ...p.pos, y: t.pos.y }); if (p.using?.verb !== verb || away > 0.05 || gap < 0.15 || gap > 0.32 && flat(from, p.pos) < 0.44) wrong.push(`${type} ${verb}: ${p.using?.verb}, drawn ${away.toFixed(2)} m away, ${gap.toFixed(2)} m from it`); w.physics.free();
  } assert.equal(wrong.length, 0, wrong.join('\n'));
});

test('nobody steps into the counter to reach what stands behind it', () => {
  const w = room(), c = put(w, 'bar_counter'), t = w.add('spice_rack', at(0, 1.3, -c.half.z - 0.25), { room: 'lab' }); w.run(0.2); const p = who(w, 0.2, c.half.z + 0.35); p.use(t, 'use'); p.using.left = 99; let least = 9; for (let i = 0; i < 120; i++) { w.step(); least = Math.min(least, c.gap({ ...p.pos, y: c.pos.y })); } assert.ok(p.using && least > 0.17, `${least}`); w.physics.free();
});

test('nobody jumps when they sit down or get up, and they end on free floor', () => {
  const wrong = []; for (const [type, verb] of [['cello', 'play'], ['grand_piano', 'play'], ['writing_desk', 'sit'], ['four_poster_bed', 'sit'], ['four_poster_bed', 'sleep'], ['sun_bed', 'relax'], ['dining_chair', 'sit'], ['hot_tub', 'relax'], ['spruce_log', 'sit']]) {
    const w = room(outside(type)), t = put(w, type), p = who(w, 4, 0.3), a = createActor(p); let was = { ...p.pos }, drawn = a.root.position.clone(), most = 0, jump = 0; const go = () => { w.step(); a.update(DT, p, w); most = Math.max(most, flat(p.pos, was)); jump = Math.max(jump, flat(a.root.position, drawn)); was = { ...p.pos }; drawn = a.root.position.clone(); };
    go(); most = jump = 0; p.goUse(t, verb); for (let i = 0; i < 900 && p.using?.verb !== verb; i++) go(); if (p.using) p.using.left = 1.5; for (let i = 0; i < 90 || i < 600 && p.using; i++) go(); p.idle = 99; for (let i = 0; i < 150; i++) go(); if (p.using || most > 0.07 || jump > 0.08 || !vacant(w, p.room, p.pos)) wrong.push(`${type} ${verb}: ${most.toFixed(3)} m in one step, drawn ${jump.toFixed(3)}, ${vacant(w, p.room, p.pos) ? 'free' : 'inside something'}`); w.physics.free();
  } assert.equal(wrong.length, 0, wrong.join('\n'));
});

test('a bookcase pulled through somebody who plays the cello hits them, from wherever they came', () => {
  for (const [x, z] of [[4, 0], [0, 4], [-4, 0], [0, -4]]) {
    const w = lab(), t = w.add('cello', at(0, 0, 0)), { p } = begin(w, t, 'play', x, z), b = w.add('bookcase', at(-0.03, 0, -5.33), { yaw: Math.PI / 2 }); w.run(0.3); const n = w.events.length; gadget(w, 'winch', { thing: b, part: 'shelf', at: { ...b.pos }, to: { at: at(-0.03, 1, 4.67) } }); w.run(5);
    const missed = w.events.slice(n).find(e => e.kind === 'missed_by' && e.who === p); assert.ok(!missed && w.events.slice(n).some(e => e.who === p && ['hurt', 'death'].includes(e.kind)), `from ${x}, ${z}: ${missed ? `missed by ${missed.distance.toFixed(2)} m` : 'unhurt'}`); w.physics.free();
  }
});

test('water under a bed gives nobody in it a shock, water under a chair does, and the marks say the same', () => {
  for (const [type, verb, dies] of [['four_poster_bed', 'sleep', false], ['bar_stool', 'sit', false], ['dining_chair', 'sit', true], ['four_poster_bed', 'sit', true]]) {
    const w = room(), t = put(w, type), { p } = begin(w, t, verb, 4, 0.3), q = w.pour('water', 30, { ...p.pos }, 20, null, p.room); assert.equal(!!feet(p), dies, type); q.r = 1.4; q.live = { cause: w.emit('live_puddle', { at: q.at }) }; const mark = dangers(w).find(d => d.kind === 'shock' && d.floor && d.live); assert.ok(mark, type); assert.equal(catches(mark, p), dies, `${type}: mark`); w.step(); assert.equal(p.dead?.how === 'electrocuted', dies, type); w.physics.free();
  }
});

test('a machine that stands in live water shocks whoever lies in it, a bed of wood or cloth does not', () => {
  const machines = [['sun_bed', 'relax'], ['flotation_tank', 'relax'], ['mud_bath', 'relax'], ['mechanical_bull', 'ride']], others = [['four_poster_bed', 'sleep'], ['wall_bed', 'sleep'], ['massage_table', 'relax'], ['bathtub', 'bathe']]; for (const [type, verb] of [...machines, ...others]) for (const [side, reach] of [[0, 1.4], [1, 0.3], [1, -0.3]]) {
    const w = room(), t = put(w, type), { p } = begin(w, t, verb, 4, 0.3), cause = w.emit('spark', { at: t.pos }), r = 1.2, q = w.pour('water', 30, { x: t.pos.x + side * (t.half.x + r - reach), y: 0, z: t.pos.z }, 20, cause, p.room); assert.ok(p.using?.verb === verb, type); for (let i = 0; i < 6; i++) { Object.assign(q, { r, live: { cause }, shock: cause }); w.step(); } const dies = reach > 0 && machines.some(m => m[0] === type); assert.equal(p.dead?.how === 'electrocuted', dies, `${type}, water ${side ? reach > 0 ? 'under one end' : 'beside it' : 'all under it'}`); w.physics.free();
  }
});

test('whoever is startled in the water, or knocked under, still feels it when the water becomes live', () => {
  for (const how of ['startled', 'knocked']) for (const [type, verb] of [['hot_tub', 'bathe'], ['bathtub', 'bathe'], ['plunge_pool', 'chill']]) { const w = room(), t = put(w, type), { p } = begin(w, t, verb, 4, 0.3), cause = w.emit('crash', { at: t.pos }); assert.ok(p.using, type); if (how === 'startled') p.freeze = 1.2; else p.knock(6, cause); w.run(0.1); t.charged = { cause }; w.run(0.1); assert.equal(p.dead?.how, 'electrocuted', `${how} in the ${type}`); w.physics.free(); }
});

test('what flies past at the height of a chest misses whoever lies down and hits whoever stands or sits', () => {
  for (const [type, verb, y, hit] of [['sun_bed', 'relax', 1.4, false], ['bar_stool', 'sit', 1.2, true], ['bar_stool', 'sit', 1.9, false], [null, null, 1.4, true], [null, null, 1.75, true]]) {
    const w = room(!!type && outside(type)), t = type && put(w, type), p = t ? begin(w, t, verb, 4, 0.3).p : who(w, 0, 0), c = chest(p); w.run(0.1); const r = w.strike({ x: c.x - 3, y, z: c.z }, at(1, 0, 0), 500, w.emit('shot', {})); assert.equal(r?.person === p, hit, `${type} at ${y}`); w.physics.free();
  }
});

test('a sleigh or snowmobile that races off throws its rider and does not run over them', () => {
  for (const [type, part] of [['sleigh', 'harness'], ['snowmobile', 'throttle'], ['snowmobile', 'brake line']]) { const w = room(true), t = put(w, type), { p } = begin(w, t, 'ride', 4, 0.3); w.shoot(t, part, at(0.1, -0.1, -1)); w.run(4); assert.ok(w.events.some(e => e.kind === 'thrown' && e.who === p), `${type} ${part}`); assert.ok(!p.dead, `${type} ${part}: ${p.dead?.how}`); w.physics.free(); }
});

test('something that rolls away from whoever sits at it leaves them alone, and hits them when it rolls at them', () => {
  for (const [z, hit] of [[-1, false], [1, true]]) { const w = room(), t = put(w, 'grand_piano'), { p } = begin(w, t, 'play', 4, 0.3); assert.ok(flat(p.pos, spotOn(t, seatOf(t, 'play'))) < 0.05); w.shoot(t, 'wheel brake', at(0, -0.1, z)); w.push(t, at(0, 0, z), 2, null); w.run(3); assert.equal(!!p.dead || p.down > 0, hit, `${z}: ${p.dead?.how}`); w.physics.free(); }
});

test('the mark of a machine lies where its user sits', () => {
  let marked = 0; for (const type of Object.keys(SEATS)) for (const verb of THINGS[type].draws) { if (!seatOf({ type }, verb)) continue; const w = room(outside(type)), t = put(w, type), marks = () => dangers(w).filter(d => d.use === t && d.verbs?.includes(verb)), off = d => Math.min(...d.verbs.map(v => seatOf(t, v)).filter(Boolean).map(s => flat(d.spot, spotOn(t, s)))); for (const d of marks()) assert.ok(off(d) < 0.05, `${type}, nobody there: ${off(d)}`); const { p } = begin(w, t, verb, 4, 0.3), mine = marks(); if (p.using?.verb === verb) for (const d of mine) assert.ok(flat(d.spot, p.pos) < 0.05, `${type}: ${flat(d.spot, p.pos)}`); marked += +mine.length > 0; w.physics.free(); } assert.ok(marked >= 5, `${marked}`);
});
test('the scope shows where somebody drawn to a thing will sit or stand', () => {
  for (const [type, verb] of [['grand_piano', 'play'], ['bar_stool', 'sit'], ['sun_bed', 'relax'], ['telephone', 'answer'], ['bar_counter', 'lean'], ['bookcase', 'use'], ['oil_painting', 'admire']]) {
    const w = lab(), t = w.add(type, at(0, THINGS[type].mount === 'wall' ? 1.4 : 0, 0)); w.run(0.3); const p = who(w, 0.4, 5); let way = null; for (const spot of p.spots(t, verb, true)) if (p.goTo(spot)) { way = p.path.at(-1) ?? p.pos; break; } assert.ok(way, `${type}: no way`); const to = shown(t, verb, way, w); p.goUse(t, verb, { why: w.emit('test') });
    for (let i = 0; i < 900 && !p.using; i++) w.step(); assert.ok(p.using, `${type}: never ${verb}s`); w.run(1.2); assert.ok(p.using, `${type}: gone again`); const off = Math.hypot(p.pos.x - to.x, p.pos.z - to.z); assert.ok(off < 0.06, `${type} ${verb}: shown ${off.toFixed(2)} m beside`); w.physics.free();
  }
});

test('whoever is startled on a seat or in a bed stays on it, and does not stand up through it', () => {
  const wrong = []; for (const [type, verb] of [['four_poster_bed', 'sleep'], ['four_poster_bed', 'sit'], ['wall_bed', 'sleep'], ['sun_bed', 'relax'], ['bathtub', 'bathe'], ['leather_armchair', 'sit'], ['dining_chair', 'sit'], ['bar_stool', 'sit'], ['grand_piano', 'play'], ['banquet_table', 'sit']]) {
    const w = room(), t = put(w, type), { p, a } = begin(w, t, verb, 4, 0.3, true), was = ['hips', 'head'].map(n => bone(a, n)); p.reaction = { kind: 'startle', left: 1.2, at: { ...t.pos, x: t.pos.x + 3 } }; p.freeze = 1.2; let top = 0; for (let i = 0; i < 66; i++) { w.step(); a.update(DT, p, w); top = Math.max(top, far(bone(a, 'hips'), was[0]), far(bone(a, 'head'), was[1]) - 0.15); } if (top > 0.12) wrong.push(`${type} ${verb}: ${top.toFixed(2)} m`); w.physics.free();
  } assert.deepEqual(wrong, []);
});

test('whoever the canopy crushes lies dead on the bed under it, not on the floor below', () => {
  for (const verb of ['sleep', 'sit']) for (const name of ['Ada Quill', 'Tobias Quill']) { const w = room(), t = put(w, 'four_poster_bed'), { p, a } = begin(w, t, verb, 4, 0.3, true); p.name = name; w.shoot(t, 'post', at(0, 0, -1)); for (let i = 0; i < 300; i++) { w.step(); a.update(DT, p, w); } assert.equal(p.dead?.how, 'crushed'); if (verb === 'sit') { w.physics.free(); continue; } for (const n of ['hips', 'chest', 'head']) { const b = bone(a, n); assert.ok(b.y > 0.6 && b.y < 1.3, `${n} at ${b.y.toFixed(2)} m`); assert.ok(t.gap(b) < 0.05, `${n} outside the bed`); } w.physics.free(); }
});
