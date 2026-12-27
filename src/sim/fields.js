import { MATERIALS, FLUIDS } from './materials.js';
import { upright } from './uses.js';
import { HEARTH, span, stepPlumes, stepDraughts, stepMachines, stepSenses } from './mishaps.js';
import { stepCold } from './cold.js';
import { stepWind } from './wind.js';
import { stepGlare } from './glare.js';
import { share } from './dunk.js';
import { lands, wetted } from './falls.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const vast = t => t.def.holds?.litres > 1e5;
// How many kilograms a flame can heat right through. Anything heavier only gets hot where the flame touches it, which is enough to light it.
const TINY = 0.1, FUEL = 10, FAINT = new Set(['wax', 'plant']), wick = t => Object.values(t.parts).some(p => p.role === 'flame' && FAINT.has(p.material)), tiny = t => t.def.mount === 'table' || wick(t), reach = f => f.kg ?? (f.tiny || f.spark ? TINY : Infinity);
// The share of its width across which a hearth is open at the front; a fire door keeps the fire in until somebody opens it.
const stove = t => Object.values(t.parts).some(p => p.role === 'grate'), mouth = t => HEARTH.get(t.type) ?? (t.open && stove(t) ? 0.5 : 0), BEFORE = 0.2, LIES = 0.15, TOUCH = 0.03;
// A lit hearth is built for what burns in it: that warms it, and it only flares up on fuel, a blast or something as fierce as a hot shell.
const WARM = 85, fuel = s => FLUIDS[s?.def ? s.litres > 0 && s.def.holds?.fluid : s?.fluid]?.burnTime > 0, feeds = f => fuel(f.self) || !f.self && !f.spark && f.heat > 250, contained = (t, f) => t.lit && (HEARTH.has(t.type) || stove(t)) && !feeds(f);
const conducts = t => t.materials().some(m => m.conducts > 0.5);

const NONE = { x: 0, y: 0, z: 0 };
export function flames(world) {
  const out = [];
  for (const t of world.things.values()) {
    if (t.gone) continue; const p = t.pos, big = Math.max(t.half.x, t.half.z);
    if (t.burning) out.push({ at: p, box: t.half, r: 0.5, heat: 110, kg: wick(t) ? TINY : t.def.mass * FUEL, cause: t.burning.cause, self: t });
    else if (t.cause && !t.fixed && (t.lit || t.def.power?.heat >= 150 && !t.dark && world.powered(t)) && upright(t) < 0.6) out.push({ at: p, r: 0.45, heat: 90, loose: true, tiny: tiny(t), cause: t.cause, self: t });
    else if (t.lit) out.push({ at: { x: p.x, y: p.y + t.half.y * 0.6, z: p.z }, r: Math.min(0.25 + big * 0.35, 0.6), heat: 60, tiny: tiny(t), mouth: mouth(t), still: !t.cause && (tiny(t) ? t.half : NONE), cause: t.cause, self: t });
  }
  for (const q of world.puddles) if (q.burning) out.push({ at: q.at, box: { x: q.r * 0.8, y: 0.2, z: q.r * 0.8 }, r: 0.4, heat: 130, kg: q.litres * FUEL, cause: q.burning.cause, self: q });
  return out.concat(world.embers);
}

function flameGap(f, t) {
  const b = f.box ?? NONE, p = t.pos, h = t.half, rise = p.y > f.at.y ? (f.box ? 2.2 : f.r * 0.6) : f.loose ? 1.2 : 0, out = (a, c, s) => Math.max(Math.abs(a - c) - s, 0);
  const over = f.at.y - p.y - h.y; if (!f.box && !f.loose && over >= 0 && (!('left' in f) || over > LIES)) return 9;
  if (f.still && Math.max(out(p.x, f.at.x, h.x + f.still.x), out(p.z, f.at.z, h.z + f.still.z)) > TOUCH) return 9;
  return Math.hypot(out(p.x, f.at.x, h.x + b.x), out(p.y, f.at.y, h.y + b.y + rise), out(p.z, f.at.z, h.z + b.z));
}

function atHearth(f, t) {
  const o = f.self, d = { x: Math.abs(t.pos.x - o.pos.x), y: t.pos.y - o.pos.y, z: Math.abs(t.pos.z - o.pos.z) }; if (Math.hypot(d.x, d.y, d.z) > Math.hypot(o.half.x, o.half.y, o.half.z) + Math.hypot(t.half.x, t.half.y, t.half.z) + BEFORE) return false;
  const m = span(o), k = span(t); m[m.x > m.z ? 'x' : 'z'] *= f.mouth; return Math.hypot(Math.max(d.x - m.x - k.x, 0), Math.max(d.y - k.y - o.half.y * 0.6, -d.y - k.y - o.half.y, 0), Math.max(d.z - m.z - k.z, 0)) <= BEFORE;
}
const reaches = (f, t) => flameGap(f, t) <= f.r || f.mouth > 0 && atHearth(f, t);

function thaw(world, t, f, dt) {
  if (Math.abs(f.at.x - t.pos.x) > t.half.x || Math.abs(f.at.z - t.pos.z) > t.half.z || (t.holes ?? []).filter(h => flat(h.at, f.at) < 2).length > 2) return;
  t.thaw = (t.thaw ?? 0) + dt; if (t.thaw > 4.5) { t.thaw = 0; world.breakPart(t, t.parts.sheet, { dir: { x: 0, y: -1, z: 0 }, at: { ...f.at }, cause: f.cause, how: 'melt' }); }
}

const inside = (r, p) => p.x > r.min.x - 0.3 && p.x < r.max.x + 0.3 && p.z > r.min.z - 0.3 && p.z < r.max.z + 0.3 && p.y > r.min.y - 0.4 && p.y < r.max.y + 0.4;
const beneath = (t, q) => !!q.flight && t.pos.y + t.half.y < q.at.y - 0.7;
const under = (t, q) => t.room === q.room && t.pos.y - t.half.y < q.at.y + 0.08 && !beneath(t, q);

function heat(world, dt) {
  const fires = flames(world);
  for (const f of fires) {
    const kg = reach(f);
    for (const t of world.things.values()) if (!t.gone && t !== f.self && reaches(f, t)) { if (vast(t)) { thaw(world, t, f, dt); continue; } const most = f.heat * (t.pos.y > f.at.y ? 1.6 : 1) * dt * (t.wet > 0.1 ? 0.3 : 1) * Math.max(0, 1 - t.skin / 900), up = contained(t, f) ? Math.min(most, Math.max(0, WARM - t.skin)) : most, deep = Math.min(1, kg / t.def.mass); t.temp += up * deep; t.spot += up * (1 - deep); t.wet = Math.max(0, t.wet - dt * 0.08); t.heatCause = f.cause; t.heatAt = f.at; }
    for (const q of world.puddles) if (q !== f.self && !q.frozen && !q.burning && inside(q.room, f.at) && Math.abs(f.at.y - q.at.y) < 2.6 && flat(q.at, f.at) < q.r + f.r + (f.box?.x ?? 0)) { const fl = FLUIDS[q.fluid]; q.temp = Math.min(500, q.temp + f.heat * dt * 1.2 / Math.max(1, q.litres * 0.5)); if (fl.ignite < 100 || q.temp > fl.ignite) q.burning = { left: fl.burnTime, cause: world.emit('ignite', { at: q.at, room: q.room, puddle: q, loud: 0.5, cause: f.cause ?? q.cause, also: [q.cause] }) }; }
    for (const p of world.people) if (f.self?.burning && p.trapped?.thing === f.self || Math.abs(p.pos.y + 1 - f.at.y) < 2.4 && Math.hypot(p.pos.x - f.at.x, p.pos.z - f.at.z) < f.r * 0.7 + (p.doused ? 0.9 : 0) + (f.box ? Math.min(f.box.x, f.box.z) : 0) && !f.spark && !f.small && !(f.self && f.at.y > p.pos.y + 2.2)) p.scorch?.(f, dt);
  }
  for (const e of world.embers) e.left -= dt; world.embers = world.embers.filter(e => e.left > 0);
  for (const t of world.things.values()) {
    if (t.gone) continue; t.cool(t.room.temp, 0.02 * dt);
    if (!t.burning) { const m = t.materials().filter(m => t.skin >= m.ignite); if (m.length) world.ignite(t, t.heatCause ?? t.cause); }
    else {
      t.burning.left -= dt; t.temp = Math.max(t.temp, 400); t.room.air.smoke += dt * 0.6; t.room.smokeBy = t.burning.cause; t.room.temp += dt * 0.25;
      if (t.wet > 0.4) { world.emit('fire_out', { thing: t, cause: t.wetCause }); t.burning = null; t.quench(60); continue; }
      const eaten = 1 - t.burning.left / t.burning.total;
      for (const p of Object.values(t.parts)) { const m = MATERIALS[p.material]; if (!p.broken && m.burnTime && eaten > 0.5 && p.role !== 'body' && p.role !== 'flame') world.breakPart(t, p, { dir: { x: 0, y: -1, z: 0 }, cause: t.burning.cause, how: 'fire' }); if (t.gone) break; }
      if (t.burning.left <= 0) { const e = world.emit('burnt', { thing: t, cause: t.burning.cause }); t.burning = null; t.burned = 1; t.quench(80); if (t.materials().every(m => m.burnTime)) { t.last = { ...t.pos }; world.remove(t); t.ash = e; continue; } }
    }
    const metal = t.materials().some(m => m.conducts === 1 || m.density > 2200);
    if (metal && t.temp > 90 && !t.scorching && !(t.def.bathes && t.litres > 40)) t.scorching = world.emit('scorching', { thing: t, cause: t.heatCause ?? t.burning?.cause ?? t.cause });
    else if (t.scorching && t.temp < 50) { t.scorching = null; world.emit('cooled', { thing: t, cause: t.wetCause }); }
    if (!vast(t)) { melt(world, t, dt); boil(world, t, dt); }
    if (t.def.heat_trips && !t.tripped && Math.max(t.skin, t.room.temp) > t.def.heat_trips) { t.tripped = true; world.breakPart(t, t.parts.head, { dir: { x: 0, y: -1, z: 0 }, cause: t.heatCause ?? t.cause, how: 'heat' }); }
  }
}

function melt(world, t, dt) {
  const made = Object.values(t.parts), ices = p => MATERIALS[p.material].becomes, icy = made.filter(p => !p.broken && ices(p)), pure = made.every(ices); if (!icy.length && !pure || t.skin <= 0.5) return;
  const was = t.ice, rate = t.skin * (t.skin > 40 ? 0.0009 : !t.fixed && t.cause && t.def.mass < 50 ? 0.001 : 0.00001); t.ice = Math.max(0, t.ice - rate * dt);
  if (Math.ceil(was * 10) !== Math.ceil(t.ice * 10) && (t.skin > 40 || t.heatCause || t.cause)) world.pour('water', t.def.mass * 0.08, t.pos, 2, world.emit('melting', { thing: t, cause: t.heatCause ?? t.cause }), t.room);
  if (t.ice < 0.5 && was >= 0.5) for (const p of icy) if (p.role === 'support' && !p.broken) world.breakPart(t, p, { dir: t.heatAt ? { x: t.heatAt.x - t.pos.x, y: 0, z: t.heatAt.z - t.pos.z } : { x: 0.7, y: 0, z: 0.7 }, cause: t.heatCause ?? t.cause, how: 'melt' });
  if (t.ice <= 0 && pure) { t.last = { ...t.pos }; world.emit('melted', { thing: t, cause: t.heatCause }); world.remove(t); }
}

function boil(world, t, dt) {
  if (t.gone) return; const hot = t.def.power?.heat; if (hot && !t.def.holds && t.runaway && world.powered(t)) t.temp += dt * 12 * Math.max(0, 1 - t.temp / 600); if (t.has('pressure') && t.temp > 250 && t.def.launches === 'itself' && t.fluid.airborne) world.breakPart(t, Object.values(t.parts).find(p => p.role === 'pressure'), { dir: { x: 0.01, y: -1, z: 0 }, cause: t.heatCause ?? t.burning?.cause ?? t.cause, how: 'heat' });
  if (!t.def.holds) return; const f = t.fluid;
  if (t.runaway && world.powered(t) && !f.airborne) t.fluidTemp += dt * (hot ? 5 : 1);
  else if (t.temp > t.fluidTemp && !f.airborne) t.fluidTemp += (t.temp - t.fluidTemp) * dt * 0.08;
  if (t.def.launches === 'cork' && t.has('pressure') && t.fluidTemp > 45) { const c = { dir: { x: world.random() - 0.5, y: 1, z: world.random() - 0.5 }, cause: t.heatCause ?? t.burning?.cause ?? t.cause, how: 'heat' }; for (const p of Object.values(t.parts)) if (!p.broken) world.breakPart(t, p, c); }
  if (t.litres <= 0) return;
  if (t.fluidTemp > f.ignite && f.ignite > 100 && !t.burning && !t.flashed) { t.flashed = true; const q = world.pour(t.def.holds.fluid, t.litres * 0.3, t.pos, t.fluidTemp, t.cause, t.room); t.litres *= 0.7; if (q && !q.burning) q.burning = { left: f.burnTime, cause: world.emit('ignite', { thing: t, loud: 0.8, cause: t.cause }) }; }
  if (t.fluidTemp > f.boil && f.boil < 200) { if (!t.boiling) t.boiling = world.emit('boiling', { thing: t, loud: 0.4, cause: t.heatCause ?? t.cause }); t.room.air.steam += dt * 3; t.litres = Math.max(0, t.litres - dt * 0.4); }
  if (t.has('pressure') && t.fluidTemp > f.boil + 30 && !f.airborne) { const e = world.emit('pressure_burst', { thing: t, loud: 2, cause: t.boiling ?? t.cause }); Object.values(t.parts).forEach(p => { if (p.role === 'pressure') p.broken = true; }); world.explode({ ...t.pos }, 90, e); world.spill(t, t.litres, e); }
  if (f.freeze > -100 && t.room.temp < f.freeze && t.temp < f.freeze && !t.frozen && !t.def.bathes && !hot) { t.fluidTemp -= dt * 0.4; if (t.fluidTemp < f.freeze) { t.frozen = true; world.emit('froze', { thing: t, cause: t.cause }); } }
}

function fluids(world, dt) {
  for (const t of world.things.values()) {
    if (t.gone) continue;
    if (t.leak > 0 && t.litres > 0) { const n = Math.min(t.leak * dt, t.litres); t.litres -= n; if (t.fluid.airborne) t.room.air[t.def.holds.fluid] += n; else { const to = lands(t); world.pour(t.def.holds.fluid, n, { ...to, y: t.pos.y }, t.fluidTemp, t.leakCause, t.room, to.r); if (t.fluid.puts_out) for (const p of wetted(t, world.people.filter(p => !p.dead && p.room === t.room))) p.soak(t, t.leakCause); } if (t.type === 'sprinkler') soakRoom(world, t.room, dt, t.leakCause); }
    if (t.venting && t.def.holds && t.def.vents === 'steam' && t.litres <= 0) t.venting = null;
    if (t.venting && t.def.vents) { t.room.air[t.def.vents] += dt * 2; if (t.def.vents === 'smoke') t.room.smokeBy = t.venting; }
  }
  for (const q of world.puddles) {
    const f = FLUIDS[q.fluid], env = q.room.temp; q.temp += (env - q.temp) * dt * (q.room.outdoors ? 0.12 : 0.04) / (q.slow ?? 1);
    if (!q.frozen && q.temp <= f.freeze && f.freeze > -Infinity) { q.frozen = true; world.emit('froze', { at: q.at, room: q.room, puddle: q, cause: q.cause }); }
    if (q.frozen && q.temp > f.freeze + 1) { q.frozen = false; q.slow = 1; world.emit('thawed', { at: q.at, room: q.room, puddle: q, cause: q.cause }); }
    if (q.burning) { q.burning.left -= dt; q.room.air.smoke += dt; q.room.smokeBy = q.burning.cause; q.room.temp += dt * 0.5; q.litres *= 1 - dt * 0.05; if (q.burning.left <= 0) { q.litres = 0; world.emit('burnt', { at: q.at, room: q.room, cause: q.burning.cause }); } }
    else if (!q.frozen && !q.room.outdoors) q.litres -= dt * 0.002 * Math.max(q.r, 0.2);
    if (f.puts_out && !q.frozen) for (const t of world.things.values()) if (!t.gone && under(t, q) && flat(t.pos, q.at) < q.r + Math.min(t.half.x, t.half.z)) soak(world, t, dt * 0.35, q.cause);
    seep(world, q, dt);
    for (const o of world.puddles) if (o !== q && o.room === q.room && f.erupts_with === o.fluid && q.temp > 120 && flat(o.at, q.at) < o.r + q.r && !q.burning) { q.burning = { left: f.burnTime, cause: world.emit('eruption', { at: q.at, room: q.room, loud: 1.3, cause: o.cause ?? q.cause, also: [q.cause] }) }; world.explode({ ...q.at, y: q.at.y + 0.3 }, 20, q.burning.cause); }
  }
  world.puddles = world.puddles.filter(q => q.litres > 0.02); if (world.drips.length) world.drips = world.drips.filter(d => world.puddles.includes(d.puddle));
}

function seep(world, q, dt) {
  if (q.drip && (q.dry || q.frozen || q.burning)) world.drips = world.drips.filter(d => d.puddle !== q);
  if (q.frozen || q.burning || q.room.outdoors || q.litres < 20 && !q.drip || q.dry) return; q.stood = (q.stood ?? 0) + dt; if (q.stood < 15 || (q.next ?? 0) > q.stood) return;
  const below = [...world.rooms.values()].filter(r => r.max.y < q.at.y + 0.1 && q.at.x > r.min.x && q.at.x < r.max.x && q.at.z > r.min.z && q.at.z < r.max.z).sort((a, b) => b.max.y - a.max.y)[0], n = Math.min(2.5, q.litres * 0.1); if (!below || q.seeped > 20) { q.dry = true; return; }
  q.next = q.stood + 2; q.seeped = (q.seeped ?? 0) + n; q.litres -= n; const at = { x: q.at.x, y: below.max.y, z: q.at.z }; q.drip ??= world.emit('drips', { at, room: below, puddle: q, fluid: q.fluid, loud: 0.2, cause: q.cause }); world.drips = [...world.drips.filter(d => d.puddle !== q), { at, room: below, fluid: q.fluid, rate: n / 2, puddle: q, event: q.drip }]; world.pour(q.fluid, n, q.at, q.temp, q.drip, below);
  if (FLUIDS[q.fluid].puts_out) for (const t of world.things.values()) if (!t.gone && t.room === below && flat(t.pos, q.at) < 0.4 + Math.max(t.half.x, t.half.z)) soak(world, t, 0.3, q.drip);
}

function soakRoom(world, room, dt, cause) { for (const t of world.things.values()) if (!t.gone && t.room === room) soak(world, t, dt * 0.25, cause); for (const q of world.puddles) if (q.room === room && q.burning && q.fluid !== 'oil') { q.burning = null; world.emit('fire_out', { at: q.at, room, cause }); } room.temp += (18 - room.temp) * dt * 0.2; }

export function soak(world, t, amount, cause) {
  const ms = t.materials(); if (ms.length && ms.every(m => m.becomes)) { t.temp = Math.max(t.temp, 8); return; }
  if (t.skin > 90 && amount > 0.02) for (const p of Object.values(t.parts)) if (!p.broken && MATERIALS[p.material].shards && !MATERIALS[p.material].becomes) world.breakPart(t, p, { dir: { x: 0, y: -1, z: 0 }, cause, how: 'thermal' });
  const was = t.wet; t.wet = Math.min(1, t.wet + amount); t.wetCause = cause; t.cool(15, Math.min(1, amount));
  if (was < 0.2 && t.wet >= 0.2) world.emit('soaked', { thing: t, cause });
  if (t.lit && t.wet > 0.6 && t.def.mount !== 'fixed') { t.lit = false; const e = world.emit('flame_out', { thing: t, cause }); if (t.def.holds?.fluid === 'gas') { t.leak = t.litres / 60; t.leakCause = e; } }
  if (t.def.holds?.fluid === 'oil' && t.fluidTemp > 120 && t.litres > 0 && t.wet > 0.5 && !t.erupted) { t.erupted = true; const e = world.emit('eruption', { thing: t, loud: 1.3, cause }); world.spill(t, t.litres * 0.6, e); world.explode({ ...t.pos, y: t.pos.y + t.half.y }, 25, e); }
  if (t.wet > 0.5 && world.powered(t) && !t.live && !t.def.bathes && !t.def.fills && t.def.power.watts > 0) { const e = world.emit('short', { thing: t, loud: 0.6, cause }); t.live = { cause: e }; world.embers.push({ at: { ...t.pos }, r: 0.4, heat: 100, left: 0.4, spark: true, cause: e }); }
}

function electricity(world, dt) {
  for (const q of world.puddles) q.live = null; const grounded = new Map(), ground = (c, e) => grounded.get(c)?.push(e) ?? grounded.set(c, [e]);
  for (const t of world.things.values()) {
    if (t.gone || !t.live) continue; const c = world.circuits.get(t.room.circuit); if (!c.on) continue;
    for (const q of world.puddles) if (!q.frozen && q.room === t.room && FLUIDS[q.fluid].conducts > 0.5 && flat(q.at, t.pos) < q.r + Math.max(t.half.x, t.half.z) + 0.5 && t.pos.y - t.half.y < q.at.y + 0.35 && !beneath(t, q)) { if (!q.live) { q.live = t.live; if (q.shock?.by !== t.live) q.shock = world.emit('live_puddle', { at: q.at, room: q.room, puddle: q, by: t.live, loud: 0.5, cause: t.live.cause, also: [q.cause] }); } ground(c, q.live === t.live ? q.shock : t.live.cause); }
    for (const o of world.near(t.pos, 0.35, o => o.room === t.room && o.def.bathes && o.litres > 0)) { o.chargedTold ??= world.emit('live_bath', { thing: o, loud: 0.7, cause: t.live.cause }); o.charged = { cause: o.chargedTold }; ground(c, o.chargedTold); }
    for (const o of world.near(t.pos, 0.3, o => o !== t && o.room === t.room && conducts(o) && !o.def.power && !o.def.bathes)) if (!o.charged) o.charged = { cause: world.emit('charged', { thing: o, cause: t.live.cause }) };
  }
  for (const c of world.circuits.values()) {
    c.by = grounded.get(c) ?? c.by; if (grounded.has(c) && c.fused && c.trip === null) c.trip = 1.5;
    if (c.trip !== null) { c.trip -= dt; if (c.trip <= 0) { c.trip = null; c.on = false; const [cause, ...also] = new Set(c.by); c.by = null; world.emit('fuse_trips', { at: null, room: [...world.rooms.values()].find(r => world.circuits.get(r.circuit) === c), loud: 0.3, cause, also }); } }
  }
  for (const t of world.things.values()) if (t.charged && (t.def.bathes ? !world.circuits.get(t.room.circuit).on : !world.circuits.get(t.room.circuit).on)) t.charged = null;
  share(world);
}

const BY = { smoke: 'smokeBy', coolant: 'coolantBy' };
function air(world, dt) {
  for (const l of world.links) if (l.open) for (const k in l.a.air) { const flow = (l.a.air[k] / l.a.volume - l.b.air[k] / l.b.volume) * l.width * dt * 2; l.a.air[k] -= flow; l.b.air[k] += flow; const by = BY[k]; if (by && flow > 0) l.b[by] ??= l.a[by]; else if (by && flow < 0) l.a[by] ??= l.b[by]; }
  for (const r of world.rooms.values()) {
    const fade = r.outdoors ? 0.25 : 0.004; for (const k in r.air) r.air[k] = Math.max(0, r.air[k] * (1 - (k === 'coolant' ? Math.max(fade, 0.02) : fade) * dt));
    if (!r.outdoors) r.temp += (20 - r.temp) * 0.01 * dt;
    for (const kind of ['gas', 'flour']) {
      if (r.air[kind] / r.volume < 0.12) continue; const inRoom = p => p.x >= r.min.x && p.x <= r.max.x && p.z >= r.min.z && p.z <= r.max.z && p.y >= r.min.y - 1 && p.y <= r.max.y + 1;
      const f = flames(world).find(f => inRoom(f.at)); if (!f) continue;
      const power = Math.min(160, 30 + r.air[kind]); r.air[kind] = 0; world.explode({ x: f.at.x, y: f.at.y, z: f.at.z }, power, world.emit('flash', { at: f.at, room: r, fuel: kind, cause: f.cause, also: [world.events.findLast(e => ['cloud', 'leak'].includes(e.kind) && e.fluid === kind && e.room === r)] }));
    }
  }
}

function light(world) { for (const r of world.rooms.values()) r.lamps = 0; for (const t of world.things.values()) if (!t.gone && !t.dark && t.def.power?.watts >= 60 && t.parts.bulbs !== undefined | t.parts.bulb !== undefined | t.parts.lights !== undefined && world.powered(t)) t.room.lamps++; for (const r of world.rooms.values()) if (r.lamps) r.darkBy = null; }

export function stepFields(world, dt) { heat(world, dt); fluids(world, dt); electricity(world, dt); air(world, dt); light(world); stepCold(world, dt); stepWind(world, dt); stepGlare(world); stepPlumes(world, dt, flames); stepDraughts(world, dt); stepMachines(world, dt); stepSenses(world, dt); }
