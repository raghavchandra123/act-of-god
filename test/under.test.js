import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { HOLD } from '../src/sim/uses.js';
import { tipsForward } from '../src/sim/roles.js';
import { sayLive } from '../src/sim/inspector.js';
import { at, lab, who, kinds, story } from './bench.js';

const WORK = ['repair', 'light', 'cook', 'clean'], flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hangs = d => (['ceiling', 'roof'].includes(d.mount) || d === THINGS.hotel_sign) && !d.drapes && !d.floats && d.parts.some(p => p.role === 'support'), joys = d => d.draws.filter(v => HOLD[v] && !WORK.includes(v) && !(v === 'ride' && d.tour));
const HANGING = Object.entries(THINGS).filter(([, d]) => hangs(d) && joys(d).length), high = (type, d) => (d.mount !== 'ceiling' ? 6 : 4.4 - d.size[1]), hurt = (w, p) => !!p.dead || w.events.some(e => e.kind === 'hurt' && e.who === p);
const using = (w, p, t, verb, s = 12) => { p.goUse(t, verb); for (let i = 0; i < s * 4 && p.using?.thing !== t; i++) w.run(0.25); if (p.using) p.using.left = 60; w.run(0.3); return p.using?.thing === t; };
const off = (t, p) => { const c = Math.abs(Math.cos(t.yaw)), s = Math.abs(Math.sin(t.yaw)); return Math.max(Math.abs(p.pos.x - t.pos.x) - t.half.x * c - t.half.z * s, Math.abs(p.pos.z - t.pos.z) - t.half.x * s - t.half.z * c); };

for (const [type, d] of HANGING) for (const verb of joys(d)) test(`${verb} ${type}: they stand under it, and it lands on them`, () => {
  let under = 0, hits = 0; const n = 10; for (let seed = 1; seed <= n; seed++) {
    const w = lab({ seed }), t = w.add(type, at(0, high(type, d), 0), { yaw: seed % 3 ? 0 : 1.2 }), p = who(w, seed % 2 ? 5 : -5, 3 - seed % 6); w.run(0.2); assert.ok(using(w, p, t, verb), `seed ${seed} never got there`); if (off(t, p) < 0.25) under++;
    for (const s of t.supports()) w.shoot(t, s.name, at(0.1, 0, -1)); w.run(3); if (hurt(w, p)) hits++; w.physics.free();
  }
  assert.equal(under, n); assert.ok(hits >= 9, `hit ${hits} of ${n}`);
});
test('with a table in the way they take the nearest free place that is still under it', () => {
  for (let seed = 1; seed <= 6; seed++) { const w = lab({ seed }), table = w.add('writing_desk', at(0, 0, 0)), t = w.add('chandelier', at(0, 5, 0)), p = who(w, 6, seed - 3); w.run(0.3); assert.ok(using(w, p, t, 'admire')); assert.ok(off(t, p) < 0.25, `seed ${seed} is ${off(t, p)} out`); assert.ok(off(table, p) > 0.1, `seed ${seed} stands in the desk`); w.physics.free(); }
});
test('several people under one thing do not stand in each other', () => { const w = lab(), t = w.add('disco_ball', at(0, 5, 0)), all = [who(w, 5, 0), who(w, -5, 1), who(w, 0, 6), who(w, 0, -6)]; w.run(0.2); for (const p of all) p.goUse(t, 'dance'); w.run(8); all.forEach((p, i) => { assert.equal(p.using?.thing, t); for (const q of all.slice(i + 1)) assert.ok(flat(p.pos, q.pos) > 0.45); }); });
test('whoever has to work on it still stands where they stood', () => { const w = lab(), t = w.add('ceiling_fan', at(0, 4, 0)), p = who(w, 5, 0, { role: 'engineer' }); w.run(0.2); assert.ok(using(w, p, t, 'repair')); assert.ok(Math.abs(flat(p.pos, t.pos) - t.half.x - 0.55) < 0.3); });

const wreck = (type, y, verb, act) => { const w = lab(), t = w.add(type, at(0, y, 0)), p = who(w, 0.3, 5); w.run(0.3); assert.ok(using(w, p, t, verb), `${type} ${verb}`); const n = w.events.length; act(w, t, p); return { w, t, p, seen: () => w.events.slice(n).filter(e => e.who === p).map(e => e.kind) }; };
test('nobody goes on admiring what has just fallen, broken, tipped over or been moved: up close they start and step back', () => {
  for (const [name, r] of Object.entries({ fallen: wreck('oil_painting', 1.6, 'admire', (w, t) => w.shoot(t, Object.values(t.parts).find(p => p.role === 'support').name)), broken: wreck('mirror', 1.4, 'look', (w, t) => w.shoot(t, Object.values(t.parts).find(p => p.role === 'shatter').name)), tipped: wreck('suit_of_armour', 0, 'admire', (w, t) => w.topple(t, at(1, 0, 0.1), w.emit('test'))), moved: wreck('marble_bust', 0, 'admire', (w, t) => t.body.setTranslation(at(1.3, 0.5, 0), true)) })) {
    const from = { ...r.p.pos }; r.w.run(3.5); assert.ok(r.p.using === null, `${name}: still at it`); if (r.p.able) { assert.ok(r.seen().includes('startled'), `${name}: ${r.seen()}`); assert.ok(flat(r.p.pos, from) > 0.7, `${name}: moved ${flat(r.p.pos, from)}`); } r.w.physics.free();
  }
});
test('from further off they only turn to look at the pieces', () => { const { w, t, p, seen } = wreck('oil_painting', 1.6, 'admire', (w, t, p) => { p.pos = at(0.3, 0, 6); w.run(0.1); w.shoot(t, Object.values(t.parts).find(q => q.role === 'support').name); }); w.run(1.5); assert.equal(p.using, null); assert.ok(p.glance || p.reaction, 'no look at all'); assert.ok(!seen().includes('startled')); assert.ok(flat(p.pos, at(0.3, 0, 6)) < 0.1); });
test('and nothing sends them back to it, except a reason or a job', () => {
  const w = lab(), t = w.add('chandelier', at(0, 4, 0)), p = who(w, 5, 0); w.run(0.2); assert.ok(p.options().some(o => o.thing === t)); w.shoot(t, 'chain'); w.run(3); assert.ok(!p.options().some(o => o.thing === t)); assert.equal(p.goUse(t, 'admire'), false); assert.equal(p.goal, null); assert.ok(p.goUse(t, 'look', { why: w.emit('test') })); assert.ok(p.goUse(t, 'repair'));
});
test('icicle spikes drop straight down, several at once, on whoever is below and on nobody else', () => {
  let hits = 0; for (let seed = 1; seed <= 10; seed++) { const w = lab({ seed }), t = w.add('icicles', at(0, seed % 2 ? 3.6 : 7.6, 0)), p = who(w, 5, 0), clear = [who(w, 0, -3), who(w, 0.2, 3), who(w, 2.2, 0)]; w.run(0.2); assert.ok(using(w, p, t, 'admire')); w.shoot(t, 'spikes', at(0, 0, -1)); w.run(0.2); assert.ok(!hurt(w, p), 'they need time to fall'); w.run(2); if (hurt(w, p)) hits++; for (const q of clear) assert.ok(!hurt(w, q), `seed ${seed} hit a bystander`); assert.ok(t.fixed); if (p.dead) { assert.equal(p.dead.how, 'stabbed'); assert.match(story(w, p), /icicles/); } w.physics.free(); } assert.ok(hits >= 9, `hit ${hits} of 10`);
});
test('icicles that come down whole break where they land and stab nobody across the room', () => { for (let seed = 1; seed <= 6; seed++) { const w = lab({ seed }), t = w.add('icicles', at(0, 5, 0)), far = [who(w, 0, -4), who(w, 3.5, 0), who(w, 0, 4)]; w.run(0.2); w.shoot(t, 'roots'); w.run(2); assert.ok(kinds(w).includes('shatter')); assert.ok(!kinds(w).includes('blade_flies')); assert.ok(far.every(p => !hurt(w, p))); w.physics.free(); } });

for (const [type, verb] of [['bookcase', 'look'], ['wardrobe', 'open'], ['suit_of_armour', 'admire'], ['grandfather_clock', 'look']]) test(`${type}: tipped towards whoever stands at it, it lands on them`, () => {
  let hits = 0; for (let seed = 1; seed <= 10; seed++) { const w = lab({ seed }), t = w.add(type, at(0, 0, 0)), p = who(w, seed % 2 ? 4 : -4, seed - 5); w.run(0.3); assert.ok(using(w, p, t, verb)); w.topple(t, { x: p.pos.x - t.pos.x, y: 0, z: p.pos.z - t.pos.z }, w.emit('test')); w.run(3); if (hurt(w, p)) hits++; w.physics.free(); } assert.ok(hits >= 9, `hit ${hits} of 10`);
});
test('what stands with its back to a wall comes forward when it is shot from the front, onto whoever stands there', () => {
  for (const [type, part, verb] of [['bookcase', 'wall bracket', 'read'], ['suit_of_armour', 'stand', 'admire'], ['wardrobe', 'front foot', 'open']]) {
    let hits = 0; for (let seed = 1; seed <= 10; seed++) { const w = lab({ seed }), d = THINGS[type].size[2] / 2, t = w.add(type, at(0, 0, -14 + d + 0.05)), p = who(w, seed % 2 ? 6 : -6, seed - 12); w.run(0.3); assert.ok(using(w, p, t, verb)); assert.ok(p.pos.z > t.pos.z + t.half.z && Math.abs(p.pos.x - t.pos.x) < t.half.x, `${type}: not in front of it`); w.shoot(t, part, at(0.1, -0.05, -1)); w.run(3); assert.ok(t.pos.z > -14, `${type} went into the wall`); if (hurt(w, p)) hits++; w.physics.free(); } assert.ok(hits >= 9, `${type}: hit ${hits} of 10`);
  }
});
test('the scope can say beforehand that it falls forward, and the report says why it did', () => {
  const w = lab(), back = (type, x) => { const t = w.add(type, at(x, 0, -14 + THINGS[type].size[2] / 2 + 0.05)); return t; }, wall = back('bookcase', -8), open = w.add('bookcase', at(0, 0, 0)), robe = w.add('wardrobe', at(4, 0, 0)), clock = back('grandfather_clock', 8), lamp = w.add('chandelier', at(9, 5, 5)); w.run(0.3);
  assert.equal(tipsForward(wall, wall.parts['wall bracket']), true); assert.equal(tipsForward(open, open.parts['wall bracket']), false); assert.equal(tipsForward(robe, robe.parts['front foot']), true); assert.equal(tipsForward(clock, clock.parts['left foot']), true); assert.equal(tipsForward(lamp, lamp.supports()[0]), false);
  for (const [t, part, words] of [[wall, 'wall bracket', 'With the wall behind it, the bookcase fell forward.'], [open, 'wall bracket', 'The bookcase toppled.'], [robe, 'front foot', 'The wardrobe fell forward.']]) { w.shoot(t, part, at(0.05, -0.05, -1)); w.run(0.2); assert.equal(sayLive(w.events.findLast(e => e.kind === 'topple' && e.thing === t)), words); }
});
test('in the open it still goes the way it was hit', () => { const w = lab(), t = w.add('bookcase', at(0, 0, 0)); w.run(0.3); w.shoot(t, 'wall bracket', at(0, 0, -1)); w.run(2); assert.ok(t.pos.z < -0.5); });
test('a curtain that is cut down knocks down and covers whoever is standing at it, and never kills', () => {
  for (const [type, verb, y] of [['stage_curtain', 'look', 0], ['stage_curtain', 'look', 4], ['long_curtains', 'open', 0]]) { let hits = 0; for (let seed = 1; seed <= 10; seed++) { const w = lab({ seed }), t = w.add(type, at(0, y, -13.7)), p = who(w, seed % 2 ? 6 : -6, seed / 2 - 13), far = who(w, 0, -8); w.run(0.3); assert.ok(using(w, p, t, verb)); assert.ok(off(t, p) < 0.5, `${type}: ${off(t, p)} m away`); w.shoot(t, t.supports()[0].name, at(0.1, -0.05, -1)); w.run(3); const own = w.events.filter(e => e.kind === 'covered'); if (own.some(e => e.who === p)) { hits++; assert.ok(p.down > 3); assert.match(sayLive(own[0]), /Ada Quill was knocked down under the .*curtain/); } assert.ok(!p.dead, `${type} killed`); assert.ok(own.length <= 1 && !hurt(w, far) && !kinds(w).includes('hurt')); w.run(12); assert.ok(p.able, 'they get up again'); w.physics.free(); } assert.ok(hits >= 9, `${type}: hit ${hits} of 10`); }
});
test('people look at what hangs on a wall from in front of it', () => { for (let seed = 1; seed <= 5; seed++) { const w = lab({ seed }), t = w.add('oil_painting', at(0, 1.5, -13.9)), p = who(w, 7 - seed * 2, -12); w.run(0.2); assert.ok(using(w, p, t, 'admire')); assert.ok(Math.abs(p.pos.x - t.pos.x) < t.half.x && p.pos.z - t.pos.z > 0.5 && p.pos.z - t.pos.z < 0.9, `${p.pos.x} ${p.pos.z}`); w.physics.free(); } });
