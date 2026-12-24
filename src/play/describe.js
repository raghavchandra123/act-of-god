import { MATERIALS, FLUIDS } from '../sim/materials.js';
import { words } from '../sim/things.js';
import { fed } from '../sim/mishaps.js';
import { tipsForward } from '../sim/roles.js';
import { holding } from '../sim/uses.js';
import { filming } from '../sim/footage.js';

const cap = s => s[0].toUpperCase() + s.slice(1);
const kilos = n => `${n < 10 ? Math.round(n) : Math.round(n / 5) * 5} kg`;
const NAMED = { flour: 'sand', cheese: 'melted cheese', powder: 'dry powder', nitrogen: 'liquid nitrogen', lacquer: 'hairspray', lather: 'soap', polish: 'shoe polish' };
const VERBS = { admire: 'Admiring', dance: 'Dancing near', look: 'Looking at', repair: 'Working on', clean: 'Cleaning', fear: 'Eyeing', lean: 'Leaning on', play: 'Playing', listen: 'Listening to', read: 'Reading', use: 'Using', walk: 'Walking on', guard: 'Guarding', chill: 'Cooling off by', warm: 'Warming up by', carry: 'Fetching', light: 'Lighting', open: 'Opening', hide: 'Hiding behind', decorate: 'Decorating', ride: 'Riding', answer: 'Answering', ski: 'Taking', eat: 'Eating from', sit: 'Sitting on', drink: 'Drinking from', cook: 'Cooking at', smell: 'Smelling', feed: 'Feeding', smoke: 'Smoking at', sleep: 'Asleep in', wash: 'Washing at', relax: 'Relaxing in', water: 'Watering', bathe: 'Bathing in', exercise: 'Exercising on', skate: 'Skating on', pet: 'Petting', volunteer: 'Kneeling at', consult: 'Consulting', gamble: 'Losing money on', deliver: 'Picking up', shave: 'Shaving at', spray: 'Making use of', shine: 'Shining shoes at', jiggle: 'Being shaken by', pose: 'Posing for', shoot: 'Shooting clays from', blow: 'Blowing', fish: 'Fishing in', curl: 'Sweeping for' };

const surface = m => { const k = MATERIALS[m]; return k.shards ? 'Breaks easily' : k.becomes ? 'Will melt' : k.burnTime ? 'Will burn' : k.pierce ? 'Soft' : 'Solid. Bullets bounce off'; };
const GOVERNS = new Set(['thermostat', 'controller', 'timer', 'warmer', 'speed dial', 'throttle']);
const ROLE = {
  support(w, t, p) { if (t.def.canopy) return 'Holds up the canopy'; if (t.type === 'lift') return t.has('brake') ? `Holds up ${kilos(t.def.mass)}. The brake would still catch it` : `Nothing else holds up ${kilos(t.def.mass)} now`; const n = t.supports().length, load = t.def.supports ? w.near({ x: t.pos.x, y: t.pos.y + t.half.y + 0.05, z: t.pos.z }, Math.max(t.half.x, t.half.z), o => o !== t && Math.abs(o.pos.y - o.half.y - t.pos.y - t.half.y) < 0.12).length : 0, held = `Holds up ${kilos(t.def.mass)}`; return `${n > 1 ? `One of ${n} holding up ${kilos(t.def.mass)}` : load ? `${held}, and everything on top` : held}${tipsForward(t, p) ? '. Falls forward if it goes' : ''}`; },
  vessel(w, t) { if (t.litres <= 0.05) return 'Empty'; const f = words(t.def.holds.fluid), hot = FLUIDS[t.def.holds.fluid].chills ? '' : t.fluidTemp > 60 ? 'hot ' : t.fluidTemp < 0 ? 'frozen ' : ''; return `${t.litres < 1 ? 'A splash' : `${Math.round(t.litres)} ${Math.round(t.litres) === 1 ? 'litre' : 'litres'}`} of ${hot}${t.type === 'sandbag' ? 'sand' : f === 'flour' ? 'flour' : NAMED[f] ?? f}`; },
  flame: (w, t) => (t.lit ? 'Alight' : 'Out'), flame_ready: (w, t) => (t.lit ? 'Alight' : 'Goes off if anything lights it'),
  switch: (w, t, p) => (t.def.power && !w.powered(t) && t.on ? 'No power' : t.runaway ? 'Out of control' : t.on ? (GOVERNS.has(p.name) ? 'Running' : 'Running. This stops it') : 'Off. This starts it'),
  valve: (w, t) => (t.def.holds ? `Lets the ${NAMED[t.def.holds.fluid] ?? words(t.def.holds.fluid)} out` : t.def.gas ? 'Lets the gas out' : 'Lets out whatever is behind it'),
  brake: (w, t) => (t.type === 'lift' ? (t.supports().length ? 'Stops the counterweight from hauling it up' : `Nothing else holds up ${kilos(t.def.mass)} now`) : t.type === 'zip_line' ? 'Slows whoever rides down the wire' : t.def.jams ? 'Lets it turn. Would jam' : `Stops ${kilos(t.def.mass)} from rolling away`), blade: () => 'Sharp', grab: () => 'Would catch on clothing', grip: (w, t) => (t.def.grips ? `Keeps hold of the ${words(t.def.grips)}` : 'Keeps hold'),
  cable: (w, t) => (fed(w, t) ? 'Carries mains power' : 'No power in it'), latch: () => 'Keeps it shut', chime: () => 'Makes a noise', sound: (w, t) => (w.powered(t) ? 'Playing loudly' : 'Silent'), light: (w, t) => (w.powered(t) && !t.dark ? 'Lit. Breaks easily' : 'Dark. Breaks easily'),
  shatter: () => 'Breaks easily', loose: () => 'Not fastened to anything', pressure: () => 'Under pressure', burst: () => 'Goes off with a bang', dish: (w, t) => (t.tainted ? `Contains ${t.tainted}` : 'Someone will eat this'), message: () => 'Someone will read this', scatter: () => 'Would roll everywhere', step: () => 'Takes a person\'s weight', ice_sheet: () => 'Thin in places', aim: () => 'Turns to point elsewhere', vent: () => 'Lets the fumes out',
  clog: (w, t) => (t.def.fills ? 'Takes the water away. Would block' : t.def.airless ? 'The only air when it is shut' : t.def.pressurised?.squeezed ? 'Where it comes out. Would block' : 'Lets the pressure off. Would jam'), dust: (w, t) => (t.def.dusts.does === 'poison' ? 'Full of poison. Would go everywhere' : 'Enough to send anyone to sleep'), fault: (w, t) => (t.def.fails === 'drenches' ? 'Would stick open' : 'The weak point. Would split under a person'), spring: () => 'Under tension', ballast: (w, t) => (t.folded ? 'All that is holding it up' : 'Balances the whole thing'), waft: (w, t) => (w.powered(t) ? 'A little lavender. Too much sends people to sleep' : 'Off'), doser: () => 'Measures it out, a drop at a time', jug: (w, t, p) => `${t.def.jugs[p.name].litres} litres of ${t.def.jugs[p.name].fluid}`, calls: (w, t, p) => `Calls a cleaner to the ${w.rooms.get(t.def.calls[p.name])?.name.toLowerCase() ?? 'room upstairs'}`,
  breaker: (w, t) => 'Controls the power', body(w, t, p) { const m = surface(p.material); return !t.fixed && t.def.mass >= 25 && t.half.y > 0.6 ? `${kilos(t.def.mass)}, standing free. ${m}` : m; },

  trip_cord: () => 'Cut this and it all happens now', safety: () => 'The only thing that makes it harmless', sway: (w, t) => `Holds ${kilos(t.def.mass)} back from swinging`, gasbag: () => 'Full of hydrogen', car: () => 'Hangs underneath', automaton: (w, t) => (w.powered(t) ? 'Clockwork. Easily provoked' : 'Clockwork. Asleep'), fortune: (w, t) => (t.fate ? `Your future lies in the ${w.rooms.get(t.fate.to).name.toLowerCase()}` : 'You will meet a tall dark stranger'), summons: () => 'Calls every guest to dinner', gossip: () => 'Repeats whatever it hears', coop: () => 'Keeps the bird in', jackpot: () => 'Full of coins', pin: () => 'Everything turns on this', snag: () => 'Would catch a foot if it stuck up', grate: (w, t) => (t.lit ? 'Keeps the fire in' : 'Cold'), trigger: () => 'Loaded', keg: () => 'Full of gunpowder', revolve: () => 'Not a real book', arc: (w, t) => (t.charge > 0.2 ? 'Charged. Would jump to anything near' : 'Not charged'),
  tether: (w, t) => (t.def.hung ? 'Holds it off to one side' : t.def.drops_down ? 'All that keeps it up there' : t.def.roams ? 'Keeps it out of the flower beds' : t.def.lifts ? 'The only thing keeping it here' : 'Stops the wind taking it'),
  helm: () => 'Turns it to point elsewhere', swivel: () => 'Turns it to point elsewhere', skin: (w, t) => (t.def.lifts ? 'Holds the hot air. Tears easily' : 'Catches the wind. Tears easily'), boom: () => 'Swings across at head height', winch: (w, t) => (t.def.hung ? 'Stops the rope running out' : 'Runs along the wire. Would jam'),
  clutch: () => 'Starts it. Nothing here stops it', track: () => 'With one gone it goes round in circles', reed: () => 'In tune, for now', charge: (w, t) => (t.def.fires.delay ? 'Loaded for the midnight salute' : 'Loaded'), holdback: (w, t) => `Holds back ${kilos(t.def.mass)} of logs`, hour: () => 'Makes it strike', weight: () => 'Heavy, and it hangs over the path', flue: () => 'Lets the smoke out',
  temper: () => 'Easily offended', shutter: () => 'Sets off the flash', flare: () => 'Full of flash powder', glide: (w, t) => (t.rolling ? 'On the move' : 'Slides a long way'), rouse: (w, t, p) => (p.name === 'leash' ? 'Keeps it on the perch' : p.name === 'hood' ? 'Without it, it can see you all' : 'Asleep. Best left'), letgo: (w, t) => (t.moving?.loot ? `Would make it drop the ${words(t.moving.loot.type)}` : 'Not carrying anything')
};
const GONE = { gossip: 'Flown', jackpot: 'Paid out', trigger: 'Fired or taken', coop: 'Open', grate: 'Open' };

export function describe(w, t, part) {
  const p = t.parts[part], name = cap(words(t.type)), out = note => ({ name, part: p?.role === 'body' ? '' : part, note }), seen = t.def.watches && filming(w, t), watch = t.def.watches ? `. Films ${seen ? `the ${words(seen.type)}` : 'nothing now'}` : ''; if (!p) return out(kilos(t.def.mass)); if (p.broken && p.role !== 'body') return out(`${GONE[p.role] ?? 'Broken'}${watch}`); if (t.burning) return out('On fire'); if (t.burned) return out('Burnt out');
  const extra = t.live ? `. Live${watch}` : `${t.wet > 0.4 ? '. Wet' : ''}${watch}`; return out((ROLE[p.role] ?? ROLE.body)(w, t, p) + extra);
}

const CALM = { dog: 'On a lead. A bang makes it pull', horses: 'In harness. A bang sends them off, sleigh and all', crows: 'Settled. A bang puts them up', bees: 'At home. They come out if the hive is disturbed', eel: 'At home. The tank keeps it out of trouble' };
const LOOSE = { dog: 'Loose and hungry. It runs from a bang', horses: 'Loose. They run from a bang, in a straight line', crows: 'They fly from a bang, and into faces', bees: 'Cross, and after whoever is nearest. A bang drives them off' };
const SPENT = { dog: 'Worn out. A bang gets it going again', horses: 'Winded. A bang starts them off again', eel: 'Gone limp to sulk. Harmless' };

const tied = t => Object.values(t.parts).some(p => p.role === 'tether' && !p.broken);
const WILD = {
  goat: t => (t.rage ? 'Offended. It butts whoever is nearest' : tied(t) ? 'On a rope, and easily offended. A bang sets it off' : 'Loose. It runs from a bang, head down'),
  eagle: t => (t.moving?.loot ? `Carrying the ${words(t.moving.loot.type)}. A bang makes it let go` : t.moving ? 'Off its leash. It flies from a bang' : 'Dozing on its leash. A bang wakes it, crossly')
};

export function creature(w, { animal: kind, loose: a, home }) {
  const out = note => ({ name: cap(kind), part: 'You would miss, on principle', note }); if (WILD[kind]) return out(WILD[kind](home)); if (!a) return out(kind === 'horses' && w.people.some(p => p.using?.thing === home) ? 'In harness. A bang would throw the rider' : CALM[kind]);
  if (a.held) return out(`Caught by ${a.held.name}. A bang would pull them over`); if (a.asleep) return out('Fast asleep, and snoring'); if (a.left <= 0) return out(SPENT[kind]); if (a.harness) return out('Bolting, with the sleigh behind them'); if (a.bolt > 0) return out(`Running from the noise. Another would turn ${kind === 'dog' ? 'it' : 'them'}`);
  if (kind === 'eel') return out(a.pool() ? 'In the wet. A bang beside it makes the whole puddle live' : 'Out of water, cross and harmless'); if (a.retreat) return out('Wet, and on their way home'); return out(kind === 'bees' && a.mild > w.time ? 'Calmed by the smoke' : LOOSE[kind]);
}

const IN_HAND = { handset: 'Telephone receiver', cloth: 'Duster', canape: 'Canapé', can: 'Watering can', cue: 'Billiard cue', pole: 'Ski pole', spraycan: 'Can of hairspray', razor: 'Open razor' };
const TOUCH = { hat: 'Hat. Comes off, and no harm done', hem: 'Skirt. Cloth only, so it tears and gives her a start', heel: 'Heel. Snaps, and down they go' };
export function touch(h) {
  if (h.person.dead) return null; if (TOUCH[h.zone]) return TOUCH[h.zone]; if (!['hand', 'carried'].includes(h.zone)) return null; const has = holding(h.person), what = h.what ?? has?.what; if (!what) return null;
  return `${what === 'load' ? cap(words(has.thing.type)) : IN_HAND[what] ?? cap(what)} in hand. A hit makes them drop it`;
}

export const missed = hit => (hit.kind === 'animal' ? `You missed the ${hit.animal}, on principle.` : null);

export function doing(p, limp) { const now = busy(p, limp); return p.drench && !p.dead && !p.alight ? `${now}, covered in ${NAMED[p.drench.fluid] ?? p.drench.fluid}` : now; }
function busy(p, limp) {
  if (p.alight && !p.dead) return 'On fire'; if (p.dead) return !limp ? 'Dying' : p.dead.found ? 'Dead, and found' : 'Dead'; if (p.asleep && p.down > 0) return 'Fast asleep'; if (p.down > 0) return 'On the floor'; if (p.trapped) return 'Trapped'; if (p.fleeing && !p.fleeing.there) return 'Running for it'; if (p.reaction) return p.reaction.kind === 'dazzle' ? 'Blinded by the light' : 'Looking round at something'; if (p.freeze > 0) return 'Too frightened to move';
  if (p.using && !p.using.thing.gone) return p.using.verb === 'wash' && p.using.thing.type === 'water_heater' ? 'Running hot water' : `${p.using.verb === 'relax' && !p.using.thing.def.bathes && !p.using.thing.def.soft ? 'Relaxing by' : VERBS[p.using.verb] ?? 'At'} the ${words(p.using.thing.type)}`; if (p.carrying) return `Carrying the ${words(p.carrying.type)} to the ${p.carrying.bound.room.name.toLowerCase()}`; if (p.path.length) return p.goal?.room && p.goal.room !== p.room ? `On the way to the ${p.goal.room.name.toLowerCase()}` : 'Walking'; return 'Standing about';
}
