import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { sayLive, say } from '../src/sim/inspector.js';
import { dangers, gap } from '../src/sim/dangers.js';
import { at, lab, who, kinds, gadget } from './bench.js';
import { aimAt } from './spots.js';

const TOLD = new Set(['held', 'missed_by']), told = w => w.events.filter(e => TOLD.has(e.kind)), short = s => !!s && s.trim().split(/\s+/).length <= 5;
const HOLDING = new Set(['support', 'brake', 'valve', 'vent', 'vessel', 'switch', 'cable', 'latch', 'grip', 'step', 'safety', 'pin', 'winch', 'tether', 'holdback', 'clutch']);
const PLAIN = new Set(['shot', 'snap', 'weaken', 'opened', 'stuck', 'switched_on', 'switched_off', 'lights_on', 'brake_gone', 'grip_lost', 'burst_open', 'leak', 'ping', 'rattle', 'crash', 'swing', 'startled', 'investigates', 'flees', 'wary']);
const place = (w, type, x = 0) => { const d = THINGS[type], h = d.size[1], y = { ceiling: 8.9 - h, cable: 3, roof: 8 - h, wall: 1.5 }[d.mount] ?? 0.01; return w.add(type, at(x, Math.max(y, 0.01), d.mount === 'wall' ? -13.9 : 0)); };
const target = (w, x, z) => who(w, x, z, { target: true });
const STATES = { normal: () => {}, 'without power': w => { for (const c of w.circuits.values()) c.on = false; }, empty: (w, t) => { t.litres = 0; } };

for (const [state, set] of Object.entries(STATES)) test(`no shot at anything that holds, blocks, guards or carries ends in silence (${state})`, () => {
  const bad = []; let n = 0; for (const [type, d] of Object.entries(THINGS)) for (const part of d.parts.filter(p => HOLDING.has(p.role))) {
    if (state === 'without power' && !d.power || state === 'empty' && !d.holds) continue; const w = lab({ outdoors: d.room === 'terrace' }), t = place(w, type), name = `${type}, ${part.name} (${part.role})`; set(w, t); target(w, t.half.x + 1.6, t.pos.z); w.run(0.3); const was = { ...t.pos }, up = t.up, mark = w.events.length; n++;
    w.shoot(t, part.name, at(0.1, -0.05, -1)); w.run(6.5); const own = w.events.slice(mark), moved = t.gone || Math.hypot(t.pos.x - was.x, t.pos.y - was.y, t.pos.z - was.z) > 0.3 || up - t.up > 0.2, leaks = own.some(e => e.kind === 'leak') && (t.litres > 0 || !d.holds), runs = own.some(e => e.kind === 'switched_on') && w.powered(t) || own.some(e => e.kind === 'switched_on') && !d.power, lit = own.some(e => e.kind === 'lights_on') && state === 'without power', tells = own.filter(e => TOLD.has(e.kind));
    if (tells.length > 1) bad.push(`${name} says ${tells.map(sayLive).join(' and ')}`); for (const e of tells) if (!short(sayLive(e))) bad.push(`${name}: "${sayLive(e)}"`);
    if (!tells.length && !moved && !leaks && !runs && !lit && own.every(e => PLAIN.has(e.kind))) bad.push(`${name} is silent: ${own.map(e => e.kind).join(' ')}`); w.physics.free();
  } assert.deepEqual(bad, []); assert.ok(n > 20, `${n} shots`);
});

const after = (type, part, put = () => {}, s = 6.5) => { const w = lab(), t = place(w, type); put(w, t); w.run(0.3); const shot = w.shoot(t, part, at(0.1, -0.05, -1)); w.run(s); return { w, t, shot, all: told(w), e: told(w)[0] }; };
test('a lift that stays put says that the brake holds it, also with the target inside, and the other way round', () => {
  for (const inside of [false, true]) { const { w, t, shot, all, e } = after('lift', 'cable', (w, t) => { const p = target(w, inside ? 0 : 4, 0); if (inside) p.pos = at(t.pos.x, t.pos.y - t.half.y, t.pos.z); }, 2.4); assert.equal(all.length, 1, kinds(w).join(' ')); assert.equal(e.kind, 'held'); assert.equal(e.thing, t); assert.equal(e.cause, shot); assert.equal(e.loud, 0); assert.deepEqual(e.by, { what: 'part', name: 'brake', count: 1 }); assert.equal(sayLive(e), 'The brake still holds it.'); assert.ok(e.time - shot.time > 1.8 && e.time - shot.time < 2.4); }
  assert.equal(sayLive(after('lift', 'brake').e), 'The cable still holds it.');
});
test('what hangs from two chains or hooks says that one still holds it, and what falls does not', () => {
  assert.equal(sayLive(after('double_chandelier', 'left chain').e), 'One chain still holds it.'); assert.equal(sayLive(after('string_lights', 'right hook').e), 'One hook still holds it.'); assert.equal(sayLive(after('hotel_sign', 'left bolt').e), 'One bolt still holds it.');
  assert.deepEqual(after('chandelier', 'chain').all, []); const both = after('double_chandelier', 'left chain', () => {}, 1); both.w.shoot(both.t, 'right chain', at(0.1, -0.05, -1)); both.w.run(6.5); assert.deepEqual(told(both.w), []);
  assert.equal(sayLive({ kind: 'held', thing: both.t, part: 'left chain', by: { what: 'part', name: 'chain', count: 2 } }), 'Two chains still hold it.');
});
test('no power, nothing left inside and switched off are said as such', () => {
  const dead = after('treadmill', 'speed dial', w => STATES['without power'](w)); assert.deepEqual(dead.e.by, { what: 'power' }); assert.equal(sayLive(dead.e), 'There is no power.');
  const dry = after('whisky_cask', 'tap', STATES.empty); assert.deepEqual(dry.e.by, { what: 'empty' }); assert.equal(sayLive(dry.e), 'Nothing left in it.'); assert.deepEqual(after('whisky_cask', 'tap').all, []);
  const off = after('television', 'socket'); assert.deepEqual(off.e.by, { what: 'off' }); assert.equal(sayLive(off.e), 'It is switched off.'); assert.deepEqual(after('hair_dryer', 'switch').all, []);
});
test('what is open, loose or jammed with nobody there says so, and says nothing when somebody is caught in it', () => {
  for (const [type, part, how, line] of [['cellar_hatch', 'bolt', 'open', 'Open, but nobody near it.'], ['balcony_railing', 'left bolt', null, 'One bolt still holds it.'], ['ladder', 'rung', 'loose', 'Loose, but nobody near it.'], ['walk_in_freezer', 'door latch', 'jammed', 'Jammed, but nobody near it.']]) { const { e } = after(type, part); if (how) assert.deepEqual(e.by, { what: 'nobody', how }, type); assert.equal(sayLive(e), line); }
  const { w, all } = after('walk_in_freezer', 'door latch', (w, t) => { const p = target(w, 0, 3); p.goUse(t, 'open'); for (let i = 0; i < 40 && p.using?.thing !== t; i++) w.run(0.25); assert.equal(p.using?.thing, t); p.using.left = 60; }); assert.deepEqual(all, [], kinds(w).join(' '));
});
test('what falls onto something is said to be caught by it', () => {
  for (const top of ['disco_ball', 'ceiling_fan', 'spotlight']) { const { w, t, all, e } = after(top, THINGS[top].parts.find(p => p.role === 'support').name, w => { w.add('billiard_table', at(0, 0.01, 0)); }); assert.equal(all.length, 1, kinds(w).join(' ')); assert.equal(e.kind, 'held'); assert.equal(e.by.what, 'thing'); assert.equal(e.by.thing.type, 'billiard_table'); assert.equal(sayLive(e), 'The billiard table caught it.'); assert.ok(t.pos.y > 0.9 && Math.abs(e.at.y - t.pos.y) < 0.3); }
  const seat = z => after('disco_ball', 'cable', w => { w.add('billiard_table', at(0, 0.01, 0)); target(w, 0, z); }); assert.equal(seat(1.4).e.kind, 'held', 'at the table'); assert.equal(seat(2.9).e.kind, 'missed_by', 'a step away from it');
  for (const type of Object.keys(THINGS)) { const line = sayLive({ kind: 'held', by: { what: 'thing', thing: { type } } }); assert.ok(short(line), line); }
});
test('a near miss gives the distance to the target, a wide one and a hit say nothing', () => {
  for (const far of [1.5, 2, 2.6]) { const { w, t, shot, all, e } = after('chandelier', 'chain', (w, t) => { target(w, t.half.x + far, 0); }); assert.equal(all.length, 1, `${far}: ${kinds(w).join(' ')}`); assert.equal(e.kind, 'missed_by'); assert.equal(e.thing, t); assert.equal(e.who, w.people[0]); assert.equal(e.cause, shot); assert.equal(e.loud, 0); assert.ok(e.distance > 0 && e.distance < 3 && e.distance <= far && far - e.distance < 1.1, `${far}: ${e.distance}`); assert.equal(sayLive(e), `Missed by ${e.distance.toFixed(1)} m.`); assert.equal(say(e), null); }
  assert.equal(after('chandelier', 'chain', (w, t) => { target(w, t.half.x + 11, 0); }).all.length, 0); const hit = after('chandelier', 'chain', w => { target(w, 0, 0); }); assert.ok(hit.w.people[0].dead); assert.deepEqual(hit.all, []);
  assert.deepEqual(after('chandelier', 'chain', (w, t) => { who(w, t.half.x + 1, 0); }).all, [], 'only the target counts');
});
test('something that is knocked over or rolls past the target counts as a near miss too', () => {
  const fell = after('suit_of_armour', 'stand', w => { target(w, 2.2, 0); }); assert.equal(fell.e?.kind, 'missed_by', kinds(fell.w).join(' ')); const rolls = lab(), t = rolls.add('grand_piano', at(0, 0.01, 0)), brake = Object.values(t.parts).find(p => p.role === 'brake').name; target(rolls, 0, 3.2); rolls.run(0.3); rolls.shoot(t, brake, at(1, 0, 0)); rolls.run(6.5); assert.equal(told(rolls).at(-1)?.kind, 'missed_by', kinds(rolls).join(' '));
});
test('whatever else comes of a shot counts as something that happened, also kinds of event that are new', () => {
  const later = kind => after('cellar_hatch', 'bolt', (w, t) => { w.listeners.push(e => { if (e.kind === 'opened' && e.thing === t) w.after(1, () => w.emit(kind, { thing: t, cause: e })); }); }).all; assert.equal(later('ping').length, 1); for (const kind of ['folds_up', 'avalanche', 'comes_off', 'arrives', 'something_new']) assert.deepEqual(later(kind), [], kind);
  const fell = kind => after('cellar_hatch', 'bolt', (w, t) => { const p = who(w, t.half.x + 1, 0); w.listeners.push(e => { if (e.kind === 'opened') w.after(1, () => w.emit(kind, { thing: t, who: p, cause: e })); }); }).all; assert.equal(fell('startled').length, 1); for (const kind of ['falls_into', 'lands_on']) assert.deepEqual(fell(kind), [], kind);
});
test('only the winch says that something is in the way, and the remote says what it did', () => {
  const said = {}; for (const [type, d] of Object.entries(THINGS)) if (d.power && !d.power.source) { const w = lab({ outdoors: d.area === 'terrace' }), t = place(w, type); w.run(0.3); const was = t.on; if (gadget(w, 'thumb', { thing: t, at: { ...t.pos } }) === false) continue; w.run(6.5); const by = told(w)[0]?.by?.what ?? null; assert.notEqual(by, 'way', type); if (was && !t.on && kinds(w).includes('switched_off')) said[type] = by; w.physics.free(); }
  assert.equal(said.fruit_machine, 'off'); assert.deepEqual(Object.entries(said).filter(([, by]) => by !== 'off'), []);
});
test('gadgets are answered too: a thumb on a switch and a winch on something fixed', () => {
  const w = lab(), tv = w.add('television', at(0, 1.5, -13.9)); w.run(0.3); gadget(w, 'thumb', { thing: tv, at: { ...tv.pos } }); w.run(2.4); assert.equal(sayLive(told(w)[0]), 'It is switched off.');
  const v = lab(), sign = v.add('oil_painting', at(0, 2.5, -13.9)); target(v, 1.6, -12.5); v.run(0.3); gadget(v, 'winch', { thing: sign, at: { ...sign.pos }, to: { at: at(0, 1, -10) } }); v.run(6.5); assert.ok(told(v).length <= 1);
});
test('only what the player does is answered: a blast, a guard or a fire that breaks something is not', () => {
  const w = lab(), t = place(w, 'double_chandelier'); w.run(0.3); w.breakPart(t, t.parts['left chain'], { dir: at(0, 0, -1), cause: w.emit('explosion', { at: at(3, 4, 0) }), how: 'blast' }); w.run(4); assert.deepEqual(told(w), []); w.shoot(t, 'right chain', at(0, 0, -1), w.events[0]); w.run(4); assert.deepEqual(told(w), []);
});
test('a guest whom the shot draws over does not silence the note, whether curious or alarmed', () => {
  for (const nervous of [0, 0.95]) for (const [type, part] of [['wardrobe', 'door catch'], ['lift', 'cable']]) {
    const w = lab(), t = w.add(type, { x: 0, y: 0.01, z: 0 }), p = who(w, 4, 3, { traits: { curious: 1, nervous } }); p.yaw = Math.atan2(-4, -3); w.run(0.5); w.shoot(t, part, { x: 0.1, y: -0.05, z: -1 }); w.run(6.5); const drew = w.events.filter(e => ['lured', 'alarmed'].includes(e.kind) && e.who === p); assert.equal(drew.length > 0, true, `${type}: nobody is drawn, so this shows nothing`); assert.equal(w.events.filter(e => e.kind === 'held').length, 1, `${type} ${nervous}: ${w.events.map(e => e.kind).join(' ')}`); w.physics.free();
  }
});
test('somebody drawn by the snap instead of the shot does not silence the note either', () => {
  for (const kind of ['lured', 'alarmed']) { const w = lab(), t = place(w, 'lift'), p = who(w, 4, 3); w.run(0.5); w.shoot(t, 'cable', { x: 0.1, y: -0.05, z: -1 }); w.emit(kind, { at: p.pos, who: p, to: p.pos, cause: w.events.findLast(e => e.kind === 'snap') }); w.run(6.5); assert.equal(told(w).length, 1, kind); w.physics.free(); }
});

const ringed = (type, part, stand, { y = 0.01, z = 0, outdoors = false } = {}) => { const w = lab({ outdoors }), t = w.add(type, at(0, y, z)); w.run(0.3); const ring = dangers(w).find(d => d.thing === t && d.part === part && !d.verbs && d.live), p = target(w, 0, 0); p.pos = { ...stand(ring) }; p.freeze = 99; const far = gap(ring, p.pos); w.shoot(t, part, aimAt(t)); w.run(7); return { w, p, ring, far, e: told(w).at(-1) }; };
const beside = by => ring => { const n = Math.hypot(ring.span.x, ring.span.z), a = n ? { x: -ring.span.z / n, z: ring.span.x / n } : { x: 1, z: 0 }; return { x: ring.spot.x + a.x * (ring.r + by), y: ring.spot.y, z: ring.spot.z + a.z * (ring.r + by) }; };
test('after a miss at something with a ring the note tells how far the target stood from it', () => {
  for (const [type, part, by, o] of [['icicles', 'roots', 1.2, { y: 3, outdoors: true }], ['shoe_polisher', 'brushes', 1.3], ['chandelier', 'chain', 1.5, { y: 3.6 }]]) { const { w, p, far, e } = ringed(type, part, beside(by), o); assert.ok(!p.dead, type); assert.equal(e?.kind, 'missed_by', `${type}: ${kinds(w).join(' ')}`); assert.ok(e.who === p); assert.ok(Math.abs(e.distance - by) < 0.05 && Math.abs(far - by) < 0.05, `${type} ${e.distance}`); assert.ok(Math.abs(Math.hypot(e.at.x - e.stood.x, e.at.z - e.stood.z) - by) < 0.05); assert.ok(e.ring && gap(e.ring, e.at) < 0.02); assert.ok(short(sayLive(e))); w.physics.free(); }
});
test('no distance when it hit them or when they are nowhere near', () => {
  const hit = ringed('chandelier', 'chain', r => ({ ...r.spot }), { y: 3.6 }); assert.ok(hit.p.dead); assert.ok(!told(hit.w).some(e => e.kind === 'missed_by')); hit.w.physics.free(); const far = ringed('shoe_polisher', 'brushes', () => at(13, 0, 13)); assert.ok(!told(far.w).some(e => e.kind === 'missed_by')); far.w.physics.free();
});
test('any log that carries others counts for the note when the heap rolls past the target, a top one does not', () => {
  const near = y => { const w = lab(), t = place(w, 'firewood_stack'); w.run(0.3); target(w, 0, -3.4); w.shoot(t, 'logs', at(0, 0, -1), null, { x: t.pos.x, y: t.pos.y - t.half.y + y, z: t.pos.z + t.half.z }); w.run(6); return told(w).map(e => e.kind); }; assert.deepEqual(near(0.4), ['missed_by']); assert.deepEqual(near(0.85), []);
});
