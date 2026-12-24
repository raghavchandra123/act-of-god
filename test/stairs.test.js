import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from '../src/sim/inspector.js';
import { at, lab, who, hotel, story } from './bench.js';

const climb = (w, above, { run = false, down = false, ...o } = {}) => { const p = who(w, down ? -10 : 0, -6, { y: down ? 5 : 0, ...o }); p.goTo(down ? at(0, 0, -3) : at(-10, 5, -6), { run }); for (let i = 0; i < 400 && !(p.onStairs && (down ? p.pos.y < above : p.pos.y > above)); i++) w.run(0.05); assert.ok(p.onStairs, 'never reached the stairs'); return p; };
const settle = (w, p) => { for (let i = 0; i < 60 && p.tumbling; i++) w.run(0.1); return p; };
const hallOf = w => w.rooms.get('hall');

test('break-heel: a snapped heel sends them down the stairs and leaves them lying there, but one bullet is not enough to kill', () => {
  for (const above of [0.6, 1.6, 2.6, 3.6, 4.6]) { const w = hotel(), p = climb(w, above); w.shootPerson(p, 'heel'); settle(w, p); assert.ok(!p.dead, `died from ${above} m`); assert.ok(p.down > (above < 1 ? 2 : 8), `back up after ${p.down}`); assert.equal(p.room.id, 'hall'); assert.ok(p.pos.y < 0.01 && !p.onStairs); w.run(20); assert.ok(p.able, 'they get up again'); w.physics.free(); }
});
test('break-heel: with something else going wrong as well, the stairs kill', () => {
  const extra = {
    'running from the top': [3.8, { run: true }], 'drunk, from the top': [3.8, {}, (w, p) => { p.drunk = 0.8; }], 'a statue at the bottom, from the top': [3.8, {}, w => w.add('plinth', at(-3.2, 0, -4.3), { room: 'hall' })],
    'broken glass at the bottom, running': [1.5, { run: true }, w => { const m = w.add('mirror', at(-3.2, 0.1, -4.7), { room: 'hall' }); w.shoot(m, 'glass'); }], 'in the dark, from the top': [3.8, {}, w => { hallOf(w).darkBy = w.emit('dark', { room: hallOf(w) }); }]
  };
  for (const [name, [above, o, set]] of Object.entries(extra)) { const w = hotel(), p = climb(w, above, o); set?.(w, p); w.shootPerson(p, 'heel'); settle(w, p); assert.equal(p.dead?.how, 'fell', name); assert.match(story(w, p), /heel/, name); w.physics.free(); }
});
test('being blown over at the top of the stairs is two things going wrong', () => { const w = hotel(), p = climb(w, 3.8); p.trip(w.emit('blown_over', { at: p.pos, who: p, cause: w.emit('gadget', { gadget: 'gust', at: p.pos }) })); settle(w, p); assert.equal(p.dead?.how, 'fell'); });
test('someone lying at the foot of the stairs can still be finished off, and it all counts', () => {
  const w = hotel(), c = w.add('chandelier', at(-2.75, 5, -4.2), { room: 'hall' }), p = climb(w, 2); w.shootPerson(p, 'heel'); settle(w, p); assert.ok(!p.dead); w.shoot(c, 'chain'); w.run(3); assert.equal(p.dead?.how, 'crushed'); const v = inspect(w, p, []); assert.ok(v.links >= 2, v.story.join(' ')); assert.match(v.story.join(' '), /heel/);
});
test('a bullet that touches a person leaves something for the inspector to find', () => {
  const marks = zone => { const w = lab(), p = who(w, 0, 0); w.shootPerson(p, zone); p.die('fell', w.events.at(-1)); return inspect(w, p, []).evidence.filter(e => /heel|hand/i.test(e.text)); };
  for (const zone of ['heel', 'hand']) { const m = marks(zone); assert.equal(m.length, 1, zone); assert.ok(m[0].points >= 15, `${zone} ${m[0].points}`); assert.match(m[0].text, new RegExp(zone)); }
});
