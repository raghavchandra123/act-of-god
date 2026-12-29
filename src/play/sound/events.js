import { any, play } from './synth.js';
import { SLIPS, mass, second, shaft, NOISE, ANIMAL, FRIGHT, person, avalanche, breaks, pours, gone, main, part, brittle, runny } from './shared.js';
import { OBJECTS, STILL } from './objects.js';
import { WALL, LURED, alarmed, held, missedBy } from './cues.js';
import { swingsInto, raises, takesWeapon, stabs, clubs, comesBack, iced, iceCloses, iceGrips, iceKnocks, iceGives, iceFrees, flungOff, fallsOut } from './perils.js';
import { crash, paneBreaks } from './impacts.js';
import { markOf } from '../../world/effects/plan.js';
import { DIES, VERBS } from './people.js';

export { DIES, VERBS };

// Keep the player's controls close and dry. Only the effect at the other end
// of the line is spatialized. The whistle and thunder have their own events.
const triggers = {
  letter: 'paper', page: 'key', thumb: 'tap', winch: 'ratchet', seasoning: 'shutter',
  slick: 'open', nightcap: 'close', match: 'steel', frost: 'brass', gust: 'whoosh',
  thunder: 'stamp', whistler: 'cable'
};
export function fired(k, to, t, id) {
  const name = triggers[id] ?? 'close';
  if (!k.sampler.has(name)) return k.sample(to, t, 'tap', 0.18);
  return k.sample(to, t, name, 0.23, { rate: any(0.95, 1.05), seconds: id === 'winch' ? 0.55 : 0.29 });
}

function contact(k, to, t, e, g) {
  const p = e.thing?.parts?.[e.part], chime = p?.role === 'chime' && NOISE[e.thing.def.noise];
  if (chime) return chime(k, to, t, g);
  k.hit(to, t, part(e), g, mass(e));
}

function switchPower(k, to, t, e, g, on) {
  k.sample(to, t, on ? 'key' : 'tap', 0.4 * g, { rate: on ? 0.89 : 0.75 });
  if (e.thing?.def.sound || e.thing?.def.power?.watts < 200) return;
  k.sample(to, t + 0.036, 'motor', g * 0.31, {
    attack: on ? 0.13 : 0.02, rate: on ? 0.52 : 1.02, bend: on ? 1.86 : 0.38, seconds: on ? 0.66 : 1.04
  });
}

const shell = thing => shaft(thing, 'vessel') ?? main(thing);

export const HEARD = {
  shot(k, to, t, e, g) {
    if (e.who) return k.hit(to, t, 'flesh', g, 9);
    if (!e.thing) return (WALL[markOf(e.surface)] ?? WALL.plaster)(k, to, t, g);
    // The shatter event carries the full break. Only play the first chip.
    if (brittle(part(e))) return k.sample(to, t, 'shard', 0.24 * g, { seconds: 0.09, rate: 1.4 });
    contact(k, to, t, e, g);
  },
  ping(k, to, t, e, g) { if (e.cause?.kind !== 'shot') contact(k, to, t, e, g * 0.69); },
  ricochet(k, to, t, e, g) { k.sample(to, t, 'ricochet', 0.63 * g, { rate: any(0.88, 1.13) }); },
  tear(k, to, t, e, g) { k.sample(to, t, 'canvas', 0.31 * g, { seconds: 0.46, rate: 1.21 }); },
  snap(k, to, t, e, g) {
    if (['rope', 'wire'].includes(part(e))) return NOISE.twang(k, to, t, 0.91 * g);
    breaks(k, to, t, e, 0.82 * g);
  },
  fizzled(k, to, t, e, g) { play(k, to, t, g, ['tap', 0.27], ['hiss', 0.22, 0.05, { seconds: 0.33, bend: 0.59 }]); },
  held, missed_by: missedBy,
  weaken(k, to, t, e, g) { k.sample(to, t, 'creak', 0.24 * g, { rate: 1.13, seconds: 0.4 }); },
  askew(k, to, t, e, g) { k.scrape(to, t, part(e), 0.28 * g, 0.31); },
  gives_way(k, to, t, e, g) {
    k.sample(to, t, 'creak', 0.4 * g, { seconds: 0.24, bend: 1.24 });
    breaks(k, to, t + 0.15, e, g);
    if (e.who) person.yelp(k, to, t + 0.19, e, g);
  },
  fall(k, to, t, e, g) { k.sample(to, t, 'whoosh', 0.36 * g, { attack: 0.09, rate: 0.76, bend: 1.34 }); },
  swing(k, to, t, e, g) {
    const line = shaft(e.thing, 'support') === 'rope' ? 'creak' : 'chain';
    play(k, to, t, g, [line, 0.44], ['whoosh', 0.32, 0.095, { rate: 0.68 }]);
  },
  slide(k, to, t, e, g) {
    if (!e.thing) return avalanche(k, to, t, g);
    if (part(e) === 'snow') return k.sample(to, t, 'skate', 0.37 * g, { rate: 0.7, seconds: 1.42 });
    k.scrape(to, t, main(e.thing), 0.91 * g, 0.79);
  },
  topple(k, to, t, e, g) {
    play(k, to, t, g, ['creak', 0.38, 0, { bend: 0.78, rate: mass(e) > 50 ? 0.74 : 1.04 }], ['whoosh', 0.19, 0.21]);
  },
  crash, pane_breaks: paneBreaks,
  rattle(k, to, t, e, g) {
    k.hit(to, t, part(e), g * 0.48, mass(e), 0.64);
    k.hit(to, t + any(0.07, 0.12), second(e.thing) ?? main(e.thing), g * 0.29, 1.4);
  },
  thud(k, to, t, e, g) { k.thud(to, t, g * 0.78, e.thing ? mass(e) : 75); },
  shatter(k, to, t, e, g) { k.shatter(to, t, part(e), Math.min(2.2, 0.35 + Math.sqrt(mass(e)) * 0.1), g); },
  burst_open(k, to, t, e, g) {
    breaks(k, to, t, e, g);
    const contents = e.thing?.def.holds;
    if (contents) pours(k, to, t + 0.042, contents.fluid, g * 0.75);
  },
  spill(k, to, t, e, g) {
    const overflow = e.cause?.kind === 'dunked';
    pours(k, to, t + (overflow ? 0.32 : 0), e.fluid, g * (overflow ? 0.29 : 0.73), Math.min(2, Math.sqrt((e.puddle?.litres ?? 3) / 8) + 0.25));
  },
  cloud(k, to, t, e, g) { pours(k, to, t, e.fluid, g * 0.57, 0.8); },
  leak(k, to, t, e, g) {
    if (gone[e.fluid]) k.steam(to, t, g * 0.74, 0.83, gone[e.fluid]);
    else pours(k, to, t, e.fluid, 0.43 * g, 0.44);
  },
  soaked(k, to, t, e, g) { play(k, to, t, g, ['cloth', 0.21], ['drop', 0.31, 0.083, { rate: 0.79 }]); },
  boiling(k, to, t, e, g) { k.sample(to, t, 'bubble', 0.46 * g, { attack: 0.11, seconds: 1.55, bend: 1.28 }); },
  melting(k, to, t, e, g) { k.drops(to, t, 3, 1.26, g * 0.5); },
  melted(k, to, t, e, g) { k.splash(to, t, 0.48 * g, true, 0.32); },
  froze(k, to, t, e, g) { k.sample(to, t, 'ice', 0.56 * g, { rate: 1.19, bend: 0.64 }); },
  thawed(k, to, t, e, g) { play(k, to, t, g, ['ice', 0.38], ['drip', 0.36, 0.28, { seconds: 1.83 }]); },
  cooled(k, to, t, e, g) { k.sample(to, t, 'sizzle', 0.19 * g, { seconds: 0.88, bend: 0.72 }); },
  opened(k, to, t, e, g) {
    if (e.thing?.def.animals || e.cause?.kind === 'shatter') return;
    k.hit(to, t, main(e.thing), 0.38 * g, 1.2);
    k.sample(to, t + 0.024, 'creak', 0.34 * g, { rate: any(0.8, 1.15), seconds: 0.73 });
  },
  stuck(k, to, t, e, g) { play(k, to, t, g, ['ratchet', 0.4, 0, { seconds: 0.26 }], ['knock', 0.35, 0.19]); },
  knocked_off(k, to, t, e, g) {
    k.hit(to, t, part(e), 0.61 * g, 1.7);
    k.hit(to, t + any(0.28, 0.48), part(e), 0.37 * g, 0.86, 0.74);
  },
  blade_flies(k, to, t, e, g) { play(k, to, t, g, ['steel', 0.54], ['whoosh', 0.76, 0.033, { bend: 0.63 }]); },
  grip_lost(k, to, t, e, g) { play(k, to, t, g, ['cloth', 0.39], ['scrape', 0.23, 0.026]); },
  brake_gone(k, to, t, e, g) { play(k, to, t, g, ['ratchet', 0.5, 0, { bend: 1.45 }], ['skid', 0.3, 0.19, { seconds: 0.6 }]); },
  snagging(k, to, t, e, g) { play(k, to, t, g, ['motor', 0.48, 0, { seconds: 0.55, bend: 0.42 }], ['canvas', 0.31, 0.16]); },
  scatter(k, to, t, e, g) { k.sample(to, t, 'scatter', 0.71 * g, { rate: any(0.88, 1.19) }); },
  food_ruined(k, to, t, e, g) { k.splash(to, t, g * 0.42, true, 0.18); },
  message_changed(k, to, t, e, g) { k.sample(to, t, part(e) === 'stone' ? 'scrape' : 'paper', g * 0.24, { seconds: 0.33 }); },
  feedback_howl(k, to, t, e, g) { play(k, to, t, g, ['buzz', 0.35, 0, { seconds: 0.66 }], ['skid', 0.32, 0.05, { rate: 1.23, seconds: 0.74 }]); },
  ice_cracks(k, to, t, e, g) { k.iceCrack(to, t, g, Math.min(4, 1.2 + (e.cracks ?? 1))); },
  falls_through(k, to, t, e, g) { iceGives(k, to, t, g); },
  ignite(k, to, t, e, g) { k.flare(to, t, 0.89 * g); },
  embers(k, to, t, e, g) { k.crackle(to, t, 8, 0.73, g); },
  fire_out(k, to, t, e, g) { play(k, to, t, g, ['sizzle', 0.38, 0, { seconds: 1.2 }], ['steam', 0.32, 0.03, { bend: 0.72 }]); },
  flame_out(k, to, t, e, g) { k.sample(to, t, 'whoosh', g * 0.21, { seconds: 0.23, bend: 0.59 }); },
  lit(k, to, t, e, g) { play(k, to, t, g, ['key', 0.22], ['flame', 0.26, 0.045, { seconds: 0.48 }]); },
  burnt(k, to, t, e, g) { k.sample(to, t, 'fire', 0.32 * g, { offset: 0.54, seconds: 1.45 }); },
  scorching(k, to, t, e, g) { k.sample(to, t, 'sizzle', 0.14 * g, { seconds: 1.17 }); },
  flash(k, to, t, e, g) { k.sample(to, t, 'flame', 0.19 * g, { seconds: 0.36, rate: 1.51 }); },
  fuse_lit(k, to, t, e, g) { play(k, to, t, g, ['zap', 0.28, 0, { seconds: 0.14 }], ['hiss', 0.39, 0.02, { bend: 1.16 }]); },
  bang(k, to, t, e, g) { play(k, to, t, g, ['door', 0.61, 0, { rate: 1.2 }], ['valley', 0.3, 0.04, { seconds: 0.75 }]); },
  launch(k, to, t, e, g) {
    switch (e.what) {
      case 'cork': return play(k, to, t, g, ['tap', 0.58, 0, { rate: 0.74 }], ['hiss', 0.36, 0.016, { seconds: 0.57 }]);
      case 'rocket': return play(k, to, t, g, ['flame', 0.71], ['whoosh', 0.78, 0.09, { bend: 1.63 }]);
      case 'confetti': return play(k, to, t, g, ['stamp', 0.67], ['paper', 0.5, 0.11, { rate: 0.66 }]);
      default: return play(k, to, t, g, ['steel', 0.61], ['steam', 0.53, 0.02, { rate: 0.87 }]);
    }
  },
  explosion(k, to, t, e, g) { k.boom(to, t, 0.98 * g); },
  thunderclap(k, to, t, e, g) {
    play(k, to, t, g, ['boom', 0.9, 0, { rate: 0.72 }], ['valley', 0.69, 0.092, { rate: 0.78 }], ['boom', 0.35, 0.48, { offset: 0.4, cutoff: 520 }]);
  },
  eruption(k, to, t, e, g) { k.boom(to, t, g * 0.69); k.steam(to, t + 0.08, g, 1.62, 2600); },
  pressure_burst(k, to, t, e, g) { play(k, to, t, g, ['boom', 0.78, 0, { rate: 1.42 }], ['steel', 0.55], ['steam', 0.41, 0.06]); },
  guard_fires(k, to, t, e, g) {
    play(k, to, t, g, ['pistol', 0.78, 0, { rate: any(0.92, 1.04) }], ['valley', 0.48, 0.003, { rate: 1.16, seconds: 0.48 }]);
  },
  spark(k, to, t, e, g) { k.zap(to, t, g * 0.65, 0.13); },
  short(k, to, t, e, g) { play(k, to, t, g, ['zap', 0.77], ['stamp', 0.39, 0.043]); },
  live_end(k, to, t, e, g) { k.sample(to, t, 'buzz', g * 0.45, { seconds: 0.51, bend: 0.44 }); },
  live_puddle(k, to, t, e, g) { play(k, to, t, g, ['zap', 0.48], ['sizzle', 0.36, 0.02, { seconds: 0.67 }]); },
  live_bath(k, to, t, e, g) { k.zap(to, t, g, 0.73); k.splash(to, t + 0.071, g * 0.61); },
  charged(k, to, t, e, g) { k.sample(to, t, 'buzz', 0.4 * g, { rate: 0.73, bend: 1.39, seconds: 0.51 }); },
  fuses_bridged(k, to, t, e, g) { play(k, to, t, g, ['steel', 0.32], ['zap', 0.42, 0.086, { seconds: 0.16 }]); },
  fuse_trips(k, to, t, e, g) { play(k, to, t, g, ['zap', 0.37, 0, { seconds: 0.09 }], ['close', 0.57, 0.025, { rate: 1.2 }]); },
  dark(k, to, t, e, g) {
    if (e.cause?.kind === 'shatter' || e.cause?.cause?.kind === 'shatter') return;
    play(k, to, t, g, ['close', 0.49], ['buzz', 0.41, 0.03, { seconds: e.room ? 0.6 : 1.47, bend: 0.28 }]);
  },
  lights_on(k, to, t, e, g) { play(k, to, t, g, ['open', 0.41], ['buzz', 0.33, 0.06, { rate: 0.58, bend: 1.7, seconds: 0.68 }]); },
  switched_on(k, to, t, e, g) {
    if (e.thing?.type === 'telephone') return NOISE.ring(k, to, t, g);
    switchPower(k, to, t, e, g, true);
  },
  switched_off(k, to, t, e, g) { switchPower(k, to, t, e, g, false); },
  runaway(k, to, t, e, g) { k.sample(to, t, 'motor', g * 0.71, { rate: 0.8, bend: 1.7, seconds: 1.5 }); },
  speed_up(k, to, t, e, g) { k.sample(to, t, 'ratchet', g * 0.42, { rate: 1.1, bend: 1.51 }); },
  turned(k, to, t, e, g) { k.sample(to, t, 'creak', 0.36 * g, { rate: 1.4, seconds: 0.32 }); },
  alarm(k, to, t, e, g) { k.sample(to, t, 'shard', 0.48 * g, { seconds: 0.19 }); },
  hits_the_top(k, to, t, e, g) { play(k, to, t, g, ['thud', 0.8, 0, { rate: 0.67 }], ['chain', 0.56, 0.033], ['steel', 0.47, 0.051]); },
  whistle(k, to, t, e, g) { k.sample(to, t, 'kettle', 0.57 * g, { rate: 1.25, seconds: 1.17 }); },
  gust(k, to, t, e, g) { play(k, to, t, g, ['whoosh', 0.56], ['howl', 0.29, 0.05, { attack: 0.15, seconds: 1.25 }]); },
  strung(k, to, t, e, g) { k.sample(to, t, 'cable', 0.54 * g, { rate: 1.19, bend: 1.12 }); },
  dragged(k, to, t, e, g) { k.scrape(to, t, main(e.thing), g * 0.88, 1.03); k.sample(to, t, 'chain', 0.39 * g); },
  paged(k, to, t, e, g) { NOISE.chime(k, to, t, 0.82 * g); },
  seasoned(k, to, t, e, g) { k.sample(to, t, 'paper', 0.21 * g, { rate: 1.48, seconds: 0.33 }); },
  gadget(k, to, t, e, g) {
    if (e.gadget === 'match' && !e.special) k.flare(to, t, 0.68 * g);
    else if (e.gadget === 'frost') k.iceCrack(to, t, 0.64 * g, 0.5);
    else if (e.gadget === 'slick') k.splash(to, t, 0.48 * g, true);
    else if (e.gadget === 'winch') k.sample(to, t, 'cable', g * 0.38);
    else if (e.gadget === 'letter') k.sample(to, t, 'paper', g * 0.19);
    else k.sample(to, t, 'tap', g * 0.13, { rate: 0.69 });
  },
  shell_lit(k, to, t, e, g) { k.flare(to, t, g * 0.74); k.sample(to, t, 'hiss', 0.22 * g); },

  hurt(k, to, t, e, g) { k.thud(to, t, 0.53 * g, 25); person.yelp(k, to, t + 0.061, e, g); },
  flees(k, to, t, e, g) { play(k, to, t, g, ['gasp', 0.32], ['steps', 0.58, 0.123, { rate: any(1, 1.18) }]); },
  startled(k, to, t, e, g) { person.gasp(k, to, t + any(0.04, 0.11), e, g); },
  noticed(k, to, t, e, g) { play(k, to, t, g, ['cloth', 0.25], ['inhale', 0.24, 0.106, { seconds: 0.4 }]); },
  escapes(k, to, t, e, g) { play(k, to, t, g, ['steps', 0.56], ['door', 0.44, 1.73]); },
  away(k, to, t, e, g) { play(k, to, t, g, ['bell', 0.36], ['door', 0.31, 0.66]); },
  body_found(k, to, t, e, g) { person.gasp(k, to, t, e, g); person.scream(k, to, t + 0.49, e, g * 0.86); },
  argument(k, to, t, e, g) { person.row(k, to, t, e, g); },
  swings_into: swingsInto, raises, takes_weapon: takesWeapon, stabs, clubs,
  drops_weapon(k, to, t, e, g) {
    const slip = SLIPS[e.thing?.type];
    if (slip && e.cause?.kind !== 'shot') return slip(k, to, t, g);
    k.hit(to, t + 0.18, part(e), 0.51 * g, 1.4);
  },
  shove(k, to, t, e, g) { play(k, to, t, g, ['cloth', 0.58], ['grunt', 0.35, 0.083], ['step', 0.31, 0.25]); },
  slipped(k, to, t, e, g) { play(k, to, t, g, ['skid', 0.32, 0, { offset: 1.15, seconds: 0.21 }], ['thud', 0.71, 0.31]); },
  trips(k, to, t, e, g) { play(k, to, t, g, ['steps', 0.39, 0, { seconds: 0.33 }], ['grunt', 0.38, 0.11], ['thud', 0.61, 0.427]); },
  tumbles(k, to, t, e, g) { play(k, to, t, g, ['grunt', 0.38], ['thud', 0.61, 0.15], ['canvas', 0.31, 0.26], ['thud', 0.32, 0.68, { rate: 1.25 }]); },
  blown_over(k, to, t, e, g) { play(k, to, t, g, ['wind', 0.41, 0, { seconds: 0.9 }], ['canvas', 0.44], ['thud', 0.63, 0.38]); },
  thrown(k, to, t, e, g) {
    if (e.thing?.type === 'treadmill') return flungOff(k, to, t, e, g);
    person.yelp(k, to, t, e, g); k.thud(to, t + 0.52, g * 0.77);
  },
  near_miss(k, to, t, e, g) { play(k, to, t, g, ['whoosh', 0.38], ['gasp', 0.46, 0.125]); },
  burnt_hand(k, to, t, e, g) { play(k, to, t, g, ['sizzle', 0.31, 0, { seconds: 0.4 }], ['grunt', 0.42, 0.045, { rate: 1.25 }]); },
  dropped(k, to, t, e, g) {
    if (!e.thing) return (SLIPS[e.what] ?? SLIPS.load)(k, to, t, g);
    k.hit(to, t + 0.37, main(e.thing), g * 0.81, mass(e));
    if (mass(e) > 6) k.thud(to, t + 0.39, g * 0.33, mass(e));
  },
  dazzled(k, to, t, e, g) { k.sample(to, t, 'inhale', 0.28 * g, { rate: 1.14, seconds: 0.32 }); },
  hat_off(k, to, t, e, g) { play(k, to, t, g, ['whoosh', 0.27], ['cloth', 0.23, 0.43]); },
  hem_torn(k, to, t, e, g) { play(k, to, t, g, ['canvas', 0.46, 0, { rate: 1.4, seconds: 0.38 }], ['step', 0.3, 0.14]); },
  dunked(k, to, t, e, g) {
    const body = e.who && !e.thing;
    if (body && e.into?.type === 'frozen_lake') return;
    if (e.cause?.kind === 'falls_into') t += 0.19;
    const kg = body ? 75 : mass(e), size = Math.min(3, 0.3 + Math.sqrt(kg / 10));
    if (!e.fluid) return k.hit(to, t, shell(e.into), g, kg + 30);
    if (e.fluid === 'oil' && (e.into?.fluidTemp ?? 180) > 100) {
      k.sample(to, t, 'sizzle', 0.53 * g, { seconds: 0.83 + size * 0.4 });
      return k.crackle(to, t + 0.04, 12, 0.7 + size * 0.41, g);
    }
    k.splash(to, t, (0.51 + size * 0.18) * g, runny(e.fluid), size);
    if (kg > 16) k.thud(to, t + 0.047, 0.35 * g, kg);
  },
  lured(k, to, t, e, g) { (LURED[e.mood] ?? LURED.curious)(k, to, t + 0.085, e, g); },
  alarmed,
  comes_off(k, to, t, e, g) {
    if (e.burst) return play(k, to, t, g,
      ['shard', 0.47, 0, { rate: 1.61, seconds: 0.17 }],
      ['scatter', 0.26, 0.061, { rate: 1.32, seconds: 0.31 }]);
    k.sample(to, t, 'cloth', 0.31 * g, { rate: 1.26 });
    const count = Math.min(e.n ?? 1, 8);
    for (let i = 0; i < count; i++) {
      k.sample(to, t + 0.07 + i * any(0.05, 0.12), 'shard', 0.33 * g / Math.sqrt(count), { rate: any(1.16, 1.74), seconds: 0.18 });
    }
  },
  coat_burns(k, to, t, e, g) { play(k, to, t, g, ['cloth', 0.38], ['flame', 0.61, 0.071], ['gasp', 0.34, 0.19]); },
  doused(k, to, t, e, g) { k.splash(to, t, g * 0.74); k.steam(to, t + 0.04, 0.56 * g, 0.72); },
  trails(k, to, t, e, g) { play(k, to, t, g, ['flame', 0.44], ['brass', 0.24, 0.11]); },
  draws(k, to, t, e, g) { play(k, to, t, g, ['scrape', 0.35, 0, { seconds: 0.22 }], ['steel', 0.47, 0.143]); },
  hooked(k, to, t, e, g) { play(k, to, t, g, ['steel', 0.5], ['cable', 0.39, 0.017]); },
  pulled_off(k, to, t, e, g) { play(k, to, t, g, ['cable', 0.51], ['canvas', 0.39, 0.07], ['thud', 0.41, 0.44]); },
  shouts(k, to, t, e, g) { person.yelp(k, to, t, e, 1.14 * g); },
  tells(k, to, t, e, g) { k.sample(to, t, 'talk', 0.42 * g, { seconds: 1.16, offset: any(0.1, 3.5), attack: 0.05 }); },
  wary(k, to, t, e, g) { LURED.wary(k, to, t, e, 0.81 * g); },
  snowed(k, to, t, e, g) { play(k, to, t, g, ['snow', 0.69, 0, { rate: 0.68 }], ['exhale', 0.34, 0.17]); },
  heel_snaps(k, to, t, e, g) { play(k, to, t, g, ['split', 0.37, 0, { seconds: 0.29, rate: 1.42 }], ['step', 0.51, 0.109]); },
  allergic(k, to, t, e, g) { play(k, to, t, g, ['sneeze', 0.51], ['inhale', 0.19, 0.66]); },
  smells_gas(k, to, t, e, g) { k.sample(to, t, 'inhale', 0.23 * g, { rate: 1.37, seconds: 0.38 }); },
  food_poisoning(k, to, t, e, g) { person.groan(k, to, t, e, g); k.sample(to, t + 0.22, 'bubble', 0.19 * g, { seconds: 0.49, cutoff: 620 }); },
  sneeze(k, to, t, e, g) { k.sample(to, t, 'sneeze', g * 0.67, { rate: any(0.91, 1.08) }); },
  dozes_off(k, to, t, e, g) { play(k, to, t, g, ['exhale', 0.25], ['snore', 0.37, 0.7, { seconds: 1.38 }]); },
  trapped(k, to, t, e, g) {
    if (iced(e)) return iceGrips(k, to, t, e, g);
    play(k, to, t, g, ['door', 0.72], ['ratchet', 0.31, 0.19, { seconds: 0.27 }]);
  },
  banging(k, to, t, e, g) {
    if (iced(e)) return iceKnocks(k, to, t, e, g);
    k.hit(to, t, main(e.thing), g * 0.53, 6);
    k.sample(to, t + 0.19, 'knock', 0.65 * g, { rate: 0.72 });
  },
  freed(k, to, t, e, g) {
    if (iced(e)) return iceFrees(k, to, t, e, g);
    play(k, to, t, g, ['open', 0.51], ['creak', 0.44, 0.082], ['exhale', 0.25, 0.48]);
  },
  falls_out: fallsOut,
  tumbles_in(k, to, t, e, g) { play(k, to, t, g, ['gasp', 0.42], ['steel', 0.44, 0.19], ['thud', 0.49, 0.24]); },
  bolts(k, to, t, e, g) {
    const animal = ANIMAL[e.thing?.def.animals];
    if (animal) return animal(k, to, t, g);
    k.sample(to, t, 'motor', g * 0.56, { seconds: 1.2, bend: 1.37 });
  },
  animal_loose(k, to, t, e, g) { ANIMAL[e.animal]?.(k, to, t, g); },
  spooked(k, to, t, e, g) { FRIGHT[e.animal]?.(k, to, t, g); },
  strains(k, to, t, e, g) {
    FRIGHT[e.animal]?.(k, to, t, g * 0.84);
    k.sample(to, t + 0.15, e.animal === 'dog' ? 'chain' : 'creak', g * 0.48);
  },
  frosted(k, to, t, e, g) {
    if (iced(e)) return iceCloses(k, to, t, g);
    play(k, to, t, g, ['hiss', 0.39, 0, { seconds: 0.53 }], ['ice', 0.49, 0.081, { rate: 1.34 }]);
    if (e.who) person.yelp(k, to, t + 0.15, e, g);
  },
  gasps(k, to, t, e, g) { play(k, to, t, g, ['gasp', 0.41], ['exhale', 0.24, 0.39]); },
  faints(k, to, t, e, g) { play(k, to, t, g, ['exhale', 0.38], ['canvas', 0.41, 0.26], ['thud', 0.58, 0.46]); },
  draught(k, to, t, e, g) { k.sample(to, t + 0.31, 'draught', 0.43 * g, { attack: 0.27, seconds: 1.86, bend: 0.87 }); },
  tipped_out(k, to, t, e, g) { k.hit(to, t, main(e.thing), g * 0.61, mass(e)); person.oof(k, to, t + 0.21, e, g); },
  covered(k, to, t, e, g) {
    play(k, to, t, g, ['canvas', 0.64], ['thud', 0.49, 0.12]);
    const under = k.under(to, 760);
    play(k, under, t, g, ['grunt', 0.48, 0.4], ['cloth', 0.63, 1.22], ['cough', 0.62, 2.35], ['exhale', 0.53, 4.1]);
  },
  drips(k, to, t, e, g) { k.sample(to, t, 'drop', g * 0.37, { rate: any(0.79, 1.24) }); },
  called(k, to, t, e, g) { play(k, to, t, g, ['phone', 0.43], ['talk', 0.31, 0.74, { seconds: 1.22 }]); },
  chases(k, to, t, e, g) { k.sample(to, t, 'steps', g * 0.47, { rate: any(1.13, 1.27) }); },
  death(k, to, t, e, g) {
    const sound = DIES[e.how];
    if (sound) sound(k, to, t, e, g);
    else k.thud(to, t + 0.43, g * 0.69);
    const witness = e.witnesses?.[0];
    if (witness) person.gasp(k, to, t + any(0.34, 0.54), { who: witness }, 0.7 * g);
  },
  letter(k, to, t, e, g) { play(k, to, t, g, ['paper', 0.4], ['tap', 0.18, 0.53]); },
  thin_ice(k, to, t, e, g) { play(k, to, t, g, ['ice', 0.6], ['creak', 0.31, 0.09, { rate: 0.54 }]); },
  surfaces(k, to, t, e, g) { k.splash(to, t, g * 0.58); person.gasp(k, to, t + 0.16, e, g); },
  falls_into(k, to, t, e, g) {
    k.thud(to, t, 0.59 * g);
    if (e.thing?.lit) k.crackle(to, t + 0.027, 13, 0.95, g);
    else if (e.thing) k.hit(to, t, shell(e.thing), g * 0.69, 43);
  },
  lands_on(k, to, t, e, g) { k.thud(to, t, g * 0.83); k.shatter(to, t + 0.014, 'glass', 0.51, g * 0.62); },
  avalanche(k, to, t, e, g) { k.iceCrack(to, t, 0.77 * g, 3); avalanche(k, to, t + 0.098, g * 0.77); },
  billows(k, to, t, e, g) { play(k, to, t, g, ['canvas', 0.38, 0, { rate: 0.76 }], ['wind', 0.28, 0.09, { seconds: 1.57 }]); },
  folds_up(k, to, t, e, g) { play(k, to, t, g, ['creak', 0.48], ['cable', 0.34, 0.08], ['wood', 0.69, 0.28], ['thud', 0.51, 0.31]); },
  sent(k, to, t, e, g) { play(k, to, t, g, ['ratchet', 0.38], ['motor', 0.39, 0.12, { seconds: 1.27, bend: 1.21 }]); },
  comes_back: comesBack,
  arrives(k, to, t, e, g) { play(k, to, t, g, ['door', 0.53], ['bell', 0.29, 0.09]); },
  gropes(k, to, t, e, g) { play(k, to, t, g, ['cloth', 0.54], ['paper', 0.19, 0.37], ['step', 0.26, 0.74]); },
  finds_out(k, to, t, e, g) { k.sample(to, t, 'paper', 0.36 * g); person.gasp(k, to, t + 0.42, e, g); },
  uses(k, to, t, e, g) { VERBS[e.verb]?.(k, to, t, g, e); },
  repaired(k, to, t, e, g) { VERBS.repair(k, to, t, g); },
  cleaned(k, to, t, e, g) { VERBS.clean(k, to, t, g); },
  ...OBJECTS
};

// Gain offsets in dB. Levels here are applied before the distance/room model.
export const LEVEL = {
  uses: -4, repaired: -3, cleaned: -3, tear: 3, weaken: 5, askew: 4, held: 2, missed_by: 3,
  topple: 3, thud: 3, shatter: -3, pane_breaks: -2, snap: -2, flash: 3, ignite: 1, leak: -2,
  alarm: -4, alarmed: 1, death: 2, called: -3, whistle: -3, honk: -4, toot: -3, lured: -1,
  explosion: -3, thunderclap: -3, avalanche: -4, falls_through: -4, pressure_burst: -3,
  launch: -2, frosted: -3, shouts: -2, spooked: -3, squawks: -4, goes_up: -4, fall: -2
};
export const SILENT = new Map([['investigates', 'a guest walking over to look'], ['answers', 'the telephone falls quiet and the talk begins'], ['stimulus', 'a cause for others, not a happening'], ['drawn', 'a change of mind'], ['unlocks', 'the tools on the door are heard already'], ['caught', 'the barking stops'], ['sleepwalks', 'nobody should wake them'], ['handled', 'a hand on a thing'], ...STILL]);
export const CLOSE = new Set(['uses', 'repaired', 'cleaned', 'soaked', 'melting', 'melted', 'thawed', 'cooled', 'scorching', 'charged', 'burnt', 'dozes_off', 'seasoned', 'askew', 'tear', 'message_changed', 'weaken', 'letter', 'drips', 'chews', 'cracked', 'misdosed', 'delivers', 'mixed_up', 'sets', 'eaten_away', 'wafts', 'foretold', 'flocks', 'sticks_up']);
export const CUES = new Set(['lured', 'alarmed']);
export const sideRow = e => e.kind === 'slide' && e.cause?.kind === 'avalanche' && e.loud < 1;
export const VITAL = new Set([...CUES, 'raises', 'banging', 'swings_into', 'stabs', 'clubs', 'draws', 'held', 'missed_by', 'avalanche', 'shot', 'death', 'explosion', 'thunderclap', 'guard_fires', 'alarm', 'pressure_burst', 'eruption', 'falls_through', 'ice_cracks', 'shatter', 'pane_breaks', 'fall', 'slide', 'feedback_howl', 'whistle', 'gadget', 'gun_fires', 'wild_shot', 'pistol_fires', 'wreck', 'sheds', 'goes_under', 'slams_down', 'goes_up', 'honk']);
export const FACADE = new Set(['pane_breaks', 'draught']);
export const ECHO = { pane_breaks: 0.5, gun_fires: 1, wild_shot: 0.9, pistol_fires: 0.4, honk: 0.9, toot: 0.6, clay_hit: 0.5, wreck: 0.5, sheds: 0.5, goes_under: 0.6, explosion: 1, thunderclap: 1, guard_fires: 1, eruption: 0.6, pressure_burst: 0.8, launch: 0.6, bang: 0.4, slide: 0.7, avalanche: 0.9, ice_cracks: 0.7, falls_through: 0.5, hits_the_top: 0.5, body_found: 0.3 };

export function anything(k, to, t, e, g) {
  if (e.thing) return contact(k, to, t, e, g * 0.65);
  if (e.who) return person.oof(k, to, t, e, g * 0.84);
  k.thud(to, t, 0.42 * g, 58);
}
