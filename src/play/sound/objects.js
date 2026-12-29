import { any, play } from './synth.js';
import { mass, main, part } from './shared.js';
import { slipsOut } from './perils.js';

function contact(k, to, t, e, g) {
  k.hit(to, t, main(e.thing), g, mass(e));
}

function animal(e) {
  return e.thing?.type === 'mountain_goat' ? 'goat' : 'eagle';
}
export const STILL = [['appears', 'something new comes into view'], ['gathers', 'a guest strolls over to look'], ['dusted', 'powder settling, heard once from the tin'], ['naked_flame', 'a cause for others, not a happening'], ['slinks_off', 'they go quietly on purpose'], ['summoned', 'the gong has already called'], ['tainted', 'crumbs or pollen settling on the next dish'], ['chilled', 'water growing cold']];

export const OBJECTS = {
  // The animal, the nearby ground, and anything it disturbed.
  riled(k, to, t, e, g) {
    play(k, to, t, g, ['snow', 0.38], ['goat', 0.4, any(0.04, 0.1)], ['bell', 0.11, 0.22, { seconds: 0.41 }]);
  },
  shies(k, to, t, e, g) {
    const call = animal(e);
    play(k, to, t, g, [call, 0.39, 0, { seconds: 0.74 }], [call === 'goat' ? 'gallop' : 'canvas', 0.32, 0.08, { seconds: 0.62 }]);
  },
  singed(k, to, t, e, g) {
    play(k, to, t, g, ['sizzle', 0.25, 0, { seconds: 0.48 }], [animal(e), 0.42, 0.14]);
  },
  butts(k, to, t, e, g) {
    play(k, to, t, g, ['knock', 0.48, 0, { seconds: 0.17 }], ['thud', 0.79, 0.013], ['grunt', 0.41, 0.065], ['skid', 0.28, 0.18, { offset: 0.85, seconds: 0.42 }]);
  },
  chews(k, to, t, e, g) {
    play(k, to, t, g, ['paper', 0.38, 0, { offset: 0.29, seconds: 0.26 }], ['cloth', 0.16, 0.22, { seconds: 0.4 }], ['paper', 0.18, 0.59, { offset: 0.39 }]);
  },
  roused(k, to, t, e, g) {
    play(k, to, t, g, ['cable', 0.25], ['canvas', 0.48, 0.045], ['eagle', 0.35, 0.29]);
  },
  mobs(k, to, t, e, g) {
    play(k, to, t, g, ['whoosh', 0.49], ['eagle', 0.39, 0.035], ['cloth', 0.46, 0.16], ['gasp', 0.34, 0.37]);
  },
  snatches(k, to, t, e, g) {
    contact(k, to, t, e, 0.43 * g);
    play(k, to, t, g, ['cloth', 0.31, 0.02], ['whoosh', 0.33, 0.11]);
  },
  lets_go(k, to, t, e, g) {
    play(k, to, t, g, ['tap', 0.16], ['cloth', 0.25, 0.05, { seconds: 0.24 }], ['wind', 0.26, 0.1, { attack: 0.08, seconds: 0.52 }]);
  },
  squawks(k, to, t, e, g) {
    play(k, to, t, g, ['parrot2', 0.47], ['canvas', 0.25, 0.09, { seconds: 0.39 }]);
  },

  // A touch hole has a fuse. The clay trap has a spring and a latch.
  primed(k, to, t, e, g) {
    if (e.thing?.type === 'signal_cannon') {
      play(k, to, t, g, ['flame', 0.36], ['sizzle', 0.27, 0.08, { seconds: 1 }]);
    } else play(k, to, t, g, ['ratchet', 0.41, 0, { seconds: 0.23 }], ['close', 0.31, 0.2]);
  },
  gun_fires(k, to, t, e, g) {
    if (e.thing?.type === 'signal_cannon' || mass(e) > 200) {
      play(k, to, t, g, ['boom', 0.82], ['wood', 0.49, 0.12], ['chain', 0.32, 0.26]);
    } else play(k, to, t, g, ['rifle2', 0.74], ['valley', 0.49, 0.009], ['open', 0.32, 0.43]);
  },
  pull(k, to, t, e, g) {
    play(k, to, t, g, ['grunt', 0.37], ['cable', 0.53, 0.27], ['whoosh', 0.5, 0.295]);
  },
  clay_hit(k, to, t, e, g) {
    play(k, to, t, g, ['rifle1', 0.62], ['valley', 0.29, 0.016], ['ceramic', 0.54, 0.17, { seconds: 0.66 }]);
  },
  wild_shot(k, to, t, e, g) {
    play(k, to, t, g, ['rifle2', 0.68], ['valley', 0.41, 0.019], ['ricochet', 0.44, 0.135]);
  },
  toot(k, to, t, e, g) {
    play(k, to, t, g, ['inhale', 0.14, 0, { seconds: 0.23 }], ['horn', 0.48, 0.18]);
  },
  honk(k, to, t, e, g) {
    play(k, to, t, g, ['horn', 0.73, 0, { seconds: 0.71 }], ['exhale', 0.35, 0.49], ['wood', 0.24, 0.77]);
  },
  cuckoo(k, to, t, e, g) {
    play(k, to, t, g, ['tap', 0.23], ['cuckoo', 0.55, 0.037, { seconds: 1.17 }], ['key', 0.16, 1.19]);
  },
  struck_thirteen(k, to, t, e, g) {
    play(k, to, t, g, ['ratchet', 0.62], ['brass', 0.36, 0.64], ['bell', 0.44, 0.77]);
  },

  // Let the load, frame and loose fasteners land separately.
  cast_off(k, to, t, e, g) {
    play(k, to, t, g, ['cable', 0.56], ['canvas', 0.44, 0.08], ['cloth', 0.24, 0.36]);
  },
  runs_out(k, to, t, e, g) {
    play(k, to, t, g, ['ratchet', 0.68], ['chain', 0.49, 0.13], ['steel', 0.3, 0.97]);
  },
  boom_swings(k, to, t, e, g) {
    play(k, to, t, g, ['canvas', 0.46], ['whoosh', 0.53, 0.09], ['wood', 0.71, 0.38], ['cable', 0.26, 0.4]);
  },
  wreck(k, to, t, e, g) {
    contact(k, to, t, e, 0.68 * g);
    play(k, to, t, g, ['crash', 0.84, 0.016], ['split', 0.43, 0.125], ['scatter', 0.29, any(0.22, 0.36)]);
  },
  crumples(k, to, t, e, g) {
    const stock = main(e.thing);
    play(k, to, t, g, ['thud', 0.66], [stock === 'wood' ? 'split' : 'scrape', 0.61, 0.023], ['creak', 0.35, 0.17]);
    k.hit(to, t + 0.24, stock, 0.35 * g, mass(e));
  },
  slips_out: slipsOut,
  stranded(k, to, t, e, g) {
    play(k, to, t, g, ['cable', 0.51], ['creak', 0.36, 0.18], ['gasp', 0.38, 0.63]);
  },
  slams(k, to, t, e, g) {
    play(k, to, t, g, ['steel', 0.72], ['thud', 0.73, 0.022], ['cable', 0.55, 0.067]);
    if (e.who) k.sample(to, t + 0.091, 'grunt', 0.39 * g);
  },
  ladder_down(k, to, t, e, g) {
    play(k, to, t, g, ['steel', 0.74], ['chain', 0.61, 0.035], ['stone', 0.43, 0.065], ['steel', 0.23, 0.24, { seconds: 0.28 }]);
  },
  burns_out(k, to, t, e, g) {
    play(k, to, t, g, ['flame', 0.36, 0, { seconds: 0.55 }], ['hiss', 0.25, 0.14, { cutoff: 1900 }]);
  },
  lands(k, to, t, e, g) {
    play(k, to, t, g, ['thud', 0.8], ['snow', 0.38, 0.034], ['creak', 0.42, 0.11], ['canvas', 0.54, 0.36]);
  },
  sets_off(k, to, t, e, g) {
    play(k, to, t, g, ['close', 0.35], ['motor', 0.58, 0.08, { attack: 0.21, seconds: 1.35 }], ['chain', 0.38, 0.27]);
  },
  track_off(k, to, t, e, g) {
    play(k, to, t, g, ['chain', 0.69], ['skid', 0.63, 0.104], ['thud', 0.62, 0.51]);
  },
  rooted(k, to, t, e, g) {
    play(k, to, t, g, ['step', 0.43], ['gasp', 0.54, 0.082], ['inhale', 0.34, 0.84]);
  },
  sheds(k, to, t, e, g) {
    play(k, to, t, g, ['split', 0.58], ['wood', 0.69, 0.08], ['crash', 0.73, 0.16, { cutoff: 2400 }],
      ['thud', 0.47, 0.46], ['wood', 0.37, 0.74], ['snow', 0.24, 1.02]);
  },
  sent_off(k, to, t, e, g) {
    contact(k, to, t, e, 0.49 * g);
    play(k, to, t, g, ['skid', 0.53, 0.03], ['snow', 0.32, 0.51]);
  },
  swept(k, to, t, e, g) {
    play(k, to, t, g, ['skid', 0.43, 0, { offset: 1, seconds: 0.68 }], ['grunt', 0.53, 0.033], ['cloth', 0.37, 0.12], ['thud', 0.57, 0.39]);
  },
  goes_under(k, to, t, e, g) {
    play(k, to, t, g, ['ice', 0.78], ['splash', 0.9, 0.19], ['bubble', 0.48, 0.56, { seconds: 1.53 }], ['drip', 0.32, 1.08, { seconds: 1.23 }]);
  },
  camera_flash(k, to, t, e, g) {
    play(k, to, t, g, ['shutter', 0.81], ['flame', 0.21, 0.011, { seconds: 0.15 }]);
  },
  flares_up(k, to, t, e, g) {
    play(k, to, t, g, ['whoosh', 0.5], ['flame', 0.52, 0.027], ['fire', 0.33, 0.26, { attack: 0.23, seconds: 1.52 }]);
  },
  flue_gone(k, to, t, e, g) {
    play(k, to, t, g, ['scrape', 0.45], ['steel', 0.71, 0.16], ['stone', 0.41, 0.31], ['brass', 0.31, 0.47]);
  },
  coughs(k, to, t, e, g) {
    play(k, to, t, g, ['cough', 0.68], ['exhale', 0.23, 1.13]);
  },
  staggers(k, to, t, e, g) {
    play(k, to, t, g, ['steps', 0.52, 0, { seconds: 0.65 }], ['skid', 0.33, 0.31, { offset: 1.15, seconds: 0.28 }], ['grunt', 0.43, 0.39]);
  },
  falls_in(k, to, t, e, g) {
    play(k, to, t, g, ['thud', 0.72], ['wood', 0.38, 0.013], ['flame', 0.42, 0.086], ['fallCry', 0.43, 0.14, { seconds: 0.8 }]);
  },

  // Service rooms and baths.
  blocked(k, to, t, e, g) {
    play(k, to, t, g, ['drop', 0.38], ['bubble', 0.45, 0.015, { seconds: 0.47, cutoff: 1800 }]);
  },
  dusts(k, to, t, e, g) {
    play(k, to, t, g, ['tap', 0.33], ['paper', 0.37, 0.025], ['blow', 0.19, 0.1, { seconds: 0.62 }]);
  },
  cracked(k, to, t, e, g) {
    k.hit(to, t, part(e), 0.34 * g, 0.7);
    play(k, to, t, g, ['split', 0.31, 0.009, { seconds: 0.18 }], ['shard', 0.21, 0.136]);
  },
  springs(k, to, t, e, g) {
    play(k, to, t, g, ['cable', 0.53], ['ratchet', 0.34, 0.023, { seconds: 0.23 }]);
    contact(k, to, t + 0.22, e, 0.66 * g);
  },
  unbalanced(k, to, t, e, g) {
    play(k, to, t, g, ['chain', 0.37], ['creak', 0.49, 0.072], ['wood', 0.37, 0.59]);
  },
  wafts(k, to, t, e, g) {
    play(k, to, t, g, ['blow', 0.31, 0, { seconds: 0.94, attack: 0.21 }], ['inhale', 0.21, 0.36]);
  },
  misdosed(k, to, t, e, g) {
    play(k, to, t, g, ['key', 0.25], ['china', 0.28, 0.04, { seconds: 0.23 }], ['drop', 0.38, 0.37]);
  },
  rings(k, to, t, e, g) {
    play(k, to, t, g, ['brass', 0.27, 0, { seconds: 0.14 }], ['bell', 0.65, 0.044]);
  },
  slams_down(k, to, t, e, g) {
    play(k, to, t, g, ['door', 0.48], ['thud', 0.71, 0.022], ['cable', 0.26, 0.06], ['cloth', 0.37, 0.12]);
  },
  drenched(k, to, t, e, g) {
    play(k, to, t, g, ['splash', 0.47, 0, { seconds: 0.49 }], ['gasp', 0.43, 0.1], ['drip', 0.28, 0.22, { seconds: 0.95 }]);
  },
  goes_off(k, to, t, e, g) {
    if (e.thing?.def?.fails === 'bursts') k.sample(to, t, 'split', 0.63 * g);
    play(k, to, t, g, ['steam', 0.62], ['water', 0.35, 0.135, { seconds: 1.1 }]);
  },
  delivers(k, to, t, e, g) {
    play(k, to, t, g, ['cloth', 0.21, 0, { seconds: 0.25 }], ['wood', 0.22, 0.14]);
    contact(k, to, t + 0.145, e, 0.47 * g);
  },
  fumbles(k, to, t, e, g) {
    play(k, to, t, g, ['cloth', 0.33], ['gasp', 0.35, 0.11]);
    const land = t + any(0.31, 0.46);
    contact(k, to, land, e, 0.78 * g);
    contact(k, to, land + 0.126, e, 0.23 * g);
  },
  choking(k, to, t, e, g) {
    play(k, to, t, g, ['gasp', 0.41, 0, { seconds: 0.32 }], ['cough', 0.58, 0.27], ['inhale', 0.3, 1.29, { seconds: 0.48 }]);
  },
  saved(k, to, t, e, g) {
    play(k, to, t, g, ['thud', 0.48], ['cloth', 0.31, 0.02], ['inhale', 0.54, 0.23], ['exhale', 0.39, 1.13]);
  },
  flinches(k, to, t, e, g) {
    play(k, to, t, g, ['scrape', 0.24, 0, { offset: 0.13, seconds: 0.11 }], ['gasp', 0.54, 0.031], ['step', 0.33, 0.26]);
  },
  mixed_up(k, to, t, e, g) {
    play(k, to, t, g, ['tap', 0.24], ['paper', 0.3, 0.04, { seconds: 0.37 }], ['grunt', 0.24, 0.29]);
  },
  missed_step(k, to, t, e, g) {
    play(k, to, t, g, ['split', 0.57], ['gasp', 0.45, 0.092], ['thud', 0.54, 0.28], ['splash', 0.67, 0.31]);
  },
  cold_stolen(k, to, t, e, g) {
    play(k, to, t, g, ['knock', 0.31, 0, { cutoff: 1400 }], ['water', 0.48, 0.088, { seconds: 0.92 }]);
  },
  overflows(k, to, t, e, g) {
    play(k, to, t, g, ['water', 0.64, 0, { attack: 0.24, seconds: 2.13 }], ['drip', 0.47, 0.29, { seconds: 1.27 }]);
  },
  leaps_out(k, to, t, e, g) {
    play(k, to, t, g, ['splash', 0.81], ['gasp', 0.48, 0.047], ['step', 0.47, 0.52], ['skid', 0.29, 0.67, { offset: 1.21, seconds: 0.26 }]);
  },
  too_hot(k, to, t, e, g) {
    play(k, to, t, g, ['steam', 0.51, 0, { seconds: 0.92 }], ['fallCry', 0.37, 0.127, { seconds: 0.49 }], ['splash', 0.47, 0.32]);
  },
  no_air(k, to, t, e, g) {
    play(k, to, t, g, ['inhale', 0.44], ['knock', 0.44, 0.11, { cutoff: 1100 }], ['cloth', 0.22, 0.91]);
  },
  shaken(k, to, t, e, g) {
    contact(k, to, t, e, 0.4 * g);
    play(k, to, t, g, ['creak', 0.26, 0.018, { offset: 0.39, seconds: 0.27 }], ['chain', 0.19, 0.12, { seconds: 0.32 }]);
  },
  hisses(k, to, t, e, g) {
    play(k, to, t, g, ['steam', 0.4, 0, { attack: 0.12, seconds: 1.26 }], ['kettle', 0.49, 0.18]);
  },
  sets(k, to, t, e, g) {
    play(k, to, t, g, ['bubble', 0.3, 0, { seconds: 0.46 }], ['creak', 0.24, 0.21, { cutoff: 1150 }]);
  },
  overdosed(k, to, t, e, g) {
    play(k, to, t, g, ['drop', 0.41], ['sizzle', 0.3, 0.08, { seconds: 1.23 }], ['bubble', 0.33, 0.32, { seconds: 1.07 }]);
  },
  fumes(k, to, t, e, g) {
    play(k, to, t, g, ['bubble', 0.32, 0, { seconds: 1.4 }], ['hiss', 0.49, 0.11, { attack: 0.23 }]);
  },
  eaten_away(k, to, t, e, g) {
    play(k, to, t, g, ['sizzle', 0.37, 0, { seconds: 0.78 }], ['plaster', 0.28, 0.31, { seconds: 0.21 }]);
    k.hit(to, t + 0.48, part(e), 0.38 * g, 2.3);
  },
  put_out(k, to, t, e, g) {
    play(k, to, t, g, ['splash', 0.54], ['sizzle', 0.52, 0.052, { seconds: 0.84 }], ['exhale', 0.29, 0.63]);
  },
  goes_up(k, to, t, e, g) {
    play(k, to, t, g, ['whoosh', 0.43], ['flame', 0.46, 0.068], ['fallCry', 0.51, 0.21]);
  },

  // Public rooms and mechanical attractions.
  trick(k, to, t, e, g) {
    play(k, to, t, g, ['ratchet', 0.37, 0, { seconds: 0.124 }], ['scrape', 0.44, 0.073, { seconds: 0.23 }],
      ['wood', 0.75, 0.24], ['steel', 0.48, 0.25]);
  },
  flings(k, to, t, e, g) {
    play(k, to, t, g, ['motor', 0.41, 0, { seconds: 0.52 }], ['whoosh', 0.38, 0.14], ['china', 0.58, 0.37], ['ceramic', 0.48, 0.59]);
  },
  blurts(k, to, t, e, g) {
    play(k, to, t, g, ['parrot2', 0.48], ['parrot', 0.3, 0.47], ['gasp', 0.34, 0.94]);
  },
  squawk(k, to, t, e, g) {
    play(k, to, t, g, ['parrot', 0.51], ['brass', 0.17, 0.29, { seconds: 0.21 }]);
  },
  takes_pistol(k, to, t, e, g) {
    play(k, to, t, g, ['open', 0.28, 0, { seconds: 0.22 }], ['cloth', 0.36, 0.097], ['close', 0.4, 0.35]);
  },
  pistol_fires(k, to, t, e, g) {
    play(k, to, t, g, ['pistol', 0.76], ['brass', 0.21, any(0.27, 0.34)]);
  },
  turns_round(k, to, t, e, g) {
    play(k, to, t, g, ['creak', 0.53], ['scrape', 0.43, 0.136], ['door', 0.44, 0.97], ['paper', 0.22, 1.09]);
  },
  arcs(k, to, t, e, g) {
    play(k, to, t, g, ['zap', 0.71, 0, { seconds: 0.29 }], ['buzz', 0.25, 0.054, { seconds: 0.32 }]);
  },
  drops_in(k, to, t, e, g) {
    play(k, to, t, g, ['door', 0.39], ['fallCry', 0.42, 0.073, { seconds: 0.92 }], ['thud', 0.43, 0.99, { cutoff: 1300 }]);
  },
  foretold(k, to, t, e, g) {
    play(k, to, t, g, ['ratchet', 0.35, 0, { seconds: 0.34 }], ['bell', 0.27, 0.32], ['paper', 0.45, 0.48]);
  },
  rocks(k, to, t, e, g) {
    play(k, to, t, g, ['creak', 0.53], ['thud', 0.45, 0.19], ['coins', 0.38, 0.28, { seconds: 0.75 }], ['wood', 0.29, 0.61]);
  },
  swings(k, to, t, e, g) {
    play(k, to, t, g, ['cable', 0.45], ['whoosh', 0.41, 0.27], ['creak', 0.26, 0.74]);
  },
  beckons(k, to, t, e, g) {
    play(k, to, t, g, ['key', 0.27], ['ratchet', 0.26, 0.08, { seconds: 0.33 }], ['bell', 0.34, 0.36]);
  },
  gong(k, to, t, e, g) {
    play(k, to, t, g, ['gong', 0.79], ['wood', 0.13, 0.021, { seconds: 0.103 }]);
  },
  gets_loose(k, to, t, e, g) {
    play(k, to, t, g, ['brass', 0.35], ['canvas', 0.32, 0.046], ['parrot', 0.46, 0.19]);
  },
  jackpot(k, to, t, e, g) {
    play(k, to, t, g, ['key', 0.38], ['bell', 0.49, 0.078], ['coins', 0.79, 0.19], ['brass', 0.21, 0.91]);
  },
  flocks(k, to, t, e, g) {
    play(k, to, t, g, ['steps', 0.58], ['cloth', 0.31, 0.098], ['step', 0.3, 0.49]);
  },
  sticks_up(k, to, t, e, g) {
    play(k, to, t, g, ['tap', 0.31], ['wood', 0.39, 0.021, { seconds: 0.17 }], ['cable', 0.17, 0.091]);
  },
  lunges(k, to, t, e, g) {
    play(k, to, t, g, ['cable', 0.54], ['whoosh', 0.57, 0.041], ['steel', 0.71, 0.19], ['chain', 0.32, 0.26]);
  }
};
