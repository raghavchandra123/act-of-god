import test from 'node:test';
import assert from 'node:assert/strict';
import { scope, tally, judge } from './evenings.js';

test('random objects 21 to 40: what the scope shows is what happens', t => { const all = Array.from({ length: 20 }, (_, i) => scope(21 + i)); t.diagnostic(tally(all)); judge(all, assert); });
