import { records } from '../sim/footage.js';
import { effect } from './short.js';
import { haunts } from './haunts.js';

const BRIEF = 3, LANDED = 2.5, ICON = { seasoning: 'seasoning', nightcap: 'sleep' }, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Signs {
  constructor(plan) { this.plan = plan; this.clear(); }
  clear() { this.left = 0; this.places = null; this.mode = null; this.landed = new Map(); this.cursor = null; }
  remind() { this.left = BRIEF; this.places = null; }
  update(dt, s) {
    const still = s.mode === 'still'; if (still && this.mode !== 'still') this.remind(); this.mode = s.mode; this.left = Math.max(0, this.left - dt);
    this.season(dt, s.world, still); if (s.target.dead) return; this.habits(s); this.cameras(s, still); this.holder(s, still);
  }
  season(dt, w, still) {
    this.cursor ??= w.events.length; for (; this.cursor < w.events.length; this.cursor++) { const e = w.events[this.cursor]; if (e.kind === 'seasoned') this.landed.set((e.thing ?? e.who).id, { icon: ICON[e.cause.gadget], at: { ...e.cause.at }, left: LANDED }); }
    for (const [id, m] of this.landed) if (!still && (m.left -= dt) <= 0) this.landed.delete(id); else this.plan.want(`landed ${id}`, 'landed', m);
  }
  habits({ world: w, target }) { if (this.left > 0) for (const h of (this.places ??= haunts(w, target))) if (!h.thing.gone) this.plan.want(`habit ${h.thing.id}`, 'habit', { ...h, icon: this.plan.does(h.verb), at: { ...(h.part ? this.plan.stage.effects.spot(h.thing, h.part) : h.thing.pos) } }); }
  cameras({ world: w, target, hover, tool }, still) {
    for (const c of w.things.values()) if (c.def.watches && !c.gone && (still || hover?.thing === c)) if (records(w, c, target.pos) || !tool && !!hover && hover.thing !== c && records(w, c, hover.at)) this.plan.want(`camera ${c.id}`, 'camera', { icon: 'caught', at: { ...c.pos } });
  }
  holder(s, still) {
    const { hover: h, world: w, tool } = s; if (h?.kind !== 'thing' || tool || !still && !this.plan.view.scoped) return; const { by } = effect(w, h.thing, h.part, null, h.at); if (!by) return;
    const [near] = by.map(part => ({ part, at: this.plan.stage.effects.spot(h.thing, part) })).filter(q => this.plan.reaches(s, { thing: h.thing, part: q.part }, q.at)).sort((a, b) => far(a.at, h.at) - far(b.at, h.at)); if (near) this.plan.want('holder', 'holder', { thing: h.thing, part: near.part, at: { x: near.at.x, y: near.at.y, z: near.at.z }, from: { ...h.at } });
  }
}
