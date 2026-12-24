import test from 'node:test';
import assert from 'node:assert/strict';
import { keep, nudge } from '../src/play/swing.js';

const swing = (left = 1) => ({ left }), sum = list => list.reduce((a, m) => ({ x: a.x + (m?.x ?? 0), y: a.y + (m?.y ?? 0) }), { x: 0, y: 0 });
test('while the sight swings to the target, a hand that only trembles does not stop it', () => { const s = swing(); for (let i = 0; i < 40; i++) assert.ok(!nudge(s, i % 2 ? 2 : -2, i % 3 ? 1 : -2)); });
test('a small movement on purpose frees the sight at once, and none of it is lost', () => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [1, -1], [3, 2], [12, -5]]) { const s = swing(), got = []; let n = 0; do got.push(nudge(s, dx, dy)); while (!got.at(-1) && ++n < 20); n++; assert.ok((n - 1) * Math.hypot(dx, dy) < 4, `${dx} ${dy}: ${n}`); assert.deepEqual(sum(got), { x: n * dx, y: n * dy }); } });
test('a mouse that is already moving when the key is pressed does not stop the swing in its first quarter of a second', () => { const s = swing(1.8); assert.ok(!nudge(s, 30, 0)); s.left = 1.6; assert.ok(!nudge(s, 30, 0)); s.left = 1.5; assert.deepEqual(nudge(s, 5, 0), { x: 5, y: 0 }); });
test('the short swing back after passing time, and one without an end, let go just as easily', () => { for (const left of [0.4, Infinity]) assert.deepEqual(nudge(swing(left), 5, 0), { x: 5, y: 0 }); });
test('moving sideways keeps the same spot in the middle of the scope', () => {
  const spot = (x, y, a, far) => [x - Math.tan(a.yaw) * far, y + Math.tan(a.pitch) * far / Math.cos(a.yaw)];
  for (const far of [95, 103, 118]) for (const yaw of [-0.4, 0, 0.3]) { let a = { yaw, pitch: -0.05 }, x = -2, y = 12; const want = spot(x, y, a, far); for (let i = 0; i < 60; i++) { const by = 0.3, up = Math.sin(i) * 0.05; a = keep(a, by, up, far); x += by; y += up; } const now = spot(x, y, a, far); assert.ok(Math.abs(now[0] - want[0]) < 1e-6 && Math.abs(now[1] - want[1]) < 1e-6, `${now} instead of ${want}`); }
});
