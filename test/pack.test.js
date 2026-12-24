import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../src/world/pack.js';

const real = { fetch: globalThis.fetch, later: globalThis.setTimeout };
function site(answers) {
  const seen = { calls: 0, busy: 0, most: 0, waits: [] };
  globalThis.setTimeout = (f, ms) => { seen.waits.push(ms); return real.later(f, 0); };
  globalThis.fetch = async url => {
    const status = answers(url, seen.calls++); seen.busy++; seen.most = Math.max(seen.most, seen.busy); await new Promise(r => real.later(r, 1)); seen.busy--;
    if (status === 'cut') throw new TypeError('Failed to fetch'); return { ok: status === 200, status, url, json: async () => ({ url }) };
  };
  return seen;
}
test.afterEach(() => { globalThis.fetch = real.fetch; globalThis.setTimeout = real.later; });

test('a file the server is too busy for is asked for again', async () => {
  const seen = site((url, n) => (n < 2 ? 503 : 200)); assert.deepEqual(await load('a.json', r => r.json()), { url: 'a.json' }); assert.equal(seen.calls, 3); assert.ok(seen.waits[1] > seen.waits[0]);
});
test('a cut connection is tried again too', async () => {
  const seen = site((url, n) => (n ? 200 : 'cut')); await load('a.json', r => r.json()); assert.equal(seen.calls, 2);
});
test('a file that does not exist fails at once', async () => {
  const seen = site(() => 404); await assert.rejects(load('a.json', r => r.json()), /could not load a\.json/); assert.equal(seen.calls, 1);
});
test('a server that stays busy fails in the end', async () => {
  const seen = site(() => 503); await assert.rejects(load('a.json', r => r.json()), /could not load a\.json/); assert.ok(seen.calls >= 4 && seen.calls <= 8);
});
test('sixty files are never asked for all at once, and every one arrives', async () => {
  const seen = site((url, n) => (n % 9 === 4 ? 503 : 200)), names = Array.from({ length: 60 }, (_, i) => `${i}.json`), got = await Promise.all(names.map(n => load(n, r => r.json())));
  assert.deepEqual(got.map(g => g.url), names); assert.ok(seen.most <= 8, `${seen.most} at once`);
});
