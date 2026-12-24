import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SRC = new URL('../src/', import.meta.url), KNOWN = { mix: (a, b, k) => a + (b - a) * k, max: Math.max, min: Math.min, abs: Math.abs };
const args = (s, i) => { const out = []; let deep = 0, from = i; for (let k = i; k < s.length; k++) { const c = s[k]; if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) { if (!deep) return [...out, s.slice(from, k)]; deep--; } else if (c === ',' && !deep) { out.push(s.slice(from, k)); from = k + 1; } } return []; };
const value = (s, name) => { let known = true; const js = s.replace(/(?<![\w.])0+(?=\d)/g, '').replace(/(?<![\w.])[a-zA-Z_]\w*(\.[xyzwrgbast]+)?(\s*\()?/g, (m, _, call) => { if (!call) return `(${name})`; known &&= m.replace(/\s*\($/, '') in KNOWN; return m; }); if (!known || !/^[\w\s.,+*/()-]+$/.test(js)) return NaN; return Function(...Object.keys(KNOWN), `return ${js}`)(...Object.values(KNOWN)); };
const backwards = (text, file = '') => [...text.matchAll(/(?<![\w.])smoothstep\(/g)].flatMap(m => { const [a, b] = args(text, m.index + m[0].length); if (b === undefined || !/[\d.\w]/.test(a)) return []; const fixed = !/[a-z]/i.test(a + b); return [0.1, 0.02].every(k => value(a, k) > value(b, k) || fixed && value(a, k) === value(b, k)) ? [`${file}:${text.slice(0, m.index).split('\n').length} smoothstep(${a},${b},…)`] : []; });

test('the search finds a smoothstep whose first edge is not the smaller one, and leaves the others alone', () => {
  for (const bad of ['smoothstep(.5,.4,x)', 'smoothstep(1.,1.,x)', 'smoothstep(.30,.0,length(a-(b(c)-.5)))', 'smoothstep(-.02,-.03,x)', 'smoothstep(w,-w,d)', 'smoothstep(1.+w,1.-w,r)', 'smoothstep(mix(.1,.3,y),0.,abs(x))', 'smoothstep(H.z*2.1,H.z*.5,r)', 'mix(a,b,smoothstep(.0,1.,smoothstep(.9,.1,x)))']) assert.equal(backwards(bad).length, 1, bad);
  for (const good of ['smoothstep(.4,.5,x)', 'smoothstep(-.03,-.02,x)', 'smoothstep(-w,w,d)', 'smoothstep(1.-w,1.+w,r)', 'smoothstep(b.z,b.w,q.y)', 'smoothstep(.015,.15,x)', 'smoothstep(lev*.15,lev+.06,h)', 'smoothstep(vec2(.3),vec2(.8),p)', 'MathUtils.smoothstep(t, 0.4, 0.1)']) assert.deepEqual(backwards(good), [], good);
});
test('no shader asks for a smoothstep with its edges the wrong way round, which graphics cards may draw as they like', () => {
  const files = fs.readdirSync(SRC, { recursive: true }).filter(f => /\.(js|glsl|html)$/.test(f)), found = files.flatMap(f => backwards(fs.readFileSync(new URL(f, SRC), 'utf8'), f)); assert.ok(files.length > 40);
  assert.equal(found.length, 0, `write 1.-smoothstep(small,large,x) instead:\n${found.join('\n')}`);
});
