import test from 'node:test';
import assert from 'node:assert/strict';
import { person } from '../src/play/short.js';
import { GLYPHS } from '../src/play/glyphs.js';
import { at, lab, who } from './bench.js';

const guard = (w, jumpy) => who(w, 0, -4, { name: 'Bob Drax', role: 'guard', traits: { curious: 0.5, nervous: 0.2, jumpy } }), told = p => person({ person: p, zone: 'chest' }, false);
test('the guard who would fire in panic has a label of his own until he has fired, and the calm one keeps his', () => {
  const w = lab(), jumpy = guard(w, 0.9), calm = guard(w, 0.2); assert.deepEqual(told(jumpy), { icon: 'jumpy', text: 'Nervous guard' }); assert.deepEqual(told(calm), { icon: 'guard', text: 'Armed guard' }); assert.ok(GLYPHS.includes('jumpy'));
  const near = () => w.emit('shot', { at: at(0.8, 1, -4), part: 'wall', dir: at(0, 0, -1) }); near(); w.run(1); assert.equal(told(jumpy).text, 'Nervous guard'); near(); w.run(2); assert.ok(jumpy.fired); assert.equal(told(jumpy).text, 'Armed guard');
});
