import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../src/play/session.js';
import { Meters } from '../src/play/meters.js';
import { gear } from '../src/sim/upgrades.js';
import { SPECIALS } from '../src/sim/specials.js';
import { World } from '../src/sim/world.js';

function night(kit = {}, tools = ['winch']) {
  const w = new World({ seed: 1 }); w.addRoom({ id: 'hall', name: 'Hall', min: { x: -8, y: 0, z: -8 }, max: { x: 8, y: 5, z: 8 } }); w.kit = kit; const said = [], s = Object.create(Session.prototype), pack = tools.map(id => { const g = gear(id, kit[id]); return { ...g, left: g.uses }; });
  Object.assign(s, { world: w, view: { dir: { x: 0, y: 0, z: -1 } }, kit: pack, rifle: gear('rifle', kit.rifle), meters: new Meters(kit), tool: null, first: null, mode: 'live', reload: 0, ended: null, filing: 0, listeners: new Set([(k, d) => said.push([k, d])]) }); let next = null; s.look = () => next; return { w, s, said, at: (thing, x = thing.pos.x) => (next = { kind: 'thing', thing, part: null, at: { ...thing.pos, x } }), wall: (x, y, z) => (next = { kind: 'wall', at: { x, y, z } }) };
}
const kinds = w => w.events.map(e => e.kind);

test('a pull can be set now and let go later, and uses the line once', () => {
  const { w, s, said, at, wall } = night({ winch: 3 }), t = w.add('whisky_cask', { x: 0, y: 0, z: 0 }); w.run(0.5); s.pick(0); at(t); s.shoot(); assert.ok(s.first); wall(6, 1, 0); s.special(); assert.equal(w.later.length, 1); assert.equal(s.kit[0].left, 4); assert.equal(s.first, null); const x = t.pos.x; w.run(2); assert.ok(Math.abs(t.pos.x - x) < 0.05);
  s.go(); assert.equal(w.later.length, 0); w.run(1.5); assert.ok(t.pos.x > x + 0.3, `${t.pos.x}`); assert.equal(kinds(w).filter(k => k === 'gadget').length, 1); assert.ok(said.some(([k]) => k === 'released'));
});
test('without the last step the same key does nothing but say so', () => { const { w, s, said, at, wall } = night({ winch: 2 }), t = w.add('whisky_cask', { x: 0, y: 0, z: 0 }); w.run(0.5); s.pick(0); at(t); s.shoot(); wall(6, 1, 0); s.special(); assert.equal(w.later.length, 0); assert.equal(s.kit[0].left, 5); assert.equal(said.at(-1)[0], 'refused'); s.reload = 0; s.go(); assert.equal(said.at(-1)[0], 'refused'); });
test('letting go starts time again', () => { const { w, s, at, wall } = night({ winch: 3 }), t = w.add('whisky_cask', { x: 0, y: 0, z: 0 }); w.run(0.5); s.pick(0); at(t); s.shoot(); wall(6, 1, 0); s.special(); s.mode = 'still'; s.go(); assert.equal(s.mode, 'live'); });
test('stopped time starts again when it runs out, and cannot be stopped at once', () => { const { s, said } = night(); s.still(); assert.equal(s.mode, 'still'); for (let i = 0; i < 400 && s.mode === 'still'; i++) s.drain(0.1); assert.equal(s.mode, 'live'); assert.deepEqual(said.at(-1), ['mode', { mode: 'live', spent: 'still' }]); s.still(); assert.equal(s.mode, 'live'); assert.equal(said.at(-1)[0], 'winded'); });
test('skipping ahead brings it back sooner', () => { const back = mode => { const { s } = night(); s.mode = 'still'; for (let i = 0; i < 100; i++) s.drain(0.1); s.mode = mode; for (let i = 0; i < 10; i++) s.drain(0.1); return s.meters.share('still'); }; assert.ok(back('fast') > back('live')); });
test('once somebody is dead and the claim is filed, nothing runs down', () => { const { s } = night(); s.mode = 'still'; s.filing = 1; s.drain(5); assert.equal(s.meters.share('still'), 1); });
test('a first point that would do nothing is refused at once and costs nothing', () => { const { w, s, said, wall } = night({ slick: 3 }, ['slick']); s.pick(0); SPECIALS.slick.first = (v, h) => (h.at.x > 0 ? { ok: true } : { ok: false, why: 'Not there.' }); wall(-3, 1, 0); s.special(); assert.equal(s.first, null); assert.deepEqual(said.at(-1), ['refused', { ok: false, why: 'Not there.' }]); wall(3, 1, 0); s.special(); assert.ok(s.first?.special); assert.equal(s.kit[0].left, s.kit[0].uses); assert.equal(w.events.length, 0); delete SPECIALS.slick.first; });
test('the second point of an air shell or an oil shell uses it once', () => { for (const id of ['gust', 'slick']) { const { w, s, wall } = night({ [id]: 3 }, [id]), { uses } = s.kit[0]; s.pick(0); wall(-2, 1, 0); s.special(); assert.equal(s.kit[0].left, uses); wall(1, 1, 0); s.shoot(); assert.equal(s.kit[0].left, uses - 1, id); assert.equal(s.first, null); assert.deepEqual(kinds(w).filter(k => k === 'gadget'), ['gadget']); } });
test('the right button takes the first point back, also while time stands still', () => { const { s, said, wall } = night({ gust: 3 }, ['gust']); s.pick(0); s.mode = 'still'; wall(-2, 1, 0); s.special(); assert.ok(s.first); s.back(); assert.equal(s.first, null); assert.equal(said.at(-1)[0], 'back'); assert.equal(s.mode, 'still'); assert.equal(s.kit[0].left, s.kit[0].uses); });
test('a held breath that has run out cannot be taken again at once', () => { const { s, said } = night(); s.mode = 'focus'; for (let i = 0; i < 100 && s.mode === 'focus'; i++) s.drain(0.1); assert.equal(s.mode, 'live'); assert.equal(s.breathe(), false); assert.deepEqual(said.at(-1), ['winded', { which: 'focus' }]); for (let i = 0; i < 40; i++) s.drain(0.1); assert.equal(s.breathe(), true); });
