import test from 'node:test';
import assert from 'node:assert/strict';
import { heard, QUIRKS } from './quirky.js';

for (const noise of ['whistle', 'shot']) test(`in real evenings a jumpy target backs off from every ${noise}, whoever is nearer, and is marked as doing it`, t => {
  const all = QUIRKS.jumpy.map(s => heard('jumpy', s, noise)), bad = all.filter(r => r.never || r.mood !== 'afraid' || !r.lured || r.place && r.came !== null && r.off > 0.4); t.diagnostic(all.map(r => `${r.seed}: ${r.away} m further`).join(', ')); assert.ok(!bad.length, bad.map(r => JSON.stringify(r)).join('\n'));
});
