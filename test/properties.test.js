import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { THINGS } from '../src/sim/things.js';

const DRAWN = new Set(['lid', 'swings', 'shapes']), dir = new URL('../src/sim/', import.meta.url), rules = readdirSync(dir).filter(f => f.endsWith('.js') && !/^things(-|\.)/.test(f)).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
const read = word => new RegExp(`\\b${word}\\b`).test(rules), used = pick => { const out = new Map(); for (const [name, def] of Object.entries(THINGS)) for (const word of pick(def)) out.set(word, [...(out.get(word) ?? []), name]); return out; }, idle = (pick, but = new Set()) => [...used(pick)].filter(([word]) => !but.has(word) && !read(word)).map(([word, names]) => `${word}: ${names.join(', ')}`);

test('every property of an object is read by some rule, unless it only says how to draw it', () => assert.deepEqual(idle(def => Object.keys(def), DRAWN), []));
test('every part has a role that some rule reads', () => assert.deepEqual(idle(def => def.parts.map(p => p.role)), []));
