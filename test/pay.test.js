import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from '../src/sim/inspector.js';
import { at, lab, who } from './bench.js';

const thing = id => ({ id, type: 'chandelier', parts: { cord: { material: 'rope' } } });
const claim = (links, { shots = 1, how = 'crushed' } = {}) => {
  let id = 0, cause = null; const add = o => (cause = { id: id++, loud: 0, cause, ...o }), events = [add({ kind: 'shot', thing: thing(1), part: 'cord' })]; for (let k = 1; k <= links; k++) events.push(add({ kind: 'fall', thing: thing(k) })); for (let k = 1; k < shots; k++) events.push({ id: id++, kind: 'shot', thing: thing(1), part: 'cord', loud: 0, cause: null });
  const event = add({ kind: 'death' }), victim = { name: 'V', dead: { how, event, found: true, witnesses: [] } }, back = e => { const o = []; for (let x = e; x; x = x.cause) o.unshift(x); return o; }; return inspect({ events: [...events, event], things: new Map(), people: [victim], chain: back, web: back }, victim, []);
};
test('murder pays nothing', () => { for (const v of [claim(1, { how: 'shot' }), claim(4, { shots: 40 })]) { assert.equal(v.verdict, 'murder'); assert.equal(v.pay, 0); } });
test('one cause is pocket money and chains are the living', () => { const pay = [1, 2, 3, 4].map(n => claim(n).pay); assert.ok(pay[0] >= 800 && pay[0] <= 1000, `${pay}`); assert.ok(pay[1] >= pay[0] * 2.5, `${pay}`); assert.ok(pay[2] >= pay[0] * 5, `${pay}`); assert.ok(pay[2] >= 4500 && pay[2] <= 5500 && pay[3] >= 7000 && pay[3] <= 8500, `${pay}`); });

const scene = () => { const w = lab(), chain = w.add('chandelier', at(0, 5, 0)), [a, b, v] = [['Ann', 6, 6], ['Bea', 7, 6], ['Vic', 0, 0]].map(([name, x, z]) => who(w, x, z, { name })), shot = w.emit('shot', { at: at(6, 1, 6) }), row = w.emit('argument', { at: a.pos, who: a, with: b, loud: 0.7, cause: shot }); return { w, chain, a, b, v, row }; }, blame = (w, v) => inspect(w, v, []).evidence.filter(e => /explaining/.test(e.text)).length;
test('a quarrel is blamed only for what it did, not for what somebody came to look at', () => {
  { const { w, chain, v, row } = scene(); v.bring(w.emit('investigates', { at: v.pos, who: v, cause: row }), v.room); w.run(3); w.shoot(chain, 'chain'); w.run(3); assert.equal(v.dead?.how, 'crushed'); assert.ok(w.web(v.dead.event).includes(row)); assert.equal(blame(w, v), 0); }
  { const { w, a, b, row } = scene(); b.die('fell', w.emit('shove', { at: b.pos, who: a, with: b, cause: row })); assert.equal(blame(w, b), 1); }
});
test('a death by somebody else\'s hand is framed, and still an accident to everything that counts', () => {
  for (const [kind, how] of [['stabs', 'stabbed'], ['clubs', 'cracked their head'], ['shove', 'fell'], ['guard_fires', 'shot by a guard'], ['wild_shot', 'shot by another guest'], [null, 'shot in a duel']]) { const { w, a, b, row } = scene(), thing = w.add('carving_station', at(9, 0, 9)); b.die(how, kind ? w.emit(kind, { at: b.pos, who: a, with: b, thing, part: 'knife', cause: row }) : row); const r = inspect(w, b, []); assert.equal(r.framed, 'Ann', how); assert.equal(r.verdict, 'accident', how); assert.equal(blame(w, b), 1); assert.ok(r.pay > 800); }
  { const { w, chain, v, row } = scene(); v.bring(w.emit('investigates', { at: v.pos, who: v, cause: row }), v.room); w.run(3); w.shoot(chain, 'chain'); w.run(3); assert.equal(v.dead?.how, 'crushed'); assert.equal(inspect(w, v, []).framed, null, 'a chandelier'); }
  { const { w, a, b, row } = scene(); a.die('fell', w.emit('shove', { at: b.pos, who: a, with: b, cause: row })); assert.equal(inspect(w, a, []).framed, null, 'their own doing'); }
});
test('a death with one cause is not called the only thing that went wrong when something else broke too', () => {
  const w = lab(), chain = w.add('chandelier', at(0, 5, 0)), vase = w.add('mirror', at(9, 2, 9)), v = who(w, 0, 0, { name: 'Vic' }); w.run(0.2); w.shoot(vase, Object.keys(vase.parts)[0]); w.run(1); w.shoot(chain, 'chain'); w.run(3); assert.equal(v.dead?.how, 'crushed'); const r = inspect(w, v, []), said = r.evidence.map(e => e.text); assert.equal(r.links, 1); assert.ok(said.includes('Only one thing led to the death, and it happened next to the policyholder.'), said.join(' | ')); assert.ok(!said.some(t => /all night/.test(t)));
});
test('something sent to a guest is found only if one of them lives to show it', () => { for (const dead of [true, false]) { const { w, v, b } = scene(); w.emit('gadget', { gadget: 'page', who: b }); if (dead) b.die('fell', null); v.die('fell', null); assert.equal(inspect(w, v, []).evidence.some(e => /front desk/.test(e.text)), !dead); } });
test('a letter is part of the quarrel it starts, not a link of its own', () => { const links = letter => { const { w, a, b } = scene(), shot = w.emit('gadget', { gadget: 'page', at: at(0, 0, 0) }), sent = letter ? w.emit('letter', { at: a.pos, who: a, cause: shot }) : shot, row = w.emit('argument', { at: a.pos, who: a, with: b, cause: sent }); b.die('fell', w.emit('shove', { at: b.pos, who: a, with: b, cause: row })); const v = inspect(w, b, []); if (letter) assert.match(v.story.join(' '), /Ann had been sent a letter/); return v.links; }; assert.equal(links(true), links(false)); });
