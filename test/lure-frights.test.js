import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from '../src/sim/lure.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { at, doing, gadget, lab, who } from './bench.js';
import { twin } from './twin.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), of = (w, kind) => w.events.filter(e => e.kind === kind), plain = { curious: 0.5, nervous: 0.3 }, frail = { curious: 0.15, nervous: 0.95 };
const add = (w, x, z, traits = {}, more = {}) => who(w, x, z, { ...more, traits: { ...plain, ...traits } }), until = (w, seconds, ok) => { for (let i = 0; i < seconds * 10; i++) { if (ok()) return true; w.run(0.1); } return ok(); };
const line = (from, to) => { const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, n = Math.hypot(d.x, d.y, d.z); return { x: d.x / n, y: d.y / n, z: d.z / n }; }, EYE = at(0, 10.3, 103);
const bullet = (w, hole, dir = { x: 0, y: -0.05, z: -1 }) => w.emit('shot', { at: hole, part: 'wall', loud: 0.45, dir }), over = p => [at(p.pos.x + 0.4, 0, p.pos.z - 10), { x: 0, y: -0.14, z: -1 }];
const same = (a, b, note = '') => assert.ok(a === b, `${note} ${a?.name ?? a} (${a?.id}) instead of ${b?.name ?? b} (${b?.id})`);
const all = d => (d ? [d, ...(d.also ?? [])] : []), says = (d, p) => all(d).find(a => a.who === p) ?? null;

const misses = (h, hole) => { const d = line(EYE, hole), k = (h.x - EYE.x) * d.x + (h.y - EYE.y) * d.y + (h.z - EYE.z) * d.z; return Math.hypot(EYE.x + d.x * k - h.x, EYE.y + d.y * k - h.y, EYE.z + d.z * k - h.z); };
function grazing(w, room, h) {
  for (const far of [9.5, 10.5, 11.5, 12.5]) for (const side of [0.9, -0.9, 0.75, -0.75, 0.5, -0.5]) { const n = flat(h, EYE), hole = at(h.x + (h.x - EYE.x) / n * far + side, room.min.y, h.z + (h.z - EYE.z) / n * far), off = misses(h, hole); if (off > 0.75 && off < 1.05 && w.roomAt(at(hole.x, hole.y + 0.1, hole.z)) === room) return hole; } return null;
}
const past = (w, p) => grazing(w, p.room, { ...p.pos, y: p.pos.y + 1.2 });
function* seated() {
  for (let i = 1; i < 400; i++) {
    const c = makeContract(i * 7919, { level: 1 }); if (!c.evening.quirks.some(q => q.id === 'jumpy') || c.weather === 'storm') continue; const { world: w, target: t } = buildWorld(c); w.run(1);
    for (const s of [...w.things.values()].filter(s => s.room.outdoors && s.def.draws.includes('sit') && grazing(w, s.room, at(s.pos.x, s.room.min.y + 1.2, s.pos.z))).slice(0, 2)) { t.goUse(s, 'sit'); if (until(w, 60, () => t.using?.thing === s) && t.using.verb === 'sit' && !t.alert && past(w, t)) { yield { w, t }; break; } }
    w.physics.free();
  }
}
test('somebody jumpy on a seat outdoors runs from a bullet that passes their head, stays on their guard after the second and leaves after the third, while somebody else goes to look', () => {
  const three = (w, t) => { for (const alert of [1, 2, 3]) {
    const hole = past(w, t); if (!hole || t.goal?.why) return false; const dir = line(EYE, hole); assert.ok(flat(hole, t.pos) > 9); if (alert === 3) add(w, hole.x + 2, hole.z + 1); const d = drawn(w, hole, { dir }), run = says(d, t); assert.equal(run?.mood, 'afraid', `shot ${alert}`); if (flat(run.to, t.pos) > 20) return false; if (alert === 3) assert.ok(d.who !== t && d.to, 'nobody goes to look'); const from = { ...t.pos }; let guard = 0, there = false; bullet(w, hole, dir); assert.equal(t.alert, alert);
    for (let i = 0; i < 120; i++) { w.run(0.1); if (flat(t.pos, run.to) < 0.4) there = true; if (t.reaction?.kind === 'suspect') guard += 0.1; } assert.ok(there, `shot ${alert}: ${flat(t.pos, run.to)} m off`); assert.ok(flat(run.to, from) > 2); if (alert < 3) assert.ok(alert === 1 ? guard < 2 : guard > 4, `shot ${alert}: on their guard for ${guard} s`);
  } return true; };
  for (const { w, t } of seated()) if (three(w, t)) return; assert.fail('no evening in which somebody jumpy sits outdoors with room behind them and the way out near');
});
test('whoever is very jumpy runs from every shot within fourteen metres, nearer people or not', () => {
  for (const far of [4, 9.5, 13.5]) { const w = lab({ min: at(-20, 0, -20), max: at(20, 9, 20) }), near = add(w, 1.5, -6), p = add(w, 0, -8 + far, frail), hole = at(0, 0, -8), d = drawn(w, hole), run = says(d, p); same(d.who, near, `${far} m`); assert.equal(run?.mood, 'afraid', `${far} m`); bullet(w, hole); w.run(6); assert.ok(flat(p.pos, run.to) < 0.4, `${far} m`); assert.ok(flat(p.pos, hole) > far + 1); assert.ok(of(w, 'lured').some(e => e.who === near)); }
  const w = lab({ min: at(-20, 0, -20), max: at(20, 9, 20) }), p = add(w, 4, 6.6, frail); assert.ok(!drawn(w, at(0, 0, -8))); bullet(w, at(0, 0, -8)); w.run(4); assert.ok(flat(p.pos, at(4, 0, 6.6)) < 0.01);
});
test('other jumpy people only run besides when the bullet gives them a start', () => {
  const make = () => { const w = lab(); add(w, 1.5, -10); return { w, p: add(w, 4, -8, { nervous: 0.8 }) }; }, calm = make(); assert.ok(!says(drawn(calm.w, at(0, 0, -11)), calm.p)); bullet(calm.w, at(0, 0, -11)); calm.w.run(4); assert.ok(flat(calm.p.pos, at(4, 0, -8)) < 0.01);
  const close = make(), hole = at(3.2, 0, -10), run = says(drawn(close.w, hole, { dir: { x: 0, y: -0.05, z: -1 } }), close.p); assert.equal(run?.mood, 'afraid'); bullet(close.w, hole); close.w.run(5); assert.ok(flat(close.p.pos, run.to) < 0.4);
});
test('one frightened person is announced alone, and nothing extra is said when nobody else runs', () => {
  const w = lab(), p = add(w, 0, 0, frail), d = drawn(w, at(0, 0, -10)); same(d.who, p); assert.ok(!('also' in d)); const v = lab(); add(v, 2, -8); assert.deepEqual(Object.keys(drawn(v, at(0, 0, -10))).sort(), ['mood', 'shots', 'to', 'who']);
});
test('a second bullet past the head of somebody who stays makes them wary, also while they sit', () => {
  const w = lab(), chair = w.add('spruce_log', at(0, 0, 4)), p = add(w, 0, 6); w.run(0.3); assert.ok(doing(w, p, chair, 'sit')); const near = add(w, 1, -5), shot = over(p); same(drawn(w, shot[0], { dir: shot[1] }).who, near); bullet(w, ...shot); w.run(0.5); assert.equal(p.reaction?.kind, 'startle'); assert.equal(p.alert, 1); w.run(1.5); assert.ok(!p.reaction, p.reaction?.kind);
  bullet(w, ...shot); assert.equal(p.alert, 2); assert.ok(until(w, 2, () => p.reaction?.kind === 'suspect')); assert.ok(p.reaction.left > 1.5); w.run(2.5); assert.equal(p.using?.verb, 'sit'); w.run(24); assert.equal(p.alert, 1); w.run(26); assert.equal(p.alert, 0);
});
test('somebody who sits and is drawn twice looks round first and walks slower the second time', () => {
  const w = lab(), chair = w.add('spruce_log', at(3, 0, -6)), p = add(w, 3, -4); w.run(0.3); assert.ok(doing(w, p, chair, 'sit')); const pace = () => { let v = 0; for (let i = 0; i < 60 && p.lure?.phase !== 'look'; i++) { w.run(0.1); if (p.path.length) v = Math.max(v, p.speed); } return v; };
  bullet(w, at(0, 1.4, -13.95)); const brisk = pace(); assert.ok(until(w, 16, () => p.using?.verb === 'sit')); bullet(w, at(0, 1.4, -13.95)); assert.equal(p.alert, 2); assert.ok(until(w, 1.5, () => p.reaction?.kind === 'suspect')); const slow = pace(); assert.ok(slow > 0 && slow < brisk * 0.7, `${slow} after ${brisk}`);
});
test('the second time a jumpy person runs they stay on their guard for longer, and walk back slowly', () => {
  const w = lab({ min: at(-20, 0, -20), max: at(20, 9, 20) }), p = add(w, 0, 0, frail), guard = () => { let s = 0; for (let i = 0; i < 120; i++) { w.run(0.1); if (p.reaction?.kind === 'suspect') s += 0.1; } return s; }; bullet(w, at(-3, 0, 0)); const first = guard(); bullet(w, at(p.pos.x - 3, 0, 0)); assert.equal(p.alert, 2); const second = guard(); assert.ok(first > 1 && second > first * 2, `${second} s after ${first} s`);
});

const FOR = { whistler: 8, thumb: 14, gust: 10, thunder: 8, page: 30, letter: 30 }, sounds = (id, make) => twin(make, m => drawn(m.w, m.at ?? m.thing.pos, { gadget: id, thing: m.thing ?? null }), m => gadget(m.w, id, { at: m.at ?? m.thing.pos, thing: m.thing ?? null }), { seconds: FOR[id] });
const comes = (r, i, note) => { assert.ok(r.same, note); same(r.p, r.w.people[i], `${note} ${r.said?.mood ?? 'nobody'}`); assert.ok(['first', 'together'].includes(r.verdict), `${note} ${r.verdict}`); assert.ok(r.place, `${note} ${r.off} m off`); };
test('the whistler shows who comes and where they stop, from as far as it is heard', () => {
  for (const x of [3, 8, 11]) comes(sounds('whistler', () => { const w = lab(); add(w, x, 0); add(w, -12.5, 5, { curious: 0.8 }); return { w, at: at(0, 0, 0) }; }), 0, `${x} m`);
  const r = sounds('whistler', () => { const w = lab({ min: at(-20, 0, -20), max: at(20, 9, 20) }); add(w, 16, 0); return { w, at: at(0, 0, 0) }; }); assert.ok(!r.said); assert.equal(r.reacted.length, 0);
});
test('the remote thumb shows who answers a telephone and who comes to what it switches on', () => {
  const phone = sounds('thumb', () => { const w = lab(), thing = w.add('telephone', at(0, 0, 0)); add(w, 5, 2); w.run(0.3); return { w, thing }; }); comes(phone, 0, 'telephone');
  const tune = sounds('thumb', () => { const w = lab(), thing = w.add('gramophone', at(0, 0, 0)); add(w, 2.8, 1); add(w, -2, -2, { curious: 0.1 }); w.run(0.3); return { w, thing }; }); comes(tune, 0, 'gramophone');
  const w = lab(), chair = w.add('spruce_log', at(0, 0, 0)); add(w, 3, 0); assert.ok(!drawn(w, chair.pos, { gadget: 'thumb', thing: chair })); assert.ok(!drawn(w, at(0, 0, 0), { gadget: 'thumb' }));
});
test('an air shell shows who comes', () => {
  comes(sounds('gust', () => { const w = lab(); add(w, 4, 0); return { w, at: at(0, 0, 0) }; }), 0, 'gust');
});
test('a thunderclap shows who runs and where to, but whoever comes gets no name and no place', () => {
  const both = lab(), calm = add(both, 4, 0), shy = add(both, -5, 2, { nervous: 0.85 }), d = drawn(both, at(0, 0, 0), { gadget: 'thunder' }); same(d.who, shy); assert.equal(d.mood, 'afraid'); assert.ok(!says(d, calm)); gadget(both, 'thunder', { at: at(0, 0, 0) }); both.run(6); assert.ok(flat(shy.pos, d.to) < 0.4);
  const one = lab(); add(one, 4, 0); const q = drawn(one, at(0, 0, 0), { gadget: 'thunder' }); assert.ok(q && !q.who && !q.to && !q.also); assert.equal(q.mood, 'unsure'); assert.ok(!drawn(lab(), at(0, 0, 0), { gadget: 'thunder' }));
});
const house = () => { const w = lab({ min: at(-10, 0, -8), max: at(10, 5, 8) }); w.addRoom({ id: 'bar', min: at(10, 0, -8), max: at(24, 5, 8) }); w.link('lab', 'bar', at(10, 0, 0)); return w; };
test('the front desk shows the target on the way to the place that was pointed at, and nobody else', () => {
  for (const spot of [at(18, 0, 2), at(23.8, 0, -7.9), at(3, 1.5, -4)]) comes(sounds('page', () => { const w = house(); add(w, -4, 0).target = true; add(w, 15, 1); return { w, at: spot }; }), 0, JSON.stringify(spot));
  const w = house(), chair = w.add('spruce_log', at(0, 0, 3)); add(w, 2, 0); assert.ok(!drawn(w, at(18, 0, 2), { gadget: 'page' }), 'no target, nobody called'); const t = add(w, 0, 5); t.target = true; w.run(0.3); assert.ok(doing(w, t, chair, 'sit')); const d = drawn(w, at(18, 0, 2), { gadget: 'page' }); same(d.who, t); assert.ok(d.to);
});
test('pointed at something to use, the front desk shows the target on the way to the place where it is used', () => {
  for (const type of ['carving_station', 'dining_chair', 'bathtub', 'grand_piano']) { const r = sounds('page', () => { const w = house(), thing = w.add(type, at(17, 0, 0)); add(w, -4, 0).target = true; add(w, 15, 4); w.run(0.3); return { w, thing }; }); same(r.p, r.w.people[0], type); assert.ok(r.place, `${type} ${r.off} m off`); }
});
test('the letter shows who reads it and where they find the target; only a question mark while the target walks or will be gone by then', () => {
  const make = () => { const w = house(); const log = w.add('spruce_log', at(15, 0, 2)), t = add(w, 15, 4); t.target = true; add(w, -6, 0); w.run(0.3); assert.ok(doing(w, t, log, 'sit')); w.people.reverse(); return { w, t, at: at(-6, 1.1, 0) }; }; comes(sounds('letter', make), 0, 'letter');
  const soon = make(); soon.t.using.left = 6; assert.ok(!drawn(soon.w, soon.at, { gadget: 'letter' }).to, 'the target gets up before the reader is there');
  const { w, at: hand } = make(); w.people[1].goTo(at(20, 0, -5)); const d = drawn(w, hand, { gadget: 'letter' }); same(d.who, w.people[0]); assert.equal(d.mood, 'unsure'); assert.ok(!d.to); assert.ok(!drawn(w, at(0, 0, 6), { gadget: 'letter' }), 'nobody there to read it');
});
test('whoever stands in the blast of an air shell gets no question mark; the next one does', () => {
  const w = lab(), hit = add(w, 0.5, 0), next = add(w, 4, 0), spot = at(0, 1, 0), d = drawn(w, spot, { gadget: 'gust' }); same(d?.who, next); assert.ok(!says(d, hit)); gadget(w, 'gust', { at: spot }); w.run(0.3); assert.ok(hit.down > 0);
  const alone = lab(); add(alone, 0.5, 0); assert.ok(!drawn(alone, spot, { gadget: 'gust' }));
});
test('a thing that sets off an accident of its own when switched names nobody and no place', () => {
  for (const type of ['belt_massager', 'static_machine', 'dumbwaiter']) { const w = lab(), t = w.add(type, at(0, 0, 0)); add(w, 3, 3); w.run(0.3); t.on = false; const d = drawn(w, t.pos, { gadget: 'thumb', thing: t }); assert.ok(d, type); assert.ok(!d.who && !d.to, `${type}: ${d.who?.name}`); }
});
test('nobody in a moving lift is sent to look, neither by the noise nor by the scope', () => {
  const w = lab(), rider = add(w, 1, 0), next = add(w, 3, 0), t = w.add('scent_diffuser', at(0, 0, 0)); w.run(0.2); rider.aboard = t; t.on = true; same(drawn(w, t.pos, { gadget: 'thumb', thing: t })?.who, next); gadget(w, 'thumb', { at: { ...t.pos }, thing: t }); w.run(1); assert.deepEqual(of(w, 'investigates').map(e => e.who.id), [next.id]);
});
test('gadgets that neither make a noise nor call anybody say nothing', () => { const w = lab(); add(w, 3, 0); for (const gadgetId of ['winch', 'frost', 'match', 'slick', 'seasoning']) assert.equal(drawn(w, at(0, 0, 0), { gadget: gadgetId }), null, gadgetId); });
test('the remote thumb shows who comes to an engine that it starts', () => {
  for (const [x, z] of [[5, 0], [-4, -4]]) { const w = lab({ outdoors: true, min: at(-20, 0, -20), max: at(20, 9, 20) }), t = w.add('snow_groomer', at(0, 0, 0)), p = add(w, x, z, { curious: 0.8 }); w.run(0.3); const d = drawn(w, t.pos, { gadget: 'thumb', thing: t }); same(d?.who, p, `${x}, ${z}`); gadget(w, 'thumb', { at: { ...t.pos }, thing: t }); w.run(6); assert.ok(of(w, 'investigates').some(e => e.who === p)); w.physics.free(); }
});
