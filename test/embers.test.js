import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { spillHand } from '../src/sim/uses.js';
import { wields } from '../src/play/short.js';
import { at, lab, who, doing, mine, gadget } from './bench.js';

const top = t => ({ x: t.pos.x, y: t.pos.y + t.half.y, z: t.pos.z }), DOWN = at(0.02, -1, 0.02), until = (w, s, ok) => { for (let i = 0; i < s * 4 && !ok(); i++) w.run(0.25); return !!ok(); };
const alight = t => !!t.burning || !!t.burned || t.gone, match = (w, t, p) => gadget(w, 'match', { thing: t, part: null, at: p, dir: DOWN }), of = (w, kind) => w.events.filter(e => e.kind === kind);
const EYE = at(2, 8.5, 12), seen = (w, t) => { const to = { ...top(t), y: top(t).y - 0.001 }, d = { x: to.x - EYE.x, y: to.y - EYE.y, z: to.z - EYE.z }, n = Math.hypot(d.x, d.y, d.z), s = w.trace(EYE, { x: d.x / n, y: d.y / n, z: d.z / n }, 1, { reach: 200 }); return s.thing === t ? s.at : null; };
const free = w => w.physics.free();

test('a hot shell on the top face of anything that burns lights it', () => {
  const cold = []; let n = 0;
  for (const [type, d] of Object.entries(THINGS)) {
    if (!['floor', 'table'].includes(d.mount)) continue; const w = lab(), t = w.add(type, at(0, 0, 0)), h = { thing: t, part: null, at: null, dir: DOWN }; w.run(0.3); h.at = seen(w, t);
    if (h.at && wields(w, 'match', h).text === 'Sets it alight') { n++; match(w, t, h.at); if (!until(w, 5, () => alight(t))) cold.push(type); } free(w);
  }
  assert.ok(n >= 96, `${n} kinds tried`); assert.deepEqual(cold, []);
});

test('it makes no difference whether the shell lies a hair above the face or a hair below it', () => {
  for (const type of ['red_carpet', 'leather_armchair', 'banquet_table', 'secret_letter']) for (const off of [-0.005, 0, 0.005, 0.03]) { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); match(w, t, { ...top(t), y: top(t).y + off }); assert.ok(until(w, 5, () => alight(t)), `${type} ${off}`); free(w); }
});

test('a hot shell near somebody on the ice melts a hole, and a second one drops them through it', () => {
  for (const off of [0, 0.02]) { const w = lab({ outdoors: true, temp: -14 }), l = w.add('frozen_lake', at(0, 0, 0)), p = who(w, 1.2, 0, { y: top(l).y }); p.freeze = 60; w.run(0.3); match(w, l, { ...top(l), x: 0, z: 0, y: top(l).y + off }); assert.ok(until(w, 12, () => l.holes?.length), `no hole at ${off}`); assert.ok(!p.sinking && !p.dead); match(w, l, { ...top(l), x: -0.8, z: 0, y: top(l).y + off }); assert.ok(until(w, 12, () => p.sinking || p.dead), `${p.state}`); assert.ok(mine(w, l.holes.at(-1).cause)); free(w); }
});

test('a cigar dropped on a carpet or a letter lights it', () => {
  for (const type of ['red_carpet', 'secret_letter']) { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); const p = who(w, 0, 0); spillHand(w, p, w.emit('shot', { at: at(9, 0, 9) }), 'cigar'); assert.ok(until(w, 8, () => alight(t)), type); free(w); }
});

test('a cigar lying on the steel railing does not make it scorching', () => {
  const w = lab(), t = w.add('balcony_railing', at(0, 0, 0)); w.run(0.2); w.embers.push({ at: top(t), r: 0.5, heat: 160, left: 6, small: true, tiny: true, cause: w.emit('shot', { at: top(t) }) }); w.run(7); assert.ok(t.temp < 30, `${t.temp}`); assert.equal(of(w, 'scorching').length, 0);
});

test('an ember up on something does not light the carpet beneath', () => {
  const w = lab(), rug = w.add('red_carpet', at(0, 0, 0)), t = w.add('marble_bust', at(0, 0.02, 0)); w.run(0.3); match(w, t, { x: t.pos.x, y: 0.55, z: t.pos.z + t.half.z }); w.run(6); assert.ok(!alight(rug)); assert.ok(rug.skin < 60, `${rug.skin}`);
});

test('a candle that stands on something leaves it cold', () => {
  for (const [under, light] of [['banquet_table', 'candelabra'], ['writing_desk', 'incense_burner'], ['red_carpet', 'floor_candle'], ['bar_counter', 'fondue_pot']]) { const w = lab(), t = w.add(under, at(0, 0, 0)); w.run(0.3); const c = w.add(light, { ...at(0, 0, 0), y: top(t).y }), s = w.add('secret_letter', { ...at(0.32, 0, 0), y: top(t).y }); w.run(60); assert.ok(c.lit, light); assert.ok(!alight(t) && t.skin < 25, `${under} under the ${light}: ${t.skin}`); assert.ok(!alight(s), `letter beside the ${light}`); free(w); }
});

const haul = (w, t, f, z = f.half.z) => gadget(w, 'winch', { thing: t, part: Object.keys(t.parts)[0], at: { ...t.pos }, to: { thing: f, part: Object.keys(f.parts)[0], at: { x: f.pos.x, y: f.pos.y, z: f.pos.z + z } } });
const LOADS = ['towel_stack', 'gift_pile', 'dining_chair', 'suitcase', 'leather_armchair', 'laundry_cart', 'music_stand', 'dessert_trolley', 'luggage_trolley', 'secret_letter', 'napkin_swan', 'electric_blanket', 'bar_stool', 'piano_stool'];

test('whatever burns and is winched into the fireplace catches fire', () => {
  const cold = []; for (const type of LOADS) { const w = lab(), f = w.add('fireplace', at(0, 0, -9)), t = w.add(type, at(0, 0, 0)); w.run(0.3); haul(w, t, f); if (!until(w, 25, () => alight(t))) cold.push(`${type} ${Math.round(t.skin)} degrees, ${f.gap(t.pos).toFixed(2)} m`); else assert.ok(mine(w, t.burning?.cause ?? of(w, 'ignite')[0]), type); free(w); }
  assert.deepEqual(cold, []);
});

test('the fire pit and the sauna stove do the same, the tiled stove only with its door open', () => {
  for (const type of ['fire_pit', 'sauna_stove']) { const w = lab(), f = w.add(type, at(0, 0, -9)), t = w.add('towel_stack', at(0, 0, 0)); w.run(0.3); haul(w, t, f); assert.ok(until(w, 25, () => alight(t)), type); free(w); }
  for (const open of [false, true]) { const w = lab(), f = w.add('tiled_stove', at(0, 0, -9)), t = w.add('towel_stack', at(0, 0, 0)); w.run(0.3); if (open) { w.shoot(f, 'fire door'); w.run(11); } haul(w, t, f); assert.equal(until(w, 25, () => alight(t)), open, `door open: ${open}`); free(w); }
});

test('a fireplace that is out, its marble side and the floor half a metre before it burn nothing', () => {
  const beside = (x, z, out) => { const w = lab(), f = w.add('fireplace', at(0, 0, -9)); w.run(0.2); if (out) f.lit = false; const t = w.add('towel_stack', at(x, 0, -9)); t.body.setTranslation({ x, y: t.pos.y, z: -9 + z(f, t) }, true); w.run(30); const hot = alight(t); free(w); return hot; };
  const before = d => (f, t) => f.half.z + t.half.z + d; assert.ok(beside(0, before(0.05))); assert.ok(!beside(0, before(0.05), true)); assert.ok(!beside(0, before(0.5))); assert.ok(!beside(1.1 + THINGS.towel_stack.size[0] / 2 + 0.05, () => 0));
});

test('nobody who warms himself or sits at a fire is burnt without a push', () => {
  for (const type of ['fireplace', 'fire_pit', 'sauna_stove', 'tiled_stove']) for (const verb of ['warm', 'use', 'sit', 'admire']) { if (!THINGS[type].draws.includes(verb)) continue; const w = lab(), f = w.add(type, at(0, 0, 0)), p = who(w, 0, 4); w.run(0.2); if (!doing(w, p, f, verb, 8, 90)) { free(w); continue; } w.run(90); assert.ok(!p.dead && !p.fleeing && !(p.exposure > 0), `${verb} ${type}: ${p.exposure}`); free(w); }
});
