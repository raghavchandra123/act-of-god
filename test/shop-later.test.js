import test from 'node:test';
import assert from 'node:assert/strict';
import { fire, chills } from '../src/sim/gadgets.js';
import { release, waiting } from '../src/sim/specials.js';
import { inspect, sayLive } from '../src/sim/inspector.js';
import { begin } from '../src/sim/attention.js';
import { pickUp } from '../src/sim/habits-backrooms.js';
import { happened, wields } from '../src/play/short.js';
import { at, lab, who, doing, kinds, gadget } from './bench.js';

const BOUGHT = { winch: 3, thumb: 3, frost: 3, match: 3, thunder: 3 }, room = (o = {}, kit = BOUGHT) => Object.assign(lab(o), { kit }), aim = (t, o = {}) => ({ thing: t, part: Object.keys(t.parts).at(-1), at: { ...t.pos, y: t.pos.y + t.half.y * 0.9 }, dir: at(0.05, 0, -1), ...o }), on = p => ({ who: p, at: { ...p.pos, y: p.pos.y + 1.2 }, dir: at(0, 0, -1) }), wall = (x, y, z) => ({ wall: true, at: at(x, y, z), dir: at(0, 0, -1) });
const set = (w, id, hit) => gadget(w, id, { ...hit, special: true }).event, of = (w, kind, t = null) => w.events.filter(e => e.kind === kind && (!t || e.thing === t || e.who === t)), until = (w, ok, s = 30) => { for (let i = 0; i < s * 20 && !ok(); i++) w.run(0.05); return ok(); };
const whole = (w, p, e, ...said) => { const r = inspect(w, p), tale = r.story.join(' '); assert.ok(w.web(p.dead.event).includes(e), `nothing leads back to it: ${tale}`); for (const s of said) assert.match(tale, s); return r; };
const fizzles = (w, id) => { const n = w.events.length; assert.equal(release(w), true); w.run(3); const own = w.events.slice(n), [e, ...more] = own.filter(e => e.kind === 'fizzled'); assert.ok(e, `${id}: ${own.map(e => e.kind).join(' ')}`); assert.equal(more.length, 0); assert.equal(e.gadget, id); assert.equal(e.cause.kind, 'gadget'); assert.equal(waiting(w).length, 0); return own.map(e => e.kind).filter(k => k !== 'fizzled'); };

const patch = (kit, hit = { at: at(0, 0, 0) }, o = {}) => { const w = room(o, kit), n = w.time; gadget(w, 'frost', hit); w.run(0.1); const q = w.puddles[0]; assert.ok(q.frozen); return { w, q, lasts: () => { assert.ok(until(w, () => !q.frozen, 150)); return w.time - n; } }; };
test('frost: the first step makes the ice half as wide again, on a dry floor and out to the puddles', () => {
  const r = [{}, { frost: 1 }].map(kit => patch(kit).q.r); assert.ok(Math.abs(r[1] / r[0] - 1.5) < 0.05, r.join(' '));
  for (const [far, plain, bought] of [[1.5, true, true], [2.4, false, true], [3, false, false]]) for (const [kit, ok] of [[{}, plain], [{ frost: 1 }, bought]]) { const w = room({}, kit), q = w.pour('water', 4, at(0, 0, 0), 15, null), hit = { at: at(q.r + far, 0, 0) }; assert.equal(wields(w, 'frost', hit).text, ok ? 'Freezes the floor' : 'Leaves ice', `${far} m`); gadget(w, 'frost', hit); w.run(0.2); assert.equal(q.frozen, ok, `${far} m`); w.physics.free(); }
  assert.equal(chills({ kit: {} }), 1.8);
});
test('frost: the second step makes everything it froze last about three times as long', () => {
  const ratio = [1, 2].map(n => patch({ frost: n }).lasts()); assert.ok(Math.abs(ratio[1] / ratio[0] - 3) < 0.15, ratio.join(' '));
  const reached = [1, 2].map(n => { const w = room({}, { frost: n }), q = w.pour('wine', 4, at(0, 0, 0), 15, null); gadget(w, 'frost', { at: at(1, 0, 0) }); w.run(0.2); assert.ok(q.frozen); assert.ok(until(w, () => !q.frozen, 150)); return w.time; }); assert.ok(Math.abs(reached[1] / reached[0] - 3) < 0.15, reached.join(' '));
  for (const type of ['plunge_pool', 'hot_tub']) { const pool = [1, 2].map(n => { const w = room({}, { frost: n }), t = w.add(type, at(0, 0, 0)); w.run(0.3); gadget(w, 'frost', aim(t)); assert.ok(until(w, () => of(w, 'thawed', t).length, 120)); return w.time; }); assert.ok(Math.abs(pool[1] / pool[0] - 3) < 0.1, `${type} ${pool.join(' ')}`); }
});
test('frost: ice kept with E stays on the floor for as long as it takes, and G thaws all of it at once', () => {
  for (const outdoors of [false, true]) { const w = room({ outdoors }), a = w.pour('water', 4, at(0, 0, 0), 15, null), b = w.pour('wine', 4, at(2, 0, 0), 15, null), c = w.pour('cheese', 2, at(0, 0, 2), 60, null), far = w.pour('water', 4, at(9, 0, 9), 15, null); const e = set(w, 'frost', { at: at(1, 0, 0.5) }); w.run(200); assert.ok(a.frozen && b.frozen && c.frozen && far.frozen === outdoors); assert.equal(waiting(w).length, 1); assert.equal(release(w), true); w.run(0.1); assert.ok(!a.frozen && !b.frozen && !c.frozen); assert.equal(waiting(w).length, 0); const [first] = of(w, 'thawed'); assert.equal(of(w, 'thawed').length, 3); assert.ok(w.chain(first).includes(e)); w.physics.free(); }
});
test('frost: a live wire does nothing through the ice, and kills whoever stands there when it thaws', () => {
  const w = room(), t = w.add('floor_polisher', at(0, 0, 0)), p = who(w, 1.2, 0, { target: true }); w.run(0.3); p.freeze = 999; const q = w.pour('water', 8, at(0.6, 0, 0), 15, null), e = set(w, 'frost', { at: at(0.6, 0, 0) }); w.run(0.2); assert.ok(q.frozen); const cut = w.shoot(t, 'cable'); w.run(20); assert.ok(t.live); assert.ok(!p.dead, 'through the ice'); p.pos = at(1.2, 0, 0); release(w); w.run(1); assert.equal(p.dead?.how, 'electrocuted'); whole(w, p, e, /thawed/, /live/); assert.ok(w.web(p.dead.event).includes(cut), 'the bullet is part of it too');
});
test('frost: a pool kept frozen holds things up until G, then they go in', () => {
  for (const type of ['plunge_pool', 'hot_tub']) {
    const w = room(), t = w.add(type, at(0, 0, 0)); w.run(0.3); const e = set(w, 'frost', aim(t)), o = w.add('hair_dryer', at(0, t.half.y * 2 + 0.4, 0)); w.run(100); assert.equal(t.set?.kind, 'frosted', type); const y = o.pos.y; assert.ok(y > t.pos.y + t.half.y - 0.05, `${type}: it lies on the ice`); release(w); assert.ok(until(w, () => of(w, 'dunked', o).length, 4), type); assert.ok(w.web(of(w, 'dunked', o)[0]).includes(e)); assert.ok(o.pos.y < y - 0.1, type); assert.ok(!t.set && !t.shut && !t.jammed); w.run(2); const p = who(w, 3, 2); assert.ok(doing(w, p, t, 'bathe', 12) || p.dead, `${type}: still shut`); w.physics.free();
  }
  const w = room(), t = w.add('hot_tub', at(0, 0, 0)); w.run(0.3); set(w, 'frost', aim(t)); const o = w.add('safe', at(0, t.half.y * 2 + 0.6, 0)); w.run(2); release(w); w.run(3); assert.equal(of(w, 'dunked').length, 0, 'a safe does not fit'); assert.ok(!o.within);
});
test('frost: whoever bathes in it is let go by G in time, and freezes without it', () => {
  for (const saved of [true, false]) { const w = room(), t = w.add('plunge_pool', at(0, 0, 0)), p = who(w, 3, 2); assert.ok(doing(w, p, t, 'bathe', 12)); const e = set(w, 'frost', aim(t)); w.run(10); assert.equal(p.trapped?.thing, t); if (saved) release(w); w.run(20); assert.equal(!p.dead, saved); assert.ok(!p.trapped || !saved); if (!saved) { assert.equal(p.dead.how, 'frozen'); whole(w, p, e, /froze solid/); } w.physics.free(); }
});
const lake = kit => { const w = room({ outdoors: true, temp: -6 }, kit), l = w.add('frozen_lake', at(0, -0.25, 0)); w.run(0.3); return { w, l }; };
test('frost: on the lake whoever stands where it was kept goes through when it thaws, and nobody further off', () => {
  const { w } = lake(BOUGHT), p = who(w, 6, 5, { target: true }), q = who(w, -2, 5, { name: 'Bo Brandt' }); for (const g of [p, q]) g.freeze = 999; const e = set(w, 'frost', { at: at(6.5, 0, 5) }); w.run(40); assert.ok(!p.dead && !p.sinking, 'not while it is kept'); release(w); w.run(5); assert.equal(p.dead?.how, 'drowned'); assert.ok(!q.dead); whole(w, p, e, /thawed/, /gave way under/);
  { const { w } = lake(BOUGHT), t = w.add('ice_yacht', at(5, 0.02, 0)); w.run(1); const e = set(w, 'frost', { at: { ...t.pos, y: 0 } }); w.run(10); assert.equal(of(w, 'goes_under').length, 0); release(w); assert.ok(until(w, () => of(w, 'goes_under', t).length, 4), kinds(w).join(' ')); assert.ok(w.web(of(w, 'goes_under', t)[0]).includes(e)); }
  for (const kit of [{}, { frost: 2 }, BOUGHT]) { const { w, l } = lake(kit), p = who(w, 6, 5); p.freeze = 999; gadget(w, 'frost', { at: at(6.5, 0, 5) }); w.run(60); assert.ok(!p.dead && !l.holes?.length, 'an ordinary shell leaves the lake whole'); }
});
test('frost: if nothing is left of the ice, G says so and the next thing in line is next', () => {
  { const w = room(); set(w, 'frost', { at: at(0, 0, 0) }); set(w, 'frost', { at: at(8, 0, 0) }); w.run(1); w.puddles = w.puddles.filter(q => q.at.x > 4); assert.equal(release(w), true); assert.equal(of(w, 'fizzled').length, 1); assert.equal(waiting(w).length, 1); release(w); w.run(0.1); assert.equal(of(w, 'thawed').length, 1); assert.equal(of(w, 'fizzled').length, 1); }
  { const w = room(), t = w.add('plunge_pool', at(0, 0, 0)), p = who(w, 3, 2); assert.ok(doing(w, p, t, 'bathe', 12)); const e = who(w, 4, 0, { role: 'engineer', name: 'Bea Holt' }); set(w, 'frost', aim(t)); assert.ok(until(w, () => !p.trapped, 21)); assert.ok(!p.dead && e.able); assert.deepEqual(fizzles(w, 'frost').filter(k => k === 'thawed'), []); }
  { const w = room(), t = w.add('hot_tub', at(0, 0, 0)); w.run(0.3); set(w, 'frost', aim(t)); w.run(1); w.remove(t); fizzles(w, 'frost'); }
});
test('frost: a shell that leaves no ice at all leaves nothing waiting', () => { const w = room(); set(w, 'frost', wall(40, 1, 0)); w.run(0.5); assert.equal(w.puddles.length, 0); assert.equal(w.later.length, 0); });

const burns = (w, s = 20) => { const f = w.embers[0], n = w.time; until(w, () => !w.embers.includes(f), s); return w.time - n; };
test('hot shell: the second step makes it burn twice as long, on a wall and on a coat', () => {
  const time = (kit, hit) => { const w = room({}, kit), p = who(w, 6, 6); gadget(w, 'match', hit(p)); p.pos = at(9, 0, 9); return burns(w); };
  for (const [hit, plain] of [[() => wall(0, 1, 0), 5], [on, 5.6]]) { const [a, b, c] = [{}, { match: 1 }, { match: 2 }].map(kit => time(kit, hit)); assert.ok(Math.abs(a - plain) < 0.15, `${a}`); assert.ok(Math.abs(b - a) < 0.1); assert.ok(Math.abs(c - plain * 2) < 0.15, `${c}`); }
});
test('hot shell: put there with E it does nothing at all until G lights it', () => {
  const w = room(), t = w.add('long_curtains', at(0, 0, 0)), p = who(w, -0.3, 0.25, { target: true }); w.run(0.3); p.freeze = 999; const e = set(w, 'match', aim(t, { at: { ...t.pos, x: t.half.x, y: 1 } })); w.run(40); assert.equal(w.embers.length, 0); assert.ok(!t.burning); assert.ok(!of(w, 'ignite').length); release(w); assert.ok(until(w, () => t.burning, 8)); assert.ok(w.web(t.burning.cause).includes(e));
  p.freeze = 999; p.down = 60; assert.ok(until(w, () => p.dead, 25)); assert.equal(p.dead.how, 'burned'); whole(w, p, e, /curtain/);
});
test('hot shell: it goes where the thing or the person it sticks to has gone', () => {
  const w = room(), t = w.add('luggage_trolley', at(0, 0, 0)); w.run(0.5); const hit = aim(t); set(w, 'match', hit); w.run(1); t.body.setTranslation({ x: 6, y: t.pos.y, z: 4 }, true); t.face(Math.PI / 2); w.run(0.2); release(w); w.run(0.1); const f = w.embers[0]; assert.ok(Math.hypot(f.at.x - 6, f.at.z - 4) < t.reach, `${f.at.x} ${f.at.z}`); assert.ok(Math.abs(f.at.y - hit.at.y) < 0.15);
  const v = room(), p = who(v, 0, 0, { target: true }); set(v, 'match', on(p)); p.goTo(at(7, 0, 3)); v.run(9); assert.ok(p.pos.x > 6); assert.ok(!p.alight && !v.embers.length); release(v); v.run(0.1); assert.equal(of(v, 'coat_burns', p).length, 1); const g = v.embers[0]; assert.ok(Math.hypot(g.at.x - p.pos.x, g.at.z - p.pos.z) < 0.6, 'the coat, not the old spot');
});
test('hot shell: with the thing gone there is nothing to light', () => { const w = room(), t = w.add('suitcase', at(0, 0, 0)); w.run(0.3); set(w, 'match', aim(t)); w.run(1); w.remove(t); assert.deepEqual(fizzles(w, 'match').filter(k => ['ignite', 'coat_burns', 'shell_lit'].includes(k)), []); assert.equal(w.embers.length, 0); });
test('hot shell: animals take fright when it burns, not when it is put there', () => {
  for (const type of ['dog_kennel', 'sleigh', 'bird_table']) { const w = room({ outdoors: true }), t = w.add(type, at(0, 0, 0)); w.run(0.3); const scared = () => w.events.filter(e => ['strains', 'bolts', 'animal_loose'].includes(e.kind)), hit = { at: at(t.half.x + 1, 0.1, 0) }, e = set(w, 'match', hit); w.run(8); assert.deepEqual(scared().map(e => e.kind), [], type); release(w); w.run(1); assert.ok(scared().length, type); assert.ok(w.chain(scared()[0]).includes(e)); w.physics.free(); }
});

test('remote thumb: with E the switch works ten seconds later, by itself and once', () => {
  for (const type of ['television', 'jukebox', 'speaker_stack', 'treadmill', 'chandelier', 'string_lights', 'telephone', 'hot_tub']) {
    const w = room(), t = w.add(type, at(0, 0, 0)), v = room(), u = v.add(type, at(0, 0, 0)); for (const k of [w, v]) k.run(0.3); const on = t.on, e = set(w, 'thumb', aim(t)); assert.equal(waiting(w).length, 0, 'G has nothing to do with it'); assert.equal(release(w), false); v.run(10); w.run(9.8); const n = w.events.length; assert.equal(w.events.filter(o => w.chain(o).includes(e) && o !== e).length, 0, `${type}: ${kinds(w).join(' ')}`); assert.equal(t.on, on); assert.ok(w.later[0].left > 0 && w.later[0].left < 0.5); w.run(0.3); gadget(v, 'thumb', aim(u)); v.run(0.1); assert.equal(w.later.length, 0);
    const [first] = w.events.slice(n); assert.ok(first, type); assert.ok(w.chain(first).includes(e)); assert.deepEqual([t.on, !!t.runaway, first.kind], [u.on, !!u.runaway, v.events.find(o => o.cause?.kind === 'gadget').kind], type); w.run(15); assert.equal(of(w, 'fizzled').length, 0); w.physics.free(); v.physics.free();
  }
});
test('remote thumb: ten seconds are enough for somebody to get there, and the report knows what began it', () => {
  const w = room(), t = w.add('stand_mixer', at(0, 0, 0), { on: false }), p = who(w, 3, 3, { role: 'chef', target: true }); w.run(0.3); const e = set(w, 'thumb', aim(t)); w.run(2); assert.ok(doing(w, p, t, 'clean', 6)); assert.ok(!p.dead); assert.ok(until(w, () => p.dead, 12), kinds(w).join(' ')); assert.equal(p.dead.how, 'caught in the machinery'); assert.ok(p.dead.time > 10); whole(w, p, e, /mixer/);
});
test('remote thumb: gone, broken, carried off or without power by then, it only says that nothing came of it', () => {
  const lost = { gone: (w, t) => w.remove(t), 'switch shot off': (w, t) => w.shoot(t, 'socket'), 'no power': w => { for (const c of w.circuits.values()) c.on = false; }, 'carried off': (w, t) => pickUp(t, who(w, 3, 3)) };
  for (const [how, spoil] of Object.entries(lost)) { const w = room(), t = w.add('television', at(0, 1, 0)); w.run(0.3); const e = set(w, 'thumb', aim(t)); w.run(5); spoil(w, t); w.run(0.5); const on = t.on; assert.equal(of(w, 'fizzled').length, 0); w.run(8); const [f, ...more] = of(w, 'fizzled'); assert.ok(f, how); assert.equal(more.length, 0); assert.equal(f.cause, e); assert.equal(f.gadget, 'thumb'); assert.equal(w.events.filter(o => o !== f && o !== e && w.chain(o).includes(e)).length, 0, how); if (!t.gone) assert.equal(t.on, on, how); assert.equal(w.later.length, 0); w.physics.free(); }
  { const w = room(), t = w.add('snow_groomer', at(0, 0, 0)); w.run(0.3); set(w, 'thumb', aim(t)); w.run(3); w.shoot(t, 'ignition'); assert.ok(t.on); w.run(9); assert.equal(of(w, 'fizzled').length, 1); assert.equal(of(w, 'sets_off').length, 1); }
});
test('remote thumb: a switch that is broken already is refused, and a phone with its cord cut', () => { for (const [type, part] of [['television', 'socket'], ['telephone', 'cord'], ['speaker_stack', 'cone']]) { const w = room(), t = w.add(type, at(0, 1, 0)); w.run(0.3); w.shoot(t, part); w.run(0.3); const r = fire(w, 'thumb', aim(t, { special: true })); assert.equal(r.ok, false, type); assert.ok(r.why.split(' ').length <= 4, r.why); assert.equal(w.later.length, 0); } });

const tells = w => w.events.filter(e => ['held', 'missed_by'].includes(e.kind));
test('what only waits is not said to be stuck, and what is stuck once it is let go is said as ever', () => {
  const w = room(), t = w.add('whisky_cask', at(0, 0, 0)), m = w.add('television', at(-6, 0, -6)), p = who(w, 6, 4, { target: true }); w.run(0.5); p.freeze = 999; set(w, 'winch', { ...aim(t), to: wall(4, 0.4, 0) }); w.run(1); set(w, 'thumb', aim(m)); w.run(8); assert.deepEqual(tells(w).map(sayLive), []);
  const said = (type, id, way) => { const w = room(), t = w.add(type, at(0, type === 'television' ? 1.5 : 0.01, 0)), p = who(w, 3, 2, { target: true }); p.freeze = 999; w.run(0.5); t.on = true; const hit = { ...aim(t), to: wall(0.6, 0.4, 0) }; if (way) set(w, id, hit); w.run(10); const n = w.time; if (way && id === 'winch') release(w); if (!way) gadget(w, id, hit); w.run(7); const all = tells(w).map(e => [sayLive(e), Math.round((e.time - n) * 5)]); w.physics.free(); return all; };
  for (const [type, id] of [['aquarium', 'thumb'], ['television', 'thumb'], ['marble_bust', 'winch'], ['plinth', 'winch']]) { const late = said(type, id, true); assert.equal(late.length, 1, type); assert.deepEqual(late, said(type, id, false), type); }
});
test('winch: a cask set now runs into whoever walks there later, and the report has the whole of it', () => {
  const w = room(), t = w.add('whisky_cask', at(5, 0, 0)), p = who(w, 0, 6, { target: true }); w.run(0.5); const x = t.pos.x, e = set(w, 'winch', { ...aim(t), to: wall(-6, 0.5, 0) }); w.run(20); assert.ok(Math.abs(t.pos.x - x) < 0.05); p.goTo(at(0, 0, 0)); assert.ok(until(w, () => !p.path.length && Math.abs(p.pos.z) < 0.3, 12)); p.freeze = 999; assert.ok(!p.dead); release(w); w.run(4); assert.equal(p.dead?.how, 'crushed', kinds(w).join(' ')); whole(w, p, e, /cask/);
});
test('winch: a line between two walls trips nobody until it is pulled tight', () => {
  const cross = (w, p, z) => { p.goTo(at(3, 0, z)); w.run(7); }, w = room(), p = who(w, -3, 0, { target: true }), e = set(w, 'winch', { ...wall(0, 0.3, -3), to: wall(0, 0.3, 3) }); cross(w, p, 0); assert.ok(p.pos.x > 2.5); assert.equal(of(w, 'trips').length, 0); release(w); w.run(0.1); assert.equal(w.wires.length, 1); assert.ok(w.chain(of(w, 'strung')[0]).includes(e)); p.goTo(at(-3, 0, 0)); w.run(5); assert.equal(of(w, 'trips', p).length, 1); assert.ok(w.chain(of(w, 'trips', p)[0]).includes(e));
});
test('winch: whoever is on the hook is pulled over wherever they have walked to, unless they died', () => {
  const w = room(), p = who(w, 0, 0, { target: true }), e = set(w, 'winch', { ...on(p), to: wall(-8, 1, 0) }); p.goTo(at(8, 0, 5)); w.run(9); assert.ok(p.pos.x > 7); assert.equal(of(w, 'hooked').length, 0); release(w); w.run(0.5); const [h] = of(w, 'hooked', p); assert.ok(h && Math.hypot(h.at.x - 8, h.at.z - 5) < 1); assert.ok(p.down > 0 || p.dead); assert.ok(w.chain(h).includes(e));
  const v = room(), q = who(v, 0, 0, { target: true }); set(v, 'winch', { ...on(q), to: wall(-8, 1, 0) }); v.run(1); q.die('poisoned', null); assert.deepEqual(fizzles(v, 'winch').filter(k => ['hooked', 'strung', 'dragged'].includes(k)), []); assert.equal(v.wires.length, 0);
});
test('winch: a thing that was carried off or destroyed pulls nothing, and leaves no tripwire behind', () => {
  for (const spoil of [(w, t) => w.remove(t), (w, t) => pickUp(t, who(w, 3, 3))]) for (const other of [w => wall(6, 0.5, 0), w => aim(w.add('safe', at(6, 0, 0))), w => on(who(w, 6, 0))]) for (const swap of [false, true]) { const w = room(), t = w.add('suitcase', at(0, 0, 0)); const b = other(w); w.run(0.5); const a = aim(t); set(w, 'winch', swap ? { ...b, to: a } : { ...a, to: b }); w.run(1); spoil(w, t); assert.deepEqual(fizzles(w, 'winch').filter(k => ['hooked', 'strung', 'dragged'].includes(k)), []); assert.equal(w.wires.length, 0); w.physics.free(); }
});
test('winch: it pulls to where the other end is now, not to where it was', () => {
  const w = room(), t = w.add('luggage_trolley', at(0, 0, 0)), o = w.add('plinth', at(6, 0, 0)); w.run(0.5); set(w, 'winch', { ...aim(t), to: { ...aim(o), at: { ...o.pos, y: 0.4 } } }); w.run(1); o.body.setTranslation({ x: -1, y: o.pos.y, z: 6 }, true); w.run(0.3); release(w); w.run(3); const m = of(w, 'dragged')[0].thing; assert.ok(Math.abs(t.pos.x) < 2.5 && Math.hypot(t.pos.x - o.pos.x, t.pos.z - o.pos.z) < 4, `${m.type} ${t.pos.x} ${t.pos.z}, ${o.pos.x} ${o.pos.z}`);
});
const cannon = (before, after, pace) => { const w = room({ outdoors: true }), p = who(w, 0, 0, { target: true }), t = w.add('signal_cannon', at(9, 0, 0)), crowd = [1, 2].map(x => Object.assign(who(w, x, 6, { name: `Bo ${x}` }), { yaw: Math.PI })), turn = see => crowd.forEach(q => { q.yaw = see ? Math.PI : 0; q.freeze = 999; }); begin(w); p.freeze = 999; turn(before); w.run(0.5); const hit = { ...aim(t), to: { ...on(p), at: { ...p.pos, y: 1 } } }; if (pace) { set(w, 'winch', hit); w.run(10); turn(after); release(w); } else { w.run(10); turn(after); gadget(w, 'winch', hit); } w.run(4); assert.equal(p.dead?.how, 'crushed'); return { w, p, r: inspect(w, p) }; };
test('winch: who sees it counts at the moment it lets go, exactly as if it had been pulled just then', () => {
  for (const [before, after, verdict] of [[true, false, 'accident'], [false, true, 'murder']]) { const a = cannon(before, after, true), b = cannon(before, after, false); assert.equal(a.r.verdict, verdict, JSON.stringify(a.r.evidence)); assert.equal(b.r.verdict, verdict); assert.deepEqual(a.r.evidence, b.r.evidence); assert.equal(a.w.alarm.level, b.w.alarm.level); }
});

test('thunderclap: let go later it covers a noise just as one fired then, and only then', () => {
  for (const [when, heard] of [['never', true], ['set', true], ['let go', false], ['fired', false]]) { const w = room({ min: at(-40, 0, -40), max: at(40, 9, 40) }), bell = w.add('reception_bell', at(0, 0, 0)), p = who(w, 5, 0, { traits: { curious: 1 } }); p.yaw = Math.PI / 2; const hit = { at: at(0, 5, 30) }; if (when === 'set' || when === 'let go') set(w, 'thunder', hit); w.run(3); if (when === 'let go') release(w); if (when === 'fired') gadget(w, 'thunder', hit); w.run(0.1); assert.equal(of(w, 'thunderclap').length, heard ? 0 : 1); w.shoot(bell, 'dome'); w.run(4); assert.equal(w.events.some(e => ['lured', 'investigates'].includes(e.kind) && e.cause.thing === bell), heard, when); w.physics.free(); }
});
test('thunderclap: let go later it brings the snow down on whoever stands under it then, and the report says so', () => {
  const w = room({ outdoors: true }), s = w.add('roof_snow', at(0, 6, 0)), p = who(w, 8, 0, { target: true }); w.run(0.3); const e = set(w, 'thunder', { at: at(0, 6, 8) }); w.run(20); assert.ok(s.fixed); p.pos = at(s.pos.x, 0, s.pos.z); p.freeze = 999; release(w); w.run(4); assert.ok(!s.fixed); assert.ok(p.dead, kinds(w).join(' ')); whole(w, p, e, /snow/);
});
test('what goes off later counts as happening then: it calls away somebody who came to look at a shot in the meantime', () => {
  const w = room({ min: at(-20, 0, -20), max: at(20, 9, 20) }), p = who(w, 4, 0, { traits: { curious: 0.5, nervous: 0.3 } }), radio = w.add('gramophone', at(1, 0, 3)); w.run(0.2); set(w, 'thumb', aim(radio)); w.run(5); w.emit('shot', { at: at(0, 0, 0), part: 'wall', loud: 0.45, dir: at(0, -0.05, -1) }); assert.ok(until(w, () => p.lure?.phase === 'look' && !p.path.length, 7)); assert.equal(waiting(w).length, 0); const before = { ...p.pos }; assert.ok(until(w, () => !w.later.length, 5)); assert.equal(p.lure?.phase, 'look', 'still looking at the hole when it goes off'); assert.ok(until(w, () => w.events.some(e => e.kind === 'investigates' && e.who === p && e.cause.thing === radio), 3), 'they never turned to the radio'); assert.ok(until(w, () => Math.hypot(p.pos.x - before.x, p.pos.z - before.z) > 0.5, 5));
});

test('a thing that came to nothing has a few words, a picture and its own name', () => { for (const [id, word] of [['winch', /winch line/], ['thumb', /remote thumb/], ['match', /hot shell/], ['frost', /frost shell/]]) { const e = { kind: 'fizzled', gadget: id, at: at(0, 0, 0) }, text = sayLive(e); assert.match(text, word); assert.ok(text.split(' ').length <= 6, text); assert.ok(happened(e).icon, id); } });
test('without the last step E is refused, whatever it is pointed at', () => { for (const id of ['winch', 'match', 'thunder', 'frost', 'thumb']) for (const n of [0, 1, 2]) { const w = room({}, { [id]: n }), t = w.add('television', at(0, 1, 0)); w.run(0.2); const r = fire(w, id, { ...aim(t), to: wall(3, 1, 0), special: true }); assert.equal(r.ok, false); assert.equal(w.events.filter(e => e.kind === 'gadget').length, 0); w.physics.free(); } });
