import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inspect, say, sayLive, MOVED } from '../src/sim/inspector.js';
import { CAUSES } from '../src/play/career.js';
import { at, lab, who, kinds, story } from './bench.js';

const READS = {
  crushed: 'was crushed', stabbed: 'was stabbed', struck: 'was struck dead', electrocuted: 'was electrocuted', burned: 'burned to death', explosion: 'was blown up', smoke: 'was overcome by smoke', scalded: 'was scalded to death', overheated: 'died of the heat', drowned: 'drowned', frozen: 'froze to death', fell: 'fell to their death', 'cracked their head': 'cracked their head', 'caught in the machinery': 'was caught in the machinery', poisoned: 'was poisoned', 'allergic reaction': 'died of an allergic reaction', stung: 'was stung to death', trampled: 'was trampled', shot: 'was shot', 'shot by a guard': 'was shot by a guard',
  beheaded: 'lost their head', 'put to sleep': 'fell asleep and never woke up', 'shot in a duel': 'lost a duel', 'shot by accident': 'was shot by an antique',
  suffocated: 'ran out of air', choked: 'choked to death', 'cut their own throat': 'cut their own throat', baked: 'was baked', gassed: 'was gassed', 'burned by chemicals': 'was burned by chemicals'
};
test('every way to die reads properly at the end of the report and in the line about other guests', () => {
  assert.deepEqual(Object.keys(READS).filter(h => h !== 'shot').sort(), Object.keys(CAUSES).sort());
  for (const [how, reads] of Object.entries(READS)) {
    const w = lab(), p = who(w, 0, 0); p.die(how, w.emit('explosion', { at: p.pos })); const r = inspect(w, p, [{ how, tool: 'a' }, { how, tool: 'b' }]);
    assert.equal(r.story.at(-1), `Ada Quill ${reads}.`); assert.ok(r.evidence.some(e => e.text === `Another guest ${reads}. That makes 3.`), r.evidence.map(e => e.text).join(' ')); w.physics.free();
  }
});
test('loose animals are named in the report and in the live line', () => {
  const w = lab(), kennel = w.add('dog_kennel', at(0, 0, 0)), dish = w.add('oyster_platter', at(4, 0, 0)), who1 = who(w, 3, 0), both = (kind, more) => { const e = { kind, id: 1, ...more }; return [say(e), sayLive(e)]; }, same = s => [s, s];
  assert.deepEqual(both('spooked', { animal: 'crows' }), same('Something frightened the crows.')); assert.deepEqual(both('chases', { who: who1, animal: 'dog' }), same('Ada Quill ran after the dog.')); assert.deepEqual(both('caught', { who: who1, animal: 'dog' }), same('Ada Quill caught the dog.')); assert.ok(MOVED.has('chases'));
  assert.deepEqual(both('strains', { thing: kennel, animal: 'dog' }), ['The dog had been pulling at its lead.', 'The dog is pulling at its lead.']); assert.deepEqual(both('strains', { thing: kennel, animal: 'horses' }), ['The horses took fright in harness.', 'The horses have taken fright, sleigh and all.']);
  assert.deepEqual(both('trips', { who: who1, animal: 'dog' }), same('Ada Quill went over the dog.')); assert.deepEqual(both('trips', { who: who1 }), same('Ada Quill tripped over a wire.')); assert.deepEqual(both('startled', { who: who1, animal: 'crows' }), same("The crows flew up in Ada Quill's face.")); assert.deepEqual(both('food_ruined', { thing: dish, animal: 'dog' }), same('The dog got at the oyster platter.'));
  assert.deepEqual(both('called', { animal: 'dog' }), ['A whistle had called the dog.', 'The dog is running to the whistle.']);
  assert.deepEqual(both('live_puddle', { animal: 'eel' }), ['The eel was loose in the wet.', 'The eel has made the wet floor live.']); assert.deepEqual(both('live_puddle', {}), ['The wet floor was live.', 'The wet floor is live.']);
});
test('every line about a person says who, and a slip says on what', () => {
  const w = lab(), t = w.add('snowmobile', at(0, 0, 0)), p = who(w, 3, 0), line = (kind, more) => { const e = { kind, id: 1, thing: t, who: p, with: p, to: { name: 'Bar' }, room: t.room, by: t, into: t, part: 'ski', fluid: 'water', what: 'glass', animal: 'dog', gadget: 'winch', text: 'Ada Quill left.', ...more }; return [say(e), sayLive(e)]; };
  for (const kind of KINDS) for (const text of line(kind)) if (text) assert.ok(!/\b[Tt]hey\b|\b[Tt]hem\b/.test(text.replace(/^.*Ada Quill/, '')) || /Ada Quill/.test(text), `${kind}: ${text}`);
  for (const [on, reads] of [['water', 'wet floor'], ['ice', 'ice'], ['wine', 'spilled wine'], ['balls', 'scattered balls'], ['suitcase', 'suitcase']]) assert.equal(line('slipped', { on })[0], `Ada Quill slipped on the ${reads}.`); assert.equal(line('slipped')[0], 'Ada Quill slipped.'); assert.equal(line('paged')[0], 'Ada Quill was called to the bar.');
  assert.deepEqual(line('thrown'), ['Ada Quill was thrown clear, though not clear enough.', 'Ada Quill was thrown off the snowmobile.']); assert.deepEqual(line('falls_out'), ['The cable car door was open, and Ada Quill fell out.', 'Ada Quill fell out of the cable car.']);
});
test('people really slip on what is there', () => {
  for (const [lay, on] of [[w => w.pour('water', 40, at(0, 0, 0), 15, null), 'water'], [w => w.pour('water', 40, at(0, 0, 0), -10, null), 'ice'], [w => w.pour('wine', 40, at(0, 0, 0), 15, null), 'wine'], [w => { const b = w.add('billiard_table', at(0, 0, 1.35)); w.shoot(b, 'balls'); }, 'balls']]) {
    const w = lab(), p = who(w, -3, 0, { traits: { clumsy: 60, curious: 0 } }); lay(w); w.run(0.5); p.goTo(at(3, 0, 0), { run: true }); let e; for (let i = 0; i < 60 && !e; i++) { w.run(0.1); e = w.events.find(x => x.kind === 'slipped'); } assert.equal(e?.on, on, `${on}: ${kinds(w)}`); w.physics.free();
  }
});
test('names keep their capitals', () => { const w = lab(), thing = w.add('christmas_tree', at(0, 0, 0)), e = { kind: 'topple', thing }; for (const f of [say, sayLive]) assert.equal(f(e), 'The Christmas tree toppled.'); });
test('a blow names what landed it', () => { for (const [how, reads] of [['crushed', 'was crushed by the jukebox'], ['struck', 'was struck by the jukebox'], ['stabbed', 'was stabbed by the jukebox']]) { const w = lab(), t = w.add('jukebox', at(3, 0, 0)), p = who(w, 0, 0); p.die(how, w.emit('topple', { thing: t }), t); assert.equal(inspect(w, p, []).story.at(-1), `Ada Quill ${reads}.`); w.physics.free(); } });

const DIR = new URL('../src/sim/', import.meta.url), SIM = readdirSync(DIR).map(f => readFileSync(new URL(f, DIR), 'utf8')).join('\n'), KINDS = [...new Set([...SIM.matchAll(/emit\('(\w+)'/g)].map(m => m[1]))];
test('nothing said while it happens sounds like a report about the past', () => {
  const w = lab(), t = w.add('patio_heater', at(0, 0, 0)), a = who(w, 3, 0, { name: 'Ada Quill' }), b = who(w, 4, 0, { name: 'Bo Finch' }); assert.ok(KINDS.length > 80, `${KINDS.length} kinds`);
  for (const kind of KINDS) for (const fluid of ['gas', 'water']) { const text = sayLive({ kind, thing: t, by: t, into: t, part: 'pole', who: a, with: b, to: t.room, room: t.room, fluid, what: 'cigar', animal: 'crow', gadget: 'winch', text: 'Nothing.', id: 1 }); if (text) assert.ok(!/\bhad\b|\bwere (seen|just)\b|\bbeen \w+ing\b|^(?!There ).*\bwas (?!knocked|called|thrown|startled|hurt|covered|put|ruined)/.test(text), `${kind}: ${text}`); }
});
test('the live line and the report tell the same thing in their own tense', () => {
  const w = lab(), t = w.add('patio_heater', at(0, 0, 0)), p = who(w, 3, 0), both = (kind, more) => { const e = w.emit(kind, { thing: t, who: p, ...more }); return [sayLive(e), say(e)]; };
  assert.deepEqual(both('leak', { fluid: 'gas' }), ['Gas is leaking from the patio heater.', 'The patio heater had been leaking gas.']); assert.deepEqual(both('weaken'), ['The patio heater is working loose.', 'The patio heater had been working loose.']); assert.deepEqual(both('ice_cracks'), ['The ice is cracking.', 'The ice had been weakening.']); assert.deepEqual(both('fall'), ['The patio heater came down.', 'The patio heater came down.']);
});

const lake = () => { const w = lab({ outdoors: true }), l = w.add('frozen_lake', at(0, -0.25, 0)); return { w, l }; };
test('a fire on the frozen lake never boils it, but burns through the ice', () => {
  const { w, l } = lake(), t = w.add('patio_heater', at(3, 0, 3)); w.run(0.3); w.ignite(t, w.emit('shot', { thing: t, at: { ...t.pos } })); for (let i = 0; i < 40 && !(l.holes?.length >= 2); i++) { w.run(0.5); t.burning && (t.burning.left = Math.max(t.burning.left, 5)); }
  assert.ok(!kinds(w).includes('boiling'), 'the lake boiled'); assert.ok(l.fluidTemp < 5, `lake at ${l.fluidTemp}`); assert.ok(l.holes?.length >= 2, `${l.holes?.length ?? 0} holes`); assert.ok(l.holes.every(h => Math.hypot(h.at.x - 3, h.at.z - 3) < 1.5));
  const p = who(w, 4.2, 3); w.run(5); assert.equal(p.dead?.how, 'drowned'); assert.ok(w.web(p.dead.event).some(e => e.kind === 'shot')); assert.match(story(w, p), /ice/); for (let i = 0; i < 40; i++) { t.burning && (t.burning.left = 5); w.run(0.5); } const melted = l.holes.filter(h => h.cause.cause?.kind !== 'rattle').length; assert.ok(melted >= 1 && melted <= 3, `${melted} holes melted by one fire`);
});
test('hot oil the player spilled into water that was already there is still the player\'s doing', () => { for (const other of [null, 'spill']) { const w = lab(), own = w.emit('shot', { at: at(0, 0, 0) }); w.pour('water', 4, at(0.5, 0, 0), 15, other && w.emit(other, { at: at(0.5, 0, 0) })); w.pour('oil', 4, at(0, 0, 0), 190, own); w.run(0.5); const e = w.events.find(e => e.kind === 'eruption'); assert.ok(e, 'no eruption'); assert.ok(w.web(e).includes(own)); } });
test('a heater that is only lit leaves the ice alone', () => { const { w, l } = lake(); w.add('patio_heater', at(3, 0, 3)); w.run(30); assert.ok(!l.holes?.length); assert.ok(l.fluidTemp < 5); });

test('what happens to the building itself has words, and a crack or a dusting of snow is not another link in the chain', () => {
  const w = lab(), p = who(w, 3, 0), hearth = w.add('fireplace', at(0, 0, 0)), pane = w.add('bay_window', at(6, 0, 0)), both = (kind, more) => { const e = { kind, id: 1, ...more }; return [say(e), sayLive(e)]; };
  assert.deepEqual(both('pane_cracks', {}), ['A window had cracked.', 'A window has cracked.']); assert.deepEqual(both('blocked', { thing: hearth }), ['The fireplace was blocked.', 'The fireplace is blocked.']); assert.deepEqual(both('leak', { thing: hearth, fluid: 'smoke' }), ['The fireplace had been smoking into the room.', 'Smoke is pouring out of the fireplace.']);
  assert.deepEqual(both('swings_into', { thing: pane, who: p }), ['The bay window swung into Ada Quill.', 'The bay window swung into Ada Quill.']); assert.deepEqual(both('snow_falls', {}), ['Some snow came down.', 'Some snow came down.']); assert.deepEqual(both('snowed_on', { who: p }), ['Snow landed on Ada Quill.', 'Snow landed on Ada Quill.']);
  const e = w.emit('pane_cracks', { at: at(6, 1, 0) }); p.die('stabbed', w.emit('pane_breaks', { at: at(6, 1, 0), cause: e })); assert.equal(inspect(w, p).links, 1); const q = who(w, 0, 3); q.die('frozen', w.emit('snowed_on', { who: q, at: q.pos, cause: w.emit('snow_falls', { at: q.pos }) })); assert.equal(inspect(w, q).links, 1);
});
test('a hole in the building is evidence, once for each shot', () => {
  const w = lab(), p = who(w, 3, 0), e = w.emit('shot', { at: at(0, 1, -14), mark: [10, 'A bullet hole in the hall window.'] }); w.emit('shot', { at: at(0, 1, -14) }); p.die('stabbed', w.emit('pane_breaks', { at: at(0, 1, -14), cause: e })); const found = inspect(w, p).evidence.filter(e => /hall window/.test(e.text)); assert.deepEqual(found, [{ points: 10, text: 'A bullet hole in the hall window.' }]);
});
test('a death by smoke is traced to what was smoking, not to the last fire anywhere', () => {
  const w = lab({ min: at(-2, 0, -2), max: at(2, 3, 2) }), g = w.add('generator', at(-1, 0, 0), { on: true }), p = who(w, 1.3, 0.5); w.addRoom({ id: 'far', min: at(20, 0, -5), max: at(30, 5, 5) }); w.shoot(g, 'exhaust'); const other = w.add('gift_pile', at(25, 0, 0)); w.run(1); w.ignite(other, null); for (let i = 0; i < 60 && !p.dead; i++) w.run(1); assert.equal(p.dead?.how, 'smoke'); const why = w.web(p.dead.event); assert.ok(why.some(e => e.kind === 'shot')); assert.ok(!why.some(e => e.thing === other)); assert.match(story(w, p), /generator/);
});
test('a blast on the frozen lake cracks it where the blast was, not in the middle', () => { const { w, l } = lake(), shot = w.emit('shot', { at: at(8, 1, 8) }); w.explode(at(8, 0.6, 8), 3, shot); w.run(1); assert.ok(l.holes?.length, 'no hole'); assert.ok(l.holes.every(h => Math.hypot(h.at.x - 8, h.at.z - 8) < 1.5), JSON.stringify(l.holes.map(h => h.at))); });
test('no variant of a live line falls back into the past', () => {
  const w = lab(), t = w.add('writing_desk', at(0, 0, 0)), a = who(w, 3, 0, { name: 'Ada Quill' }), b = who(w, 4, 0, { name: 'Bo Finch' }), variants = [...readFileSync(new URL('inspector.js', DIR), 'utf8').matchAll(/e\.(what|on|animal|part|how|fluid) === '([^']+)'/g)].map(m => ({ [m[1]]: m[2] })); assert.ok(variants.length >= 4, `${variants.length} variants`);
  for (const kind of KINDS) for (const v of variants) { const text = sayLive({ kind, thing: t, by: t, into: t, part: 'pole', who: a, with: b, to: t.room, room: t.room, fluid: 'water', what: 'cigar', animal: 'crow', gadget: 'winch', text: 'Nothing.', id: 1, ...v }); if (text) assert.ok(!/\bhad\b|\bwere\b|\bbeen \w+ing\b|^(?!There ).*\bwas (?!knocked|called|thrown|startled|hurt|covered|put|ruined)/.test(text), `${kind} ${JSON.stringify(v)}: ${text}`); }
  const e = w.emit('scatter', { thing: t, what: 'contents' }); assert.deepEqual([sayLive(e), say(e)], ['Everything hidden in the writing desk is spilling across the floor.', 'What was hidden in the writing desk was all over the floor.']);
});
