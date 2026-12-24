import test from 'node:test';
import assert from 'node:assert/strict';
import { at, lab, who, kinds, mine } from './bench.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lake = w => { const l = w.add('frozen_lake', at(0, 0, 0)), p = who(w, 0, 0); w.run(0.3); for (let i = 0; i < 3; i++) w.shoot(l, 'sheet', { x: 0, y: -1, z: -0.2 }, null, at(0.3 * i, 0.1, 0)); for (let i = 0; i < 200 && !p.dead?.afloat; i++) w.run(0.05); return p; };
const wire = w => { const f = w.add('fuse_box', at(-13, 1.5, 0)), j = w.add('jukebox', at(0, 0, -1.4)); w.run(0.2); w.shoot(f, 'fuses'); w.pour('water', 30, at(0, 0, 0), 15, w.events.at(-1), j.room); const p = who(w, 0, 0.3); w.shoot(j, 'cable'); for (let i = 0; i < 100 && !p.dead; i++) w.run(0.05); return p; };
const blaze = w => { const p = who(w, 0, 0), e = w.emit('shot', { at: p.pos }), q = w.pour('spirits', 6, at(0, 0, 0), 15, e, p.room); q.burning = { left: 40, cause: w.emit('ignite', { at: q.at, cause: e }) }; p.scorch = () => {}; p.die('burned', q.burning.cause); return p; };
const calm = w => { const p = who(w, 0, 0); p.die('crushed', w.emit('shot', { at: p.pos })); return p; };
const call = (make, { room = {}, from = [5, 2], before = () => {}, s = 25 } = {}) => {
  const w = lab(room), p = make(w); assert.ok(p.dead, 'nobody died'); before(w); const g = who(w, ...from, { name: 'Bram Holt', role: 'guard' }); g.yaw = Math.atan2(p.pos.x - from[0], p.pos.z - from[1]); let near = Infinity, hot = 0; for (let i = 0; i < s * 20 && !g.dead; i++) { w.run(0.05); near = Math.min(near, flat(g.pos, p.pos)); hot = Math.max(hot, g.exposure); }
  const out = { w, p, g, near, hot, end: flat(g.pos, p.pos), off: Math.abs(((Math.atan2(p.pos.x - g.pos.x, p.pos.z - g.pos.z) - g.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI), sent: w.events.some(e => e.kind === 'body_found' && e.body === p) }; w.physics.free(); return out;
};

test('the guard who is called to a body in the lake stops on firm ice on his own side, and looks at it', () => {
  for (const from of [[9, 3], [-9, 2], [2, -10], [0, 9]]) { const { g, p, near, end, off, sent } = call(lake, { room: { outdoors: true }, from }); assert.ok(sent, 'never found'); assert.ok(!g.dead, `${g.dead?.how} from ${from}`); assert.ok(near >= 3.4 && end < 4, `came within ${near.toFixed(2)} m, stopped at ${end.toFixed(2)} m`); assert.ok(off < 0.3, `looks ${off.toFixed(1)} away`); assert.ok((g.pos.x - p.pos.x) * from[0] + (g.pos.z - p.pos.z) * from[1] > 0, 'crossed to the other side'); assert.ok(!g.job && !g.goal, 'still on the errand'); }
});
test('a live puddle and a fire stop him the same way, at their edge', () => {
  { const { w, g, p, near, end, sent } = call(wire), q = w.puddles.find(q => q.live); assert.equal(p.dead.how, 'electrocuted'); assert.ok(q, 'no longer live'); assert.ok(sent && !g.dead, g.dead?.how); assert.ok(flat(g.pos, q.at) > q.r + 0.5 && end < q.r + 2.5, `${end.toFixed(2)} m, puddle ${q.r.toFixed(2)}`); assert.ok(near > q.r - flat(p.pos, q.at)); }
  { const { w, g, near, hot, sent } = call(blaze, { room: { outdoors: true }, from: [9, 3] }), { r } = w.puddles.find(q => q.burning); assert.ok(sent && !g.dead, g.dead?.how); assert.equal(hot, 0, 'scorched'); assert.ok(near > r + 0.8 && near < r + 1.6, `${near.toFixed(2)} m, fire ${r.toFixed(2)}`); }
});
test('whoever comes to look out of curiosity stops too', () => {
  const w = lab({ outdoors: true }), p = lake(w), g = who(w, 8, 2, { name: 'Cleo Marsh' }), e = w.emit('body_found', { at: p.pos, who: null, body: p, loud: 0, cause: p.dead.event }); g.goTo(at(p.pos.x + 0.8, 0, p.pos.z), { why: e }); w.run(20); assert.ok(!g.dead, g.dead?.how); assert.ok(flat(g.pos, p.pos) >= 3.4 && flat(g.pos, p.pos) < 4); w.physics.free();
});
test('in the dark he does not see the wet floor and walks into it, and that is the player\'s doing', () => {
  const { w, g, sent } = call(wire, { before: w => { w.rooms.get('lab').darkBy = w.events.find(e => e.kind === 'shot'); }, from: [5, 1.5] }); assert.ok(sent, 'never found'); assert.equal(g.dead?.how, 'electrocuted'); assert.ok(mine(w, g.dead.event));
});
test('a body with nothing dangerous round it is still looked at from close by', () => { const { g, near, sent } = call(calm); assert.ok(sent && !g.dead); assert.ok(near < 0.6, `${near.toFixed(2)} m`); });
test('a puddle that is only wet does not keep him away', () => { const { sent, near } = call(w => { const p = calm(w); w.pour('water', 10, at(0, 0, 0), 15, null, p.room); return p; }); assert.ok(sent); assert.ok(near < 2, `${near.toFixed(2)} m`); });
