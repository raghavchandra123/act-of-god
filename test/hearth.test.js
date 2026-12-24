import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/sim/contract.js';
import { evening, HOTELS } from './hotels.js';
import { at, lab, who, gadget } from './bench.js';

const HEARTHS = ['fireplace', 'fire_pit', 'sauna_stove', 'tiled_stove'], until = (w, s, ok) => { for (let i = 0; i < s * 4 && !ok(); i++) w.run(0.25); return !!ok(); }, alight = t => !!t.burning || !!t.burned || t.gone, lit = (w, t) => w.events.some(e => e.kind === 'ignite' && e.thing === t), free = w => w.physics.free();
const hearth = type => { const w = lab(), f = w.add(type, at(0, 0, 0)); w.run(0.3); if (type === 'tiled_stove') { w.shoot(f, 'fire door'); w.run(11); } assert.ok(f.lit, type); return { w, f }; };
const lay = (w, type, x, z, y = 0.02) => { const t = w.add(type, at(0, y, 6)); t.body.setTranslation({ x, y: t.pos.y, z }, true); return t; }, before = (w, f, type) => { const t = lay(w, type, 0, 0); t.body.setTranslation({ x: 0, y: t.pos.y, z: f.half.z + t.half.z + 0.04 }, true); return t; };

test('what burns in the opening of a lit hearth does not set the hearth itself alight', () => {
  for (const type of HEARTHS) for (const load of ['napkin_swan', 'towel_stack', 'dining_chair']) { const { w, f } = hearth(type), t = before(w, f, load); assert.ok(until(w, 15, () => alight(t)), `${load} at the ${type}`); w.run(40); assert.ok(!lit(w, f) && !f.scorching, `${load} set the ${type} alight`); assert.ok(f.lit, `${type} still burns`); free(w); }
});

test('spirits, fuel, a hot shell and a blast still make it flare up', () => {
  const FEEDS = { spirits: (w, f) => w.pour('spirits', 6, at(0, 0, f.half.z + 0.3), 15, null), 'cooking oil': (w, f) => { const q = w.pour('oil', 6, at(0, 0, f.half.z + 0.3), 15, null); q.temp = 400; }, 'hot shell': (w, f) => gadget(w, 'match', { thing: f, part: null, at: at(0, f.pos.y, f.half.z), dir: at(0, 0, -1) }), blast: (w, f) => w.explode(at(0, 0.6, f.half.z + 0.3), 60, null) };
  for (const type of ['fireplace', 'fire_pit']) for (const [name, feed] of Object.entries(FEEDS)) { const { w, f } = hearth(type); feed(w, f); assert.ok(until(w, 15, () => lit(w, f)), `${name} on the ${type}`); free(w); }
});

test('a cask of spirits that burns in it is fuel too', () => { const { w, f } = hearth('fireplace'), t = before(w, f, 'whisky_cask'); w.ignite(t, null); assert.ok(until(w, 15, () => lit(w, f))); free(w); });

test('a hearth that has gone out catches from what burns beside it', () => { const { w, f } = hearth('fire_pit'), t = before(w, f, 'towel_stack'); f.lit = false; w.ignite(t, null); assert.ok(until(w, 20, () => lit(w, f))); free(w); });

test('what burns in the hearth sets fire to whatever is within its own reach', () => {
  for (const type of ['red_carpet', 'long_curtains']) { const { w, f } = hearth('fireplace'), o = lay(w, type, 0, 5), t = before(w, f, 'dining_chair'); o.body.setTranslation({ x: 0, y: o.pos.y, z: t.pos.z + t.half.z + 0.3 + o.half.z }, true); assert.ok(until(w, 40, () => alight(o)), type); assert.ok(alight(t)); free(w); }
  const { w, f } = hearth('fireplace'), t = before(w, f, 'dining_chair'), p = who(w, 0, f.half.z + t.half.z * 2 + 0.3); assert.ok(until(w, 20, () => p.fleeing || p.dead)); free(w);
});

const SMALL = ['candelabra', 'floor_candle', 'ashtray', 'incense_burner', 'fondue_pot', 'absinthe_drip'], over = (c, t, gap) => t.body.setTranslation({ x: c.pos.x + c.half.x + t.half.x + gap, y: t.pos.y, z: c.pos.z }, true);

test('a candle nobody has touched leaves cold what merely stands beside it', () => {
  for (const type of SMALL) for (const beside of ['champagne_tower', 'desk_lamp', 'wine_glass', 'dining_chair', 'long_curtains']) { const w = lab(), c = w.add(type, at(0, 0, 0)), t = w.add(beside, at(3, 0.02, 0)); w.run(0.2); over(c, t, 0.07); w.run(30); assert.ok(c.lit && !c.cause, type); assert.ok(!alight(t) && t.skin < 60, `${beside} beside the ${type}: ${t.skin}`); free(w); }
});

test('it does heat what touches the flame and what hangs above it', () => {
  { const w = lab(), c = w.add('floor_candle', at(0, 0, 0)), t = w.add('long_curtains', at(3, 0.02, 0)); w.run(0.2); over(c, t, 0.01); assert.ok(until(w, 15, () => alight(t)), 'touches'); free(w); }
  { const w = lab(), c = w.add('candelabra', at(0, 0, 0)), t = w.add('oil_painting', at(0, 0.8, 0)); w.run(0.2); t.body.setTranslation({ x: 0, y: c.pos.y + c.half.y * 0.6 + t.half.y + 0.2, z: 0 }, true); assert.ok(until(w, 15, () => alight(t)), 'above'); free(w); }
});

test('a candle that was winched or knocked keeps the full rule', () => {
  for (const [gap, touched, burns] of [[0.07, true, true], [0.07, false, false]]) { const w = lab(), c = w.add('floor_candle', at(0, 0, 0)), t = w.add('long_curtains', at(3, 0.02, 0)); w.run(0.2); over(c, t, gap); if (touched) c.cause = w.emit('dragged', { thing: c }); w.run(15); assert.equal(alight(t), burns, `touched ${touched}`); free(w); }
  { const w = lab(), c = w.add('floor_candle', at(0, 0, 0)), t = w.add('long_curtains', at(0, 0.02, -1.2)); w.run(0.2); w.shoot(c, 'stand', at(0, 0, -1)); assert.ok(until(w, 15, () => alight(t))); free(w); }
});

test('in thirty calm evenings nothing gets hot that is not itself a source of heat', () => {
  const hot = []; for (let i = 0; i < 30; i++) { const { world: w } = buildWorld(evening(i % HOTELS, Math.floor(i / HOTELS) + 1)); w.run(20); for (const t of w.things.values()) if (!t.gone && !t.lit && (t.spot > 40 || !(t.def.power?.heat > 0) && t.skin > 60)) hot.push(`${i} ${t.type} ${Math.round(t.skin)}`); for (const e of w.events) if (e.kind === 'scorching') hot.push(`${i} scorching ${e.thing.type}`); free(w); }
  assert.deepEqual(hot, []);
});
