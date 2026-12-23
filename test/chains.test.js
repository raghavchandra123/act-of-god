import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';

const person = (x, z, y = 0) => ({ pos: { x, y, z }, hits: [], hurt(h) { this.hits.push(h); }, scorch() { this.hits.push({ how: 'burned' }); } });
const hall = (opts = {}) => { const w = new World({ seed: 3 }); w.addRoom({ id: 'hall', min: { x: -12, y: 0, z: -12 }, max: { x: 12, y: 8, z: 12 }, ...opts }); return w; };
const kinds = w => w.events.map(e => e.kind);
const fromShot = (w, e) => w.chain(e).some(c => c.kind === 'shot');

test('chandelier-drop: cutting the chain crushes whoever is below', () => {
  const w = hall(), c = w.add('chandelier', { x: 0, y: 5, z: 0 }), p = person(0, 0); w.people.push(p);
  w.shoot(c, 'chain'); w.run(2); const hit = p.hits.find(h => h.how === 'crushed');
  assert.ok(hit && hit.energy > 2000); assert.ok(fromShot(w, hit.cause));
});
test('chandelier-swing: one chain of two leaves it swinging', () => {
  const w = hall(), c = w.add('double_chandelier', { x: 0, y: 2.2, z: 0 }); w.shoot(c, 'left chain'); w.run(1.5);
  assert.ok(kinds(w).includes('swing')); assert.ok(c.pos.y > 0.9, `fell to ${c.pos.y}`);
});
test('bookcase-domino: toppling one brings down the row', () => {
  const w = hall(), row = [0, 1, 2, 3].map(i => w.add('bookcase', { x: 0, y: 0, z: i * 1.4 })); w.run(0.5);
  w.shoot(row[0], 'wall bracket', { x: 0, y: 0, z: 1 }); w.run(6);
  const tilt = b => { const q = b.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); };
  assert.ok(row.every(b => tilt(b) < 0.9), row.map(tilt).map(v => v.toFixed(2)).join(' '));
});
test('clock-topple: it falls towards the missing foot', () => {
  const w = hall(), c = w.add('grandfather_clock', { x: 0, y: 0, z: 0 }); w.run(0.3); w.shoot(c, 'left foot'); w.run(3); assert.ok(c.pos.x < -0.5, `x ${c.pos.x}`);
});
test('piano-roll: a broken brake sends it across the room', () => {
  const w = hall(), c = w.add('grand_piano', { x: 0, y: 0, z: 0 }); w.run(0.3); w.shoot(c, 'wheel brake', { x: 1, y: 0, z: 0 }); w.run(5); assert.ok(c.pos.x > 1.5, `x ${c.pos.x}`);
});
test('curtain-fire: a candle shot into curtains sets them alight', () => {
  const w = hall(), c = w.add('floor_candle', { x: 0, y: 0, z: 1 }); w.add('long_curtains', { x: 0, y: 0, z: 0.2 }); w.run(0.3);
  assert.ok(!kinds(w).includes('ignite')); w.shoot(c, 'candle', { x: 0, y: 0, z: -1 }); w.run(8);
  const e = w.events.find(e => e.kind === 'ignite' && e.thing?.type === 'long_curtains'); assert.ok(e, 'the curtains never caught'); assert.ok(fromShot(w, e));
});
test('alcohol-fire: spirits spilled near a flame catch', () => {
  const w = hall(); w.add('floor_candle', { x: 1.2, y: 0, z: 0 }); const b = w.add('back_bar', { x: 0, y: 0, z: 0 }); w.shoot(b, 'bottles'); w.run(3); assert.ok(w.puddles.some(q => q.burning));
});
test('puddle-shock: a cut live cable electrifies a spill, then the fuse trips', () => {
  const w = hall(), v = w.add('porcelain_vase', { x: 0.4, y: 0, z: 0 }), j = w.add('jukebox', { x: 0, y: 0, z: -0.8 }); w.run(0.3);
  w.shoot(v, 'body'); w.run(0.5); w.shoot(j, 'cable'); w.run(0.5); assert.ok(w.puddles.some(q => q.live)); w.run(3); assert.ok(kinds(w).includes('fuse_trips')); assert.ok(!w.puddles.some(q => q.live));
});
test('bridged fuses keep a puddle live', () => {
  const w = hall(), v = w.add('porcelain_vase', { x: 0.4, y: 0, z: 0 }), j = w.add('jukebox', { x: 0, y: 0, z: -0.8 }), f = w.add('fuse_box', { x: 9, y: 1, z: 9 });
  w.shoot(f, 'fuses'); w.shoot(v, 'body'); w.shoot(j, 'cable'); w.run(5); assert.ok(w.puddles.some(q => q.live));
});
test('gas-leak: gas builds up and a flame sets it off', () => {
  const w = new World({ seed: 3 }); w.addRoom({ id: 'kitchen', min: { x: -4, y: 0, z: -4 }, max: { x: 4, y: 3, z: 4 } });
  const h = w.add('gas_hob', { x: 0, y: 0, z: -3 }); w.shoot(h, 'burner'); w.shoot(h, 'gas pipe'); w.run(12); assert.ok(!kinds(w).includes('explosion')); assert.ok(w.rooms.get('kitchen').air.gas > 20);
  w.add('floor_candle', { x: 3, y: 0, z: 3 }); w.run(1); const e = w.events.find(e => e.kind === 'explosion'); assert.ok(e);
});
test('fryer: water in hot oil erupts', () => {
  const w = hall(), f = w.add('deep_fryer', { x: 0, y: 0, z: 0 }), s = w.add('sprinkler', { x: 0, y: 6, z: 0 }); w.shoot(s, 'head'); w.run(6); assert.ok(kinds(w).includes('eruption')); assert.ok(f.erupted);
});
test('sprinklers: fire sets them off and they put it out', () => {
  const w = hall(), c = w.add('long_curtains', { x: 0, y: 0, z: 0 }); w.add('sprinkler', { x: 0, y: 3.7, z: 0.3 }); w.ignite(c, null); w.run(20); assert.ok(kinds(w).includes('fire_out'));
});
test('roof-snow: a loud bang brings the snow down', () => {
  const w = hall({ outdoors: true }), s = w.add('roof_snow', { x: 0, y: 5, z: 0 }), b = w.add('balloon_arch', { x: 6, y: 0, z: 0 }), p = person(0, 2.5); w.people.push(p);
  w.shoot(b, 'balloons'); w.run(1); assert.ok(s.fixed, 'a balloon alone should not do it'); const x = w.add('fireworks_crate', { x: 5, y: 0, z: 5 }); w.shoot(x, 'fuse'); w.run(8); assert.ok(!s.fixed);
});
test('puddle-freeze: water spilled outdoors turns to ice', () => { const w = hall({ outdoors: true }); w.pour('water', 5, { x: 0, y: 0, z: 0 }, 5, null); w.run(20); assert.ok(w.puddles[0].frozen); });
test('extinguisher: it rockets off and fills the room with powder', () => { const w = hall(), x = w.add('fire_extinguisher', { x: 0, y: 1, z: 0 }), from = { ...x.pos }; w.shoot(x, 'tank'); w.run(1.5); assert.ok(Math.hypot(x.pos.x - from.x, x.pos.z - from.z) > 2); assert.ok(w.rooms.get('hall').air.powder > 3); });
test('a quiet hotel stays quiet: nothing happens until the player acts', () => {
  const w = hall(); w.add('fireplace', { x: 0, y: 0, z: -11 }); w.add('candelabra', { x: 5, y: 0, z: 5 }); w.add('ice_sculpture', { x: -5, y: 0, z: 5 }); w.add('hot_tub', { x: 7, y: 0, z: -7 }); w.add('christmas_tree', { x: -7, y: 0, z: -7 }); w.run(60);
  assert.deepEqual(kinds(w).filter(k => !['melting', 'spill', 'crash', 'scorching'].includes(k)), []);
});
test('flagpole: it stands until its bolt is shot, then topples the way it was hit', () => {
  const w = hall({ outdoors: true }), f = w.add('flagpole', { x: 0, y: 0, z: 0 }); w.run(20); assert.ok(f.fixed); w.shoot(f, 'base bolt', { x: 1, y: 0, z: 0 }); w.run(5); assert.ok(f.pos.x > 1.5, `x ${f.pos.x}`);
});
test('shooting both chains brings a double chandelier all the way down', () => {
  const w = hall(), c = w.add('double_chandelier', { x: 0, y: 5, z: 0 }); w.shoot(c, 'left chain'); w.shoot(c, 'right chain'); w.run(3); assert.ok(c.pos.y < 1.5, `y ${c.pos.y}`);
});
