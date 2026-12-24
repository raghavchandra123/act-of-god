import { buildWorld } from '../sim/contract.js';
import { dangers } from '../sim/dangers.js';
import { DT } from '../sim/world.js';
import { lit } from './plan.js';
import { choices } from './choices.js';

const SETTLE = 4, CALM = 10, LOOK = 0.5, STEPS = 6;
const post = ({ evening: e }, s) => (s.kind === 'habit' ? e.habits[s.habit].steps[0].thing : s.by), kinds = led => new Set(led.map(x => x.split(' ')[0])).size;
export const good = led => led.length >= 2 && kinds(led) >= 2;
export const starts = c => { const spots = c.evening.stops.map(s => post(c, s) ?? s.room); return c.evening.stops.flatMap((s, k) => (s.kind !== 'trance' && spots.indexOf(spots[k]) === k ? [k] : [])); };
export function startAt(c, k) { const e = c.evening, stops = [...e.stops.slice(k), ...e.stops.slice(0, k)], [s] = stops; return { ...c, evening: { ...e, stops }, target: { ...c.target, start: s.room, beside: post(c, s) }, staff: c.staff.map(p => (p.name === e.escort?.name ? { ...p, start: s.room } : p)) }; }

export class Ready {
  constructor(contract, start = null) { Object.assign(this, { contract, start, asked: 0, found: [], good: false, quiet: start !== null, built: null, open: new Set() }); this.job = this.prepare(); }
  work(ms) { const end = performance.now() + ms; while (this.job && !this.built && performance.now() < end) if (this.job.next().value) break; return !!this.built; }
  finish() { while (!this.built) this.job.next(); return this.built; }
  drop() { this.job = null; this.built = null; for (const w of this.open) this.shut(w); }
  shut(w) { this.open.delete(w); w.physics.free(); }
  *pass(w, seconds) { for (let i = 0, n = Math.round(seconds / DT); i < n; i++) { w.step(); if (i % STEPS === STEPS - 1) yield; } }
  *hotel(k) { yield true; const contract = startAt(this.contract, k), b = { contract, start: k, ...buildWorld(contract) }; this.open.add(b.world); yield; yield* this.pass(b.world, SETTLE); return b; }
  *calm({ world: w, target }) { for (let t = 0; t < CALM; t += LOOK) { yield* this.pass(w, LOOK); yield true; if (lit(dangers(w), target).length) return false; } return true; }
  *choose() {
    const seen = []; for (const k of starts(this.contract)) { const b = yield* this.hotel(k); this.asked++; yield true; const { led, inside } = yield* choices(b.world, b.target), quiet = good(led) && !inside.length && (yield* this.calm(b)); this.shut(b.world); if (quiet) return { k, led, quiet }; seen.push({ k, led, loud: good(led) }); }
    for (const { k, led } of seen.filter(s => !s.loud).sort((a, b) => kinds(b.led) - kinds(a.led) || b.led.length - a.led.length)) { const b = yield* this.hotel(k), quiet = yield* this.calm(b); this.shut(b.world); if (quiet) return { k, led, quiet }; } return { k: 0, led: seen[0].led, quiet: false };
  }
  *prepare() { if (this.start === null) { const { k, led, quiet } = yield* this.choose(); Object.assign(this, { start: k, found: led, good: good(led) && quiet, quiet }); } this.built = yield* this.hotel(this.start); }
}
