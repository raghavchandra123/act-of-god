import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWorld } from '../src/sim/contract.js';
import { DT } from '../src/sim/world.js';
import { arrives, catches, dangers, pulled } from '../src/sim/dangers.js';
import { aimAt } from './spots.js';
import { Plan, choose, does, rank, lit, bolts, ready, elsewhere, ahead, purpose, seen, place, settle, ICONS, MOST, TOP, HALF } from '../src/play/plan.js';
import { evening, HOTELS } from './hotels.js';
import { at, lab, who, doing } from './bench.js';
import { ink } from './table.js';
import { rage } from '../src/sim/quarrel.js';
import { check, fire, GADGETS } from '../src/sim/gadgets.js';
import { drawn as comes } from '../src/sim/lure.js';
import { THINGS } from '../src/sim/things.js';

const KINDS = ['falls', 'fire', 'shock', 'blast', 'blade', 'drop', 'water', 'gas', 'hot', 'slides', 'food'];
const VERBS = ['admire', 'dance', 'look', 'repair', 'clean', 'fear', 'lean', 'play', 'listen', 'read', 'use', 'walk', 'guard', 'chill', 'warm', 'carry', 'light', 'open', 'hide', 'decorate', 'ride', 'answer', 'ski', 'eat', 'sit', 'drink', 'cook', 'smell', 'feed', 'smoke', 'sleep', 'wash', 'relax', 'water', 'bathe', 'exercise', 'skate', 'pet', 'volunteer', 'consult', 'gamble', 'deliver', 'shave', 'spray', 'shine', 'jiggle', 'pose', 'shoot', 'blow', 'fish', 'curl'];
const camera = (x = 0, zoom = 1, to = null) => { const c = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(17 * Math.PI / 180) / zoom) * 180 / Math.PI, 16 / 9, 1, 2200); c.position.set(x, 10.4, 103); if (to) c.lookAt(to.x, to.y, to.z); else c.rotation.set(-0.012, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); return c; };
const struck = (w, plan, from, dir) => { const d = plan.list.filter(d => d.part).map(d => { const at = d.aim ?? d.thing.pos, x = at.x - from.x, y = at.y - from.y, z = at.z - from.z, n = Math.hypot(x, y, z); return { d, off: 1 - (x * dir.x + y * dir.y + z * dir.z) / n }; }).sort((a, b) => a.off - b.off)[0]?.d; return d && { thing: d.thing, part: d.part }; };
const table = (w, target, c = camera(), scoped = false, ask) => {
  const view = { camera: c, scoped, zoom: 1, k: scoped ? 1 : 0, dir: c.getWorldDirection(new THREE.Vector3()), renderer: { getSize: v => v.set(1600, 900) } }, stage = { scene: new THREE.Scene(), props: { views: new Map() }, effects: { spot: t => t.pos, known: new Map() } }, plan = new Plan(stage, view, new THREE.Texture(), ask), session = { world: w, target, aim: { cast: (from, dir) => w.free ?? struck(w, plan, from, dir) }, mode: 'live', offer: { clause: { id: 'alone' } }, hover: null, tool: null, ended: null, filing: 0, whereabouts: p => new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z) }; return { plan, session, view };
};
const box = { min: at(-9, 0, -9), max: at(9, 5.5, 9) }, on = (plan, type) => [...plan.shown.values()].filter(m => m.type === type && m.on);

test('there is a picture for every danger and for everything a guest does', () => { for (const k of [...KINDS, ...VERBS.map(purpose)]) assert.ok(ICONS.includes(k), k); assert.ok(new Set(VERBS.map(purpose)).size >= 6); assert.equal(purpose(undefined), null); });

test('time stopped: at most seven marks, all in view, none on top of another, one for each thing, the ones near the target strong', () => {
  assert.ok(MOST <= 7); let strong = 0; for (let i = 0; i < 6; i++) { const { world: w, target } = buildWorld(evening(i, 0, 1 + i)); w.run(6 + i * 3); for (const [x, zoom] of [[0, 1], [-20, 1], [12, 1], [0, 5]]) {
    const c = camera(x, zoom, zoom > 1 ? target.pos : null), list = choose(dangers(w, c.position), target, { camera: c }); assert.ok(list.length <= MOST); if (zoom === 1) assert.ok(list.length >= 6, `only ${list.length}`);
    for (const m of list.filter(m => !m.away)) { const v = new THREE.Vector3(m.at.x, m.at.y, m.at.z).project(c); assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1); assert.ok(seen(c.position, m.at)); }
    assert.equal(new Set(list.map(m => m.d.thing ?? m.d)).size, list.length); for (const [k, m] of list.entries()) for (const o of list.slice(k + 1)) if (!o.strong) assert.ok(Math.hypot(m.px - o.px, m.py - o.py) > 0.02); strong += list.filter(m => m.strong).length; const first = list.findIndex(m => !m.strong); assert.ok(first < 0 || list.slice(first).every(m => !m.strong), 'strong ones first'); const rest = list.slice(Math.max(first, 0)).filter(m => !m.strong).map(m => m.near); assert.deepEqual(rest, [...rest].sort((a, b) => a - b), 'then the nearest to the route');
  } w.physics.free(); } assert.ok(strong > 5, `${strong} strong marks`);
});

test('what only hurts whoever uses it is marked when the target uses it or is on the way to it, not otherwise', () => {
  const { world: w, target } = buildWorld(evening(0, 0, 1)); w.run(5); const d = dangers(w).find(d => d.verbs && !d.allergy && d.use); target.using = null; target.goal = null; const marked = () => rank([d], target).length; assert.equal(marked(), 0); target.goal = { use: d.use }; assert.equal(marked(), 1); target.goal = { use: d.use, verb: d.verbs[0] }; assert.equal(marked(), 1); target.goal = { use: d.use, verb: 'something else' }; assert.equal(marked(), 0); target.goal = null; target.using = { thing: d.use, verb: d.verbs[0], left: 5, t: 1 }; assert.equal(marked(), 1);
});

test('what stands behind a wall is not marked, what stands behind a window is', () => { const eye = { x: 0, y: 10.4, z: 103 }; assert.ok(seen(eye, { x: 0, y: 3, z: 8 })); assert.ok([-10, 3, 15].some(x => seen(eye, { x, y: 1.5, z: -4 }))); assert.ok(!seen(eye, { x: -17, y: 4.7, z: -0.5 })); for (const x of [36.9, 40]) assert.ok(seen(eye, { x, y: 1.7, z: -1 }), 'the station is open at the front'); });

test('a shot counts as deadly while the target stands in the ring, and no longer when they step out', () => {
  const w = lab(box); w.add('chandelier', at(0, 3.6, 0)); w.run(0.3); const p = who(w, 0.3, 0); p.freeze = 99; assert.deepEqual(lit(dangers(w), p).map(d => d.kind), ['falls']); p.pos = at(4, 0, 0); assert.equal(lit(dangers(w), p).length, 0);
});

test('somebody walking is judged by where they will be when it lands', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)); w.run(0.3); const p = who(w, -6, 0); p.wander = false; p.goTo(at(6, 0, 0)); let shot = null, was = null; for (let i = 0; i < 400 && !shot; i++) { w.step(); [shot] = lit(dangers(w), p); was = { ...p.pos }; } assert.ok(shot, 'never lit'); assert.ok(ahead(p, shot.wait).x - was.x > 0.2); w.run(0.3); w.shoot(t, shot.part, { x: 0.01, y: 0, z: -1 }); w.run(2.5); assert.ok(p.dead);
});

test('what rolls slowly counts as deadly for whoever is still there when it arrives, not for whoever walks across', () => {
  const w = lab({ min: at(-9, 0, -9), max: at(9, 5, 9) }), t = w.add('signal_cannon', at(0, 0, 6)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.kind === 'slides'), p = who(w, 0, 2); assert.ok(d); assert.ok(lit([d], p).length); p.path = [at(9, 0, 2)]; assert.equal(lit([d], p).length, 0); p.pos = at(-1.6, 0, 2); assert.equal(lit([d], p).length, 0, 'not there yet when the shot is heard');
});
test('snow on the roof does not count as deadly for whoever sees it coming and would be out in time', () => {
  const snowy = Array.from({ length: HOTELS }, (_, k) => evening(k)).filter(c => c.placements.some(p => p.type === 'roof_snow' && p.room === 'terrace')).slice(0, 8); let told = 0, hurt = 0; for (const c of snowy) for (const turn of [0, Math.PI]) for (const side of [-0.85, 0, 0.85]) { const { world: w } = buildWorld(c); w.people.length = 0; w.run(0.3); const d = dangers(w).find(d => d.live && d.kind === 'slides' && d.thing?.def.mount === 'roof'); if (!d) { w.physics.free(); continue; } const far = Math.hypot(d.span.x, d.span.z) + d.r, p = who(w, d.spot.x + side * far, d.spot.z, { y: d.spot.y }); p.freeze = 99; p.yaw = turn; const on = lit([d], p).length > 0; w.shoot(d.thing, d.part, aimAt(d.thing)); w.run(d.wait + 2); told += on; hurt += on && !!p.dead; w.physics.free(); }
  assert.ok(told > 20, `lit only ${told} times`); assert.ok(hurt / told >= 0.95, `${hurt} of ${told}`);
});
test('a blade counts as deadly only for the one it will fly at', () => {
  const w = lab({ min: at(-9, 0, -9), max: at(9, 5, 9) }), t = w.add('shaving_stand', at(0, 0, 3)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.kind === 'blade'), p = who(w, 0.7, 0); assert.ok(catches(d, p)); assert.equal(lit([d], p).length, 1); const q = who(w, 0, -0.5); assert.equal(lit([d], p).length, 0); assert.equal(lit([d], q).length, 1); w.shoot(t, d.part, aimAt(t)); w.run(0.5); assert.ok(q.dead && !p.dead);
});
test('a shot counts as deadly only when it hits both whoever stops at the noise and whoever walks on', () => {
  const d = { verbs: null, room: null, live: true, spot: at(0, 0, 0), span: { x: 0, z: 0 }, r: 0.9, wait: 1 }, p = x => ({ pos: at(x, 0, 0), path: [at(9, 0, 0)], speed: 1.35, traits: {}, room: null }); assert.equal(lit([d], p(-1.8)).length, 0, 'would stop short'); assert.equal(lit([d], p(-1.2)).length, 0, 'would hear the shot and stop short'); assert.equal(lit([d], p(-0.95)).length, 1); assert.equal(lit([d], p(-0.2)).length, 0, 'would walk out'); assert.equal(lit([d], { ...p(-0.88), path: [] }).length, 0, 'only just inside'); assert.equal(lit([d], { ...p(-0.7), path: [] }).length, 1);
});

test('people on their feet and walking step aside from what tips over, so it only counts as deadly for somebody who stands', () => {
  const w = lab(box), t = w.add('grandfather_clock', at(0, 0, -4)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.tips); assert.ok(d); const p = who(w, d.spot.x, d.spot.z); p.freeze = 99; assert.ok(lit(dangers(w), p).some(d => d.tips)); p.freeze = 0; p.path = [at(p.pos.x + 0.1, 0, p.pos.z), at(p.pos.x + 0.2, 0, p.pos.z)]; assert.ok(!lit(dangers(w), p).some(d => d.tips));
});

test('with time running there is the marker over the target and nothing else', () => {
  const { world: w, target } = buildWorld(evening(0, 0, 1)); w.run(5); const { plan, session } = table(w, target); plan.update(0.1, session); assert.equal(on(plan, 'target').length, 1); for (const type of ['danger', 'path']) assert.equal(on(plan, type).length, 0);
  session.mode = 'still'; plan.update(0.1, session); assert.ok(on(plan, 'danger').length > 3); session.mode = 'live'; plan.update(0.1, session); assert.equal(on(plan, 'danger').length, 0); for (let i = 0; i < 40; i++) plan.update(0.1, session); assert.ok([...plan.shown.values()].every(m => m.on)); for (let i = 0; i < 40; i++) plan.update(0.1, null); assert.equal(plan.shown.size, 0);
});

test('time stopped: the way the target is going, and what for', () => {
  const { world: w, target } = buildWorld(evening(1, 0, 2)); for (let i = 0; i < 400 && !(target.path.length > 1 && target.goal?.use); i++) w.run(0.25); assert.ok(target.path.length); const { plan, session } = table(w, target); session.mode = 'still'; plan.update(0.1, session); let [path] = on(plan, 'path'); assert.ok(path); assert.deepEqual(path.points[0], target.pos); assert.deepEqual(path.points.at(-1), target.path.at(-1));
  target.goal.verb = 'drink'; plan.update(0.1, session); [path] = on(plan, 'path'); assert.equal(path.icon, 'sip'); delete target.goal.verb; plan.update(0.1, session); assert.equal(on(plan, 'path')[0].icon, null);
});

test('the crosshair on a wall shows who would come, and only while time is stopped', () => {
  const w = lab(box), p = who(w, 2, -4, { traits: { curious: 0.6, nervous: 0.1 } }); p.target = true; w.run(0.3); const { plan, session } = table(w, p), wall = { kind: 'wall', at: at(0, 1.4, -8.95) }; session.hover = wall; plan.update(0.1, session); assert.equal(on(plan, 'guest').length, 0); session.mode = 'still'; plan.update(0.3, session); const [g] = on(plan, 'guest'); assert.ok(g); assert.ok(g.who === p); assert.notEqual(g.mood, 'afraid'); assert.ok(Math.hypot(g.to.x, g.to.z + 8.95) < 3);
  session.hover = { kind: 'person', person: p, at: at(2, 1.4, 0) }; plan.update(0.3, session); assert.equal(on(plan, 'guest').length, 0); session.hover = wall; session.tool = { id: 'marbles' }; plan.update(0.3, session); assert.equal(on(plan, 'guest').length, 0); session.tool = null; session.hover = null; plan.update(0.3, session); assert.equal(on(plan, 'guest').length, 0);
});

test('the prediction is asked with the thing, the part and the direction, and not again while the crosshair rests', () => {
  const w = lab(box), p = who(w, 2, 0), t = w.add('chandelier', at(0, 3.6, 0)), asked = [], { plan, session, view } = table(w, p, camera(), false, (...a) => { asked.push(a); return { who: p, mood: 'curious', to: at(0, 0, 0) }; }); session.mode = 'still'; session.hover = { kind: 'thing', thing: t, part: 'chain', at: at(0, 4, 0) }; for (let i = 0; i < 20; i++) plan.update(0.05, session); assert.equal(asked.length, 1); assert.ok(asked[0][0] === w && asked[0][2].thing === t && asked[0][2].dir === view.dir); assert.equal(asked[0][2].part, 'chain'); assert.deepEqual(asked[0][1], at(0, 4, 0));
  session.hover = { kind: 'thing', thing: t, part: 'body', at: at(0, 3.4, 0) }; for (let i = 0; i < 4; i++) plan.update(0.05, session); assert.equal(asked.length, 2);
});

test('with a gadget in hand that makes a noise the crosshair shows who comes too, and says which gadget it asks about', () => {
  const w = lab(box), p = who(w, 3, 0, { traits: { curious: 0.6, nervous: 0.1 } }); w.run(0.3); const real = table(w, p); real.session.mode = 'still'; real.session.hover = { kind: 'ground', at: at(-2, 0, 0) }; real.session.tool = { id: 'whistler' }; real.plan.update(0.3, real.session); const [g] = on(real.plan, 'guest'); assert.ok(g?.who === p); assert.ok(Math.hypot(g.to.x + 2, g.to.z) < 1.5);
  real.session.tool = { id: 'winch' }; real.plan.update(0.3, real.session); assert.equal(on(real.plan, 'guest').length, 0); const asked = [], { plan, session } = table(w, p, camera(), false, (...a) => { asked.push(a[2].gadget); return null; }); session.mode = 'still'; session.hover = { kind: 'ground', at: at(-2, 0, 0) }; for (const tool of [null, { id: 'whistler' }, { id: 'thumb' }, { id: 'thumb' }]) { session.tool = tool; plan.update(0.1, session); } assert.deepEqual(asked, [undefined, 'whistler', 'thumb']);
});

test('whoever runs from the same shot is marked besides the one who comes: red over the target, with their own line', () => {
  const w = lab(box), t = who(w, 3, 0), q = who(w, -3, 0), { plan, session } = table(w, t, camera(), false, () => ({ who: q, mood: 'curious', to: at(-1, 0, 0), shots: 1, also: [{ who: t, mood: 'afraid', to: at(8, 0, 0), shots: 1 }] })); session.mode = 'still'; session.hover = { kind: 'ground', at: at(0, 0, 0) }; plan.update(0.3, session);
  const marks = on(plan, 'guest'); assert.deepEqual(marks.map(m => [m.who === t, m.mood]), [[false, 'curious'], [true, 'afraid']]); assert.deepEqual(marks[1].to, at(8, 0, 0)); const drawnSigns = signs(plan, () => { for (let i = 0; i < 3; i++) plan.update(0.1, session); }), icons = drawnSigns.map(s => s.icon); assert.ok(icons.includes('ask') && icons.includes('warn') && icons.includes('arrow'), icons.join(' '));
  session.hover = null; plan.update(0.3, session); assert.equal(on(plan, 'guest').length, 0);
});

test('when a whole room runs, six people at most are marked: whoever comes, the target, then those nearest to the crosshair', () => {
  const w = lab(box), q = who(w, 0, 6), crowd = Array.from({ length: 10 }, (_, i) => who(w, i - 5, -6)), t = who(w, 8, 8), also = [...crowd, t].map(p => ({ who: p, mood: 'afraid', to: at(p.pos.x, 0, 0), shots: 1 })), { plan, session } = table(w, t, camera(), false, () => ({ who: q, mood: 'curious', to: at(0, 0, 5), shots: 1, also }));
  session.mode = 'still'; session.tool = { id: 'thunder' }; session.hover = { kind: 'ground', at: at(-5, 0, -6) }; plan.update(0.3, session); const xs = on(plan, 'guest').map(m => (m.who === q ? 'comes' : m.who === t ? 'target' : m.who.pos.x)); assert.deepEqual(xs, ['comes', 'target', -5, -4, -3, -2]);
});

test('nobody comes: nothing is drawn; somebody but nobody knows who: one question mark at the hole; only after a second shot: two bullets', () => {
  const w = lab(box), p = who(w, 2, 0); let answer = null; const { plan, session } = table(w, p, camera(), false, () => answer), look = (y, a) => { answer = a; session.hover = { kind: 'wall', at: at(0, y, -8.95) }; for (let i = 0; i < 6; i++) plan.update(0.1, session); return on(plan, 'guest'); }; session.mode = 'still'; assert.equal(look(1, null).length, 0);
  const [m] = look(1.5, { who: null, mood: 'unsure', to: null }); assert.ok(m.who === null); assert.deepEqual(m.at, at(0, 1.5, -8.95)); const before = plan.sprites.wanted; const [g] = look(2, { who: p, mood: 'curious', to: at(0, 0, -8), shots: 2 }); assert.equal(g.shots, 2); const two = plan.sprites.wanted; look(2.5, { who: p, mood: 'curious', to: at(0, 0, -8) }); assert.equal(two - plan.sprites.wanted, 2); assert.ok(before < plan.sprites.wanted); look(3, { who: p, mood: 'afraid', to: at(6, 0, 6) }); assert.equal(on(plan, 'guest')[0].mood, 'afraid');
});

test('a mark over whoever heard something: one, two, three, then it fades', () => {
  const w = lab(box), a = who(w, 2, 0), b = who(w, -2, 0), { plan, session } = table(w, a); plan.update(0.1, session); assert.equal(on(plan, 'alert').length, 0);
  for (const level of [1, 2, 3]) { b.alert = level; plan.update(0.1, session); const [m] = on(plan, 'alert'); assert.ok(m.who === b); assert.equal(m.level, level); w.time += 0.5; } for (let i = 0; i < 80; i++) { w.time += 0.1; plan.update(0.1, session); } assert.equal(on(plan, 'alert').length, 0);
  for (const [level, n] of [[2, 0], [0, 0], [1, 1]]) { b.alert = level; plan.update(0.1, session); assert.equal(on(plan, 'alert').length, n); }
});

const scoped = () => { const w = lab(box), t = who(w, 6, 0), c = camera(0, 12, { x: -8, y: 1, z: 0 }), made = table(w, t, c, true); made.plan.update(0.1, made.session); const shot = w.emit('shot', { at: at(-8, 1, 0), loud: 0.4 }); return { w, t, c, shot, ...made }; };
const signs = (plan, run) => { const out = [], { sign } = plan.sprites; plan.sprites.sign = (...a) => { const [p, icon, w, c, , o = {}] = a, at = o.flat ? { x: p.x, y: p.y } : plan.screen(p); out.push({ icon, w, red: c.g < c.r * 0.45, x: at.x + (o.right ?? 0), y: at.y + (o.up ?? 0) }); sign.apply(plan.sprites, a); }; run(); plan.sprites.sign = sign; return out; };

test('a person who will react without a sure place gets the question mark over the head, no line and no spot', () => {
  const w = lab(box), p = who(w, 2, 0); let answer = null; const { plan, session } = table(w, p, camera(), false, () => answer); session.mode = 'still'; const look = (y, a) => { answer = a; session.hover = { kind: 'wall', at: at(0, y, -8.95) }; let seen; for (let i = 0; i < 6; i++) seen = signs(plan, () => plan.update(0.1, session)); return { icons: seen.map(s => s.icon), all: plan.sprites.wanted }; };
  const none = look(1, null), open = look(1.5, { who: p, mood: 'unsure', to: null, shots: 1 }), [m] = on(plan, 'guest'); assert.ok(m.who === p); assert.equal(open.all, none.all + 1); assert.equal(open.icons.filter(i => i === 'ask').length, 1); assert.ok(m.top.y > p.pos.y + 1.4); assert.ok(look(2, { who: p, mood: 'curious', to: at(0, 0, -8), shots: 1 }).all > open.all);
});

test('the mark of a guest right beside the target stands next to the red one, which does not move', () => {
  for (const zoom of [1, 5, 12]) for (const dx of [-0.25, 0, 0.1, 0.4]) for (const what of [1, 2, 3, 'curious', 'afraid', 'two']) { const w = lab(box), t = who(w, 0, 0), g = who(w, dx, -0.4), ask = () => ({ who: g, mood: what === 'afraid' ? 'afraid' : 'curious', to: { x: 3, y: 0, z: 0 }, shots: what === 'two' ? 2 : 1 }), { plan, session } = table(w, t, camera(0, zoom, { x: 0, y: 1, z: 0 }), zoom > 1, ask); const alone = signs(plan, () => plan.update(0.1, session)).find(s => s.icon === 'target'); if (typeof what === 'number') g.alert = what; else { session.mode = 'still'; session.hover = { kind: 'wall', at: { x: 3, y: 1, z: 0 } }; }
    const list = signs(plan, () => { for (let i = 0; i < 3; i++) plan.update(0.1, session); }).slice(-6), red = list.findLast(s => s.icon === 'target'), mark = list.findLast(s => s.icon === 'ask' || s.icon === 'warn'); assert.ok(mark, `${what}`); assert.ok(Math.hypot(red.x - alone.x, red.y - alone.y) < 0.5, 'the red one moved'); assert.ok(Math.max(Math.abs(mark.x - red.x), Math.abs(mark.y - red.y)) >= (mark.w + red.w) / 2 * 0.95, `${what} at ${zoom}x, ${dx} m: ${Math.abs(mark.x - red.x).toFixed(0)} ${Math.abs(mark.y - red.y).toFixed(0)}`); w.physics.free(); }
});

test('red is for the target alone', () => {
  const w = lab(box), t = who(w, 0, 0), g = who(w, 4, 0), { plan, session } = table(w, t, camera(0, 5, { x: 2, y: 1, z: 0 }), true, () => ({ who: g, mood: 'afraid', to: { x: 7, y: 0, z: 0 }, shots: 1 })); for (const level of [1, 2, 3]) { g.alert = level; const list = signs(plan, () => plan.update(0.1, session)); assert.deepEqual(list.filter(s => s.red).map(s => s.icon), ['target'], `level ${level}`); }
  session.mode = 'still'; session.hover = { kind: 'wall', at: { x: 3, y: 1, z: 0 } }; const list = signs(plan, () => plan.update(0.1, session)); assert.ok(list.some(s => s.icon === 'warn')); assert.deepEqual(list.filter(s => s.red).map(s => s.icon), ['target']);
});

test('the question mark without a person stands beside the lines of the crosshair', () => {
  const w = lab(box), t = who(w, -6, 0), { plan, session } = table(w, t, camera(0, 5, { x: 0, y: 1, z: 0 }), true, () => ({ who: null, mood: 'unsure', to: null, shots: 1 })); session.mode = 'still'; session.hover = { kind: 'wall', at: { x: 0, y: 1, z: 0 } }; const m = signs(plan, () => plan.update(0.1, session)).find(s => s.icon === 'ask'); assert.ok(Math.abs(m.x) > m.w / 2 && Math.abs(m.y) > m.w / 2, `${m.x} ${m.y}`);
});

test('what the player causes out of the picture is pointed at from the edge of the scope, for about three seconds', () => {
  const { w, c, shot, plan, session } = scoped(); w.emit('crash', { at: at(7, 1, 0), loud: 0.8, cause: shot }); w.emit('ignite', { at: at(7, 1, 0) }); plan.update(0.1, session); const [m] = on(plan, 'edge'); assert.equal(on(plan, 'edge').length, 1, 'only what the player caused'); assert.equal(m.icon, 'falls'); assert.ok(m.dir.x > 0.9); assert.ok(Math.hypot(m.x * c.aspect, m.y) < 1.3); assert.ok(Math.abs(m.y) < 0.95);
  for (let i = 0; i < 25; i++) plan.update(0.1, session); assert.equal(on(plan, 'edge').length, 1); for (let i = 0; i < 10; i++) plan.update(0.1, session); assert.equal(on(plan, 'edge').length, 0); w.emit('crash', { at: at(-8, 1, 0), loud: 0.8, cause: shot }); plan.update(0.1, session); assert.equal(on(plan, 'edge').length, 0, 'in the picture');
});

test('at most four at the edge: the target first and stronger, then the newest', () => {
  const { w, t, shot, plan, session } = scoped(), b = who(w, 8, 3); w.emit('hurt', { who: t, at: t.pos, cause: shot }); plan.update(0.05, session); for (const [kind, x] of [['crash', 5], ['ignite', 6], ['explosion', 7], ['slipped', 8]]) { w.emit(kind, { at: at(x, 1, 3), who: kind === 'slipped' ? b : undefined, loud: 0.8, cause: shot }); plan.update(0.05, session); }
  const list = on(plan, 'edge'); assert.deepEqual(list.map(m => m.icon).sort(), ['blast', 'fire', 'hurt', 'slips']); assert.ok(list.find(m => m.icon === 'hurt').strong); assert.ok(!list.find(m => m.icon === 'fire').strong); for (const [i, m] of list.entries()) for (const o of list.slice(i + 1)) assert.ok(Math.hypot(m.x - o.x, m.y - o.y) > 0.05);
});

test('one icon for each person or thing, the worst that happened to them, and it stays while time is stopped', () => {
  const { w, t, shot, plan, session } = scoped(); for (const kind of ['slipped', 'death', 'hurt']) { w.emit(kind, { who: t, at: t.pos, cause: shot }); plan.update(0.05, session); } assert.deepEqual(on(plan, 'edge').map(m => m.icon), ['dead']); session.mode = 'still'; for (let i = 0; i < 60; i++) plan.update(0.1, session); assert.equal(on(plan, 'edge').length, 1); session.mode = 'live'; for (let i = 0; i < 40; i++) plan.update(0.1, session); assert.equal(on(plan, 'edge').length, 0);
});

test('somebody on their way over is announced too', () => { const { w, t, shot, plan, session } = scoped(); w.emit('lured', { who: t, at: t.pos, to: at(-8, 0, 0), mood: 'curious', cause: shot }); plan.update(0.05, session); const [m] = on(plan, 'edge'); assert.equal(m.icon, 'ask'); assert.ok(m.strong); });

test('what falls and misses gets a line to whoever it missed', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 2, 0), { plan, session } = table(w, p); plan.update(0.1, session); const shot = w.emit('shot', { at: at(0, 4, 0), loud: 0.4 }); w.emit('missed_by', { thing: t, who: p, distance: 1.1, at: t.pos, cause: shot }); plan.update(0.1, session);
  assert.ok(on(plan, 'missed')[0].who === p); assert.equal(on(plan, 'edge').length, 0); for (let i = 0; i < 40; i++) plan.update(0.1, session); assert.equal(on(plan, 'missed').length, 0);
});

test('icons keep off the target, off each other and out of the strip with the words', () => {
  const body = { x: 0, y0: -60, y1: 40, r: 14 }, list = [{ x: 2, y: -10, r: 20 }, { x: 5, y: 0, r: 15 }, { x: -3, y: 30, r: 15 }, { x: 200, y: 440, r: 15 }, { x: 208, y: 430, r: 20 }], from = list.map(b => ({ ...b })); settle(list, body);
  for (const [i, a] of list.entries()) { const y = Math.min(body.y1, Math.max(body.y0, a.y)); assert.ok(Math.hypot(a.x - body.x, a.y - y) >= a.r + body.r - 1, `${i} on the target`); assert.ok(a.y + a.r <= TOP + 0.5, `${i} under the words`); for (const b of list.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1, 'on each other'); assert.ok(Math.hypot(a.x - from[i].x, a.y - from[i].y) < 110, 'too far away'); }
  const free = [{ x: 90, y: 5, r: 15 }]; settle(free, body); assert.deepEqual(free, [{ x: 90, y: 5, r: 15 }]);
  const card = { x0: 36, x1: 326, y0: -130, y1: -26 }, under = [{ x: 40, y: -50, r: 14 }, { x: 180, y: -80, r: 18 }, { x: 300, y: -120, r: 14 }, { x: 560, y: 260, r: 15 }]; settle(under, body, { card, rim: 560 });
  for (const [i, a] of under.entries()) { const x = Math.min(card.x1, Math.max(card.x0, a.x)), y = Math.min(card.y1, Math.max(card.y0, a.y)); assert.ok(Math.hypot(a.x - x, a.y - y) >= a.r - 1, `${i} under the text`); assert.ok(Math.hypot(a.x, a.y) + a.r <= 561, `${i} outside the glass`); }
});

test('what would hit the target keeps its icon at the rim when the part to shoot is above the picture', () => {
  const tall = { min: at(-9, 0, -9), max: at(9, 9, 9) }, w = lab(tall), t = w.add('chandelier', at(0, 7.2, 0)), p = who(w, 0.3, 0), c = camera(0, 12, { x: 0, y: 1, z: 0 }), { plan, session } = table(w, p, c, true); w.run(0.2); assert.equal(place(c, t.pos, true), null); session.mode = 'still'; for (let i = 0; i < 4; i++) plan.update(0.1, session);
  const [m] = on(plan, 'danger').filter(m => m.d.thing === t); assert.ok(m, 'the chandelier is marked'); const b = plan.badges.find(b => b.m === m); assert.ok(Math.hypot(b.x, b.y) + b.r <= 1.34 * 450 && b.y > 200 && b.y + b.r <= TOP + 1, `${b.x} ${b.y}`);
  p.pos.x = 8; w.run(0.05); plan.update(0.3, session); plan.update(0.3, session); assert.ok(!on(plan, 'danger').some(m => m.away && !m.strong));
});

test('only what kills now counts as deadly: fire, slow things and mere bruises are shown as dangers like the rest', () => {
  const d = { kind: 'falls', thing: { pos: at(0, 3, 0) }, part: null, spot: at(0, 0, 0), span: { x: 0, z: 0 }, r: 1, room: null, live: true, wait: 0.5 }, p = { pos: at(0, 0, 0), path: [], room: null, using: null, goal: null }; assert.equal(lit([d], p).length, 1); for (const more of [{ kind: 'fire', wait: 0.2 }, { wait: 20 }, { kind: 'gas', wait: 43 }, { mild: true }]) { assert.equal(lit([{ ...d, ...more }], p).length, 0, JSON.stringify(more)); const [m] = rank([{ ...d, ...more }], p); assert.ok(m.strong); }
  assert.equal(lit([{ ...d, wait: 4.5 }], p).length, 1);
});

test('a danger on the way of the target never goes without its mark, not even up in the strip with the words or next to another', () => {
  const tall = { min: at(-9, 0, -9), max: at(9, 9, 9) }, w = lab(tall), high = w.add('chandelier', at(0, 5.6, 0)), next = w.add('hanging_pans', at(0.5, 5.7, 0)), p = who(w, -4, 0), look = y => camera(0, 6, { x: 0, y, z: 0 }); p.path = [at(4, 0, 0)]; w.run(0.1); p.path = [at(4, 0, 0)]; let cut = 0, blind = 0;
  for (let y = 0; y < 8; y += 0.15) { const c = look(y), q = place(c, high.pos, true), floor = place(c, { x: 0, y: 0, z: 0 }, true), list = choose(dangers(w, c.position), p, { camera: c, scoped: true, spot: t => t.pos }); if (!q && !floor) continue; if (q && q.y * 450 > TOP - 20) cut++; if (q && !floor) blind++; for (const t of [high, next]) assert.ok(list.some(m => m.d.thing === t), `${t.type} without a mark, looking at ${y.toFixed(2)} m`); }
  assert.ok(cut > 0, 'never in the strip'); assert.ok(blind > 0, 'always with the floor in view'); w.physics.free();
});

test('a few steps to go: the icon alone, no line and no arrow on the target', () => {
  const w = lab(box), p = who(w, 0, 0), { plan, session } = table(w, p, camera(0, 5, { x: 0, y: 1, z: 0 }), true); session.mode = 'still'; const drawn = to => { p.path = [at(to, 0, 0)]; plan.shown.clear(); let lines = 0, arrows = 0; const { line, sign } = plan.sprites; plan.sprites.line = (...a) => { lines++; line.apply(plan.sprites, a); }; plan.sprites.sign = (...a) => { if (a[1] === 'arrow') arrows++; sign.apply(plan.sprites, a); }; plan.update(0.1, session); Object.assign(plan.sprites, { line, sign }); return [lines, arrows]; };
  assert.deepEqual(drawn(0.25), [0, 0]); const [lines, arrows] = drawn(5); assert.ok(lines > 0); assert.equal(arrows, 1);
});

test('in every picture the icons keep off the target, and nothing under the words is marked', () => {
  for (let i = 0; i < 5; i++) for (const zoom of [1, 3, 5]) { const { world: w, target } = buildWorld(evening(i, 0, 1 + i)); w.run(8 + i); const c = camera(target.pos.x * 0.4, zoom, zoom > 1 ? { ...target.pos, y: target.pos.y + 1 } : null), { plan, session } = table(w, target, c, zoom > 1); session.mode = 'still'; for (let n = 0; n < 3; n++) plan.update(0.1, session);
    const list = plan.badges, body = plan.body; assert.ok(list.length > 1); for (const [k, a] of list.entries()) { assert.ok(a.y + a.r <= TOP + 1); const y = Math.min(body.y1, Math.max(body.y0, a.y)); assert.ok(Math.hypot(a.x - body.x, a.y - y) > a.r + body.r - 3, `evening ${i} at ${zoom}x: ${a.m.icon ?? a.m.d.thing?.type} covers the target`); for (const b of list.slice(k + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 0.85); if (zoom > 1) assert.ok(a.x + a.r < 38 || a.x - a.r > 324 || a.y - a.r > -28 || a.y + a.r < -128, `evening ${i} at ${zoom}x: ${a.m.icon ?? a.m.d.thing?.type} under the text`); } w.physics.free(); }
});

test('the same evening with and without the planning view', () => {
  const run = look => { const { world: w, target } = buildWorld(evening(2, 0, 3)), said = [], { plan, session } = table(w, target); w.listeners.push(e => said.push(`${e.kind} ${e.time.toFixed(3)}`)); for (let i = 0; i < 1500; i++) { w.step(); if (i === 300 || i === 700) { const t = [...w.things.values()].find(t => t.room === target.room && !t.gone && t.has('support')); if (t) w.shoot(t, Object.values(t.parts).find(p => p.role === 'support').name, { x: 0, y: 0, z: -1 }); } if (look && i % 5 === 0) { session.mode = i % 40 < 20 ? 'still' : 'live'; session.hover = { kind: 'wall', at: { x: target.pos.x + 1, y: target.pos.y + 1.4, z: target.pos.z - 1 } }; plan.update(DT * 5, session); } } return [said, w.nextId, w.random(), w.people.map(p => p.pos)]; };
  assert.deepEqual(run(true), run(false));
});

test('drawing never needs more room than was set aside', () => {
  const { world: w, target } = buildWorld(evening(3, 0, 4)), { plan, session } = table(w, target); plan.update(0.1, session); session.mode = 'still'; for (const p of w.people) p.alert = 2; session.hover = { kind: 'wall', at: { x: target.pos.x, y: target.pos.y + 1, z: target.pos.z - 1 } }; for (let i = 0; i < 12; i++) { plan.update(0.1, session); assert.ok(plan.sprites.wanted <= plan.sprites.max, `${plan.sprites.wanted} sprites`); assert.ok(plan.rings.wanted <= plan.rings.max, `${plan.rings.wanted} rings`); }
});

test('the edge of the picture: the round glass when scoped, the window when not', () => { const c = camera(), p = (x, y) => new THREE.Vector3(x, y, 0.9).unproject(c); assert.ok(place(c, p(0.9, 0), false)); assert.equal(place(c, p(0.9, 0), true), null); assert.equal(place(c, p(1.2, 0), false), null); });

test('marks at the lower edge stay above the row of gadgets, through the scope too, and still do not touch each other', () => {
  const low = -HALF + 122, body = { x: 0, y0: -60, y1: 40, r: 14 }; for (const more of [{}, { card: { x0: 36, x1: 326, y0: -130, y1: -26 }, rim: 560 }]) {
    const list = [{ x: -200, y: -400, r: 18 }, { x: -190, y: -395, r: 15 }, { x: -75, y: -360, r: 18 }, { x: 330, y: -430, r: 14 }, { x: 500, y: 100, r: 15 }]; settle(list, body, { low, ...more }); for (const [i, a] of list.entries()) { assert.ok(a.y - a.r >= low - 0.01, `${i}: ${a.y}`); for (const b of list.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 0.5); }
  }
});

test('the signs over a head and the pointers at the edge stay above the gadgets and the hint too', () => {
  const low = -HALF + 118, at5 = y => camera(0, 5, { x: 0, y, z: 0 }), run = y => { const w = lab(box), t = who(w, 0, 0), g = who(w, 3, 0), { plan, session } = table(w, t, at5(y), true); t.alert = 2; g.alert = 1; plan.update(0.1, session); w.time += 0.5; return { plan, list: signs(plan, () => plan.update(0.1, session)), head: p => plan.screen(session.whereabouts(p)).y, t, g }; };
  const free = run(1), deep = [6.4, 6.9, 7.3, 7.7].map(run); for (const [i, { list, head, t }] of deep.entries()) { assert.ok(head(t) > -HALF && head(t) < low + 40, `${i}: ${head(t)}`); assert.equal(list.length, 3); for (const s of list) assert.ok(s.y - s.w / 2 >= low - 1, `${i} ${s.icon} ${s.y - s.w / 2}`); }
  const over = ({ list }) => list.find(s => s.icon === 'ask' && s.w > 34).y - list.find(s => s.icon === 'target').y; for (const d of deep) assert.ok(Math.abs(over(d) - over(free)) < 0.5); const gone = run(10); assert.ok(gone.head(gone.t) < -HALF - 100); assert.ok(gone.list.every(s => s.y < -HALF), 'nobody in the picture, no sign in it');
  const { w, shot, plan, session } = scoped(); for (const x of [-2, 0, 2]) w.emit('crash', { at: at(x, -14, 0), loud: 0.8, cause: shot }); const marks = []; const { badge } = plan.sprites; plan.sprites.badge = (p, icon, size, ...rest) => { marks.push({ x: p.x * HALF * 16 / 9, y: p.y * HALF, size }); badge.call(plan.sprites, p, icon, size, ...rest); }; plan.update(0.1, session); assert.equal(marks.length, 3); for (const [i, m] of marks.entries()) { assert.ok(m.y - m.size / 2 >= low, `${m.y}`); for (const o of marks.slice(i + 1)) assert.ok(Math.hypot(m.x - o.x, m.y - o.y) >= (m.size + o.size) / 2 - 1); }
});

test('a pointer at the edge steps aside for the signs over a head', () => {
  for (const y of [6.4, 6.9, 7.3]) for (const x of [-0.4, 0, 0.3]) {
    const w = lab(box), t = who(w, 0, 0), { plan, session } = table(w, t, camera(0, 5, { x: 0, y, z: 0 }), true), shot = w.emit('shot', { at: at(0, 0, 0) }); t.alert = 2; plan.update(0.1, session); w.time += 0.5; w.emit('crash', { at: at(x, -14, 0), loud: 0.8, cause: shot }); const marks = [], { badge } = plan.sprites; plan.sprites.badge = (p, icon, size, ...rest) => { marks.push({ x: p.x * HALF * 16 / 9, y: p.y * HALF, w: size }); badge.call(plan.sprites, p, icon, size, ...rest); };
    const heads = signs(plan, () => plan.update(0.1, session)).filter(s => ['ask', 'target'].includes(s.icon)); assert.equal(marks.length, 1); assert.equal(heads.length, 2); for (const h of heads) assert.ok(Math.hypot(h.x - marks[0].x, h.y - marks[0].y) >= (h.w + marks[0].w) / 2, `${y} ${x} ${h.icon} ${Math.hypot(h.x - marks[0].x, h.y - marks[0].y)}`);
  }
});

test('the icon for thin ice sits at the ring, not in the middle of the lake', () => {
  const { world: w } = buildWorld(evening(7)); w.people.length = 0; w.run(0.3); const lake = [...w.things.values()].find(t => t.type === 'frozen_lake'), hole = dangers(w).find(d => d.thing === lake && d.live), p = who(w, hole.spot.x, hole.spot.z - 1.5, { target: true }); p.freeze = 99;
  const { plan, session } = table(w, p); session.mode = 'still'; plan.update(0.1, session); const m = on(plan, 'danger').find(m => m.d.thing === lake && m.d.live); assert.ok(m); assert.ok(Math.hypot(m.at.x - m.d.spot.x, m.at.z - m.d.spot.z) < 0.1); assert.ok(Math.hypot(m.at.x - lake.pos.x, m.at.z - lake.pos.z) > 1); w.physics.free();
});

test('a shot counts as deadly for a target who lies on the floor, and the fall kills them there', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3, 0)), p = who(w, 0, 0, { target: true }); w.run(0.3); p.goTo(at(3, 0, 3)); p.knock(9, null); w.run(0.2); assert.ok(p.down > 0);
  const now = lit(dangers(w), p).filter(d => d.thing === t); assert.equal(now.length, 1); w.shoot(t, now[0].part, { x: 0, y: 0, z: -1 }); w.run(3); assert.ok(p.dead); w.physics.free();
});

test('the cable car keeps its mark while it hangs over the valley, at the floor of the car', () => {
  let seen = 0; for (const s of [3, 8, 14, 20]) {
    const w = lab({ outdoors: true }), c = w.add('cable_car', at(0, 1, -10)), p = who(w, 0, -7, { target: true }); p.goUse(c, 'ride'); for (let k = 0; k < 60 && !p.using; k++) w.run(0.2); assert.ok(p.using?.thing === c); p.using.left = 60; w.run(s);
    const d = dangers(w).find(d => d.use === c && d.part === 'hanger'); assert.ok(d, `${s} s, ${c.pos.y.toFixed(1)} m`); assert.ok(Math.abs(d.spot.y - p.pos.y) < 0.05 || c.pos.y < 4, `${d.spot.y} ${p.pos.y}`); if (lit([d], p).length) { seen++; w.shoot(c, 'hanger', { x: 0, y: 0, z: -1 }); w.run(5); assert.ok(p.dead, `${s}`); } w.physics.free();
  }
  assert.ok(seen >= 3, `${seen}`);
});

const sight = () => { const w = lab(box), t = w.add('chandelier', at(0, 3, 0)), p = who(w, 6, 6, { target: true }); w.run(0.3); const part = 'chain', on_ = { thing: t, part }, { plan, session } = table(w, p), rays = []; let answer = on_; session.aim.cast = (from, dir, help) => { rays.push(help); return answer; }; return { w, t, plan, session, rays, on_, say: a => (answer = a), sees: () => { plan.time += 1 / 60; return plan.reaches(session, on_, t.pos); } }; };
test('a part is only pointed at when a bullet from where the player stands reaches it; somebody who walks through the line changes nothing, a wall does', () => {
  const { w, t, on_, say, sees, plan } = sight(); for (const blocked of [{ kind: 'wall' }, { thing: t, part: 'nothing of the kind' }, null]) { say(blocked); plan.clear(); for (let i = 0; i < 40; i++) assert.ok(!sees()); }
  say(on_); for (let i = 0; i < 20; i++) sees(); const go = s => { for (let i = 0; i < s * 60; i++) if (!sees()) return false; return true; }; assert.ok(go(1)); say({ kind: 'person' }); assert.ok(go(0.2)); say(on_); assert.ok(go(1)); say({ kind: 'wall' }); assert.ok(!go(0.6)); w.physics.free();
});
test('the rifle is asked at most once per frame for each part, with its help for small parts, and seldom while it hits', () => {
  const { w, rays, say, sees } = sight(); sees(); rays.length = 0; for (let i = 0; i < 60; i++) sees(); assert.ok(rays.length <= 12 && rays.length >= 5, `${rays.length}`); assert.ok(rays.every(h => h === true)); say(null); for (let i = 0; i < 60; i++) { const n = rays.length; sees(); assert.ok(rays.length - n <= 1); } w.physics.free();
});
test('a part of which only a corner shows is found within a second and not lost again', () => {
  for (const [x0, y0] of [[0.3, 0.1], [-0.45, -0.25], [0.05, 0.2]]) {
    const { w, t, plan, session, on_, sees } = sight(), from = plan.view.camera.position; plan.stage.effects.known.set(t.type, { parts: { [on_.part]: { x: 0, y: 0, z: 0, hx: 0.5, hy: 0.3, hz: 0.1 } } });
    session.aim.cast = (eye, dir) => { const s = (t.pos.z - from.z) / dir.z, x = from.x + dir.x * s - t.pos.x, y = from.y + dir.y * s - t.pos.y; return Math.abs(x - x0) < 0.1 && Math.abs(y - y0) < 0.075 ? on_ : { kind: 'wall' }; };
    let first = null, dark = 0; for (let i = 0; i < 240; i++) if (sees()) first ??= i; else if (first !== null) dark++; assert.ok(first !== null && first < 60, `${x0} ${first}`); assert.equal(dark, 0, `${x0}`); w.physics.free();
  }
});

test('a ring means death for whoever stands in it now, everything else is a sign without a ring', () => {
  const base = { kind: 'falls', part: null, room: null, live: true, mild: false, wait: 0.5 }; assert.ok(ready(base)); for (const more of [{ live: false }, { mild: true }, { kind: 'fire' }, { wait: 9 }]) assert.ok(!ready({ ...base, ...more }), JSON.stringify(more));
  const w = lab(box); w.add('chandelier', at(0, 3.6, 0)); w.add('static_machine', at(5, 0, 0)); const p = who(w, 0.3, 0, { target: true }); p.freeze = 99; w.run(0.3); const { plan, session } = table(w, p); session.mode = 'still'; const hoops = []; plan.rings.hoop = d => hoops.push(d); for (let i = 0; i < 20; i++) plan.update(1 / 60, session); assert.ok(hoops.length > 0 && hoops.every(ready)); assert.ok(on(plan, 'danger').some(m => !ready(m.d)), 'the sign stays'); w.physics.free();
});
test('the ring rises when the noise would bring the target into it', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 5, 0, { target: true }); p.freeze = 99; w.run(0.3); let to = at(0, 0, 0); const { plan, session } = table(w, p, camera(), false, () => ({ who: p, mood: 'curious', to })), meant = x => { to = at(x, 0, 0); session.hover = { kind: 'ground', at: to }; for (let i = 0; i < 5; i++) plan.update(1 / 60, session); return on(plan, 'danger').find(m => m.d.thing === t).meant; };
  session.mode = 'still'; session.tool = { id: 'whistler' }; assert.ok(meant(0)); assert.ok(!meant(3)); w.physics.free();
});
const aim = (thing, part) => ({ kind: 'thing', thing, part, at: { ...thing.pos } });
test('with time running a skull stands over whoever else would die of what the crosshair is on, with time stopped also over whoever stands under what is marked', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 0.3, 0, { target: true }), q = who(w, -0.3, 0), r = who(w, 4, 0); for (const x of [p, q, r]) x.freeze = 99; w.run(0.3); const look = (mode, hover, tool = null) => { const { plan, session } = table(w, p, camera(), false, () => null); Object.assign(session, { mode, hover, tool }); for (let i = 0; i < 20; i++) plan.update(1 / 60, session); return on(plan, 'doomed').map(m => m.who); };
  for (const mode of ['live', 'focus', 'fast', 'still']) { const seen = look(mode, aim(t, 'chain')); assert.ok(seen.length === 1 && seen[0] === q, mode); } for (const [hover, tool] of [[null], [{ kind: 'wall', at: at(0, 1, -8.95) }], [aim(t, 'frame')], [aim(t, 'chain'), { id: 'whistler' }], [aim(t, 'chain'), { id: 'thumb' }]]) assert.equal(look('live', hover, tool).length, 0, `${hover?.part ?? hover?.kind} ${tool?.id}`); assert.ok(look('still', null)[0] === q);
  p.pos = at(8, 0, 8); assert.ok(look('live', aim(t, 'chain'))[0] === q, 'wherever the target is'); w.shoot(t, 'chain', { x: 0, y: 0, z: -1 }); w.run(2); assert.ok(q.dead && !r.dead); w.physics.free();
});
test('with a gadget in hand that leaves the thing alone, the crosshair still shows where it would land, but nobody under it has a skull instead of their question mark', () => {
  const w = lab(box), t = w.add('chandelier', at(6, 3.6, -6)), p = who(w, -7, 7, { target: true }), q = who(w, 6, -6); q.freeze = 99; w.run(0.3); const { plan, session } = table(w, p, camera(), false, () => ({ who: q, mood: 'curious', to: at(5, 0, -5), shots: 1 })), look = id => { Object.assign(session, { mode: 'still', hover: aim(t, 'chain'), tool: id && { id } }); for (let i = 0; i < 20; i++) plan.update(1 / 60, session); assert.ok(on(plan, 'danger').find(m => m.d.thing === t)?.strong); return ['doomed', 'guest'].map(type => on(plan, type).length); }; assert.deepEqual(look('whistler'), [0, 1]); assert.deepEqual(look(null), [1, 0]); w.physics.free();
});
test('with the remote in hand the skull is there from any part of the machine, over whoever has a hand in it', () => {
  const w = lab(box), t = w.add('shoe_polisher', at(0, 0, 0)), q = who(w, 2, 0), p = who(w, 8, 8, { target: true }); w.run(0.3); assert.ok(doing(w, q, t, 'shine')); const { plan, session } = table(w, p), seen = (part, id) => { Object.assign(session, { hover: aim(t, part), tool: id && { id } }); plan.update(0.3, session); return on(plan, 'doomed').some(m => m.who === q); }; assert.ok(!seen('case', null), 'a bullet has to hit the brushes'); assert.ok(seen('brushes', null)); assert.ok(seen('case', 'thumb'), 'the remote works from any part'); assert.ok(!seen('case', 'winch'));
  fire(w, 'thumb', { thing: t, part: 'case', at: t.pos }); w.run(2); assert.ok(q.dead); w.physics.free(); const v = lab(box), s = v.add('shoe_polisher', at(0, 0, 0)), g = who(v, 0.65, -3); v.run(0.3); g.goTo(at(0.65, 0, 3)); let bullet = 0, remote = 0; for (let i = 0; i < 40; i++) { v.run(0.1); const list = dangers(v).filter(d => d.thing === s); bullet += lit(list, g).length; remote += lit(list.filter(d => does(v, d, 'thumb')), g).length; } assert.ok(bullet > 0); assert.ok(remote > 0); v.physics.free();
});
test('while time runs the hotel is only searched for dangers while the crosshair is on a thing', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 0.3, 0, { target: true }); w.run(0.3); const { plan, session } = table(w, p); let asked = 0; const run = hover => { session.hover = hover; asked = 0; for (let i = 0; i < 60; i++) { w.run(1 / 60); const was = plan.list; plan.update(1 / 60, session); asked += !!plan.list && plan.list !== was; } return asked; }; assert.equal(run(null), 0); assert.equal(run({ kind: 'wall', at: at(0, 1, -8.95) }), 0); const n = run(aim(t, 'chain')); assert.ok(n >= 4 && n <= 6, `${n} times in a second`); w.physics.free();
});
test('time stopped: whatever the crosshair is on shows its mark at full strength, however far it is from the target and however many others there are, and never more than seven', () => {
  const w = lab(box), near = Array.from({ length: MOST + 2 }, (_, i) => w.add('chandelier', at(i - 4, 3.6, 1))), t = w.add('chandelier', at(7.5, 3.6, -8)), p = who(w, 0, 1, { target: true }); w.run(0.3); const { plan, session } = table(w, p, camera(), false, () => null); session.mode = 'still'; const look = hover => { session.hover = hover; for (let i = 0; i < 20; i++) plan.update(1 / 60, session); return on(plan, 'danger'); }, own = l => l.find(m => m.d.thing === t);
  assert.ok(!own(look(null))); assert.equal(look(null).length, MOST); assert.ok(!own(look(aim(t, 'frame'))), 'this part does nothing'); const list = look(aim(t, 'chain')), m = own(list); assert.ok(m?.strong); assert.equal(list.length, MOST); const rows = m => ink(plan, () => plan.danger(m, 1, 1)).map(({ w, look, tint, ring }) => ({ w, look, tint, ring })), other = list.find(o => near.includes(o.d.thing)), flat = l => l.filter(r => r.ring || r.look[0] !== 1 || r.look[3]); assert.deepEqual(flat(rows({ ...m, badge: other.badge })), flat(rows(other)), 'drawn like one beside the target'); assert.ok(rows(m).some(r => r.ring)); assert.ok(!own(look(null)), 'gone with the crosshair'); w.physics.free();
});
test('time stopped: anything in the hotel that does something can be pointed at, and the mark is the one of that very part', () => {
  let parts = 0, moved = 0; for (const i of [0, 3]) { const { world: w, target } = buildWorld(evening(i)); w.run(6); const { plan, session } = table(w, target, camera(), false, () => null), all = dangers(w).filter(d => d.thing && d.part); session.mode = 'still'; plan.angry = () => null; plan.update(0.3, session); const before = new Map(on(plan, 'danger').map(m => [m.d.thing, m.d.part]));
    for (const { thing, part } of new Map(all.map(d => [`${d.thing.id} ${d.part}`, d])).values()) { session.hover = aim(thing, part); plan.update(1 / 60, session); const l = on(plan, 'danger'), m = l.find(m => m.d.thing === thing); assert.ok(m?.strong && m.d.part === part, `${thing.type} ${part}`); assert.ok(l.length <= MOST); assert.ok(m.badge); parts++; moved += before.has(thing) && before.get(thing) !== part; } w.physics.free(); }
  assert.ok(parts > 100, `${parts} parts`); assert.ok(moved > 0, 'never a second part of something marked');
});
test('what the crosshair is on keeps its mark although the middle of the part is behind a wall', () => {
  const eye = { x: 0, y: 10.4, z: 103 }, hidden = at(-17, 4.7, -0.5), thing = { pos: hidden }, d = { kind: 'falls', thing, part: 'chain', spot: at(-17, 3.4, -0.5), span: { x: 0, z: 0 }, r: 1, room: null, live: true, wait: 0.5, verbs: null }, target = { pos: at(-16, 3.4, -0.5), path: [], room: null }; assert.ok(!seen(eye, hidden)); const c = camera(); assert.equal(choose([d], target, { camera: c }).length, 0); const [m] = choose([d], target, { camera: c, hover: aim(thing, 'chain') }); assert.ok(m?.d === d); assert.equal(choose([d], target, { camera: c, hover: aim(thing, 'frame') }).length, 0);
});
test('what only hurts whoever uses it has a sign and no ring, whether somebody uses it, is on the way or nobody cares', () => {
  const w = lab(box), t = w.add('hot_tub', at(0, 0, 0)), p = who(w, 5, 0, { target: true }); w.run(0.3); const { plan, session } = table(w, p), look = () => { session.hover = aim(t, 'jets'); plan.clear(); plan.update(0.3, session); const m = on(plan, 'danger').find(m => m.d.thing === t && m.d.part === 'jets'); assert.ok(m?.strong); return ink(plan, () => plan.danger({ ...m, badge: { x: 0, y: 0, r: 20 } }, 1, 1)).map(({ w, look, tint, ring }) => ({ w, look, tint, ring })); }; session.mode = 'still';
  const free = look(); assert.ok(free.length > 0 && !free.some(r => r.ring)); p.goUse(t, 'bathe'); w.run(0.2); assert.ok(p.goal?.use === t && !p.using); assert.deepEqual(look(), free, 'on the way'); assert.ok(doing(w, p, t, 'bathe')); assert.ok(lit(dangers(w), p).some(d => d.part === 'jets')); assert.deepEqual(look(), free, 'in it'); w.physics.free();
});
test('what comes down somewhere else has its sign there, and from outside the picture an arrow points to it', () => {
  let tried = 0; for (let i = 0; i < 24 && !tried; i++) { const { world: w, target } = buildWorld(evening(i)); w.run(0.3); const d = dangers(w).find(d => d.kind === 'slides' && d.thing?.def.mount === 'roof' && elsewhere(d)); if (!d) { w.physics.free(); continue; } tried++; const { plan, session } = table(w, target, camera(d.thing.pos.x)); assert.ok(!elsewhere(dangers(w).find(x => x.kind === 'falls' && x.thing.room === x.room)));
    session.mode = 'still'; plan.world = w; plan.shown.set('x', { d, at: d.thing.pos, strong: false, score: 1, type: 'danger', fade: 1, on: true }); plan.draw(session); const b = plan.badges.find(b => b.m.d === d), low = plan.screen(d.spot), high = plan.screen(d.thing.pos); assert.ok(Math.abs(b.y - low.y) < Math.abs(b.y - high.y));
    const near = table(w, target, camera(d.thing.pos.x, 8, d.thing.pos), true); near.session.mode = 'still'; near.session.hover = { kind: 'thing', thing: d.thing, part: d.part, at: d.thing.pos }; near.plan.update(0.1, near.session); assert.ok(on(near.plan, 'edge').some(m => m.dir.y < 0)); w.physics.free(); } assert.ok(tried);
});
test('after a miss the ring stays for a moment, with a line from its edge to where the target stood', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 2, 0, { target: true }); p.freeze = 99; w.run(0.3); const ring = dangers(w).find(d => d.thing === t), { plan, session } = table(w, p); plan.update(0.1, session); w.emit('missed_by', { thing: t, who: p, distance: 1.1, at: at(0.9, 0, 0), stood: at(2, 0, 0), ring }); p.pos.x = 5; const hoops = [], lines = []; plan.rings.hoop = d => hoops.push(d); plan.sprites.line = (a, b) => lines.push([a, b]); for (let i = 0; i < 10; i++) plan.update(0.05, session);
  assert.ok(hoops.some(d => d === ring)); const [a, b] = lines.at(-1); assert.ok(Math.abs(a.x - 0.9) < 0.01 && Math.abs(b.x - 2) < 0.01, `${a.x} ${b.x}`); w.physics.free();
});
test('while time is stopped a question mark is always the forecast, never the news of the last shot', () => {
  const { w, t, shot, plan, session } = scoped(); for (const kind of ['lured', 'alarmed']) w.emit(kind, { who: t, at: t.pos, to: at(-8, 0, 0), mood: 'curious', cause: shot }); plan.update(0.05, session); assert.equal(on(plan, 'edge').length, 1); session.mode = 'still'; plan.ask = () => ({ who: t, mood: 'curious', to: at(-8, 0, 0) }); session.hover = { kind: 'ground', at: at(-8, 0, 0) }; plan.update(0.05, session); assert.equal(on(plan, 'edge').length, 0); assert.equal(on(plan, 'guest').length, 1);
  session.mode = 'live'; plan.update(0.05, session); assert.equal(on(plan, 'edge').length, 1); w.emit('death', { who: t, at: t.pos, cause: shot }); session.mode = 'still'; plan.update(0.05, session); assert.ok(on(plan, 'edge').some(m => m.icon === 'dead'), 'a death stays');
});
test('through the scope the gong carries the sign of a clause that needs everybody together, and only while ringing it would do something', () => {
  const w = lab(box), t = w.add('dinner_gong', at(0, 0, 0)), p = who(w, 3, 0, { target: true }); p.freeze = 99; w.run(0.3); const look = (id, scoped, mode = 'live') => { const { plan, session } = table(w, p, camera(0, 5, t.pos), scoped); Object.assign(session, { mode, offer: { clause: { id } } }); plan.update(0.1, session); return on(plan, 'clause'); };
  for (const mode of ['live', 'still']) { const [m] = look('gathering', true, mode); assert.ok(m?.thing === t); assert.equal(m.icon, 'gathering'); assert.ok(ICONS.includes(m.icon)); } assert.equal(look('gathering', false).length, 0); assert.equal(look('alone', true).length, 0); t.called = w.time; assert.equal(look('gathering', true).length, 0); w.physics.free();
});
const feud = () => { const w = lab(box), a = who(w, 7, 0, { name: 'Ada' }), b = who(w, -1.2, 0, { name: 'Bo', target: true }), t = w.add('porcelain_vase', at(0.2, 0, 0.9)); t.owner = a; return { w, a, b, t, aim: { kind: 'thing', thing: t, part: 'body', at: { ...t.pos } } }; };
test('aimed at a thing that somebody owns: he carries the sign of anger, his way leads to whom he blames, and a skull is over them if the push would kill them, unless they are the target', () => {
  const { w, a, b, t, aim } = feud(), f = w.add('fireplace', at(-2.6, 0, 0)); f.lit = true; a.freeze = b.freeze = 99; w.run(0.2); const { plan, session } = table(w, b), look = more => { Object.assign(session, { mode: 'still', hover: aim, tool: null }, more); plan.update(0.1, session); return on(plan, 'rage'); };
  const [m] = look(); assert.ok(m?.who === a && m.blames === b && !m.late); assert.ok(m.points.length > 0); assert.ok(m.push); assert.equal(on(plan, 'doomed').length, 0, 'the target has no skull'); assert.ok(ICONS.includes('fury')); assert.ok(!on(plan, 'guest').some(g => g.who === a), 'one sign over his head');
  assert.equal(look({ hover: null }).length, 0); assert.equal(look({ mode: 'live' }).length, 0, 'nothing while time runs'); assert.equal(look({ tool: { id: 'thumb' } }).length, 0, 'the gadget does not break it'); session.target = who(w, -7, -7, { target: true }); look(); assert.deepEqual(on(plan, 'doomed').map(m => m.who.id), [b.id]); f.lit = false; w.run(DT); assert.ok(look()[0].push); assert.equal(on(plan, 'doomed').length, 0, 'nobody dies of a push against something harmless'); w.physics.free();
});
test('aimed with the letter at somebody who hates the target and has a knife within reach: his sign, his way and the blade; without the knife he is an ordinary visitor', () => {
  const w = lab(box), a = who(w, 7, 0.9, { name: 'Ada', role: 'guest' }), b = who(w, -1.2, 0, { name: 'Bo', target: true }), t = w.add('carving_station', at(7, 0, 0)); a.feelings.set(b, -0.6); b.freeze = 99; w.run(0.2); const aim = { kind: 'person', who: a, at: { ...a.pos, y: 1.2 } }, { plan, session } = table(w, b), look = more => { Object.assign(session, { mode: 'still', hover: aim, tool: { id: 'letter' } }, more); plan.update(0.1, session); return on(plan, 'rage'); };
  const [m] = look(); assert.ok(m?.who === a && m.blames === b); assert.equal(m.push, null, 'nobody staggers from a stab'); assert.ok(m.thing === t, 'the scope outlines what he will take'); assert.ok(m.points.length > 0); assert.ok(!on(plan, 'guest').some(g => g.who === a), 'one sign over his head'); const { line } = plan.sprites; let edges = 0; plan.sprites.line = (p, q, ...r) => { edges += [p, q].every(c => Math.abs(Math.abs(c.x - t.pos.x) - t.half.x) < 0.02 && Math.abs(Math.abs(c.z - t.pos.z) - t.half.z) < 0.02); return line.call(plan.sprites, p, q, ...r); }; look(); assert.ok(edges >= 4, `${edges} edges of it`); plan.sprites.line = line; assert.equal(look({ mode: 'live' }).length, 0); assert.equal(look({ tool: { id: 'page' } }).length, 0); t.parts.knife.broken = true; w.run(DT); assert.equal(look().length, 0); w.physics.free();
});
test('once the letter is read, his sign stays until he strikes, without an arrow, and with a skull only if it is not the target he is after', () => {
  const w = lab(box), a = who(w, 7, 0.9, { name: 'Ada', role: 'guest' }), b = who(w, -1.2, 0, { name: 'Bo', target: true }); w.add('carving_station', at(7, 0, 0)); a.feelings.set(b, -0.6); b.freeze = 99; w.run(0.2); const { plan, session } = table(w, b), other = table(w, who(w, -7, -7)); fire(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); let seen = 0, skulls = 0, steps = 0; for (let i = 0; i < 80 && !b.dead; i++) { w.run(0.1); plan.update(0.1, session); other.plan.update(0.1, other.session); if (b.dead) break; steps++; seen += on(plan, 'rage').some(m => m.who === a && !m.push); assert.equal(on(plan, 'doomed').length, 0); skulls += on(other.plan, 'doomed').some(m => m.who === b); } assert.ok(b.dead); assert.ok(seen >= steps - 1, `${seen} of ${steps}`); assert.ok(skulls >= steps - 1, `${skulls} of ${steps}`); w.physics.free();
});
test('somebody who is too far away keeps his line but not the sign, and with nobody there to blame only he is marked, faintly', () => {
  const { w, a, b, t, aim } = feud(), { plan, session } = table(w, b, camera(), false, () => null), drawn = []; a.freeze = b.freeze = 99; w.run(0.2); Object.assign(session, { mode: 'still', hover: aim }); const { sign, line } = plan.sprites; plan.sprites.sign = (p, icon, ...r) => { drawn.push(icon); sign.call(plan.sprites, p, icon, ...r); }; let lines = 0; plan.sprites.line = (...r) => { lines++; line.apply(plan.sprites, r); };
  const show = answer => { plan.angry = () => answer; plan.shown.clear(); for (let i = 0; i < 9; i++) { drawn.length = lines = 0; plan.crossed = null; plan.update(0.1, session); } return { fury: drawn.includes('fury'), lines }; }, points = [{ ...b.pos }], push = { from: { ...b.pos }, to: at(-2.2, 0, 0), kind: null, thing: null }, none = show(null).lines;
  const soon = show({ who: a, blames: b, late: false, points, push }), late = show({ who: a, blames: b, late: true, points, push: null }), alone = show({ who: a, blames: null, late: false, points: [], push: null }); assert.ok(soon.fury && soon.lines === none + 2); assert.ok(!late.fury && late.lines === none + 1); assert.ok(alone.fury && alone.lines === none); w.physics.free();
});
test('after the shot he keeps his sign until he has pushed, with an arrow at the edge while he is out of view; a quarrel that nobody shot for shows nothing', () => {
  const { w, a, b, t } = feud(); b.freeze = 99; w.run(0.2); const { plan, session, view } = table(w, b), step = () => { w.run(0.1); plan.update(0.1, session); }; step(); w.shoot(t, 'body'); for (let i = 0; i < 8; i++) step(); assert.ok(a.fury); const [m] = on(plan, 'rage'); assert.ok(m?.who === a && m.blames === b && !m.late); assert.equal(on(plan, 'edge').filter(e => e.icon === 'fury').length, 0);
  view.camera = camera(-9, 12, at(-9, 2, 0)); step(); assert.equal(on(plan, 'edge').filter(e => e.icon === 'fury').length, 1); view.camera = camera(); for (let i = 0; i < 120 && a.fury; i++) step(); assert.ok(!a.fury); step(); assert.equal(on(plan, 'rage').length, 0); w.physics.free();
  const q = feud(); q.b.freeze = 99; q.w.run(0.2); const other = table(q.w, q.b); rage(q.a, q.b, q.w.emit('topple', { thing: q.t, at: q.t.pos }), { off: true }); q.w.run(0.2); assert.ok(q.a.fury); other.plan.update(0.1, other.session); assert.equal(on(other.plan, 'rage').length, 0); q.w.physics.free();
});
test('the remote does nothing without power, with the cord cut or without a switch', () => {
  let said = 0; for (const [type, d] of Object.entries(THINGS)) { const w = lab(box), t = w.add(type, at(0, d.mount === 'ceiling' ? 3.6 : 0, 0)); w.run(0.3); const works = () => check(w, 'thumb', { thing: t, part: null }).ok; for (const how of ['plain', 'cut', 'dark']) { if (how === 'cut') t.cut = true; if (how === 'dark') { t.cut = false; w.circuits.get(t.room.circuit).on = false; } if (t.gone) break; for (const d of dangers(w).filter(d => d.thing === t && d.remote)) { assert.equal(does(w, d, 'thumb'), works(), `${type} ${how}`); said += works() ? 1 : 0; } } w.physics.free(); }
  assert.ok(said >= 5, `${said} marks for the remote`); const w = lab(box), t = w.add('ceiling_fan', at(0, 3.6, 0)); w.run(0.3); const d = { thing: t, part: 'motor', remote: false }; assert.ok(does(w, d, null)); assert.ok(!does(w, d, 'thumb')); assert.ok(!does(w, { ...d, remote: true }, 'frost')); w.physics.free();
});

const running = (ask, tool = null) => { const w = lab(box), p = who(w, 2, -4, { traits: { curious: 0.6, nervous: 0.1 } }), made = table(w, p, camera(0, 5, { x: 0, y: 1, z: -4 }), true, ask); w.run(0.3); made.session.tool = tool; return { w, p, ...made }; }, WALL = { kind: 'wall', at: at(0, 1.4, -8.95) };
test('while time runs the scope asks who would come at most five times a second, also when the crosshair rests or sways, never about things, and with a gadget only for those that call people', () => {
  for (const sway of [0, 0.3]) { let n = 0; const { plan, session } = running(() => { n++; return null; }); for (let i = 0; i < 180; i++) { session.hover = { ...WALL, at: at(sway * Math.sin(i / 9), 1.4, -8.95) }; plan.update(1 / 60, session); } assert.ok(n === 15 || n === 14, `${n} questions in 3 s`); }
  let n = 0; const count = () => { n++; return null; }, a = running(count), t = a.w.add('chandelier', at(0, 3.6, 0)); a.session.hover = { kind: 'thing', thing: t, part: 'chain', at: at(0, 4, 0) }; for (let i = 0; i < 30; i++) a.plan.update(1 / 60, a.session); assert.equal(n, 0, 'things');
  a.session.hover = WALL; a.view.scoped = false; for (let i = 0; i < 30; i++) a.plan.update(1 / 60, a.session); assert.equal(n, 0, 'without the scope'); for (const id of ['thumb', 'gust', 'thunder', 'winch']) { const b = running(count, { id }); b.session.hover = WALL; for (let i = 0; i < 30; i++) b.plan.update(1 / 60, b.session); assert.equal(n, 0, id); } for (const id of ['whistler', 'page', 'letter']) { n = 0; const b = running(count, { id }); b.session.hover = WALL; for (let i = 0; i < 180; i++) b.plan.update(1 / 60, b.session); assert.ok(n === 15 || n === 14, `${id}: ${n} questions in 3 s`); }
});
test('while time runs the mark for who comes says the same as in stopped time', () => {
  let some = 0; for (const h of [WALL, { kind: 'ground', at: at(-2, 0, -3) }, { kind: 'ground', at: at(5, 0, 5) }, { kind: 'wall', at: at(-8.95, 1.2, 4) }]) { const { plan, session, p } = running(); session.hover = h; const read = mode => { session.mode = mode; plan.update(0.25, session); return on(plan, 'guest').map(m => ({ target: m.who === p, mood: m.mood, to: m.to, shots: m.shots, at: m.at })); }, live = read('live'), still = read('still'); assert.deepEqual(live, still); some += live.length; } assert.ok(some >= 2, `${some}`);
});
test('the mark for who comes stays lit while the rifle sways, and goes out at once when the crosshair leaves', () => {
  let who_ = null; const { plan, session, p } = running(() => who_ && { who: who_, mood: 'curious', to: at(0, 0, -8) }); who_ = p; session.hover = WALL; plan.update(1 / 60, session); for (let i = 0; i < 90; i++) { session.hover = { ...WALL, at: at(0.1 * Math.sin(i / 5), 1.4, -8.95) }; plan.update(1 / 60, session); assert.equal(on(plan, 'guest').length, 1); }
  for (let i = 0; i < 90; i++) { const k = 0.1 * Math.sin(i / 5); session.hover = { kind: 'ground', at: at(k, 0, -5 + 6 * k) }; plan.update(1 / 60, session); if (i > 12) assert.equal(on(plan, 'guest').length, 1, 'on the floor, seen almost edge-on'); } session.hover = WALL;
  for (let i = 0; i < 13; i++) plan.update(1 / 60, session); session.hover = { ...WALL, at: at(4, 1.4, -8.95) }; who_ = null; plan.update(1 / 60, session); assert.equal(on(plan, 'guest').length, 0); who_ = p; for (let i = 0; i < 13; i++) plan.update(1 / 60, session); assert.equal(on(plan, 'guest').length, 1); session.hover = null; plan.update(1 / 60, session); assert.equal(on(plan, 'guest').length, 0);
});
test('whoever has just been alarmed keeps that sign while time runs, although the crosshair shows them coming', () => {
  const { plan, session, p } = running(() => ({ who: p, mood: 'curious', to: at(0, 0, -8) })); session.hover = WALL; plan.update(0.05, session); p.alert = 3; let icons; for (let i = 0; i < 8; i++) icons = signs(plan, () => plan.update(0.05, session)).map(s => s.icon); assert.equal(on(plan, 'alert').length, 1); assert.equal(on(plan, 'guest').length, 1); assert.ok(icons.includes('warn')); assert.ok(!icons.includes('ask'), 'one sign over one head');
});
test('what swings counts as deadly only for whoever stands still in its way, and the piano reaches only as far as the first thing it runs into', () => {
  const w = lab({ min: at(-9, 0, -9), max: at(9, 9, 9) }), t = w.add('foucault_pendulum', at(-2, 0.02, 0)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.part === 'tie cord'), p = who(w, d.spot.x, d.spot.z); assert.equal(lit([d], p).length, 1); p.path = [at(d.spot.x + 0.6, 0, d.spot.z)]; assert.equal(lit([d], p).length, 0);
  const hung = sled => { const w = lab({ min: at(-12, 0, -2), max: at(12, 18, 9), outdoors: true }), t = w.add('piano_hoist', at(-5, 5, 1.5)); if (sled) w.add('snowmobile', at(0.3, 0, 3)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.part === 'guy rope'); return d && { from: d.spot.x - Math.abs(d.span.x) - d.r, to: d.spot.x + Math.abs(d.span.x) + d.r }; }, free = hung(false), short = hung(true); assert.ok(free.to > 1.5, `${free.to}`); assert.ok(short.to < 0 && short.to > short.from, `${short.to}`); assert.ok(Math.abs(short.from - free.from) < 0.05);
});
test('spilt water does not count as deadly for whoever walks past a pool: they slip into it before the current comes', () => {
  const kills = (pool, walks) => { const w = lab({ min: at(-9, 0, -9), max: at(9, 4, 9) }), t = w.add('aquarium', at(0, 0, 0)); if (pool) w.add('plunge_pool', at(3.4, 0, 0)); w.run(0.3); const p = who(w, 1.4, -1); if (walks) p.path = [at(1.4, 0, 1.2)]; const n = lit(dangers(w).filter(d => d.thing === t && d.part === 'glass'), p).length; w.physics.free(); return n > 0; };
  assert.ok(kills(false, true)); assert.ok(kills(true, false)); assert.ok(!kills(true, true));
});
test('once a nervous guard has his gun out, a line shows where he would shoot next, the same line whoever stands there', () => {
  const w = lab({ min: at(-14, 0, -10), max: at(14, 5, 0) }), g = who(w, 0, -4, { name: 'Bob', role: 'guard', traits: { curious: 0.5, nervous: 0.2, jumpy: 0.9 } }), v = who(w, 6, -7, { target: true }), other = who(w, -9, -2), spot = at(1, 0.4, -4.5), dir = { x: 0, y: 0, z: -1 }, bang = () => w.emit('shot', { at: spot, part: 'wall', dir, loud: 0.45 }); v.freeze = 99; w.run(0.3);
  const { plan, session } = table(w, v, camera(), true), look = more => { Object.assign(session, { mode: 'still', hover: { kind: 'wall', thing: null, part: null, at: spot }, tool: null, target: v }, more); plan.shown.clear(); plan.fear = null; plan.update(0.3, session); return on(plan, 'gun'); }; assert.equal(look().length, 0, 'nothing before he has drawn');
  bang(); w.run(1); assert.ok(g.drawn); const time = w.time, shot = () => { const [m] = look(), rows = ink(plan, () => plan.gun(m, 1, 1)); assert.ok(m.hits === v); return { m, rows }; }, { m, rows } = shot(); assert.ok(rows.length > 0 && rows.every(r => !r.look[3]), 'a shot is a solid line, a way is dotted'); assert.ok(Math.hypot(m.from.x - g.pos.x, m.from.z - g.pos.z) < 0.7); assert.equal(look({ mode: 'live' }).length, 1); assert.equal(look({ tool: { id: 'thumb' } }).length, 0); assert.equal(look({ hover: null }).length, 0); assert.equal(w.time, time);
  v.freeze = 0; v.path = [at(9, 0, -7)]; assert.deepEqual(shot().rows, rows, 'he may be gone by then'); v.path = []; v.freeze = 99; look({ target: other }); assert.ok(on(plan, 'doomed').some(d => d.who === v)); bang(); w.run(2); assert.ok(v.dead); assert.equal(look().length, 0, 'he has fired'); w.physics.free();
});

test('live water counts as deadly right up to its edge, and kills there; what falls does not', () => {
  const pool = k => { const w = lab({ min: at(-9, 0, -9), max: at(9, 4, 9) }), t = w.add('aquarium', at(0, 0, 0)); w.run(0.3); const d = dangers(w).find(d => d.thing === t && d.part === 'glass' && d.floor), p = who(w, d.spot.x - d.r * k, d.spot.z); p.freeze = 99; return { w, t, d, p }; };
  for (const [k, sure] of [[0.96, true], [1.02, false]]) { const { w, t, d, p } = pool(k); assert.equal(lit([d], p).length > 0, sure, `${k}`); if (sure) { w.shoot(t, 'glass'); w.run(3); assert.equal(p.dead?.how, 'electrocuted'); } w.physics.free(); }
  const { w, d, p } = pool(0.96); assert.equal(lit([{ ...d, floor: undefined }], p).length, 0); w.physics.free();
});

test('with time stopped, water that will be live soon has one ring as wide as it will reach', () => {
  const w = lab(box), t = w.add('hot_tub', at(0, 0, 0)), lamp = w.add('desk_lamp', at(4, 0, 0)), p = who(w, -4, 0, { target: true }); p.freeze = 99; w.run(0.3); w.shoot(lamp, Object.values(lamp.parts).find(q => q.role === 'cable').name); w.shoot(t, 'drain'); w.run(0.4);
  const { plan, session } = table(w, p), hoops = [], hoop = plan.rings.hoop; plan.rings.hoop = (d, c, a, o) => { hoops.push({ d, a, c }); hoop.call(plan.rings, d, c, a, o); }; const look = mode => { hoops.length = 0; plan.shown.clear(); session.mode = mode; plan.update(0.3, session); return hoops.filter(h => h.d.thing === t && h.d.kind === 'shock' && h.d.floor); };
  const [ring, ...more] = look('still'); assert.ok(ring && !more.length); assert.ok(ring.a > 0.5 && ring.d.r > 3.8 && ring.d.r === ring.d.grows, `${ring.d.r}`); assert.equal(on(plan, 'danger').filter(m => m.d.grows).length, 1); assert.equal(look('live').length, 0); w.physics.free();
});

test('an area that is partly behind a door frame keeps its icon, over a place in it that can be seen, and a part to shoot at does not wander', () => {
  const c = camera(20, 5, at(28.8, 0.6, -2.6)), x = [...Array(40).keys()].map(i => 26 + i * 0.15).find(x => [-0.2, 0, 0.2].every(k => !seen(c.position, at(x + k, 0.6, -2.6)))), target = { pos: at(x + 1, 0, -2.6), path: [], room: null, using: null, goal: null }; assert.ok(x !== undefined);
  const d = { kind: 'shock', thing: { pos: at(x, 0.6, -2.6) }, part: null, spot: at(x, 0, -2.6), span: { x: 0, z: 0 }, r: 4, room: null, live: true, wait: 0, floor: true, verbs: null }, shown = d => choose([d], target, { camera: c, scoped: true, spot: t => t.pos });
  const [m] = shown(d); assert.ok(m && seen(c.position, m.at) && Math.abs(m.at.x - x) < d.r); assert.equal(shown({ ...d, part: 'drain' }).length, 0); assert.equal(shown({ ...d, r: 0.2 }).length, 0);
});

test('aiming at snow that takes somebody else first shows who dies and where the target runs, and that is what happens', () => {
  const c = Array.from({ length: HOTELS }, (_, k) => evening(k)).find(c => { const { world: w } = buildWorld(c); w.people.length = 0; w.run(0.3); const d = dangers(w).find(d => d.kind === 'slides' && d.reaches && d.room.outdoors && d.spot.y < 1); w.physics.free(); return d && [-1, 1].map(s => arrives(d, null, { ...d.spot, z: d.spot.z + s * d.r * 0.85 })).reduce((a, b) => b - a) > 0.8; }); assert.ok(c);
  const { world: w } = buildWorld(c); w.people.length = 0; w.run(0.3); const d = dangers(w).find(d => d.kind === 'slides' && d.reaches && d.room.outdoors && d.spot.y < 1), near = [-1.2, 0, 1.2].map(x => who(w, d.spot.x + x, d.spot.z - 0.85 * d.r)).find(q => lit([d], q).length); assert.ok(near); w.people.length = 0; w.people.push(near); const p = who(w, d.spot.x, d.spot.z + 0.3 * d.r); p.target = true;
  const { plan, session } = table(w, p, camera(0, 3, { ...d.spot, y: 2 })); session.mode = 'still'; session.hover = { kind: 'thing', thing: d.thing, part: d.part, at: { ...d.thing.pos } }; plan.update(0.3, session);
  assert.deepEqual(on(plan, 'doomed').map(m => m.who === near), [true]); const [m] = on(plan, 'guest').filter(m => m.who === p); assert.ok(m && m.mood === 'afraid'); const other = table(w, p, camera(0, 3, { ...d.spot, y: 2 }), false, () => ({ who: p, mood: 'curious', to: { ...d.spot }, shots: 1, also: [] })); Object.assign(other.session, { mode: 'still', hover: session.hover }); other.plan.update(0.3, other.session); assert.deepEqual(on(other.plan, 'guest').map(m => m.mood), ['afraid']); const both = table(w, p, camera(0, 3, { ...d.spot, y: 2 }), false, () => ({ who: near, mood: 'afraid', to: at(d.spot.x + 9, 0, 3), shots: 1, also: [] })); Object.assign(both.session, { mode: 'still', hover: session.hover }); both.plan.update(0.3, both.session); assert.deepEqual([on(both.plan, 'doomed'), on(both.plan, 'guest')].map(l => l.map(m => (m.who === near ? 'near' : 'target'))), [['near'], ['target']], 'who has the skull does not run as well'); const from = { ...p.pos }; w.shoot(d.thing, d.part, aimAt(d.thing)); w.run(3);
  assert.ok(near.dead && !p.dead && p.fleeing); const [a, b] = [m.to, p.pos].map(q => Math.atan2(q.x - from.x, q.z - from.z)); assert.ok(Math.cos(a - b) > 0.8, `${a} ${b}`); w.physics.free();
});
test('no icon covers the sign above a head, the target or not', () => {
  for (const own of [true, false]) for (const zoom of [1, 3, 5, 12]) for (const mood of ['curious', 'afraid']) { const w = lab(box), p = who(w, 0, 0), t = own ? p : who(w, -8, 8), c = w.add('chandelier', at(0, 5, 0)); w.run(0.3); const { plan, session } = table(w, t, camera(0, zoom, { x: 0, y: 1.5, z: 0 }), zoom > 1, () => ({ who: p, mood, to: { x: 6, y: 0, z: 0 }, shots: 1 })), d = dangers(w).find(d => d.thing === c && d.part); session.mode = 'still'; session.hover = { kind: 'wall', at: { x: 6, y: 1, z: 0 } }; plan.update(0.3, session); for (const k of [...plan.shown.keys()]) if (plan.shown.get(k).type === 'danger') plan.shown.delete(k);
    for (let up = 0.4; up < 4.2; up += 0.2) { plan.shown.set('x', { type: 'danger', d, at: at(0.05, up, 0), strong: true, score: 1, fade: 1, on: true }); const list = signs(plan, () => plan.draw(session)), sign = list.findLast(s => s.icon === 'ask' || s.icon === 'warn'), b = plan.badges.find(b => b.m.d === d); assert.ok(sign && b); assert.ok(Math.hypot(b.x - sign.x, b.y - sign.y) > b.r + sign.w * 0.35, `${own ? 'target' : 'guest'} ${mood} at ${zoom}x, ${up.toFixed(1)} m: ${Math.hypot(b.x - sign.x, b.y - sign.y).toFixed(0)} for ${b.r.toFixed(0)} and ${sign.w.toFixed(0)}`); } w.physics.free(); }
});
test('the target is only said to run from a death that is certain', () => {
  let shown = 0, ran = 0, bare = 0; for (let k = 0; k < HOTELS && shown < 12; k++) { const c = evening(k); if (!c.placements.some(p => p.type === 'roof_snow')) continue; for (const x of [-1.2, 1.2]) for (const px of [-1.5, 0.5]) { const { world: w } = buildWorld(c); w.people.length = 0; w.run(0.3); const d = dangers(w).find(d => d.kind === 'slides' && d.reaches && d.part === 'cornice'); if (!d) { w.physics.free(); continue; } const q = who(w, d.spot.x + x, d.spot.z - 0.85 * d.r, { y: d.spot.y }), p = who(w, d.spot.x + px, d.spot.z + 0.3 * d.r, { y: d.spot.y }); if (bolts(d, p)) { shown++; bare += !lit([d], q).length; w.shoot(d.thing, d.part, aimAt(d.thing)); w.run(3); ran += w.events.some(e => e.kind === 'flees' && e.who === p); } w.physics.free(); } }
  assert.ok(shown >= 8, `shown ${shown}`); assert.equal(bare, 0); assert.ok(ran >= shown * 0.85, `${ran} of ${shown}`);
});
test('the cleaner who will come to wipe it is shown for whatever makes a mess, from an object or from a shell', () => {
  const w = lab(box); w.add('chandelier', at(0, 4.6, 7)); const t = w.add('aquarium', at(4, 0, 0)), p = who(w, -7, 6, { target: true, traits: { curious: 0, nervous: 0 } }), c = who(w, -5, 0, { role: 'cleaner', traits: { curious: 0, nervous: 0 } }); c.yaw = Math.PI / 2; p.freeze = c.freeze = 99; w.run(0.3); const { plan, session } = table(w, p), own = () => on(plan, 'guest').filter(m => m.who === c); session.hover = { kind: 'thing', thing: t, part: 'glass', at: { ...t.pos, y: 0.8 } }; plan.update(0.3, session); assert.equal(own().length, 0, 'not while time runs'); session.mode = 'still'; plan.update(0.3, session);
  const [m] = own(); assert.ok(m?.to && m.mood === 'curious'); const drawnSigns = signs(plan, () => { for (let i = 0; i < 3; i++) plan.update(0.1, session); }); assert.ok(drawnSigns.some(s => s.icon === 'ask'));
  const spot = at(1, 0.01, 0), shown = []; session.hover = { kind: 'ground', at: spot }; for (const id of Object.keys(GADGETS)) { const d = comes(w, spot, { gadget: id, dir: at(0, -0.2, -1) }), due = [d, ...(d?.also ?? [])].some(a => a?.who === c); session.tool = { id }; plan.asked = null; plan.update(0.3, session); if (due) shown.push(id); assert.equal(own().length, +due, id); } assert.ok(shown.includes('slick') && shown.includes('frost'), shown.join(' '));
  c.yaw = -Math.PI / 2; session.tool = { id: 'slick' }; plan.asked = null; plan.update(0.3, session); assert.equal(own().length, 0, 'back turned'); assert.ok(session.comes === undefined, 'and no words about it on the bare floor'); w.physics.free();
});
