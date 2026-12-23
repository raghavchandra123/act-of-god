const STEPS = [1, 1.25, 1.5], WINDOW = 45, SLOW = 19, HIDDEN = 250;

export class Pace {
  constructor(screen) { this.steps = STEPS.filter(s => s <= screen); if (!this.steps.length) this.steps = [screen]; this.at = this.steps.length - 1; this.times = []; this.skip = 0; this.failed = 0; this.trying = false; }
  get ratio() { return this.steps[this.at]; }
  frame(ms) {
    if (ms > HIDDEN) return null; this.times.push(ms); if (this.times.length < WINDOW) return null; const mid = this.times.sort((a, b) => a - b)[WINDOW >> 1]; this.times = []; if (mid <= SLOW || this.at === 0) return null;
    if (this.trying) { this.failed++; this.skip = this.failed; this.trying = false; } this.at--; return this.ratio;
  }
  contract() { this.times = []; if (this.at === this.steps.length - 1) return null; if (this.skip > 0) { this.skip--; return null; } this.at++; this.trying = true; return this.ratio; }
}
