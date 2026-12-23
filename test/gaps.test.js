import test from 'node:test';
import assert from 'node:assert/strict';
import { say } from '../src/sim/inspector.js';
import { at, lab, who, hotel, doing, kinds, mine, story, gadget, dir } from './bench.js';

const on = (type, verb, part, o = {}) => { const w = lab(o), t = w.add(type, at(0, 0, 0)), p = who(w, 2.4, 0); w.run(0.3); assert.ok(doing(w, p, t, verb), `${type}: never got to ${verb}`); const from = p.world.events.length; if (part) w.shoot(t, part); return { w, t, p, new: () => w.events.slice(from).map(e => e.kind) }; };
const fell = p => p.dead || p.down > 0;

test('a seat that goes takes its sitter with it, whatever the seat', () => {
  for (const [type, verb, part] of [['dining_chair', 'sit', 'leg'], ['bar_stool', 'sit', 'leg'], ['leather_armchair', 'sit', 'leg'], ['massage_table', 'relax', 'leg lock'], ['banquet_table', 'sit', 'leg'], ['writing_desk', 'sit', 'leg']]) { const { w, p, t } = on(type, verb, part); w.run(2); assert.ok(fell(p), `${type} moved to ${t.pos.x.toFixed(1)}, ${t.pos.z.toFixed(1)} and the sitter stayed put`); assert.ok(p.using === null); w.physics.free(); }
});
test('a seat dragged or knocked away does the same, and it is blamed on whoever pulled it', () => { const { w, t, p } = on('leather_armchair', 'sit'), post = w.add('fireplace', at(-8, 0, 0)); gadget(w, 'winch', { thing: t, at: { ...t.pos }, to: { thing: post, at: { ...post.pos } } }); w.run(1.5); assert.ok(fell(p)); assert.ok(mine(w, p.dead?.event ?? p.downCause)); });
test('leaning on something that rolls away is a fall too', () => { const { w, p } = on('grand_piano', 'lean', 'wheel brake'); w.run(3); assert.ok(fell(p)); });
test('sitting quietly stays quiet', () => { for (const [type, verb] of [['dining_chair', 'sit'], ['bar_stool', 'sit'], ['leather_armchair', 'sleep'], ['massage_table', 'relax'], ['four_poster_bed', 'sleep']]) { const { w, p } = on(type, verb); w.run(8); assert.ok(!fell(p) && p.using, type); w.physics.free(); } });
test('a rung shot out from under someone already on the ladder drops them', () => { for (const [type, verb] of [['library_ladder', 'use'], ['library_ladder', 'read'], ['ladder', 'use']]) { const { w, p, new: now } = on(type, verb, 'rung'); w.run(0.5); assert.ok(fell(p), `${type} ${verb}`); assert.ok(now().includes('gives_way')); assert.match(p.dead ? story(w, p) : w.events.map(say).filter(Boolean).join(' '), /gave way/); } });

test('water stays in its own room, and soaks nothing through a floor or a wall', () => {
  const w = hotel(), below = w.add('jukebox', at(28, 0, -6), { room: 'spa' }), beside = w.add('gramophone', at(21.6, 5, -6), { room: 'suite_e' }), here = w.add('gift_pile', at(28, 5, -6), { room: 'suite_r' }); w.pour('water', 60, at(26, 5, -6), 15, w.emit('shot', { at: at(26, 5, -6) })); w.run(6); assert.ok(here.wet > 0.2); assert.equal(below.wet, 0); assert.equal(beside.wet, 0);
});
test('a flood upstairs comes through the ceiling after a while, where the player can see it', () => {
  const w = hotel(), tub = w.add('bathtub', at(28, 5, -6), { room: 'suite_r' }), lamp = w.add('jukebox', at(28, 0, -6), { room: 'spa' }); w.shoot(tub, 'tub'); w.run(6); assert.ok(!kinds(w).includes('drips')); w.run(30); const e = w.events.find(e => e.kind === 'drips'); assert.ok(e, 'the ceiling held'); assert.equal(e.room.id, 'spa'); assert.ok(mine(w, e)); assert.ok(w.puddles.some(q => q.room.id === 'spa')); assert.ok(lamp.wet > 0); assert.match(say(e), /ceiling/);
});
test('ceiling-wire: a burst aquarium or a bath left running upstairs drips below, wets the floor and reaches a live wire', () => {
  for (const [type, part] of [['aquarium', 'glass'], ['bathtub', 'tap']]) {
    const w = hotel(), source = w.add(type, at(28, 5, -6), { room: 'suite_r' }); w.shoot(source, part); let e; for (let i = 0; i < 160 && !e; i++) { w.run(0.25); e = w.events.find(e => e.kind === 'drips'); } assert.ok(e, `${type}: the ceiling held`); assert.ok(mine(w, e)); const d = w.drips.find(d => d.event === e); assert.ok(d, 'nothing for the eye to see');
    assert.equal(d.room.id, 'spa'); assert.ok(Math.abs(d.at.y - d.room.max.y) < 0.01); assert.equal(d.fluid, 'water'); assert.ok(d.rate > 0 && d.rate < 2); w.run(3); assert.ok(w.puddles.some(q => q.room.id === 'spa' && !q.frozen && q.litres > 1), `${type}: dry below`);
    const lamp = w.add('jukebox', at(d.at.x + 1, 0, d.at.z), { room: 'spa' }), p = who(w, d.at.x, d.at.z); w.shoot(lamp, 'cable'); w.run(3); const live = w.events.find(e => e.kind === 'live_puddle' && e.room.id === 'spa'); assert.ok(live, `${type}: the water never found the wire`); assert.ok(w.web(live).includes(e)); assert.equal(p.dead?.how, 'electrocuted', type); assert.match(story(w, p), /ceiling/); w.physics.free();
  }
});
test('the drip stops once the water upstairs has run out or gone', () => { const w = hotel(), tub = w.add('bathtub', at(28, 5, -6), { room: 'suite_r' }); w.shoot(tub, 'tub'); w.run(25); assert.equal(w.drips.length, 1); w.run(60); assert.equal(w.drips.length, 0); });
test('a small spill upstairs does not come through', () => { const w = hotel(); w.pour('water', 3, at(26, 5, -6), 15, null); w.run(40); assert.ok(!kinds(w).includes('drips')); });
test('current stays with the water it is in', () => { const w = hotel(), lamp = w.add('jukebox', at(28, 5, -6), { room: 'suite_r' }), p = who(w, 28, -4.8), q = who(w, 28, -4.8, { y: 5 }); w.pour('water', 9, at(28, 0, -5), 15, null); w.pour('water', 9, at(28, 5, -5), 15, null); w.shoot(lamp, 'cable'); w.run(1); assert.equal(q.dead?.how, 'electrocuted'); assert.ok(!p.dead, 'killed through the floor'); });
test('a flame does not light a spill on another floor', () => { const w = hotel(), c = w.add('floor_candle', at(28, 5, -6), { room: 'suite_r' }); assert.ok(c.lit); w.pour('spirits', 6, at(28, 0, -6), 20, null); w.run(5); assert.ok(!kinds(w).includes('ignite')); });
test('plunge pool: breaking its own lamp electrifies the water', () => { const { w, p } = on('plunge_pool', 'bathe', 'lamp'); w.run(1); assert.equal(p.dead?.how, 'electrocuted'); assert.ok(mine(w, p.dead.event)); });

const facing = t => { const q = t.body.rotation(); return 2 * Math.atan2(q.y, q.w); };
test('shooting a swivel turns the thing itself, not only its aim', () => { for (const type of ['spotlight', 'security_camera', 'telescope', 'snow_cannon', 'confetti_cannon']) { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); const was = facing(t); w.shoot(t, 'swivel', at(1, 0, -1)); w.run(0.6); assert.ok(Math.abs(facing(t) - was) > 0.4, type); assert.ok(Math.abs(facing(t) - t.yaw) < 0.1, `${type} looks ${facing(t)} aims ${t.yaw}`); } });
test('captions say what came down and where', () => { const w = lab(), s = w.add('skis', at(0, 1.5, -13)); w.shoot(s, 'strap'); w.run(1); const said = w.events.map(say).filter(Boolean).join(' '); assert.ok(!/snow/i.test(said), said); assert.match(said, /skis/); const o = lab({ outdoors: true }), r = o.add('roof_snow', at(0, 5, 0)); o.shoot(r, 'cornice'); o.run(1); assert.match(o.events.map(say).filter(Boolean).join(' '), /Snow came off the roof/); });
test('roof-snow: whichever edge is shot, snow slides and never swings', () => { for (const part of ['cornice', 'snow guard']) { const w = lab({ outdoors: true }), s = w.add('roof_snow', at(0, 5, 0)), p = who(w, 0, 0.6); w.shoot(s, part); w.run(3); assert.ok(kinds(w).includes('slide') && !kinds(w).includes('swing'), part); assert.equal(p.dead?.how, 'crushed', part); assert.ok(p.dead.hidden, 'they should be buried'); } });
test('winch: what it pulls comes to rest again', () => { const w = lab({ min: at(-60, 0, -60), max: at(60, 9, 60) }), t = w.add('banquet_table', at(0, 0, 0)), post = w.add('fireplace', at(0, 0, 9)); w.run(0.3); gadget(w, 'winch', { thing: t, at: { ...t.pos }, to: { at: at(0, 0.4, 5) } }); w.run(3); const there = { ...t.pos }; assert.ok(there.z > 2, `z ${there.z}`); w.run(4); assert.ok(Math.hypot(t.pos.x - there.x, t.pos.z - there.z) < 0.3, `still moving, z ${t.pos.z}`); assert.ok(post); });
