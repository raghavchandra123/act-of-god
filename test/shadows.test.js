import test from 'node:test';
import assert from 'node:assert/strict';
import { turn } from '../src/world/light.js';

test('every room gets fresh shadows while the player watches two of them', () => {
  const seen = new Set(); for (let c = 0; c < 24; c++) for (const r of turn(c, [3, 5], 12)) seen.add(r);
  assert.equal(seen.size, 12);
});
test('a watched room is redrawn every other frame and never twice in one', () => {
  for (let c = 0; c < 24; c++) { const o = turn(c, [3, 5], 12); assert.equal(new Set(o).size, o.length); assert.equal(o.includes(3) && o.includes(5), c % 2 === 0); assert.ok(o.length <= 3); }
});
