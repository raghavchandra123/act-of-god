import RAPIER from '@dimforge/rapier3d-compat';
import { World, Thing, DT, dist, flat } from './world.js';
import { check, moves, PULL } from './gadgets.js';
import { limit, pulled } from './dangers.js';
import { rules } from './hazards.js';
import { body, seated } from './seats.js';

const LONGEST = 330, GALLOP = 600, NOSE = 1.4, REACH = 17, STILL = 0.15, HEAD = 1.7, TREMOR = 0.15, NEAR = 1, FRESH = 1.2, TOUCHES = 0.2, BODY = 0.25, CHEST = 1.1, PASSES = 0.3, DRIFT = 0.5, TWINS = new Set(['drag', 'whip']), STATE = ['yaw', 'turn', 'berth', 'weak', 'rolling', 'litres', 'fluidTemp', 'temp', 'spot', 'frozen', 'open', 'shut', 'jammed', 'speed', 'reach', 'askew', 'fled', 'strained'];
const level = (a, b) => { const n = flat(a, b); return n > 0.01 ? { x: (b.x - a.x) / n, z: (b.z - a.z) / n } : null; }, along = (from, to, d) => (to.x - from.x) * d.x + (to.z - from.z) * d.z;
const tip = (t, d) => t.nearest({ x: t.pos.x + d.x * 99, y: t.pos.y, z: t.pos.z + d.z * 99 }), low = (t, floor) => t.nearest({ ...t.pos, y: -999 }).y - floor < HEAD, at = t => ({ at: { ...t.pos }, turn: t.body.rotation(), half: { ...t.half } });

// The pull itself, done ahead of time by the same rule: an exact copy of the physics as it stands now, and of the things that lie on the way. The hotel never notices.
class Twin {
  constructor(w, m) {
    const t = m.thing, team = t.def.animals === 'horses' && !t.fled && !w.people.some(p => p.using?.thing === t), floor = t.room.min.y, from = { ...t.pos }, d = level(from, m.to) ?? { x: 0, z: 0 }, lab = (this.lab = new World({ seed: 1 })), panes = w.panes; Object.assign(this, { w, m, from, d, team, left: team ? GALLOP : LONGEST, way: [], hard: [], shoves: false, taut: 0, fast: 0 }); for (const r of w.rooms.values()) lab.addRoom({ ...r });
    lab.physics.free(); lab.physics = RAPIER.World.restoreSnapshot(w.physics.takeSnapshot()); Object.assign(lab, { unbuilt: false, listeners: team ? [e => rules(lab, e)] : [], weather: w.weather, time: w.time, ticks: w.ticks, nextId: w.nextId, walls: new Set(w.walls), built: { boxes: w.boxes, panes: panes.map(g => ({ ...g, room: lab.rooms.get(g.room.id), collider: g.broken ? null : lab.physics.getCollider(g.collider.handle) })) } }); for (const g of lab.panes) if (!g.broken) lab.byPane.set(g.collider.handle, g);
    const far = p => { const k = Math.min(REACH, Math.max(0, along(from, p, d))); return Math.hypot(p.x - from.x - d.x * k, p.z - from.z - d.z * k); }, top = Math.max(from.y, m.to.y) + t.reach + 0.5, near = o => far(o.pos) < t.reach + o.reach + 1.5 && o.pos.y - o.half.y < top && o.pos.y + o.half.y > Math.min(floor, m.to.y) - 0.5;
    for (const o of w.things.values()) if (o === t || o === t.within || !o.gone && !o.carrier && (near(o) || team && o.room.outdoors)) this.copy(o); this.t = lab.things.get(t.id); this.sunk = this.t.within = lab.things.get(t.within?.id) ?? null; PULL[m.how](lab, { ...m, thing: this.t }, lab.emit('gadget', { thing: this.t }));
  }
  copy(o) {
    const { lab } = this, q = new Thing(lab, o.id, o.type, lab.physics.getRigidBody(o.body.handle), lab.rooms.get(o.room.id), { ...o.half }); q.collider = lab.physics.getCollider(o.collider.handle); q.joint = o.joint ? lab.physics.getImpulseJoint(o.joint.handle) : null; for (const n in o.parts) q.parts[n] = { ...o.parts[n] };
    for (const k of STATE) q[k] = o[k]; q.hauled = o.hauled && { wheels: o.hauled.wheels }; q.on = q.lit = false; lab.things.set(q.id, q); lab.byCollider.set(q.collider.handle, q);
  }
  run(steps) {
    const { lab, t } = this; let n = 0; for (; n < steps && this.left > 0; n++) {
      this.left--; lab.step(); this.note(); if (t.gone) { this.left = 0; break; } const v = t.body.linvel(), r = lab.roomAt(t.pos) ?? t.room; this.fast = Math.max(this.fast, Math.hypot(v.x, v.z)); this.way.push({ ...t.pos, turn: t.turn, low: low(t, r.min.y), tip: this.front(t), v: Math.hypot(v.x, v.y, v.z) }); if (t.hauled) this.taut = this.way.length;
      if (t.within && t.within !== this.sunk || !lab.timers.length && !lab.animals.length && !this.shoves && t.pace(v, t.body.angvel()) < STILL) this.left = 0;
    } if (!this.left) this.end(); return n;
  }
  // What moves hard enough to kill just now, by the same rule that crushes people: the thing itself, and whatever heavy things it shoves ahead.
  note() {
    const { lab, hard } = this, t = this.way.length * DT; this.shoves = false; for (const [o, m] of lab.moving) {
      if (o.gone || m.was <= 1) continue; let energy = 0; lab.crush(o, m, { pos: { ...o.pos, y: o.pos.y - CHEST }, hurt: h => { energy = h.energy; } }); if (energy < limit(o)) continue; if (o !== this.t) this.shoves = true; const last = hard.findLast(s => s.id === o.id);
      if (!last || t - last.t > 0.08 || dist(last.pos, o.pos) > 0.1) hard.push({ id: o.id, pos: { ...o.pos }, turn: o.turn, half: o.half, reach: o.reach, v: m.v, w: m.w, t });
    }
  }
  // How far somebody is from being hit by any of it, where they stand and where they will have walked to by then. What moves away from them does nothing, whoever sits in it is tipped out in front of it, and the later it comes, the further people may have stepped.
  nears(p, walks, drift = DRIFT) {
    const sits = body(p), own = seated(p)?.t.id, stands = [0.3, 0.9, 1.5].map(up => ({ x: p.pos.x, y: p.pos.y + up, z: p.pos.z })); let best = Infinity; for (const s of this.hard) for (const to of walks ? [p.pos, walks(s.t)] : [p.pos]) {
      const slack = BODY + drift * s.t; if (Math.hypot(to.x - s.pos.x, to.z - s.pos.z) - s.reach > best + slack + 0.5) continue; for (const b of s.id === own ? stands : sits) { const q = { x: b.x + to.x - p.pos.x, y: b.y + to.y - p.pos.y, z: b.z + to.z - p.pos.z }, n = Thing.prototype.nearest.call(s, q), gap = dist(n, q); if (gap - slack >= best) continue; const r = { x: n.x - s.pos.x, y: n.y - s.pos.y, z: n.z - s.pos.z }, v = { x: s.v.x + s.w.y * r.z - s.w.z * r.y, y: s.v.y + s.w.z * r.x - s.w.x * r.z, z: s.v.z + s.w.x * r.y - s.w.y * r.x }, pace = Math.hypot(v.x, v.y, v.z); if (pace >= 0.8 && (gap < 0.01 || (v.x * (q.x - n.x) + v.y * (q.y - n.y) + v.z * (q.z - n.z)) / gap >= -PASSES * pace)) best = gap - slack; }
    } return best;
  }
  // Horses in harness run ahead of their sleigh, and whoever they reach is trampled.
  front(t) { const [team] = this.lab.animals; return team ? { x: team.pos.x + Math.sin(team.yaw) * NOSE, z: team.pos.z + Math.cos(team.yaw) * NOSE } : tip(t, this.d); }
  end() {
    const { t, m, from, way } = this, into = t.within && t.within !== this.sunk ? t.within : null, stop = at(t); if (into) Object.assign(stop.at, { x: into.pos.x, z: into.pos.z }); this.stop = { ...stop, gone: t.gone }; this.danger = this.lane([{ ...from, turn: m.thing.turn, low: low(m.thing, m.thing.room.min.y), tip: tip(m.thing, this.d), v: 0 }, ...way], stop.at); this.lab.physics.free();
  }
  // When the thing first touches a body made of these points, hard enough to kill: it may have caught on something, or fly over his head.
  meets(way) { const { half, def } = this.m.thing, hard = way.flatMap((p, k) => (0.5 * def.mass * p.v ** 2 >= limit(this.m.thing) ? [{ pos: { x: p.x, y: p.y, z: p.z }, turn: p.turn, half, t: k * DT }] : [])); return points => hard.find(s => points.some(q => dist(Thing.prototype.nearest.call(s, q), q) < TOUCHES))?.t ?? Infinity; }
  // Something torn off the ceiling flies over their heads first: its lane begins where it is low enough to hit. It follows the line, whatever the thing bounces off afterwards, and what falls on its face at the end reaches further than its middle. Behind horses it follows them instead, as far as they run straight: they tear it off the line at once. That lane is never sure of anybody, because people jump out of the way of horses.
  lane(way, stop) {
    const { m, taut, team } = this, i = way.findIndex(p => p.low); if (i < 0 || m.how !== 'drag') return null; const start = way[i], loose = way[Math.max(i, taut)], n = Math.min(120, way.length - 1 - taut), run = team && n > 0 ? way[taut + n] : null, d = run ? level(loose, run) : level(start, loose) ?? level(start, stop); if (!d) return null; const bend = run ? way.findIndex((p, k) => k > taut && Math.abs((p.tip.x - loose.x) * d.z - (p.tip.z - loose.z) * d.x) > 1.2) : -1, part = way.slice(i, bend < 0 ? undefined : bend), last = bend < 0 ? stop : part.at(-1);
    const lane = pulled(this.w, i ? Object.create(m.thing, { pos: { value: start }, turn: { value: start.turn } }) : m.thing, { d, v: run ? flat(loose, run) / (n * DT) : this.fast, far: Math.max(flat(start, last), ...part.map(p => along(start.tip, p.tip, d))) }); if (lane && i) { const { rolls } = lane, back = rolls.v * i * DT; lane.thing = m.thing; lane.rolls = { ...rolls, from: { x: rolls.from.x - d.x * back, z: rolls.from.z - d.z * back } }; } if (lane && run) lane.mild = true; if (lane) lane.meets = this.meets(way); return lane;
  }
}

export class Foresight {
  constructor(w) { this.w = w; this.now = this.asked = this.shown = this.twin = null; }
  clear() { this.drop(); this.now = this.asked = this.shown = null; }
  drop() { if (this.twin?.left) this.twin.lab.physics.free(); this.twin = this.due = null; }
  ask(hit) {
    const { w, asked } = this, m = check(w, 'winch', hit).ok ? moves(hit) : { how: 'nothing', to: null }, t = m.thing ?? null, to = m.to ?? hit.to?.at ?? hit.at, here = t && { ...t.pos };
    const alike = !!asked && asked.how === m.how && asked.thing === t && asked.part === m.part && asked.who === m.who, off = alike ? dist(asked.to, to) : Infinity; if (this.shown && dist(this.shown, to) > NEAR) { this.shown = null; if (alike) Object.assign(this.now, { stop: null, danger: null, nears: null }); } if (off < (this.due ? NEAR : TREMOR) && (!t || dist(asked.here, here) < TREMOR && (this.due || w.time - asked.time < FRESH))) return this.now;
    this.drop(); this.asked = { how: m.how, thing: t, part: m.part, who: m.who, to: { ...to }, here, time: w.time }; if (TWINS.has(m.how)) this.due = m; const next = { ...m, thing: t, who: m.who ?? null, from: here ?? m.who?.pos ?? hit.at, stop: m.how === 'strip' ? { at: { ...m.to } } : null, danger: null, nears: null, busy: !!this.due };
    if (alike && this.due && this.shown) Object.assign(next, { stop: this.now.stop, danger: this.now.danger, nears: this.now.nears }); else this.shown = null; return (this.now = off < NEAR ? Object.assign(this.now, next) : next);
  }
  step(most) {
    if (!this.due) return 0; this.twin ??= new Twin(this.w, this.due); const { twin } = this, n = twin.run(most); if (twin.left) return n; Object.assign(this.now, { stop: twin.stop, danger: twin.danger, nears: (p, walks, drift) => twin.nears(p, walks, drift), busy: false }); this.shown = this.asked.to; this.twin = this.due = null; return n;
  }
}
