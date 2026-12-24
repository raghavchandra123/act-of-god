import test from 'node:test';
import assert from 'node:assert/strict';
import { records } from '../src/sim/footage.js';
import { at, lab } from './bench.js';

const scene = () => { const w = lab({ outdoors: true }), cam = w.add('security_camera', at(0, 3, -8)); w.run(0.3); return { w, cam }; };
const spots = []; for (let x = -12; x <= 12; x += 2) for (let z = -13; z <= 13; z += 2) spots.push(at(x, 1, z));

test('what a camera would record is exactly what it then has on film', () => {
  const { w, cam } = scene(); let yes = 0, no = 0; for (const p of spots) { const said = records(w, cam, p); w.emit('shot', { at: p }); const last = cam.film.at(-1); assert.equal(last.seen, said, JSON.stringify(p)); said ? yes++ : no++; } assert.ok(yes > 5 && no > 5, `${yes} ${no}`);
});
test('a camera that is broken or without power records nothing anywhere', () => {
  for (const stop of [(w, c) => w.shoot(c, Object.keys(c.parts).find(n => c.parts[n].role === 'shatter')), (w, c) => { c.cut = true; }]) { const { w, cam } = scene(); assert.ok(spots.some(p => records(w, cam, p))); stop(w, cam); w.run(0.3); assert.ok(!spots.some(p => records(w, cam, p))); }
});
test('asking changes nothing', () => { const { w, cam } = scene(), n = w.events.length; for (const p of spots) records(w, cam, p); assert.equal(w.events.length, n); assert.ok(!cam.film?.length); });
