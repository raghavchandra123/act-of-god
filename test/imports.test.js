import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
const root = new URL('../src/', import.meta.url), files = readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js')), BROWSER = new Set(['AudioContext', 'OfflineAudioContext', 'Image', 'ResizeObserver', 'OffscreenCanvas', 'ImageData', 'Path2D', 'FontFace', 'Audio', 'Worker', 'Option', 'KeyboardEvent', 'MouseEvent']);
test('whatever a file makes with new is imported, declared there or known to the browser', () => {
  const missing = []; for (const f of files) { const text = readFileSync(new URL(f, root), 'utf8'), named = new Set([...text.matchAll(/import\s*(?:\w+\s*,?\s*)?\{([^}]*)\}/g)].flatMap(m => m[1].split(',').map(n => n.trim().split(/\s+as\s+/).at(-1))));
    for (const [, name] of text.matchAll(/\bnew ([A-Z]\w*)\b(?!\.)/g)) if (!named.has(name) && !(name in globalThis) && !BROWSER.has(name) && !new RegExp(`(class|const|let|function|import|\\*\\s+as)\\s+${name}\\b|[,{(]\\s*${name}\\s*[=,})]`).test(text)) missing.push(`${f}: ${name}`); }
  assert.deepEqual([...new Set(missing)], []);
});
