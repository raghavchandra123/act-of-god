import { THINGS } from '../src/sim/things.js';
import { probe, STIMULI } from '../src/sim/probe.js';
const miss = {}; let n = 0; const low = [];
for (const name of Object.keys(THINGS)) { const no = STIMULI.filter(s => !probe(name, s).length); n += STIMULI.length - no.length; for (const s of no) (miss[s] ??= []).push(name); if (STIMULI.length - no.length < 4) low.push(name); }
console.log(`${n} of ${Object.keys(THINGS).length * STIMULI.length} object/stimulus pairs react`); console.log('below four:', low.join(', ') || 'none'); for (const [s, l] of Object.entries(miss)) console.log(s, l.length, l.slice(0, 12).join(', '));
