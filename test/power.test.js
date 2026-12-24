import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { waiting } from '../src/sim/mishaps.js';
import { at, lab, who, doing, kinds, mine, story } from './bench.js';

const NEEDS = ['speed_up', 'runaway', 'switched_on', 'switched_off', 'snagging', 'feedback_howl', 'spark', 'live_end', 'short', 'sent', 'wafts', 'jackpot', 'dark'], blackout = w => { for (const c of w.circuits.values()) c.on = false; };
const back = w => { for (const c of w.circuits.values()) c.on = true; w.emit('lights_on', { at: null, room: null }); }, claims = (w, from = 0) => w.events.slice(from).filter(e => NEEDS.includes(e.kind)).map(e => e.kind);

test('no part of anything on the mains claims to start, heat, howl or go out while there is no power', () => {
  const wrong = []; let n = 0;
  for (const [type, d] of Object.entries(THINGS)) if (d.power && !d.power.source) for (const part of d.parts) for (const mode of ['dark', 'cut']) {
    const w = lab(), t = w.add(type, at(0, 0, 0)); t.on = true; if (mode === 'dark') blackout(w); else t.cut = true; const from = w.events.length; w.shoot(t, part.name, at(0, 0, -1)); w.run(2); n++; const c = claims(w, from); if (c.length) wrong.push(`${type} ${part.name} ${mode}: ${c}`); w.physics.free();
  } assert.ok(n > 200, `${n}`); assert.deepEqual(wrong, []);
});

test('a control shot in the dark goes off when the power comes back, and that is still the player\'s doing', () => {
  for (const [type, part, kind] of [['treadmill', 'speed dial', 'speed_up'], ['deep_fryer', 'thermostat', 'runaway'], ['shoe_polisher', 'brushes', 'snagging'], ['jukebox', 'buttons', 'switched_off'], ['scent_diffuser', 'mist nozzle', 'wafts'], ['fruit_machine', 'reels', 'jackpot']]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)); blackout(w); w.shoot(t, part, at(0, 0, -1)); w.run(1); assert.ok(t.parts[part].broken, type); assert.ok(!kinds(w).includes(kind), type); assert.ok(kinds(w).includes('knocked_off'), type); assert.ok(!t.runaway, type);
    back(w); w.run(0.5); const e = w.events.filter(e => e.kind === kind && e.thing === t); assert.equal(e.length, 1, `${type} ${kinds(w)}`); assert.ok(mine(w, e[0]), type); back(w); w.run(0.5); assert.equal(w.events.filter(e => e.kind === kind && e.thing === t).length, 1, type); w.physics.free();
  }
});

test('whoever trains in the dark is safe on the broken treadmill, and thrown once it wakes', () => {
  const w = lab(), t = w.add('treadmill', at(0, 0, 0)), p = who(w, 3, 0); blackout(w); w.shoot(t, 'speed dial', at(0, 0, -1)); assert.ok(doing(w, p, t, 'exercise')); w.run(5); assert.ok(!kinds(w).includes('thrown')); assert.ok(p.using?.thing === t); back(w); w.run(3); assert.ok(kinds(w).includes('thrown')); w.physics.free();
});

test('a machine that ran away harms nobody while the power is off', () => {
  for (const [type, part, verb] of [['treadmill', 'speed dial', 'exercise'], ['belt_massager', 'drive wheel', 'jiggle'], ['belt_massager', 'speed dial', 'jiggle'], ['sun_bed', 'timer', 'relax'], ['shoe_polisher', 'brushes', 'shine'], ['hot_tub', 'jets', 'bathe']]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 3, 0), name = `${type} ${part}`; w.shoot(t, part, at(0, 0, -1)); w.run(0.3); blackout(w); w.run(1); t.temp = 20; w.run(0.1); p.goUse(t, verb); for (let i = 0; i < 24 && !p.using; i++) w.run(0.25); assert.ok(p.using, name); p.using.left = 60; w.run(14); assert.ok(!p.dead, `${name} ${p.dead?.how}`); assert.ok(!kinds(w).some(k => ['thrown', 'hurt'].includes(k)), `${name} ${kinds(w)}`); w.physics.free();
  }
});

test('a control repaired in the dark stays quiet, and one that was not wakes when the fuse box is mended', () => {
  const w = lab(), box = w.add('fuse_box', at(6, 1, 0)), t = w.add('treadmill', at(0, 0, 0)), o = w.add('treadmill', at(4, 0, 0)); blackout(w); for (const m of [t, o]) w.shoot(m, 'speed dial', at(0, 0, -1)); w.run(0.2); w.emit('repaired', { thing: t }); for (const c of w.circuits.values()) c.on = true; w.emit('repaired', { thing: box }); w.run(0.5); const up = w.events.filter(e => e.kind === 'speed_up'); assert.ok(up.length === 1 && up[0].thing === o); w.physics.free();
});

test('a throttle, a gas knob and a generator do nothing on an empty tank', () => {
  { const w = lab(), t = w.add('snowmobile', at(0, 0, 0)); t.litres = 0; w.shoot(t, 'throttle', at(0, 0, -1)); w.run(2); assert.ok(!kinds(w).includes('speed_up')); assert.ok(Math.hypot(t.pos.x, t.pos.z) < 0.5); w.physics.free(); }
  { const w = lab(), t = w.add('snowmobile', at(0, 0, 0)); w.shoot(t, 'throttle', at(0, 0, -1)); w.run(1); assert.ok(kinds(w).includes('speed_up')); assert.ok(Math.hypot(t.pos.x, t.pos.z) > 0.5); w.physics.free(); }
  { const w = lab(), t = w.add('gas_hob', at(0, 0, 0)); t.litres = 0; w.shoot(t, 'knob', at(0, 0, -1)); w.run(1); assert.deepEqual(claims(w), []); w.physics.free(); }
  for (const litres of [0, 60]) { const w = lab(), t = w.add('generator', at(0, 0, 0)); t.litres = litres; blackout(w); w.shoot(t, 'switch', at(0, 0, -1)); w.run(0.5); assert.equal(kinds(w).includes('lights_on'), litres > 0); assert.equal([...w.circuits.values()].some(c => c.on), litres > 0); w.physics.free(); }
});

test('the main switch and the fuses are silent in a blackout, and the lights stay out afterwards', () => {
  const w = lab(), box = w.add('fuse_box', at(0, 1, 0)); blackout(w); w.shoot(box, 'main switch', at(0, 0, -1)); w.run(0.5); assert.equal(box.on, false); assert.deepEqual(claims(w), []); w.shoot(box, 'fuses', at(0, 0, -1)); w.run(0.5); assert.deepEqual(claims(w), []); assert.ok(kinds(w).includes('fuses_bridged')); w.physics.free();
});

test('the report names the control, then what it did when the lights came back', () => {
  const w = lab(), t = w.add('treadmill', at(0, 0, 0)), p = who(w, 0, 3), walls = [-1.3, 1.3].map(x => w.add('bookcase', at(x, 0, 0))); blackout(w); w.shoot(t, 'speed dial', at(0, 0, -1)); assert.ok(doing(w, p, t, 'exercise')); back(w); w.run(3); assert.ok(p.dead, `${walls.length} ${kinds(w)}`); assert.match(story(w, p), /speed dial was knocked off the treadmill.*ran away with itself/s); w.physics.free();
});

test('a control that will go off when the power returns can be read from the thing, one that never will cannot', () => {
  const shot = (type, part, set = () => {}) => { const w = lab(), t = w.add(type, at(0, 0, 0)); set(w, t); w.shoot(t, part, at(0, 0, -1)); return { w, t }; };
  { const { w, t } = shot('treadmill', 'speed dial', blackout), [{ part, cause }] = waiting(t); assert.equal(part, 'speed dial'); assert.ok(mine(w, cause)); w.shoot(t, 'belt', at(0, 0, -1)); assert.deepEqual(waiting(t).map(x => x.part), ['speed dial', 'belt']); back(w); assert.equal(waiting(t), null); assert.ok(t.runaway); }
  { const { w, t } = shot('treadmill', 'speed dial', blackout); w.shoot(t, 'cable', at(0, 0, -1)); assert.equal(waiting(t), null); back(w); assert.ok(!t.runaway); }
  for (const [type, part, set] of [['treadmill', 'speed dial', undefined], ['treadmill', 'speed dial', (w, t) => { t.cut = true; }], ['snowmobile', 'throttle', (w, t) => { t.litres = 0; }], ['speaker_stack', 'cone', blackout], ['desk_lamp', 'bulb', blackout]]) assert.equal(waiting(shot(type, part, set).t), null, `${type} ${part}`);
});
test('a blown fuse has the shot behind it, and so has a fall in the dark it leaves', () => {
  const w = lab(), v = w.add('porcelain_vase', at(0.4, 0, 0)), j = w.add('jukebox', at(0, 0, -0.8)); w.run(0.3); w.shoot(v, 'body', at(0, 0, -1)); w.run(0.5); w.shoot(j, 'cable', at(0, 0, -1)); w.run(3); const e = w.events.filter(e => e.kind === 'fuse_trips')[0]; assert.ok(e); assert.equal(w.chain(e)[0].kind, 'shot'); assert.ok(w.web(e).some(x => x.kind === 'live_puddle') && w.web(e).filter(x => x.kind === 'shot').length === 2, 'both shots'); assert.ok(w.rooms.get('lab').darkBy === e, 'whoever falls in this dark falls because of it'); w.physics.free();
  const h = lab(); h.add('hot_tub', at(0, 0, 0)); const d = h.add('hair_dryer', at(0, 1.6, 0)); d.on = true; h.run(3); const b = h.events.filter(e => e.kind === 'fuse_trips')[0]; assert.ok(b, 'the bath blows it too'); assert.ok(h.web(b).some(x => x.kind === 'live_bath')); h.physics.free();
});
