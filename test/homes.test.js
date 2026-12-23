import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { at, lab } from './bench.js';

const homes = Object.keys(THINGS).filter(k => THINGS[k].animals), loose = (w, t) => w.events.filter(e => e.kind === 'animal_loose' && e.thing === t), set = type => { const w = lab({ outdoors: true }), t = w.add(type, at(0, 0, 0)); w.run(0.5); return [w, t]; };
test('crows, bees and eels leave when their home is disturbed in any way', () => {
  for (const [type, part] of [['bird_table', 'post'], ['bird_table', 'seed'], ['beehive', 'lid'], ['beehive', 'box'], ['aquarium', 'glass'], ['aquarium', 'stand'], ['aquarium', 'lid']]) { const [w, t] = set(type); assert.ok(!t.fled); w.shoot(t, part); w.run(2); assert.equal(loose(w, t).length, 1, `${type} ${part}`); assert.equal(t.fled, loose(w, t)[0]); assert.equal(w.animals.length, 1); assert.ok(w.chain(t.fled).some(e => e.kind === 'shot')); }
});
test('crows and bees leave when something else knocks their home over', () => { for (const type of ['bird_table', 'beehive']) { const [w, t] = set(type), s = w.add('bookcase', at(0, 0, -1.2)); w.run(0.3); w.shoot(s, 'wall bracket', at(0, 0, 1)); w.run(3); assert.equal(loose(w, t).length, 1, type); } });
test('dog: a dog or a team of horses gets away only when what holds it breaks', () => {
  for (const [type, holds, rest] of [['dog_kennel', 'lead clip', ['roof']], ['sleigh', 'harness', ['runner', 'bells']]]) {
    assert.ok(THINGS[type].tied, type); for (const part of rest) { const [w, t] = set(type); w.shoot(t, part); w.run(3); assert.equal(loose(w, t).length, t.parts[holds].broken ? 1 : 0, `${type} ${part}`); if (part !== 'runner') assert.ok(!t.fled, `${type} ${part}`); }
    const [w, t] = set(type); w.shoot(t, holds); w.run(1); assert.equal(loose(w, t).length, 1, type); assert.equal(w.animals[0].kind, THINGS[type].animals);
  }
});
test('a home lets its animals go only once, however often it is hit', () => { for (const type of homes) { const [w, t] = set(type); for (const p of THINGS[type].parts) { w.shoot(t, p.name); w.run(0.5); } w.run(2); assert.equal(loose(w, t).length, 1, type); assert.equal(w.animals.length, 1, type); } });
test('nothing is let loose while nobody touches it', () => { for (const type of homes) { const [w, t] = set(type); w.run(10); assert.ok(!t.fled, type); } });
