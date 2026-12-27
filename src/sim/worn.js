import { spillHand } from './uses.js';
import { drop } from './quarrel.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), SNOWING = new Set(['snow', 'storm']), SOAKING = new Set(['bathe', 'wash', 'relax', 'chill']), TRAIL = { dog: 0.75, horses: 2.1 };
const HATS = { chef: 'toque', engineer: 'beanie' };
export const HELD = ['glass', 'cigarette', 'book', 'handset', 'spanner', 'cloth', 'canape', 'plate', 'pistol', 'cue', 'ladle', 'lighter', 'bauble', 'can', 'pole', 'bow', 'violin', 'spraycan', 'razor'];
export const hatOf = p => (p.hatless ? null : HATS[p.role] ?? null);

export function hatOff(w, p, cause) { p.hatless = true; return w.emit('hat_off', { at: { ...p.pos, y: p.pos.y + 1.8 }, room: p.room, who: p, loud: 0.15, cause }); }

export function graze(w, p, zone, cause) {
  if (zone === 'hat') { if (hatOf(p)) hatOff(w, p, cause); return true; }
  if (zone === 'hem') { w.emit('hem_torn', { at: p.pos, room: p.room, who: p, loud: 0.2, cause }); return true; }
  if (zone !== 'hand' && !HELD.includes(zone)) return false; if (p.dead) return true; if (p.wields?.held) { drop(w, p, cause); return true; } if (zone === 'pistol') p.disarmed = w.time;
  spillHand(w, p, cause, zone === 'hand' ? null : zone); return true;
}

const back = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w }), upright = yaw => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }), stance = on => (on.body ? on.body.rotation() : upright(on.yaw));
function turn(q, v) { const x = 2 * (q.y * v.z - q.z * v.y), y = 2 * (q.z * v.x - q.x * v.z), z = 2 * (q.x * v.y - q.y * v.x); return { x: v.x + q.w * x + q.y * z - q.z * y, y: v.y + q.w * y + q.z * x - q.x * z, z: v.z + q.w * z + q.x * y - q.y * x }; }

// Where a spot on something is by now, wherever that has gone or turned since.
export function stuck(on, at) { const c = on.pos, off = turn(back(stance(on)), { x: at.x - c.x, y: at.y - c.y, z: at.z - c.z }); return () => { const d = turn(stance(on), off), p = on.pos; return { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }; }; }

export function douse(w, f, cause = f.cause) { f.left = 0; const p = f.on; if (p?.traits && !p.dead) w.emit('doused', { at: p.pos, room: p.room, who: p, loud: 0.2, cause }); }

function drenched(w, p, f, dt) {
  const u = p.using, r = p.room, lying = p.down > 0 || !!p.dead; if (p.state === 'sinking' || u?.thing.def.bathes && u.thing.type !== 'frozen_lake' && u.thing.litres > 40 && SOAKING.has(u.verb)) return true;
  if ([...w.things.values()].some(t => t.type === 'sprinkler' && !t.gone && t.room === r && t.leak > 0 && t.litres > 0) || lying && w.puddles.some(q => q.room === r && q.fluid === 'water' && !q.frozen && flat(q.at, p.pos) < q.r)) return true;
  if (r.outdoors && SNOWING.has(w.weather)) f.damp = (f.damp ?? 0) + dt * (lying ? 3 : 1); return f.damp > 1.2;
}

function cling(w, f, on, from = f.at) {
  const c = on.pos, dt = w.physics.timestep, off = turn(back(stance(on)), { x: from.x - c.x, y: from.y - c.y, z: from.z - c.z }), low = on.down > 0 || on.dead ? off.y : 0.25; let up = off.y; f.on = on;
  const follow = () => {
    if (f.left <= 0) return; if (on.gone) { f.at.y = (w.roomAt(f.at)?.min.y ?? f.at.y) + 0.05; return; }
    if (on.traits) { if (drenched(w, on, f, dt)) return douse(w, f); up += ((on.down > 0 || on.dead ? low : off.y) - up) * 0.12; const far = Math.hypot(off.x, off.z); if (!on.using && far > 0.3) { off.x *= 0.92; off.z *= 0.92; } if (far >= f.r * 0.7) on.scorch(f, dt); } else up = off.y;
    const d = turn(stance(on), { x: off.x, y: up, z: off.z }), p = on.pos; f.at.x = p.x + d.x; f.at.y = p.y + d.y; f.at.z = p.z + d.z; w.after(0, follow);
  }; w.after(0, follow);
}

export function kindle(w, h, lasts) {
  const f = { at: { ...h.at }, r: 0.75, heat: 270, left: 5 * lasts, cause: h.event }, p = h.who, a = h.beast; w.embers.push(f);
  if (p) { f.left = 5.6 * lasts; f.cause = w.emit('coat_burns', { at: p.pos, room: p.room, who: p, loud: 0.4, cause: h.event }); if (p.able) p.reaction = { kind: 'yelp', left: 1.5 }; cling(w, f, p); }
  else if (a && TRAIL[a.kind] && !a.asleep) { f.cause = w.emit('trails', { animal: a.kind, at: a.pos, room: a.room, cause: h.event }); cling(w, f, a, { x: a.pos.x - Math.sin(a.yaw) * TRAIL[a.kind], y: a.pos.y + 0.12, z: a.pos.z - Math.cos(a.yaw) * TRAIL[a.kind] }); }
  else if (h.thing) cling(w, f, h.thing);
}
