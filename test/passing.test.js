import test from 'node:test';
import assert from 'node:assert/strict';
import { THINGS } from '../src/sim/things.js';
import { at, lab, who } from './bench.js';

const CASES = [['bookcase', 'wall bracket'], ['suit_of_armour', 'stand'], ['wardrobe', 'front foot'], ['grandfather_clock', 'left foot']], hurt = (w, p) => !!p.dead || w.events.some(e => e.kind === 'hurt' && e.who === p);
const tip = (type, part, seed, put) => { const w = lab({ seed }), d = THINGS[type].size[2], t = w.add(type, at(0, 0, -14 + d / 2 + 0.05)), z = t.pos.z + t.half.z + 0.6, p = put(w, t, z); w.shoot(t, part, at(0.1, -0.05, -1)); const from = { ...p.pos }; w.run(4); const out = { hit: hurt(w, p), p, w, from }; return out; };
for (const [type, part] of CASES) {
  test(`${type}: someone standing right in front of it when it comes forward is hit nearly every time`, () => { let hits = 0; for (let seed = 1; seed <= 10; seed++) { const r = tip(type, part, seed, (w, t, z) => { const p = who(w, ((seed - 5.5) / 5) * t.half.x * 0.6, z); w.run(0.3); return p; }); if (r.hit) hits++; r.w.physics.free(); } assert.ok(hits >= 9, `hit ${hits} of 10`); });
  test(`${type}: someone walking past gets out of its way and goes on to where they were going`, () => {
    let hits = 0, went = 0; const n = 10; for (let seed = 1; seed <= n; seed++) { const way = seed % 2 ? 1 : -1, r = tip(type, part, seed, (w, t, z) => { const p = who(w, -way * 5, z + (seed % 3) * 0.3), to = way * ((seed - 5.5) / 5) * (t.half.x + 0.3); w.run(0.3); p.goTo(at(way * 6, 0, z)); for (let i = 0; i < 600 && (p.pos.x - to) * way < 0; i++) w.run(1 / 60); assert.ok(Math.abs(p.pos.x - to) < 0.1, 'never came past'); return p; }); if (r.hit) hits++; else if (!r.w.events.some(e => e.kind === 'slipped' && e.who === r.p)) { went++; r.w.run(6); assert.ok(Math.abs(r.p.pos.x - way * 6) < 1, `stopped at ${r.p.pos.x}`); } r.w.physics.free(); } assert.ok(hits <= 3, `hit ${hits} of ${n}`); assert.ok(went >= 6, `only ${went} of ${n} went on`);
  });
}
