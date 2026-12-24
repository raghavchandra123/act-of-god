import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWorld } from '../src/sim/contract.js';
import { dangers, pulled } from '../src/sim/dangers.js';
import { grievance, summons } from '../src/sim/quarrel.js';
import { choose, ICONS, lit, seen } from '../src/play/plan.js';
import { evening } from './hotels.js';
import { at, doing, lab, who } from './bench.js';
import { camera, ink, on, table } from './table.js';

const box = { min: at(-9, 0, -9), max: at(9, 5.5, 9) }, aim = (thing, part) => ({ kind: 'thing', thing, part, at: { ...thing.pos } }), LINE = 1, SIGN = 3, TARGET = ICONS.indexOf('target'), DEAD = ICONS.indexOf('dead');
const look = (w, p, mode, more = {}) => { const { plan, session } = table(w, p, camera(), false, () => null); Object.assign(session, { mode, ...more }); for (let i = 0; i < 20; i++) plan.update(1 / 60, session); return { plan, rows: ink(plan, () => plan.update(1 / 60, session)) }; };
const deadly = (w, p, more) => lit([...dangers(w), ...(more?.pull ? [more.pull.danger] : [])], p).length > 0, colour = r => r.tint.slice(0, 3).map(c => c.toFixed(4)).join(' ');

const walker = () => { const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 0.9, 0, { target: true }); w.add('grandfather_clock', at(5, 0, -4)); w.run(0.3); p.path = [at(7, 0, 0)]; return { w, p, more: { hover: aim(t, 'chain') }, dies: () => (p.freeze = 99), lives: () => (p.freeze = 0) }; };
const shaver = () => { const w = lab(box), t = w.add('shaving_stand', at(0, 0, 0)), p = who(w, 2, 0, { target: true }); w.run(0.3); assert.ok(doing(w, p, t, 'shave')); const { part } = dangers(w).find(d => d.verbs && d.thing === t); return { w, p, more: { hover: aim(t, part) }, dies: () => (p.using.t = 1.5), lives: () => (p.using.t = 0.5) }; };
const hauled = () => { const w = lab(box), t = w.add('jukebox', at(4, 0, 0)), p = who(w, 0, 0, { target: true }); w.run(0.3); p.path = [at(0, 0, 8)]; p.speed = 4; return { w, p, more: { pull: { danger: pulled(w, t, { d: at(-1, 0, 0), v: 6, far: 6 }) } }, dies: () => (p.freeze = 99), lives: () => (p.freeze = 0) }; };
const feud = (x, lit, target = true) => { const w = lab(box), a = who(w, 7, 0, { name: 'Ada' }), p = who(w, -1.2, 0, { name: 'Bo', target }), t = w.add('porcelain_vase', at(0.2, 0, 0.9)), f = w.add('fireplace', at(x, 0, 0)); t.owner = a; f.lit = lit; a.freeze = p.freeze = 99; w.run(0.2); return { w, a, p, t, f, more: { hover: aim(t, 'body') }, kills: () => grievance(w, t, 'body').push.kind === 'fire' }; };
const thrown = () => { const g = feud(-3.5, true); return { ...g, dies: () => (g.f.lit = true), lives: () => (g.f.lit = false) }; };
const stabbed = () => { const w = lab(box), a = who(w, 7, 0.9, { name: 'Ada', role: 'guest' }), p = who(w, -1.2, 0, { name: 'Bo', target: true }), to = { ...a.pos, y: 1.2 }; w.add('carving_station', at(7, 0, 0)); a.feelings.set(p, -0.6); p.yaw = Math.PI / 2; p.freeze = 99; w.run(0.2); return { w, p, more: { hover: { kind: 'person', who: a, at: to }, tool: { id: 'letter' } }, kills: () => summons(w, to).push.kind === 'blade', dies: () => (p.traits.nervous = 0.2), lives: () => (p.traits.nervous = 0.95) }; };
const MOMENTS = { 'walks out of the ring in time': walker, 'has not begun to shave yet': shaver, 'walks out of the way of what the winch pulls': hauled, 'is pushed at a cold hearth and not at a fire': thrown, 'sees the knife coming and runs': stabbed };

test('nothing on the screen tells a moment in which the target would die from one in which they would not, whether time runs or not', () => {
  for (const [name, set] of Object.entries(MOMENTS)) { const { w, p, more, dies, lives, kills = () => deadly(w, p, more) } = set(); for (const mode of ['still', 'live']) for (const extra of mode === 'still' && more.hover ? [more, {}] : [more]) { dies(); assert.ok(kills(), name); const a = look(w, p, mode, extra).rows; lives(); assert.ok(!kills(), name); const b = look(w, p, mode, extra).rows; assert.ok(a.length > (extra.hover && mode === 'still' ? 5 : 0), `${name}: ${a.length} drawn`); assert.deepEqual(a, b, `${name}, ${mode}`); } w.physics.free(); }
});
test('one step inside the ring or one step outside: the same marks in the same order, only somewhere else', () => {
  const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 0, 0, { target: true }); for (const [type, x, z] of [['grandfather_clock', 6, -4], ['whisky_cask', -7, -6], ['aquarium', 7, 6]]) w.add(type, at(x, 0, z)); p.freeze = 99; w.run(0.3); const { r } = dangers(w).find(d => d.thing === t && d.part === 'chain');
  const seen = (k, mode) => { p.pos.x = r * k; const { plan, rows } = look(w, p, mode); return { dies: deadly(w, p), marks: on(plan, 'danger').map(m => [m.d.thing.type, m.d.part, m.strong, !!m.meant, m.away]), rows: rows.filter(q => q.ring || q.look[0] !== LINE || q.look[3]).map(({ ring, w, look, tint }) => ({ ring, w, look, tint })) }; };
  for (const mode of ['still', 'live']) { const a = seen(0.85, mode), b = seen(1.03, mode); assert.ok(a.dies && !b.dies); assert.ok(mode === 'still' ? a.marks.length > 2 : !a.marks.length); assert.deepEqual(a.marks, b.marks); assert.deepEqual(a.rows, b.rows, mode); } w.physics.free();
});
test('a push that ends in the fire and one that stops short of it are the same sign, line and arrow, before the shot and after it; only a bystander who would die has the amber skull', () => {
  const draw = (x, target = true) => { const { w, p, more, kills } = feud(x, true, target), { plan, rows } = look(w, target ? p : who(w, -7, -7, { target: true }), 'still', more), [m] = on(plan, 'rage'), dies = kills(); assert.ok(m.blames === p && m.push); w.physics.free(); return { dies, skulls: rows.filter(r => r.look[0] === SIGN && r.look[1] === DEAD).map(colour), rows: rows.map(({ ring, w, look, tint }) => ({ ring, w, look, tint })) }; };
  const a = draw(-4.3), b = draw(-4.6); assert.ok(a.dies && !b.dies); assert.deepEqual(a.rows, b.rows); assert.equal(a.skulls.length, 0);
  const pair = [true, false].map(lit => { const { w, a, p, t, kills } = feud(-3.5, lit), { plan, session } = table(w, p, camera(), false, () => null); assert.equal(kills(), lit); a.freeze = 0; w.shoot(t, 'body'); return { a, p, step: () => { w.run(0.1); return ink(plan, () => plan.update(0.1, session)); }, sign: () => on(plan, 'rage')[0], end: () => w.physics.free() }; }), [fire, cold] = pair;
  let shown = 0; for (let i = 0; i < 120; i++) { const [x, y] = pair.map(q => q.step()), { fury } = fire.a; if (!fury || fury.done) break; assert.deepEqual(x, y, `step ${i}`); shown += !!fire.sign()?.push; } assert.ok(shown > 10, `${shown} steps with an arrow`); for (let i = 0; i < 40; i++) pair.forEach(q => q.step()); assert.ok(fire.p.dead && !cold.p.dead); pair.forEach(q => q.end());
  const [c, d] = [draw(-4.3, false), draw(-4.6, false)]; assert.ok(c.dies && !d.dies); assert.equal(c.skulls.length, 1); assert.equal(d.skulls.length, 0);
});
test('what cannot be seen from here stays without a mark, although it would kill the target now', () => {
  const c = camera(), up = at(-17, 4.7, -0.5), d = { kind: 'falls', thing: { pos: up }, part: 'chain', spot: at(-17, 3.4, -0.5), span: { x: 0, z: 0 }, r: 1, room: null, live: true, wait: 0.5, verbs: null }, p = { pos: d.spot, path: [], room: null, using: null, goal: null }; assert.ok(!seen(c.position, up)); assert.equal(lit([d], p).length, 1); assert.equal(choose([d], p, { camera: c }).length, 0);
});
test('through whole evenings the picture does not change with what would kill, and while time runs there is only the arrow over the target, always in the same colour', () => {
  const arrows = new Set(), rings = new Set(), all = new Set(); let told = 0, dies = 0; for (let i = 0; i < 8; i++) {
    const { world: w, target: p } = buildWorld(evening(i)); w.run(4); for (let k = 0; k < 40 && !p.dead; k++) {
      w.run(1); const { freeze, speed } = p, list = dangers(w), as = (f, v, run) => { Object.assign(p, { freeze: f, speed: v }); const out = run(); Object.assign(p, { freeze, speed }); return out; }, both = run => [as(99, speed, run), as(0, 5, run)], [stands, hurries] = both(() => lit(list, p).length), differs = p.path.length > 0 && stands !== hurries; if (!differs && k % 10) continue; told += differs; dies += stands > 0;
      const [a, b] = both(() => ({ still: look(w, p, 'still').rows, live: look(w, p, 'live') })); assert.deepEqual(a.still, b.still, `evening ${i}, ${w.time.toFixed(0)} s`); for (const { live, still } of [a, b]) { assert.deepEqual([...live.plan.shown.values()].filter(m => m.on && m.type !== 'alert').map(m => m.type), ['target']); for (const r of [...live.rows, ...still]) { all.add(colour(r)); if (r.ring) rings.add(colour(r)); else if (r.look[0] === SIGN && r.look[1] === TARGET) arrows.add(colour(r)); } }
    } w.physics.free();
  } assert.ok(told >= 5, `${told} moments in which only one of the two dies`); assert.ok(dies >= 5, `${dies} deadly moments`); assert.equal(arrows.size, 1); assert.equal(rings.size, 1); assert.ok(all.size <= 4, [...all].join(' | '));
});
