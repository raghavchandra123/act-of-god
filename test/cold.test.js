import test from 'node:test';
import assert from 'node:assert/strict';
import { at, lab, who, hotel, kinds, mine, gadget } from './bench.js';

const window = w => w.add('bay_window', at(3, 0, 0.1), { room: 'terrace' });
test('puddle-freeze: opening a window onto a wet floor turns it to ice', () => { const w = hotel('snow'), g = window(w); w.pour('water', 4, at(3, 0, -2), 12, w.emit('shot', { at: at(3, 0, -2) }), w.rooms.get('hall')); w.run(5); assert.ok(!w.puddles.some(q => q.frozen)); w.shoot(g, 'latch'); w.run(35); assert.ok(w.puddles.some(q => q.frozen), `${w.puddles[0]?.temp}`); assert.ok(mine(w, w.puddles[0].cause)); });
test('draught-fire: in a storm an open window blows the curtain into a candle', () => { const w = hotel('storm'), g = window(w), c = w.add('long_curtains', at(4.6, 0, -0.6), { room: 'hall' }), f = w.add('fireplace', at(4.6, 0, -2.2), { room: 'hall' }); w.run(4); assert.ok(f.lit && !kinds(w).includes('ignite')); w.shoot(g, 'latch'); w.run(25); const e = w.events.find(e => e.kind === 'ignite' && e.thing === c); assert.ok(e && mine(w, e)); });
test('draught-fire: on a still night it does not', () => { const w = hotel('clear'), g = window(w), c = w.add('long_curtains', at(4.6, 0, -0.6), { room: 'hall' }); w.add('fireplace', at(4.6, 0, -2.2), { room: 'hall' }); w.shoot(g, 'latch'); w.run(25); assert.ok(!w.events.some(e => e.kind === 'ignite' && e.thing === c)); });
test('ice nobody touches drips into its tray: it leaves no puddle, however long the evening lasts', () => { const w = lab(), ices = ['ice_sculpture', 'ice_bucket', 'oyster_platter'].map((type, i) => w.add(type, at(i * 4 - 4, 0, 0))); w.run(0.5); for (const t of ices) t.ice = 0.902; w.run(30); for (const t of ices) assert.ok(t.ice < 0.9, `${t.type} ${t.ice}`); assert.deepEqual(kinds(w).filter(k => ['melting', 'spill'].includes(k)), []); });
test('ice still makes a puddle when it is heated or shot down', () => {
  for (const [type, act] of [['ice_sculpture', w => gadget(w, 'match', { at: at(0.7, 0.4, 0) })], ['icicles', (w, t) => w.shoot(t, 'roots')]]) { const w = lab(), t = w.add(type, at(0, type === 'icicles' ? 3 : 0, 0)); w.run(0.5); act(w, t); w.run(12); const e = w.events.find(e => e.kind === 'melting'); assert.ok(e && mine(w, e), `${type} ${kinds(w).join(' ')}`); assert.ok(w.puddles.some(q => q.fluid === 'water' && mine(w, q.cause)), type); }
});
