import assert from 'node:assert'; import { syncBuiltinESMExports } from 'node:module';
const brief = v => (v === null || typeof v !== 'object' ? String(v) : `${v.constructor?.name ?? 'Object'} {${Object.entries(v).slice(0, 8).map(([k, x]) => `${k}: ${x && typeof x === 'object' ? x.type ?? x.name ?? x.kind ?? x.constructor?.name : String(x).slice(0, 40)}`).join(', ')}}`), big = v => v !== null && typeof v === 'object';
for (const set of [assert, assert.strict]) for (const k of ['equal', 'strictEqual']) { const was = set[k]; set[k] = (a, b, message) => { if ((big(a) || big(b)) && a !== b) throw message instanceof Error ? message : new assert.AssertionError({ message: `${message ? `${message}: ` : ''}${brief(a)} is not ${brief(b)}` }); return was(a, b, message); }; }
syncBuiltinESMExports();
