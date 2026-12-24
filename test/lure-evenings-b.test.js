import test from 'node:test';
import assert from 'node:assert/strict';
import { evenings } from './evenings.js';

test('evenings 21 to 40: a shot at the wall brings the target when nobody is nearer', t => {
  const all = evenings(21, 41), tried = all.filter(e => !e.skipped), missed = tried.filter(e => !e.came); t.diagnostic(`${tried.length - missed.length} of ${tried.length} came: ${['plain', 'nosy', 'jumpy', 'stolid'].map(k => `${tried.filter(e => e.kind === k).length} ${k}`).join(', ')}`); assert.ok(tried.length >= 18, JSON.stringify(all.filter(e => e.skipped))); assert.ok(missed.length <= 1, JSON.stringify(missed)); assert.deepEqual(tried.filter(e => e.vague && !e.upset.length), [], 'a question mark without a place, and nothing went wrong'); assert.ok(tried.filter(e => e.who === 'target').length >= tried.length - 1); assert.ok(tried.every(e => e.began === null || e.began <= 1.5 || e.kind === 'stolid'), JSON.stringify(tried.map(e => e.began)));
});
