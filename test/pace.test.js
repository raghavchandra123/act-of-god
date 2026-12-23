import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../src/play/pace.js';

const feed = (p, ms, n) => { const got = []; for (let i = 0; i < n; i++) { const r = p.frame(ms); if (r) got.push(r); } return got; };

test('a steady 60 frames a second keeps full sharpness', () => { const p = new Pace(2); assert.equal(p.ratio, 1.5); assert.deepEqual(feed(p, 16.7, 600), []); });
test('slow frames lower the sharpness one step at a time and stop at the lowest', () => { const p = new Pace(2); assert.deepEqual(feed(p, 28, 1000), [1.25, 1]); assert.equal(p.ratio, 1); });
test('a single long frame or a hidden page changes nothing', () => { const p = new Pace(2), got = []; for (let i = 0; i < 400; i++) { const r = p.frame(i % 50 === 0 ? 180 : i % 70 === 0 ? 4000 : 16.7); if (r) got.push(r); } assert.deepEqual(got, []); });
test('a new contract tries one step sharper, and waits longer after each failed try', () => {
  const p = new Pace(2); feed(p, 28, 1000); assert.equal(p.contract(), 1.25); feed(p, 28, 200); assert.equal(p.ratio, 1); assert.equal(p.contract(), null); assert.equal(p.contract(), 1.25); feed(p, 16.7, 400); assert.equal(p.contract(), 1.5);
});
test('an ordinary screen never draws more dots than it has', () => { const p = new Pace(1); assert.equal(p.ratio, 1); assert.deepEqual(feed(p, 40, 500), []); });
