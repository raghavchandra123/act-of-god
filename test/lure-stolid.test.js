import test from 'node:test';
import assert from 'node:assert/strict';
import { heard, QUIRKS } from './quirky.js';

for (const noise of ['whistle', 'shot']) test(`in real evenings a stolid target is never marked for one ${noise} and stays`, () => {
  const bad = QUIRKS.stolid.map(s => heard('stolid', s, noise)).filter(r => r.never || r.marked || r.lured); assert.ok(!bad.length, bad.map(r => JSON.stringify(r)).join('\n'));
});
