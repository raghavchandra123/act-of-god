import { makeContract, buildWorld } from '../src/sim/contract.js';
import { drawn } from '../src/sim/lure.js';
import { pinned } from '../src/sim/habits-public.js';
import { rng } from '../src/sim/world.js';
import { twin } from './twin.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ready = p => p.able && p.room && !p.fleeing && !p.onStairs && !pinned(p) && !p.using?.thing.ride && p.using?.verb !== 'eat' && !p.job && !p.goal?.why;
function hole(w, t) {
  const r = t.room, inside = x => x > r.min.x + 0.5 && x < r.max.x - 0.5; for (const d of [2.5, -2.5, 3.5, -3.5, 1.5, -1.5, 5, -5]) for (const at of [{ x: t.pos.x + d, y: r.min.y + 1.4, z: r.min.z + 0.05 }, { x: t.pos.x + d, y: r.min.y, z: t.pos.z }]) {
    const far = flat(t.pos, at); if (inside(at.x) && far > 1.4 && far < 8 && !w.people.some(p => p !== t && !p.dead && Math.abs(p.pos.y - r.min.y) < 3 && flat(p.pos, at) < far + 0.5)) return at;
  }
  return null;
}
export function evening(seed) {
  const { world: w, target: t } = buildWorld(makeContract(seed * 7919, { level: 1 })); w.run(20 + (seed % 5) * 6); let at = null; for (let k = 0; k < 160 && !(ready(t) && (at = hole(w, t))); k++) { w.run(0.5); at = null; }
  if (!at) return { seed, skipped: t.dead ? 'dead' : 'never nearest' }; const curious = t.traits.curious ?? 0.4, nervous = t.traits.nervous ?? 0.3, kind = nervous > 0.7 ? 'jumpy' : curious < 0.2 ? 'stolid' : curious > 0.9 ? 'nosy' : 'plain', shoot = () => w.emit('shot', { at, part: 'wall', loud: 0.45, dir: { x: 0, y: -0.1, z: -1 } });
  if (kind === 'stolid') { shoot(); w.run(1); } const says = drawn(w, at, { dir: { x: 0, y: -0.1, z: -1 } }), d = [says, ...(says?.also ?? [])].find(a => a?.who === t) ?? says, n = w.events.length, from = { ...t.pos }, doing = t.using ? `${t.using.verb} ${t.using.thing.type}` : t.goal ? 'walking' : 'standing'; shoot(); let off = 99, after = null, began = null;
  for (let i = 0; i < 140 && after === null; i++) { w.run(0.1); if (began === null && flat(t.pos, from) > 0.1) began = i / 10; if (d?.who === t && t.lure?.phase === 'look') { if (d.to) off = flat(t.pos, d.to); after = i / 10; } if (t.dead) break; }
  const drew = w.events.slice(n).filter(e => e.kind === 'lured' || e.kind === 'alarmed'), lured = kind === 'jumpy' && drew.find(e => e.who === t) || drew[0], stopped = w.events.slice(n).filter(e => e.who === t && ['flees', 'death', 'slipped', 'trips', 'hurt'].includes(e.kind)).map(e => e.kind); return { seed, kind, room: t.room?.id, doing, near: d ? d.who === t : null, who: lured?.who === t ? 'target' : lured ? 'other' : 'nobody', off, after, began, stopped, vague: !!d && !d.to, upset: w.events.slice(n).filter(e => ['choking', 'dropped'].includes(e.kind) && w.chain(e)[0] === w.events[n]).map(e => e.kind), came: d?.to ? off < 0.4 : after !== null };
}
export const evenings = (from, to) => Array.from({ length: to - from }, (_, i) => evening(from + i));

const EYE = { x: -2, y: 12, z: 103 };
const FINE = new Set(['first', 'together']);
function aimed(seed, nervous, anywhere) {
  const { world: w } = buildWorld(makeContract(seed * 7919, { level: 1 })), r = rng(seed * 31 + 7), pick = a => a[Math.floor(r() * a.length)]; w.run(10 + r() * 25); if (nervous !== null) for (const p of w.people) p.traits.nervous = nervous;
  const things = [...w.things.values()].filter(t => !t.gone && t.room && (anywhere || w.people.some(p => p.able && p.room === t.room && flat(p.pos, t.pos) < 9))), thing = pick(things), part = pick(Object.keys(thing.parts)), c = thing.pos, at = { x: c.x, y: c.y, z: c.z + thing.half.z }, d = { x: at.x - EYE.x, y: at.y - EYE.y, z: at.z - EYE.z }, k = Math.hypot(d.x, d.y, d.z);
  return { w, thing, part, role: thing.parts[part].role, at, dir: { x: d.x / k, y: d.y / k, z: d.z / k }, seconds: thing.type === 'telephone' ? 70 : 20 };
}
// The scope promises that somebody comes, not that they are the first to stir: late but right is who finds somebody else there, and is counted on its own.
export function mark(r) { const right = !!r.p && r.verdict === 'later' && (!r.said.to || r.place); return { late: right && r.beaten, wrong: !r.same || (r.p ? !r.stopped && (!right && !FINE.has(r.verdict) || !!r.said.to && !r.place) || r.early : !r.said && r.reacted.length > 0) || r.also.some(a => !a.stopped && (a.when === null || !a.place)) }; }
export function scope(seed, { nervous = null, anywhere = false } = {}) {
  const r = twin(() => aimed(seed, nervous, anywhere), m => drawn(m.w, m.at, { thing: m.thing, part: m.part, dir: m.dir }), m => m.w.shoot(m.thing, m.part, m.dir, null, m.at)), { said, p, w, thing, part, role } = r, name = o => `${o.name}${o.role === 'guest' ? '' : ` (${o.role})`}`;
  const { late, wrong } = mark(r); w.physics.free();
  return { seed, thing: thing.type, part, role, answer: p ? (said.to ? 'named' : 'person') : said ? 'unsure' : 'nobody', said: said && `${said.mood}${p ? ` ${name(p)}` : ''}${said.shots > 1 ? ' on the second shot' : ''}`, verdict: r.verdict, off: p && said.to ? +Math.min(r.off, 99).toFixed(1) : null, reacted: r.reacted.slice(0, 5).map(s => `${name(s.q)} ${s.how} ${s.when}`), wrong, late, stopped: r.stopped, also: r.also.map(a => `${name(a.q)} ${a.mood} ${a.when ?? 'stays'} ${a.to ? `${a.off.toFixed(1)} m off` : ''}`), needless: !!said && !p && !r.reacted.length, then: wrong ? w.events.filter(e => e.time >= r.start && (r.reacted.some(s => s.q === e.who) || e.who === p && p || e.thing === thing)).map(e => e.kind).slice(0, 14) : undefined };
}
export function tally(all) {
  const of = kind => all.filter(r => r.answer === kind), line = (name, l) => { const n = f => l.filter(f).length; return `${l.length} ${name} (${n(r => r.verdict === 'first')} first, ${n(r => r.verdict === 'together')} together with somebody else, ${n(r => r.verdict === 'later' && !r.late && !r.wrong)} first there after others set off, ${n(r => r.late)} late but right, ${n(r => r.stopped)} stopped by an accident, ${n(r => r.wrong)} wrong)`; }, open = of('unsure'), none = of('nobody');
  return `${all.length} shots: ${line('named', of('named'))}, ${line('with a question mark', of('person'))}, ${open.length} UNSURE WHO = ${Math.round(open.length / all.length * 100)} % (${open.filter(r => r.needless).length} needless), ${none.length} nobody (${none.filter(r => r.wrong).length} wrong)`;
}
export function judge(all, assert) {
  const of = (...kinds) => all.filter(r => kinds.includes(r.answer)), wrong = l => l.filter(r => r.wrong), person = of('person'), shown = of('named', 'person').length, late = kind => of(kind).filter(r => r.late);
  assert.ok(shown >= all.length * 2 / 3, `${shown} of ${all.length} show a person`); assert.ok(wrong(of('named', 'nobody', 'unsure')).length <= 1, JSON.stringify(wrong(of('named', 'nobody', 'unsure')))); for (const kind of ['named', 'person']) assert.ok(late(kind).length <= 2, JSON.stringify(late(kind)));
  assert.ok(wrong(person).length <= Math.max(1, person.length / 10), JSON.stringify(wrong(person)));
}
