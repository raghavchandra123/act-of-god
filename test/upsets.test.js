import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { inspect, say } from '../src/sim/inspector.js';
import { spillHand } from '../src/sim/uses.js';
import { soak } from '../src/sim/fields.js';
import { describe } from '../src/play/describe.js';
import { Person } from '../src/sim/person.js';
import { at, lab, who, doing, kinds, mine, hotel } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), shot = w => w.emit('shot', { at: at(12, 0, -12) }), told = w => w.events.map(say).filter(Boolean).join(' '), of = (w, kind) => w.events.filter(e => e.kind === kind), first = t => Object.keys(t.parts)[0];

test('snow-cannon: switched on, it pushes chairs and people along, blows out a candle and leaves slippery snow', () => {
  const w = lab({ outdoors: true }), t = w.add('snow_cannon', at(0, 0, -4)), chair = w.add('dining_chair', at(0.3, 0, 1)), candle = w.add('floor_candle', at(-0.4, 0, 3)), aside = w.add('dining_chair', at(6, 0, 0)), p = who(w, 0, -1); w.run(0.5); const was = { ...chair.pos }, still = { ...aside.pos }; w.shoot(t, 'switch'); w.run(8);
  assert.ok(chair.pos.z - was.z > 0.3, `the chair moved ${(chair.pos.z - was.z).toFixed(2)}`); assert.ok(flat(aside.pos, still) < 0.05); assert.equal(candle.lit, false); const e = of(w, 'blown_over')[0]; assert.ok(e, 'nobody was blown over'); assert.ok(mine(w, e)); assert.ok(p.pos.z > -0.9); assert.ok(w.puddles.some(q => q.snow && q.frozen)); assert.match(told(w), /covered the floor in snow/);
});
test('snow-cannon: turned towards someone, it reaches them; pointed away it does not', () => { for (const turned of [false, true]) { const w = lab({ outdoors: true }), t = w.add('snow_cannon', at(0, 0, -4)), p = who(w, Math.sin(0.6) * 4, -4 + Math.cos(0.6) * 4); w.shoot(t, 'switch'); if (turned) w.shoot(t, 'swivel', { x: 1, y: 0, z: -0.2 }); w.run(5); assert.equal(of(w, 'blown_over').length > 0, turned); assert.ok(!p.dead); } });
test('wind feeds a big fire and carries it downwind', () => {
  const run = blows => { const w = lab({ outdoors: true, temp: 15 }), t = w.add('snow_cannon', at(0, 0, -6)), fire = w.add('bookcase', at(0, 0, 0)), next = w.add('gift_pile', at(0, 0, 2.4)); w.ignite(fire, shot(w)); if (blows) w.shoot(t, 'switch'); for (let i = 0; i < 40 && !next.burning && !next.gone; i++) w.run(0.5); return !!next.burning || next.gone; };
  assert.equal(run(true), true, 'the fire did not travel'); assert.equal(run(false), false, 'it travels without wind too');
});
const beside = () => { const w = lab(); w.addRoom({ id: 'next', min: { x: 14, y: 0, z: -14 }, max: { x: 24, y: 9, z: 14 } }); w.link('lab', 'next', at(14, 0, 0)); return w; };
test('a ceiling fan turns over a quiet room without stirring it, and sends loose paper and smoke outwards', () => {
  const w = beside(); w.add('ceiling_fan', at(0, 3, 0)); const candle = w.add('candelabra', at(0.5, 0, 0.5)), page = w.add('secret_letter', at(0.6, 0, 0)), p = who(w, 0, 1); w.run(1); const n = w.events.length, was = { ...page.pos }; w.run(15);
  assert.equal(w.events.length, n, kinds(w).slice(n).join(' ')); assert.ok(candle.lit); assert.ok(flat(page.pos, was) < 0.02); assert.ok(flat(p.pos, at(0, 0, 1)) < 0.02); page.cause = shot(w); w.run(4); assert.ok(flat(page.pos, was) > 0.3, `the page moved ${flat(page.pos, was).toFixed(2)}`);
  const spread = on => { const w = beside(); w.add('ceiling_fan', at(0, 3, 0), { on }); w.rooms.get('lab').air.smoke = 100; w.run(6); return w.rooms.get('next').air.smoke; }; assert.ok(spread(true) > spread(false) * 1.3);
});

test('empty-hand: a hand that is hit drops whatever it holds, and it lands', () => {
  for (const [type, verb, lands] of [['wine_glass', 'drink', 'spill'], ['champagne_bottle', 'drink', 'spill'], ['serving_tray', 'drink', 'spill'], ['whisky_cask', 'drink', 'spill'], ['dinner_plate', 'eat', 'shatter'], ['suitcase', 'carry', 'dropped'], ['ashtray', 'smoke', 'dropped']]) {
    const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 1.4, 0, { traits: { smoker: true, curious: 0, nervous: 0 } }); w.run(0.3); assert.ok(doing(w, p, t, verb), `${type}: never got to ${verb}`); const from = w.events.length; w.shootPerson(p, 'hand'); w.run(1.5); const now = w.events.slice(from), e = now.find(e => e.kind === 'dropped');
    assert.ok(!p.dead, `${type}: ${p.dead?.how}`); assert.ok(e, `${type}: nothing was dropped`); assert.ok(mine(w, e)); assert.ok(say(e)); assert.ok(now.some(e => e.kind === lands), `${type}: ${now.map(e => e.kind).join(' ')}`); assert.ok(now.some(e => e.kind === 'startled')); if (type === 'ashtray') assert.ok(w.embers.length); w.physics.free();
  }
});
test('empty-hand: what the picture shows in the hand drops too, though the rules knew nothing of it', () => {
  for (const what of ['glass', 'cigarette', 'book', 'handset', 'spanner', 'cloth', 'canape', 'plate', 'pistol', 'cue', 'ladle', 'lighter', 'bauble', 'can', 'pole']) { const w = lab(), p = who(w, 0, 0), e = spillHand(w, p, shot(w), what); w.run(0.3); assert.equal(e.kind, 'dropped'); assert.equal(e.what, what); assert.match(say(e), /^Ada Quill dropped (a|the) /); assert.equal(w.puddles[0]?.fluid, { glass: 'champagne', can: 'water' }[what], what); assert.equal(w.embers.length > 0, ['cigarette', 'lighter'].includes(what), what); w.physics.free(); }
});
test('a hand with nothing in it is only grazed', () => { const w = lab(), p = who(w, 0, 0); w.shootPerson(p, 'hand'); w.run(1); assert.ok(kinds(w).includes('near_miss') && !kinds(w).includes('dropped')); assert.ok(!p.dead); });

test('near-miss: a bullet close by makes people jump, and one across the room does not', () => {
  const w = lab(), t = w.add('marble_bust', at(0, 0, 0)), p = who(w, 1.8, 0), q = who(w, 8, 0, { name: 'Bram Holt' }); w.run(0.3); w.shoot(t, first(t)); w.run(0.5); const e = of(w, 'startled').filter(e => e.cause.kind === 'shot'); assert.ok(e.length === 1 && e[0].who === p); assert.ok(mine(w, e[0])); assert.ok(q.able);
});
test('near-miss: whoever is drinking drops the glass', () => { const w = lab(), cask = w.add('whisky_cask', at(0, 0, 0)), p = who(w, 1.6, 0); w.run(0.3); assert.ok(doing(w, p, cask, 'drink')); w.emit('shot', { at: at(p.pos.x + 0.6, 1.6, p.pos.z), part: 'wall', loud: 0.45 }); w.run(1); const e = of(w, 'dropped')[0]; assert.ok(e); assert.equal(e.cause.kind, 'startled'); assert.ok(mine(w, e)); });
test('wary: three scares within a minute send a bystander to another part of the room, at a walk, and nobody else; two do not, nor a third that comes too late', () => {
  for (const [waits, leaves] of [[[5], false], [[5, 5], true], [[5, 70], false], [[35, 35], false]]) {
    const w = lab(), p = who(w, 1, 0), q = who(w, -9, 6, { name: 'Bram Holt' }), drawn = who(w, -0.5, -0.5, { name: 'Cora Vane', traits: { curious: 0.5, nervous: 0.3 } }), hole = at(0, 0.4, -0.5), scare = () => w.emit('shot', { at: hole, part: 'wall', loud: 0.45 }); scare(); for (const s of waits) { w.run(s); scare(); } w.run(9); const e = of(w, 'wary'); assert.ok(of(w, 'lured').every(l => l.who === drawn)); assert.equal(e.length, leaves ? 1 : 0, `after ${waits} s`); assert.ok(!kinds(w).includes('flees')); assert.ok(flat(q.pos, at(-9, 0, 6)) < 0.1);
    if (leaves) { assert.ok(flat(p.pos, hole) > 3.9, `still ${flat(p.pos, hole).toFixed(1)} m away`); assert.ok(mine(w, e[0])); assert.match(say(e[0]), /Ada Quill/); } else assert.ok(flat(p.pos, at(1, 0, 0)) < 0.1);
  }
});
test('wary: everything one shot sets off is one scare', () => {
  const w = lab(), p = who(w, 1, 0), shot = () => w.emit('shot', { at: at(0, 1.4, -0.5), part: 'wall', loud: 0.45 }), jolt = cause => w.emit('startled', { at: p.pos, who: p, cause: w.emit('topple', { at: at(0, 1, -0.5), cause }) }); let e = shot(); for (const s of [1, 1, 8]) { w.run(s); jolt(e); } e = shot(); w.run(1); jolt(e); w.run(3); assert.equal(of(w, 'wary').length, 0); jolt(null); w.run(3); assert.equal(of(w, 'wary').length, 1);
});
for (const [type, verb, loosen, set] of [['treadmill', 'exercise', 'cable', 'speed dial'], ['grand_piano', 'play', 'strings', 'lid prop'], ['deep_fryer', 'cook', 'thermostat', 'tap']]) test(`${type}: loosened with one shot and set off with another ten seconds later, it still has the same person at it`, () => {
  const w = lab(), t = w.add(type, at(0, 0, 0)), p = who(w, 3, 0); w.run(0.3); assert.ok(doing(w, p, t, verb)); w.shoot(t, loosen); w.run(10); assert.ok(p.using?.thing === t, 'gone before the second shot'); w.shoot(t, set); w.run(3); assert.equal(of(w, 'wary').length, 0); assert.ok(of(w, 'startled').length > 0, 'not close enough to notice');
});
test('near-miss: a startled hand slips while shaving', { skip: !THINGS.shaving_stand }, () => { const w = lab(), t = w.add('shaving_stand', at(0, 0, 0)), p = who(w, 1.6, 0); w.run(0.3); assert.ok(doing(w, p, t, 'shave')); w.run(1.5); w.emit('shot', { at: at(p.pos.x + 1, 1.5, p.pos.z), part: 'wall', loud: 0.45 }); w.run(1); assert.equal(p.dead?.how, 'cut their own throat'); assert.ok(mine(w, p.dead.event)); });

test('tipped-coals: something lit that goes over throws its fire the way it falls', () => {
  for (const [type, part] of [['floor_candle', 'stand'], ['fire_pit', 'bowl'], ['candelabra', 'stem']]) { const w = lab({ temp: 15 }), t = w.add(type, at(0, 0, 0)), h = t.half, paper = w.add('gift_pile', at(0, 0, -(Math.max(h.x, h.z) + h.y + 1))); w.run(0.3); assert.ok(t.lit); w.shoot(t, part); w.run(1.2); const e = of(w, 'embers')[0]; assert.ok(e, `${type} kept its fire`); assert.ok(mine(w, e)); const own = w.embers.filter(m => m.cause === e); assert.ok(own.length >= 3); assert.ok(own.every(m => m.at.z < t.pos.z + 0.1), `${type} threw it backwards`); w.run(12); assert.ok(paper.burning || paper.gone || paper.burned, `${type}: the presents never caught (${paper.temp.toFixed(0)} degrees)`); w.physics.free(); }
});
test('tipped-coals: a wet or an unlit one throws nothing', () => { for (const how of ['wet', 'out']) { const w = lab(), t = w.add('floor_candle', at(0, 0, 0)); w.run(0.2); if (how === 'wet') soak(w, t, 1, null); else t.lit = false; w.shoot(t, 'stand'); w.run(2); assert.equal(of(w, 'embers').length, 0, how); } });

const stage = (side = 1) => { const w = lab(), lamp = w.add('spotlight', at(0, 4, -8), { yaw: -0.6 * side }); return { w, lamp, aim: () => w.shoot(lamp, 'swivel', { x: side, y: 0, z: -0.2 }) }; };
test('dazzle: a spotlight turned on someone makes them step back', () => { const { w, aim } = stage(), p = who(w, 0, -3), q = who(w, 6, -3, { name: 'Bram Holt' }); w.run(3); assert.equal(of(w, 'dazzled').length, 0); aim(); w.run(3); const e = of(w, 'dazzled'); assert.equal(e.length, 1); assert.ok(e[0].who === p); assert.ok(mine(w, e[0])); assert.ok(p.pos.z > -2.5); assert.ok(p.blind > w.time - 3); assert.ok(flat(q.pos, at(6, 0, -3)) < 0.1); assert.match(say(e[0]), /shone straight/); });
test('dazzle: a mirror throws the beam on to someone the lamp itself does not reach', () => { const { w, aim } = stage(-1), glass = w.add('mirror', at(0, 1, 0), { yaw: Math.PI + 0.5 }), n = { x: Math.sin(glass.yaw), z: Math.cos(glass.yaw) }, dot = n.z, out = { x: -2 * dot * n.x, z: 1 - 2 * dot * n.z }, p = who(w, out.x * 3, out.z * 3); w.run(1); aim(); w.run(3); const e = of(w, 'dazzled').find(e => e.who === p); assert.ok(e, 'the light went nowhere'); assert.ok(e.by === glass); assert.match(say(e), /mirror threw the light/); });
test('dazzle: a broken mirror throws nothing, a mirror ball throws it everywhere', () => { for (const type of ['mirror', 'disco_ball']) { const { w, aim } = stage(), t = w.add(type, at(0, type === 'mirror' ? 1 : 4, 0), type === 'mirror' ? { yaw: Math.PI + 0.5 } : {}), folk = [who(w, 2.5, 1), who(w, 3, -1, { name: 'Bram Holt' })]; if (type === 'mirror') { w.shoot(t, 'glass'); w.run(1); } aim(); w.run(2); assert.equal(of(w, 'dazzled').filter(e => e.by === t).length, type === 'mirror' ? 0 : folk.length, type); } });
test('dazzle: whoever is drinking drops the glass', () => { const { w, lamp, aim } = stage(), cask = w.add('whisky_cask', at(0, 0, -4)), p = who(w, 0.3, -2.6); w.run(0.3); assert.ok(doing(w, p, cask, 'drink')); lamp.yaw = Math.atan2(p.pos.x - lamp.pos.x, p.pos.z - lamp.pos.z) - 0.6; aim(); w.run(2); const e = of(w, 'dropped')[0]; assert.ok(e); assert.equal(e.cause.kind, 'dazzled'); assert.ok(mine(w, e)); });
test('dazzle: stepping back into a stool is a fall', () => { const { w, aim } = stage(), p = who(w, 0, -3); w.add('bar_stool', at(0, 0, -2.2)); w.run(0.5); aim(); w.run(1.2); assert.ok(p.down > 0 || p.dead); assert.ok(mine(w, p.dead?.event ?? p.downCause)); });

const corded = THINGS.security_camera.parts.some(p => p.role === 'cable');
const watched = () => { const w = lab({ outdoors: true }), cam = w.add('security_camera', at(0, 3, -8)), inView = w.add('porcelain_vase', at(0.6, 0, 0)), aside = w.add('porcelain_vase', at(9, 0, -7)), p = who(w, 0, 1, { name: 'Bram Holt' }); w.run(0.3); return { w, cam, inView, aside, p, die: (t, make = cause => w.emit('slipped', { at: p.pos, who: p, cause })) => { w.shoot(t, first(t)); p.die('fell', make(of(w, 'shot').at(-1))); return inspect(w, p, []).evidence.filter(e => /^The security camera/.test(e.text)); } }; };
const turnAway = s => { for (let i = 0; i < 2; i++) { s.w.shoot(s.cam, 'swivel', { x: -1, y: 0, z: -0.2 }); s.w.run(1.2); } };
test('footage: a camera that sees the shot tells on you, and one that sees only the accident clears you', () => {
  const a = watched(), [seen] = a.die(a.inView); assert.ok(seen?.points > 0, JSON.stringify(seen)); assert.match(seen.text, /porcelain vase jump all by itself/); const b = watched(), [clear] = b.die(b.aside); assert.ok(clear?.points < 0, JSON.stringify(clear)); assert.match(clear.text, /shows all of it\. Nobody laid a hand on Bram Holt/);
});
test('footage: it names whoever stood close by, and shows whoever did it', () => {
  const a = watched(); who(a.w, 1.5, 1, { name: 'Cora Vane' }).yaw = -Math.PI / 2; assert.match(a.die(a.aside)[0].text, /Cora Vane was standing close by and never touched Bram Holt/);
  const b = watched(), c = who(b.w, 1.5, 1, { name: 'Cora Vane' }), [deed] = b.die(b.aside, cause => b.w.emit('shove', { at: b.p.pos, who: c, with: b.p, cause })); assert.match(deed.text, /shows Cora Vane shoving Bram Holt/); assert.ok(deed.points < 0);
  const d = watched(), e = who(d.w, -9, -7, { name: 'Cora Vane' }), [end] = d.die(d.aside, cause => d.w.emit('slipped', { at: d.p.pos, who: d.p, cause: d.w.emit('argument', { at: e.pos, who: e, with: d.p, cause }) })); assert.match(end.text, /not what Cora Vane had done before/); assert.doesNotMatch(end.text, /laid a hand/);
});
test('footage: a quarrel that only sent someone elsewhere is still not called nothing', () => { const s = watched(), c = who(s.w, -9, -7, { name: 'Cora Vane' }), [end] = s.die(s.aside, cause => s.w.emit('slipped', { at: s.p.pos, who: s.p, cause: s.w.emit('startled', { at: s.p.pos, who: s.p, cause: s.w.emit('argument', { at: c.pos, who: c, with: s.p, cause }) }) })); assert.match(end.text, /not what Cora Vane had done before/); });
test('footage: a camera broken, turned away or without power beforehand has nothing to show', () => {
  for (const [how, spoil, text] of [['lens', s => s.w.shoot(s.cam, 'lens'), /not working/], ['swivel', turnAway, /pointing the other way/], ['power', s => { for (const c of s.w.circuits.values()) c.on = false; }, /not working/], ...(corded ? [['cable', s => s.w.shoot(s.cam, 'cable'), /not working/]] : [])]) { const s = watched(); spoil(s); s.w.run(0.5); const e = s.die(s.inView); assert.equal(e.length, 1, how); assert.equal(e[0].points, 0, how); assert.match(e[0].text, text, how); }
});
test('footage: a camera that comes off the wall tears its cable', { skip: !corded }, () => { const { w, cam } = watched(); w.shoot(cam, 'bracket'); assert.ok(cam.parts.cable.broken && cam.cut && !cam.fixed); const e = of(w, 'live_end')[0]; assert.ok(e && w.chain(e).some(e => e.kind === 'snap')); });
test('footage: the scope says what the camera films, and that it films nothing once it is off, broken or turned away', () => { const s = watched(), note = () => describe(s.w, s.cam, 'swivel').note; assert.match(note(), /Films the porcelain vase/); turnAway(s); assert.match(note(), /Films nothing now/); const b = watched(); b.w.shoot(b.cam, 'lens'); assert.match(describe(b.w, b.cam, 'lens').note, /Broken\. Films nothing now/); });

test('hidden-things: whatever hides something spills it when it breaks open or goes over', () => {
  for (const [type, part] of [['suitcase', 'lock'], ['gift_pile', 'ribbon'], ['globe', 'axis pin'], ['snowman', 'body'], ['humidor', 'lock'], ['writing_desk', 'drawer lock']]) { const w = lab(), t = w.add(type, at(0, 0, 0)); w.run(0.3); assert.ok(!kinds(w).includes('scatter')); w.shoot(t, part); w.run(1.5); const e = of(w, 'scatter')[0]; assert.ok(e, `${type}: ${kinds(w).join(' ')}`); assert.ok(mine(w, e)); assert.ok(t.scattered.slip > 0); assert.match(say(e), /hidden in the/); w.physics.free(); }
});

test('noise goes out through a broken window as if there were no wall', () => {
  for (const broken of [false, true]) {
    const w = hotel(), g = w.panes.find(g => g.room.id === 'dining' && Math.abs(g.z) < 0.1 && g.y0 < 0.5), x = (g.x0 + g.x1) / 2; w.run(0.1); if (broken) w.breakPane(g, null, 1, w.emit('test'), at(x, 1, 0), 5); w.run(3);
    const p = new Person(w, { name: 'Ada Quill', traits: { curious: 1, nervous: 0 }, at: at(x, 0, 3.5) }); p.wander = false; w.people.push(p); w.run(0.2); assert.equal(p.room.id, 'terrace'); const e = w.emit('bang', { at: at(x, 1, -3), room: g.room, loud: 0.8 }); w.run(0.6); assert.equal(of(w, 'investigates').some(i => i.who === p && i.cause === e), broken, broken ? 'did not hear it' : 'heard it through the glass'); w.physics.free();
  }
});

const spruce = (more = {}) => { const w = lab(more), t = w.add('christmas_tree', at(0, 0, 0)); w.run(0.5); return { w, t }; }, hung = t => t.parts.baubles.left ?? t.def.loses.baubles;
test('tree-star: the star falls alone, and knocks down whoever stands below', () => {
  const { w, t } = spruce(), all = hung(t), p = who(w, 0.2, -1.9), aside = who(w, 5, 0, { name: 'Bram Holt' }); w.shoot(t, 'star'); w.run(0.5); assert.ok(!p.down, 'it falls, it does not jump'); w.run(1.5); assert.ok(t.parts.star.broken); assert.equal(hung(t), all); assert.equal(of(w, 'comes_off').length, 0); assert.equal(of(w, 'shatter').length, 0);
  const e = of(w, 'hurt')[0]; assert.ok(e?.who === p); assert.ok(!p.dead); assert.ok(mine(w, e)); assert.ok(!aside.down); assert.match(told(w), /The star was knocked off the Christmas tree\./);
});
test('tree-star: with nobody below it lands on the floor beside the tree', () => { const { w, t } = spruce(); w.shoot(t, 'star', { x: 1, y: 0, z: 0 }); const e = of(w, 'knocked_off')[0]; assert.ok(e.flew.to.x > t.half.x && e.flew.to.x < t.half.x + 2); assert.ok(e.flew.to.y < 0.3); assert.ok(e.late > 0.8 && e.late < 1.2); w.run(2); assert.equal(of(w, 'hurt').length, 0); });
test('tree-baubles: a bullet breaks only the bauble it hits', () => {
  const { w, t } = spruce(), all = hung(t); for (let i = 1; i <= 3; i++) { w.shoot(t, 'baubles'); w.run(1); assert.equal(hung(t), all - i); } assert.ok(!t.parts.baubles.broken); assert.ok(t.shards); assert.ok(of(w, 'comes_off').every(e => e.n === 1 && e.burst && !e.drops.length)); assert.match(told(w), /One of the baubles on the Christmas tree broke\./);
  for (let i = 0; i < all; i++) w.shoot(t, 'baubles'); assert.equal(hung(t), 0); assert.ok(t.parts.baubles.broken);
});
test('tree-baubles: left alone the tree keeps them, tipped over it loses a few at a time, each falling to its own place', () => {
  const { w, t } = spruce(), all = hung(t); w.run(5); assert.equal(hung(t), all); w.shoot(t, 'trunk stand'); w.run(0.2); const e = of(w, 'comes_off')[0]; assert.ok(e, 'none fell'); assert.ok(e.n >= 3 && e.n <= 5); assert.equal(e.drops.length, e.n); assert.equal(hung(t), all - e.n); assert.ok(!e.burst); assert.ok(mine(w, e));
  for (const d of e.drops) { assert.ok(d.from.y > d.to.y + 0.5, 'it has to fall'); assert.ok(Math.abs(d.to.y) < 0.01); assert.ok(d.late > 0.2 && d.late < 1.1); assert.ok(flat(d.from, d.to) < 1.2); } w.run(6); assert.ok(of(w, 'comes_off').length > 1, 'landing shakes more off'); assert.ok(hung(t) > all * 0.3, `${hung(t)} of ${all} left`); assert.ok(!t.parts.baubles.broken); assert.ok(t.scattered); assert.match(told(w), /Baubles came off the Christmas tree\./);
});
test('tree-baubles: whoever one lands on jumps and drops the glass, and people slip on the ones that roll about', () => {
  const { w, t } = spruce(), p = who(w, 1.9, 0), e = w.emit('comes_off', { thing: t, part: 'baubles', n: 1, drops: [{ from: at(1.8, 2, 0), to: at(1.9, 0, 0.1), late: 0.6 }], cause: shot(w) }); p.idle = 60; w.run(0.4); assert.equal(of(w, 'startled').length, 0); w.run(0.4); const s = of(w, 'startled')[0]; assert.ok(s?.who === p); assert.ok(s.cause === e); w.run(0.5);
  let fell = 0; for (let seed = 1; seed <= 12; seed++) { const { w, t } = spruce({ seed }), q = who(w, -4, 1.7); w.emit('comes_off', { thing: t, part: 'baubles', n: 5, drops: [{ from: at(1, 2, 0), to: at(1.5, 0, 1), late: 0.6 }], cause: shot(w) }); w.run(1); for (let i = 0; i < 6 && !of(w, 'slipped').length; i++) { q.goTo(at(i % 2 ? -4 : 4, 0, 1.7)); w.run(8); } const s = of(w, 'slipped')[0]; if (s) { fell++; assert.equal(say(s), 'Ada Quill slipped on the scattered baubles.'); } w.physics.free(); } assert.ok(fell >= 8, `${fell} of 12 slipped`);
});
