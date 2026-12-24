import { DARK, DISC } from '../src/play/marks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWorld } from '../src/sim/contract.js';
import { ownPhone } from '../src/sim/lure.js';
import { check, fire } from '../src/sim/gadgets.js';
import { THINGS } from '../src/sim/things.js';
import { effect } from '../src/play/short.js';
import { ICONS, Plan, HALF, TOP } from '../src/play/plan.js';
import { evening } from './hotels.js';
import { at, lab, who } from './bench.js';

const box = { min: at(-9, 0, -9), max: at(9, 5.5, 9) }, on = (plan, type) => [...plan.shown.values()].filter(m => m.type === type && m.on);
const table = (w, target, { scoped = false, x = 0 } = {}) => {
  const c = new THREE.PerspectiveCamera(34, 16 / 9, 1, 2200); c.position.set(x, 10.4, 103); c.rotation.set(-0.012, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix();
  const view = { camera: c, scoped, zoom: 1, k: scoped ? 1 : 0, dir: new THREE.Vector3(0, 0, -1), renderer: { getSize: v => v.set(1600, 900) } }, stage = { scene: new THREE.Scene(), props: { views: new Map() }, effects: { spot: (t, part) => ({ x: t.pos.x, y: t.pos.y + Object.keys(t.parts).indexOf(part) * 0.05, z: t.pos.z }), known: new Map() } }, plan = new Plan(stage, view, new THREE.Texture());
  const session = { world: w, target, offer: { clause: { id: 'crushed' } }, aim: { cast: () => session.sees }, sees: null, mode: 'live', hover: null, tool: null, ended: null, filing: 0, whereabouts: p => new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z) }; return { plan, session, view };
};
const hold = (plan, session, n = 1) => { for (let i = 0; i < n; i++) plan.update(1 / 30, session); }, hover = (t, part) => ({ kind: 'thing', thing: t, part, at: { ...t.pos } });
const passive = (w, types) => { for (const type of types) { const t = w.add(type, at(0, 0, 0)); w.run(0.2); const part = Object.keys(t.parts).find(n => effect(w, t, n).by); if (part) return { t, part, by: effect(w, t, part).by }; w.remove(t); } throw Error('nothing here is held by a part'); };

test('on a part that does nothing by itself the part that holds the thing lights up, with a line from the sight', () => {
  const w = lab(box), p = who(w, 6, 6), { t, part, by } = passive(w, ['grandfather_clock', 'bookcase', 'suit_of_armour']), { plan, session, view } = table(w, p, { scoped: true }); session.hover = hover(t, part); session.sees = { thing: t, part: by[0] }; hold(plan, session, 4);
  const [m] = on(plan, 'holder'); assert.ok(m); assert.ok(m.thing === t); assert.equal(m.part, by[0]); assert.deepEqual(m.from, { x: t.pos.x, y: t.pos.y, z: t.pos.z }); session.hover = hover(t, by[0]); hold(plan, session); assert.equal(on(plan, 'holder').length, 0, 'the holding part itself needs no pointer');
  session.hover = hover(t, part); view.scoped = false; hold(plan, session); assert.equal(on(plan, 'holder').length, 0, 'not from afar'); session.mode = 'still'; hold(plan, session); assert.equal(on(plan, 'holder').length, 1); session.tool = { id: 'thumb' }; hold(plan, session); assert.equal(on(plan, 'holder').length, 0, 'not with a tool in hand'); w.physics.free();
});
const kitchen = (n, gap = 1.2) => { const w = lab(box), p = who(w, 8, 8), type = Object.keys(THINGS).find(k => THINGS[k].dish), food = Array.from({ length: n }, (_, i) => w.add(type, at((i - (n - 1) / 2) * gap, 1, 2))); return { w, p, food }; };
const open = s => { s.aim.cast = (from, dir) => { const [best] = [...s.world.things.values()].map(t => ({ t, d: new THREE.Vector3(t.pos.x, t.pos.y, t.pos.z).sub(from).normalize().dot(dir) })).sort((a, b) => b.d - a.d); return { thing: best.t, part: Object.keys(best.t.parts)[0] }; }; };
test('with seasoning or a nightcap in hand and time stopped, the scope marks what the gadget works on, by its own rule', () => {
  const { w, p, food } = kitchen(3), other = w.add('bookcase', at(0, 1, -4)), { plan, session, view } = table(w, p, { scoped: true }); open(session); const ids = () => on(plan, 'serves').map(m => m.thing?.id ?? m.who.id).sort((a, b) => a - b), all = l => l.map(t => t.id).sort((a, b) => a - b); assert.ok(!check(w, 'seasoning', { thing: other }).ok);
  for (const [id, icon] of [['seasoning', 'seasoning'], ['nightcap', 'sleep']]) { session.tool = { id }; session.mode = 'live'; hold(plan, session, 6); assert.deepEqual(ids(), [], 'nothing while time runs'); session.mode = 'still'; hold(plan, session, 6); assert.deepEqual(ids(), all(food)); for (const m of on(plan, 'serves')) assert.equal(m.icon, icon); for (const t of w.things.values()) assert.equal(ids().includes(t.id), check(w, id, { thing: t }).ok, t.type); view.scoped = false; hold(plan, session); assert.deepEqual(ids(), [], 'not from afar'); view.scoped = true; }
  for (const id of ['thumb', 'winch', 'match']) { session.tool = { id }; hold(plan, session, 4); assert.deepEqual(ids(), [], id); } session.tool = null; hold(plan, session, 4); assert.deepEqual(ids(), []);
  session.tool = { id: 'nightcap' }; fire(w, 'nightcap', { thing: food[0], at: { ...food[0].pos } }); hold(plan, session, 4); assert.deepEqual(ids(), all(food.slice(1)), 'what is already dusted needs no sign'); w.physics.free();
});
test('never more than ten are marked, the ones next to the crosshair first, and none that cannot be hit', () => {
  const { w, p, food } = kitchen(14, 0.7), { plan, session } = table(w, p, { scoped: true }); open(session); session.tool = { id: 'seasoning' }; session.mode = 'still'; hold(plan, session, 8); const got = on(plan, 'serves').map(m => food.indexOf(m.thing)).sort((a, b) => a - b); assert.deepEqual(got, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  plan.shown.clear(); plan.lines.clear(); session.aim.cast = () => ({ thing: null, part: null }); hold(plan, session, 8); assert.equal(on(plan, 'serves').length, 0); w.physics.free();
});
test('a glass in a hand is marked where the hand is, a book is not', () => {
  const w = lab(box), p = who(w, 8, 8), [a, b] = [who(w, 1, 2), who(w, -1, 2)]; w.run(0.1); const { plan, session } = table(w, p, { scoped: true }), prop = (x, y, z) => ({ visible: true, getWorldPosition: v => v.set(x, y, z) }); session.aim.actors = new Map([[a, { held: new Set(['glass']), props: { glass: prop(1.2, 1.1, 2.2) } }], [b, { held: new Set(['book']), props: { book: prop(-1.2, 1.1, 2.2) } }]]); session.aim.cast = (f, d, help, people) => (people === false ? null : { person: a, what: 'glass' });
  session.tool = { id: 'nightcap' }; session.mode = 'still'; hold(plan, session, 5); const l = on(plan, 'serves'); assert.equal(l.length, 1); assert.ok(l[0].who === a); assert.deepEqual(l[0].at, { x: 1.2, y: 1.1, z: 2.2 }); w.physics.free();
});
test('a holding part that cannot be hit from here shows nothing', () => { const w = lab(box), p = who(w, 6, 6), { t, part } = passive(w, ['grandfather_clock', 'bookcase', 'suit_of_armour']), { plan, session } = table(w, p, { scoped: true }); session.hover = hover(t, part); session.sees = { thing: t, part }; hold(plan, session, 40); assert.equal(on(plan, 'holder').length, 0); w.physics.free(); });

test('T and stopping time show the places of the next two habits for about three seconds, and never otherwise', () => {
  let many = 0; for (let i = 0; i < 6; i++) { const { world: w, target } = buildWorld(evening(i)); w.run(1); const { plan, session } = table(w, target); hold(plan, session, 5); assert.equal(on(plan, 'habit').length, 0); plan.remind(); hold(plan, session, 3); const n = on(plan, 'habit').length; assert.ok(n <= 2); many += n; for (const m of on(plan, 'habit')) assert.ok(ICONS.includes(m.icon), m.icon); hold(plan, session, 100); assert.equal(on(plan, 'habit').length, 0);
    session.mode = 'still'; hold(plan, session, 3); assert.equal(on(plan, 'habit').length, n); hold(plan, session, 100); assert.equal(on(plan, 'habit').length, 0); w.physics.free(); } assert.ok(many > 6, String(many));
});
test('a calm target has their own telephone first, and nobody else has', () => {
  let calm = 0; for (let i = 0; i < 40 && calm < 3; i++) { const { world: w, target } = buildWorld(evening(i)); w.run(1); const own = w.evening.programme.quirk('stolid') ? ownPhone(w, target) : null, { plan, session } = table(w, target); hold(plan, session); plan.remind(); hold(plan, session, 2); const got = on(plan, 'habit'); assert.ok(got.length <= 2); if (own) { calm++; assert.ok(got[0].thing === own); assert.equal(got[0].icon, 'call'); assert.ok(got[0].badge, 'shown or pointed at, even behind something'); } else assert.ok(got.every(m => !m.own)); w.physics.free(); } assert.ok(calm > 1, String(calm));
});

test('seasoning that lands leaves a small sign on the thing, or on whoever had the glass, for a moment', () => {
  const w = lab(box), t = w.add('minibar', at(0, 0, 0)), p = who(w, 5, 5, { target: true, traits: { allergy: 'shellfish' } }); w.run(0.2); const { plan, session } = table(w, p); hold(plan, session); for (const [id, icon] of [['seasoning', 'seasoning'], ['nightcap', 'sleep']]) { fire(w, id, { thing: t, part: 'door', who: null, at: { ...t.pos }, dir: at(0, 0, -1) }); hold(plan, session, 2); const [m] = on(plan, 'landed'); assert.ok(m, id); assert.equal(m.icon, icon); assert.ok(m.badge); hold(plan, session, 90); assert.equal(on(plan, 'landed').length, 0); } w.physics.free();
});

test('a camera wears a warning when it films this shot or the place where the target stands, by the same rule as the inspector', () => {
  const w = lab({ outdoors: true }), cam = w.add('security_camera', at(0, 3, -8)), seen = w.add('porcelain_vase', at(0.6, 0, 0)), aside = w.add('porcelain_vase', at(9, 0, -7)), p = who(w, 8, -7); w.run(0.3); const { plan, session } = table(w, p, { scoped: true }), icons = () => on(plan, 'camera').map(m => m.icon), first = t => Object.keys(t.parts)[0];
  session.hover = hover(seen, first(seen)); hold(plan, session); assert.deepEqual(icons(), [], 'not while time runs and the sight is elsewhere'); session.mode = 'still'; hold(plan, session); assert.deepEqual(icons(), ['caught']); session.tool = { id: 'gust' }; hold(plan, session); assert.deepEqual(icons(), [], 'a tool leaves no shot on film'); session.tool = null; session.hover = hover(aside, first(aside)); hold(plan, session); assert.deepEqual(icons(), []);
  w.shoot(aside, first(aside)); assert.ok(!cam.film.at(-1).seen); w.shoot(seen, first(seen)); assert.ok(cam.film.at(-1).seen); p.pos.x = 0.2; p.pos.z = 1; session.hover = hover(aside, first(aside)); hold(plan, session); assert.deepEqual(icons(), ['caught']); session.mode = 'live'; hold(plan, session); assert.deepEqual(icons(), []); session.hover = hover(cam, first(cam)); hold(plan, session); assert.deepEqual(icons(), ['caught']); cam.cut = true; hold(plan, session); assert.deepEqual(icons(), []); w.physics.free();
});
test('all these signs stay clear of each other, of the card with the photo and of the bottom edge', () => {
  let n = 0; for (let i = 0; i < 6; i++) { const { world: w, target } = buildWorld(evening(i)); w.run(1); const { plan, session } = table(w, target); session.mode = 'still'; hold(plan, session, 4); for (const [k, a] of plan.badges.entries()) { assert.ok(a.y + a.r <= TOP + 1 && a.y - a.r >= -HALF); for (const b of plan.badges.slice(k + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > (a.r + b.r) * 0.9, `${a.m.type} on ${b.m.type}`); } n += plan.badges.filter(b => b.m.type === 'habit').length; w.physics.free(); } assert.ok(n > 5, String(n));
});
test('a thing that is still held wears no padlock any more', () => { const w = lab(box), t = w.add('chandelier', at(0, 3.6, 0)), p = who(w, 2, 0), { plan, session } = table(w, p); hold(plan, session); const shot = w.emit('shot', { at: at(0, 4, 0), loud: 0.4 }); w.emit('held', { thing: t, by: { what: 'thing', thing: t }, at: t.pos, cause: shot }); hold(plan, session, 2); assert.ok(![...plan.shown.values()].some(m => m.type === 'held')); w.physics.free(); });
test('a sign can be read on a white tablecloth and on snow as well as in a dark room', () => {
  const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b, ink = light(new THREE.Color('#dfe8f5').toArray()), dark = light(DARK.match(/\.\d+/g).map(Number)), stands = ground => (ink + 0.05) / (ground * (1 - DISC) + dark * DISC + 0.05);
  assert.ok(stands(1) >= 3, `white ground ${stands(1).toFixed(1)}`); assert.ok(stands(0) > stands(1));
});
