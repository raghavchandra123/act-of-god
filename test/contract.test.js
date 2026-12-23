import test from 'node:test';
import assert from 'node:assert/strict';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { inspect, signature, say } from '../src/sim/inspector.js';
import { THINGS } from '../src/sim/things.js';
import { ROOMS, HOME } from '../src/sim/hotel.js';
import { furnish } from '../src/sim/furnish.js';
import { rng } from '../src/sim/world.js';
import { evening, HOTELS } from './hotels.js';

const hotels = () => Array.from({ length: HOTELS }, (_, i) => evening(i, 0));

test('the same seed gives the same contract', () => { assert.deepEqual(makeContract(42), makeContract(42)); });
test('a second evening in a furnished hotel changes the people and leaves the hotel, and every other contract, alone', () => {
  const own = makeContract(43), a = evening(0, 0), before = structuredClone(a.placements), b = evening(0, 1); assert.equal(a.placements, b.placements); assert.deepEqual(a.placements, before); assert.notEqual(a.target.name, b.target.name); assert.deepEqual([a.weather, a.occasion], [b.weather, b.occasion]);
  assert.deepEqual(makeContract(43, { hotel: null }), own); assert.notDeepEqual(own.placements, a.placements);
});

test('contracts differ: different targets, weather and room contents', () => {
  const cs = hotels(); assert.ok(new Set(cs.map(c => c.target.name)).size > 12); assert.ok(new Set(cs.map(c => c.weather)).size >= 3);
  const kinds = c => new Set(c.placements.map(p => `${p.room} ${p.type}`)); let most = 0;
  for (let i = 1; i < cs.length; i++) { const a = kinds(cs[i - 1]), b = kinds(cs[i]), both = [...a].filter(k => b.has(k)).length; most = Math.max(most, both / (a.size + b.size - both)); } assert.ok(most < 0.5, `overlap ${most.toFixed(2)}`);
});

test('every kind of thing turns up, or finds a place in a room of its own as soon as an evening asks for it', () => {
  const seen = new Set(hotels().flatMap(c => c.placements.map(p => p.type))), room = k => THINGS[k].rooms?.[0] ?? HOME[k]?.[0] ?? ROOMS.find(q => q.area.includes(THINGS[k].area)).id, rare = Object.keys(THINGS).filter(k => !seen.has(k) && !THINGS[k].spawned); assert.ok(rare.length < 12, `${rare}`);
  for (const k of rare) assert.ok(furnish(rng(7), { bring: { [room(k)]: [k] } }).some(p => p.type === k && p.room === room(k)), `no place for ${k} in ${room(k)}`);
});

test('each contract is packed with things to use', () => { for (const c of hotels()) assert.ok(c.placements.length >= 90, `seed ${c.seed} has only ${c.placements.length}`); });

const clear = Array.from({ length: 20 }, (_, i) => 7 + i).find(s => { const { world, target: p } = buildWorld(makeContract(s)), far = (o, d) => Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) > d; return [...world.things.values()].every(t => far(t, 1.5)) && world.people.every(o => o === p || far(o, 3)); });
const staged = (act, wait = 3) => { const c = makeContract(clear), b = buildWorld(c); act(b); b.world.run(wait); return { ...b, contract: c }; };
const underChandelier = b => { b.world.people.splice(0, Infinity, ...b.world.people.filter(p => p === b.target || p.room !== b.target.room)); const room = b.target.room, c = b.world.add('chandelier', { x: b.target.pos.x, y: b.target.pos.y + 2.4, z: b.target.pos.z }, { room: room.id }); b.target.wander = false; b.target.leave(); b.world.shoot(c, 'chain'); };

test('a direct shot is murder', () => { const r = staged(b => b.target.hurt({ energy: 3000, how: 'shot', cause: b.world.emit('shot', { at: b.target.pos, who: b.target }) })); assert.equal(inspect(r.world, r.target, []).verdict, 'murder'); });
test('a staged accident passes, and says what the inspector believes', () => { const r = staged(underChandelier), v = inspect(r.world, r.target, []); assert.equal(r.target.dead?.how, 'crushed'); assert.equal(v.verdict, 'accident'); assert.ok(v.story.length >= 2); });
test('repeating a method makes the inspector suspicious and pays less', () => { const r = staged(underChandelier), once = inspect(r.world, r.target, []), sig = signature(r.world, r.target), again = inspect(r.world, r.target, [sig, sig]); assert.ok(again.suspicion > once.suspicion); assert.ok(again.pay < once.pay); assert.notEqual(again.verdict, 'accident'); });
const thing = (id, type) => ({ id, type, parts: { cord: { material: 'rope' } } });
const told = steps => { let id = 0, cause = null; const events = steps.map(s => (cause = { id: id++, loud: 0, cause, ...s })), death = { id, kind: 'death', cause }, victim = { name: 'V', dead: { how: 'crushed', event: death, found: true, witnesses: [] } }; victim.dead.event = death; const back = e => { const o = []; for (let x = e; x; x = x.cause) o.unshift(x); return o; }; return [{ events: [...events, death], things: new Map(), people: [victim], chain: back, web: back }, victim]; };
const A = thing(1, 'chandelier'), B = thing(2, 'speaker_stack'), C = thing(3, 'aquarium'), shot = { kind: 'shot', thing: A, part: 'cord' };
test('one thing breaking and falling is one thing going wrong, not two', () => { assert.equal(inspect(...told([shot, { kind: 'snap', thing: A, part: 'cord' }, { kind: 'fall', thing: A }])).links, 1); });
test('each extra thing in the chain pays much more and looks less like murder', () => {
  const one = inspect(...told([shot, { kind: 'fall', thing: A }])), two = inspect(...told([shot, { kind: 'fall', thing: A }, { kind: 'topple', thing: B }])), three = inspect(...told([shot, { kind: 'fall', thing: A }, { kind: 'topple', thing: B }, { kind: 'shatter', thing: C }, { kind: 'slipped', who: { name: 'Ada Quill' } }]));
  assert.deepEqual([one.links, two.links, three.links], [1, 2, 4]); assert.ok(two.pay > one.pay * 1.5, `${one.pay} ${two.pay}`); assert.ok(three.pay > two.pay * 1.8, `${two.pay} ${three.pay}`); assert.ok(one.suspicion > two.suspicion && two.suspicion > three.suspicion);
});
test('every step that can lead to a death has words for the report', () => { for (const kind of ['blade_flies', 'spark', 'live_end', 'embers', 'knocked_off', 'alarm', 'grip_lost', 'feedback_howl', 'boiling', 'melted', 'gust', 'weaken', 'tear', 'fuse_lit', 'dark', 'bang', 'crash', 'flash', 'shove', 'soaked', 'charged']) { const text = say({ kind, thing: A, part: 'cord', who: { name: 'Ann' }, with: { name: 'Bob' }, room: { name: 'Bar' }, loud: 1 }); assert.ok(text && !text.includes('undefined'), `${kind}: ${text}`); } });
