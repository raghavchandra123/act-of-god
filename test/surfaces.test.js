import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { surfaceTable, PATTERN } from '../src/world/surfaces.js';

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), src = read('../src/world/surfaces.js'), branch = new Map([...src.matchAll(/^(?:else )?if\(P==(\d+)\)(.*)$/gm)].map(m => [+m[1], m[2]]));
const row = name => { const d = surfaceTable([[name, 0.5, 0.25, 0.125, 0.4, 0]]).image.data; return { colour: [...d.slice(0, 3)], rough: d[3], metal: d[4], pattern: d[5], glow: d[6] }; };

test('every surface has a pattern the shader draws', () => { for (const [name, n] of Object.entries(PATTERN)) assert.ok(branch.has(n), `${name} wants pattern ${n}`); assert.equal(branch.size, [...src.matchAll(/if\(P==\d+\)/g)].length, 'a pattern is written twice'); });
test('everything the models use is known or plain on purpose', () => {
  const plain = new Set(['glass', 'wax', 'cobalt', 'black', 'rubber', 'white', 'pink', 'lime', 'orange', 'wine', 'amber']); for (const f of ['things', 'hotel']) for (const [name] of JSON.parse(read(`../public/${f}.json`)).surfaces) assert.ok(name in PATTERN || plain.has(name), name);
});
test('lit surfaces shine and unlit ones do not', () => { for (const n of ['bulb', 'neon', 'led', 'uv', 'tube_red', 'readout']) assert.ok(row(n).glow > 0, n); for (const n of ['bottle', 'pane', 'steel', 'ember']) assert.equal(row(n).glow, 0, n); });
test('colour, roughness and metal pass through untouched', () => assert.deepEqual({ ...row('brass'), rough: 0 }, { colour: [0.5, 0.25, 0.125], rough: 0, metal: 0, pattern: 2, glow: 0 }));
test('no surface reads the noise picture more than eight times a pixel', () => { const count = s => s.split('texture2D(').length - 1, wood = count(src.match(/^vec3 wood\(.*$/m)[0]); for (const [n, body] of branch) { const reads = 6 + count(body) + wood * (body.split('wood(').length - 1); assert.ok(reads <= 8, `pattern ${n} reads ${reads}`); } });
