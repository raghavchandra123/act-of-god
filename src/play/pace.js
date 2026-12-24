const STEPS = [1, 1.25, 1.5], SPAN = 2000, LATE = 20, MANY = 0.1, FEW = 0.02, CALM = 20000, HIDDEN = 250;

export class Pace {
  constructor(screen) { this.steps = STEPS.filter(s => s <= screen); if (!this.steps.length) this.steps = [screen]; this.at = this.steps.length - 1; this.skip = 0; this.failed = 0; this.trying = false; this.calm = 0; this.need = CALM; this.clear(); }
  get ratio() { return this.steps[this.at]; }
  get top() { return this.at === this.steps.length - 1; }
  clear() { this.time = this.count = this.late = 0; }
  move(by) { this.at += by; this.trying = by > 0; this.calm = 0; this.clear(); return this.ratio; }
  frame(ms) {
    if (ms > HIDDEN) return null; this.time += ms; this.count++; if (ms > LATE) this.late++; if (this.time < SPAN) return null; const share = this.late / this.count, time = this.time; this.clear();
    if (share > MANY) { this.calm = 0; if (this.at === 0) return null; if (this.trying) { this.failed++; this.skip = this.failed; this.need = CALM * 3 ** this.failed; } return this.move(-1); }
    this.calm = share > FEW ? 0 : this.calm + time; if (this.calm < this.need) return null; this.calm = 0; this.trying = false; return this.top ? null : this.move(1);
  }
  contract() { this.clear(); if (this.top) return null; if (this.skip > 0) { this.skip--; return null; } return this.move(1); }
}
