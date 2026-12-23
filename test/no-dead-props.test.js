import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, FLUIDS } from '../src/sim/materials.js';
import { THINGS } from '../src/sim/things.js';
import { probe, STIMULI } from '../src/sim/probe.js';

test('the hotel has a large and varied catalogue', () => {
  assert.ok(Object.keys(THINGS).length >= 120, `only ${Object.keys(THINGS).length} kinds of thing`);
});

test('every thing is made of known materials and holds known fluids', () => {
  for (const [name, t] of Object.entries(THINGS)) {
    assert.ok(t.parts?.length, `${name} has no parts`);
    for (const p of t.parts) assert.ok(MATERIALS[p.material], `${name}.${p.name} uses unknown material ${p.material}`);
    if (t.holds) assert.ok(FLUIDS[t.holds.fluid], `${name} holds unknown fluid ${t.holds.fluid}`);
  }
});

test('shooting any part of any thing does something a player can see or hear', () => {
  for (const [name, t] of Object.entries(THINGS))
    for (const p of t.parts) {
      const seen = probe(name, 'bullet', p.name);
      assert.ok(seen.length, `shooting ${name}.${p.name} does nothing`);
    }
});

test('every thing answers to at least four different kinds of stimulus', () => {
  for (const name of Object.keys(THINGS)) {
    const answered = STIMULI.filter(s => probe(name, s).length);
    assert.ok(answered.length >= 4, `${name} only answers to ${answered.join(', ') || 'nothing'}`);
  }
});

test('people have at least one use for, or reaction to, every thing', () => {
  for (const [name, t] of Object.entries(THINGS)) assert.ok(t.draws?.length, `nobody cares about ${name}`);
});
