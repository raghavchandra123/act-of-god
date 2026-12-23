import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { Person } from '../src/sim/person.js';
import { ROOMS, LINKS } from '../src/sim/hotel.js';
import { THINGS } from '../src/sim/things.js';
import { OUTSIDE } from '../src/sim/things-outside.js';
import { ROLES } from '../src/sim/roles.js';
import { cords } from '../src/sim/habits-outside.js';
import { say, inspect } from '../src/sim/inspector.js';
import { route } from '../src/sim/nav.js';
import { SHY, fright } from '../src/sim/fright.js';

const OUT = new Set(['terrace', 'lake', 'station', 'balcony_w', 'balcony_e', 'balcony_r']);
const grounds = (weather = 'clear') => { const w = new World({ seed: 5 }); for (const r of ROOMS) if (OUT.has(r.id)) w.addRoom({ ...r, temp: -8 }); for (const [a, b, at, end, width] of LINKS) if (OUT.has(a) && OUT.has(b)) { const l = w.link(a, b, at, width ? { width } : {}); if (end) l.end = end; } w.addWall({ x: 0, y: -0.9, z: 10 }, { x: 160, y: 0.5, z: 130 }); w.weather = weather; w.ice = w.add('frozen_lake', { x: -5, y: -0.25, z: 32 }, { room: 'lake' }); return w; };
const who = (w, x, z, o = {}) => { const p = new Person(w, { name: 'Test', traits: {}, ...o, at: { x, y: o.y ?? 0, z } }); p.wander = false; w.people.push(p); return p; };
const place = (w, type, x, z, y = 0) => w.add(type, { x, y: y + 0.005, z });
const had = (w, kind) => w.events.some(e => e.kind === kind);
const traced = (w, p) => { assert.ok(p.dead, 'they survived'); assert.ok(w.chain(p.dead.event).some(e => e.kind === 'shot'), w.chain(p.dead.event).map(e => e.kind).join(' > ')); };
const settle = (w, p) => { w.run(1); until(w, () => !p.path.length && !p.goal && p.freeze <= 0 && !p.fleeing, 25); };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const until = (w, ok, most = 40) => { for (let t = 0; t < most && !ok(); t += 0.1) w.run(0.1); return ok(); };
const dies = (w, p, how, most = 40) => { until(w, () => p.dead, most); assert.equal(p.dead?.how, how, `${p.dead?.how}: ${w.events.slice(-12).map(e => e.kind)}`); traced(w, p); };

test('every new kind has a place outdoors, known roles, and is safe to name', () => {
  assert.ok(Object.values(OUTSIDE).filter(t => !t.spawned).length >= 15);
  for (const [k, t] of Object.entries(OUTSIDE)) { assert.equal(THINGS[k], t); for (const p of t.parts) assert.ok(ROLES[p.role], `${k}.${p.name}: ${p.role}`); if (!t.spawned) assert.ok(t.rooms.every(r => OUT.has(r)), k); for (const s of [t.keeps, t.hangs, t.sheds?.type]) if (s) assert.ok(THINGS[s], s); }
});

test('curling stone: a shot sends it a long way, and sweeps the feet of whoever it meets', () => {
  const w = grounds(), s = place(w, 'curling_stone', -2, 40), from = { ...s.pos }; w.run(0.3); w.shoot(s, 'stone'); w.run(5); assert.ok(flat(s.pos, from) > 9, `${flat(s.pos, from)}`);
  const v = grounds(), t = place(v, 'curling_stone', -2, 40), p = who(v, -2, 35); v.run(0.3); v.shoot(t, 'stone'); dies(v, p, 'cracked their head', 4);
});
test('curling stone: hit on one side it goes off to the other; hit by the handle it curls', () => {
  const end = (part, dx) => { const w = grounds(), s = place(w, 'curling_stone', -2, 40); w.run(0.3); w.shoot(s, part, { x: 0, y: 0, z: -1 }, null, { ...s.pos, x: s.pos.x + dx }); w.run(3); return s.pos.x + 2; };
  assert.ok(end('stone', 0.12) < -2 && end('stone', -0.12) > 2, `${end('stone', 0.12)} ${end('stone', -0.12)}`); assert.ok(Math.abs(end('handle', 0.05) - end('stone', 0.05)) > 1);
});

test('ice yacht: cut loose with nobody aboard, it sails off and runs someone down', () => { const w = grounds(), y = place(w, 'ice_yacht', -14, 33), p = who(w, -4, 35.4); w.shoot(y, 'mooring line'); dies(w, p, 'crushed', 14); });
test('ice yacht: a passenger is taken round and brought back', () => { const w = grounds(), y = place(w, 'ice_yacht', -14, 33), p = who(w, -15, 36), home = { ...y.pos }; p.goUse(y, 'ride'); assert.ok(until(w, () => y.rider === p, 10)); w.run(9); assert.ok(flat(y.pos, home) > 4); assert.ok(until(w, () => !y.rider, 30)); assert.ok(flat(y.pos, home) < 0.5); assert.ok(p.able); });
test('ice yacht: the tiller sends a passenger into the terrace wall', () => { const w = grounds('storm'), y = place(w, 'ice_yacht', -14, 33), p = who(w, -15, 36); p.goUse(y, 'ride'); until(w, () => y.moving?.k > 0.7, 30); w.shoot(y, 'tiller', undefined, null, { ...y.pos, x: y.pos.x - 0.2 }); assert.ok(had(w, 'bolts')); dies(w, p, 'cracked their head', 25); assert.ok(had(w, 'wreck')); });
test('ice yacht: the boom clears the cockpit; a torn sail slows it', () => {
  const w = grounds(), y = place(w, 'ice_yacht', -14, 33), p = who(w, -15, 36); p.goUse(y, 'ride'); until(w, () => y.rider, 10); w.shoot(y, 'boom'); dies(w, p, 'struck', 1);
  const run = torn => { const v = grounds(), t = place(v, 'ice_yacht', -14, 33); if (torn) v.shoot(t, 'sail'); v.shoot(t, 'mooring line'); v.run(4); return t.pos.x + 14; }; assert.ok(run(true) < run(false) * 0.6, `${run(true)} ${run(false)}`);
});

test('fishing hut: with the stovepipe off and the door bolted, the smoke stays in with them', () => { const w = grounds(), h = place(w, 'fishing_hut', 5, 30), p = who(w, 5, 33); p.goUse(h, 'fish'); assert.ok(until(w, () => p.using?.verb === 'fish', 12)); w.run(1); assert.ok(flat(p.pos, h.pos) < 1); w.shoot(h, 'stovepipe'); w.shoot(h, 'door bolt'); dies(w, p, 'smoke', 25); });
test('fishing hut: with only the pipe gone they come out coughing', () => { const w = grounds(), h = place(w, 'fishing_hut', 5, 30), p = who(w, 5, 33); p.goUse(h, 'fish'); until(w, () => p.using?.verb === 'fish', 12); w.shoot(h, 'stovepipe'); w.run(8); assert.ok(!p.dead && had(w, 'coughs')); assert.ok(p.pos.z > h.pos.z + 0.9); });
test('fishing hut: off its line it slides away downwind with the angler inside', () => { const w = grounds('storm'), h = place(w, 'fishing_hut', 5, 30), p = who(w, 5, 33), from = h.pos.x; p.goUse(h, 'fish'); until(w, () => p.using?.verb === 'fish', 12); w.shoot(h, 'anchor line'); w.run(3); assert.ok(h.pos.x - from > 1.5, `${h.pos.x - from}`); assert.ok(flat(p.pos, h.pos) < 1.2); });
test('fishing hut: set on fire it melts its way through the ice', () => { const w = grounds(), h = place(w, 'fishing_hut', 5, 30); h.temp = 20; w.ignite(h, w.emit('shot', { thing: h })); assert.ok(until(w, () => had(w, 'goes_under'), 14)); assert.ok(until(w, () => h.gone, 8)); });

test('balloon: a ride goes up and comes back; torn at the top it does not', () => {
  const w = grounds(), b = place(w, 'gala_balloon', -27, 32), p = who(w, -23, 32); p.goUse(b, 'ride'); assert.ok(until(w, () => b.rider, 12)); assert.ok(until(w, () => b.pos.y - b.half.y > 6, 20)); assert.ok(until(w, () => !b.rider, 30)); assert.ok(p.able && p.pos.y === 0);
  const v = grounds(), t = place(v, 'gala_balloon', -27, 32), q = who(v, -23, 32); q.goUse(t, 'ride'); until(v, () => t.pos.y - t.half.y > 6, 30); v.shoot(t, 'envelope'); dies(v, q, 'fell', 10);
});
test('balloon: cut loose it drifts off with them; with the burner out it comes down hard', () => { const w = grounds(), b = place(w, 'gala_balloon', -27, 32), p = who(w, -23, 32); p.goUse(b, 'ride'); until(w, () => b.pos.y - b.half.y > 6, 30); w.shoot(b, 'tether'); w.run(5); assert.ok(b.pos.y - b.half.y > 9, `${b.pos.y - b.half.y}`); assert.ok(b.pos.x > -25); w.shoot(b, 'burner'); dies(w, p, 'fell', 20); });
test('balloon: an open basket door is a long way down', () => { const w = grounds(), b = place(w, 'gala_balloon', -27, 32), p = who(w, -23, 32); p.goUse(b, 'ride'); until(w, () => b.pos.y - b.half.y > 6, 30); for (let i = 0; i < 3 && !b.open; i++) w.shoot(b, 'basket door'); assert.ok(b.open); dies(w, p, 'fell', 6); });

test('cannon: the touch hole lights a fuse, then it fires where it points and rolls back', () => {
  const w = grounds(), c = place(w, 'signal_cannon', -12, 10), p = who(w, -12, 22); w.shoot(c, 'wheel chock'); const z = c.pos.z; w.shoot(c, 'touch hole'); w.run(1); assert.ok(!p.dead); dies(w, p, 'struck', 4); w.run(1); assert.ok(c.pos.z < z - 1, `${c.pos.z - z}`);
});
test('cannon: the aiming screw swings it, and the ball breaks the ice where it lands', () => { const w = grounds(), c = place(w, 'signal_cannon', -12, 10); w.shoot(c, 'aiming screw', undefined, null, { ...c.pos, x: c.pos.x + 0.3 }); assert.ok(c.yaw > 0.2); w.shoot(c, 'touch hole'); assert.ok(until(w, () => had(w, 'ice_cracks'), 5)); assert.ok(w.ice.holes[0].at.x > -8); });
test('cannon: from anywhere it may stand the ball clears the balustrade and comes down on the lake', () => { for (const z of [9, 10.5, 12.5]) for (const x of [-28, 0, 15]) { const w = grounds(), c = place(w, 'signal_cannon', x, z); w.shoot(c, 'touch hole'); w.run(3); const e = w.events.find(e => e.kind === 'gun_fires'); assert.ok(e.flew.to.z > 30 && e.flew.to.y < 0.2, `from ${x}, ${z} to ${JSON.stringify(e.flew.to)}`); } });
test('cannon: loose round shot is scattered underfoot', () => { const w = grounds(), c = place(w, 'signal_cannon', -12, 10); w.shoot(c, 'round shot'); assert.ok(c.scattered || had(w, 'scatter')); });

test('alphorn: played well it is only a tune; soured it brings the roof snow down', () => {
  const play = sour => { const w = grounds(), a = place(w, 'alphorn', -12, 10), s = w.add('roof_snow', { x: -12, y: 7, z: 0.6 }, { room: 'terrace' }), p = who(w, -12, 5); if (sour) { w.shoot(a, 'mouthpiece'); settle(w, p); } p.goUse(a, 'blow'); w.run(9); return { w, s, p }; };
  const good = play(false); assert.ok(had(good.w, 'toot') && good.s.fixed); const bad = play(true); assert.ok(bad.w.events.filter(e => e.kind === 'honk' && e.who).length); assert.ok(!bad.s.fixed || bad.s.gone, 'the snow stayed up');
});
test('alphorn: whoever stands under the eaves when the bad note is blown is buried', () => {
  const play = sour => { const w = grounds(), a = place(w, 'alphorn', -32, 10), s = w.add('roof_snow', { x: -35, y: 4.55, z: 1.2 }, { room: 'terrace' }), p = who(w, -32, 5), q = who(w, -35.6, 1.4); if (sour) { w.shoot(a, 'mouthpiece'); settle(w, p); assert.ok(s.fixed && !q.dead, 'the shot alone was enough'); } p.goUse(a, 'blow'); return { w, p, q }; };
  const good = play(false); good.w.run(12); assert.ok(had(good.w, 'toot') && !good.q.dead); const { w, p, q } = play(true); dies(w, q, 'crushed', 14); assert.ok(q.dead.hidden, 'they should be under the snow'); assert.ok(w.chain(q.dead.event).some(e => e.kind === 'honk' && e.who === p), w.chain(q.dead.event).map(e => e.kind).join(' > ')); assert.ok(!p.dead, 'the player is out of reach');
});
test('alphorn: a bad note enrages a tethered goat across the terrace', () => { const w = grounds(), a = place(w, 'alphorn', -12, 10), g = place(w, 'mountain_goat', -4, 8), p = who(w, -12, 5); w.shoot(a, 'mouthpiece'); settle(w, p); p.goUse(a, 'blow'); assert.ok(until(w, () => had(w, 'butts'), 25)); assert.ok(flat(g.pos, p.pos) < 5); });

test('clay trap: a guest shoots clays harmlessly until the trap is turned', () => {
  const w = grounds(), t = place(w, 'clay_trap', -12, 12), p = who(w, -12, 8), q = who(w, -10.2, 26); p.goUse(t, 'shoot'); w.run(14); assert.ok(had(w, 'clay_hit')); assert.ok(!q.dead);
  const v = grounds(), s = place(v, 'clay_trap', -12, 12), a = who(v, -12, 8), b = who(v, -5, 26); v.shoot(s, 'swivel', undefined, null, { ...s.pos, x: s.pos.x + 0.2 }); assert.ok(s.yaw > 0.2); settle(v, a); settle(v, b); b.leave(); b.pos = { x: -5, y: 0, z: 26 }; a.goUse(s, 'shoot'); dies(v, b, 'shot by another guest', 25);
});
test('clay trap: the arm throws a clay by itself and the shotgun can go off alone', () => { const w = grounds(), t = place(w, 'clay_trap', -12, 12), p = who(w, -11.6, 24); w.shoot(t, 'spring arm'); assert.ok(had(w, 'launch') || had(w, 'pressure_burst') || had(w, 'blade_flies'), `${w.events.map(e => e.kind)}`); w.shoot(t, 'shotgun'); dies(w, p, 'shot by a gun nobody was holding', 1); });

test('camera: whoever is posing is dazzled backwards, off a weak balcony rail or into the fire', () => {
  const w = grounds(), f = w.add('fire_pit', { x: -12, y: 0, z: 9.2 }), c = place(w, 'press_camera', -12, 5), p = who(w, -9, 6); p.goUse(c, 'pose'); assert.ok(until(w, () => p.using?.verb === 'pose', 10)); w.run(0.5); assert.ok(f.lit); w.shoot(c, 'flash pan'); dies(w, p, 'burned', 3);
});
test('camera: the shutter only makes them step back; the swivel moves where they stand', () => { const w = grounds(), c = place(w, 'press_camera', -12, 5), p = who(w, -9, 6); p.goUse(c, 'pose'); until(w, () => p.using?.verb === 'pose', 10); w.run(0.3); const was = { ...p.pos }; w.shoot(c, 'swivel', undefined, null, { ...c.pos, x: c.pos.x + 0.2 }); w.run(3); assert.ok(p.pos.x > was.x + 0.3, `${p.pos.x - was.x}`); const z = p.pos.z; w.shoot(c, 'shutter'); w.run(1); assert.ok(p.pos.z > z + 0.7 && !p.dead); });
test('camera: the report says in whose face it went off, and says nothing about a face when nobody posed', () => {
  const run = pose => { const w = grounds(), c = place(w, 'press_camera', -10, 12), p = who(w, -10, 16, { name: 'Ada' }); w.run(0.3); if (pose) { p.goUse(c, 'pose'); assert.ok(until(w, () => p.using?.verb === 'pose', 12), 'never posed'); w.run(0.3); } w.shoot(c, 'shutter'); return say(w.events.find(e => e.kind === 'camera_flash')); };
  assert.equal(run(true), 'The camera went off in Ada\'s face.'); assert.equal(run(false), 'The camera went off.');
});
test('camera: on a balcony, stepping back from the flash meets the railing, and a loose one gives way', () => {
  const pose = (part, loose) => { const w = grounds(), c = w.add('press_camera', { x: -10.5, y: 5.005, z: 0.66 }, { room: 'balcony_w' }), rail = w.add('balcony_railing', { x: -10.5, y: 5, z: 2.14 }, { room: 'balcony_w' }), p = who(w, -12, 1.2, { y: 5 }); w.run(0.3); if (loose) { w.shoot(rail, 'left bolt'); settle(w, p); assert.ok(rail.weak && rail.fixed); } p.goUse(c, 'pose'); assert.ok(until(w, () => p.using?.verb === 'pose', 12), 'never posed'); w.run(0.5); assert.ok(!p.dead); w.shoot(c, part); return { w, p, rail }; };
  for (const part of ['flash pan', 'shutter']) { const held = pose(part, false); held.w.run(4); assert.ok(had(held.w, 'staggers') && !held.p.dead && held.p.pos.y === 5, `${part} ${held.p.dead?.how}`); const { w, p, rail } = pose(part, true); dies(w, p, 'fell', 4); assert.ok(!rail.fixed && p.pos.y === 0); assert.ok(w.chain(p.dead.event).some(e => e.kind === 'camera_flash' || e.kind === 'flares_up'), part); }
});

test('goat: off its tether it eats the nearest rope, whatever that was holding', () => { const w = grounds(), g = place(w, 'mountain_goat', -10, 8), h = place(w, 'alphorn', -16, 8), y = w.add('mountain_goat', { x: -6, y: 0, z: 10 }); w.shoot(g, 'tether'); assert.ok(until(w, () => y.parts.tether.broken, 25), 'the rope is still there'); assert.ok(had(w, 'chews')); assert.ok(h); });
test('goat: insulted, it butts the nearest person through a balustrade or into something hard', () => { const w = grounds(), g = place(w, 'mountain_goat', -12, 8), p = who(w, -12, 10), s = place(w, 'signal_cannon', -12, 12.2); w.shoot(g, 'coat'); dies(w, p, 'cracked their head', 6); assert.ok(s); });
test('goat: on its tether it can only reach so far', () => { const w = grounds(), g = place(w, 'mountain_goat', -12, 8), p = who(w, -4, 8); w.shoot(g, 'coat'); w.run(6); assert.ok(!had(w, 'butts') && p.able); assert.ok(flat(g.pos, { x: -12, z: 8 }) < 3.2); });

test('eagle: on the leash it goes for whoever is close; off it, it drops something on them', () => {
  const w = grounds(), e = place(w, 'eagle_perch', -12, 8), p = who(w, -10.6, 8); w.shoot(e, 'eagle'); w.run(1); assert.ok(had(w, 'mobs') && !p.dead);
  const v = grounds(), t = place(v, 'eagle_perch', -12, 8), q = who(v, -4, 9); v.shoot(t, 'hood'); v.shoot(t, 'leash'); assert.ok([...v.things.values()].some(o => o.type === 'golden_eagle')); assert.ok(t.parts.eagle.away); dies(v, q, 'crushed', 30);
});
test('eagle: shooting its talons drops the load where it is', () => { const w = grounds(), t = place(w, 'eagle_perch', -12, 8); who(w, -4, 9); w.shoot(t, 'hood'); w.shoot(t, 'leash'); const bird = () => [...w.things.values()].find(o => o.type === 'golden_eagle'); assert.ok(until(w, () => bird()?.moving?.loot, 12)); const load = bird().moving.loot; w.run(1); w.shoot(bird(), 'talons'); w.run(2.5); assert.ok(load.gone || load.pos.y < 1); assert.ok(until(w, () => !bird() || bird().gone, 12)); });
test('eagle: knock the perch over and the leash goes with it', () => { const w = grounds(), t = place(w, 'eagle_perch', -12, 8); w.run(0.3); w.shoot(t, 'perch'); assert.ok(until(w, () => t.flown, 4)); });
test('eagle: hooded, it flies blind into the first person in the way', () => { const w = grounds(), t = place(w, 'eagle_perch', -12, 8), p = who(w, -12, 3.2); w.shoot(t, 'leash', { x: 0, y: 0, z: -1 }); assert.ok(until(w, () => had(w, 'mobs'), 4)); assert.ok(p.staggering || p.down > 0 || p.dead); });

test('cuckoo clock: striking thirteen gathers people under it, and the weight does the rest', () => {
  const w = grounds(), c = w.add('cuckoo_clock', { x: -18.2, y: 2.35, z: 0.67 }), p = who(w, -10, 9, { traits: { curious: 1 } }); w.shoot(c, 'hands'); assert.ok(until(w, () => had(w, 'gathers'), 3)); assert.ok(until(w, () => flat(p.pos, c.pos) < 0.9 && p.freeze > 0, 14), `${flat(p.pos, c.pos)}`); w.shoot(c, 'pine cone'); dies(w, p, 'crushed', 2); assert.ok([...w.things.values()].some(o => o.type === 'iron_cone'));
});
test('cuckoo clock: the bird shoots out and the bracket drops the lot', () => { const w = grounds(), c = w.add('cuckoo_clock', { x: -18.2, y: 2.35, z: 0.67 }); w.shoot(c, 'cuckoo'); assert.ok(had(w, 'launch')); w.shoot(c, 'bracket'); w.run(2); assert.ok(c.gone || c.pos.y < 1.6); });

test('log stack: the lake stake lets them roll across the terrace over whoever is there', () => { const w = grounds(), s = place(w, 'log_stack', -20, 7), p = who(w, -20, 11); w.run(0.2); w.shoot(s, 'lake stake'); assert.ok(s.gone); assert.equal([...w.things.values()].filter(t => t.type === 'spruce_log').length, 9); dies(w, p, 'crushed', 5); });
test('log stack: the hotel stake sends them the other way', () => { const w = grounds(), s = place(w, 'log_stack', -20, 7), p = who(w, -20, 3), q = who(w, -20, 12); w.run(0.2); w.shoot(s, 'hotel stake'); dies(w, p, 'crushed', 5); assert.ok(!q.dead); });
test('log: the wedge or the log itself sets it rolling', () => { for (const part of ['wedge', 'log']) { const w = grounds(), l = place(w, 'spruce_log', -20, 8), from = { ...l.pos }; w.run(0.3); w.shoot(l, part); w.run(0.3); if (part === 'wedge') w.shoot(l, 'log'); w.run(3); assert.ok(l.gone || flat(l.pos, from) > 2, `${part} ${flat(l.pos, from)}`); } });
test('log: rolled into someone\'s legs it knocks them over, and beside weak ice it puts them through it', () => {
  const roll = (weak, shot = true) => { const w = grounds(), l = place(w, 'spruce_log', -10, 26); if (weak) for (let i = 0; i < 2; i++) w.shoot(w.ice, 'sheet', { x: 0, y: -1, z: 0 }, null, { x: -10, y: 0, z: 32 }); w.run(1); const p = who(w, -10, 28.4); w.run(0.3); if (shot) w.shoot(l, 'log', { x: 0, y: 0, z: 1 }); return { w, p }; };
  const sound = roll(false); sound.w.run(8); assert.ok(had(sound.w, 'swept') && !sound.p.dead, `${sound.p.dead?.how}`); const still = roll(true, false); still.w.run(8); assert.ok(!still.p.dead, 'the ice took them without the log');
  const { w, p } = roll(true); dies(w, p, 'drowned', 10); assert.ok(w.web(p.dead.event).some(e => e.kind === 'sent_off'), w.web(p.dead.event).map(e => e.kind).join(' > '));
});

test('piano: the shackle drops it, the winch brings it down fast, the guy rope swings it', () => {
  const under = (x, part) => { const w = grounds(), h = w.add('piano_hoist', { x: -28.95, y: 5.02, z: 1.55 }), p = who(w, x, 1.55); w.shoot(h, part); return { w, p, h }; };
  for (const [x, part] of [[-28.95, 'shackle'], [-28.95, 'winch brake'], [-23.65, 'guy rope']]) { const { w, p } = under(x, part); dies(w, p, 'crushed', 6); }
  const { w, h } = under(-10, 'guy rope'); assert.ok(until(w, () => h.pos.x > -19, 5), `${h.pos.x}`); assert.ok(until(w, () => h.pos.x < -23, 5)); assert.ok(cords(w).length);
});

test('snow groomer: it sets off with nobody in it and does not stop for a drunk', () => { const w = grounds(), g = place(w, 'snow_groomer', 40, 8), p = who(w, 30, 8); p.drunk = 1; w.shoot(g, 'ignition'); w.run(4); assert.ok(g.pos.x < 37.5); assert.ok(!p.dead); dies(w, p, 'crushed', 20); });
test('snow groomer: a sober person steps out of the way, a nervous one screams at it', () => { const run = traits => { const w = grounds(), g = place(w, 'snow_groomer', 40, 8), p = who(w, 30, 8, { traits }); w.shoot(g, 'ignition'); w.run(16); return { w, p, g }; }; assert.ok(!run({ nervous: 0.1 }).p.dead); const bad = run({ nervous: 0.95 }); assert.ok(had(bad.w, 'rooted')); traced(bad.w, bad.p); });
test('snow groomer: it turns towards the side with the lost track, and stops with both gone', () => { const turn = part => { const w = grounds(), g = place(w, 'snow_groomer', 40, 8); w.shoot(g, 'ignition'); if (part) w.shoot(g, part); w.run(8); return { w, g }; }; assert.ok(turn('left track').g.pos.z > 8.8); assert.ok(turn('right track').g.pos.z < 7.2); const { w, g } = turn('left track'); w.shoot(g, 'right track'); const x = g.pos.x; w.run(3); assert.ok(Math.abs(g.pos.x - x) < 0.5); });

test('fire ladder: the catch drops it on someone below, and then it is a way down', () => {
  const w = grounds(), l = w.add('fire_ladder', { x: -8, y: 2.9, z: 2.4 }, { room: 'balcony_w' }), p = who(w, -8, 2.4); w.shoot(l, 'catch'); dies(w, p, 'crushed', 3); w.run(1); assert.ok(had(w, 'ladder_down'));
  const g = who(w, -10, 1.2, { y: 5 }); assert.equal(g.room.id, 'balcony_w'); assert.ok(g.goTo({ x: -8, y: 0, z: 9 })); assert.ok(until(w, () => g.room.id === 'terrace' && g.pos.y === 0, 20)); assert.ok(!g.dead);
});
test('fire ladder: a weak rung lets go of whoever is on it; the hinge bolt drops the lot', () => {
  const w = grounds(), l = w.add('fire_ladder', { x: -8, y: 2.9, z: 2.4 }, { room: 'balcony_w' }); w.shoot(l, 'catch'); w.run(2); w.shoot(l, 'rung'); const g = who(w, -10, 1.2, { y: 5 }); g.goTo({ x: -8, y: 0, z: 9 }); dies(w, g, 'fell', 14);
  const v = grounds(), k = v.add('fire_ladder', { x: -8, y: 2.9, z: 2.4 }, { room: 'balcony_w' }); v.shoot(k, 'hinge bolt'); v.run(2); assert.ok(k.gone || k.pos.y < 4);
});

test('zip line: a rider crosses from the balcony to the lake and the trolley comes back', () => { const w = grounds(), z = w.add('zip_line', { x: -10, y: 6.15, z: 1.2 }, { room: 'balcony_w' }), p = who(w, -12, 0.8, { y: 5 }); p.goUse(z, 'ride'); assert.ok(until(w, () => z.rider, 10)); assert.ok(until(w, () => !z.rider, 14)); assert.equal(p.room.id, 'lake'); assert.ok(p.able); assert.ok(until(w, () => z.pos.z < 1.3, 14)); assert.ok(cords(w).length); });
test('zip line: no brake, no buckle, no clamp, no trolley', () => {
  const ride = (part, at, temp = -8) => { const w = grounds(), z = w.add('zip_line', { x: -10, y: 6.15, z: 1.2 }, { room: 'balcony_w' }), p = who(w, -12, 0.8, { y: 5 }); for (const r of w.rooms.values()) r.temp = temp; p.goUse(z, 'ride'); until(w, () => z.moving?.k > at, 14); for (let i = 0; i < 3 && !z.parts[part].broken; i++) w.shoot(z, part); return { w, z, p }; };
  { const { w, p } = ride('brake', 0.2); dies(w, p, 'cracked their head', 10); }
  { const { w, p } = ride('harness buckle', 0.02); until(w, () => p.dead || p.down > 0, 6); assert.ok(p.dead || had(w, 'slips_out')); }
  { const { w, p } = ride('wire clamp', 0.05); dies(w, p, 'fell', 5); }
  { const { w, p } = ride('trolley', 0.4); assert.ok(until(w, () => had(w, 'stranded'), 3)); assert.ok(p.pos.y > 1); dies(w, p, 'frozen', 60); }
});

test('the wind sets how fast things leave', () => { const far = weather => { const w = grounds(weather), h = place(w, 'fishing_hut', 0, 30); w.shoot(h, 'anchor line'); w.run(3); return h.pos.x; }; assert.ok(far('storm') > far('fog') * 1.8, `${far('storm')} ${far('fog')}`); });
test('a heavy thing on broken ice goes under', () => { const w = grounds(), y = place(w, 'ice_yacht', -14, 33); for (let i = 0; i < 3; i++) w.shoot(w.ice, 'sheet', { x: 0, y: -1, z: 0 }, null, { x: -14, y: 0, z: 33.4 }); assert.ok(until(w, () => y.gone, 8)); assert.ok(had(w, 'goes_under')); });
test('nothing outdoors goes off by itself in a storm', () => { const w = grounds('storm'); place(w, 'ice_yacht', -14, 33); place(w, 'fishing_hut', 5, 30); place(w, 'gala_balloon', -27, 32); place(w, 'log_stack', -20, 7); place(w, 'spruce_log', -25, 11); place(w, 'mountain_goat', -10, 8); place(w, 'eagle_perch', -5, 8); place(w, 'signal_cannon', 2, 10); place(w, 'curling_stone', 0, 24); w.add('piano_hoist', { x: -28.95, y: 5.02, z: 1.55 }); w.run(20); assert.deepEqual([...new Set(w.events.filter(e => e.loud >= 0.5).map(e => `${e.thing?.type} ${e.kind}`))], []); });
test('every new event has words for the report, and a wild shot points at the guest', () => {
  const T = { type: 'press_camera', parts: {} }; for (const kind of ['cast_off', 'turned', 'wreck', 'boom_swings', 'runs_out', 'sets_off', 'track_off', 'rooted', 'honk', 'primed', 'gun_fires', 'wild_shot', 'sheds', 'struck_thirteen', 'gathers', 'flue_gone', 'coughs', 'riled', 'butts', 'chews', 'camera_flash', 'flares_up', 'staggers', 'falls_in', 'sent_off', 'swept', 'roused', 'mobs', 'snatches', 'lets_go', 'squawks', 'slips_out', 'stranded', 'slams', 'burns_out', 'lands', 'ladder_down', 'goes_under']) { const text = say({ kind, thing: T, part: 'lens', what: 'long_curtains', who: { name: 'Ann' }, loud: 1 }); assert.ok(text && !/undefined|_/.test(text), `${kind}: ${text}`); }
  const w = grounds(), t = place(w, 'clay_trap', -12, 12), a = who(w, -12, 8, { name: 'Ada' }), b = who(w, -5, 26, { target: true, name: 'Vic' }); w.shoot(t, 'swivel', undefined, null, { ...t.pos, x: t.pos.x + 0.2 }); settle(w, a); settle(w, b); b.leave(); b.pos = { x: -5, y: 0, z: 26 }; a.goUse(t, 'shoot'); assert.ok(until(w, () => b.dead, 25)); w.run(1); const v = inspect(w, b, []); assert.ok(v.story.length >= 2); assert.notEqual(v.verdict, 'murder');
});

test('whatever goes through the ice makes its own hole, and takes whoever is on it along', () => {
  const w = grounds(), y = place(w, 'ice_yacht', -5, 33), p = who(w, -5, 35); y.rider = p; p.aboard = y; p.falling = true; const s = y.def.seat; p.pos = { x: y.pos.x + s.x, y: s.y, z: y.pos.z };
  for (let i = 0; i < 2; i++) w.shoot(w.ice, 'sheet', { x: 0, y: -1, z: 0 }, null, { x: y.pos.x + 1.95, y: 0, z: 33 }); assert.ok(until(w, () => y.gone, 10)); w.run(4); assert.equal(p.dead?.how, 'drowned');
});
const bang = (w, t, x, z, y = 0.1) => { const e = w.emit('shot', { at: { x, y, z }, part: 'wall', loud: 0.1 }), f = fright(w, e, t, q => q.thing === t && q.kind !== 'shot'); assert.ok(f, 'too far to hear'); SHY[t.type](w, t, e, f); return e; };
const birdOf = w => [...w.things.values()].find(o => o.type === 'golden_eagle');
const well = (t, how) => assert.ok(!t.gone && t.fixed && !t.burning && !t.burned && !t.askew, `${how}: gone ${t.gone}, upright ${t.fixed}, burning ${!!t.burning}, burned ${t.burned}, askew ${!!t.askew}`);
test('every animal says which of its parts are the animal, and hears a bang', () => { for (const [k, kind] of [['mountain_goat', 'goat'], ['eagle_perch', 'eagle'], ['golden_eagle', 'eagle']]) { const b = OUTSIDE[k].beast; assert.equal(b.kind, kind); for (const n of b.parts) assert.ok(OUTSIDE[k].parts.some(p => p.name === n), `${k} has no ${n}`); assert.equal(typeof SHY[k], 'function'); } });
test('goat: loose, it runs from a bang and butts whoever is in the way', () => {
  const w = grounds(), g = place(w, 'mountain_goat', -12, 8); w.shoot(g, 'tether'); w.run(0.3); const from = { ...g.pos }; bang(w, g, from.x - 1.3, from.z); w.run(1.6); assert.ok(g.pos.x - from.x > 4, `ran ${(g.pos.x - from.x).toFixed(1)} m`); assert.ok(Math.abs(g.pos.z - from.z) < 2.5);
  const v = grounds(), h = place(v, 'mountain_goat', -12, 8), p = who(v, -7, 8), s = place(v, 'signal_cannon', -5, 8); v.shoot(h, 'tether'); v.run(0.1); const e = bang(v, h, h.pos.x - 1.3, h.pos.z); dies(v, p, 'cracked their head', 6); const web = v.chain(p.dead.event); assert.ok(web.some(q => q.also?.includes(e)), 'the second shot is left out of the report'); assert.ok(web.some(q => q.kind === 'cast_off')); assert.ok(s);
});
test('goat: on its tether, a bang only sends it to the end of the rope and back', () => { const w = grounds(), g = place(w, 'mountain_goat', -12, 8), far = who(w, -6, 8); bang(w, g, -13.3, 8); let most = 0; until(w, () => { most = Math.max(most, flat(g.pos, { x: -12, z: 8 })); return false; }, 8); assert.ok(most > 1.5 && most < 3.3, `${most.toFixed(1)} m`); assert.ok(flat(g.pos, { x: -12, z: 8 }) < 0.6); assert.ok(far.able && !had(w, 'butts')); const p = who(w, -10.2, 8); bang(w, g, g.pos.x - 1.3, g.pos.z); w.run(1.5); assert.ok(had(w, 'butts') && !p.dead); });
test('eagle: a bang wakes it on its leash, makes it drop what it carries, and turns it when it is blind', () => {
  const w = grounds(), t = place(w, 'eagle_perch', -12, 8), p = who(w, -10.6, 8); bang(w, t, -13.5, 8); w.run(1); assert.ok(had(w, 'roused') && had(w, 'mobs') && !p.dead && !t.flown && !t.parts.eagle.broken);
  const v = grounds(), k = place(v, 'eagle_perch', -12, 8); who(v, -4, 9); v.shoot(k, 'hood'); v.shoot(k, 'leash'); assert.ok(until(v, () => birdOf(v)?.moving?.loot, 12)); const load = birdOf(v).moving.loot; v.run(1); const b = birdOf(v), e = bang(v, b, b.pos.x - 1.6, b.pos.z, b.pos.y); assert.ok(!b.moving.loot); assert.ok(v.chain(load.cause).some(q => q.also?.includes(e))); assert.ok(until(v, () => load.gone || load.pos.y < 1, 4)); assert.ok(until(v, () => b.gone, 12), 'it never leaves');
  const u = grounds(), c = place(u, 'eagle_perch', -12, 8), q = who(u, -7, 7); u.shoot(c, 'leash', { x: 0, y: 0, z: -1 }); u.run(0.15); const d = birdOf(u); bang(u, d, d.pos.x - 1.6, d.pos.z, d.pos.y); assert.ok(until(u, () => had(u, 'mobs'), 4), 'the blind eagle was not turned'); assert.ok(q.staggering || q.down > 0 || q.dead);
});
test('eagle: loose with nothing in its claws, it sheers off and comes back', () => { const w = grounds(), t = place(w, 'eagle_perch', -12, 8), far = place(w, 'bird_table', -1, 11); who(w, -4, 9); w.run(0.3); w.shoot(t, 'hood'); w.shoot(t, 'leash'); w.run(0.1); const b = birdOf(w), x = b.pos.x; assert.equal(b.moving.want, far); bang(w, b, x + 1.6, b.pos.z, b.pos.y); w.run(1); assert.ok(b.pos.x < x - 3, `${(b.pos.x - x).toFixed(1)} m`); assert.ok(until(w, () => b.moving?.loot, 14), 'it never came back'); });
test('no animal dies: not by fire, a fall, a vehicle, a blast or a heavy thing', () => {
  const each = (how, go) => { for (const loose of [false, true]) { const w = grounds(), g = place(w, 'mountain_goat', -10, 8); if (loose) { w.shoot(g, 'tether'); w.run(0.3); } go(w, g, w.emit('shot', { at: g.pos })); w.run(25); well(g, `${how}, ${loose ? 'loose' : 'tied'}`); } };
  each('fire', (w, g, e) => { w.ignite(g, e); }); each('a bonfire', (w, g, e) => { w.embers.push({ at: { ...g.pos }, r: 1.5, heat: 400, left: 12, cause: e }); }); each('topple', (w, g, e) => { w.topple(g, { x: 1, y: 0, z: 0 }, e); }); each('dragged', (w, g, e) => { w.release(g, e); }); each('blast', (w, g, e) => { w.explode({ x: g.pos.x + 1, y: 0.4, z: g.pos.z }, 120, e); });
  each('piano', (w, g) => { const p = w.add('piano_hoist', { x: g.pos.x, y: 5, z: g.pos.z }, { room: 'terrace' }); w.shoot(p, 'shackle'); }); each('logs', (w, g) => { const l = place(w, 'log_stack', g.pos.x, g.pos.z + 3); w.shoot(l, 'hotel stake'); });
  const w = grounds(), g = place(w, 'mountain_goat', -10, 8), n = place(w, 'snow_groomer', -4, 8); w.shoot(n, 'ignition'); w.run(25); well(g, 'groomer');
  const v = grounds(), b = place(v, 'mountain_goat', -10, 8); v.ignite(b, v.emit('shot', { thing: b })); v.run(20); const times = v.events.filter(e => e.kind === 'riled').length; assert.ok(times >= 1 && times <= 6, `${times} times`); assert.ok(b.parts.tether.broken); assert.ok(had(v, 'singed'));
});
test('no eagle dies: it is off its perch before the perch burns or falls, and never burns or drops in flight', () => {
  for (const [how, go] of Object.entries({ fire: (w, t, e) => w.ignite(t, e), topple: (w, t, e) => w.topple(t, { x: 1, y: 0, z: 0 }, e), blast: (w, t, e) => w.explode({ x: t.pos.x + 0.8, y: 0.4, z: t.pos.z }, 150, e) })) { const w = grounds(), t = place(w, 'eagle_perch', -12, 8); w.run(0.3); go(w, t, w.emit('shot', { at: t.pos })); assert.ok(until(w, () => t.flown, how === 'fire' ? 0.1 : 3), `${how}: still on the perch`); assert.ok(birdOf(w), how); }
  for (const [how, go] of Object.entries({ fire: (w, b, e) => w.ignite(b, e), topple: (w, b, e) => w.topple(b, { x: 1, y: 0, z: 0 }, e), dragged: (w, b, e) => w.release(b, e), blast: (w, b, e) => w.explode({ ...b.pos, x: b.pos.x + 1 }, 150, e) })) for (const carrying of [false, true]) { const w = grounds(), t = place(w, 'eagle_perch', -12, 8); who(w, -4, 9); w.shoot(t, 'hood'); w.shoot(t, 'leash'); if (carrying) until(w, () => birdOf(w)?.moving?.loot, 12); const b = birdOf(w); go(w, b, w.emit('shot', { at: b.pos })); w.run(0.5); well(b, how); assert.ok(until(w, () => { if (!b.gone) well(b, how); return b.gone; }, 70), `${how}: it never leaves`); assert.ok(b.last.y > 20, `${how}: last seen at ${b.last.y.toFixed(1)} m`); }
});
test('a goat leaves animals off the menu', () => { const w = grounds(), g = place(w, 'mountain_goat', -10, 8), t = place(w, 'eagle_perch', -6, 8); w.shoot(t, 'hood'); w.shoot(g, 'tether'); w.run(40); assert.ok(!w.events.some(e => e.kind === 'chews' && ['talons', 'wings', 'eagle', 'coat'].includes(e.part))); });
test('a thing that falls out of the world still knows where it was last', () => { const w = grounds(), t = place(w, 'curling_stone', -10, 8); t.body.setTranslation({ x: 200, y: -70, z: 200 }, true); w.run(1); assert.ok(t.gone); assert.ok(Number.isFinite(t.pos?.y)); });
test('whatever stands on a balcony leaves room to walk past it to the railing', () => {
  for (const [k, t] of Object.entries(OUTSIDE)) for (const room of ['balcony_w', 'balcony_e', 'balcony_r'].filter(r => t.rooms?.includes(r) && t.mount === 'floor')) for (const z of t.spot[room].z) {
    const w = grounds(), r = w.rooms.get(room), x = (r.min.x + r.max.x) / 2; w.add(k, { x, y: r.min.y + 0.005, z }, { room }); w.add('balcony_railing', { x, y: r.min.y + 0.55, z: 2.14 }, { room });
    for (const [a, b] of [[-3, 0], [3, 0], [-3, 3]]) assert.ok(route(w, { x: x + a, y: r.min.y, z: 1.2 }, r, { x: x + b, y: r.min.y, z: 1.9 }, r), `${k} at z ${z} on the ${room} blocks the way from ${a} to ${b}`);
  }
});
