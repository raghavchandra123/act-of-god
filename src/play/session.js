import * as THREE from 'three';
import { DT } from '../sim/world.js';
import { inspect, sayLive, MINOR, MOVED } from '../sim/inspector.js';
import { fire, check } from '../sim/gadgets.js';
import { gear, level } from '../sim/upgrades.js';
import { SPECIALS, allowed, release, waiting } from '../sim/specials.js';
import { MATERIALS } from '../sim/materials.js';
import { markOf } from '../world/effects/plan.js';
import { Meters } from './meters.js';
import { Foresight } from '../sim/pull.js';
import { Crowd } from './crowd.js';
import { Aim } from './aim.js';
import { LANE } from './view.js';
import { missed } from './describe.js';
import { zoneOf } from './body.js';
import { holding } from '../sim/uses.js';
import { over, wouldSee } from '../sim/attention.js';
import { strictness, clauseMet, record, improve } from './career.js';

const THINGS_ONLY = new Set(['thumb', 'seasoning', 'nightcap']), SERVED = new Set(['seasoning', 'nightcap']), BITES = new Set(['glass', 'plate', 'canape']);
const SPLINTERS = { glass: 'glass', plate: 'ceramic', bauble: 'glass' };
const SOFT = new Set(['snow', 'cloth', 'ice', 'glass']), GIVE = 0.25, OFF = 0.02;
const AHEAD = 2.5, GONE = 2.8, RATE = { live: 1, focus: 0.22, fast: 5, still: 0 };

export class Session {
  constructor(stage, view, offer, career, loadout, { ready, again = null }) {
    Object.assign(this, { stage, view, offer, career, again, lesson: offer.lesson !== undefined }, ready.finish()); stage.open(this.world); this.ahead = new Foresight(this.world); this.pull = null;
    this.crowd = new Crowd(stage, this.world); this.aim = new Aim(stage, view, this.crowd.actors, this.crowd.animals); this.world.kit = this.lesson ? {} : career.kit; this.kit = loadout.map(id => { const g = gear(id, level(this.world, id)); return { ...g, left: g.uses }; }); this.rifle = gear('rifle', level(this.world, 'rifle')); this.meters = new Meters(this.world.kit, this.lesson && this.contract.lesson !== 'free'); this.tool = null; this.first = this.way = null; this.mode = 'live'; this.acc = 0; this.reload = 0; this.slow = 0; this.lines = []; this.cursor = this.world.events.length; this.shots = 0; this.ended = null; this.filing = 0; this.listeners = new Set(); this.hover = null; this.sample = null; this.known = false; this.seers = []; this.fate = null;
  }
  on(f) { this.listeners.add(f); } tell(kind, data = {}) { for (const f of this.listeners) f(kind, data); }

  shoot() {
    if (this.reload > 0 || this.ended || this.filing) return; const hit = this.look(); if (this.tool) return this.use(hit); const path = this.first && this.flight(hit); if (path?.why) return this.tell('refused', path); this.first = null; this.reload = this.rifle.reload; this.view.kick = 1; this.shots++; if (this.mode === 'still') this.mode = 'live'; this.tell('crack', {}); if (path) this.glance(path); else if (hit) this.land(hit, this.view.dir);
  }
  land(hit, d, cause = null, bounces = false) {
    const w = this.world, dir = { x: d.x, y: d.y, z: d.z }; let shot; this.tell('hit', hit); if (hit.glass) this.pierce(hit.glass);
    if (hit.kind === 'thing') shot = w.shoot(hit.thing, hit.part, dir, cause, hit.at, bounces); else if (hit.kind === 'person') { const of = SPLINTERS[hit.what]; if (of && !hit.person.dead) this.stage.effects.shatter(hit.at, { x: 0.04, y: 0.05, z: 0.04 }, of, 8, 1, hit.person.pos.y); shot = w.shootPerson(hit.person, zoneOf(hit), cause); shot.dir = dir; } else { const why = missed(hit); if (why) this.tell('missed', { why }); shot = w.emit('shot', { at: hit.at, part: 'wall', dir, cause, loud: hit.kind === 'wall' ? 0.45 : 0.1, surface: this.stage.effects.struck(hit.point).surface }); }
    if (hit.normal && (hit.kind !== 'thing' || hit.view)) this.stage.effects.hole(hit.point, hit.normal, false, hit.view, hit.part, d.clone().negate()); if (hit.kind === 'ground' || hit.kind === 'animal') this.stage.effects.puff(hit.at, 4, 7, 0.4, 1.1, 0.8, 0.25); else if (hit.kind === 'wall') this.stage.effects.puff(hit.at, 2, 5, 0.25, 1.2, 0.2, 0.12); return shot;
  }
  glance({ one, d, turn, two }) { if (!one) return; const shot = this.land(one, d, null, !!turn); if (!turn) return; const bounce = this.world.emit('ricochet', { thing: one.thing, at: one.at, loud: 0.5, cause: shot, aimed: true }); if (two) this.land(two, turn, bounce); }
  hard(hit) { return hit.kind === 'thing' ? !hit.thin && MATERIALS[hit.thing.parts[hit.part]?.material]?.ricochet > 0 : hit.kind === 'wall' && !SOFT.has(markOf(this.stage.effects.struck(hit.point).surface)); }
  bounce(hit) { if (!hit) return this.tell('refused', { why: 'Nothing there.' }); if (!this.hard(hit)) return this.tell('refused', { why: 'Too soft to bounce.' }); this.first = { ...this.aimed(hit), special: true, mark: hit }; this.way = null; this.tell('first', { tool: this.rifle, special: true }); }
  // Both halves are looked up again each time: whoever stands in the way of either is hit instead.
  flight(to) {
    const { mark } = this.first, from = this.view.camera.position, d = mark.point.clone().sub(from), far = d.length(), one = this.aim.cast(from, d.normalize()); if (!to) return { why: 'Nothing there.' }; if (!one || one.kind !== mark.kind || one.thing !== mark.thing || Math.abs(one.distance - far) > GIVE) return { one, d };
    const off = mark.point.clone().addScaledVector(mark.normal, OFF), turn = to.point.clone().sub(off).normalize(); return turn.dot(mark.normal) <= 0 ? { why: 'Not from that side.' } : { one, d, turn, two: this.aim.cast(off, turn) };
  }
  pierce(g) { this.stage.effects.hole(g.at, new THREE.Vector3(0, 0, 1), true); this.stage.effects.shatter({ x: g.at.x, y: g.at.y, z: g.at.z }, { x: 0.05, y: 0.05, z: 0.01 }, 'glass', 9, 0.8, this.world.roomAt({ ...g.at, z: -1 })?.min.y ?? 0); this.tell('pane', g); }

  look() {
    const id = this.tool?.id; if (SERVED.has(id)) { const h = this.aim.cast(undefined, undefined, true); if (h?.person && BITES.has(h.what ?? (h.zone === 'hand' && holding(h.person)?.what))) return h; } return this.aim.cast(undefined, undefined, true, !THINGS_ONLY.has(id));
  }

  aimed(hit) {
    const aim = { thing: hit.kind === 'thing' ? hit.thing : null, part: hit.part ?? null, who: hit.person ?? null, what: hit.what ?? null, animal: hit.kind === 'animal' ? hit.animal : null, beast: hit.kind === 'animal' ? hit.loose : null, wall: hit.kind === 'wall', at: hit.at, dir: { x: this.view.dir.x, y: 0, z: this.view.dir.z } }; if (hit.person) aim.at = { ...hit.at }; return aim;
  }
  special() { if (this.reload > 0 || this.ended || this.filing) return; const g = this.tool ?? this.rifle; if (!g.special) return this.tell('refused', { why: 'Not bought yet.' }); return this.tool ? this.use(this.look(), true) : this.bounce(this.look()); }
  go() { if (this.ended || this.filing) return; if (!waiting(this.world).length) return this.tell('refused', { why: 'Nothing is set.' }); if (this.mode === 'still') this.mode = 'live'; release(this.world); this.tell('released', {}); }
  use(hit, special = false) {
    const g = this.tool; if (!hit) return this.tell('refused', { why: 'Nothing there.' }); const aim = this.aimed(hit);
    const second = special && g.special === 'two'; if ((g.two || second) && !this.first) { const ok = second && SPECIALS[g.id].first?.(this.world, aim); if (ok && !ok.ok) return this.tell('refused', ok); this.first = second ? { ...aim, special: true } : aim; this.way = null; return this.tell('first', { tool: g, special: second }); } const shot = this.first ? { ...this.first, to: aim } : aim; if (special) shot.special = true; const ok = (shot.special ? allowed : check)(this.world, g.id, shot); if (!ok.ok) { this.first = null; return this.tell('refused', ok); }
    if (this.mode === 'still') this.mode = 'live'; fire(this.world, g.id, shot); this.first = null; g.left--; this.reload = 0.5; this.tell('used', { tool: g, at: hit.at }); if (!g.left) this.pick(null);
  }
  back() { this.first = null; this.tell('back', { text: this.tool?.id === 'winch' ? 'Line reeled in' : 'Taken back' }); }
  pick(i) { const g = i === null ? null : this.kit[i]; if (g && !g.left) return this.tell('refused', { why: `No ${g.name.toLowerCase()} left.` }); this.tool = g === this.tool ? null : g ?? null; this.first = null; this.tell('tool', { tool: this.tool }); }
  still() { if (this.ended) return; if (this.mode !== 'still' && !this.meters.can('still')) return this.tell('winded', { which: 'still' }); this.mode = this.mode === 'still' ? 'live' : 'still'; this.tell('mode', { mode: this.mode }); }
  breathe() { const ok = this.meters.can('focus'); if (!ok) this.tell('winded', { which: 'focus' }); return ok; }
  limp(p = this.target) { return !!p.dead && this.crowd.actors.get(p).limp; }
  file() { if (this.filing || this.ended || !this.limp()) return; this.filing = this.lesson ? 0.8 : 3.2; this.world.filed = this.world.time; this.mode = 'live'; this.tell('filing', {}); }

  // What the second point would do is worked out a little in every frame.
  foresee() {
    if (!this.tool?.two || !this.first || !this.hover || this.ended || this.filing) { if (this.pull) this.ahead.clear(); this.seers = []; return (this.pull = null); }
    this.pull = this.ahead.ask({ ...this.first, to: this.aimed(this.hover) }); const until = performance.now() + AHEAD; while (this.ahead.step(4) && performance.now() < until); this.seers = wouldSee(this.world, this.pull);
  }

  // Where the second point would send it, for the display.
  trace() {
    const { first, hover: h, tool } = this; if (!first?.special || !h || this.ended || this.filing) return (this.way = null); if (!tool) { const { one, turn, two } = this.flight(h); return (this.way = { ok: !!turn, to: two?.at ?? h.at, hits: (two ?? one)?.person ?? null }); }
    const key = [...[h.at.x, h.at.y, h.at.z].map(n => Math.round(n * 5)), h.thing?.id, h.person?.id].join(' '); if (this.way?.key !== key) this.way = { key, ok: allowed(this.world, tool.id, { ...first, to: this.aimed(h) }).ok, hits: null }; this.way.to = h.at;
  }
  // The gear whose special key would do something here.
  chance(h) {
    const g = this.tool ?? this.rifle; if (!h || !g.special || this.first?.special || this.ended || this.filing) return null; if (!this.tool) return this.hard(h) ? g : null; const hit = this.aimed(h), ok = g.special === 'two' ? SPECIALS[g.id].first?.(this.world, hit) : g.two && !this.first ? { ok: false } : allowed(this.world, g.id, { ...(this.first ? { ...this.first, to: hit } : hit), special: true }); return ok?.ok === false ? null : g;
  }

  drain(dt) { if (this.ended || this.filing) return; const ds = dt * RATE[this.mode]; for (const k of ['still', 'focus']) if (this.mode !== k) this.meters.rest(k, ds); else if (!this.meters.use(k, dt)) { this.mode = 'live'; this.tell('mode', { mode: 'live', spent: k }); } }
  rate() { if (this.filing) return 9; if (this.mode === 'still') return 0; return this.slow > 0 ? 0.28 : RATE[this.mode]; }
  update(dt) {
    this.drain(dt); const w = this.world, rate = this.rate(); this.reload = Math.max(0, this.reload - dt); this.slow = Math.max(0, this.slow - dt); this.acc += dt * rate; let n = 0;
    while (this.acc >= DT && n < 14) { if (this.acc < DT * 2 || n === 13) this.mark(); w.step(); this.acc -= DT; n++; } if (n === 14) this.acc = 0; const k = this.acc / DT; this.stage.props.blend = k;
    if (this.target.dead && !this.known) { this.known = true; if (this.target.dead.how !== 'shot') this.slow = 1.5; this.tell('killed', { how: this.target.dead.how }); }
    const ds = dt * rate; this.crowd.update(ds, k, this.view);
    this.listen(dt);
    if (this.filing && (this.filing -= dt) <= 0) this.finish(); this.judge(dt); return ds;
  }
  // The reticle, assist ray and tool preview must all see the transforms
  // that will be rendered. Sample immediately on player input, with a 30 Hz
  // budget for tracking drifting objects when the camera is at rest.
  preview(dt) {
    const v = this.view, last = this.sample;
    if (last) last.age += dt;
    if (!last || last.age >= 1 / 30 || v.yaw !== last.yaw || v.pitch !== last.pitch ||
        Math.abs(v.x - last.x) > .005 || Math.abs(v.zoom - last.zoom) > .02 ||
        this.first !== last.first || this.tool !== last.tool || this.mode !== last.mode) {
      this.hover = this.look();
      if (Math.abs(v.wantX - v.x) < .05) v.far = LANE.z - (this.hover?.point?.z ?? 0);
      this.trace();
      this.sample = { x: v.x, yaw: v.yaw, pitch: v.pitch, zoom: v.zoom, mode: this.mode,
        first: this.first, tool: this.tool, age: 0 };
    }
    this.foresee();
  }
  judge(dt) { const why = this.ended ? null : over(this.world); if (!why) return void (this.fate = null); if (this.fate?.why !== why) this.fate = { why, left: GONE }; if ((this.fate.left -= dt) <= 0) { this.ended = { failed: why }; this.tell('failed', this.ended); } }
  whereabouts(p = this.target, bone = 'chest') { return this.crowd.actors.get(p).human.bones[bone].getWorldPosition(new THREE.Vector3()); }
  vantage(p = this.target) {
    const spots = ['head', 'chest', 'hips'].map(n => this.whereabouts(p, n)), sees = (x, need) => { const o = this.view.eye(x); return spots.filter(q => this.aim.cast(o, q.clone().sub(o).normalize())?.person === p).length >= need; };
    for (const need of [2, 1]) for (let k = 0; k <= 18; k++) for (const x of k ? [this.view.wantX - k * 3, this.view.wantX + k * 3] : [this.view.wantX]) if (x >= LANE.min && x <= LANE.max && sees(x, need)) return x; return null;
  }
  mark() { this.stage.props.mark(); this.crowd.mark(); }

  listen(dt) {
    const E = this.world.events; for (; this.cursor < E.length; this.cursor++) {
      const e = E[this.cursor]; this.tell('event', e); const text = sayLive(e); if (!text || MINOR.has(e.kind) || (MOVED.has(e.kind) && e.who !== this.target) || !this.mine(e) || this.lines.some(l => l.text === text)) continue; this.lines.push({ text, left: 9 }); if (this.lines.length > 5) this.lines.shift(); this.tell('line', { text });
    } for (const l of this.lines) l.left -= dt; this.lines = this.lines.filter(l => l.left > 0);
  }
  mine(e) { return this.world.chain(e).some(c => c.kind === 'shot' || c.kind === 'gadget'); }

  finish() {
    this.filing = 0; const result = inspect(this.world, this.target, this.career.past, { strictness: strictness(this.career) }), context = { world: this.world, victim: this.target, result }, met = clauseMet(this.offer, context); this.ended = this.lesson ? { result } : { result, ...(this.again ? improve(this.again, this.offer, result, { met }) : record(this.career, this.offer, result, { met })) }; this.tell('report', this.ended);
  }
  close() { this.ahead.clear(); this.crowd.dispose(); this.stage.close(); this.listeners.clear(); }
}
