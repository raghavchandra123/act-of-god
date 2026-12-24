import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { THINGS } from '../src/sim/things.js';
import { FLUIDS } from '../src/sim/materials.js';
import { decode } from '../src/world/pack.js';
const head = JSON.parse(fs.readFileSync('public/things.json')), { P, S } = decode(head, new Uint8Array(gunzipSync(fs.readFileSync('public/things.pak')))), out = {};
for (const [type, { mount, parts, guards_drop }] of Object.entries(THINGS)) {
  const held = parts.filter(p => p.role === 'support'), it = head.items[type]; if (held.length < 2 || guards_drop || !['ceiling', 'wall'].includes(mount)) continue;
  const touching = mount === 'ceiling' ? v => v[1] : v => -v[2];
  out[type] = Object.fromEntries(held.map(({ name }) => { const k = it.parts.indexOf(name), all = []; for (let i = it.v[0]; i < it.v[0] + it.v[1]; i++) if (S[i * 4 + 1] === k) all.push([0, 1, 2].map(a => P[i * 3 + a] * it.scale)); const edge = all.reduce((m, v) => Math.max(m, touching(v)), -9), face = all.filter(v => touching(v) > edge - 0.02); return [name, [0, 1, 2].map(a => +((Math.min(...face.map(v => v[a])) + Math.max(...face.map(v => v[a]))) / 2).toFixed(3))]; }));
}
// Where each support touches the ceiling or the wall, read from the exported models: run this again after an export.
fs.writeFileSync('src/sim/grips.json', JSON.stringify(out, null, 1) + '\n');

// And where the outlet is that a liquid runs from once it is broken.
const taps = {};
for (const [type, { parts, holds }] of Object.entries(THINGS)) {
  const tap = holds && !FLUIDS[holds.fluid].airborne && parts.find(p => p.role === 'valve'), it = head.items[type]; if (!tap) continue; const k = it.parts.indexOf(tap.name), lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let i = it.v[0]; i < it.v[0] + it.v[1]; i++) if (S[i * 4 + 1] === k) for (const a of [0, 1, 2]) { const v = P[i * 3 + a] * it.scale; lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
  taps[type] = lo.map((v, a) => +((v + hi[a]) / 2).toFixed(3) + 0);
}
fs.writeFileSync('src/sim/outlets.json', JSON.stringify(taps, null, 1) + '\n');
