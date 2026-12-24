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
const uneven = (p, frames) => { const got = []; for (let i = 0; i < frames; i++) { const r = p.frame(i % 5 < 2 ? 33.3 : 16.7); if (r) got.push([i, r]); } return got; };
test('two late frames in five lower the sharpness within three seconds, although the middle frame is on time', () => { const p = new Pace(2), got = uneven(p, 130); assert.deepEqual(got.map(q => q[1]), [1.25]); });
test('one late frame in twenty changes nothing', () => { const p = new Pace(2); for (let i = 0; i < 4000; i++) assert.equal(p.frame(i % 20 ? 16.7 : 33.3), null); });
test('sharpness returns after a calm stretch, and not before twenty seconds', () => {
  const p = new Pace(2); while (p.ratio === 1.5) p.frame(28); assert.equal(p.ratio, 1.25); let t = 0; while (p.ratio < 1.5 && t < 60000) { p.frame(16.7); t += 16.7; } assert.ok(t >= 20000 && t < 25000, `back after ${t} ms`);
});
test('a machine that cannot hold the highest sharpness settles below it and does not swing back and forth', () => {
  const p = new Pace(2), at = []; for (let t = 0, i = 0; t < 600000; i++) { const ms = p.ratio > 1.25 && i % 5 < 2 ? 33.3 : 16.7; t += ms; if (p.frame(ms)) at.push(t); } assert.equal(p.ratio, 1.25); assert.ok(at.length <= 7, `${at.length} changes`);
  const up = at.filter((_, i) => i % 2); for (let i = 1; i < up.length - 1; i++) assert.ok(up[i + 1] - up[i] > 1.5 * (up[i] - up[i - 1]), 'the tries do not become rarer');
});
