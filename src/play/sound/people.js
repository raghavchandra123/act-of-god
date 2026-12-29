import { any } from './synth.js';
import { main, mass, NOISE, person } from './shared.js';

// Occupants are heard in close-up. Keep an activity to a short recognizable
// gesture. Ongoing machinery, water and instruments have their own loops.
export const VERBS = {
  deliver(k, to, t, g) { k.sample(to, t, 'knock', g * 0.41); },
  jiggle(k, to, t, g) { k.sample(to, t, 'creak', g * 0.18, { rate: 1.32, bend: 0.84 }); },
  eat(k, to, t, g) {
    k.hit(to, t, 'ceramic', 0.28 * g, 0.35);
    k.sample(to, t + 0.21, 'scrape', 0.07 * g, { seconds: 0.23, rate: 1.3 });
  },
  drink(k, to, t, g) {
    k.sample(to, t, 'drop', 0.12 * g, { rate: 0.84 });
    k.hit(to, t + any(0.44, 0.73), 'crystal', g * 0.29, 0.23);
  },
  read(k, to, t, g) { k.sample(to, t, 'paper', 0.18 * g, { rate: any(0.92, 1.12) }); },
  light(k, to, t, g) { k.sample(to, t, 'key', g * 0.23); k.flare(to, t + 0.039, 0.32 * g); },
  repair(k, to, t, g) {
    k.sample(to, t, 'ratchet', 0.25 * g, { rate: any(1, 1.15) });
    k.sample(to, t + 1.14, 'steel', 0.1 * g, { rate: 1.42, seconds: 0.18 });
  },
  clean(k, to, t, g) { k.sample(to, t, 'cloth', 0.33 * g, { rate: 0.72 }); },
  open(k, to, t, g) { k.sample(to, t, 'close', 0.16 * g); k.creak(to, t + 0.18, 0.28 * g); },
  sit(k, to, t, g) { k.sample(to, t, 'creak', g * 0.2, { rate: 0.92, seconds: 0.48 }); },
  sleep(k, to, t, g) { k.sample(to, t, 'canvas', g * 0.2); k.breath(to, t + 0.53, 0.32 * g, false, 0.67); },
  bathe(k, to, t, g) { k.splash(to, t, g * 0.4, false, 1.45); },
  wash(k, to, t, g) { k.sample(to, t, 'water', g * 0.27, { attack: 0.12, seconds: 1.2 }); },
  relax(k, to, t, g, e) { if (e.thing?.def.bathes) k.sample(to, t, 'bubble', 0.29 * g, { seconds: 1.3 }); },
  exercise(k, to, t, g, e) {
    if (e.thing?.type === 'barbell') k.hit(to, t, 'steel', g * 0.42, 42);
    else k.sample(to, t, 'steps', g * 0.25, { seconds: 1.35 });
  },
  cook(k, to, t, g) {
    k.sample(to, t, 'sizzle', 0.34 * g, { attack: 0.06, seconds: 1.83 });
    k.hit(to, t + 0.22, 'iron', g * 0.18, 2.1);
  },
  play(k, to, t, g, e) {
    switch (e.thing?.type) {
      case 'billiard_table':
        k.hit(to, t, 'wood', 0.32 * g, 0.4);
        k.hit(to, t + any(0.14, 0.23), 'ceramic', 0.43 * g, 0.16);
        break;
      case 'dartboard': k.hit(to, t + 0.16, 'wood', g * 0.39, 2); break;
      case 'chess_set': k.sample(to, t, 'tap', g * 0.32, { rate: 0.74 }); break;
    }
  },
  answer(k, to, t, g) { k.sample(to, t, 'open', 0.21 * g, { seconds: 0.24, rate: 1.27 }); },
  carry(k, to, t, g, e) { k.hit(to, t, main(e.thing), 0.22 * g, mass(e), 0.5); },
  decorate(k, to, t, g) { NOISE.jingle(k, to, t, 0.26 * g); },
  shave(k, to, t, g) { k.sample(to, t, 'buzz', 0.2 * g, { rate: 1.33, seconds: 1.1 }); },
  spray(k, to, t, g) { k.steam(to, t, 0.37 * g, 0.36, 5600); },
  shine(k, to, t, g) { k.sample(to, t, 'cloth', 0.23 * g, { rate: 1.17, bend: 0.86 }); },
  gamble(k, to, t, g) { k.sample(to, t, 'coins', g * 0.32, { seconds: 0.71 }); },
  consult(k, to, t, g) { k.sample(to, t, 'paper', 0.2 * g, { rate: 0.83 }); },
  fish(k, to, t, g) { k.sample(to, t, 'ratchet', 0.18 * g, { rate: 1.47 }); k.drops(to, t + 0.54, 2, 0.3, g * 0.3); },
  curl(k, to, t, g) { k.sample(to, t, 'skate', 0.25 * g, { seconds: 1.3, bend: 0.71 }); },
  pose(k, to, t, g) { k.sample(to, t + 0.18, 'shutter', 0.37 * g); },
  water(k, to, t, g) { k.drops(to, t, 4, 0.86, g * 0.59); }
};

// A death can coincide with the cause, breaking furniture and witnesses.
// Give each one a short foreground detail without replaying the entire accident.
export const DIES = {
  'allergic reaction'(k, to, t, e, g) { person.gasp(k, to, t, e, g); person.cough(k, to, t + 0.37, e, 0.7 * g); },
  smoke(k, to, t, e, g) { person.cough(k, to, t, e, g); k.breath(to, t + 0.84, 0.41 * g, false, 0.55); },
  overheated(k, to, t, e, g) { k.sample(to, t, 'exhale', 0.44 * g, { rate: 0.77 }); k.thud(to, t + 0.62, 0.61 * g); },
  struck(k, to, t, e, g) { k.hit(to, t, main(e.thing), 0.51 * g, mass(e)); person.oof(k, to, t + 0.04, e, g); },
  poisoned(k, to, t, e, g) { person.groan(k, to, t, e, g); k.sample(to, t + 0.49, 'china', 0.29 * g); },
  stung(k, to, t, e, g) { k.sample(to, t, 'bees', 0.41 * g, { seconds: 1.2, bend: 1.31 }); person.yelp(k, to, t + 0.12, e, g); },
  trampled(k, to, t, e, g) { k.sample(to, t, 'gallop', g * 0.67, { seconds: 1.75 }); k.thud(to, t + 0.16, 0.71 * g); },
  beheaded(k, to, t, e, g) { k.sample(to, t, 'steel', g * 0.48); k.thud(to, t + 0.34, 0.65 * g); },
  fell(k, to, t, e, g) { k.thud(to, t, 0.92 * g, 115); k.sample(to, t + 0.04, 'cloth', g * 0.32); },
  crushed(k, to, t, e, g) { k.thud(to, t, 0.85 * g, 235); k.sample(to, t + 0.016, 'split', 0.39 * g, { rate: 0.71 }); },
  electrocuted(k, to, t, e, g) { k.zap(to, t, 0.8 * g, 0.62); k.thud(to, t + 0.53, g * 0.55); },
  drowned(k, to, t, e, g) { k.sample(to, t, 'bubble', g * 0.54, { rate: 0.78, seconds: 1.91, cutoff: 1150 }); },
  'cracked their head'(k, to, t, e, g) { k.hit(to, t, 'stone', 0.63 * g, 11); k.thud(to, t + 0.05, 0.49 * g); },
  stabbed(k, to, t, e, g) { person.oof(k, to, t, e, g); k.sample(to, t + 0.36, 'canvas', 0.37 * g); },
  burned(k, to, t, e, g) { k.flare(to, t, 0.67 * g); person.scream(k, to, t + 0.09, e, g); },
  scalded(k, to, t, e, g) { person.yelp(k, to, t, e, g); k.steam(to, t, 0.72 * g, 0.88); },
  frozen(k, to, t, e, g) { k.sample(to, t, 'ice', 0.61 * g, { rate: 0.77 }); k.hit(to, t + 0.49, 'snow', 0.65 * g); },
  'caught in the machinery'(k, to, t, e, g) { k.sample(to, t, 'skid', 0.32 * g, { bend: 0.57 }); k.hit(to, t + 0.25, 'iron', 0.7 * g, 77); },
  explosion(k, to, t, e, g) { k.thud(to, t + 0.39, 0.88 * g, 86); },
  suffocated(k, to, t, e, g) { k.sample(to, t, 'inhale', g * 0.53, { rate: 0.76, cutoff: 830 }); },
  choked(k, to, t, e, g) { person.cough(k, to, t, e, 0.8 * g); k.thud(to, t + 0.95, 0.64 * g); },
  'cut their own throat'(k, to, t, e, g) { k.sample(to, t, 'scrape', 0.19 * g, { rate: 1.52 }); person.gasp(k, to, t + 0.12, e, g); },
  baked(k, to, t, e, g) { person.groan(k, to, t, e, 0.63 * g); k.sample(to, t + 0.32, 'sizzle', 0.28 * g, { seconds: 1.8 }); },
  gassed(k, to, t, e, g) { k.sample(to, t, 'hiss', g * 0.27); person.cough(k, to, t + 0.16, e, g); },
  'burned by chemicals'(k, to, t, e, g) { k.sample(to, t, 'sizzle', 0.41 * g, { seconds: 1.36 }); person.scream(k, to, t + 0.13, e, g * 0.71); },
  'put to sleep'(k, to, t, e, g) { k.sample(to, t, 'snore', 0.27 * g, { seconds: 1.85, attack: 0.16 }); }
};
