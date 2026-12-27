import { test } from 'node:test'; import assert from 'node:assert/strict'; import { page } from './page.js'; import { check, fire } from '../src/sim/gadgets.js'; import { dir, inHall, lesson, verdict, winch } from './school.js';
page('desk', 'hud', 'coach'); const { Coach, STEPS, next } = await import('../src/play/coach.js');

function pupil(id, wait = 2) {
  const b = lesson(id, wait), { w, p } = b, s = { world: w, target: p, mode: 'live', tool: null, first: null, heard: [], on(f) { this.heard.push(f); } }, c = Object.assign(Object.create(Coach.prototype), { view: { scoped: true }, root: { classList: { remove() {} } } }); c.open(s, ['drop', 'lure', 'chain', 'tools', 'free'].indexOf(id), () => {});
  const says = () => { c.notice(); const n = next(STEPS[id], c, c.done); return n ? STEPS[id].indexOf(n) : null; }, on = (seconds, ok = () => false) => { for (const end = w.time + seconds; w.time < end && !ok();) { w.run(0.1); says(); } };
  const pull = (from, to) => { s.first = from; says(); s.first = null; const hit = { ...from, dir: dir(from.at), to }; if (check(w, 'winch', hit).ok) { fire(w, 'winch', hit); for (const f of s.heard) f('used'); } };
  return { ...b, s, c, says, on, pull, over: () => !!p.dead || !!c.fate };
}
const hit = (w, t, part) => w.shoot(t, part, dir(t.pos)), parts = t => Object.keys(t.parts);

test('spilt champagne counts, whichever part of the tower or of the table under it was hit', () => {
  for (const [type, part] of [['champagne_tower', 'glasses'], ['champagne_tower', 'bottom glass'], ['writing_desk', 'leg']]) {
    const { w, p, r, says, on, over } = pupil('chain'), name = `${type} ${part}`; assert.equal(says(), 0); hit(w, inHall(w).find(t => t.type === type), part); if (type === 'champagne_tower') assert.equal(says(), 1, `${name}, at once`); on(2.5); assert.equal(says(), 1, name); hit(w, r.second.thing, 'heat lamp'); on(14, over); assert.equal(p.dead?.how, 'electrocuted', name); assert.equal(verdict(w, p).verdict, 'accident', name); w.physics.free();
  }
});
test('a shot that hits the cart instead of the lamp on it, before or after the champagne, does not spoil the lesson', () => {
  for (const part of ['wheel', 'knife', 'roast']) for (const early of [true, false]) {
    const { w, p, r, says, on, over } = pupil('chain'), name = `${part} ${early ? 'first' : 'second'}`, spill = () => hit(w, r.first.thing, 'bottom glass'), slip = () => hit(w, r.second.thing, part); (early ? slip : spill)(); on(2.5, over); (early ? spill : slip)(); on(2.5, over); if (!over()) { assert.equal(says(), 1, name); hit(w, r.second.thing, 'heat lamp'); } on(14, over); assert.equal(p.dead?.how, 'electrocuted', name); assert.equal(verdict(w, p).verdict, 'accident', name); w.physics.free();
  }
});
test('the lamp first and the champagne second is as good, and until then the guide still asks for the champagne', () => {
  for (const part of ['glasses', 'bottom glass']) { const { w, p, r, says, on, over } = pupil('chain'); hit(w, r.second.thing, 'heat lamp'); on(3); assert.equal(says(), 0); hit(w, r.first.thing, part); on(14, over); assert.equal(p.dead?.how, 'electrocuted', part); w.physics.free(); }
});
test('after a winch pull that did nothing the guide starts over, and the next one works', () => {
  for (const wrong of ['fireplace', 'christmas_tree', 'oil_painting']) {
    const { w, p, r, s, says, on, over, pull } = pupil('tools'), t = inHall(w).find(t => t.type === wrong), part = parts(t).at(-1); assert.equal(says(), 0); s.tool = { id: 'winch' }; assert.equal(says(), 1); pull({ thing: t, part, at: { ...t.pos } }, { at: { x: 9.5, y: 4, z: -14 }, wall: true }); on(6, over); if (over()) { w.physics.free(); continue; }
    assert.equal(says(), 1, wrong); winch(w, r); for (const f of s.heard) f('used'); on(10, over); assert.ok(p.dead, wrong); w.physics.free();
  }
});
test('one shot anywhere in the hall never leaves the player without a word: they are told what to do, or it starts again', () => {
  for (const id of ['chain', 'tools']) { const seen = pupil(id), shots = inHall(seen.w).flatMap(t => parts(t).map(part => [t.id, part])); seen.w.physics.free();
    for (const [at, part] of shots) { const { w, says, on, over, s } = pupil(id), t = w.things.get(at); if (id === 'tools') s.tool = { id: 'winch' }; hit(w, t, part); on(12, over); assert.ok(over() || says() !== null, `${id}: ${t.type} ${part}`); w.physics.free(); } }
});
test('after the kill the guide asks for the claim, also when the scope is down, and for nothing else', () => {
  for (const scoped of [true, false]) {
    const { w, p, r, s, c, on, over } = pupil('drop'), file = { limp: false, filing: 0, ended: null }; Object.assign(s, { limp: () => file.limp, filing: 0, ended: null }); hit(w, r.hang.thing, 'chain'); on(8, over); assert.ok(p.dead); c.view.scoped = scoped;
    assert.equal(c.now(), null); file.limp = true; const n = c.now(); assert.deepEqual(n.keys, ['Enter']); assert.match(n.say, /claim/i); s.filing = 0.5; assert.equal(c.now(), null); s.filing = 0; s.ended = {}; assert.equal(c.now(), null); w.physics.free();
  }
});
test('the arrow comes at once after a shot that did not do it, and else only after a while', () => {
  for (const [id, hint] of [['chain', 'first'], ['tools', 'pull']]) { const { w, s, c } = pupil(id); if (id === 'tools') s.tool = { id: 'winch' }; c.time = 100; const step = c.now(); assert.equal(c.shows(step), null); for (const f of s.heard) f('crack'); c.time += 0.5; assert.equal(c.shows(step), null); c.time += 1; assert.equal(c.shows(step), hint); c.tried = null; c.waited = 9; assert.equal(c.shows(step), hint); w.physics.free(); }
  const { w, r, s, c } = pupil('chain'); c.time = 100; c.step = c.now(); for (const f of s.heard) f('crack'); hit(w, r.first.thing, 'bottom glass'); c.follow(); c.time += 3; assert.match(c.step.say, /heat lamp/); assert.equal(c.shows(c.step), null); w.physics.free();
});
