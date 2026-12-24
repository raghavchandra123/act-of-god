import test from 'node:test';
import assert from 'node:assert/strict';
import { catches, dangers, EYE } from '../src/sim/dangers.js';
import { at, lab, who } from './bench.js';

const lane = (w, t, p) => dangers(w, EYE, t).some(d => d.part === 'wheel chock' && catches(d, p));
function scene(k, side, perch = at(1.4, 0, 7.8), change = null) {
  const w = lab({ outdoors: true }), t = w.add('signal_cannon', at(0, 0, 10)), e = perch && w.add('eagle_perch', perch); w.run(0.3); const { from, d } = dangers(w, EYE, t).find(d => d.part === 'wheel chock' && d.rolls).rolls, p = who(w, from.x + d.x * k + side, from.z + d.z * k); p.freeze = 99; change?.(w, e, p); w.run(0.1);
  const marked = lane(w, t, p); w.shoot(t, 'wheel chock', { x: d.x, y: -0.1, z: d.z }, null, { x: t.pos.x, y: t.pos.y, z: t.pos.z + t.half.z }); w.run(6); const out = { marked, dead: !!p.dead, pushed: w.events.some(e => e.kind === 'mobs' && e.who === p) }; w.physics.free(); return out;
}
test('whoever a leashed eagle drives out of the way of a cannon before it arrives is not marked', () => {
  const all = []; for (const side of [-0.4, 0, 0.4]) for (const k of [1, 1.5, 2, 2.5, 3, 4, 5.5]) all.push({ k, side, ...scene(k, side) }); const bad = all.filter(r => r.marked !== r.dead); assert.ok(all.some(r => r.pushed && !r.dead) && all.some(r => r.dead), 'the scene shows both'); assert.ok(!bad.length, bad.map(r => JSON.stringify(r)).join('\n'));
});
test('right in front of the cannon it comes too late: whoever dies there is marked', () => { const all = [-0.4, 0, 0.4].map(side => scene(0.6, side)); assert.ok(all.some(r => r.dead)); assert.ok(all.every(r => r.marked || !r.dead), JSON.stringify(all)); });
test('it goes for the nearest only: whoever stands behind them is marked and dies', () => { const r = scene(2, 0, undefined, (w, e, p) => who(w, e.pos.x - 1, e.pos.z - 0.6)); assert.ok(!r.pushed && r.marked && r.dead, JSON.stringify(r)); });
test('an eagle that is gone, or too far off to hear the shot, drives nobody away', () => { for (const r of [scene(1, 0, undefined, (w, e) => { e.flown = true; }), scene(1, 0, null), scene(5.6, 0, at(1.2, 0, 3))]) assert.ok(!r.pushed && r.marked && r.dead, JSON.stringify(r)); });
