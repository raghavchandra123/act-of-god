import { ROLES } from './roles.js';
import { FLUIDS } from './materials.js';
import { cloth, dose, holding } from './uses.js';
import { hatOf, hatOff, kindle, douse } from './worn.js';
import { words } from './things.js';
import { basin, dunk, fish, shy } from './dunk.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const GRUDGE = -0.25, FOOD = new Set(['nuts', 'shellfish']);
const edible = t => t && (t.def.dish || t.def.draws.some(v => v === 'eat' || v === 'drink'));

export const GADGETS = {
  winch: { name: 'Winch line', uses: 3, rank: 0, two: true, text: 'Pick two points. One gets dragged to the other. Between two solid things it becomes a tripwire.', trace: [4, 'A curl of thin steel line that nobody could place.'] },
  whistler: { name: 'Whistler', uses: 4, rank: 0, text: 'Makes an interesting noise where it lands. Curious people go and look, and a loose dog comes to it.', trace: null },
  thumb: { name: 'Remote thumb', uses: 4, rank: 0, text: 'Works any switch from here: phones, lifts, machines, heaters, lights, alarms.', trace: null },
  frost: { name: 'Frost shell', uses: 3, rank: 1, text: 'Freezes whatever is wet. On a dry floor it leaves a sheet of ice that melts away.', trace: null },
  match: { name: 'Hot shell', uses: 2, rank: 1, text: 'Burns fiercely for a few seconds, then leaves nothing behind.', trace: null },
  page: { name: 'Front desk', uses: 2, rank: 2, text: 'Has the target called to any room you point at.', trace: [3, 'A message from the front desk that nobody at the front desk remembers sending.'] },
  seasoning: { name: 'Seasoning', uses: 2, rank: 2, text: 'Dusts food or drink with whatever the target is allergic to. Otherwise it just makes people ill.', trace: null },
  gust: { name: 'Air shell', uses: 3, rank: 3, text: 'A shove with no bullet. Blows out flames, knocks things over, puts people off balance.', trace: null },
  nightcap: { name: 'Nightcap', uses: 2, rank: 3, text: 'Whoever eats or drinks it will nod off shortly, wherever they happen to be.', trace: [5, 'Traces of a sleeping draught, though half the guests take one.'] },
  slick: { name: 'Oil shell', uses: 3, rank: 4, text: 'Leaves a puddle of oil. Slippery, and it burns.', trace: null },
  thunder: { name: 'Thunderclap', uses: 1, rank: 4, text: 'One enormous bang from nowhere in particular. Loosens snow and nerves.', trace: null },
  letter: { name: 'Anonymous letter', uses: 2, rank: 5, text: 'Pick a guest. They go and have it out with the target, wherever that is. How it goes depends on how they felt already.', trace: [4, 'A letter that nobody admits to writing.'] }
};

const no = why => ({ ok: false, why });
const BITES = new Set(['glass', 'plate', 'canape']), bite = h => (h.who?.able && (BITES.has(h.what) || BITES.has(holding(h.who)?.what)) ? h.who : null);
const loose = t => !!t && !t.gone && (!t.fixed || t.supports().length && t.def.mount !== 'fixed' && !t.def.guards_drop);
const SHEETS = new Set(['cloth', 'canopy', 'blanket', 'linen', 'scarf', 'flag']), rug = t => !!t && !t.gone && t.def.mount === 'floor' && t.half.y < 0.06 && Object.values(t.parts).some(p => p.material === 'fabric');
const sheet = (t, part) => { const p = t && !t.gone && t.parts[part]; return p && !p.broken && SHEETS.has(part) && p.material === 'fabric' && !cloth(t) && t.def.mass > 10 ? p : null; };
const overhead = (w, a, b) => { const y = Math.min(a.y, b.y), r = w.roomAt({ x: (a.x + b.x) / 2, y, z: (a.z + b.z) / 2 }); return !!r && y - r.min.y > 1.7; };
const pulls = e => loose(e.thing) || rug(e.thing) || !!sheet(e.thing, e.part) || !!e.who && !e.who.dead;
const strung = h => !pulls(h) && !pulls(h.to);
const reader = (w, at) => { const far = p => Math.hypot(p.pos.x - at.x, p.pos.y + 1 - at.y, p.pos.z - at.z); return w.people.filter(p => p.role === 'guest' && !p.target && p.able && far(p) < 1.3).sort((a, b) => far(a) - far(b))[0]; };

export function check(w, id, hit) {
  const t = hit.thing;
  if (id === 'thumb' && !(t && (t.def.power || t.def.alarm || Object.values(t.parts).some(p => ['switch', 'sound'].includes(p.role)) || t.type === 'telephone'))) return no('Nothing there to switch.');
  if (id === 'thumb' && t.def.power && !t.def.power.source && t.type !== 'telephone' && (t.cut || !w.circuits.get(t.room.circuit).on)) return no('No power in it.');
  if ((id === 'seasoning' || id === 'nightcap') && !edible(t) && !bite(hit)) return no('Nobody would eat or drink that.');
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

const USE = {
  whistler: (w, h) => w.emit('whistle', { at: h.at, loud: 0.95, cause: h.event }),
  thumb(w, h) {
    const t = h.thing, sw = Object.values(t.parts).find(p => p.role === 'switch'), sound = Object.values(t.parts).find(p => p.role === 'sound'), ctx = { cause: h.event, dir: { x: 0.01, y: 0, z: -1 } };
    if (t.type === 'telephone') return w.emit('switched_on', { thing: t, loud: 0.9, cause: h.event }); if (t.def.power?.heat && !t.def.cooks) { t.on = t.runaway = true; return (t.heatCause = w.emit('runaway', { thing: t, loud: 0.1, cause: h.event })); }
    if (t.def.grabs && !t.def.bathes && t.on) { t.surprise = true; return w.emit('switched_on', { thing: t, loud: 0.4, cause: h.event }); }
    if (sw) { ROLES.switch(w, t, { ...sw }, ctx); if (['lift', 'cable_car'].includes(t.type) && !t.on) { t.jammed = true; w.emit('stuck', { thing: t, loud: 0.4, cause: h.event }); } return; }
    if (sound) return ROLES.sound(w, t, { ...sound }, ctx); t.on = !t.on; t.surprise = t.on; return w.emit(t.on ? 'switched_on' : 'switched_off', { thing: t, loud: 0.3, cause: h.event });
  },
  frost(w, h) {
    const near = w.puddles.filter(q => flat(q.at, h.at) < q.r + 1.8 && FLUIDS[q.fluid].freeze > -30); for (const q of near) { q.temp = -24; (h.event.also ??= []).push(q.cause); q.cause = h.event; q.burning = null; }
    for (const t of w.near(h.at, 1.4)) { t.temp = Math.min(t.temp, -25); if (t.burning) { t.burning = null; w.emit('fire_out', { thing: t, cause: h.event }); } snuff(w, t, { x: 0, y: -1, z: 0 }, h.event); const v = Object.values(t.parts).find(p => p.role === 'vessel' && !p.broken); if (v && t.litres > 0 && t.litres < 400 && FLUIDS[t.def.holds.fluid].freeze > -10) w.breakPart(t, v, { dir: { x: 0, y: -1, z: 0 }, cause: h.event, how: 'frost' }); }
    for (const f of w.embers) if (!f.spark && f.left > 0 && Math.hypot(f.at.x - h.at.x, f.at.y - h.at.y, f.at.z - h.at.z) < 1.4) douse(w, f, h.event);
    if (!near.length) { const q = w.pour('water', 3, h.at, -24, h.event); if (q) q.temp = -24; }
  },
  match: kindle,
  slick: (w, h) => w.pour('oil', 3, h.at, 15, h.event),
  thunder: (w, h) => w.emit('thunderclap', { at: h.at, loud: 2.8, cause: h.event }),
  page(w, h) { const p = w.people.find(p => p.target && p.able), r = w.roomAt(h.at); if (!p) return; const pad = 1.2; p.fleeing = null; p.goTo({ x: Math.min(r.max.x - pad, Math.max(r.min.x + pad, h.at.x)), y: r.min.y, z: Math.min(r.max.z - pad, Math.max(r.min.z + pad, h.at.z)) }, { why: h.event }); p.idle = 6; p.bring(w.emit('paged', { at: p.pos, who: p, to: r, cause: h.event }), r); },
  seasoning(w, h) { const a = w.people.find(p => p.target)?.traits.allergy, t = h.thing, p = bite(h); if (p) { const bit = { def: {}, parts: {}, ...(FOOD.has(a) ? { tainted: a, taintCause: h.event } : { spiked: h.event }) }; w.emit('seasoned', { at: p.pos, who: p, cause: h.event }); p.swallow(bit, h.event); return dose(w, p, bit); } t.taintCause = h.event; if (FOOD.has(a)) t.tainted = a; else t.spiked = h.event; w.emit('seasoned', { thing: t, cause: h.event }); },
  nightcap(w, h) { const p = bite(h); if (p) { w.emit('seasoned', { at: p.pos, who: p, cause: h.event }); return p.swallow({ def: {}, drowsy: h.event }, h.event); } h.thing.drowsy = h.event; w.emit('seasoned', { thing: h.thing, cause: h.event }); },
  letter(w, h) {
    const p = reader(w, h.at), t = w.people.find(q => q.target && !q.dead), e = w.emit('letter', { who: p, loud: 0, cause: h.event }); h.event.who = p;
    const talk = () => { p.freeze = 5; p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); if (t.using) t.using.left = Math.max(t.using.left, 5); else t.freeze = Math.max(t.freeze, 5); p.idle = 1; };
    const seek = tries => { if (t.dead || !p.able) return; p.goTo({ x: t.pos.x + 0.8, y: t.room.min.y, z: t.pos.z }, { why: e, then: () => { if (t.dead) return; if (p.room !== t.room || flat(p.pos, t.pos) > 2.5) return tries ? seek(tries - 1) : undefined; return (p.feelings.get(t) ?? 0) <= GRUDGE ? w.crowd.argue(p, t, e) : talk(); } }); p.idle = 4; }; p.fleeing = null; seek(12);
  },
  gust(w, h) {
    const d = h.dir ?? { x: 0, y: 0, z: -1 }; w.emit('gust', { at: h.at, loud: 0.5, cause: h.event });
    for (const t of w.near(h.at, 2.4)) { if (t.def.mount !== 'fixed') snuff(w, t, d, h.event); if (t.fixed) continue; if (t.def.mass > 25 && t.half.y > 0.6 && t.def.mass < 260) w.topple(t, d, h.event); else if (t.def.mass <= 60) w.push(t, d, 4.5, h.event, true); }
    for (const p of w.people) if (!p.dead && Math.hypot(p.pos.x - h.at.x, p.pos.y + 1 - h.at.y, p.pos.z - h.at.z) < 1.9) { const rail = w.near({ ...p.pos, y: p.pos.y + 0.5 }, 0.9, t => t.def.guards_drop && t.weak)[0]; if (hatOf(p)) hatOff(w, p, h.event); p.trip(w.emit('blown_over', { at: p.pos, who: p, loud: 0.3, cause: h.event })); if (rail) rail.cause = h.event; }
  },
  winch(w, h) {
    const a = h.thing, b = h.to.thing;
    for (const [e, o] of [[h, h.to], [h.to, h]]) { const p = sheet(e.thing, e.part); if (p) return strip(w, e.thing, p, o.at, h.event); if (rug(e.thing)) return whip(w, e.thing, o.at, h.event); }
    if (a && b && loose(a) && loose(b) && a.def.mass > b.def.mass * 1.5) return drag(w, b, h.at, h.event); if (loose(a)) return drag(w, a, h.to.at, h.event); if (loose(b)) return drag(w, b, h.at, h.event);
    const caught = [[h, h.to], [h.to, h]].filter(([e]) => e.who && !e.who.dead).map(([e, o]) => hook(w, e.who, o.at, h.event)); if (caught.length) return caught[0];
    w.wires.push({ a: { ...h.at }, b: { ...h.to.at }, cause: h.event, left: 3 }); return w.emit('strung', { at: h.at, cause: h.event });
  }
};

const reel = (w, end, to, s) => { w.line = { thing: { get pos() { return end(); } }, to: { ...to }, until: w.time + s }; };
const along = (from, to) => { const x = to.x - from.x, z = to.z - from.z, n = Math.hypot(x, z); return n > 0.1 ? { x: x / n, y: 0, z: z / n } : { x: 0, y: 0, z: 1 }; };
const above = (t, p) => { const c = t.pos, x = p.x - c.x, z = p.z - c.z, k = Math.cos(t.yaw), s = Math.sin(t.yaw); return Math.abs(x * k - z * s) <= t.half.x && Math.abs(x * s + z * k) <= t.half.z; };
const laden = (w, t) => [...w.things.values()].filter(o => o !== t && !o.gone && !o.fixed && Math.abs(o.pos.y - o.half.y - t.pos.y - t.half.y) < 0.12 && above(t, o.pos));

function hook(w, p, to, cause) { const u = p.using, e = w.emit('hooked', { at: p.pos, room: p.room, who: p, loud: 0.4, cause }); reel(w, () => ({ ...p.pos, y: p.pos.y + 0.9 }), to, 0.9); p.trip(e); if (u?.thing.def.bathes) p.knock(5, e, null); return e; }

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
  const e = w.emit('dragged', { thing: t, loud: 0.45, cause }); for (const s of t.supports()) if (t.fixed) w.breakPart(t, s, { dir: { x: to.x - t.pos.x || 0.01, y: 0, z: to.z - t.pos.z || 0.01 }, cause: e, how: 'strain' });
  if (t.fixed) w.release(t, e); if (t.joint) w.release(t, e); w.line = { thing: t, to: { ...to }, until: w.time + 1.6 }; t.cause = e; const o = basin(w, t, to); if (!t.within) haul(w, t, to, o, e); else if (o === t.within) dunk(w, t, o, to, e); else fish(w, t, to, () => haul(w, t, to, o, e)); return e;
}

function haul(w, t, to, o, e) {
  const v = Math.min(8.5, Math.max(3.2, 9.5 - t.def.mass / 110)), wheels = t.rolling, n = o ? 36 : 26; let stuck = 0, pace = v; w.roll(t); t.cause = e; w.line = { thing: t, to: { ...to }, until: w.time + n * 0.06 };
  for (let k = 0; k < n; k++) w.after(k * 0.06, () => {
    if (t.gone || t.landed || t.within) return; const p = t.pos, d = { x: to.x - p.x, y: to.y - p.y, z: to.z - p.z }, far = Math.hypot(d.x, d.y, d.z), gap = o && !o.gone ? shy(t, o) : Infinity; if (gap < 0.25 + pace * 0.06) return dunk(w, t, o, to, e); if (far < Math.max(t.half.x, t.half.z) + 0.25) { t.landed = true; return; }
    const now = t.body.linvel(); stuck = k && Math.hypot(now.x, now.y, now.z) < pace / 3 ? stuck + 1 : 0; if (stuck > 1) { t.landed = true; return; } pace = Math.min(v, 2 + gap * 4); t.cause = e; t.body.setLinvel({ x: d.x / far * pace, y: d.y > 1 && !o ? d.y / far * pace : now.y, z: d.z / far * pace }, true);
  });
  w.after(n * 0.06 + 0.24, () => { t.landed = false; if (!wheels && !t.gone && !t.within) w.settle(t); });
}

export function fire(w, id, hit) {
  const g = GADGETS[id]; if (!g) return no('Unknown gadget'); const c = check(w, id, hit); if (!c.ok) return c;
  const event = w.emit('gadget', { gadget: id, thing: hit.thing ?? hit.to?.thing ?? null, at: hit.at, loud: 0.05 }); USE[id](w, { ...hit, event }); return { ok: true, event };
}
