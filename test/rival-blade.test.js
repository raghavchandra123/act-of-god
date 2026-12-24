import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { inspect, say, sayLive } from '../src/sim/inspector.js';
import { clauseMet } from '../src/play/clauses.js';
import { HEARD } from '../src/play/sound/events.js';
import { grievance, summons } from '../src/sim/quarrel.js';
import { zoneOf } from '../src/play/body.js';
import { touch } from '../src/play/describe.js';
import { SLIPS } from '../src/play/sound/shared.js';
import { THINGS } from '../src/sim/things.js';
import { pickUp } from '../src/sim/habits-backrooms.js';
import { at, gadget, story, who } from './bench.js';

const DT = 1 / 60, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), told = (w, kind) => w.events.find(e => e.kind === kind), until = (w, s, ok) => { for (let t = 0; t < s; t += 0.05) { w.run(0.05); if (ok()) return true; } return false; };
const room = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -8 }, max: { x: 14, y: 5, z: 8 } }); return w; };
const HANGS = { crossed_swords: 1.3, back_bar: 0, dartboard: 1.4 };
const STANDS = ['knife_block', 'champagne_bottle', 'candelabra', 'chess_set', 'soup_tureen', 'desk_lamp'];
const scene = (type, { hate = -0.6, far = 6, more } = {}) => {
  const w = room(), a = who(w, -6, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, -6 + far, 0, { name: 'Bo Drax', role: 'guest', target: true }), t = type && w.add(type, at(-6, HANGS[type] ?? (STANDS.includes(type) ? 0.9 : 0), 0));
  if (t) { if (STANDS.includes(type)) { const s = w.add('writing_desk', at(-6, 0, 0)); a.pos = { x: -6, y: 0, z: s.half.z + 0.4 }; t.body.setTranslation({ x: -6, y: s.pos.y + s.half.y + t.half.y, z: s.half.z - t.half.z }, true); } else a.pos = { x: -6, y: 0, z: t.half.z + 0.45 }; }
  a.feelings.set(b, hate); b.idle = 60; more?.(w, a, b); w.run(0.2); const letter = () => gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); return { w, a, b, t, letter };
};
const says = (w, a) => summons(w, { ...a.pos, y: a.pos.y + 1.2 });

test('a rival who hates the target takes the blade beside him and stabs them, and the claim calls him guilty', () => {
  for (const [type, part, name] of [['carving_station', 'knife', 'knife'], ['knife_block', 'knives', 'knife'], ['crossed_swords', 'blades', 'sword'], ['shaving_stand', 'razor', 'razor']]) {
    const { w, a, b, t, letter } = scene(type), s = says(w, a); assert.ok(s?.who === a && s.blames === b, type); assert.equal(s.push?.kind, 'blade', type); assert.ok(s.arms.thing === t); assert.equal(s.arms.part, part); letter(); w.run(0.1); assert.ok(a.wields?.thing === t, type); assert.equal(a.wields.kind, 'blade'); assert.equal(a.wields.part, part); assert.ok(a.wields.on === b);
    assert.ok(until(w, 12, () => b.dead), `${type}: ${w.events.map(e => e.kind)}`); assert.equal(b.dead.how, 'stabbed'); const hit = told(w, 'stabs'); assert.ok(hit.who === a && hit.with === b); assert.equal(hit.thing.type, name); const took = told(w, 'takes_weapon'); assert.ok(took.thing === t && w.web(hit).includes(took)); assert.equal(took.part, part); assert.ok(hit.time - told(w, 'argument').time >= 1.15, 'he can be seen to wind up'); assert.equal(t.parts[part].left, (t.def.sets?.[part] ?? 1) - 1); assert.equal(t.parts[part].broken, !t.parts[part].left); assert.ok(!told(w, 'shove'));
    assert.ok(inspect(w, b).evidence.some(e => e.text === 'Ada Quill has some explaining to do.'), type); assert.match(story(w, b), /Ada Quill/); w.run(1); assert.equal(a.wields, null); assert.ok(told(w, 'drops_weapon'));
  }
});
test('a heavy loose thing knocks them down, and they get up again', () => {
  for (const type of ['champagne_bottle', 'candelabra', 'back_bar']) {
    const { w, a, b, t, letter } = scene(type), s = says(w, a); assert.ok(s, type); assert.equal(s.arms?.kind, 'heavy', type); assert.equal(s.push?.kind, null, type); letter(); assert.ok(until(w, 12, () => told(w, 'clubs')), `${type}: ${w.events.map(e => e.kind)}`); assert.ok(!b.dead); w.run(1.6); assert.ok(b.down > 4); assert.ok(type === 'back_bar' ? told(w, 'clubs').thing.type === 'bottle' : told(w, 'clubs').thing === t); w.run(12); assert.ok(!b.dead && b.able, type);
  }
});
test('a heavy blow kills on a bad fall, and the sign says so before', () => {
  for (const [name, how, kind, set] of [['fireplace', 'burned', 'fire', w => w.add('fireplace', at(1.7, 0, 0))], ['marble', 'cracked their head', 'hard', w => w.add('steel_worktop', at(1.2, 0, 0))], ['marble farther off', 'cracked their head', 'hard', w => w.add('steel_worktop', at(1.9, 0, -1.6))]]) {
    const { w, a, b, letter } = scene('candelabra', { more: set }), s = says(w, a); assert.equal(s.push?.kind, kind, name); letter(); assert.ok(until(w, 12, () => told(w, 'clubs')), name); assert.ok(!b.dead, name); w.run(1.6); assert.equal(b.dead?.how, how, name); assert.equal(b.reels, null); assert.ok(inspect(w, b).evidence.some(e => e.text === 'Ada Quill has some explaining to do.'), name);
  }
});
test('the thing itself is in his hand on the way, and back in the world when he lets go', () => {
  const { w, a, b, t, letter } = scene('candelabra', { far: 12 }); t.lit = true; letter(); assert.ok(until(w, 3, () => a.path.length && flat(a.pos, at(-6, 0, 0)) > 3)); assert.ok(a.goal?.run); assert.ok(t.fixed && t.ghost); assert.ok(!t.lit); assert.ok(Math.abs(t.pos.y - a.pos.y - 1.05) < 0.15); assert.ok(flat(t.pos, a.pos) < 0.6); assert.ok(until(w, 12, () => told(w, 'clubs'))); w.run(3); assert.equal(a.wields, null); assert.ok(!t.fixed && !t.ghost && !t.carrier); assert.ok(t.pos.y < 1, 'it lies on the floor'); assert.ok(t.room === a.room);
});
test('whoever is not hated enough for a duel gets a shove, whatever lies within reach', () => {
  const w = room(), a = who(w, 7, 1, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0.9, 0, { target: true }), c = w.add('grandfather_clock', at(0, 0, 0)), s = w.add('carving_station', at(7, 0, 0)); c.owner = a; a.feelings.set(b, -0.15); w.run(0.2); const g = grievance(w, c, 'face'); assert.ok(!g.arms); w.shoot(c, 'face'); w.run(9); assert.ok(told(w, 'shove')?.with === b); assert.ok(!told(w, 'takes_weapon') && !told(w, 'stabs')); assert.ok(!s.parts.knife.broken);
});
test('the owner of a broken thing who hates the target takes the knife too, and the sign before the shot says so', () => {
  const w = room(), a = who(w, 7, 1, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0.9, 0, { target: true }), c = w.add('grandfather_clock', at(0, 0, 0)); w.add('carving_station', at(7, 0, 0)); c.owner = a; a.feelings.set(b, -0.3); w.run(0.2); const g = grievance(w, c, 'face'); assert.equal(g.push?.kind, 'blade'); const time = w.time; w.shoot(c, 'face'); assert.ok(until(w, 12, () => b.dead)); assert.equal(b.dead.how, 'stabbed'); assert.ok(Math.abs(told(w, 'stabs').time - time - g.secs) < 1.2, `${told(w, 'stabs').time - time} s, foretold ${g.secs}`);
});
test('he also takes what lies beside the other person, and the sign knows it', () => {
  const w = room(), a = who(w, -8, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0, 0, { target: true }); w.add('carving_station', at(-0.6, 0, -0.8)); a.feelings.set(b, -0.6); b.idle = 60; w.run(0.2); assert.equal(says(w, a)?.push?.kind, 'blade'); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); w.run(0.5); assert.equal(a.wields ?? null, null); assert.ok(until(w, 12, () => b.dead)); assert.equal(b.dead.how, 'stabbed'); assert.ok(told(w, 'takes_weapon').time > told(w, 'argument').time - 0.01);
});
test('whoever runs off while he winds up is not hit, and he goes after them', () => {
  const { w, a, b, letter } = scene('carving_station'); letter(); assert.ok(until(w, 12, () => a.wields?.at)); b.flee({ x: a.pos.x, y: 0, z: a.pos.z }, null); w.run(1.3); assert.ok(!b.dead); assert.ok(!told(w, 'stabs')); assert.equal(a.wields?.at ?? null, null); assert.ok(a.wields, 'he still has it'); assert.ok(until(w, 20, () => b.dead || !a.wields));
});
test('he lets go when he is knocked down or gives up', () => {
  const { w, a, letter } = scene('candelabra', { far: 12 }); letter(); assert.ok(until(w, 3, () => a.path.length && a.wields)); a.knock(5, null); w.run(0.1); assert.equal(a.wields, null); assert.ok(told(w, 'drops_weapon'));
  const s = scene('carving_station', { far: 12 }); s.letter(); assert.ok(until(s.w, 3, () => s.a.wields && s.a.path.length)); s.b.die('smoke', s.w.emit('cloud', { at: s.b.pos })); s.w.run(0.3); assert.equal(s.a.wields, null);
});
test('without the player nobody reaches for a weapon', () => {
  const { w, a, b } = scene('carving_station', { far: 3 }); w.crowd.argue(a, b, w.emit('squawk', { at: a.pos })); w.run(10); assert.ok(told(w, 'argument')); assert.ok(!told(w, 'takes_weapon')); assert.ok(!b.dead);
});
test('no weapon: a full pot, a toy, darts, or a thing on the floor', () => {
  for (const [name, type, more] of [['pot', 'soup_tureen'], ['toy', 'chess_set'], ['darts', 'dartboard'], ['floor', 'champagne_bottle', (w, a) => { const t = [...w.things.values()].find(t => t.type === 'champagne_bottle'); t.body.setTranslation({ x: a.pos.x, y: t.half.y, z: a.pos.z + 0.5 }, true); }]]) { const { w, a, letter } = scene(type, { more }); assert.ok(!says(w, a)?.arms, name); letter(); w.run(12); assert.ok(!told(w, 'takes_weapon'), name); }
});
test('an open pistol case still comes first, unless he already has something in his hand', () => {
  const w = room(), a = who(w, -8, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0, 0, { target: true }), c = w.add('duelling_pistols', at(3, 0, 3)); c.open = true; w.add('carving_station', at(-0.6, 0, -0.8)); a.feelings.set(b, -0.6); w.run(0.2); assert.ok(!says(w, a)?.arms); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); assert.ok(until(w, 30, () => told(w, 'takes_pistol'))); assert.ok(!told(w, 'takes_weapon'));
});

const far = (type, where, { hate = -0.6, more } = {}) => { const w = room(), a = who(w, -8, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, 6, 0, { name: 'Bo Drax', role: 'guest', target: true }), t = w.add(type, at(...where)); a.feelings.set(b, hate); b.idle = 60; b.traits.nervous = 0.2; b.yaw = Math.PI / 2; more?.(w, a, b, t); w.run(0.2); return { w, a, b, t, letter: () => gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }) }; };
test('he fetches the nearest weapon he can see in the room, and only then goes for the other person', () => {
  for (const [type, where, kind] of [['carving_station', [-5, 0, -2], 'blade'], ['crossed_swords', [-7, 1.3, -7.9], 'blade'], ['back_bar', [-4.5, 0, -1], null]]) {
    const { w, a, b, t, letter } = far(type, where, { more: (w, a) => { a.pos = { x: -8, y: 0, z: -4.2 }; } }), s = says(w, a), time = w.time; assert.ok(s?.arms?.thing === t, type); assert.equal(s.push?.kind, kind, type); assert.ok(s.points.some(p => t.gap({ x: p.x, y: t.pos.y, z: p.z }) < 0.8), 'his way leads past it'); letter(); w.run(0.3); assert.ok(!a.wields && a.goal?.run, 'he is on his way to it');
    assert.ok(until(w, 6, () => a.wields)); assert.ok(a.wields.thing === t); const kind2 = kind ? 'stabs' : 'clubs'; assert.ok(until(w, 20, () => told(w, kind2)), type); assert.equal(b.dead?.how, kind ? 'stabbed' : undefined); assert.ok(Math.abs(told(w, kind2).time - time - s.secs) < 1.2, `${told(w, kind2).time - time} s, foretold ${s.secs}`);
  }
});
test('of two weapons he takes the nearer one', () => {
  const { w, a, b, t, letter } = far('carving_station', [-7.4, 0, 1.5], { more: (w, a) => { a.pos = { x: -8, y: 0, z: -2.5 }; w.add('crossed_swords', at(-7, 1.3, -7.9)); } }); assert.ok(says(w, a).arms.thing === t); letter(); assert.ok(until(w, 6, () => a.wields)); assert.ok(a.wields.thing === t); assert.ok(until(w, 20, () => b.dead));
});
test('a blade more than four metres off, a heavy thing more than six, or one behind something tall is none', () => {
  assert.ok(!says(...(o => [o.w, o.a])(far('back_bar', [-0.5, 0, 3])))?.arms); assert.ok(says(...(o => [o.w, o.a])(far('back_bar', [-3, 0, 2])))?.arms);
  for (const [name, where, more] of [['far', [-2, 0, 2.5]], ['hidden', [-4, 0, 3], w => w.add('wardrobe', at(-6, 0, 1.5))]]) { const { w, a, letter } = far('carving_station', where, { more }); assert.ok(!says(w, a)?.arms, name); letter(); assert.ok(until(w, 25, () => told(w, 'argument')), name); w.run(3); assert.ok(!told(w, 'takes_weapon'), name); }
});
test('a blade is out of reach while somebody else stands at it, and his once they have been called away', () => {
  for (const [name, make] of [['on the way', more => far('carving_station', [-5, 0, -1.5], { more })], ['beside him', more => scene('carving_station', { more })]]) {
    const { w, a, b, t, letter } = make((w, a) => { const t = [...w.things.values()].find(t => t.type === 'carving_station'); w.chef = who(w, t.pos.x + t.half.x + 0.3, t.pos.z, { name: 'Cy', role: 'chef' }); w.chef.idle = 60; }); assert.ok(!says(w, a)?.arms, name); const { chef } = w; chef.pos = { x: 10, y: 0, z: 6 }; w.run(0.1); assert.ok(says(w, a)?.arms?.thing === t, name);
    letter(); if (name === 'on the way') { w.run(0.2); assert.ok(a.fury?.fetch); chef.pos = { x: t.pos.x + t.half.x + 0.3, y: 0, z: t.pos.z }; assert.ok(until(w, 25, () => told(w, 'argument'))); w.run(3); assert.ok(!told(w, 'takes_weapon')); assert.ok(!b.dead); } else assert.ok(until(w, 12, () => b.dead));
  }
  const m = scene('back_bar', { more: w => { who(w, -5.6, 0.9, { name: 'Cy', role: 'barman' }).idle = 60; } }); assert.equal(says(m.w, m.a)?.arms?.kind, 'heavy', 'nobody minds a bottle');
});
test('a heavy blow sends them staggering the way the scope said, and into what stands there', () => {
  for (const type of ['champagne_bottle', 'candelabra']) { const { w, a, b, letter } = scene(type), s = says(w, a), from = { ...b.pos }; assert.ok(flat(s.push.from, s.push.to) > 1.5, 'the arrow is as long as the stagger'); letter(); assert.ok(until(w, 12, () => told(w, 'clubs'))); w.run(2); assert.ok(!b.dead); assert.ok(flat(from, b.pos) > 1.5, `${type}: ${flat(from, b.pos)} m`); assert.ok(flat(b.pos, s.push.to) < 0.6, `${type}: ${flat(b.pos, s.push.to)} m beside the arrow`); }
});
test('the stagger always takes a second and a half, and only then it is settled', () => {
  const { w, a, b, letter } = scene('candelabra'); letter(); assert.ok(until(w, 12, () => told(w, 'clubs'))); const e = told(w, 'clubs'), r = b.reels, from = { ...b.pos }; assert.ok(r && r.cause === e && !b.path.length && !b.using && !b.able); assert.ok(Math.abs(r.until - r.since - 1.5) < 1e-6); assert.ok(Math.abs(Math.hypot(r.dir.x, r.dir.z) - 1) < 1e-6 && r.dir.x * (b.pos.x - a.pos.x) + r.dir.z * (b.pos.z - a.pos.z) > 0.5); assert.ok(r.far > 1.5 && r.far <= 2);
  const seen = []; while (b.reels) { seen.push([w.time - r.since, flat(from, b.pos)]); w.run(DT); } assert.ok(seen.filter(([t]) => t < 0.14).every(([, s]) => s < 0.01)); assert.ok(seen.filter(([t]) => t > 0.17 && t < 1.14).every(([t, s]) => Math.abs(s - r.far * (t - 0.15)) < 0.06)); assert.ok(seen.filter(([t]) => t > 1.17).every(([, s]) => Math.abs(s - r.far) < 0.01)); assert.ok(b.down > 4 && !b.dead);
});
test('a wall or a cupboard cuts the stagger short, and the arrow with it', () => {
  for (const type of ['candelabra', 'champagne_bottle']) for (const [name, more, most] of [['wall', (w, a, b) => { b.pos = { x: 13, y: 0, z: 0 }; }, 1], ['cupboard', w => w.add('wardrobe', at(1.2, 0, -1.2)), 1.4]]) { const { w, a, b, letter } = scene(type, { more }), s = says(w, a), from = { ...b.pos }; assert.ok(flat(s.push.from, s.push.to) < most, name); letter(); assert.ok(until(w, 12, () => b.reels), name); assert.ok(b.reels.far < most, name); w.run(1.7); assert.ok(flat(from, b.pos) < most && !b.dead, `${name}, ${type}: ${b.dead?.how}`); }
});
test('what changes during the stagger counts: the fire is out, or they die of something else', () => {
  let f; const o = scene('candelabra', { more: w => { f = w.add('fireplace', at(1.7, 0, 0)); f.lit = true; } }); assert.equal(says(o.w, o.a).push?.kind, 'fire'); o.letter(); assert.ok(until(o.w, 12, () => o.b.reels)); f.lit = false; o.w.run(2); assert.ok(!o.b.dead && o.b.down > 4); const k = scene('candelabra'); k.letter(); assert.ok(until(k.w, 12, () => k.b.reels)); k.w.run(0.4); k.b.die('shot', null); assert.equal(k.b.reels, null); const lies = { ...k.b.pos }; k.w.run(2); assert.ok(flat(lies, k.b.pos) < 0.05); assert.ok(!k.b.falling);
});
test('beaten against a loose railing they go over it, and the claim blames the one who hit them', () => {
  for (const [weak, type] of [[true, 'candelabra'], [false, 'candelabra'], [true, 'champagne_bottle'], [false, 'champagne_bottle']]) {
    const w = new World({ seed: 5 }); w.addRoom({ id: 'balcony', min: { x: -5, y: 6, z: -9 }, max: { x: 5, y: 10, z: 0 }, outdoors: true }); w.addRoom({ id: 'below', min: { x: -14, y: 0, z: -9 }, max: { x: 14, y: 6, z: 14 }, outdoors: true }); const rail = w.add('balcony_railing', at(0, 6, -0.1)), a = who(w, 0, -6.4, { y: 6, name: 'Ada Quill', role: 'guest' }), b = who(w, 0, -1.4, { y: 6, name: 'Bo Drax', role: 'guest', target: true }), s = w.add('writing_desk', at(0, 6, -7.2)), t = w.add(type, at(0, 6.9, -7)); t.body.setTranslation({ x: 0, y: s.pos.y + s.half.y + t.half.y, z: s.pos.z + s.half.z - t.half.z }, true); a.pos = { x: 0, y: 6, z: s.pos.z + s.half.z + 0.4 }; rail.weak = weak; a.feelings.set(b, -0.6); b.idle = 60; w.run(0.2);
    const said = says(w, a); assert.equal(said?.arms?.kind, 'heavy'); assert.equal(said.push?.kind, 'falls'); gadget(w, 'letter', { who: a, at: { ...a.pos, y: a.pos.y + 1.2 } }); assert.ok(until(w, 12, () => told(w, 'clubs')), `${w.events.map(e => e.kind)}`); assert.ok(until(w, 6, () => b.dead), `${type}, loose ${weak}: ${w.events.map(e => e.kind)}`); assert.equal(b.dead.how, 'fell'); assert.equal(inspect(w, b).framed, 'Ada Quill', `${type}, loose ${weak}`);
  }
});
test('the player can spoil it on the way: the knife is gone before he gets there, or shot out of his hand', () => {
  const g = far('carving_station', [-5, 0, 2]); g.letter(); g.w.run(0.4); g.w.breakPart(g.t, g.t.parts.knife, { dir: { x: 1, y: 0, z: 0 }, how: 'shot' }); assert.ok(until(g.w, 20, () => told(g.w, 'argument'))); g.w.run(4); assert.ok(!told(g.w, 'takes_weapon') && !told(g.w, 'stabs')); assert.ok(!g.b.dead);
  const k = far('carving_station', [-5, 0, 2]); k.letter(); assert.ok(until(k.w, 8, () => k.a.wields?.held)); const e = k.w.shoot(k.a.wields.thing, 'blade', { x: 0, y: 0, z: -1 }); k.w.run(0.1); assert.ok(!k.a.dead); assert.equal(k.a.wields, null); assert.ok(k.w.chain(told(k.w, 'drops_weapon')).includes(e)); assert.ok(until(k.w, 20, () => told(k.w, 'argument'))); k.w.run(4); assert.ok(!told(k.w, 'stabs')); assert.equal(k.w.events.filter(e => e.kind === 'takes_weapon').length, 1); assert.ok(!k.b.dead);
  const c = scene('candelabra', { far: 12 }); c.letter(); assert.ok(until(c.w, 3, () => c.a.wields?.held && c.a.path.length)); c.w.shoot(c.t, Object.keys(c.t.parts)[0]); c.w.run(0.1); assert.equal(c.a.wields, null); assert.ok(!c.t.carrier); c.w.run(12); assert.ok(!told(c.w, 'clubs'));
});
test('a lamp comes out of the wall when he takes it, and what falls from his hand shocks nobody', () => {
  const s = scene('desk_lamp', { far: 5 }); s.t.on = true; assert.ok(s.w.powered(s.t)); s.letter(); assert.ok(until(s.w, 3, () => s.a.wields?.held)); assert.ok(!s.w.powered(s.t)); assert.ok(until(s.w, 14, () => told(s.w, 'drops_weapon'))); s.w.run(2); assert.ok(!s.t.live && !s.t.charged && !s.w.powered(s.t)); assert.ok(!s.w.people.some(p => p.dead?.how === 'electrocuted'));
});
test('whatever has a cable has no power in somebody\'s hands, whoever carries it', () => {
  const mains = Object.entries(THINGS).filter(([, d]) => d.power && !d.power.source && d.mount === 'table').map(([type]) => type); assert.ok(mains.length > 5);
  for (const type of mains) { const w = room(), p = who(w, 0, 0), t = w.add(type, at(1, 1, 0)); t.on = true; assert.ok(w.powered(t), type); pickUp(t, p); assert.ok(!w.powered(t), type); assert.ok(t.carrier === p); w.physics.free(); }
  const w = room(), p = who(w, 0, 0), t = w.add('hot_water_bottle', at(1, 1, 0)); pickUp(t, p); assert.equal(t.cut, false);
});
test('a weapon in the hand can be aimed at, is named, and is more than a hand of the body', () => {
  const k = far('carving_station', [-5, 0, 2]), h = { person: k.a, zone: 'hand', what: null }; assert.equal(zoneOf(h), 'body'); k.letter(); assert.ok(until(k.w, 8, () => k.a.wields?.held)); assert.equal(zoneOf(h), 'hand'); assert.match(touch(h), /^Knife in hand/); k.w.shootPerson(k.a, zoneOf(h)); assert.ok(!k.a.dead); assert.equal(k.a.wields, null); assert.equal(zoneOf(h), 'body');
  const c = scene('candelabra', { far: 12 }); c.letter(); assert.ok(until(c.w, 3, () => c.a.wields?.held)); assert.match(touch({ person: c.a, zone: 'hand', what: null }), /^Candelabra in hand/); for (const type of ['knife', 'sword', 'razor', 'bottle']) { assert.ok(THINGS[type], type); assert.ok(SLIPS[type], type); }
});
test('whoever sees the blade coming runs if they are nervous and freezes if they are not; behind their back they do neither, and the sign knows', () => {
  const run = (nervous, yaw) => { const g = far('carving_station', [-5, 0, 2], { more: (w, a, b) => { b.traits.nervous = nervous; b.yaw = yaw; } }), s = says(g.w, g.a); g.letter(); assert.ok(until(g.w, 8, () => g.a.wields?.held)); until(g.w, 5, () => g.b.fleeing || g.b.dead || told(g.w, 'startled')); return { ...g, s }; }, toward = -Math.PI / 2;
  const shy = run(0.95, toward); assert.ok(shy.b.fleeing); assert.equal(shy.s.push?.kind, null); assert.ok(shy.w.chain(told(shy.w, 'flees')).includes(told(shy.w, 'takes_weapon')));
  const calm = run(0.2, toward); assert.ok(!calm.b.fleeing); assert.ok(told(calm.w, 'startled')); assert.equal(calm.s.push?.kind, 'blade'); assert.ok(until(calm.w, 12, () => calm.b.dead));
  const back = run(0.95, -toward); assert.ok(!back.b.fleeing); assert.equal(back.s.push?.kind, 'blade'); assert.ok(until(back.w, 12, () => back.b.dead)); assert.equal(back.b.dead.how, 'stabbed');
});
test('every step has its words and its sound', () => {
  const ada = { name: 'Ada Quill' }, bo = { name: 'Bo Drax' }, thing = type => ({ type, id: 1, def: {} }), e = (kind, type, part = null) => ({ kind, who: ada, with: bo, thing: thing(type), part, armed: part && part !== 'bottles' ? 'blade' : 'heavy' });
  for (const [event, past, now] of [
    [e('takes_weapon', 'carving_station', 'knife'), 'Ada Quill took a knife from the carving station.', 'Ada Quill has taken a knife from the carving station.'], [e('takes_weapon', 'candelabra'), 'Ada Quill picked up the candelabra.', 'Ada Quill has picked up the candelabra.'],
    [e('stabs', 'sword'), 'Ada Quill went for Bo Drax with a sword.', 'Ada Quill has gone for Bo Drax with a sword.'], [e('clubs', 'bottle'), 'Ada Quill hit Bo Drax with a bottle.', 'Ada Quill has hit Bo Drax with a bottle.'], [e('drops_weapon', 'candelabra'), 'Ada Quill let go of the candelabra.', 'Ada Quill has let go of the candelabra.']
  ]) { assert.equal(say(event), past); assert.equal(sayLive(event), now); }
  for (const kind of ['takes_weapon', 'stabs', 'clubs', 'drops_weapon']) assert.ok(HEARD[kind], kind);
});
test('a camera that sees the deed says who did it', () => {
  const { w, a, b, letter } = scene('carving_station'), c = w.add('security_camera', at(-6, 3, -7), {}); c.face?.(0); letter(); assert.ok(until(w, 12, () => b.dead)); const seen = c.film.find(f => f.e.kind === 'stabs'); assert.ok(seen, 'the camera keeps it'); seen.seen = true; assert.ok(inspect(w, b).evidence.some(e => /shows Ada Quill going for Bo Drax with a knife\./.test(e.text)), JSON.stringify(inspect(w, b).evidence));
});
test('a knife that hits home is somebody else\'s fault, a knife that is only picked up is not', () => {
  const blamed = (w, b) => clauseMet({ clause: { id: 'blame', arg: null } }, { world: w, victim: b, target: b, contract: {}, result: inspect(w, b), career: {} }), s = scene('carving_station'); s.letter(); assert.ok(until(s.w, 12, () => s.b.dead)); assert.ok(blamed(s.w, s.b));
  const u = scene('carving_station', { far: 12 }); u.letter(); assert.ok(until(u.w, 3, () => u.a.wields && u.a.path.length)); u.b.die('smoke', u.w.emit('cloud', { at: u.b.pos, cause: u.w.emit('shot', { at: u.b.pos }) })); assert.ok(!blamed(u.w, u.b));
});
test('what breaks when he lets go is his own doing: the owner blames him and nobody else, and he blames nobody for his own', () => {
  const lamp = (mine, hate) => { let c, d; const s = scene('desk_lamp', { hate, more: (w, a, b) => { d = who(w, 0.4, 1.6, { name: 'Di Moss', role: 'guest' }); c = who(w, -2, 5, { name: 'Cy Vane', role: 'guest' }); d.idle = c.idle = 60; b.traits.brave = d.traits.brave = 1; } }); s.t.owner = mine ? s.a : c; s.letter(); assert.ok(until(s.w, 12, () => told(s.w, 'clubs'))); const from = s.w.events.length; s.w.run(6); const broke = s.w.events.slice(from).find(e => e.thing === s.t && ['shatter', 'burst_open', 'breaks'].includes(e.kind)); assert.ok(broke, 'the lamp breaks on the floor'); return { ...s, c, d, rows: s.w.events.slice(from).filter(e => e.kind === 'argument') }; };
  const own = lamp(true); assert.equal(own.rows.length, 0, own.rows.map(e => `${e.who.name} at ${e.with.name}`).join()); own.w.physics.free();
  const other = lamp(false); assert.ok(other.rows.length && other.rows.every(e => e.who === other.c && e.with === other.a), other.rows.map(e => `${e.who.name} at ${e.with.name}`).join() || 'nobody is angry'); other.w.physics.free();
});
test('shot out of somebody\'s hand, a thing is still the fault of whoever held it, and the sign says so', () => {
  for (const mine of [true, false]) {
    let c; const { w, a, t, letter } = scene('desk_lamp', { far: 14, more: w => { c = who(w, -2, 5, { name: 'Cy Vane', role: 'guest' }); c.idle = 60; const d = who(w, -4.6, 1.2, { name: 'Di Moss', role: 'guest' }); d.idle = 60; } }); t.owner = mine ? a : c; letter(); assert.ok(until(w, 8, () => a.wields?.held)); const said = grievance(w, t, Object.keys(t.parts)[0]); if (mine) assert.equal(said, null); else assert.ok(said.blames === a, said.blames?.name); w.physics.free();
  }
});
test('whoever loses the weapon fetches the next one in reach, never the one just lost, and goes on without if there is none', () => {
  const two = (more = () => {}) => { let n; const s = scene('candelabra', { far: 12, more: (w, a, b) => { n = w.add('champagne_bottle', at(-1, 0.8, 0)); const d = w.add('writing_desk', at(-1, 0, 0)); n.body.setTranslation({ x: -1, y: d.pos.y + d.half.y + n.half.y, z: d.half.z - n.half.z }, true); more(w, a, b); } }); s.letter(); assert.ok(until(s.w, 4, () => s.a.wields?.held && s.a.path.length)); assert.ok(s.a.wields.thing === s.t); s.w.shoot(s.t, Object.keys(s.t.parts)[0]); s.w.run(0.1); assert.equal(s.a.wields, null); return { ...s, n }; };
  const g = two(); assert.ok(until(g.w, 1, () => g.a.fury?.arms?.thing === g.n), 'the sign knows the next one'); assert.ok(until(g.w, 8, () => g.a.wields?.thing === g.n)); assert.ok(until(g.w, 12, () => told(g.w, 'clubs')), `${g.w.events.map(e => e.kind)}`); assert.ok(told(g.w, 'clubs').thing === g.n); g.w.physics.free();
  const o = two(); assert.ok(until(o.w, 8, () => o.a.wields?.held)); o.w.shoot(o.n, Object.keys(o.n.parts)[0]); o.w.run(12); assert.equal(o.w.events.filter(e => e.kind === 'takes_weapon').length, 2); assert.ok(!told(o.w, 'clubs')); assert.ok(told(o.w, 'argument') && told(o.w, 'shove'), `${o.w.events.map(e => e.kind)}`); o.w.physics.free();
});
