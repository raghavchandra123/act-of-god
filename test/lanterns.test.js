import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ROOMS } from '../src/sim/hotel.js';
import { INDEX } from '../src/world/light.js';
import { PATTERN } from '../src/world/surfaces.js';
import { THINGS } from '../src/sim/things.js';
import { loadModels, buildHotel, lanterns, LANTERNS, WIRED } from '../src/world/props.js';

registerHooks({ load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context) }); const { Stage } = await import('../src/world/stage.js');
globalThis.fetch = async path => new Response(readFileSync(`public/${path}`)); const models = await loadModels(), GLOWS = new Set([17, 18, 19, 31]), AFAR = new Set(['cableway']);
const surfaces = { state: () => ({ uGlow: { value: new THREE.Vector2(1, 1) } }), solid: (_, st) => { const m = new THREE.MeshBasicMaterial(); m.userData.u = st; return m; } }, build = () => buildHotel(models, surfaces, ROOMS.map(() => new THREE.Group()), new THREE.Scene()), lit = hotel => Object.fromEntries(hotel.map(m => [m.name, m.material[0].userData.u.uGlow.value.y]));

test('every lamp built into the hotel hangs on the circuit of a room', () => {
  const glowing = Object.entries(models.hotel).filter(([, m]) => { const S = m.geometry.attributes.surf; for (let i = 0; i < S.count; i++) if (GLOWS.has(PATTERN[m.surfaces[S.getX(i)][0]])) return true; }).map(([name]) => name).filter(n => !AFAR.has(n) && !(n in INDEX && n !== 'station'));
  assert.deepEqual(glowing.sort(), Object.keys(LANTERNS).sort()); for (const room of Object.values(LANTERNS)) assert.ok(room in INDEX, room);
});
test('the lanterns at the hall doors go out with the hall, the station lamps with the station, and both come back', () => {
  const hotel = build(), fade = ROOMS.map(() => 1), rest = Object.keys(models.hotel).filter(n => !(n in LANTERNS)); lanterns(hotel, fade); assert.deepEqual([lit(hotel).facade, lit(hotel).station], [1, 1]);
  fade[INDEX.hall] = 0; lanterns(hotel, fade); assert.deepEqual([lit(hotel).facade, lit(hotel).station], [0, 1]); fade[INDEX.station] = 0.25; lanterns(hotel, fade); assert.deepEqual([lit(hotel).facade, lit(hotel).station], [0, 0.25]); for (const n of rest) assert.equal(lit(hotel)[n], 1, n);
  fade.fill(1); lanterns(hotel, fade); assert.deepEqual([lit(hotel).facade, lit(hotel).station], [1, 1]);
});
test('with its lamps out the station stops mirroring a lit room, and with them on it looks as before', () => {
  const hotel = build(), part = n => hotel.find(m => m.name === n).material[0], fade = ROOMS.map(() => 1); for (const m of hotel) m.material[0].envMapIntensity = 1; lanterns(hotel, fade); assert.equal(part('station').envMapIntensity, 1);
  fade.fill(0); lanterns(hotel, fade); assert.equal(part('station').envMapIntensity, 0); for (const m of hotel) if (m.name !== 'station') assert.equal(m.material[0].envMapIntensity, 1, m.name);
});
test('whatever stands indoors with an electric lamp in it is on the mains, hangs on the circuit of its room, or burns', () => {
  const OWN = new Set(['snowmobile', 'sleigh', 'fishing_hut', 'gala_balloon', 'snow_groomer']), odd = Object.entries(models.things).filter(([type, m]) => { const t = THINGS[type]; if (!t || t.power || t.flame || WIRED.has(type) || OWN.has(type)) return false; const S = m.geometry.attributes.surf; for (let i = 0; i < S.count; i++) if ([18, 19, 31].includes(PATTERN[m.surfaces[S.getX(i)][0]])) return true; }).map(([type]) => type); assert.deepEqual(odd, []); for (const type of WIRED) assert.ok(THINGS[type] && !THINGS[type].power, type);
});
test('the airship in the hall goes dark with the hall and comes back with it', () => {
  const on = ROOMS.map(() => true), circuits = new Map(ROOMS.map((r, i) => [r.id, { get on() { return on[i]; } }])), glow = { value: new THREE.Vector2(1, 1) }, v = { thing: { type: 'model_airship', def: THINGS.model_airship }, room: INDEX.hall, state: { uGlow: glow } };
  const s = Object.assign(Object.create(Stage.prototype), { world: { circuits, rooms: new Map(ROOMS.map(r => [r.id, { circuit: r.id }])) }, time: 100, power: ROOMS.map(() => ({ on: true, at: -9 })), fade: ROOMS.map(() => 1), lighting: { level: ROOMS.map(() => 1) }, props: { views: new Map([[1, v]]) }, hotel: [], groups: [] });
  const later = dt => { s.time += dt; glow.value.set(1, 1); s.mains(); return glow.value.x; }; assert.equal(later(1), 1); on[INDEX.bar] = false; later(0); assert.equal(later(9), 1); on[INDEX.hall] = false; later(0); assert.equal(later(9), 0); on[INDEX.hall] = true; later(0); assert.equal(later(9), 1);
});
test('the stage dims them in the same step as the rooms', () => assert.match(readFileSync(new URL('../src/world/stage.js', import.meta.url), 'utf8').match(/^ {2}mains\(\) \{[\s\S]*?^ {2}\}/m)[0], /this\.fade\[i\][\s\S]*lanterns\(this\.hotel, this\.fade\)/));
