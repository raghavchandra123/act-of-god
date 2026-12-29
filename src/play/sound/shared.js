import { MATERIALS } from '../../sim/materials.js';
import { isWoman } from '../../sim/names.js';
import { any } from './synth.js';

export const mass = e => e.thing?.def?.mass ?? 12;
export const parts = thing => Object.values(thing?.parts ?? {});
export const main = thing => {
  const all = thing?.def?.parts ?? [];
  return (all.find(p => p.role === 'body') ?? all[0])?.material ?? 'stone';
};
export const part = e => e.thing?.parts?.[e.part]?.material ?? main(e.thing);
export const shaft = (thing, role) => parts(thing).find(p => p.role === role)?.material;
export const brittle = material => !!MATERIALS[material]?.shards;
export const second = thing => {
  const body = main(thing);
  let loudest;
  for (const { material } of parts(thing)) {
    if (material !== body && (MATERIALS[material]?.loud ?? -1) > (MATERIALS[loudest]?.loud ?? -1)) loudest = material;
  }
  return loudest;
};
export const runny = f => ['oil', 'cheese', 'mud', 'cream', 'lather', 'polish', 'beeswax'].includes(f);
export const dusty = f => f === 'flour' || f === 'powder';

// Keep the same character recognisable across different performances.
// The sampler only moves each recorded voice by a few semitones.
export function pitch(who) {
  const name = who?.name ?? '';
  if (!name) return 155;
  let variation = 0;
  for (const c of name) variation = (variation * 17 + c.codePointAt(0)) % 23;
  return (isWoman(name) ? 193 : 126) + variation - 11;
}
const delivery = who => (pitch(who) / 155) ** 0.39 * any(0.97, 1.03);

export const NOISE = {
  chime(k, to, t, g) {
    k.sample(to, t, 'wood', 0.13 * g, { rate: 1.37, seconds: 0.08 });
    k.sample(to, t + 0.046, 'bell', 0.57 * g, { rate: 0.64, cutoff: 4700 });
  },
  'crash of keys': (k, to, t, g) => {
    // Stack three attacks from the piano recording under the falling lid.
    // Let a loose string ring after the keys fall silent.
    k.hit(to, t, 'wood', 0.5 * g, 300);
    for (const [offset, rate, seconds] of [[3.72, 0.72, 0.61], [10.41, 1, 0.46], [22.39, 1.17, 0.32]]) {
      k.sample(to, t + any(0, 0.032), 'piano', 0.47 * g, { offset, rate: rate * any(0.98, 1.02), seconds });
    }
    k.pluck(to, t + 0.04, 112, 0.48 * g, 1.2);
  },
  twang(k, to, t, g) {
    k.sample(to, t, 'cable', 0.64 * g, { rate: any(0.63, 0.76), bend: 0.75 });
    k.sample(to, t + 0.012, 'wood', 0.21 * g, { rate: 0.78, cutoff: 1700 });
  },
  ding(k, to, t, g) {
    k.sample(to, t, 'bell', 0.68 * g, { rate: any(1.08, 1.14) });
  },
  ring(k, to, t, g) {
    k.sample(to, t, 'phone', 0.59 * g, { rate: any(0.98, 1.02) });
  },
  clang(k, to, t, g) {
    k.sample(to, t, 'steel', 0.82 * g, { rate: any(0.79, 0.87) });
    k.sample(to, t + 0.083, 'scrape', 0.24 * g, { offset: 0.055, rate: 1.28, seconds: 0.24 });
  },
  clatter(k, to, t, g) {
    k.sample(to, t, 'steel', 0.76 * g, { rate: any(1.08, 1.16) });
    k.sample(to, t + 0.056, 'chain', 0.57 * g, { offset: 0.15, rate: 1.26 });
    k.sample(to, t + any(0.17, 0.23), 'steel', 0.33 * g, { rate: any(0.65, 0.77) });
  },
  jingle(k, to, t, g) {
    k.sample(to, t, 'chain', 0.49 * g, { offset: 0.15, rate: any(1.39, 1.52) });
    k.sample(to, t + 0.052, 'brass', 0.32 * g, { rate: 1.24 });
    k.sample(to, t + 0.26, 'bell', 0.16 * g, { rate: 1.6, seconds: 0.45 });
  },
  gong(k, to, t, g) {
    k.sample(to, t, 'gong', 0.78 * g, { rate: any(0.94, 1.03) });
  },
  alarm(k, to, t, g) {
    k.sample(to, t, 'alarm', 0.61 * g, { attack: 0.008, seconds: 0.88 });
  }
};

// The outdoor recordings contain several distinct calls. Start just before
// each attack so a short bark or caw still lands on the animal's reaction.
function calls(k, to, t, name, gain, rate, takes) {
  for (const [delay, offset, seconds] of takes) {
    k.sample(to, t + delay, name, gain, { offset, seconds, rate: rate * any(0.96, 1.04), attack: 0.009 });
  }
}

export const ANIMAL = {
  horses: (k, to, t, g) => k.sample(to, t, 'gallop', 0.67 * g, { offset: 1.18, seconds: 2.25, rate: any(0.94, 1.02), attack: 0.03 }),
  dog: (k, to, t, g) => calls(k, to, t, 'bark', 0.63 * g, 1, [[0, 0.16, 0.28], [0.32, 1.05, 0.31], [0.85, 2.92, 0.35]]),
  crows: (k, to, t, g) => calls(k, to, t, 'caw', 0.44 * g, 1, [[0, 0.45, 0.31], [0.45, 1.35, 0.32], [0.88, 2.24, 0.32]]),
  bees: (k, to, t, g) => k.sample(to, t, 'bees', 0.47 * g, { offset: 0.32, seconds: 1.7, attack: 0.23, rate: 0.95, bend: 1.16 }),
  eel(k, to, t, g) {
    k.splash(to, t, 0.56 * g, false, 0.67);
    k.sample(to, t + 0.26, 'water', 0.36 * g, { offset: any(0.5, 2), attack: 0.06, seconds: 0.78 });
  }
};

export const FRIGHT = {
  dog: (k, to, t, g) => calls(k, to, t, 'bark', 0.69 * g, 1.16, [[0, 2.03, 0.21], [0.24, 0.16, 0.2], [0.45, 1.05, 0.25]]),
  horses: (k, to, t, g) => k.sample(to, t, 'gallop', 0.79 * g, { offset: 1.75, seconds: 1.35, rate: 1.06, bend: 1.18, attack: 0.018 }),
  crows: (k, to, t, g) => {
    calls(k, to, t, 'caw', 0.53 * g, 1.11, [[0.05, 3.17, 0.25], [0.3, 2.24, 0.28]]);
    for (let i = 0; i < 5; i++) k.sample(to, t + i * 0.11, 'cloth', (0.24 - 0.04 * i) * g, { offset: any(0.21, 0.31), seconds: 0.12, rate: any(1.2, 1.5), attack: 0.025 });
  },
  bees: (k, to, t, g) => k.sample(to, t, 'bees', 0.55 * g, { offset: 1.71, seconds: 0.82, attack: 0.07, rate: 1.04, bend: 1.36 }),
  eel(k, to, t, g) {
    k.sample(to, t, 'splash', 0.79 * g, { rate: 1.16, seconds: 0.46 });
    k.sample(to, t + 0.22, 'splash', 0.46 * g, { offset: 0.12, rate: 0.81, seconds: 0.67 });
  }
};

// The grunt and gasp recordings both have a short lead-in. Trim to the
// attack on contact, and keep the preparation on a slower reaction.
export const person = {
  scream(k, to, t, e, g) {
    k.sample(to, t, 'fallCry', 0.3 * g, {
      rate: delivery(e.who), seconds: any(0.54, 0.88), attack: 0.028, bend: 0.94
    });
  },
  yelp(k, to, t, e, g) {
    k.sample(to, t, 'gasp', 0.44 * g, { rate: delivery(e.who) * 1.14, offset: 0.063, seconds: 0.24 });
  },
  gasp(k, to, t, e, g) {
    k.sample(to, t, 'gasp', 0.4 * g, { rate: delivery(e.who), offset: 0.023 });
  },
  oof(k, to, t, e, g) {
    k.sample(to, t, 'grunt', 0.34 * g, { rate: delivery(e.who), offset: 0.091, seconds: 0.31 });
  },
  groan(k, to, t, e, g) {
    const rate = delivery(e.who);
    k.sample(to, t, 'grunt', 0.33 * g, { rate: 0.82 * rate, bend: 0.84, cutoff: 3300 });
    k.sample(to, t + 0.31, 'exhale', 0.13 * g, { rate, seconds: 0.52, attack: 0.086 });
  },
  cough(k, to, t, e, g) {
    k.sample(to, t, 'cough', 0.47 * g, { rate: delivery(e.who) });
  },
  row(k, to, t, e, g) {
    // Overlap the interruption with the first speaker, then let it die out.
    k.sample(to, t, 'talk', 0.59 * g, { offset: any(0.14, 1.96), seconds: 1.22, rate: delivery(e.who), attack: 0.072 });
    k.sample(to, t + any(0.78, 0.94), 'talk', 0.63 * g, { offset: any(3.48, 4.43), seconds: 1.18, rate: delivery(e.with), attack: 0.044 });
  }
};

// Objects fall from roughly hand height. Let the material determine how
// quickly contacts die out after the first hit.
const land = Math.sqrt(2 * 0.96 / 9.81);
function rebound(material, kg, restitution, gain = 1, contacts = 3) {
  return (k, to, t, g) => {
    let at = t + land, flight = 2 * land * restitution;
    for (let i = 0; i < contacts; i++) {
      k.hit(to, at, material, gain * g * (0.27 + restitution) ** i, kg, 0.86 ** i);
      at += flight;
      flight *= restitution;
    }
  };
}

const pole = rebound('steel', 0.32, 0.15, 0.68);
export const SLIPS = {
  glass(k, to, t, g) {
    k.shatter(to, t + land, 'crystal', 0.33, 0.75 * g);
    k.sample(to, t + land + 0.055, 'splash', 0.27 * g, { rate: 1.36, seconds: 0.32 });
  },
  plate(k, to, t, g) {
    k.sample(to, t + land, 'china', 0.81 * g, { rate: any(0.9, 1.07) });
    k.hit(to, t + land + 0.19, 'ceramic', 0.29 * g, 0.13);
  },
  bauble(k, to, t, g) {
    k.shatter(to, t + land, 'glass', 0.08, 0.46 * g);
    k.sample(to, t + land + 0.09, 'brass', 0.16 * g, { rate: 1.76 });
  },
  book(k, to, t, g) {
    k.sample(to, t + 0.064, 'paper', 0.46 * g, { offset: 0.19, rate: 1.25 });
    k.hit(to, t + land, 'leather', 1.15 * g, 1.3);
    k.sample(to, t + land + 0.011, 'wood', 0.32 * g, { rate: 0.78, cutoff: 1600 });
  },
  cloth(k, to, t, g) {
    k.sample(to, t + 0.15, 'cloth', 0.57 * g, { rate: 0.86, attack: 0.08 });
    k.hit(to, t + land + 0.16, 'fabric', 0.43 * g, 0.25);
  },
  canape(k, to, t, g) {
    k.hit(to, t + land, 'food', 0.85 * g, 0.08);
    k.sample(to, t + land + 0.012, 'tap', 0.11 * g, { rate: 0.65, cutoff: 850 });
  },
  stool(k, to, t, g) {
    k.hit(to, t + 0.29, 'wood', 0.77 * g, 8);
    k.thud(to, t + 0.32, 0.33 * g, 21);
    k.sample(to, t + 0.52, 'wood', 0.44 * g, { rate: any(0.96, 1.09) });
  },
  bow: rebound('wood', 0.06, 0.19, 0.54),
  violin(k, to, t, g) {
    k.hit(to, t + land, 'wood', 0.84 * g, 1.4);
    k.sample(to, t + land + 0.021, 'cable', 0.36 * g, { rate: 1.54, bend: 0.91 });
    k.hit(to, t + land + 0.14, 'wood', 0.31 * g, 0.64);
  },
  cigar: rebound('wax', 0.035, 0.097, 0.68, 2),
  cigarette(k, to, t, g) {
    k.sample(to, t + land + 0.05, 'paper', 0.25 * g, { offset: 0.281, rate: 1.57, seconds: 0.13 });
    k.sample(to, t + land + 0.19, 'flame', 0.079 * g, { offset: 0.24, seconds: 0.21 });
  },
  lighter: rebound('brass', 0.068, 0.14, 0.8),
  handset(k, to, t, g) {
    k.sample(to, t + 0.21, 'cable', 0.29 * g, { rate: 0.88, seconds: 0.35 });
    k.hit(to, t + 0.38, 'plastic', 0.87 * g, 0.39);
    k.hit(to, t + 0.49, 'plastic', 0.47 * g, 0.22);
  },
  cue: rebound('wood', 0.46, 0.23, 0.81, 4),
  can(k, to, t, g) {
    k.hit(to, t + land, 'steel', 0.72 * g, 1.9);
    k.sample(to, t + land + 0.029, 'splash', 0.46 * g, { rate: 0.91, seconds: 0.64, cutoff: 2900 });
  },
  spanner: rebound('steel', 0.58, 0.17, 0.86),
  ladle(k, to, t, g) {
    k.sample(to, t + land, 'steel', 0.48 * g, { rate: 1.36 });
    k.sample(to, t + land + 0.057, 'brass', 0.23 * g, { rate: 1.13 });
  },
  pistol(k, to, t, g) {
    k.hit(to, t + land, 'steel', 0.77 * g, 1.14);
    k.sample(to, t + land + 0.027, 'close', 0.26 * g, { rate: 1.07, offset: 0.177, seconds: 0.14 });
    k.hit(to, t + land + 0.121, 'wood', 0.33 * g, 1.2);
  },
  pole,
  pole2: pole,
  load(k, to, t, g) {
    k.thud(to, t + land, 0.71 * g, 33);
    k.sample(to, t + land + 0.036, 'crash', 0.4 * g, { rate: any(0.96, 1.18) });
  },
  razor: rebound('steel', 0.074, 0.13, 0.49),
  spraycan(k, to, t, g) {
    k.hit(to, t + land, 'steel', 0.65 * g, 0.3);
    k.sample(to, t + land + 0.058, 'ratchet', 0.28 * g, { offset: 0.17, rate: 1.32, bend: 0.55 });
  },
  knife(k, to, t, g) {
    k.hit(to, t + land, 'steel', 0.56 * g, 0.32);
    k.hit(to, t + land + 0.051, 'wood', 0.47 * g, 0.23);
    k.sample(to, t + land + 0.13, 'scrape', 0.19 * g, { rate: 1.29, seconds: 0.24 });
  },
  sword(k, to, t, g) {
    k.hit(to, t + land, 'steel', 0.74 * g, 3.8);
    k.sample(to, t + land + 0.044, 'scrape', 0.4 * g, { rate: 0.81, bend: 0.77 });
    k.sample(to, t + land + 0.17, 'steel', 0.28 * g, { rate: 1.15 });
  },
  bottle(k, to, t, g) {
    k.hit(to, t + land, 'glass', 0.78 * g, 1.6);
    k.sample(to, t + land + 0.022, 'thud', 0.19 * g, { rate: 1.24 });
    k.hit(to, t + land + 0.135, 'glass', 0.33 * g, 1.6);
    k.sample(to, t + land + 0.21, 'bubble', 0.29 * g, { offset: any(1, 3), attack: 0.034, seconds: 0.82 });
  }
};

export function avalanche(k, to, t, g) {
  // The distant low rumble arrives before the powder front. Let the
  // loose ice overtake it, then leave just the soft hiss of displaced air.
  k.sample(to, t, 'boom', 0.46 * g, { offset: 0.19, rate: 0.58, attack: 0.92, cutoff: 340 });
  k.sample(to, t + 0.54, 'wind', 0.69 * g, { rate: 0.84, seconds: 5.25, attack: 1.25, bend: 0.83 });
  k.sample(to, t + 1.1, 'ice', 0.38 * g, { rate: 0.58 });
  k.sample(to, t + 1.86, 'crash', 0.31 * g, { rate: 0.71, cutoff: 1100 });
  k.sample(to, t + 2.23, 'snow', 0.32 * g, { rate: 0.62, attack: 0.1 });
}

export function wires(k, to, t, g, len) {
  k.zap(to, t, g, len);
}

export function breaks(k, to, t, e, g) {
  const material = part(e), kg = mass(e);
  if (brittle(material)) return k.shatter(to, t, material, Math.min(2, 0.5 + kg / 90), g);
  if (material === 'wood') {
    k.sample(to, t, 'split', 0.65 * g, { rate: any(0.9, 1.13) });
    k.hit(to, t + 0.039, material, 0.56 * g, kg);
  } else {
    if (['fabric', 'paper', 'fur'].includes(material)) k.rip(to, t, 0.78 * g);
    k.hit(to, t, material, g, kg);
  }
}

export function pours(k, to, t, fluid, g, size = 1) {
  if (dusty(fluid)) {
    k.sample(to, t, 'snow', 0.35 * g, { rate: 0.82, cutoff: 2400, attack: 0.024 });
    k.sample(to, t + 0.11, 'whoosh', 0.29 * g, { rate: 0.67, attack: 0.09 });
  } else if (fluid === 'gas') {
    k.sample(to, t, 'steam', 0.55 * g, { rate: 1.19, seconds: 1.12, bend: 0.82 });
  } else k.splash(to, t, g, runny(fluid), size);
}

export const gone = { gas: 5800, smoke: 2600, steam: 3600, powder: 2200, fumes: 3100 };
