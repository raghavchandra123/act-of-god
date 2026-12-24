import test from 'node:test';
import assert from 'node:assert/strict';
import { say, sayLive } from '../src/sim/inspector.js';
import { tipsForward } from '../src/sim/roles.js';
import { dangers } from '../src/sim/dangers.js';
import { lit } from '../src/play/plan.js';
import { at, lab, who, doing, kinds, mine, story } from './bench.js';

const of = (w, kind) => w.events.filter(e => e.kind === kind), hurt = (w, p) => !!p.dead || of(w, 'hurt').some(e => e.who === p);

test('near-miss: a bullet that passes someone on its way to the wall behind them makes them start; one that passes well clear does not', () => {
  for (const [x, starts] of [[0.4, true], [-0.4, true], [2.5, false]]) for (const dir of [undefined, at(0, 0, -2)]) { const w = lab(), p = who(w, x, 6); w.run(0.2); w.emit('shot', { at: at(0, 1.6, -14), dir, part: 'wall', loud: 0.45 }); w.run(0.5); assert.equal(of(w, 'startled').some(e => e.who === p), starts && !!dir, `${x} m aside, ${dir ? 'with' : 'without'} a direction`); }
});
test('near-miss: only the part of the way inside the room counts', () => { const w = lab(), p = who(w, 0, 6); w.addRoom({ id: 'front', min: at(-14, 0, 14), max: at(14, 9, 40) }); const q = who(w, 0, 20, { name: 'Bram Holt' }); w.run(0.2); w.emit('shot', { at: at(0, 1.6, -14), dir: at(0, 0, -1), part: 'wall', loud: 0.45 }); w.run(0.5); assert.ok(of(w, 'startled').some(e => e.who === p)); assert.ok(!of(w, 'startled').some(e => e.who === q)); });

test('something tall that stands closer to the wall than it is high comes down into the room, onto whoever stands before it', () => {
  for (const [type, part, off] of [['christmas_tree', 'trunk stand', 1], ['bookcase', 'wall bracket', 1.2], ['suit_of_armour', 'stand', 1]]) { let hits = 0; for (let seed = 1; seed <= 5; seed++) { const w = lab({ seed }), t = w.add(type, at(0, 0, 0)); t.body.setTranslation(at(0, t.pos.y, -14 + t.half.z + off), true); w.run(0.3); assert.ok(tipsForward(t, t.parts[part]), `${type} would fall at the wall`); const p = who(w, 0, t.pos.z + t.half.z + 0.6); w.shoot(t, part, at(0.05, -0.05, -1)); w.run(3); if (hurt(w, p)) hits++; w.physics.free(); } assert.ok(hits >= 4, `${type} hit ${hits} of 5`); }
  const w = lab(), t = w.add('christmas_tree', at(0, 0, 0)); w.run(0.3); assert.ok(!tipsForward(t, t.parts['trunk stand']), 'in the open it falls the way it is shot');
});

test('a four-poster whose post is shot comes down on whoever lies in it, and on nobody beside it', () => {
  for (const verb of ['sleep', 'sit']) for (const way of [at(0, 0, -1), at(0, 0, 1), at(1, 0, 0), at(-1, 0, 0.2), at(0.7, -0.4, -0.7)]) {
    const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), p = who(w, 3, 0), beside = [[0, 1.35], [1.3, 0.3], [-1.3, -0.4], [0, 4]].map(([x, z], i) => who(w, x, z, { name: `Bram Holt ${i}` })); w.run(0.3); for (const q of beside) q.freeze = 99; assert.ok(doing(w, p, t, verb)); w.shoot(t, 'post', way); w.run(0.2); assert.ok(!p.dead, 'dead before the canopy is down'); w.run(3); const on = `${verb}, shot along ${way.x}, ${way.z}`;
    assert.equal(p.dead?.how, 'crushed', on); assert.ok(p.dead.event.thing === t); assert.ok(mine(w, p.dead.event)); assert.match(story(w, p), /was crushed by the four.poster bed/); assert.ok(!beside.some(q => hurt(w, q)), `${on}: somebody beside it`); assert.ok(t.up > 0.99 && Math.hypot(t.pos.x, t.pos.z) < 0.05, `${on}: the bed itself tips over`); w.physics.free();
  }
});
test('nobody lies down in a bed whose canopy has come down, until it is mended', () => {
  const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), p = who(w, 3, 0); w.run(0.3); w.shoot(t, 'post', at(0, 0, -1)); w.run(1); assert.ok(!p.goUse(t, 'sleep')); assert.ok(!p.options().some(o => o.thing === t)); t.parts.post.broken = false; assert.ok(doing(w, p, t, 'sleep')); w.shoot(t, 'post', at(0, 0, -1)); w.run(1); assert.equal(p.dead?.how, 'crushed'); w.physics.free();
});

test('whoever is still climbing into a four-poster is marked only once the canopy would come down on them, and does not stay with the broken bed', () => {
  for (const verb of ['sleep', 'sit']) for (const [x, z] of [[1.8, 1.85], [0, 2.4], [-2.2, 0.3]]) {
    const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), p = who(w, x, z); w.run(0.3); p.goUse(t, verb); let steps = 0; for (let i = 0; i < 600 && !lit(dangers(w), p).some(d => d.use === t && d.kind === 'falls'); i++) { w.step(); if (p.using) { p.using.left = 60; steps++; } } assert.ok(p.using?.thing === t && steps < 120, `${verb} from ${x}, ${z}: not marked after ${steps} steps`); w.shoot(t, 'post', at(0, 0, -1)); w.run(3); assert.equal(p.dead?.how, 'crushed', `${verb} from ${x}, ${z}`); w.physics.free();
    const v = lab(), u = v.add('four_poster_bed', at(0, 0, 0)), q = who(v, x, z); v.run(0.3); q.goUse(u, verb); for (let i = 0; i < 600 && !q.using; i++) v.step(); assert.ok(!lit(dangers(v), q).some(d => d.use === u && d.kind === 'falls'), `${verb} from ${x}, ${z}: marked beside the bed`); v.shoot(u, 'post', at(0, 0, -1)); v.run(3); assert.ok(q.dead || q.using?.thing !== u, `${verb} from ${x}, ${z}: still uses the broken bed`); v.physics.free();
  }
});

test('something heavy that lands on the canopy of a four-poster brings it down on whoever lies or sits in it', () => {
  for (const verb of ['sleep', 'sit']) for (const z of [0, 0.8, 1.4]) for (const rest of [0, 2]) {
    const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), fan = w.add('ceiling_fan', at(0, 3.1, z)), p = who(w, 3, 0), on = `${verb} for ${rest} s, fan at ${z}`; w.run(0.3); assert.ok(doing(w, p, t, verb)); w.run(rest); const shot = w.shoot(fan, 'mount'); w.run(4);
    assert.equal(p.dead?.how, 'crushed', on); let c = p.dead.event; const chain = []; while (c) { chain.push(c.kind); if (c === shot) break; c = c.cause; } assert.ok(c === shot, `${on}: ${chain}`); assert.ok(t.up > 0.99, `${on}: the bed tipped`); assert.ok(fan.pos.y < 1.7, `${on}: the fan stays at ${fan.pos.y.toFixed(2)} m`); w.physics.free();
  }
});

test('a vase or a string of lights that lands on the canopy of a four-poster does not bring it down', () => {
  for (const type of ['porcelain_vase', 'string_lights', 'towel_stack', 'fire_extinguisher']) { const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), o = w.add(type, at(0, 3.4, 0)), p = who(w, 3, 0); w.run(0.3); assert.ok(doing(w, p, t, 'sleep')); if (o.fixed) w.release(o, w.emit('shot', { at: at(9, 0, 0) })); w.run(3); assert.ok(t.has('support'), type); assert.ok(!p.dead, type); w.physics.free(); }
});

test('what lies on a canopy comes down with it, and is lifted again when the bed is mended', () => {
  const w = lab(), t = w.add('four_poster_bed', at(0, 0, 0)), o = w.add('towel_stack', at(0, 2.35, 0)); w.run(1); const top = o.pos.y; assert.ok(top > 2.3); w.shoot(t, 'post', at(0, 0, -1)); w.run(2); assert.ok(top - o.pos.y > 1.05 && top - o.pos.y < 1.25, `came down ${(top - o.pos.y).toFixed(2)} m`);
  t.parts.post.broken = false; w.emit('repaired', { thing: t }); let fast = 0; for (let i = 0; i < 120; i++) { w.step(); fast = Math.max(fast, Math.hypot(...Object.values(o.body.linvel()))); } assert.ok(Math.abs(o.pos.y - top) < 0.05, `lies at ${o.pos.y.toFixed(2)} m`); assert.ok(fast < 1, `flew at ${fast.toFixed(1)} m/s`); assert.ok(t.has('support')); w.physics.free();
});

test('the lights only go out in a room when no lamp is left burning there', () => {
  const w = lab(), a = w.add('chandelier', at(-5, 5, 0)), b = w.add('chandelier', at(5, 5, 0)), lines = f => of(w, 'dark').map(f); w.run(0.3); const bulbs = Object.values(a.parts).find(p => p.role === 'light').name; w.shoot(a, bulbs); w.run(0.5); w.shoot(b, bulbs); w.run(0.5);
  assert.equal(lines(say).length, 2); assert.equal(lines(say)[0], 'The chandelier went dark.'); assert.match(lines(say)[1], /^The lights went out in the /); assert.equal(lines(sayLive)[0], 'The chandelier went dark.');
});
test('a chandelier of crystal without bulbs of its own still counts as a lamp', () => { const w = lab(), a = w.add('chandelier', at(-5, 5, 0)); w.add('double_chandelier', at(5, 5, 0)); w.run(0.3); w.shoot(a, 'bulbs'); w.run(0.5); assert.equal(say(of(w, 'dark')[0]), 'The chandelier went dark.'); });
test('things happen on the terrace and on a balcony, not in them', () => { for (const [name, words] of [['Terrace', 'on the terrace'], ['West balcony', 'on the west balcony'], ['Frozen lake', 'on the frozen lake'], ['Great hall', 'in the great hall']]) assert.equal(say({ kind: 'dark', room: { name } }), `The lights went out ${words}.`); });

const slips = (set, n = 20, more = {}) => { let dead = 0; for (let seed = 1; seed <= n; seed++) { const w = lab({ seed }), shot = w.emit('shot', { at: at(12, 0, 12) }); set(w); const p = who(w, 0, 0); p.yaw = Math.PI / 2; p.goal = { at: at(9, 0, 0), run: true, ...more }; p.path = [at(9, 0, 0)]; p.slip(1e6, shot, 1); assert.equal(of(w, 'slipped').length, 1); if (p.dead) dead++; else assert.ok(p.down > 0); w.physics.free(); } return dead; };
test('a slip on a level floor knocks people down and never kills, not even against something tall and flat', () => { assert.equal(slips(() => {}), 0); assert.equal(slips(w => w.add('bookcase', at(0, 0, -0.75))), 0, 'beside a bookcase'); assert.equal(slips(w => w.add('wardrobe', at(1.4, 0, 0))), 0, 'towards a wardrobe'); assert.equal(slips(w => w.add('banquet_table', at(0, 0, 3))), 0, 'with a table out of reach'); });
test('a slip kills when there is a hard edge at head height on the way down', () => { assert.equal(slips(w => w.add('billiard_table', at(-1.9, 0, 0))), 20); });

const onGlass = (why, more = {}) => { let dead = 0, cut = 0; for (let seed = 1; seed <= 20; seed++) { const w = lab({ seed }), v = w.add('porcelain_vase', at(0, 0, 0)), p = who(w, 4, 0); w.run(0.2); w.shoot(v, 'body'); assert.ok(v.shards?.sharp); const spill = w.events.find(e => e.kind === 'burst_open'), bell = w.emit('shot', { at: at(12, 0, 12) }); p.pos = at(0.3, 0, 0); p.goal = { at: at(-3, 0, 0), ...more, why: ['look', 'flees'].includes(why) ? spill : why === 'lured' ? w.emit('ping', { at: at(-3, 0, 0), cause: bell }) : null }; p.path = [at(-3, 0, 0)]; if (why === 'flees') p.fleeing = { cause: spill, left: 9, to: at(-3, 0, 0) }; p.slip(1e6, spill, 1); if (p.dead) dead++; else { assert.ok(p.down > 0); if (of(w, 'hurt').some(e => e.who === p)) cut++; } w.physics.free(); } return { dead, cut }; };
test('whoever slips on the shards of something the player broke beside them, or on the way to a different noise, may die of it', () => { for (const why of [null, 'lured']) { const { dead } = onGlass(why); assert.ok(dead >= 6, `${why ?? 'own errand'}: ${dead} of 20`); } });
test('whoever only came to look at the crash, or runs from it, cuts themselves on the shards and lives', () => { for (const why of ['look', 'flees']) { const { dead, cut } = onGlass(why); assert.equal(dead, 0, why); assert.ok(cut >= 6, `${why}: ${cut} of 20 hurt`); } });
test('window glass that falls on someone who only came to look at the crack cuts them; it still kills the target, passers-by and whoever came for another reason', () => {
  for (const [who_, dies] of [['walking there', false], ['standing there', false], ['target', true], ['target, lured there', true], ['passing by', true], ['came for another noise', true]]) { const w = lab(), crack = w.emit('pane_cracks', { at: at(0, 1, 0), cause: w.emit('shot', { at: at(0, 1, 0) }) }), other = w.emit('shot', { at: at(12, 0, 12) }), p = who(w, 0, 0, { target: who_.startsWith('target') }), came = w.emit('investigates', { at: p.pos, who: p, cause: who_ === 'came for another noise' ? other : crack });
    if (who_ !== 'passing by') p.bring(came, p.room); if (['walking there', 'target'].includes(who_)) { p.goal = { at: at(3, 0, 0), why: came }; p.path = [at(3, 0, 0)]; } p.hurt({ energy: 130, how: 'stabbed', cause: w.emit('pane_breaks', { at: at(0, 2, 0), cause: w.emit('shot', { at: at(0, 2, 0) }), also: [crack] }) }); assert.equal(!!p.dead, dies, who_); assert.ok(p.dead || p.down > 0 && of(w, 'hurt').some(e => e.who === p), who_); }
});
const into = (type, x, z, { why = null, n = 40 } = {}) => { let dead = 0; const hows = new Set(); for (let seed = 1; seed <= n; seed++) { const w = lab({ seed }), t = type && w.add(type, at(x, 0, z)); w.run(0.1); if (type === 'porcelain_vase') w.shoot(t, 'body'); const shot = w.emit('shot', { at: at(12, 0, 12) }), p = who(w, 0, 0); p.yaw = Math.PI / 2; p.goal = { at: at(3, 0, 0), run: false, why: why && w.emit('ping', { at: at(3, 0, 0), cause: shot }) }; p.path = [at(3, 0, 0)]; p.slip(1e6, shot, 1); assert.ok(p.dead || p.down > 0); w.run(5); if (p.dead) { dead++; hows.add(p.dead.how); assert.ok(mine(w, p.dead.event)); } w.physics.free(); } return { dead, hows: [...hows].join() }; };
test('a slip on something the player spilled carries people on the way they were walking: into an edge, a fire, shards or water about half of the time', () => {
  for (const [type, x, z, how] of [['billiard_table', 2.2, 0, 'cracked their head'], ['fireplace', 2, 0, 'burned'], ['porcelain_vase', 1.6, 0, 'stabbed'], ['hot_tub', 2.2, 0, 'drowned'], ['billiard_table', 0.6, 1.4, 'cracked their head']]) { const r = into(type, x, z); assert.ok(r.dead >= 14 && r.dead <= 30, `${type} at ${x}, ${z}: ${r.dead} of 40`); assert.equal(r.hows, how); }
});
test('the same slip on open floor, with the danger out of reach, or by someone the noise drew there, kills nobody', () => {
  assert.equal(into(null).dead, 0); assert.equal(into('billiard_table', 6, 0).dead, 0, 'out of reach'); for (const [type, x] of [['billiard_table', 2.2], ['fireplace', 1.6]]) assert.equal(into(type, x, 0, { why: true }).dead, 0, `drawn by the noise to the ${type}`); assert.ok(into('fireplace', 1.6, 0).dead >= 14, 'right beside the fire');
});
test('whoever runs from the crash that made them slip is knocked down by a hard edge, not killed', () => {
  for (const [other, dies] of [[false, 0], [true, 20]]) { let dead = 0; for (let seed = 1; seed <= 20; seed++) { const w = lab({ seed }), shot = w.emit('shot', { at: at(12, 0, 12) }), noise = other ? w.emit('shot', { at: at(-12, 0, 12) }) : shot; w.add('billiard_table', at(-1.9, 0, 0)); const p = who(w, 0, 0); p.yaw = Math.PI / 2; p.fleeing = { cause: noise, left: 9, to: at(9, 0, 0) }; p.goal = { at: at(9, 0, 0), run: true, why: noise }; p.path = [at(9, 0, 0)]; p.slip(1e6, shot, 1); if (p.dead) dead++; else assert.ok(p.down > 0); w.physics.free(); } assert.equal(dead, dies, other ? 'running from another noise' : 'running from the same noise'); }
});

const looks = (set = () => {}, seeds = 8) => Array.from({ length: seeds }, (_, i) => {
  const w = lab({ seed: i + 1 }), q = w.pour('water', 12, at(0, 0, 0), 12, null), b = who(w, 0, 0.4, { name: 'Bram Holt' }), p = who(w, 6, 0, { traits: { curious: 1, nervous: 0, clumsy: 9 } }); w.run(4); set(w, p, q);
  b.knock(20, w.emit('slipped', { at: b.pos, who: b, on: 'water', loud: 0.6 })); let near = 99, sent = null, back = 99; const steps = (s, f) => { for (let n = 0; n < s * 10; n++) { w.run(0.1); f(flat(p.pos, q.at)); } }; steps(8, d => { sent ??= p.goal?.why?.kind; near = Math.min(near, d); }); const came = flat(p.pos, b.pos), fell = of(w, 'slipped').some(e => e.who === p);
  if (!fell) { p.goTo(at(-6, 0, 0)); steps(9, d => { back = Math.min(back, d); }); } const r = { w, q, p, sent, near, came, fell, back, over: p.pos.x < -5 }; w.physics.free(); return r;
}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
test('whoever comes to look at a slip sees the puddle, stops at its edge, and walks round it afterwards too', () => { for (const { q, sent, near, came, fell, back, over } of looks()) { assert.equal(sent, 'slipped'); assert.ok(!fell); assert.ok(near >= q.r, `came within ${near.toFixed(2)} of the middle, the puddle is ${q.r.toFixed(2)} wide`); assert.ok(came < q.r + 1.6, `stopped ${came.toFixed(1)} m away`); assert.ok(back >= q.r && over, `on the way out within ${back.toFixed(2)}`); } });
const crosses = (p, q) => { let a = p.pos, near = 99; for (const b of p.path) { for (let i = 0; i <= 40; i++) near = Math.min(near, flat({ x: a.x + (b.x - a.x) * i / 40, z: a.z + (b.z - a.z) * i / 40 }, q.at)); a = b; } return p.path.length > 0 && near < q.r; };
test('they do not see it when they are drunk or when the lights are out, and nobody who runs watches the floor', () => {
  const dark = w => { w.rooms.get('lab').darkBy = w.emit('dark', { room: w.rooms.get('lab'), at: null }); }; for (const [why, set] of [['drunk', (w, p) => { p.drunk = 0.9; }], ['dark', dark]]) { const all = looks(set); assert.ok(all.every(r => r.sent === 'slipped'), why); assert.ok(all.filter(r => r.near < r.q.r).length >= 6, `${why}: ${all.map(r => r.near.toFixed(1))}`); }
  const w = lab(), q = w.pour('water', 12, at(0, 0, 0), 12, null), b = who(w, 0, 0.4, { name: 'Bram Holt' }), p = who(w, 6, 0), e = w.emit('slipped', { at: b.pos, who: b }); w.run(4); const through = how => { p.pos = at(6, 0, 0); p.goTo(at(-6, 0, 0), how); return crosses(p, q); }; p.goTo(at(3, 0, 0), { why: e }); assert.ok(!through({})); assert.ok(through({ run: true }));
});
test('a second puddle they have not been warned of still catches them, and so does the first when there is no way round', () => {
  const w = lab(), [q, far] = [0, 4].map(x => w.pour('water', 12, at(x, 0, 0), 12, null)), b = who(w, 0, 0.4, { name: 'Bram Holt' }), p = who(w, 9, 0); w.run(0.2); p.goTo(at(1, 0, 0), { why: w.emit('slipped', { at: b.pos, who: b }) }); assert.ok(crosses(p, far)); assert.ok(!crosses(p, q));
  const n = lab({ min: at(-14, 0, -1), max: at(14, 3, 1) }), m = n.pour('water', 12, at(0, 0, 0), 12, null), c = who(n, 0, 0, { name: 'Bram Holt' }), g = who(n, 9, 0); g.goTo(at(3, 0, 0), { why: n.emit('slipped', { at: c.pos, who: c }) }); assert.ok(g.goTo(at(-9, 0, 0))); assert.ok(crosses(g, m));
});
test('whoever knows of a puddle still steps into it to use something that stands there', () => { const w = lab(), t = w.add('writing_desk', at(0, 0, 0)); w.pour('water', 20, at(0, 0, 0), 12, null); const b = who(w, 0, 1.4, { name: 'Bram Holt' }), p = who(w, 6, 0); w.run(4); p.goTo(at(4, 0, 0), { why: w.emit('slipped', { at: b.pos, who: b }) }); assert.equal(p.minds.size, 1); p.goUse(t, t.def.draws[0]); assert.ok(p.path.length); assert.ok(t.gap({ ...p.path.at(-1), y: t.pos.y }) < 0.8, `stops ${t.gap({ ...p.path.at(-1), y: t.pos.y }).toFixed(1)} m away`); });
const gawk = (mess, from, z = 0.4, seeds = 8) => Array.from({ length: seeds }, (_, i) => { const w = lab({ seed: i + 1 }), q = mess(w), b = who(w, 0, z, { name: 'Bram Holt' }), p = who(w, from, 0, { traits: { curious: 1, nervous: 0, clumsy: 9 } }); w.run(0.1); b.knock(20, w.emit('slipped', { at: b.pos, who: b, loud: 0.6 })); let near = 99; for (let n = 0; n < 90; n++) { w.run(0.1); near = Math.min(near, flat(p.pos, q.at)); } const r = { r: q.r, near, moved: flat(p.pos, { x: from, z: 0 }), end: flat(p.pos, q.at), fell: of(w, 'slipped').some(e => e.who === p) }; w.physics.free(); return r; });
test('scattered pieces on the floor are seen like a puddle by whoever comes to look at a slip', () => { for (const { r, near, end, fell } of gawk(w => { const t = w.add('chess_set', at(0, 0, 0)); t.scattered = { r: 1.6, slip: 0.7, cause: w.emit('scatter', { thing: t, what: 'pieces' }) }; return { at: t.pos, r: 1.6 }; }, 6)) { assert.ok(!fell); assert.ok(near >= r, `within ${near.toFixed(2)}`); assert.ok(end < r + 1.6, `stopped ${end.toFixed(1)} m away`); } });
test('nobody wades into a spill as wide as the room to look at somebody who slipped in it, and who stands in it already stays put', () => { const flood = w => { const q = w.pour('water', 400, at(0, 0, 0), 12, null); q.r = 5; return q; }; for (const { r, near, end, fell } of gawk(flood, 7)) { assert.ok(!fell); assert.ok(near >= r, `within ${near.toFixed(2)}`); assert.ok(end < r + 1.6, `stopped ${end.toFixed(1)} m away`); } for (const { moved } of gawk(flood, 3.5, 3)) assert.ok(moved < 0.3, `walked ${moved.toFixed(1)} m through it`); });
