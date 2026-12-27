import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../src/play/session.js';
import { gear } from '../src/sim/upgrades.js';

test('a shot that hits no object tells what it hit, and asks the same place as the bullet hole', () => {
  const told = [], asked = [], point = { x: 1, y: 2, z: 0.1 }, shoot = (kind, surface) => { told.length = asked.length = 0; const hit = { kind, at: { x: 1, y: 2, z: 0 }, point, normal: null }; Object.assign(Object.create(Session.prototype), { rifle: gear('rifle'), reload: 0, shots: 0, mode: 'live', view: { dir: { x: 0, y: 0, z: -1 } }, aim: { around: () => [] }, look: () => hit, tell() {}, world: { emit: (kind, e) => told.push({ kind, ...e }) }, stage: { effects: { struck: at => { asked.push(at); return { surface }; }, puff() {}, hole() {} } } }).shoot(); return told; };
  const [wall] = shoot('wall', 'marble'); assert.equal(told.length, 1); assert.equal(wall.kind, 'shot'); assert.equal(wall.surface, 'marble'); assert.equal(wall.loud, 0.45); assert.equal(asked[0], point); const [ground] = shoot('ground', 'snow'); assert.equal(ground.surface, 'snow'); assert.equal(ground.loud, 0.1);
});
