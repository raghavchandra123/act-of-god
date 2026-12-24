import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from '../src/sim/inspector.js';
import { fire } from '../src/sim/gadgets.js';
import { HELD } from '../src/sim/worn.js';
import { at, lab, who, kinds, mine, story, gadget, doing } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), chest = p => ({ x: p.pos.x + 0.18, y: p.pos.y + 1.2, z: p.pos.z });
const light = (w, p) => { gadget(w, 'match', { who: p, at: chest(p) }); return w.embers.at(-1); };
const loose = (w, type, part, pos) => { const t = w.add(type, pos); w.run(0.3); w.shoot(t, part); w.run(0.1); assert.equal(w.animals.length, 1); return w.animals[0]; };

test('a hot shell on a coat goes where the coat goes, and burns whoever finds no water', () => {
  const w = lab(), p = who(w, -8, 0); p.goTo(at(9, 0, 0)); w.run(1); const from = { ...p.pos }, f = light(w, p); let far = 0, low = 9;
  for (let i = 0; i < 40 && f.left > 0 && !p.dead; i++) { w.run(0.1); far = Math.max(far, flat(f.at, p.pos)); low = Math.min(low, f.at.y - p.pos.y); }
  assert.ok(flat(p.pos, from) > 4, `moved ${flat(p.pos, from)}`); assert.ok(far < 0.45, `the flame was ${far} m away`); assert.ok(low > 0.9, `the flame sank to ${low}`); w.run(3); assert.equal(p.dead?.how, 'burned'); assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /clothes caught fire/); assert.equal(w.embers.length, 0);
});
test('someone on fire sets light to what they run past', () => { const w = lab(), p = who(w, -2, 0), c = w.add('long_curtains', at(-4.5, 0, 0.75)); p.goTo(at(6, 0, 0)); w.run(0.2); light(w, p); w.run(9); assert.ok(p.pos.x < -5, `ran to ${p.pos.x}`); assert.ok(kinds(w).includes('ignite'), kinds(w).join(' ')); assert.ok(mine(w, w.events.find(e => e.kind === 'ignite'))); assert.ok(c.burning || c.burned || c.gone); });
test('water, falling snow, a sprinkler and a frost shell put a burning coat out', () => {
  const out = (w, p, why) => { assert.ok(kinds(w).includes('doused'), `${why}: ${kinds(w).join(' ')}`); assert.ok(!p.dead, why); assert.ok(w.events.filter(e => e.kind === 'doused').every(e => mine(w, e)), why); };
  { const w = lab({ outdoors: true, weather: 'snow' }), p = who(w, 0, 0); light(w, p); w.run(9); out(w, p, 'snow'); }
  { const w = lab({ outdoors: true, weather: 'clear' }), p = who(w, 0, 0); light(w, p); w.run(9); assert.equal(p.dead?.how, 'burned', 'a clear night puts nothing out'); }
  { const w = lab(), t = w.add('hot_tub', at(0, 0, 0)), p = who(w, 3, 0); assert.ok(doing(w, p, t, 'bathe')); light(w, p); w.run(6); out(w, p, 'bath'); }
  { const w = lab(), s = w.add('sprinkler', at(0, 8, 0)), p = who(w, 0, 0); light(w, p); w.run(0.3); w.shoot(s, 'head'); w.run(8); out(w, p, 'sprinkler'); }
  { const w = lab(), p = who(w, 0, 0); light(w, p); w.run(0.5); gadget(w, 'frost', { who: p, at: chest(p) }); w.run(8); out(w, p, 'frost'); }
  { const w = lab(), p = who(w, 0, 0); w.pour('water', 8, at(0, 0, 0), 15, null); light(w, p); p.knock(6, null); w.run(6); out(w, p, 'lying in a puddle'); }
});
test('a hot shell caught in a lead trails behind the animal, which bolts and comes to no harm', () => {
  for (const [kind, type, part] of [['dog', 'dog_kennel', 'lead clip'], ['horses', 'sleigh', 'harness']]) {
    const w = lab({ outdoors: true, min: { x: -40, y: 0, z: -40 }, max: { x: 40, y: 9, z: 40 } }), a = loose(w, type, part, at(0, 0, 0)); w.run(3); const from = { ...a.pos }; gadget(w, 'match', { animal: kind, beast: a, at: at(a.pos.x + 1, 0, a.pos.z) }); const f = w.embers.at(-1); assert.ok(a.bolt > 0, `${kind} did not bolt`); let far = 0; for (let i = 0; i < 30; i++) { w.run(0.1); far = Math.max(far, flat(f.at, a.pos)); }
    assert.ok(flat(a.pos, from) > 3, `${kind} moved ${flat(a.pos, from)}`); assert.ok(far < 3, `${kind} left the flame ${far} m behind`); w.run(4); assert.ok(w.animals.includes(a)); assert.equal(w.embers.length, 0); assert.ok(kinds(w).includes('trails'));
  }
});
test('a hot shell on a thing that moves moves with it', () => { const w = lab(), t = w.add('laundry_cart', at(-6, 0, 0)); w.run(0.3); gadget(w, 'match', { thing: t, at: { x: t.pos.x, y: t.pos.y + t.half.y, z: t.pos.z } }); const f = w.embers.at(-1); w.roll(t); w.push(t, at(1, 0, 0), 3, null); w.run(1.5); assert.ok(t.pos.x > -3, `cart at ${t.pos.x}`); assert.ok(flat(f.at, t.pos) < 0.3, `flame ${flat(f.at, t.pos)} m off`); });
test('a hot shell on what hangs comes down with it', () => { const w = lab(), c = w.add('chandelier', at(0, 6, 0)); gadget(w, 'match', { thing: c, at: { ...c.pos } }); const f = w.embers.at(-1); w.run(0.3); w.shoot(c, 'chain'); w.run(1.6); assert.ok(c.pos.y < 3); assert.ok(Math.abs(f.at.y - c.pos.y) < 0.6, `flame at ${f.at.y}, chandelier at ${c.pos.y}`); });

test('a hat comes off without hurting anyone, once, and leaves a hole', () => {
  const w = lab(), p = who(w, 0, 0, { role: 'chef' }); w.shootPerson(p, 'hat'); w.run(1); assert.ok(!p.dead && p.down <= 0); assert.ok(p.hatless); assert.equal(kinds(w).filter(k => k === 'hat_off').length, 1); assert.ok(kinds(w).includes('startled')); w.shootPerson(p, 'hat'); assert.equal(kinds(w).filter(k => k === 'hat_off').length, 1); assert.ok(!p.dead);
  const v = who(w, 3, 0); v.die('crushed', w.events.find(e => e.kind === 'hat_off')); const r = inspect(w, v); assert.ok(r.evidence.some(e => /hat/.test(e.text) && e.points > 0), JSON.stringify(r.evidence)); assert.ok(!r.evidence.some(e => /was hit by a rifle bullet/.test(e.text))); assert.match(r.story.join(' '), /hat/);
});
test('an air shell takes a hat off too', () => { const w = lab(), p = who(w, 0.5, 0, { role: 'chef' }); gadget(w, 'gust', { at: at(0, 1.6, 0), dir: at(1, 0, 0) }); assert.ok(p.hatless); assert.ok(mine(w, w.events.find(e => e.kind === 'hat_off'))); });
test('a hole in a skirt is a tear and a fright, not a wound', () => { const w = lab(), p = who(w, 0, 0); w.shootPerson(p, 'hem'); w.run(1); assert.ok(!p.dead && p.down <= 0); assert.ok(kinds(w).includes('hem_torn') && kinds(w).includes('startled')); });
test('whatever is in the hand is dropped when it is hit, and nobody dies of it', () => {
  for (const what of HELD) { const w = lab(), p = who(w, 0, 0); w.shootPerson(p, what); const e = w.events.find(e => e.kind === 'dropped'); assert.equal(e?.what, what); assert.ok(mine(w, e)); w.run(1); assert.ok(!p.dead, what); const v = who(w, 5, 0); v.die('crushed', e); const r = inspect(w, v); assert.ok(!r.evidence.some(x => /was hit by a rifle bullet/.test(x.text)), what); w.physics.free(); }
});
test('a guard who has lost his pistol does not fire it', () => { const w = lab(), g = who(w, 0, 0, { role: 'guard', traits: { jumpy: 1 } }); w.emit('shot', { at: at(1, 0.5, 0), part: 'wall', dir: at(0, 0, -1) }); w.run(1); assert.ok(g.drawn); w.emit('shot', { at: at(1, 0.5, 0), part: 'wall', dir: at(0, 0, -1) }); w.run(0.2); assert.ok(g.fired); w.shootPerson(g, 'pistol'); w.run(1.5); assert.ok(!kinds(w).includes('guard_fires')); });

const top = t => t.pos.y + t.half.y, table = () => { const w = lab(), t = w.add('banquet_table', at(0, 0, 0)), on = [at(-1.6, 0, 0), at(0, 0, 0.2), at(1.5, 0, -0.2)].map((p, i) => w.add(['dinner_plate', 'wine_glass', 'wedding_cake'][i], { ...p, y: top(t) })); w.run(0.4); return { w, t, on }; };
test('a winch on a tablecloth takes the cloth and what stands on it, and leaves the table', () => {
  const { w, t, on } = table(), post = w.add('fireplace', at(9, 0, 0)), was = { ...t.pos }; gadget(w, 'winch', { thing: t, part: 'cloth', at: at(2.2, 0.7, 0), to: { thing: post, part: 'mantel', at: { ...post.pos } } }); w.run(3);
  assert.ok(flat(t.pos, was) < 0.4, `the table moved ${flat(t.pos, was)}`); assert.ok(t.parts.cloth.broken); for (const o of on) assert.ok(o.gone || Object.values(o.parts).some(p => p.broken) || o.pos.y < was.y + 0.2, `${o.type} still stands at ${o.pos.y}`); const e = w.events.find(e => e.kind === 'pulled_off'); assert.equal(e?.part, 'cloth'); assert.ok(mine(w, e)); for (const c of w.events.filter(e => e.kind === 'crash')) assert.ok(mine(w, c));
});
test('the same from the other end, and by any other part the whole table still comes', () => {
  { const { w, t } = table(), post = w.add('fireplace', at(9, 0, 0)), was = { ...t.pos }; gadget(w, 'winch', { thing: post, part: 'mantel', at: { ...post.pos }, to: { thing: t, part: 'cloth', at: at(2.2, 0.7, 0) } }); w.run(2); assert.ok(t.parts.cloth.broken); assert.ok(flat(t.pos, was) < 0.4); }
  { const { w, t } = table(), post = w.add('fireplace', at(9, 0, 0)); gadget(w, 'winch', { thing: t, part: 'leg', at: at(2.2, 0.4, 0), to: { thing: post, part: 'mantel', at: { ...post.pos } } }); w.run(2); assert.ok(t.pos.x > 2); assert.ok(!t.parts.cloth.broken); }
});
test('pulling the carpet away floors whoever stands on it and crushes nobody', () => { const w = lab(), c = w.add('red_carpet', at(0, 0, 0)), post = w.add('fireplace', at(0, 0, 11)), p = who(w, 0.3, 1), q = who(w, 0.2, 6); w.run(0.3); gadget(w, 'winch', { thing: c, part: 'pile', at: at(0, 0.03, 4), to: { thing: post, part: 'mantel', at: { ...post.pos } } }); w.run(0.3); assert.ok(p.down > 0, 'still standing'); w.run(3); assert.ok(!p.dead && !q.dead); assert.ok(mine(w, w.events.find(e => e.kind === 'dragged'))); });
test('a curtain comes down on people and kills nobody', () => { const w = lab(), c = w.add('long_curtains', at(0, 4, 0)), post = w.add('fireplace', at(9, 0, 0)), p = who(w, 3, 0); gadget(w, 'winch', { thing: c, part: 'cloth', at: { ...c.pos }, to: { thing: post, part: 'mantel', at: { ...post.pos } } }); w.run(4); assert.ok(!c.fixed); assert.ok(!p.dead); });
test('a line on a person has them off their feet, and drowns a bather', () => {
  const w = lab(), post = w.add('fireplace', at(9, 0, 0)), p = who(w, 0, 0); gadget(w, 'winch', { who: p, at: chest(p), to: { thing: post, part: 'mantel', at: { ...post.pos } } }); w.run(0.2); assert.ok(p.down > 0); assert.ok(kinds(w).includes('hooked')); assert.ok(!kinds(w).includes('strung'));
  const v = lab(), t = v.add('hot_tub', at(0, 0, 0)), q = who(v, 3, 0); assert.ok(doing(v, q, t, 'bathe')); gadget(v, 'winch', { who: q, at: chest(q), to: { wall: true, at: at(9, 1, 0) } }); v.run(6); assert.equal(q.dead?.how, 'drowned'); assert.match(story(v, q), /by the clothes/);
});
test('a loose thing is still flung at a person', () => { const w = lab(), b = w.add('marble_bust', at(-5, 0, 0)), p = who(w, 3, 0); w.run(0.3); gadget(w, 'winch', { who: p, at: chest(p), to: { thing: b, part: Object.keys(b.parts)[0], at: { ...b.pos } } }); w.run(2); assert.ok(b.pos.x > -3); assert.ok(!kinds(w).includes('hooked')); });
test('a tripwire between two walls works, and one nobody could trip over is refused', () => {
  const w = lab(), wall = (x, y, z) => ({ wall: true, at: at(x, y, z) }), p = who(w, -4, 0); gadget(w, 'winch', { ...wall(0, 0.4, -4), to: wall(0, 0.4, 4) }); p.goTo(at(5, 0, 0)); w.run(6); assert.ok(kinds(w).includes('trips'));
  const high = fire(w, 'winch', { ...wall(0, 3, -4), to: wall(0, 3, 4) }); assert.equal(high.ok, false); assert.match(high.why, /high/); const t = w.add('grand_piano', at(6, 0, 6)), same = fire(w, 'winch', { thing: t, part: 'lid', at: { ...t.pos }, to: { thing: t, part: 'lid', at: { ...t.pos } } }); assert.equal(same.ok, false); assert.equal(fire(w, 'winch', { at: at(0, 0, 0), to: { at: at(1, 0, 0) } }).ok, false);
});
