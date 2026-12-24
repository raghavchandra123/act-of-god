import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { transform } from 'lightningcss';
test('the finished build can read every line of the style sheet', () => {
  const file = new URL('../src/style.css', import.meta.url); let fault = '';
  try { transform({ filename: 'style.css', code: readFileSync(file), minify: true }); } catch (e) { fault = `${e.message} in line ${e.loc?.line}`; }
  assert.equal(fault, '');
});
