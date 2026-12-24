import test from 'node:test';
import assert from 'node:assert/strict';
import { heard, QUIRKS } from './quirky.js';

for (const noise of ['whistle', 'shot']) test(`a nosy target comes to every ${noise} in their room, whoever is nearer, and the mark is theirs: evenings 1 to 12`, t => {
  const all = QUIRKS.nosy.slice(0, 12).map(s => heard('nosy', s, noise)), bad = all.filter(r => !r.never && !(r.first && r.place && r.came !== null && r.off < 0.4 && !r.others)); t.diagnostic(`${all.filter(r => r.came !== null).length} of ${all.length} came; never tried ${all.filter(r => r.never).map(r => r.seed)}`);
  assert.ok(!all.some(r => r.never), JSON.stringify(all.filter(r => r.never))); assert.ok(!bad.length, bad.map(r => JSON.stringify(r)).join('\n'));
});
