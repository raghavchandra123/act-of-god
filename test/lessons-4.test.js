import test from 'node:test';
import assert from 'node:assert/strict';
import { sweep } from './school.js';

for (const id of ['chain', 'tools']) test(`${id}: after any wrong shot the planned way still works or the lesson is lost`, () => { const { shots, stuck } = sweep(id); assert.ok(shots > 40); assert.deepEqual(stuck, []); });
