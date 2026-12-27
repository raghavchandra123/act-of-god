import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { page, seen } from './page.js';
import { drawn } from '../src/sim/lure.js';
import { grievance } from '../src/sim/quarrel.js';
import { GADGETS } from '../src/sim/gadgets.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { fresh, offers } from '../src/play/career.js';
import { Plan } from '../src/play/plan.js';
import { Meters } from '../src/play/meters.js';
import { gear } from '../src/sim/upgrades.js';

const body = page('desk', 'hud'), { Hud } = await import('../src/play/hud.js'), hud = body.querySelector('#hud'), H = new Hud(), career = fresh(1), offer = offers(career)[0]; let clock = 0;
const night = (id, mode = 'still') => {
  const contract = makeContract(offer.seed, { level: offer.level }), built = buildWorld(contract), g = { id, ...GADGETS[id], left: 3 }, asked = [], c = new THREE.PerspectiveCamera(34, 16 / 9, 1, 2200); c.position.set(0, 10.4, 103); c.updateMatrixWorld(); c.updateProjectionMatrix(); built.world.run(6);
  const view = { camera: c, scoped: true, zoom: 1, k: 1, dir: c.getWorldDirection(new THREE.Vector3()), renderer: { getSize: v => v.set(1600, 900) } }, stage = { scene: new THREE.Scene(), props: { views: new Map() }, effects: { spot: t => t.pos, known: new Map() } }, plan = new Plan(stage, view, new THREE.Texture(), (...a) => { const d = drawn(...a); asked.push(d); return d; });
  const s = { ...built, contract, offer, career, kit: [g], meters: new Meters(), rifle: gear('rifle'), mode, shots: 0, tool: g, first: null, hover: null, ended: null, filing: 0, aim: { cast: () => null }, limp: () => false, on(f) { this.tell = f; }, mine: () => true, whereabouts: p => new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z), aimed: h => ({ thing: h.kind === 'thing' ? h.thing : null, part: h.part ?? null, who: h.person ?? null, what: null, animal: null, beast: null, wall: h.kind === 'wall', at: h.at, dir: { x: 0, y: 0, z: -1 } }) };
  H.open(s); const point = h => { s.hover = h; asked.length = 0; plan.update(0.3, s); H.update({ scoped: true, t: (clock += 1) }); return { said: asked[0], times: asked.length, words: seen(H.what).join(' '), marks: [...plan.shown.values()].filter(m => m.type === 'guest' && m.on) }; }; return { s, w: s.world, point, end() { H.close(); clearTimeout(H.timer); s.world.physics.free(); } };
};
const things = w => [...w.things.values()].filter(t => t.room && Object.keys(t.parts).length).map(t => ({ kind: 'thing', thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos } }));

test('the whistler says Nobody near exactly when no question mark comes up, on things and on the floor, and asks only once', () => {
  const n = night('whistler'), count = { nobody: 0, somebody: 0 }; for (const h of things(n.w).filter((h, i) => i % 5 === 0).flatMap(h => [h, { kind: 'ground', at: { ...h.at, x: h.at.x + 0.4, y: h.thing.room.min.y } }])) { const r = n.point(h), none = !r.said; assert.equal(r.times, 1); assert.equal(r.marks.length === 0, none, h.thing?.type); assert.equal(/Nobody near/.test(r.words), none, `${h.kind}: ${r.words}`); if (none) assert.ok(!/Lures/.test(r.words)); else if (h.kind === 'thing') assert.match(r.words, /Lures people|Drives them off/); count[none ? 'nobody' : 'somebody']++; } n.end(); assert.ok(count.nobody > 5 && count.somebody > 5, JSON.stringify(count));
});
test('it says Drives them off when everybody near only backs away', () => { const n = night('whistler'), h = things(n.w).find(h => n.w.people.some(p => p.able && p.room === h.thing.room)), near = n.w.people.filter(p => p.able); for (const p of near) p.traits = { ...p.traits, nervous: 0.95, curious: 0.5 }; const all = things(n.w).map(h => [h, n.point(h)]).filter(([, r]) => r.said?.who && r.said.mood === 'afraid'); assert.ok(h && all.length); for (const [, r] of all) assert.match(r.words, /Drives them off/); n.end(); });
test('through the scope the words follow the same answer while time runs', () => { const n = night('whistler', 'live'), L = things(n.w).filter((h, i) => i % 9 === 0).map(h => n.point(h)); assert.ok(L.some(r => !r.said) && L.some(r => r.said)); for (const r of L) { assert.equal(r.times, 1); assert.equal(/Nobody near/.test(r.words), !r.said); assert.equal(r.marks.length === 0, !r.said); } n.end(); });
test('the front desk and the letter say Nobody comes when nobody can', () => { for (const id of ['page', 'letter']) { const n = night(id), t = n.s.target; const other = n.w.people.find(p => p !== t && p.able), h = id === 'page' ? things(n.w).find(h => h.thing.room === t.room) : { kind: 'person', person: other, zone: 'chest', at: { ...other.pos, y: other.pos.y + 1.2 } }, r = n.point(h); assert.equal(/Nobody comes/.test(r.words), !r.said, `${id}: ${r.words}`); if (id === 'page') { t.traits = { ...t.traits }; t.down = 5; const no = n.point({ ...h, at: { ...h.at, x: h.at.x + 0.5 } }); assert.equal(no.said, null); assert.match(no.words, /Nobody comes/); } n.end(); } });
test('the small picture for a quarrel stands behind the words exactly when this shot starts one, and never on something broken', () => {
  const n = night('whistler'), { s, w } = n; s.tool = null; const count = { starts: 0, silent: 0, broken: 0 }, badge = r => !!H.what.querySelector('.mark-feud,.mark-treasure');
  for (const t of [...w.things.values()].filter(t => t.owner && t.room)) for (const part of Object.keys(t.parts)) { const r = n.point({ kind: 'thing', thing: t, part, at: { ...t.pos } }), g = grievance(w, t, part), starts = !!g?.blames && !g.late; assert.equal(badge(r), starts, `${t.type} ${part}: ${r.words}`); count[starts ? 'starts' : 'silent']++; }
  const t = [...w.things.values()].find(t => t.owner && t.room && t.type !== 'telephone'), part = Object.keys(t.parts)[0]; t.parts[part].broken = true; w.time += 0.01; const r = n.point({ kind: 'thing', thing: t, part, at: { ...t.pos } }); assert.ok(!badge(r), r.words); n.end(); assert.ok(count.silent > 3, JSON.stringify(count));
});
test('through the scope with time running the picture stays away, as the angry face does', () => {
  const n = night('whistler', 'live'), { s, w } = n; s.tool = null; for (const t of [...w.things.values()].filter(t => t.owner && t.room).slice(0, 6)) { n.point({ kind: 'thing', thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos } }); assert.ok(!H.what.querySelector('.mark-feud,.mark-treasure'), t.type); } n.end();
});
