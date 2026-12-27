import { MATERIALS } from './materials.js';
import { letOut } from './hazards.js';
import { zap, bare, fed, whenFed, pourOut, fold, cave, slam, hoist, dropShaft } from './mishaps.js';
import { plunge, shed } from './bits.js';
import { PUBLIC_ROLES, animate, drift } from './habits-public.js';
import { BACKROOM_ROLES } from './habits-backrooms.js';
import { ROLES_OUTSIDE } from './habits-outside.js';
import { giveWay } from './stools.js';
import { fling, heldBy, start, whole } from './arms.js';

const mat = part => MATERIALS[part.material];
const back = d => ({ x: -d.x, y: Math.abs(d.y) + 0.4, z: -d.z });
const glows = (w, t) => !t.gone && !t.dark && !!t.def.power && w.powered(t) && Object.values(t.parts).some(p => p.role === 'light' || p.material === 'crystal');
const sideOf = name => (name.startsWith('left') ? -1 : name.startsWith('right') ? 1 : 0);

// In a heap every piece with others on top of it holds them up. Returns the part that counts as hit, for a shot at a point.
export const bears = (t, at) => (t.def.heap && at && !t.gone && t.up > 0.8 && at.y - t.pos.y + t.half.y < t.def.heap ? t.supports()[0] ?? null : null);

function ping(world, thing, part, { dir, cause, how, bounces }) {
  const m = mat(part), e = world.emit('ping', { thing, part: part.name, loud: 0.25 + m.loud * 0.6, cause });
  if (how === 'bullet') {
    world.push(thing, dir, Math.min(12 / thing.def.mass, 2.5), e, true);
    if (m.ricochet && !bounces && world.random() < m.ricochet) { const r = world.emit('ricochet', { thing, loud: 0.5, cause: e }); world.strike(thing.pos, { x: dir.x + (world.random() - 0.5) * 1.6, y: -dir.y + (world.random() - 0.5) * 0.6, z: -dir.z + (world.random() - 0.5) * 0.8 }, 700, r, { skip: thing }); }
    if (m.absorbs > 0.5) world.emit('tear', { thing, part: part.name, cause: e });
  }
  return e;
}

function shards(world, thing, part, ctx) {
  part.broken = true; const m = mat(part);
  const e = world.emit('shatter', { thing, part: part.name, loud: 0.4 + m.loud * 0.7, cause: ctx.cause });
  if (m.shards) thing.shards = { r: 0.5 + Math.max(thing.half.x, thing.half.z), sharp: !m.becomes, cause: e };
  if (m.becomes) world.pour(m.becomes, thing.def.mass * 0.2, thing.pos, 0, e, thing.room);
  if (thing.def.opening) { thing.open = true; world.hollow(thing); world.emit('opened', { thing, cause: e }); }
  return e;
}

function toggle(world, thing, part, ctx) {
  if (thing.type === 'fuse_box' && thing.on && ![...world.circuits.values()].some(c => c.on)) { part.broken = true; thing.on = false; return world.emit('knocked_off', { thing, part: part.name, loud: 0.3, cause: ctx.cause }); }
  return whenFed(world, thing, part, ctx, cause => turn(world, thing, part, { ...ctx, cause }));
}

function turn(world, thing, part, ctx) {
  const name = part.name, d = thing.def;
  if (thing.type === 'fuse_box' || thing.type === 'generator') { thing.on = !thing.on; const live = thing.type === 'fuse_box' ? thing.on : true; for (const c of world.circuits.values()) c.on = live; return world.emit(live ? 'lights_on' : 'dark', { thing, loud: 0.3, cause: ctx.cause, everywhere: true }); }
  if (d.hoists) return hoist(world, thing, world.emit('switched_on', { thing, loud: 0.3, cause: ctx.cause }));
  if (d.alarm) return world.emit('alarm', { thing, loud: 1.5, cause: ctx.cause });
  if (name === 'thermostat' || name === 'controller' || name === 'timer' || name === 'warmer') { thing.runaway = true; thing.on = true; return world.emit('runaway', { thing, loud: 0.1, cause: zap(world, thing, ctx.cause) }); }
  if (name === 'speed dial' || name === 'throttle') {
    thing.runaway = true; thing.on = true; const e = world.emit('speed_up', { thing, loud: 0.8, cause: ctx.cause });
    if (d.drives) { world.roll(thing); world.push(thing, { x: Math.sin(thing.yaw), y: 0, z: Math.cos(thing.yaw) }, 9, e); } return e;
  }
  if (d.launches === 'confetti') return launch(world, thing, part, ctx);
  thing.on = !thing.on; thing.surprise = thing.on; if (thing.def.launches === 'itself' && thing.on) thing.runaway = true;
  return world.emit(thing.on ? 'switched_on' : 'switched_off', { thing, loud: 0.3, cause: ctx.cause });
}

function launch(world, thing, part, ctx) {
  part.broken = true; const what = thing.def.launches, p = { ...thing.pos, y: thing.pos.y + thing.half.y + 0.1 };
  const e = world.emit('launch', { thing, what, loud: what === 'cork' ? 1.15 : 1.5, cause: ctx.cause });
  if (what === 'itself') {
    if (thing.def.holds) world.spill(thing, thing.litres * 0.8, e); if (thing.fixed) world.release(thing, e);
    const hot = thing.fluidTemp > 80 || thing.def.holds?.fluid === 'gas'; if (hot) world.after(0.15, () => world.explode({ ...thing.pos }, 60, e));
    world.push(thing, back(ctx.dir), Math.min(14, 500 / thing.def.mass + 4), e);
  } else if (what === 'cork') { world.strike(p, { x: ctx.dir.x * 0.5 + (world.random() - 0.5) * 0.4, y: 0.25, z: ctx.dir.z * 0.5 + (world.random() - 0.5) * 0.4 }, 60, e, { skip: thing, seek: 0.5 }); world.spill(thing, thing.litres * 0.6, e); }
  else world.strike(p, { x: Math.sin(thing.yaw), y: 0.1, z: Math.cos(thing.yaw) }, 60, e, { skip: thing, reach: 8 });
  return e;
}

const facing = t => { const { x, y, z, w } = t.body.rotation(); return Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function swivel(w, t, by, cause) {
  const to = (t.swivel?.to ?? facing(t)) + by, held = t.fixed, mine = (t.swivel = { to }), steps = 18, still = () => !t.gone && t.swivel === mine && t.fixed === held; if (!held) t.cause = cause;
  for (let i = 0; i <= steps; i++) w.after(i / 60, () => {
    if (!still()) return; const left = wrap(to - facing(t)), n = steps - i;
    if (!held) { t.body.setLinvel({ x: 0, y: t.body.linvel().y, z: 0 }, true); t.body.setAngvel({ x: 0, y: n ? Math.min(4, Math.max(-4, left / n * 60)) : 0, z: 0 }, true); }
    else if (n) { const a = facing(t) + left / n; t.body.setRotation((t.turn = { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }), true); }
    t.yaw = facing(t);
  });
  w.after(1, () => { if (still()) { t.yaw = facing(t); t.swivel = null; } });
}

function spikes(w, t, p, c) {
  p.broken = true; const g = 9.81, down = { x: 0, y: -1, z: 0 }, top = t.pos.y - t.half.y - 0.02, drop = Math.max(top - t.room.min.y - 1.5, 0.2), v = Math.sqrt(4 + 2 * g * drop), late = (v - 2) / g, n = 5, e = w.emit('blade_flies', { thing: t, part: p.name, falls: true, loud: 0.6, cause: c.cause });
  const under = { x: t.pos.x, y: t.room.min.y, z: t.pos.z }, tips = [...Array(n).keys()].map(i => { const x = ((i + 0.2 + w.random() * 0.6) / n * 2 - 1) * t.half.x; return { x: t.pos.x + x * Math.cos(t.yaw), y: top, z: t.pos.z - x * Math.sin(t.yaw) }; }); e.flew = { from: { ...under, y: top }, to: under, who: null, thing: null }; t.loosed = w.time + late + 0.1;
  w.after(late, () => { for (const from of tips) w.strike(from, down, t.def.mass / n * v * v / 2, e, { skip: t, sharp: true }); w.pour(mat(p).becomes, t.def.mass * 0.2, under, 0, e, t.room); }); return e;
}

const forward = (t, dir) => {
  const r = t.room, p = t.pos, h = t.half; if (r.outdoors) return dir; const turn = (d, at, half, lo, hi) => { const low = at - half - lo, high = hi - at - half, [ahead, behind] = d < 0 ? [low, high] : [high, low]; return ahead < h.y * 2 && behind > ahead ? -d : d; }, glazed = dir.z > 0 && t.world.panes.some(g => !g.broken && Math.abs(g.z - r.max.z) < 0.5 && p.x > g.x0 && p.x < g.x1 && p.y + h.y > g.y0 && p.y - h.y < g.y1);
  return { x: turn(dir.x, p.x, h.x, r.min.x, r.max.x), y: 0, z: glazed ? dir.z : turn(dir.z, p.z, h.z, r.min.z, r.max.z) };
};

const lean = (t, p, shot) => {
  const side = sideOf(p.name), s = Math.sin(t.yaw), c = Math.cos(t.yaw), dn = Math.hypot(shot.x, shot.z) || 1, dir = side ? { x: side * c + (shot.x / dn) * 1.2, y: 0, z: -side * s + (shot.z / dn) * 1.2 } : p.name.startsWith('front') ? { x: s, y: 0, z: c } : { x: shot.x || 0.01, y: 0, z: shot.z || 0.01 }, out = forward(t, dir), l = Math.hypot(out.x, out.z);
  return { dir: out, unit: { x: out.x / l, z: out.z / l }, wall: out.x !== dir.x || out.z !== dir.z, front: (out.x * s + out.z * c) / l > 0.5 };
};
export const tipsForward = (t, p) => t.def.mount === 'floor' && !t.fixed && t.half.y >= 0.5 && !t.def.guards_drop && !(t.def.traps && p.name === 'hinge') && lean(t, p, { x: 0, z: -1 }).front;

export function swings(t, o) { const s = Math.sin(t.yaw), c = Math.cos(t.yaw), k = -0.45 * Math.sign((o.pos.x - t.pos.x) * c - (o.pos.z - t.pos.z) * s); return { x: s + c * k || 0.01, y: 0, z: c - s * k }; }

export const ROLES = {
  body(w, t, p, c) { const q = c.how === 'bullet' && bears(t, c.cause?.at); return q ? ROLES.support(w, t, q, c) : ping(w, t, p, c); },
  chime: ping,
  shatter: (w, t, p, c) => (t.def.loses?.[p.name] ? shed : shards)(w, t, p, c),
  burst: (w, t, p, c) => { p.broken = true; return w.emit('bang', { thing: t, loud: 1.2, cause: c.cause }); },

  support(w, t, p, c) {
    p.broken = true; const m = mat(p), e = w.emit('snap', { thing: t, part: p.name, loud: 0.2 + m.loud * 0.4, cause: c.cause }), left = t.supports();
    if (t.def.lid) return slam(w, t, e); if (t.def.canopy) return cave(w, t, e); if (t.def.hoists && t.fixed) return dropShaft(w, t, e);
    if (t.joint && !left.length) return w.release(t, e, 'fall');
    if (t.def.floats && t.fixed) return drift(w, t, c.dir, e);
    if (t.def.guards_drop && left.length) { t.weak = true; return w.emit('weaken', { thing: t, loud: 0.1, cause: e }); }
    if (t.fixed && t.def.mount === 'roof' && t.def.slides) return w.release(t, e, 'slide');
    if (left.length && t.fixed) return w.hangFrom(t, left[0].name, e);
    if (left.length && !t.def.brittle && t.def.mount !== 'floor') return e;
    if (t.def.traps && p.name === 'hinge') { t.jammed = true; return w.emit('stuck', { thing: t, loud: 0.6, cause: e }); }
    if (['fixed'].includes(t.def.mount)) { t.weak = true; return w.emit('weaken', { thing: t, cause: e }); }
    if (t.def.carries && t.def.mount === 'cable' && t.has('brake')) { t.jammed = true; return w.emit('stuck', { thing: t, caught: true, loud: 0.6, cause: e }); }
    if (t.fixed && t.def.mount === 'wall') for (const q of Object.values(t.parts)) if (q.role === 'cable' && !q.broken) ROLES.cable(w, t, q, { ...c, cause: e });
    if (t.fixed && t.def.mount !== 'bolted') return w.release(t, e, 'fall');
    const to = lean(t, p, c.dir); Object.assign(e, { toward: to.unit, walled: to.wall && to.front, front: to.front }); if (t.def.seats) giveWay(w, t, to.dir, e); return w.topple(t, to.dir, e);
  },

  vessel(w, t, p, c) {
    p.broken = true; const m = mat(p), e = w.emit('burst_open', { thing: t, part: p.name, loud: 0.3 + m.loud * 0.6, cause: c.cause });
    if (m.shards) t.shards = { r: 0.6 + Math.max(t.half.x, t.half.z), sharp: true, cause: e };
    if (t.litres > 0) pourOut(w, t, t.litres, e, c.dir); return e;
  },

  valve(w, t, p, c) {
    p.broken = true; const kind = t.def.holds?.fluid, e = w.emit('leak', { thing: t, fluid: kind ?? t.def.vents, loud: 0.2, cause: c.cause });
    if (kind) { t.leak = Math.max(t.litres / 40, 0.25); t.leakCause = e; } if (!kind || t.def.vents === 'steam' && t.fluidTemp > 55) t.venting = e;
    if (kind === 'gas' && t.has('flame')) t.lit = t.lit && c.how !== 'bullet';
    return e;
  },

  vent(w, t, p, c) { p.broken = true; t.venting = w.emit('leak', { thing: t, fluid: t.def.vents, loud: 0.5, cause: c.cause }); return t.venting; },

  brake(w, t, p, c) {
    p.broken = true; const e = w.emit('brake_gone', { thing: t, part: p.name, loud: 0.35, cause: c.cause });
    if (t.def.carries) { if (!t.supports().length) return w.release(t, e, 'fall'); t.runaway = true; return e; }
    if (t.def.jams) { t.jammed = true; return w.emit('stuck', { thing: t, loud: 0.5, cause: e }); }
    w.roll(t); w.push(t, { x: c.dir.x || 0.01, y: 0, z: c.dir.z }, Math.min(2.8, 600 / t.def.mass + 0.9), e); return e;
  },

  switch: toggle,

  breaker(w, t, p, c) { p.broken = true; const circuit = w.circuits.get(t.room.circuit); circuit.fused = false; for (const k of w.circuits.values()) k.fused = false; return w.emit('fuses_bridged', { thing: t, loud: 0.5, cause: circuit.on ? zap(w, t, c.cause) : c.cause }); },

  cable(w, t, p, c) {
    p.broken = true; const mains = !!t.def.power && !t.def.power.source && !t.cut; if (mains && fed(w, t)) { t.cut = true; return bare(w, t, c.cause); }
    const e = w.emit('snap', { thing: t, part: p.name, loud: 0.2, cause: c.cause }); if (mains) t.frayed = e; t.cut = true; return e;
  },

  light(w, t, p, c) {
    p.broken = true; const hot = w.powered(t), e = shards(w, t, p, c); t.dark = true;
    if (!hot) return e; zap(w, t, e); t.live = { cause: e }; return w.emit('dark', { thing: t, cause: e, others: [...w.things.values()].some(o => o !== t && o.room === t.room && glows(w, o)) });
  },

  flame(w, t, p, c) {
    if (!t.lit) return ping(w, t, p, c);
    const loose = ['wax', 'plant', 'wood', 'stone'].includes(p.material), q = t.pos;
    if (loose) {
      const e = w.emit('embers', { thing: t, loud: 0.2, cause: c.cause }), n = Math.hypot(c.dir.x, c.dir.z) || 1, reach = t.half.x + 0.45; if (p.material === 'wax') { p.broken = true; t.lit = false; }
      w.embers.push({ at: { x: q.x + c.dir.x / n * reach, y: q.y - t.half.y + 0.05, z: q.z + c.dir.z / n * reach }, r: 0.6, heat: 200, left: 7, loose: true, tiny: ['wax', 'plant'].includes(p.material), cause: e }); return e;
    }
    t.lit = false; p.broken = true; const e = w.emit('flame_out', { thing: t, loud: 0.2, cause: c.cause });
    if (t.def.holds?.fluid === 'gas') { t.leak = t.litres / 60; t.leakCause = w.emit('leak', { thing: t, fluid: 'gas', cause: e }); } return e;
  },

  flame_ready(w, t, p, c) {
    p.broken = true; const e = w.emit('fuse_lit', { thing: t, loud: 0.2, cause: c.cause });
    for (let i = 0; i < 5; i++) w.after(2.5 + i * 0.5, () => { if (t.gone) return; const from = { ...t.pos, y: t.pos.y + t.half.y + 0.2 }, r = w.emit('launch', { thing: t, what: 'rocket', loud: 1.4, cause: e }), spread = (i - 2) * 0.12, up = t.has('aim') ? 3 : 0.12, hit = w.strike(from, { x: Math.sin(t.yaw + spread), y: up, z: Math.cos(t.yaw + spread) }, 90, r, { skip: t, reach: 40 }); w.after(0.4, () => w.explode(hit.at ?? hit.person?.pos ?? hit.thing.pos, 18, r)); });
    return e;
  },

  aim(w, t, p, c) { const e = w.emit('turned', { thing: t, loud: 0.3, cause: c.cause }); swivel(w, t, c.dir.x > 0 ? 0.6 : -0.6, e); if (t.def.launches === 'rockets') p.broken = true; return e; },
  pressure: launch,

  latch(w, t, p, c) {
    p.broken = true; if (t.def.blown) return fold(w, t, c.cause, c.dir); t.open = true; const shut = t.def.traps && !t.def.drops, e = w.emit(shut ? 'stuck' : 'opened', { thing: t, loud: 0.3, cause: c.cause });
    if (shut) t.jammed = true; letOut(w, t, e);
    if (t.def.drapes) w.release(t, e, 'fall'); if (t.def.rolls) w.push(t, { x: c.dir.x, y: 0, z: c.dir.z }, 0.8, e, true); return e;
  },

  grip(w, t, p, c) {
    p.broken = true; const e = w.emit('grip_lost', { thing: t, loud: 0.5, cause: c.cause });
    for (const o of w.near(t.pos, 0.8, o => o.type === t.def.grips && w.stands(o))) {
      const d = swings(t, o), side = Math.sign((o.pos.x - t.pos.x) * Math.cos(t.yaw) - (o.pos.z - t.pos.z) * Math.sin(t.yaw)) * 0.12, from = { ...o.pos }; let k = 0;
      animate(w, dt => { if (o.gone) return false; k = Math.min(1, k + dt / 0.12); o.body.setTranslation({ x: from.x + side * k * Math.cos(t.yaw), y: from.y, z: from.z - side * k * Math.sin(t.yaw) }, true); if (k === 1) w.topple(o, d, e); return k < 1; });
    }
    if (t.litres > 0) pourOut(w, t, t.litres * 0.4, e, c.dir); return e;
  },

  loose(w, t, p, c) { p.broken = true; const e = w.emit('knocked_off', { thing: t, part: p.name, loud: 0.3 + mat(p).loud * 0.6, cause: c.cause }); if (t.pos.y + t.half.y - t.room.min.y > 2.4) plunge(w, t, c.dir, e); else w.strike({ ...t.pos, y: t.pos.y + t.half.y + 0.05 }, { x: c.dir.x, y: 0.1, z: c.dir.z }, 30, e, { skip: t, reach: 5, seek: 0.4 }); return e; },
  blade(w, t, p, c) { if (mat(p).becomes) return (t.fixed ? spikes : shards)(w, t, p, c); const alone = whole(t), reach = 7; p.broken = !alone; const e = w.emit('blade_flies', { thing: t, part: p.name, loud: 0.6, cause: c.cause }); w.strike(start(t), { x: c.dir.x + (w.random() - 0.5) * 0.2, y: c.how === 'bullet' ? 0.02 : -0.5, z: c.dir.z || 0.01 }, 180, e, { skip: t, spare: heldBy(w, t), reach, sharp: true, seek: 0.4 }); if (alone) fling(w, t, e, reach); return e; },
  grab(w, t, p, c) { return whenFed(w, t, p, c, cause => { t.on = true; t.runaway = true; return w.emit('snagging', { thing: t, loud: 0.7, cause }); }); },
  scatter(w, t, p, c) { p.broken = true; t.scattered = { r: 1.6, slip: 0.7, cause: w.emit('scatter', { thing: t, what: t.def.scatters, loud: 0.6, cause: c.cause }) }; return t.scattered.cause; },
  step(w, t, p, c) { p.broken = true; t.weak = true; return w.emit('weaken', { thing: t, loud: 0.2, cause: c.cause }); },
  dish(w, t, p, c) { p.broken = true; return w.emit('food_ruined', { thing: t, loud: 0.2, cause: c.cause }); },
  message(w, t, p, c) { p.broken = true; return w.emit('message_changed', { thing: t, loud: 0.2 + mat(p).loud * 0.3, cause: c.cause }); },
  sound(w, t, p, c) { p.broken = true; t.on = false; return fed(w, t) ? w.emit('feedback_howl', { thing: t, loud: 1.3, cause: c.cause }) : w.emit('tear', { thing: t, part: p.name, loud: 0.2, cause: c.cause }); },
  ice_sheet(w, t, p, c) { t.cracks = (t.cracks ?? 0) + 1; const blow = c.cause?.kind === 'rattle' ? c.cause.cause : c.cause, hit = c.at ?? blow?.at ?? t.pos, at = { x: Math.min(t.pos.x + t.half.x, Math.max(t.pos.x - t.half.x, hit.x)), y: hit.y, z: Math.min(t.pos.z + t.half.z, Math.max(t.pos.z - t.half.z, hit.z)) }, e = w.emit('ice_cracks', { thing: t, at, cracks: t.cracks, loud: 0.8, cause: c.cause }); (t.holes ??= []).push({ at: { ...at }, size: c.how === 'blast' ? 2 : 1, cause: e }); return e; },

  ...PUBLIC_ROLES,
  ...BACKROOM_ROLES,
  ...ROLES_OUTSIDE
};
