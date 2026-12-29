import { any } from './synth.js';
import { main, mass, pitch, shaft } from './shared.js';

// Only a hard, exposed surface sends the round singing away. The steel
// deflection is brighter than the one glancing off a stone wall.
function ricochet(k, to, t, g, rate) {
  k.sample(to, t, 'ricochet', 0.48 * g, { rate: rate * any(0.96, 1.03), bend: 0.89 });
}

export const WALL = {
  plaster(k, to, t, g) {
    k.sample(to, t, 'plaster', 0.83 * g, { rate: any(0.91, 1.08) });
    k.sample(to, t + any(0.12, 0.18), 'stone', 0.13 * g, { rate: 1.25, cutoff: 2100, seconds: 0.15 });
  },
  stone(k, to, t, g) {
    k.hit(to, t, 'stone', g, 16);
    ricochet(k, to, t + 0.036, g, 0.96);
    k.sample(to, t + any(0.17, 0.24), 'stone', 0.22 * g, { rate: any(1.51, 1.73) });
  },
  metal(k, to, t, g) {
    k.hit(to, t, 'steel', 0.89 * g, 4);
    ricochet(k, to, t + 0.019, g, 1.26);
  },
  wood(k, to, t, g) {
    k.hit(to, t, 'wood', 1.12 * g, 34);
    k.sample(to, t + 0.006, 'split', 0.48 * g, { rate: any(1.06, 1.2), seconds: 0.33 });
    k.sample(to, t + any(0.12, 0.19), 'wood', 0.16 * g, { rate: 1.75 });
  },
  snow(k, to, t, g) {
    k.hit(to, t, 'snow', g, 13);
    k.sample(to, t + 0.024, 'whoosh', 0.44 * g, { rate: 0.77, cutoff: 3200, attack: 0.04 });
  },
  cloth(k, to, t, g) {
    k.hit(to, t, 'fabric', 1.1 * g, 7);
    k.sample(to, t + 0.007, 'thud', 0.19 * g, { cutoff: 750, seconds: 0.19 });
  },
  ice(k, to, t, g) {
    k.iceCrack(to, t, 0.91 * g, 1);
    k.sample(to, t + 0.1, 'scatter', 0.3 * g, { offset: 0.18, rate: any(0.69, 0.79), cutoff: 5900 });
  },
  glass(k, to, t, g) {
    k.shatter(to, t, 'glass', 0.28, 0.78 * g);
  }
};

// Curiosity is a turn of the shoulders. Wary guests back off a step.
// A frightened guest draws a sharp breath and jerks away.
const cadence = e => (pitch(e.who) / 155) ** 0.25 * any(0.96, 1.04);
export const LURED = {
  curious(k, to, t, e, g) {
    k.sample(to, t, 'inhale', 0.23 * g, { seconds: 0.36, attack: 0.034, rate: cadence(e), bend: 1.08 });
    k.sample(to, t + 0.11, 'cloth', 0.29 * g, { offset: 0.22, seconds: 0.3, rate: any(0.99, 1.1) });
  },
  wary(k, to, t, e, g) {
    k.sample(to, t, 'exhale', 0.21 * g, { seconds: 0.29, attack: 0.026, rate: cadence(e), bend: 0.91 });
    k.sample(to, t + any(0.25, 0.39), 'step', 0.47 * g, { rate: any(0.84, 0.99) });
  },
  afraid(k, to, t, e, g) {
    k.sample(to, t, 'gasp', 0.5 * g, { offset: 0.056, rate: cadence(e) * 1.08 });
    k.sample(to, t + 0.052, 'cloth', 0.42 * g, { offset: 0.09, rate: any(1.24, 1.39) });
  }
};
export function alarmed(k, to, t, e, g) {
  k.sample(to, t, 'gasp', 0.45 * g, { offset: 0.034, rate: cadence(e), bend: 0.93 });
  k.sample(to, t + 0.092, 'thud', 0.52 * g, { rate: 0.67, cutoff: 640, bend: 0.8 });
}

export function held(k, to, t, e, g) {
  const material = e.by?.thing ? main(e.by.thing) : shaft(e.thing, 'support') ?? main(e.thing);
  const duration = any(0.79, 1.03);
  k.sample(to, t, 'creak', 0.62 * g, { offset: 0.16, seconds: duration, rate: 0.95 / duration, bend: 0.56 });
  if (material === 'steel' || material === 'iron')
    k.sample(to, t + 0.022, 'chain', 0.3 * g, { offset: 0.11, rate: 0.75, seconds: duration });
  k.hit(to, t + duration, material, 0.48 * g, 3 * mass(e));
}

export function missedBy(k, to, t, e, g) {
  const close = 1 / (1 + Math.max(0, e.distance ?? 0) * 0.32);
  k.sample(to, t, 'whoosh', 0.75 * close * g, { rate: any(0.78, 0.87), bend: 0.68 });
  k.sample(to, t + 0.19, 'thud', 0.36 * close * g, { rate: 0.82, cutoff: 740 });
  if (e.who) k.breath(to, t + any(0.52, 0.68), 0.31 * g, false, 0.54);
}
