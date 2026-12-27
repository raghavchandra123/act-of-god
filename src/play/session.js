import * as THREE from 'three';
import { DT } from '../sim/world.js';
import { inspect, sayLive, MINOR, MOVED } from '../sim/inspector.js';
import { GADGETS, fire, check } from '../sim/gadgets.js';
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
const AHEAD = 2.5, GONE = 2.8, RATE = { live: 1, focus: 0.22, fast: 5, still: 0 };

export class Session {
  constructor(stage, view, offer, career, loadout, { ready, again = null }) {
    Object.assign(this, { stage, view, offer, career, again, lesson: offer.lesson !== undefined }, ready.finish()); stage.open(this.world); this.ahead = new Foresight(this.world); this.pull = null;
    this.crowd = new Crowd(stage, this.world); this.aim = new Aim(stage, view, this.crowd.actors, this.crowd.animals); this.kit = loadout.map(id => ({ id, ...GADGETS[id], left: GADGETS[id].uses })); this.tool = null; this.first = null; this.mode = 'live'; this.acc = 0; this.reload = 0; this.slow = 0; this.lines = []; this.cursor = this.world.events.length; this.shots = 0; this.ended = null; this.filing = 0; this.listeners = new Set(); this.hover = null; this.tick = 0; this.known = false; this.seers = []; this.fate = null;
  }
  on(f) { this.listeners.add(f); } tell(kind, data = {}) { for (const f of this.listeners) f(kind, data); }

  shoot() {
    if (this.reload > 0 || this.ended || this.filing) return; const hit = this.look(); if (this.tool) return this.use(hit); this.reload = 0.9; this.view.kick = 1; this.shots++; if (this.mode === 'still') this.mode = 'live'; this.tell('crack', {}); if (!hit) return; const w = this.world, d = this.view.dir, dir = { x: d.x, y: d.y, z: d.z }; this.tell('hit', hit); if (hit.glass) this.pierce(hit.glass);
    if (hit.kind === 'thing') w.shoot(hit.thing, hit.part, dir, null, hit.at); else if (hit.kind === 'person') { const of = SPLINTERS[hit.what]; if (of && !hit.person.dead) this.stage.effects.shatter(hit.at, { x: 0.04, y: 0.05, z: 0.04 }, of, 8, 1, hit.person.pos.y); w.shootPerson(hit.person, zoneOf(hit)).dir = dir; } else { const why = missed(hit); if (why) this.tell('missed', { why }); w.emit('shot', { at: hit.at, part: 'wall', dir, loud: hit.kind === 'wall' ? 0.45 : 0.1, surface: this.stage.effects.struck(hit.point).surface }); }
    if (hit.normal && (hit.kind !== 'thing' || hit.view)) this.stage.effects.hole(hit.point, hit.normal, false, hit.view, hit.part, d.clone().negate()); if (hit.kind === 'ground' || hit.kind === 'animal') this.stage.effects.puff(hit.at, 4, 7, 0.4, 1.1, 0.8, 0.25); else if (hit.kind === 'wall') this.stage.effects.puff(hit.at, 2, 5, 0.25, 1.2, 0.2, 0.12);
  }
  pierce(g) { this.stage.effects.hole(g.at, new THREE.Vector3(0, 0, 1), true); this.stage.effects.shatter({ x: g.at.x, y: g.at.y, z: g.at.z }, { x: 0.05, y: 0.05, z: 0.01 }, 'glass', 9, 0.8, this.world.roomAt({ ...g.at, z: -1 })?.min.y ?? 0); this.tell('pane', g); }

  look() {
    const id = this.tool?.id; if (SERVED.has(id)) { const h = this.aim.cast(undefined, undefined, true); if (h?.person && BITES.has(h.what ?? (h.zone === 'hand' && holding(h.person)?.what))) return h; } return this.aim.cast(undefined, undefined, true, !THINGS_ONLY.has(id));
  }

  aimed(hit) {
    const aim = { thing: hit.kind === 'thing' ? hit.thing : null, part: hit.part ?? null, who: hit.person ?? null, what: hit.what ?? null, animal: hit.kind === 'animal' ? hit.animal : null, beast: hit.kind === 'animal' ? hit.loose : null, wall: hit.kind === 'wall', at: hit.at, dir: { x: this.view.dir.x, y: 0, z: this.view.dir.z } }; if (hit.person) aim.at = { ...hit.at }; return aim;
  }
  use(hit) {
    const g = this.tool; if (!hit) return this.tell('refused', { why: 'Nothing there.' }); const aim = this.aimed(hit);
    if (g.two && !this.first) { this.first = aim; return this.tell('first', { tool: g }); } const shot = g.two ? { ...this.first, to: aim } : aim, ok = check(this.world, g.id, shot); if (!ok.ok) { this.first = null; return this.tell('refused', ok); }
    if (this.mode === 'still') this.mode = 'live'; fire(this.world, g.id, shot); this.first = null; g.left--; this.reload = 0.5; this.tell('used', { tool: g, at: hit.at }); if (!g.left) this.pick(null);
  }
  pick(i) { const g = i === null ? null : this.kit[i]; if (g && !g.left) return this.tell('refused', { why: `No ${g.name.toLowerCase()} left.` }); this.tool = g === this.tool ? null : g ?? null; this.first = null; this.tell('tool', { tool: this.tool }); }
  still() { if (this.ended) return; this.mode = this.mode === 'still' ? 'live' : 'still'; this.tell('mode', { mode: this.mode }); }
  limp(p = this.target) { return !!p.dead && this.crowd.actors.get(p).limp; }
  file() { if (this.filing || this.ended || !this.limp()) return; this.filing = this.lesson ? 0.8 : 3.2; this.world.filed = this.world.time; this.mode = 'live'; this.tell('filing', {}); }

  // What the second point would do is worked out a little in every frame.
  foresee() {
    if (!this.tool?.two || !this.first || !this.hover || this.ended || this.filing) { if (this.pull) this.ahead.clear(); this.seers = []; return (this.pull = null); }
    this.pull = this.ahead.ask({ ...this.first, to: this.aimed(this.hover) }); const until = performance.now() + AHEAD; while (this.ahead.step(4) && performance.now() < until); this.seers = wouldSee(this.world, this.pull);
  }

  rate() { if (this.filing) return 9; if (this.mode === 'still') return 0; return this.slow > 0 ? 0.28 : RATE[this.mode]; }
  update(dt) {
    const w = this.world, rate = this.rate(); this.reload = Math.max(0, this.reload - dt); this.slow = Math.max(0, this.slow - dt); this.acc += dt * rate; let n = 0;
    while (this.acc >= DT && n < 14) { if (this.acc < DT * 2 || n === 13) this.mark(); w.step(); this.acc -= DT; n++; } if (n === 14) this.acc = 0; const k = this.acc / DT; this.stage.props.blend = k;
    if (this.target.dead && !this.known) { this.known = true; if (this.target.dead.how !== 'shot') this.slow = 1.5; this.tell('killed', { how: this.target.dead.how }); }
    const ds = dt * rate; this.crowd.update(ds, k, this.view);
    this.listen(dt); if (++this.tick % 2 === 0) { this.hover = this.look(); if (Math.abs(this.view.wantX - this.view.x) < 0.05) this.view.far = LANE.z - (this.hover?.point?.z ?? 0); } this.foresee(); if (this.filing && (this.filing -= dt) <= 0) this.finish(); this.judge(dt); return ds;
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
