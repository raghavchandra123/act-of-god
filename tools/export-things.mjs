import fs from 'node:fs';
import { THINGS } from '../src/sim/things.js';
fs.writeFileSync('blender/things.json', JSON.stringify(Object.fromEntries(Object.entries(THINGS).flatMap(([k, t]) => [k, ...(t.shapes ?? []).map(s => `${k}_${s}`)].map(n => [n, { area: t.area, size: t.size, parts: t.parts.map(p => p.name) }])))));
