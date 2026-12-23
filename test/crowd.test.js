import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../src/play/crowd.js';

test('everyone is a far body with the scope down', () => assert.deepEqual(levels(1, [0, 0.1, 9], 0.8), [0, 0, 0]));
test('everyone is an ordinary body from the lowest scope zoom up to 7', () => { for (const z of [3, 5, 7]) assert.deepEqual(levels(z, [0, 0.01, 9], 0.2), [1, 1, 1], `zoom ${z}`); });
test('above zoom 7 the two people nearest the crosshair get the detailed body, if they are in view', () => { assert.deepEqual(levels(10, [0.03, 0.01, 0.02, 9], 0.08), [1, 2, 2, 1]); assert.deepEqual(levels(10, [0.03, 9, 9], 0.08), [2, 1, 1]); assert.deepEqual(levels(10, [0.2, 9], 0.08), [1, 1]); });
