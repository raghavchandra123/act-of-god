import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ideas } from './ideas.js';
import { inspect } from '../src/sim/inspector.js';
import { at, lab, who, hotel, doing, kinds, mine, story, gadget, dir } from './bench.js';

const root = new URL('.', import.meta.url), named = readdirSync(root).filter(f => f.endsWith('.test.js')).map(f => readFileSync(new URL(f, root), 'utf8')).join('\n');
test('every idea on the list has a test named after it', () => assert.deepEqual(ideas.map(i => i.id).filter(id => !named.includes(`test('${id}:`)), []));
test('no idea is listed twice, and each says what to do and what to expect', () => { assert.equal(new Set(ideas.map(i => i.id)).size, ideas.length); for (const i of ideas) assert.ok(i.act && i.expect, i.id); });

test('antlers-fall: a stag head comes off the wall antlers first, onto whoever sits below', () => {
  const w = lab(), chair = w.add('leather_armchair', at(0, 0, 0)), stag = w.add('stag_head', at(0, 2.2, -0.2)), p = who(w, 0, 2); assert.ok(doing(w, p, chair, 'sit')); w.shoot(stag, 'mount'); w.run(2); assert.equal(p.dead?.how, 'stabbed'); assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /stag head/);
});
test('painting-fall: a fallen painting makes noise, brings someone to look and is hung up again', () => {
  const w = lab(), painting = w.add('oil_painting', at(0, 1.6, -13)), curious = who(w, 2.5, -9, { traits: { curious: 1 } }), fixer = who(w, -10, 8, { role: 'engineer' }), was = { ...painting.pos }; curious.yaw = Math.atan2(-2.5, -4); w.shoot(painting, 'wire'); w.run(1); assert.ok(!painting.fixed); w.run(5); assert.ok(kinds(w).includes('lured')); assert.ok(Math.hypot(curious.pos.x, curious.pos.z + 13) < 3);
  w.run(30); assert.ok(fixer.pos.z < 0); assert.ok(painting.fixed && Math.abs(painting.pos.y - was.y) < 0.01, `left at ${painting.pos.y}`); w.shoot(painting, 'wire'); w.run(1); assert.ok(!painting.fixed, 'it can fall a second time');
});
test('armour-axe: shooting the glove brings the axe down on whoever stands in front', () => {
  const w = lab(), suit = w.add('suit_of_armour', at(0, 0, 0)), axe = w.add('halberd', at(0.6, 0, 0)), p = who(w, 0.1, 1.4); w.run(0.3); w.shoot(suit, 'glove'); w.run(2); assert.equal(p.dead?.how, 'stabbed'); assert.ok(p.dead.event.thing === axe); assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /armour/);
});
test('icicle: icicles over a door fall as spikes, then melt away and leave nothing to find', () => {
  const w = lab(), ice = w.add('icicles', at(0, 3, 0)), p = who(w, 0, 0); w.shoot(ice, 'roots'); w.run(2); assert.equal(p.dead?.how, 'stabbed'); w.run(90); assert.ok(ice.gone, `still ${ice.ice.toFixed(2)} there`); assert.ok(!inspect(w, p, []).evidence.some(e => /hole/.test(e.text)));
});
test('avalanche: fireworks bring the slope down on the terrace, and people indoors are safe', () => {
  const w = hotel('snow'), crate = w.add('fireworks_crate', at(-30, 0, 8), { room: 'terrace' }), stuck = who(w, 3, 6), inside = who(w, 3, -6); stuck.down = 60; w.shoot(crate, 'fuse'); w.run(22);
  assert.ok(kinds(w).includes('avalanche')); assert.ok(stuck.dead, 'someone who could not run was spared'); assert.ok(mine(w, stuck.dead.event)); assert.ok(!inside.dead); assert.match(story(w, stuck), /slope/);
});
test('avalanche: one loud bang is not enough', () => { const w = hotel('clear'), p = who(w, 3, 6); gadget(w, 'thunder', { at: at(3, 5, 8) }); w.run(12); assert.ok(!kinds(w).includes('avalanche')); assert.ok(!p.dead); });
test('hot-tub-shock: anything plugged in that falls into a hot tub kills whoever is in it', () => {
  for (const type of ['speaker_stack', 'string_lights', 'television', 'spotlight']) { const w = lab(), tub = w.add('hot_tub', at(0, 0, 0)), p = who(w, 3, 0), wired = w.add(type, at(0.3, 2.4, 0.3)); if (!wired.fixed) wired.body.setBodyType(1, true); assert.ok(doing(w, p, tub, 'bathe'), type); if (!wired.body.isFixed()) wired.body.setBodyType(0, true); wired.supports().forEach(s => w.shoot(wired, s.name)); w.run(4); assert.ok(tub.chargedTold, `${type} did not reach the water`); assert.ok(['electrocuted', ...(wired.def.mass > 60 ? ['crushed'] : [])].includes(p.dead?.how), `${type} ${p.dead?.how}`); assert.ok(mine(w, p.dead.event), type); }
});
test('hot-tub-boil: a broken thermostat drives sober bathers out and cooks one too drunk to leave', () => {
  for (const drunk of [0, 1]) { const w = lab(), tub = w.add('hot_tub', at(0, 0, 0)), p = who(w, 3, 0); doing(w, p, tub, 'bathe'); p.drunk = drunk; w.shoot(tub, 'thermostat'); w.run(12); assert.equal(p.dead?.how, drunk ? 'scalded' : undefined); if (!drunk) assert.ok(!p.using); assert.ok(tub.fluidTemp > 45); }
});
test('lean-lure: something odd on the terrace makes people upstairs lean over to look', () => {
  const w = hotel(), rail = w.add('balcony_railing', at(-10.5, 5, 2.14), { room: 'balcony_w' }), p = who(w, -10, -4, { y: 5, traits: { curious: 1 } }); gadget(w, 'whistler', { at: at(-9, 0, 4) }); w.run(9); assert.equal(p.using?.verb, 'lean'); assert.ok(p.using.thing === rail); p.using.left = 20;
  w.shoot(rail, 'left bolt'); w.run(1); assert.equal(p.dead?.how, 'fell'); assert.match(story(w, p), /went to see/);
});
test('champagne-cork: corks fly when shot or heated, and one in the face hurts', () => {
  const h = lab(), c = h.add('champagne_bottle', at(0, 0, 0)); gadget(h, 'match', { thing: c, at: { ...c.pos } }); h.run(8); assert.ok(h.events.some(e => e.kind === 'launch' && e.what === 'cork'), 'heat did nothing'); assert.ok(!kinds(h).includes('explosion'), 'a bottle is not a bomb'); assert.ok(c.parts.bottle.broken, 'no glass flew');
  let hits = 0; for (let s = 1; s <= 8; s++) { const x = lab({ seed: s }), o = x.add('champagne_bottle', at(0, 0.8, 0)), p = who(x, 0, 1.4); x.shoot(o, 'cork', dir(o.pos, p.pos)); x.run(0.5); if (x.events.some(e => e.kind === 'hurt' && e.who === p)) hits++; x.physics.free(); } assert.ok(hits >= 6, `${hits} of 8`);
});
test('dough-flour: bursting flour by the kitchen flame blows up, in the real kitchen', () => {
  const w = hotel(), hob = w.add('gas_hob', at(-24, 0, -11.4), { room: 'kitchen' }), sacks = w.add('flour_sacks', at(-22, 0, -11), { room: 'kitchen' }), p = who(w, -23, -9.6, { role: 'chef' }); assert.ok(hob.lit); w.shoot(sacks, 'top sack'); w.run(3); assert.ok(kinds(w).includes('explosion')); assert.equal(p.dead?.how, 'explosion'); assert.match(story(w, p), /flour/);
});
test('dough-flour: with no flame near it is only a mess', () => { const w = hotel(), sacks = w.add('flour_sacks', at(-22, 0, -11), { room: 'kitchen' }); w.shoot(sacks, 'top sack'); w.run(4); assert.ok(!kinds(w).includes('explosion')); });
test('fondue-choke: a fright mid-bite can choke someone, unless somebody helps', () => {
  let choked = 0, died = 0, saved = 0; for (let s = 1; s <= 6; s++) for (const friend of [false, true]) { const w = lab({ seed: s }), pot = w.add('fondue_pot', at(0, 0, 0)), bang = w.add('balloon_arch', at(5, 0, 0)), p = who(w, 1.5, 0); if (friend) who(w, 0.6, 2.4, { name: 'Bo' }); doing(w, p, pot, 'eat'); w.shoot(bang, 'balloons'); w.run(35); const c = kinds(w).includes('choking'); if (c) choked++; if (!friend && p.dead) { died++; assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /chok/); } if (friend && c && !p.dead) saved++; w.physics.free(); }
  assert.ok(choked >= 8 && died >= 4 && saved >= 4, `${choked} choked, ${died} died, ${saved} saved`);
});
test('cable-car: with the door latch gone, somebody falls out on the way up', () => {
  let fell = 0; for (let s = 1; s <= 4; s++) { const w = lab({ outdoors: true, seed: s, max: { x: 14, y: 14, z: 60 } }), c = w.add('cable_car', at(0, 1, -10)), p = who(w, 0, -7); doing(w, p, c, 'ride'); w.shoot(c, 'door latch'); w.run(44); if (p.dead?.how === 'fell') { fell++; assert.match(story(w, p), /door/); } w.physics.free(); } assert.ok(fell >= 3, `${fell} of 4`);
});
test('dumbwaiter: what you send up arrives, and someone upstairs opens it', () => {
  const w = hotel(), lift = w.add('dumbwaiter', at(-24, 0.6, -11.6), { room: 'kitchen' }), bowl = w.add('nut_bowl', at(-24, 1.41, -11.6), { room: 'kitchen' }), up = who(w, -20, -5, { y: 5, traits: { curious: 0.6 } }); w.run(0.5); w.shoot(lift, 'button'); w.run(6); assert.equal(lift.room.id, 'library'); assert.ok(lift.pos.y > 5); assert.equal(bowl.room.id, 'library'); assert.ok(bowl.pos.y > 5);
  w.run(12); assert.ok(w.events.some(e => e.kind === 'uses' && e.who === up && e.thing === lift && e.verb === 'open'));
});
test('dumbwaiter: cutting the rope while it is up drops it on whoever is underneath', () => { const w = hotel(), lift = w.add('dumbwaiter', at(-24, 0.6, -11.6), { room: 'kitchen' }), p = who(w, -24, -11.2); w.shoot(lift, 'button'); w.run(6); w.shoot(lift, 'rope'); w.run(3); assert.equal(p.dead?.how, 'crushed'); assert.ok(mine(w, p.dead.event)); });
test('statue-ice: heat from one side makes an ice sculpture lean that way and fall', () => {
  for (const side of [1, -1]) { const w = lab(), ice = w.add('ice_sculpture', at(0, 0, 0)); w.run(0.5); gadget(w, 'match', { at: at(side * 0.7, 0.4, 0) }); w.run(3); const fell = w.events.find(e => e.kind === 'topple' && e.thing === ice); assert.ok(fell, 'it never fell'); assert.ok(ice.pos.x * side > 0.1, `fell the wrong way, ${ice.pos.x.toFixed(2)}`); }
});
test('horse-sleigh: spooked horses bolt with whoever is in the sleigh', () => { for (const spook of [(w, s) => w.shoot(s, 'bells'), w => gadget(w, 'thunder', { at: at(4, 1, 0) })]) { const w = lab({ outdoors: true }), s = w.add('sleigh', at(0, 0, 0)), p = who(w, 3, 0); doing(w, p, s, 'ride'); spook(w, s); w.run(4); assert.ok(kinds(w).includes('bolts')); assert.ok(p.dead || p.down > 0); assert.ok(s.pos.z > 2, `sleigh only moved to ${s.pos.z.toFixed(1)}`); } });
test('zip-coat: a scarf caught in a machine pulls its wearer in, even if they were only passing', () => {
  for (const [type, part, verb] of [['stand_mixer', 'hook', 'cook'], ['treadmill', 'belt', 'exercise']]) { const w = lab(), m = w.add(type, at(0, 0, 0)), p = who(w, 2, 0, { role: 'chef' }); assert.ok(doing(w, p, m, verb)); w.shoot(m, part); w.run(3); assert.ok(p.dead || p.down > 0, type); }
  const w = lab(), m = w.add('stand_mixer', at(0, 0, 0)), p = who(w, -4, 0.75); w.shoot(m, 'hook'); p.goTo(at(4, 0, 0.75)); w.run(8); assert.equal(p.dead?.how, 'caught in the machinery'); assert.match(story(w, p), /mixer/);
});
test('affair-photo: whoever finds what was hidden acts on it', () => {
  for (const [type, part] of [['writing_desk', 'drawer lock'], ['safe', 'dial'], ['suitcase', 'lock'], ['secret_letter', 'page']]) { const w = lab(), box = w.add(type, at(0, 0.01, 0)), reader = who(w, 1.8, 1, { name: 'Bo Brandt', traits: { curious: 0.5 } }), target = who(w, 6, 3, { target: true }); reader.yaw = Math.atan2(-1.8, -1); w.shoot(box, part); w.run(25); assert.ok(kinds(w).includes('finds_out'), type); assert.ok(reader.feelings.get(target) < -0.4, type); assert.ok(w.events.some(e => e.kind === 'argument' && e.who === reader && e.with === target), type); assert.ok(kinds(w).includes('shove'), type); }
});
test('music-cover: a bigger noise hides a smaller one', () => {
  for (const cover of [false, true]) { const w = lab({ min: { x: -40, y: 0, z: -40 }, max: { x: 40, y: 9, z: 40 } }), bell = w.add('reception_bell', at(0, 0, 0)), p = who(w, 5, 0, { traits: { curious: 1 } }); p.yaw = Math.PI / 2; if (cover) w.emit('thunderclap', { at: at(0, 5, 30), loud: 2.8 }); w.run(0.1); w.shoot(bell, 'dome'); w.run(4); assert.equal(w.events.some(e => ['lured', 'investigates'].includes(e.kind) && e.cause.thing === bell), !cover, cover ? 'they heard it through the thunder' : 'they did not hear it'); }
});
test('evidence-gone: fire, water and melting get rid of the bullet hole', () => {
  const holes = (w, p) => inspect(w, p, []).evidence.filter(e => /hole/.test(e.text)).length, set = (type, part) => { const w = lab(), p = who(w, 9, 9), t = w.add(type, at(0, 0, 0)); w.shoot(t, part); p.die('fell', null); return [w, p, t]; };
  { const [w, p, t] = set('long_curtains', 'cloth'); assert.equal(holes(w, p), 1); w.ignite(t, null); w.run(40); assert.equal(holes(w, p), 0, 'fire'); }
  { const [w, p] = set('secret_letter', 'page'); assert.equal(holes(w, p), 1); w.pour('water', 6, at(0, 0, 0), 15, null); w.run(6); assert.equal(holes(w, p), 0, 'water'); }
  { const [w, p] = set('ice_sculpture', 'wing'); assert.equal(holes(w, p), 0, 'ice'); }
});
