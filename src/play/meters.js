import { gear, level } from '../sim/upgrades.js';

const KINDS = { still: { of: 'clock', back: 30, least: 0.2 }, focus: { of: 'breath', back: 12, least: 0.25 } };

export class Meters {
  constructor(kit = {}, endless = false) { this.endless = endless; for (const [k, { of }] of Object.entries(KINDS)) { const { most } = gear(of, level({ kit }, of)); this[k] = { most, left: most, spent: false }; } }
  can(k) { return this.endless || !this[k].spent; }
  share(k) { return this[k].left / this[k].most; }
  use(k, dt) { if (this.endless) return true; const m = this[k]; if (m.spent) return false; m.left = Math.max(0, m.left - dt); m.spent = m.left === 0; return !m.spent; }
  rest(k, dt) { const m = this[k]; m.left = Math.min(m.most, m.left + (dt * m.most) / KINDS[k].back); if (this.share(k) >= KINDS[k].least) m.spent = false; }
}
