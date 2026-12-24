import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from '../src/sim/lure.js';
import { warn } from '../src/sim/mess.js';
import { steps } from '../src/sim/nav.js';
import { at, lab as room, who, hotel as house, gadget, kinds, story } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), count = (w, kind) => w.events.filter(e => e.kind === kind).length, face = (p, to) => { p.yaw = Math.atan2(to.x - p.pos.x, to.z - p.pos.z); return p; };
const lamp = (w, x, y, z) => { w.add('chandelier', at(x, y, z)); w.run(0.1); return w; }, lab = () => lamp(room(), 0, 7, 11), hotel = () => lamp(house(), 3.5, 8, -11);
const cleaner = (w, x, z, to, o = {}) => face(who(w, x, z, { role: 'cleaner', name: 'Mei Ashdown', ...o }), to), oil = (w, x, z, y = 0) => { gadget(w, 'slick', { thing: null, part: null, at: at(x, y + 0.05, z), dir: at(0, -1, 0) }); return w.puddles.at(-1); };
const lies = (w, q, s) => { for (let i = 0; i < s * 10 && w.puddles.includes(q); i++) w.run(0.1); return w.puddles.includes(q); }, fell = (w, p, q) => { const e = w.emit('slipped', { at: { ...p.pos }, who: p, on: 'oil', loud: 0.1, cause: q.cause }); p.knock(3, e); return e; };

test('cleaners: whoever sees a mess comes and wipes it, whoever has their back to it does not', () => {
  for (const [to, stays] of [[at(6, 0, 0), false], [at(-14, 0, 0), true]]) { const w = lab(), c = cleaner(w, -5, 0, to), q = oil(w, 5, 0); assert.equal(lies(w, q, 60), stays, `facing ${to.x}`); if (stays) { assert.ok(flat(c.pos, at(-5, 0, 0)) < 0.1, 'stays where they are'); face(c, at(6, 0, 0)); assert.ok(!lies(w, q, 60), 'until they turn round, however late'); } w.physics.free(); }
});
test('cleaners: a wall hides a mess, a window does not', () => {
  { const w = hotel(), c = cleaner(w, -9, -5, at(3, 0, -5)); w.run(0.2); const q = oil(w, 3, -5); assert.ok(lies(w, q, 60), 'from the dining room'); assert.ok(flat(c.pos, at(-9, 0, -5)) < 0.1); w.physics.free(); }
  { const w = hotel(); cleaner(w, 3, 4, at(3, 0, -5)); w.run(0.2); assert.ok(!lies(w, oil(w, 3, -5), 60), 'from the terrace'); w.physics.free(); }
});
test('cleaners: nobody sees from below what lies on the floor above', () => {
  const w = hotel(), c = cleaner(w, -3.2, -3, at(-3.2, 0, -12)); w.run(0.2); const q = oil(w, -3.6, -11.6, 5); assert.ok(lies(w, q, 150), 'oil on the landing outlasts any hurry'); assert.ok(flat(c.pos, at(-3.2, 0, -3)) < 0.1); w.physics.free();
});
test('cleaners: darkness hides a mess further off', () => { const w = room(); cleaner(w, -5, 0, at(6, 0, 0)); const q = oil(w, 5, 0); assert.ok(lies(w, q, 40)); w.physics.free(); });

test('cleaners: a guest who has seen it says so when they next pass a cleaner, and not before', () => {
  const w = hotel(), c = cleaner(w, -9, -5, at(-17, 0, -5)), g = face(who(w, 0, -5), at(3, 0, -5)); w.run(0.2); const q = oil(w, 3, -5); assert.ok(lies(w, q, 60)); assert.equal(count(w, 'tells'), 0); assert.ok(flat(g.pos, at(0, 0, -5)) < 0.1, 'a guest does not go looking for one');
  g.goTo(at(-8, 0, -4.4)); assert.ok(!lies(w, q, 60)); const e = w.events.find(e => e.kind === 'tells'); assert.ok(e.who === g && e.with === c); assert.equal(count(w, 'tells'), 1, 'once'); w.physics.free();
});
test('cleaners: a guest who has seen nothing has nothing to say', () => { const w = hotel(); cleaner(w, -9, -5, at(-17, 0, -5)); const g = face(who(w, -12, -5), at(-17, 0, -5)); w.run(0.2); const q = oil(w, 3, -5); g.goTo(at(-9.6, 0, -4.6)); assert.ok(lies(w, q, 40)); w.physics.free(); });
test('cleaners: staff who see it go and fetch one, wherever they are by then', () => {
  for (const role of ['engineer', 'guard', 'chef']) { const w = hotel(), c = cleaner(w, -9, -5, at(-17, 0, -5)), s = face(who(w, 6, -5, { role, name: 'Anton Drax' }), at(3, 0, -5)); w.run(0.2); const q = oil(w, 3, -5); w.run(3); assert.ok(s.path.length, `${role} sets off`); c.goTo(at(-16, 0, -9)); assert.ok(!lies(w, q, 90), role); const e = w.events.find(e => e.kind === 'tells'); assert.ok(e.who === s && e.with === c); w.physics.free(); }
});
test('cleaners: only one of the staff goes, and nobody goes when no cleaner is left', () => {
  { const w = hotel(), a = face(who(w, 6, -5, { role: 'guard' }), at(3, 0, -5)), b = face(who(w, 7, -5, { role: 'engineer' }), at(3, 0, -5)); cleaner(w, -9, -5, at(-17, 0, -5)); w.run(0.2); oil(w, 3, -5); w.run(2); assert.equal([a, b].filter(p => p.path.length).length, 1); w.physics.free(); }
  { const w = hotel(), a = face(who(w, 6, -5, { role: 'guard' }), at(3, 0, -5)); w.run(0.2); const q = oil(w, 3, -5); assert.ok(lies(w, q, 20)); assert.ok(flat(a.pos, at(6, 0, -5)) < 0.1); w.physics.free(); }
});

test('cleaners: whoever slips and gets up again shouts, and the nearest cleaner in earshot comes', () => {
  const w = lab(), near = cleaner(w, -5, 0, at(-14, 0, 0)), far = cleaner(w, -7, 3, at(-14, 0, 3)), g = face(who(w, 3.4, 0), at(14, 0, 0)), q = oil(w, 4, 0); w.run(0.5); fell(w, g, q); w.run(2); assert.equal(count(w, 'shouts'), 0, 'not while they are down'); w.run(2); assert.equal(count(w, 'shouts'), 1);
  assert.ok(near.path.length && !far.path.length); assert.ok(!lies(w, q, 60)); w.physics.free();
});
test('cleaners: out of earshot a shout brings nobody, and the dead do not shout', () => {
  { const w = hotel(), c = cleaner(w, -16, -9, at(-17, 0, -9)), g = face(who(w, 6, -5), at(10, 0, -5)); w.run(0.2); const q = oil(w, 6.4, -5); w.run(0.5); fell(w, g, q); assert.ok(lies(w, q, 40)); assert.equal(count(w, 'shouts'), 1); assert.ok(flat(c.pos, at(-16, 0, -9)) < 0.1); w.physics.free(); }
  { const w = lab(); cleaner(w, -5, 0, at(-14, 0, 0)); const g = who(w, 3.4, 0), q = oil(w, 4, 0); w.run(0.5); g.die('cracked their head', fell(w, g, q)); assert.ok(lies(w, q, 40)); assert.equal(count(w, 'shouts'), 0); w.physics.free(); }
});

test('cleaners: one who is kept from it does not forget it and finishes afterwards', () => {
  for (const [why, stop] of [['knocked down', (w, c) => c.knock(4, w.emit('hurt', { at: c.pos, who: c }))], ['frightened', (w, c) => c.flee(at(5, 0, 0), w.emit('test', { at: at(5, 0, 0) }))]]) {
    const w = lab(), c = cleaner(w, -6, 0, at(6, 0, 0)), q = oil(w, 5, 0); w.run(3); assert.ok(c.path.length); stop(w, c); face(c, at(-14, 0, 0)); w.run(0.5); assert.ok(w.puddles.includes(q)); assert.ok(!lies(w, q, 90), why); w.physics.free();
  }
});
test('cleaners: when a second one takes over, the first can work again later', () => {
  const w = lab(), c = cleaner(w, -3, 0, at(6, 0, 0)), d = cleaner(w, -8, 3, at(6, 0, 0), { name: 'Bram Holt' }), q = oil(w, 5, 0); w.run(1); assert.ok(c.job); c.knock(25, w.emit('hurt', { at: c.pos, who: c })); assert.ok(!lies(w, q, 24), 'the second one'); assert.ok(d.pos.x > 0); w.run(30); assert.equal(c.job?.cause.kind, undefined, 'still holds the old job'); d.knock(90, w.emit('test')); face(c, at(6, 0, 0)); const r = oil(w, c.pos.x + 4, c.pos.z); assert.ok(!lies(w, r, 40)); w.physics.free();
});
test('cleaners: one who has been lured finishes looking first', () => {
  const w = lab(), c = cleaner(w, 0, 0, at(6, 0, 0), { traits: { curious: 0.6, nervous: 0.2 } }); w.run(0.1); gadget(w, 'whistler', { thing: null, part: null, at: at(-6, 1, 0), dir: at(-1, 0, 0) }); w.run(3); const q = oil(w, 7, 0); w.run(0.6); assert.ok(c.lure, 'not lured'); w.crowd.jobs[0].knows.add(c);
  for (let i = 0; i < 100 && c.lure; i++) { assert.ok(!c.job, 'left before looking'); w.run(0.1); } assert.ok(!lies(w, q, 60)); w.physics.free();
});
test('cleaners: the player can draw them away and do it where nobody looks', () => {
  const w = lab(), c = cleaner(w, 0, 0, at(6, 0, 0), { traits: { curious: 0.6, nervous: 0.2 } }); w.run(0.1); gadget(w, 'whistler', { thing: null, part: null, at: at(-6, 1, 0), dir: at(-1, 0, 0) }); w.run(3); const q = oil(w, 7, 0); assert.ok(lies(w, q, 6), 'their back is turned'); assert.ok(flat(c.pos, at(-6, 0, 0)) < 4); w.physics.free();
});
test('cleaners: broken and toppled things follow the same rule', () => {
  for (const [to, comes] of [[at(6, 0, 0), true], [at(-14, 0, 0), false]]) { const w = lab(), t = w.add('porcelain_vase', at(5, 0, 0)), c = cleaner(w, -5, 0, to); w.run(0.2); w.shoot(t, Object.keys(t.parts)[0], at(1, 0, 0)); face(c, to); w.run(4); assert.equal(flat(c.pos, at(-5, 0, 0)) > 1, comes, kinds(w).slice(-6).join(' ')); w.physics.free(); }
});
test('cleaners: calling and telling have words for the report', () => {
  const w = lab(), c = cleaner(w, 5, 5, at(9, 0, 9)), g = who(w, 0, 0), q = oil(w, 3, 0), s = w.emit('shouts', { at: g.pos, who: g, loud: 0.1, cause: q.cause }), t = w.emit('tells', { at: g.pos, who: g, with: c, loud: 0.1, cause: s }); c.die('electrocuted', t); assert.match(story(w, c), /Ada Quill called for a cleaner\. Ada Quill told Mei Ashdown about the mess\./); w.physics.free();
});
const foot = (w, q) => { w.run(0.6); const v = who(w, -3.2, -4.4, { name: 'Bram Holt' }), s = w.emit('slipped', { at: { x: -3.7, y: 4, z: -9 }, who: v, on: 'oil', loud: 0.1, cause: q.cause }); v.die('fell', w.emit('tumbles', { at: { ...v.pos }, who: v, loud: 0.5, cause: s })); return v; };
test('cleaners: whoever finds somebody who slipped to their death knows what they slipped on, and staff fetch a cleaner', () => {
  { const w = hotel(), g = face(who(w, 3, -3, { role: 'guard', name: 'Ada Quill' }), at(-3.2, 0, -4.4)); cleaner(w, -9, -5, at(-17, 0, -5)); w.run(0.2); const q = oil(w, -3.6, -11.6, 5); foot(w, q); assert.ok(!lies(w, q, 90), 'nobody was fetched'); assert.ok(w.events.some(e => e.kind === 'tells' && e.who === g)); w.physics.free(); }
  { const w = hotel(); cleaner(w, 3, -3, at(-3.2, 0, -4.4)); w.run(0.2); const q = oil(w, -3.6, -11.6, 5); foot(w, q); assert.ok(!lies(w, q, 120), 'a cleaner who finds them'); w.physics.free(); }
  { const w = hotel(); cleaner(w, 3, -3, at(-3.2, 0, -4.4)); w.run(0.2); const q = oil(w, -3.6, -11.6, 5), v = who(w, -3.2, -4.4); v.die('stabbed', w.emit('test')); assert.ok(lies(w, q, 60), 'another death says nothing of oil'); w.physics.free(); }
});
test('cleaners: whoever goes to look at somebody who slipped knows of the mess as well', () => {
  const w = lab(), c = cleaner(w, -4, 0, at(-14, 0, 0)), g = face(who(w, 8, 9, { name: 'Bram Holt' }), at(14, 0, 9)); w.run(0.1); const q = oil(w, 5, 0); w.run(0.5); assert.equal(w.crowd.jobs[0].knows.size, 0); g.minds.add(q); w.run(0.5); assert.ok(w.crowd.jobs[0].knows.has(g)); assert.ok(!w.crowd.jobs[0].knows.has(c)); w.physics.free();
});
const flights = p => p.path.filter(n => n.stairs).map(n => n.link), over = (w, x) => w.links.find(l => l.end && Math.abs(l.at.x - x) < 0.5 && l.a.id === 'hall');
test('cleaners: somebody lying at the foot of the stairs warns everybody who sees them, not only whoever finds them', () => {
  for (const role of ['guard', undefined]) { const w = hotel(), l = over(w, -3.2), people = [2, 4, 6].map(x => face(who(w, x, -4, { role, traits: { nervous: 0.3, curious: 0 } }), at(-3.2, 0, -4.4))), blind = face(who(w, 5, -7, { name: 'Bram Holt', traits: { nervous: 0, curious: 0 } }), at(12, 0, -7)); w.run(0.2); const q = oil(w, -3.6, -11.6, 5); foot(w, q);
    for (let i = 0; i < 300; i++) { w.run(0.1); for (const p of people) assert.ok(!flights(p).includes(l), 'runs up over the oil'); } for (const p of people) { assert.ok(p.minds.has(q), 'not warned'); assert.ok(p.goTo(at(-10, 5, -6))); assert.ok(!flights(p).includes(l), 'goes up over the oil'); } w.physics.free(); }
});
test('cleaners: whoever is already on the way there turns back when they see it', () => {
  const w = hotel(), l = over(w, 10.2), g = face(who(w, 2, -4.6, { role: 'guard', traits: { nervous: 0, curious: 0 } }), at(10.2, 0, -4.9)); w.run(0.2); const q = oil(w, 10.6, -11.6, 5); w.run(0.6); assert.ok(g.goTo(at(16, 5, -6))); assert.ok(flights(g).includes(l)); const v = who(w, 10.2, -4.4), s = w.emit('slipped', { at: { x: 10.7, y: 4, z: -9 }, who: v, on: 'oil', loud: 0, cause: q.cause }); v.die('fell', w.emit('tumbles', { at: { ...v.pos }, who: v, loud: 0, cause: s })); for (let i = 0; i < 200; i++) { w.run(0.1); assert.ok(!g.onStairs, 'went up'); } w.physics.free();
});
test('cleaners: whoever is on their way up turns round on the stairs and comes down again', () => {
  const w = hotel(), l = over(w, 10.2), g = who(w, 10.2, -4, { traits: { nervous: 0, curious: 0 } }); w.run(0.2); const q = oil(w, 10.6, -11.6, 5); w.run(0.6); assert.ok(g.goTo(at(16, 5, -6))); for (let i = 0; i < 100 && g.pos.y < 1; i++) w.run(0.1); assert.ok(g.onStairs && g.pos.y < 2.5, `${g.pos.y}`); warn(w, w.crowd.jobs.find(j => j.cause.puddle === q), g); let top = 0; for (let i = 0; i < 100 && g.onStairs; i++) { w.run(0.1); top = Math.max(top, g.pos.y); } assert.ok(top < 2.8, `${top}`); assert.ok(!g.onStairs && g.room.id === 'hall' && !g.dead, `${g.room?.id} ${g.pos.y}`); w.physics.free();
});
test('cleaners: a mess nobody has fallen on yet stops nobody who merely sees it', () => {
  const w = hotel(), l = over(w, -3.2), g = face(who(w, -10, -8, { traits: { nervous: 0, curious: 0 } }), at(-3.9, 5, -11.6)); g.pos.y = 5; g.room = w.rooms.get('suite_w'); w.run(0.2); const q = oil(w, -3.6, -11.6, 5); w.run(0.8); assert.ok(!g.minds.has(q)); assert.ok(g.goTo(at(3, 0, -5))); assert.ok(flights(g).includes(l)); w.physics.free();
});
test('cleaners: whoever knows of it from somebody who fell, or has to wipe it, walks round it, and whoever merely saw it does not', () => {
  const past = (role, tell) => { const w = lab(), g = face(who(w, -6, 0, { role, name: 'Ada Quill' }), at(-14, 0, 0)), q = oil(w, 0, 0); w.run(0.6); const j = w.crowd.jobs.find(j => j.role === 'cleaner'); tell(w, g, q, j); w.run(0.5); g.leave(); if (g.job) { g.job.who = null; g.job.tried.add(g); g.job = null; } g.careful = w.time + 99; assert.ok(g.goTo(at(6, 0, 0))); let gap = 9; for (let i = 0; i < 900 && g.path.length; i++) { w.step(); gap = Math.min(gap, flat(g.pos, q.at)); } w.physics.free(); return gap > q.r; };
  const found = (w, g, q) => { const v = who(w, -7, 1), s = w.emit('slipped', { at: { ...q.at }, who: v, on: 'oil', loud: 0.1, cause: q.cause }); v.die('cracked their head', s); g.traits.nervous = 0; w.emit('body_found', { at: v.pos, who: g, body: v, loud: 0, cause: v.dead.event }); };
  assert.ok(past('guard', found), 'found somebody'); assert.ok(past('cleaner', (w, g, q, j) => { j.tried.add(g); j.knows.add(who(w, -6, 1, { name: 'Bram Holt' })); }), 'was told'); assert.ok(past('cleaner', (w, g, q, j) => { j.tried.add(g); face(g, at(6, 0, 0)); }), 'a cleaner who sees it'); assert.ok(!past('guard', (w, g) => face(g, at(6, 0, 0))), 'a guard who merely sees it');
});
test('cleaners: a mess on the floor right at the head of a flight is in the way of the stairs too', () => {
  const top = (w) => { const l = w.links.find(l => l.b.id === 'library' && l.end); return { l, q: oil(w, l.end.x, l.end.z - 0.3, 5) }; }, place = (p, id) => { p.room = p.world.rooms.get(id); return p; };
  { const w = hotel(), g = place(who(w, -24, -6, { y: 5, traits: { nervous: 0, curious: 0 } }), 'library'), k = who(w, -24, -6, { name: 'Bram Holt', traits: { nervous: 0, curious: 0 } }), { l, q } = top(w); w.run(0.6); assert.ok(!q.flight); assert.ok(g.goTo(at(-24, 0, -6))); assert.ok(flights(g).includes(l), 'does not know yet'); const j = w.crowd.jobs.find(j => j.cause.puddle === q); for (const p of [g, k]) warn(w, j, p); assert.ok(!flights(g).includes(l), 'goes down through it'); if (k.goTo(at(-24, 5, -6))) assert.ok(!flights(k).includes(l), 'goes up through it'); w.physics.free(); }
  for (const [id, x, y] of [['library', -22, 5], ['kitchen', -24, 0]]) for (let seed = 1; seed <= 3; seed++) { const w = hotel(), c = place(who(w, x, -6, { y, role: 'cleaner' }), id); w.run(0.2 * seed); const { q } = top(w); w.run(0.6); w.crowd.jobs.find(j => j.cause.puddle === q).knows.add(c); assert.ok(!lies(w, q, 60), `${id}: ${c.dead?.how ?? 'never came'}`); assert.ok(!c.dead, id); assert.equal(count(w, 'slipped'), 0, id); w.physics.free(); }
});
test('cleaners: one who hears of it on the stairs stays on their side of it', () => {
  for (const [to, spot, foot, end] of [['library', l => ({ x: l.end.x, z: l.end.z - 0.3 }), at(-24, 0, -6), at(-22, 5, -6)], ['suite_e', () => ({ x: 10.6, z: -11.6 }), at(5, 0, -4), at(16, 5, -6)]]) for (const up of [true, false]) {
    const w = hotel(), l = w.links.find(l => l.b.id === to && l.end), from = up ? foot : end, c = who(w, from.x, from.z, { y: from.y, role: 'cleaner' }); c.room = up ? l.a : l.b; w.run(0.2); assert.ok(c.goTo({ ...(up ? end : foot) })); for (let i = 0; i < 300 && !(c.onStairs && (up ? c.pos.y > 1 : c.pos.y < 3)); i++) w.run(0.1); assert.ok(c.onStairs); const { x, z } = spot(l), q = oil(w, x, z, 5); w.run(0.6); warn(w, w.crowd.jobs.find(j => j.cause.puddle === q), c);
    for (let i = 0; i < 600 && w.puddles.includes(q); i++) { w.run(0.1); assert.ok(!w.puddles.includes(q) || !steps(q, c), `${to} ${up ? 'up' : 'down'}: walks into it`); } assert.ok(!w.puddles.includes(q), `${to} ${up}: never came`); assert.ok(!c.dead); w.physics.free();
  }
});
test('cleaners: a second death on the same mess frightens the cleaner for a shorter time than the first', () => {
  const w = hotel(), l = over(w, -3.2), c = face(who(w, 3, -4.6, { role: 'cleaner', traits: { nervous: 0.3, curious: 0 } }), at(-3.2, 0, -4.6)); w.run(0.2); const q = oil(w, -3.6, -11.6, 5); w.run(0.6); const j = w.crowd.jobs.find(j => j.cause.puddle === q); warn(w, j, c); w.run(0.5); assert.ok(c.job === j);
  const die = n => { const v = who(w, -3.2, -4.4, { name: `Guest ${n}` }), s = w.emit('slipped', { at: { ...l.end }, who: v, on: 'oil', loud: 0.1, cause: q.cause }); w.run(0.3); v.die('fell', w.emit('tumbles', { at: { ...v.pos }, who: v, loud: 0, cause: s })); }, away = () => { let t = 0; for (; t < 5 && !c.fleeing; t += 0.1) w.run(0.1); assert.ok(c.fleeing, 'not frightened'); for (t = 0; t < 30 && c.fleeing; t += 0.1) w.run(0.1); return t; };
  die(1); const first = away(); for (let i = 0; i < 600 && flat(c.pos, l.at) > 5; i++) w.run(0.1); assert.ok(c.job === j && w.puddles.includes(q), 'does not come back'); die(2); const second = away(); assert.ok(first > 5, `first ${first}`); assert.ok(second < first / 2, `${second} after ${first}`);
  for (let i = 0; i < 600 && w.puddles.includes(q); i++) w.run(0.1); assert.ok(!w.puddles.includes(q), 'never wiped'); w.physics.free();
});
test('cleaners: something else frightens them as long as ever', () => {
  const time = known => { const w = lab(), c = face(cleaner(w, -3, 0, at(6, 0, 0)), at(6, 0, 0)), q = oil(w, 6, 0); w.run(0.6); const j = w.crowd.jobs.find(j => j.cause.puddle === q); if (known) { const v = who(w, 6, 1, { name: 'Ada Quill' }); j.fell.set(v, fell(w, v, q)); j.scared.set(c, 1); } c.fleeing = null; c.flee(at(6, 0, 0), w.emit('explosion', { at: at(6, 0, 0), loud: 2 })); const left = c.fleeing.left; w.physics.free(); return left; };
  assert.equal(time(true), time(false));
});
test('cleaners: whoever can only get to the top of the stairs through the oil wipes it from below', () => {
  for (let seed = 1; seed <= 4; seed++) { const w = hotel(), c = who(w, 15, -5, { role: 'cleaner' }); c.pos.y = 5; c.room = w.rooms.get('suite_e'); w.run(0.2 * seed); const q = oil(w, -3.6, -11.6, 5); w.run(0.6); w.crowd.jobs[0].knows.add(c); assert.ok(!lies(w, q, 90), `${c.dead?.how ?? 'never came'}`); assert.ok(!c.dead); assert.equal(count(w, 'slipped'), 0); w.physics.free(); }
});
test('cleaners: of two messes they know of, the nearer comes first, and nobody has to cross it for the other', () => {
  const w = lab(), c = cleaner(w, -7, 0, at(6, 0, 0)); w.run(0.1); const far = oil(w, 5, 0), near = oil(w, -1, 0); for (let i = 0; i < 300 && w.puddles.includes(far); i++) { w.run(0.2); assert.ok(!count(w, 'slipped'), 'slipped on the way'); if (w.puddles.includes(near)) assert.ok(c.pos.x < -1, 'past the nearer one'); } assert.ok(!w.puddles.includes(near) && !w.puddles.includes(far)); w.physics.free();
});
const sign = (d, p) => [d, ...(d?.also ?? [])].find(a => a?.who === p) ?? null, DIR = { x: 0, y: -0.2, z: -1 }, calm = { traits: { curious: 0, nervous: 0 } };
const wiping = (w, c, s = 60) => { for (let i = 0; i < s * 60; i++) { w.step(); if (c.using?.verb === 'clean' || c.job?.busy > w.time) return { ...c.pos }; } return null; };
test('cleaners: the scope shows beforehand who will come to wipe it, and where they stop', () => {
  for (const [type, part] of [['cooking_oil_drum', 'drum'], ['aquarium', 'glass'], ['porcelain_vase', 'vase']]) {
    const w = lab(), t = w.add(type, at(4, 0, 0)), c = cleaner(w, -5, 0, at(6, 0, 0), calm); w.run(0.3); const p = t.parts[part] ? part : Object.values(t.parts).find(p => p.role === 'vessel').name, d = sign(drawn(w, t.pos, { thing: t, part: p, dir: DIR }), c); assert.ok(d, `${type}: nobody shown`); assert.equal(d.mood, 'curious', type); assert.ok(d.to, `${type}: no place`);
    w.shoot(t, p, DIR); const stood = wiping(w, c); assert.ok(stood, `${type}: never came`); assert.ok(flat(stood, d.to) < 0.6, `${type}: ${flat(stood, d.to).toFixed(2)} m off`); w.physics.free();
  }
});
test('cleaners: the scope says so for the oil shell too', () => {
  const w = lab(), c = cleaner(w, -5, 0, at(6, 0, 0), calm), hole = at(4, 0.01, 0), d = sign(drawn(w, hole, { gadget: 'slick', dir: DIR }), c); assert.ok(d?.to, 'nobody shown'); oil(w, 4, 0); const stood = wiping(w, c); assert.ok(flat(stood, d.to) < 0.4, `${flat(stood, d.to).toFixed(2)} m off`);
  face(c, at(-14, 0, 0)); assert.equal(sign(drawn(w, hole, { gadget: 'slick', dir: DIR }), c), null, 'back turned'); w.physics.free();
});
test('cleaners: nobody is shown when no cleaner sees it, or the one who does is dead, busy or barred', () => {
  const shown = change => { const w = lab(), t = w.add('aquarium', at(4, 0, 0)), c = cleaner(w, -5, 0, at(6, 0, 0), calm); w.run(0.3); change(w, c); const d = sign(drawn(w, t.pos, { thing: t, part: 'glass', dir: DIR }), c); w.physics.free(); return !!d; };
  assert.ok(shown(() => {})); assert.ok(!shown((w, c) => face(c, at(-14, 0, 0))), 'back turned'); assert.ok(!shown((w, c) => c.die('struck', w.emit('test'))), 'dead'); assert.ok(!shown((w, c) => { c.job = {}; }), 'busy'); assert.ok(!shown(w => { w.pour('spirits', 3, at(12, 0, 12), 20, w.emit('test')); w.puddles.at(-1).burning = { cause: w.emit('ignite', { at: at(12, 0, 12), loud: 0 }) }; }), 'a large fire in the room');
});
test('cleaners: whoever else comes for the noise stays in the sign, the cleaner is added', () => {
  const w = lab(), t = w.add('aquarium', at(4, 0, 0)), c = cleaner(w, -5, 0, at(6, 0, 0), calm), g = who(w, 0, 5, { name: 'Bram Holt', traits: { curious: 0.9, nervous: 0 } }); w.run(0.3); const d = drawn(w, t.pos, { thing: t, part: 'glass', dir: DIR }); assert.ok(sign(d, g), 'the guest'); assert.ok(sign(d, c), 'the cleaner'); w.physics.free();
});
