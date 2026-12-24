import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { ROOMS } from '../src/sim/hotel.js';
import { shove as staggered } from '../src/sim/habits-outside.js';
import { inspect } from '../src/sim/inspector.js';
import { shove, summons } from '../src/sim/quarrel.js';
import { CAUSES, fresh, offers, record } from '../src/play/career.js';
import { ending, fallen, row } from '../src/play/short.js';
import { DEATHS } from './deaths.js';
import { at, gadget, lab, who } from './bench.js';

const until = (w, s, ok) => { for (let t = 0; t < s; t += 0.05) { w.run(0.05); if (ok()) return true; } return false; };
const bottled = () => {
  const w = lab(), a = who(w, -6, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0, 0, { name: 'Bo Drax', role: 'guest', target: true }), d = w.add('writing_desk', at(-6, 0, 0)), t = w.add('candelabra', at(-6, 0.9, 0)); a.pos = { x: -6, y: 0, z: d.half.z + 0.4 }; t.body.setTranslation({ x: -6, y: d.pos.y + d.half.y + t.half.y, z: d.half.z - t.half.z }, true); w.add('steel_worktop', at(1.2, 0, 0));
  a.feelings.set(b, -0.6); b.idle = 60; w.run(0.2); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); assert.ok(until(w, 14, () => b.dead)); return { w, p: b };
};
const pushed = (more, x = 0, y = 0) => { const w = lab(), shot = w.emit('shot', { at: at(12, 0, 12) }), a = who(w, -1, 0, { name: 'Ada Quill' }), b = who(w, 0, 0, { name: 'Bo Drax' }); more(w); w.run(0.2); shove(w, a, b, w.emit('argument', { at: a.pos, who: a, with: b, cause: shot })); w.run(4); return { w, p: b }; };
const outside = (weather = 'clear') => { const w = new World({ seed: 5 }); for (const r of ROOMS) if (['terrace', 'lake'].includes(r.id)) w.addRoom({ ...r, temp: -8 }); w.weather = weather; w.addWall({ x: 0, y: -0.9, z: 10 }, { x: 160, y: 0.5, z: 130 }); w.ice = w.add('frozen_lake', { x: -5, y: -0.25, z: 32 }, { room: 'lake' }); return w; };
const boom = () => { const w = outside(), y = w.add('ice_yacht', at(-14, 0, 33), { room: 'lake' }), p = who(w, -14, 33); p.pos.x = y.pos.x + y.half.x + 0.8; w.add('signal_cannon', at(p.pos.x + 1.9, 0, 33), { room: 'lake' }); w.run(0.2); w.shoot(y, 'boom'); assert.ok(until(w, 4, () => p.dead), 'boom'); assert.ok(w.chain(p.dead.event).some(e => e.kind === 'boom_swings')); return { w, p }; };
const stone = () => { const w = outside(), t = w.add('curling_stone', at(-2, 0, 40), { room: 'lake' }), p = who(w, -2, 35); w.run(0.3); w.shoot(t, 'stone'); assert.ok(until(w, 4, () => p.dead)); return { w, p }; };
const sledge = () => { const w = lab(), shot = w.emit('shot', { at: at(12, 0, 12) }), t = w.add('sleigh', at(-6, 0, 0)), p = who(w, 0, 0); w.add('steel_worktop', at(1.4, 0, 0)); w.run(0.1); staggered(w, p, { x: 1, z: 0 }, 2.4, w.emit('bolts', { thing: t, loud: 0.7, cause: shot }), true, t); assert.ok(until(w, 3, () => p.dead)); return { w, p }; };
const crashed = () => { const w = outside('storm'), y = w.add('ice_yacht', at(-14, 0, 33), { room: 'lake' }), p = who(w, -15, 36); p.goUse(y, 'ride'); until(w, 30, () => y.moving?.k > 0.7); w.shoot(y, 'tiller', undefined, null, { ...y.pos, x: y.pos.x - 0.2 }); assert.ok(until(w, 25, () => p.dead)); assert.ok(w.events.some(e => e.kind === 'wreck')); return { w, p }; };
const goat = () => { const w = outside(), g = w.add('mountain_goat', at(-12, 0, 8), { room: 'terrace' }), p = who(w, -12, 10); w.add('signal_cannon', at(-12, 0, 12.2), { room: 'terrace' }); w.run(0.3); w.shoot(g, 'coat'); assert.ok(until(w, 8, () => p.dead)); return { w, p }; };
const swung = () => { for (let seed = 1; seed < 40; seed++) { const w = lab({ seed }), t = w.add('hanging_carcass', at(0, 1, 0)), p = who(w, 0, -0.95); w.add('steel_worktop', at(0, 0, -2.4)); p.yaw = Math.PI; w.run(0.2); gadget(w, 'gust', { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos, y: t.pos.y + 0.9, z: t.pos.z + 1.3 }, dir: at(0, 0, -1) }); w.run(1.5); if (p.dead) { assert.ok(w.events.some(e => e.kind === 'swings_into' && e.who === p)); return { w, p }; } w.physics.free(); } throw new Error('nobody dies'); };
const told = ({ w, p }) => { const r = inspect(w, p, []); return { r, how: r.signature.how, last: r.told.at(-1).text, icon: row(w, p, r).at(-1).icon }; };

test('whoever is hit and cracks their head on the way down was struck, not slipped: in the claim, the picture and the words', () => {
  for (const [name, make, words] of [['a candelabra', bottled, /was struck dead\.$/], ['a goat', goat, /was struck dead\.$/], ['a load that swings', swung, /was struck dead\.$/], ['a boom', boom, /was struck dead\.$/], ['a stone that slides', stone, /was struck dead\.$/], ['a vehicle', sledge, /was struck dead\.$/]]) {
    const o = make(); assert.equal(o.p.dead?.how, 'cracked their head', name); const t = told(o); assert.equal(t.how, 'struck', name); assert.equal(t.icon, 'struck', name); assert.match(t.last, words, name); assert.equal(ending(t.how).text, CAUSES.struck.name); o.w.physics.free();
  }
});
test('a slip stays a slip, a shove down the stairs or into a fire stays a fall or a burning, and a bare shove against a hard edge kills nobody', () => {
  assert.ok(!pushed(w => w.add('steel_worktop', at(1.2, 0, 0))).p.dead);
  const slip = DEATHS['cracked their head']['wet floor'](); assert.ok(until(slip.w, 6, () => slip.p.dead)); assert.equal(told(slip).how, 'cracked their head');
  const rider = crashed(); assert.equal(told(rider).how, rider.p.dead.how, 'thrown out of the own vehicle');
  const fire = pushed(w => { w.add('fireplace', at(1.4, 0, 0)).lit = true; }); assert.equal(fire.p.dead?.how, 'burned'); assert.equal(told(fire).how, 'burned');
  const w = lab(), a = who(w, 3, 3), b = who(w, 0, 0); b.die('fell', w.emit('thud', { at: b.pos, who: b, cause: w.emit('tumbles', { at: b.pos, who: b, cause: w.emit('shove', { at: b.pos, who: a, with: b, cause: w.emit('shot', { at: a.pos }) }) }) })); assert.equal(told({ w, p: b }).how, 'fell');
});
test('the book of accidents keeps the blow and the slip apart, and a bystander who was hit is not said to have slipped', () => {
  const slip = DEATHS['cracked their head']['wet floor'](); assert.ok(until(slip.w, 6, () => slip.p.dead)); const hit = bottled(); let c = fresh(7); for (const o of [slip, hit]) c = record(c, offers(c)[0], { ...inspect(o.w, o.p, []), verdict: 'accident' }).career;
  assert.deepEqual([...new Set(Object.values(c.ledger).map(e => e.how))].sort(), ['cracked their head', 'struck']); assert.equal(fallen(hit.w, null).find(f => f.text === 'Bo').icon, 'struck');
});
test('the weapon in his own hand does not hold up whoever he hits, however close he stands', () => {
  for (const gap of [0.25, 0.4, 0.9]) {
    const w = lab(), a = who(w, -gap, 0, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0, 0, { name: 'Bo Drax', role: 'guest', target: true }), d = w.add('writing_desk', at(-gap - 0.6, 0, -1.2)), t = w.add('candelabra', at(-gap, 0.9, -1)); for (const z of [0, 0.8, 1.6]) w.add('steel_worktop', at(1.6, 0, z)); t.body.setTranslation({ x: -gap - 0.1, y: d.pos.y + d.half.y + t.half.y, z: d.pos.z + d.half.z - t.half.z }, true);
    a.feelings.set(b, -0.6); b.idle = 60; w.run(0.2); const said = summons(w, { ...a.pos, y: 1.2 }); assert.equal(said?.push?.kind, 'hard', `${gap}`); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); assert.ok(until(w, 8, () => w.events.some(e => e.kind === 'clubs')), `${gap}`); assert.ok(b.reels?.far > 0.3, `${gap}: falls ${b.reels?.far} m`); w.run(3); assert.equal(b.dead?.how, 'cracked their head', `${gap}`); w.physics.free();
  }
});
test('what they are busy with is in the way in the forecast too: they fall as far and end the same way as the scope said', () => {
  for (const [type, verb, z] of [['suit_of_armour', 'admire', -6], ['suit_of_armour', 'admire', 6], ['billiard_table', 'play', -6], ['billiard_table', 'play', 6], ['grand_piano', 'play', 6], ['bar_stool', 'sit', -6], ['bar_stool', 'sit', 6]]) {
    const w = lab(), a = who(w, 0, z, { name: 'Ada Quill', role: 'guest' }), b = who(w, 0, 3, { name: 'Bo Drax', role: 'guest', target: true }), u = w.add(type, at(0, 0, 0)), d = w.add('writing_desk', at(0, 0, z * 1.1)), t = w.add('candelabra', at(0, 0.9, z)), n = d.nearest({ x: 0, y: d.pos.y, z }), s = Math.sign(z), label = `${type} ${z}`; a.pos = { x: 0, y: 0, z: n.z - s * 0.4 }; t.body.setTranslation({ x: n.x, y: d.pos.y + d.half.y + t.half.y, z: n.z + s * 0.15 }, true);
    a.feelings.set(b, -0.6); b.goUse(u, verb); assert.ok(until(w, 8, () => b.using?.thing === u), label); w.run(0.5); b.using.left = 60; const { push } = summons(w, { ...a.pos, y: 1.2 }), said = Math.hypot(push.to.x - push.from.x, push.to.z - push.from.z); gadget(w, 'letter', { who: a, at: { ...a.pos, y: 1.2 } }); assert.ok(until(w, 12, () => b.reels), label);
    assert.ok(Math.abs(b.reels.far - said) < 0.3, `${label}: said ${said.toFixed(2)} m, falls ${b.reels.far.toFixed(2)} m`); w.run(3); assert.equal(!!b.dead, !!push.kind, `${label}: said ${push.kind}, dead ${b.dead?.how}`); w.physics.free();
  }
});
