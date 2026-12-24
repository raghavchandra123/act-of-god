import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { buildWorld, makeContract } from '../src/sim/contract.js';
import { inspect } from '../src/sim/inspector.js';
import { jittery, panics, provoked } from '../src/sim/panic.js';
import { facts } from '../src/play/short.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), at = (x, z, y = 0) => ({ x, y, z }), NORTH = { x: 0, y: 0, z: -1 };
const lab = () => { const w = new World({ seed: 5 }); w.addRoom({ id: 'hall', min: { x: -14, y: 0, z: -10 }, max: { x: 14, y: 5, z: 0 } }); return w; };
const who = (w, x, z, opts = {}) => { const p = new Person(w, { name: 'Guest', role: 'guest', traits: { curious: 0, nervous: 0.3 }, ...opts, at: at(x, z, opts.y ?? 0) }); p.wander = false; w.people.push(p); return p; };
const guard = (w, x, z, jumpy = 0.9, more = {}) => who(w, x, z, { name: 'Bob Drax', role: 'guard', traits: { curious: 0.5, nervous: 0.2, jumpy }, ...more });
const graze = (w, spot) => w.emit('shot', { at: spot, part: 'wall', dir: NORTH, loud: 0.45 }), fired = (w, p) => w.events.filter(e => e.kind === 'guard_fires' && (!p || e.who === p));
const wake = (w, g, spot = { x: g.pos.x, y: 1, z: g.pos.z + 1 }) => { graze(w, spot); w.run(1); assert.ok(g.drawn, 'he has drawn'); assert.equal(fired(w).length, 0); };

test('the first bullet beside a nervous guard makes him draw and hold the gun on the spot, but not fire', () => {
  const w = lab(), g = guard(w, 0, -4), v = who(w, 6, -7), spot = at(1, -4.5, 0.4); w.run(0.3); assert.equal(panics(w, { at: spot, dir: NORTH }), null); graze(w, spot); w.run(1); assert.ok(g.drawn); assert.equal(g.reaction?.kind, 'aim'); assert.ok(Math.abs(Math.sin(g.yaw - Math.atan2(1, -0.5))) < 0.02); assert.ok(w.events.some(e => e.kind === 'draws' && e.who === g));
  const was = { ...g.pos }; w.run(12); assert.ok(g.drawn && g.reaction?.kind === 'aim' && flat(was, g.pos) < 0.05); w.run(4); assert.ok(!g.drawn); assert.notEqual(g.reaction?.kind, 'aim'); assert.equal(fired(w).length, 0); assert.ok(!v.dead && jittery(g), 'he can be startled again');
});
test('the second bullet makes him fire at the new spot within a second, and whoever stands behind it dies', () => {
  const w = lab(), g = guard(w, 0, -4), v = who(w, 6, -7, { target: true }); w.run(0.3); wake(w, g); const time = w.time; graze(w, at(1, -4.5, 0.4)); w.run(2);
  assert.equal(fired(w, g).length, 1); assert.ok(fired(w, g)[0].time - time < 1); assert.equal(v.dead?.how, 'shot by a guard'); assert.ok(!g.drawn && !jittery(g)); const told = inspect(w, v).evidence.map(e => e.text); assert.ok(told.includes('Bob Drax has some explaining to do.'));
});
test('the forecast draws the line he fires along, and the shot goes there', () => {
  for (const [x, z] of [[1, -4], [-1.5, -5], [0.5, -2.4], [-0.6, -6]]) {
    const w = lab(), g = guard(w, 0, -4), spot = at(x, z, 0.5); w.run(0.3); wake(w, g); const f = panics(w, { at: spot, dir: NORTH }); assert.ok(f.guard === g); assert.equal(f.hits, null); graze(w, spot); w.run(2); const flew = fired(w, g)[0].flew; assert.ok(flat(flew.from, f.from) < 0.05 && flat(flew.to, f.to) < 0.05, `${JSON.stringify(flew.to)} ${JSON.stringify(f.to)}`);
  }
  { const w = lab(), c = w.add('leather_armchair', at(0, -4)), g = guard(w, 0, -2.6); w.run(0.2); g.goUse(c, 'sit'); w.run(4); assert.equal(g.using?.verb, 'sit'); wake(w, g); assert.ok(!g.using, 'he gets up'); }
  const w = lab(), g = guard(w, 0, -4), v = who(w, -5, -3.8); w.run(0.3); wake(w, g); const f = panics(w, { at: at(-1, -4, 1), dir: NORTH }); assert.ok(f.hits === v && f.guard === g); assert.ok(flat(f.to, v.pos) < 0.01); assert.ok(!panics(w, { at: at(1, -4, 1), dir: NORTH }).hits);
});
test('what one bullet sets off counts as one bang, however often it crashes', () => {
  const w = lab(), g = guard(w, 0, -4); w.run(0.3); const shot = graze(w, at(1, -4, 1)); w.run(1); assert.ok(g.drawn); w.emit('crash', { at: at(1, -4), loud: 1.5, cause: shot }); w.run(2); assert.equal(fired(w).length, 0); w.emit('crash', { at: at(1, -4), loud: 1.5 }); w.run(2); assert.equal(fired(w).length, 0, 'a crash that is nobody\'s doing'); w.emit('crash', { at: at(1, -4), loud: 1.5, cause: graze(w, at(-9, -9, 1)) }); w.run(2); assert.equal(fired(w, g).length, 1);
});
test('a calm guard, a far bullet, another room, no pistol, or a guard who has fired already: nobody draws', () => {
  const quiet = (g, spot, prep = () => {}) => { const w = lab(); w.addRoom({ id: 'bar', min: { x: 14, y: 0, z: -10 }, max: { x: 24, y: 5, z: 0 } }); const p = g(w); prep(w, p); w.run(0.3); const n = fired(w).length; graze(w, spot); w.run(1); assert.ok(!p.drawn); assert.ok(!panics(w, { at: spot, dir: NORTH })); graze(w, spot); w.run(2); assert.equal(fired(w).length, n); };
  quiet(w => guard(w, 0, -4, 0.42), at(1, -4, 1)); quiet(w => guard(w, 0, -4), at(4, -4, 1)); quiet(w => guard(w, 13.5, -4), at(14.6, -4, 1)); quiet(w => guard(w, 0, -4), at(1, -4, 1), (w, p) => { wake(w, p); graze(w, at(-1, -4, 1)); w.run(3); assert.equal(fired(w, p).length, 1); assert.ok(!jittery(p)); }); quiet(w => guard(w, 0, -4), at(1, -4, 1), (w, p) => { p.disarmed = w.time; });
});
test('a shot at his pistol while he holds it takes it out of his hand', () => {
  const w = lab(), g = guard(w, 0, -4); w.run(0.3); wake(w, g); w.shootPerson(g, 'pistol'); w.run(0.5); assert.ok(!g.drawn); graze(w, at(1, -4, 1)); w.run(2); assert.equal(fired(w).length, 0);
});
test('only the nearest nervous guard answers, and one guard\'s shot does not set off the next', () => {
  const w = lab(), g = guard(w, 0, -4), far = guard(w, 0.6, -2.2, 0.95, { name: 'Cy Moss' }); w.run(0.3); g.goTo(at(-8, -4)); w.run(0.5); const spot = { ...g.pos, x: g.pos.x + 0.8, y: 1 }, was = { ...g.pos }; graze(w, spot); w.run(1); assert.ok(g.drawn && !far.drawn); assert.ok(flat(was, g.pos) < 0.15, `${flat(was, g.pos)}`); assert.ok(provoked(w, { kind: 'shot', at: spot, dir: NORTH }) === g); graze(w, spot); w.run(5); assert.equal(fired(w, g).length, 1); assert.equal(fired(w, far).length, 0);
});
test('a thing that goes off works like a bullet, from further away, foretold as well', () => {
  const w = lab(), b = w.add('balloon_arch', at(0, -8)), g = guard(w, 0, -3), v = who(w, 0, -6); w.run(0.3); wake(w, g); const part = Object.keys(b.parts).find(p => panics(w, { thing: b, part: p, at: b.pos, dir: NORTH })); assert.ok(part); const f = panics(w, { thing: b, part, at: b.pos, dir: NORTH }); assert.ok(f.guard === g && f.hits === v); w.shoot(b, part, NORTH); w.run(2); assert.equal(v.dead?.how, 'shot by a guard');
});
test('an event that has not happened yet can be asked about, and asking changes nothing', () => {
  const w = lab(), g = guard(w, 0, -4), room = g.room; w.run(0.3); const bang = { kind: 'launch', loud: 1.5, at: at(6, -4, 1), room, thing: null }; assert.equal(provoked(w, bang), null); wake(w, g); const n = w.events.length; assert.ok(provoked(w, bang) === g); assert.equal(provoked(w, { ...bang, kind: 'ping', loud: 0.5 }), null); assert.ok(jittery(g) && g.drawn); assert.equal(w.events.length, n);
});
test('a nervous guard gives himself away: he keeps looking over his shoulder, a calm one does not', () => {
  const looks = jumpy => { const w = lab(), g = guard(w, 0, -4, jumpy); let n = 0, was = null; for (let i = 0; i < 300; i++) { w.run(0.1); if (g.glance && g.glance !== was) n++; was = g.glance; } return n; }; const n = looks(0.9); assert.ok(n >= 5 && n <= 15, `${n} looks in 30 s`); assert.equal(looks(0.3), 0);
});
test('a bodyguard is never the nervous one, and the briefing does not say so', () => {
  let n = 0; for (let seed = 1; n < 6; seed++) { const c = makeContract(seed * 7919, { level: 1 }); if (!c.evening.escort) continue; n++; const { staff } = buildWorld(c); assert.ok(!jittery(staff.find(s => s.name === c.evening.escort.name)), `seed ${seed}`); assert.ok(!c.brief.company.some(l => /tired|nervous/i.test(l)), `seed ${seed} ${c.brief.company.at(-1)}`); assert.ok(!facts(c).company.at(-1).mark, `seed ${seed} has a mark`); }
});
