import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { inspect, say, sayLive } from '../src/sim/inspector.js';
import { clauseMet } from '../src/play/clauses.js';
import { HEARD } from '../src/play/sound/events.js';
import { grievance, summons } from '../src/sim/quarrel.js';
import { at, gadget, story, who } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), told = (w, kind) => w.events.find(e => e.kind === kind), until = (w, s, ok) => { for (let t = 0; t < s; t += 0.05) { w.run(0.05); if (ok()) return true; } return false; };
const room = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -8 }, max: { x: 14, y: 5, z: 8 } }); return w; };
const HANGS = { crossed_swords: 1.3, back_bar: 0, dartboard: 1.4 };
const scene = (type, { hate = -0.6, far = 6, more } = {}) => {
  const w = room(), a = who(w, -6, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, -6 + far, 0, { name: 'Bo Drax', role: 'guest', target: true }), t = type && w.add(type, at(-6, HANGS[type] ?? (['knife_block', 'champagne_bottle', 'candelabra', 'chess_set', 'soup_tureen'].includes(type) ? 0.9 : 0), 0));
  if (t) { if (['knife_block', 'champagne_bottle', 'candelabra', 'chess_set', 'soup_tureen'].includes(type)) { const s = w.add('writing_desk', at(-6, 0, 0)); a.pos = { x: -6, y: 0, z: s.half.z + 0.4 }; t.body.setTranslation({ x: -6, y: s.pos.y + s.half.y + t.half.y, z: s.half.z - t.half.z }, true); } else a.pos = { x: -6, y: 0, z: t.half.z + 0.45 }; }
  a.feelings.set(b, hate); b.idle = 60; more?.(w, a, b); w.run(0.2); const letter = () => gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); return { w, a, b, t, letter };
};
const says = (w, a) => summons(w, { ...a.pos, y: 1.2 });

test('a rival who hates the target takes the blade beside him and stabs them, and the claim calls him guilty', () => {
  for (const [type, part] of [['carving_station', 'knife'], ['knife_block', 'knives'], ['crossed_swords', 'blades'], ['shaving_stand', 'razor']]) {
    const { w, a, b, t, letter } = scene(type), s = says(w, a); assert.ok(s?.who === a && s.blames === b, type); assert.equal(s.push?.kind, 'blade', type); assert.ok(s.arms.thing === t); assert.equal(s.arms.part, part); letter(); w.run(0.1); assert.ok(a.wields?.thing === t, type); assert.equal(a.wields.kind, 'blade'); assert.equal(a.wields.part, part); assert.ok(a.wields.on === b);
    assert.ok(until(w, 12, () => b.dead), `${type}: ${w.events.map(e => e.kind)}`); assert.equal(b.dead.how, 'stabbed'); const hit = told(w, 'stabs'); assert.ok(hit.who === a && hit.with === b && hit.thing === t); assert.equal(hit.part, part); assert.ok(hit.time - told(w, 'argument').time >= 1.15, 'he can be seen to wind up'); assert.ok(t.parts[part].broken); assert.ok(!told(w, 'shove'));
    assert.ok(inspect(w, b).evidence.some(e => e.text === 'Ada Quill has some explaining to do.'), type); assert.match(story(w, b), /Ada Quill/); w.run(1); assert.equal(a.wields, null); assert.ok(told(w, 'drops_weapon'));
  }
});
test('a heavy loose thing knocks them down, and they get up again', () => {
  for (const type of ['champagne_bottle', 'candelabra', 'back_bar']) {
    const { w, a, b, t, letter } = scene(type), s = says(w, a); assert.ok(s, type); assert.equal(s.arms?.kind, 'heavy', type); assert.equal(s.push?.kind, null, type); letter(); assert.ok(until(w, 12, () => told(w, 'clubs')), `${type}: ${w.events.map(e => e.kind)}`); assert.ok(!b.dead); assert.ok(b.down > 4); assert.ok(told(w, 'clubs').thing === t); w.run(12); assert.ok(!b.dead && b.able, type);
  }
});
test('a heavy blow kills on a bad fall, and the sign says so before', () => {
  for (const [name, how, kind, set] of [['fireplace', 'burned', 'fire', w => w.add('fireplace', at(1.7, 0, 0))], ['marble', 'cracked their head', 'hard', w => w.add('steel_worktop', at(1.2, 0, 0))]]) {
    const { w, a, b, letter } = scene('candelabra', { more: set }), s = says(w, a); assert.equal(s.push?.kind, kind, name); letter(); assert.ok(until(w, 12, () => told(w, 'clubs')), name); w.run(1.5); assert.equal(b.dead?.how, how, name); assert.ok(inspect(w, b).evidence.some(e => e.text === 'Ada Quill has some explaining to do.'), name);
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
test('no weapon: a full pot, a toy, a thing out of reach or on the floor', () => {
  for (const [name, type, more] of [['pot', 'soup_tureen'], ['toy', 'chess_set'], ['darts', 'dartboard'], ['far', 'carving_station', (w, a) => { a.pos = { x: -6, y: 0, z: 2.4 }; }], ['floor', 'champagne_bottle', (w, a) => { const t = [...w.things.values()].find(t => t.type === 'champagne_bottle'); t.body.setTranslation({ x: a.pos.x, y: t.half.y, z: a.pos.z + 0.5 }, true); }]]) { const { w, a, letter } = scene(type, { more }); assert.ok(!says(w, a)?.arms, name); letter(); w.run(12); assert.ok(!told(w, 'takes_weapon'), name); }
});
test('an open pistol case still comes first, unless he already has something in his hand', () => {
  const w = room(), a = who(w, -8, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0, 0, { target: true }), c = w.add('duelling_pistols', at(3, 0, 3)); c.open = true; w.add('carving_station', at(-0.6, 0, -0.8)); a.feelings.set(b, -0.6); w.run(0.2); assert.ok(!says(w, a)?.arms); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); assert.ok(until(w, 30, () => told(w, 'takes_pistol'))); assert.ok(!told(w, 'takes_weapon'));
});

test('every step has its words and its sound', () => {
  const ada = { name: 'Ada Quill' }, bo = { name: 'Bo Drax' }, thing = type => ({ type, id: 1, def: {} }), e = (kind, type, part = null) => ({ kind, who: ada, with: bo, thing: thing(type), part, armed: part && part !== 'bottles' ? 'blade' : 'heavy' });
  for (const [event, past, now] of [
    [e('takes_weapon', 'carving_station', 'knife'), 'Ada Quill took a knife from the carving station.', 'Ada Quill has taken a knife from the carving station.'], [e('takes_weapon', 'candelabra'), 'Ada Quill picked up the candelabra.', 'Ada Quill has picked up the candelabra.'],
    [e('stabs', 'crossed_swords', 'blades'), 'Ada Quill went for Bo Drax with a sword.', 'Ada Quill has gone for Bo Drax with a sword.'], [e('clubs', 'back_bar', 'bottles'), 'Ada Quill hit Bo Drax with a bottle.', 'Ada Quill has hit Bo Drax with a bottle.'], [e('drops_weapon', 'candelabra'), 'Ada Quill let go of the candelabra.', 'Ada Quill has let go of the candelabra.']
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
