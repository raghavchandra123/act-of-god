import { ROLES } from './roles.js';
import { FLUIDS } from './materials.js';
import { cloth, dose, holding, trap } from './uses.js';
import { hatOf, hatOff, kindle, douse } from './worn.js';
import { words } from './things.js';
import { BASINS, basin, dunk, fish, shy } from './dunk.js';
import { body, chest } from './seats.js';
import { climb, flightAt } from './nav.js';
import { soak } from './fields.js';
import { takes } from './habits-public.js';
import { drop, storms } from './quarrel.js';
import { WIDEST, bent, swung } from './swing.js';
import { flies, yanked } from './attention.js';
import { SPECIALS, allowed } from './specials.js';
import { level } from './upgrades.js';
import { handy, shrill, smear } from './specials-people.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const GRUDGE = -0.25, FOOD = new Set(['nuts', 'shellfish']);
const edible = t => t && (t.def.dish || t.def.draws.some(v => v === 'eat' || v === 'drink'));

export const GADGETS = {
  winch: { name: 'Winch line', uses: 3, rank: 0, two: true, text: 'Pick two points. One gets dragged to the other. Between two solid things it becomes a tripwire.', trace: [4, 'A curl of thin steel line that nobody could place.'] },
  whistler: { name: 'Whistler', uses: 4, rank: 0, text: 'Makes an interesting noise where it lands. Curious people go and look, and a loose dog comes to it.', trace: null },
  thumb: { name: 'Remote thumb', uses: 4, rank: 0, text: 'Works any switch from here: phones, lifts, machines, heaters, lights, alarms.', trace: null },
  frost: { name: 'Frost shell', uses: 3, rank: 1, text: 'Freezes whatever is wet, bath water with the bather in it included. On a dry floor it leaves a sheet of ice that melts away.', trace: null },
  match: { name: 'Hot shell', uses: 2, rank: 1, text: 'Burns fiercely for a few seconds, then leaves nothing behind.', trace: null },
  page: { name: 'Front desk', uses: 2, rank: 2, text: 'Has the target called to whatever you point at. If it can be used, they use it.', trace: [3, 'A message from the front desk that nobody at the front desk remembers sending.'] },
  seasoning: { name: 'Seasoning', uses: 2, rank: 2, text: 'Dusts food or drink with whatever the target is allergic to. Otherwise it just makes people ill.', trace: null },
  gust: { name: 'Air shell', uses: 3, rank: 3, text: 'A shove with no bullet. Blows out flames, knocks things over, puts people off balance.', trace: null },
  nightcap: { name: 'Nightcap', uses: 2, rank: 3, text: 'Whoever eats or drinks it will nod off shortly, wherever they happen to be.', trace: [5, 'Traces of a sleeping draught, though half the guests take one.'] },
  slick: { name: 'Oil shell', uses: 3, rank: 4, text: 'Leaves a puddle of oil. Slippery, and it burns.', trace: null },
  thunder: { name: 'Thunderclap', uses: 1, rank: 4, text: 'One enormous bang from nowhere in particular. Loosens snow and nerves.', trace: null },
  letter: { name: 'Anonymous letter', uses: 2, rank: 5, text: 'Pick a guest. They go and have it out with the target, wherever that is. How it goes depends on how they felt already.', trace: [4, 'A letter that nobody admits to writing.'] }
};

const TOUCH = 0.2, BRAKE = 1.5;
const no = why => ({ ok: false, why });
const BITES = new Set(['glass', 'plate', 'canape']), bite = h => (h.who?.able && (BITES.has(h.what) || BITES.has(holding(h.who)?.what)) ? h.who : null);
const wielded = t => t.carrier?.wields?.thing === t, loose = t => !!t && !t.gone && (!t.fixed || wielded(t) || t.supports().length && t.def.mount !== 'fixed' && !t.def.guards_drop);
const SHEETS = new Set(['cloth', 'canopy', 'blanket', 'linen', 'scarf', 'flag']), rug = t => !!t && !t.gone && t.def.mount === 'floor' && t.half.y < 0.06 && Object.values(t.parts).some(p => p.material === 'fabric');
const sheet = (t, part) => { const p = t && !t.gone && t.parts[part]; return p && !p.broken && SHEETS.has(part) && p.material === 'fabric' && !cloth(t) && t.def.mass > 10 ? p : null; };
const underfoot = (w, p) => { const l = flightAt(w.links, p); return l ? climb(l, p.z) : w.roomAt(p)?.min.y; };
const overhead = (w, a, b) => { const heights = [...Array(11).keys()].map(i => { const at = k => a[k] + (b[k] - a[k]) * i / 10, p = { x: at('x'), y: at('y'), z: at('z') }; return p.y - underfoot(w, p); }).filter(Number.isFinite); return heights.length > 0 && heights.every(h => h > 1.7); };
const pulls = e => loose(e.thing) || rug(e.thing) || !!sheet(e.thing, e.part) || !!e.who && !e.who.dead;
const strung = h => !pulls(h) && !pulls(h.to);
export const beside = (w, at, ok) => { const far = p => { const c = chest(p, 1); return Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z); }; return w.people.filter(p => ok(p) && far(p) < 1.3).sort((a, b) => far(a) - far(b))[0]; };
export const reader = (w, at) => beside(w, at, p => p.role === 'guest' && !p.target && p.able && !p.sleepwalks);

export const desk = (r, at, pad = 1.2) => ({ x: Math.min(r.max.x - pad, Math.max(r.min.x + pad, at.x)), y: r.min.y, z: Math.min(r.max.z - pad, Math.max(r.min.z + pad, at.z)) });
export const meets = t => ({ x: t.pos.x + 0.8, y: t.room.min.y, z: t.pos.z });

const part = (t, ...roles) => Object.values(t.parts).find(p => roles.includes(p.role));
// A machine that takes hold of people, once it runs, does so by surprise; a fan on the ceiling reaches nobody.
export const seizes = t => !!t.def.grabs && !t.def.bathes && t.def.mount !== 'ceiling' && !!t.on;

const BATHING = new Set(['bathe', 'wash', 'relax', 'chill']), HOLDS = 30, FREEZES = 22, COLD = -24;
const iced = t => t.set?.kind === 'frosted', water = t => !!t && !t.gone && (iced(t) || !t.shut && !t.set) && !!BASINS[t.type] && !!t.fluid.puts_out && t.litres > t.def.holds.litres * 0.15;
const bathers = (w, t) => (t.def.bathes ? w.people.filter(p => !p.dead && p.using?.thing === t && BATHING.has(p.using.verb)) : []);
// How far beyond the edge of a puddle a frost shell still reaches it.
export const chills = w => (level(w, 'frost') > 0 ? 2.7 : 1.8);
// What a frost shell does to the thing it hits, or to the bath of whoever it hits.
export function frosts(w, { thing, who }) {
  const u = who?.using, t = thing ?? (u && bathers(w, u.thing).includes(who) ? u.thing : null); if (!t) return { t }; if (t.def.holds?.fluid === 'oil' && t.fluidTemp > 120 && t.litres > 0 && !t.erupted) return { t, does: 'erupts' }; if (water(t) && bathers(w, t).length) return { t, does: 'holds' };
  const v = Object.values(t.parts).find(p => p.role === 'vessel' && !p.broken); if (v && t.litres > 0 && t.litres < 400 && FLUIDS[t.def.holds.fluid].freeze > -10) return { t, does: 'bursts' }; return { t, does: water(t) ? 'covers' : null };
}

export function thaws(w, t, e, kept = false) { t.set = null; t.jammed = t.shut = false; t.fluidTemp = t.def.holds.temp; return w.emit('thawed', { thing: t, cause: e, kept }); }
// The ice holds whoever is in the water. It melts after half a minute, which is longer than anybody lasts in it.
function iceOver(w, t, cause, lasts) {
  const e = (t.set = w.emit('frosted', { thing: t, loud: 0.2, cause })), until = w.time + HOLDS * lasts; for (const p of bathers(w, t)) trap(w, p, t, e); t.jammed = t.shut = true;
  const wait = () => {
    if (t.set !== e || t.gone) return; if (w.time >= until) return thaws(w, t, e);
    t.fluidTemp = -1; for (const p of w.people) if (!p.dead && p.trapped?.thing === t && p.trapped.t > FREEZES) p.die('frozen', p.trapped.cause, t); w.after(0.25, wait);
  }; wait();
}

const SHOVE = 4.5, FIRM = 60, SPENT = 0.1, shove = t => SHOVE * Math.min(1, FIRM / t.def.mass);
const lean = (w, t) => Math.min(WIDEST, Math.max(0.02, shove(t) / Math.sqrt(9.81 * w.long(t)))), hung = t => !t.gone && ['ceiling', 'cable'].includes(t.def.mount) && (!!t.joint || t.fixed && t.supports().some(p => /chain|cable|rope|hook|hanger/.test(p.name)));
const touched = (w, t) => w.people.filter(p => !p.dead && p.room && body(p).some(q => t.gap(q) < 0.25));
const leaning = (w, t, d, a) => { const { pos, turn } = swung(t, { x: d.x * a, z: d.z * a }, w.swaying.get(t)?.home ?? t.pos, w.rope(t)); return Object.create(t, { turn: { value: turn }, pos: { value: pos } }); };
// Which way an air shell sends it: hit in the middle along the shot, hit at an edge over to the other side, evenly in between, and away from a burst beside it.
// Few things are as wide everywhere as at their widest, so what looks like the edge begins well inside.
const EDGE = 0.6;
export function swingsTo(t, { thing, at, dir }) {
  if (!hung(t)) return null; const n = Math.hypot(dir.x, dir.z) || 1, f = { x: dir.x / n, z: dir.z / n }, q = t.turn ?? { x: 0, y: Math.sin(t.yaw / 2), z: 0, w: Math.cos(t.yaw / 2) }, r = { x: at.x - t.pos.x, y: at.y - t.pos.y, z: at.z - t.pos.z };
  if (thing !== t) { const far = Math.hypot(r.x, r.z), k = Math.min(1, far / 0.3), x = f.x * (1 - k) - r.x / (far || 1) * k, z = f.z * (1 - k) - r.z / (far || 1) * k, m = Math.hypot(x, z) || 1; return { x: x / m, y: 0, z: z / m }; }
  const up = { x: 2 * (q.x * q.y - q.w * q.z), y: 1 - 2 * (q.x * q.x + q.z * q.z), z: 2 * (q.y * q.z + q.w * q.x) }, along = r.x * up.x + r.y * up.y + r.z * up.z, side = -f.z * (r.x - up.x * along) + f.x * (r.z - up.z * along), C = Math.cos(t.yaw), S = Math.sin(t.yaw), wide = Math.abs(-f.z * C - f.x * S) * t.half.x + Math.abs(-f.z * S + f.x * C) * t.half.z, a = Math.max(-1, Math.min(1, side / (wide * EDGE))) * Math.PI / 2;
  return { x: f.x * Math.cos(a) + f.z * Math.sin(a), y: 0, z: f.z * Math.cos(a) - f.x * Math.sin(a) };
}
// Whether what hangs there swings when an air shell goes off beside it, and whom it meets on the way.
export function swings(w, t, hit) {
  const d = t && swingsTo(t, hit); if (!d) return null; const wide = lean(w, t), meets = new Set(); if (t.fixed && t.def.mount === 'ceiling' && wide > SPENT) for (let k = -0.6; k <= 0.8; k += 0.1) for (const p of touched(w, leaning(w, t, d, k * wide))) meets.add(p); return { d, wide, meets };
}
function swing(w, t, s, cause) {
  const e = (t.cause = w.emit('swings', { thing: t, loud: 0.2, cause })); if (t.joint) return w.push(t, s.d, shove(t), e); w.jolt(t, s.d, shove(t), e, WIDEST); const m = w.swaying.get(t); if (!m || t.def.mount !== 'ceiling') return; m.by = e; const met = new Set();
  const sweep = () => { if (w.swaying.get(t) !== m || m.by !== e || bent(m, w.time).left < SPENT) return; for (const p of touched(w, t)) if (!met.has(p)) { met.add(p); p.trip(w.emit('swings_into', { thing: t, who: p, at: { ...p.pos }, loud: 0.5, cause: e, knocks: true }), { shoved: true }); } w.after(0, sweep); }; w.after(0, sweep);
}

export function check(w, id, hit) {
  const t = hit.thing;
  if (id === 'thumb' && !(t && (t.def.power || t.def.alarm || Object.values(t.parts).some(p => ['switch', 'sound', 'clutch'].includes(p.role)) || t.type === 'telephone'))) return no('Nothing there to switch.');
  if (id === 'thumb' && part(t, 'clutch') && t.on) return no('It is already running.');
  if (id === 'thumb' && t.def.power && !t.def.power.source && t.type !== 'telephone' && (t.cut || !w.circuits.get(t.room.circuit).on)) return no('No power in it.');
  const any = id === 'seasoning' && level(w, id) > 2; if ((id === 'seasoning' || id === 'nightcap') && !edible(t) && !bite(hit) && !(any && handy(t))) return any ? no('Nobody would touch that.') : no('Nobody would eat or drink that.');
  if (id === 'letter' && hit.animal) return no(`The ${hit.animal} cannot read.`);
  if (id === 'letter' && !reader(w, hit.at)) return no('Only a guest would read it.');
  if (id === 'letter' && !w.people.some(p => p.target && !p.dead)) return no('There is nobody left to be angry with.');
  if (id === 'page' && !w.roomAt(hit.at)) return no('Point at a room.');
  if (id === 'winch' && !hit.to) return no('Pick a second point.');
  const pet = hit.animal ?? hit.to?.animal; if (id === 'winch' && pet && !pulls(hit) && !pulls(hit.to)) return no(`Leave the ${pet} out of this.`);
  if (id === 'winch' && !t && !hit.to.thing && !hit.who && !hit.to.who && !(hit.wall && hit.to.wall)) return no('One end has to be fixed to something.');
  if (id === 'winch' && t && t === hit.to.thing) return no(`Both ends are on the same ${words(t.type)}.`);
  if (id === 'winch' && [t, hit.to.thing].some(q => q?.within?.shut)) return no('The lid is down on it.');
  if (id === 'winch' && strung(hit) && overhead(w, hit.at, hit.to.at)) return no('Too high. Everyone would walk under it.');
  return { ok: true };
}

function snuff(w, t, d, cause) {
  const f = Object.values(t.parts).find(p => p.role === 'flame'); if (!t.lit || !f) return; if (!['wax', 'plant', 'wood', 'stone'].includes(f.material)) return ROLES.flame(w, t, f, { dir: d, cause, how: 'gust' }); t.lit = false; return w.emit('flame_out', { thing: t, cause });
}

// How far an air shell reaches, for things and for people, and how wide the puddle of an oil shell is: both half as far again from the second step on.
export const blast = w => { const k = level(w, 'gust') < 2 ? 1 : 1.5; return { things: 2.4 * k, people: 1.9 * k }; };
export const puddle = w => Math.sqrt(3 * 0.2) * (level(w, 'slick') < 2 ? 1 : 1.5);
// What seasoning does to whoever gets it: the allergy of the target if it can be fed to them, or else an upset stomach.
export const powder = (a, e) => ({ def: {}, parts: {}, ...(FOOD.has(a) ? { tainted: a, taintCause: e } : { spiked: e }) });

export const USE = {
  whistler: (w, h) => w.emit('whistle', { at: h.at, loud: 0.95, cause: h.event, ...shrill(w) }),
  thumb(w, h) {
    const t = h.thing, sw = part(t, 'switch', 'clutch'), sound = part(t, 'sound'), ctx = { cause: h.event, dir: { x: 0.01, y: 0, z: -1 } };
    if (t.type === 'telephone') return w.emit('switched_on', { thing: t, loud: 0.9, cause: h.event }); if (t.def.power?.heat && !t.def.cooks) { t.on = t.runaway = true; return (t.heatCause = w.emit('runaway', { thing: t, loud: 0.1, cause: h.event })); }
    if (seizes(t)) { t.surprise = true; return w.emit('switched_on', { thing: t, loud: 0.4, cause: h.event }); }
    if (sw) { ROLES[sw.role](w, t, { ...sw }, ctx); if (['lift', 'cable_car'].includes(t.type) && !t.on) { t.jammed = true; w.emit('stuck', { thing: t, loud: 0.4, cause: h.event }); } return; }
    if (sound) return ROLES.sound(w, t, { ...sound }, ctx); t.on = !t.on; t.surprise = t.on; return w.emit(t.on ? 'switched_on' : 'switched_off', { thing: t, loud: 0.3, cause: h.event });
  },
  frost(w, h) {
    const { t: hit, does } = frosts(w, h), lasts = h.special ? Infinity : level(w, 'frost') > 1 ? 3 : 1, wide = chills(w) / 1.8; if (does === 'covers' || does === 'holds') return iceOver(w, hit, h.event, lasts); if (does === 'erupts') soak(w, hit, 1, h.event);
    const near = w.puddles.filter(q => flat(q.at, h.at) < q.r + chills(w) && FLUIDS[q.fluid].freeze > -30); for (const q of near) { q.temp = COLD; q.slow = lasts; (h.event.also ??= []).push(q.cause); q.cause = h.event; q.burning = null; }
    for (const t of w.near(h.at, 1.4)) { t.quench(-25); if (t.burning) { t.burning = null; w.emit('fire_out', { thing: t, cause: h.event }); } snuff(w, t, { x: 0, y: -1, z: 0 }, h.event); const v = Object.values(t.parts).find(p => p.role === 'vessel' && !p.broken); if (v && t.litres > 0 && t.litres < 400 && FLUIDS[t.def.holds.fluid].freeze > -10) w.breakPart(t, v, { dir: { x: 0, y: -1, z: 0 }, cause: h.event, how: 'frost' }); }
    for (const f of w.embers) if (!f.spark && f.left > 0 && Math.hypot(f.at.x - h.at.x, f.at.y - h.at.y, f.at.z - h.at.z) < 1.4) douse(w, f, h.event);
    if (!near.length && does !== 'erupts') { const q = w.pour('water', 3 * wide ** 2, h.at, COLD, h.event); if (q) { q.temp = COLD; q.slow = lasts; } }
  },
  match: (w, h) => kindle(w, h, level(w, 'match') > 1 ? 2 : 1),
  slick(w, h) { const wide = level(w, 'slick') < 2 ? 0 : puddle(w); return w.pour('oil', wide && flightAt(w.links, h.at) ? wide ** 2 / 0.2 : 3, h.at, 15, h.event, undefined, wide); },
  thunder: (w, h) => w.emit('thunderclap', { at: h.at, loud: 2.8, cause: h.event }),
  page(w, h, p = w.people.find(p => p.target && p.able && !p.sleepwalks)) { const r = w.roomAt(h.at), [verb] = p && h.thing ? takes(w, p, h.thing) : []; if (!p) return; p.fleeing = null; if (!(verb && p.goUse(h.thing, verb, { why: h.event }))) p.goTo(desk(r, h.at), { why: h.event }); p.idle = 6; p.bring(w.emit('paged', { at: p.pos, who: p, to: r, cause: h.event }), r); },
  seasoning(w, h) { const a = w.people.find(p => p.target)?.traits.allergy, t = h.thing, p = bite(h); if (p) { const bit = powder(a, h.event); w.emit('seasoned', { at: p.pos, who: p, cause: h.event }); p.swallow(bit, h.event); return dose(w, p, bit); } if (!edible(t)) return smear(w, t, a, h.event); t.taintCause = h.event; if (FOOD.has(a)) t.tainted = a; else t.spiked = h.event; w.emit('seasoned', { thing: t, cause: h.event }); },
  nightcap(w, h) { const p = bite(h); if (p) { w.emit('seasoned', { at: p.pos, who: p, cause: h.event }); return p.swallow({ def: {}, drowsy: h.event }, h.event); } h.thing.drowsy = h.event; w.emit('seasoned', { thing: h.thing, cause: h.event }); },
  letter(w, h, p = reader(w, h.at), t = w.people.find(q => q.target && !q.dead)) {
    const e = w.emit('letter', { who: p, loud: 0, cause: h.event }); h.event.who = p;
    const talk = () => { p.freeze = 5; p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); if (t.using) t.using.left = Math.max(t.using.left, 5); else t.freeze = Math.max(t.freeze, 5); p.idle = 1; };
    const seek = tries => { if (t.dead || !p.able) return; p.goTo(meets(t), { why: e, then: () => { if (t.dead) return; if (p.room !== t.room || flat(p.pos, t.pos) > 2.5) return tries ? seek(tries - 1) : undefined; return (p.feelings.get(t) ?? 0) <= GRUDGE ? w.crowd.argue(p, t, e) : talk(); } }); p.idle = 4; }; p.fleeing = null; if (!storms(w, p, t, e)) seek(12);
  },
  gust(w, h) {
    const d = h.dir ?? { x: 0, y: 0, z: -1 }, far = blast(w); w.emit('gust', { at: h.at, loud: 0.5, cause: h.event });
    for (const t of w.near(h.at, far.things)) { if (t.def.mount !== 'fixed') snuff(w, t, d, h.event); const s = swings(w, t, h.to ? { thing: t, at: t.pos, dir: d } : { thing: h.thing, at: h.at, dir: d }); if (s) { swing(w, t, s, h.event); continue; } if (t.fixed) continue; if (t.def.mass > 25 && t.half.y > 0.6 && t.def.mass < 260) w.topple(t, d, h.event); else if (t.def.mass <= 60) w.push(t, d, 4.5, h.event, true); }
    for (const p of w.people) { const c = chest(p, 1); if (p.dead || Math.hypot(c.x - h.at.x, c.y - h.at.y, c.z - h.at.z) >= far.people) continue; const rail = w.near({ ...p.pos, y: p.pos.y + 0.5 }, 0.9, t => t.def.guards_drop && t.weak)[0]; if (hatOf(p)) hatOff(w, p, h.event); p.trip(w.emit('blown_over', { at: p.pos, who: p, loud: 0.3, cause: h.event }), h.to ? { yaw: Math.atan2(d.x, d.z) } : {}); if (rail) rail.cause = h.event; }
  },
  winch(w, h) { const m = moves(h); return PULL[m.how](w, m, h.event); }
};

// Which end the winch moves, and how. The line on the screen asks the same question before the second point is fired.
export function moves(h) {
  for (const [e, o] of [[h, h.to], [h.to, h]]) { const part = sheet(e.thing, e.part); if (part) return { how: 'strip', thing: e.thing, part, to: o.at }; if (rug(e.thing)) return { how: 'whip', thing: e.thing, to: o.at }; }
  const a = h.thing, b = h.to.thing, drags = (thing, to) => ({ how: 'drag', thing, to }); if (loose(a) && loose(b) && a.def.mass > b.def.mass * 1.5) return drags(b, h.at); if (loose(a)) return drags(a, h.to.at); if (loose(b)) return drags(b, h.at);
  const caught = [[h, h.to], [h.to, h]].filter(([e]) => e.who && !e.who.dead).map(([e, o]) => ({ who: e.who, to: o.at })); return caught.length ? { how: 'hook', ...caught[0], caught } : { how: 'string', a: h.at, b: h.to.at };
}
export const PULL = {
  strip: (w, m, cause) => strip(w, m.thing, m.part, m.to, cause), whip: (w, m, cause) => whip(w, m.thing, m.to, cause), drag: (w, m, cause) => drag(w, m.thing, m.to, cause), hook: (w, m, cause) => m.caught.map(c => hook(w, c.who, c.to, cause))[0],
  string(w, m, cause) { w.wires.push({ a: { ...m.a }, b: { ...m.b }, cause, left: 3 }); return w.emit('strung', { at: m.a, cause }); }
};

const reel = (w, end, to, s) => { w.line = { thing: { get pos() { return end(); } }, to: { ...to }, until: w.time + s }; };
const along = (from, to) => { const x = to.x - from.x, z = to.z - from.z, n = Math.hypot(x, z); return n > 0.1 ? { x: x / n, y: 0, z: z / n } : { x: 0, y: 0, z: 1 }; };
const above = (t, p) => { const c = t.pos, x = p.x - c.x, z = p.z - c.z, k = Math.cos(t.yaw), s = Math.sin(t.yaw); return Math.abs(x * k - z * s) <= t.half.x && Math.abs(x * s + z * k) <= t.half.z; };
export const laden = (w, t) => [...w.things.values()].filter(o => o !== t && !o.gone && !o.fixed && Math.abs(o.pos.y - o.half.y - t.pos.y - t.half.y) < 0.12 && above(t, o.pos));

function hook(w, p, to, cause) { const u = p.using, e = w.emit('hooked', { at: p.pos, room: p.room, who: p, loud: 0.4, cause }); reel(w, () => chest(p), to, 0.9); p.trip(e); if (u?.thing.def.bathes) p.knock(5, e, null); yanked(w, p, e); return e; }

function strip(w, t, p, to, cause) {
  p.broken = true; p.role = 'loose'; const load = laden(w, t), e = w.emit('pulled_off', { thing: t, part: p.name, to: { ...to }, load: load.length, loud: 0.35, cause }), d = along(t.pos, to), top = t.pos.y + t.half.y; reel(w, () => t.pos, to, 0.9);
  for (const o of load) for (let k = 0; k < 28; k++) w.after(k * 0.05, () => { if (o.gone || o.pos.y - o.half.y < top - 0.15) return; o.cause = e; o.body.setLinvel({ x: d.x * 3.4, y: o.body.linvel().y, z: d.z * 3.4 }, true); });
  for (const q of w.people) if (q.using?.thing === t && ['sit', 'sleep'].includes(q.using.verb)) q.trip(e); return e;
}

function whip(w, t, to, cause) {
  const e = w.emit('dragged', { thing: t, loud: 0.35, cause }), d = along(t.pos, to), on = laden(w, t); t.cause = e; reel(w, () => t.pos, to, 0.9);
  for (const p of w.people) if (!p.dead && p.room === t.room && p.pos.y - t.pos.y < 0.3 && above(t, p.pos)) p.trip(e);
  for (const o of on) if (o.half.y > 0.5 && o.half.y > Math.min(o.half.x, o.half.z) * 1.3 && o.def.mass < 260) w.topple(o, { x: -d.x, y: 0, z: -d.z }, e); else if (o.def.mass < 260) w.push(o, d, 1.5, e);
  for (let k = 0; k < 12; k++) w.after(k * 0.06, () => { if (!t.gone) t.body.setLinvel({ x: d.x * 1.4, y: t.body.linvel().y, z: d.z * 1.4 }, true); }); return e;
}

function drag(w, t, to, cause) {
  const e = w.emit('dragged', { thing: t, loud: 0.45, cause }); flies(w, t, e); if (wielded(t)) drop(w, t.carrier, e); for (const s of t.supports()) if (t.fixed) w.breakPart(t, s, { dir: { x: to.x - t.pos.x || 0.01, y: 0, z: to.z - t.pos.z || 0.01 }, cause: e, how: 'strain' });
  if (t.fixed) w.release(t, e); if (t.joint) w.release(t, e); w.line = { thing: t, to: { ...to }, until: w.time + 1.6 }; t.cause = e; const o = basin(w, t, to); if (!t.within) haul(w, t, to, o, e); else if (o === t.within) dunk(w, t, o, to, e); else fish(w, t, to, () => haul(w, t, to, o, e)); return e;
}

// The line pulls at full speed until the thing touches the point where it is fixed, or something holds it up. Then it goes slack, and the floor and the last of the line brake it; nothing brakes a fall.
function haul(w, t, to, o, e) {
  const v = Math.min(8.5, Math.max(3.2, 9.5 - t.def.mass / 110)), wheels = t.hauled ? t.hauled.wheels : t.rolling, n = o ? 36 : 26, line = (t.hauled = w.line = { thing: t, to: { ...to }, until: w.time + n * 0.06, wheels }); let stuck = 0, pace = v; w.roll(t); t.cause = e;
  const slack = () => { if (t.hauled !== line) return; t.hauled = null; line.until = w.time; if (wheels || t.gone || t.within) return; w.settle(t); if (t.nearest({ ...t.pos, y: -99 }).y - t.room.min.y > 0.3) return; t.body.setLinearDamping(BRAKE); w.after(1, () => { if (!t.gone && !t.hauled && !t.rolling) t.body.setLinearDamping(0.15); }); };
  for (let k = 0; k < n; k++) w.after(k * 0.06, () => {
    if (t.gone || t.hauled !== line || t.within) return; const p = t.pos, d = { x: to.x - p.x, y: to.y - p.y, z: to.z - p.z }, far = Math.hypot(d.x, d.y, d.z), gap = o && !o.gone ? shy(t, o) : Infinity; if (gap < 0.25 + pace * 0.06) return dunk(w, t, o, to, e); if (t.gap(to) < TOUCH) return slack();
    const now = t.body.linvel(); stuck = k && Math.hypot(now.x, now.y, now.z) < pace / 3 ? stuck + 1 : 0; if (stuck > 1) return slack(); pace = Math.min(v, 2 + gap * 4); t.cause = e; t.body.setLinvel({ x: d.x / far * pace, y: d.y > 1 && !o ? d.y / far * pace : now.y, z: d.z / far * pace }, true);
  });
  w.after(n * 0.06 + 0.24, slack);
}

export function fire(w, id, hit) {
  const g = GADGETS[id]; if (!g) return no('Unknown gadget'); const c = hit.special ? allowed(w, id, hit) : check(w, id, hit); if (!c.ok) return c;
  const event = w.emit('gadget', { gadget: id, thing: hit.thing ?? hit.to?.thing ?? null, at: hit.at, loud: 0.05, ...(hit.special && { special: true }) }); (hit.special ? SPECIALS[id].use : USE[id])(w, { ...hit, event }); return { ok: true, event };
}
