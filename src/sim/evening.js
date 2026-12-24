import { rng } from './world.js';
import { THINGS, words } from './things.js';
import { ROOMS, LINKS } from './hotel.js';
import { isWoman } from './names.js';
import { spent } from './uses.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const shuffle = (r, a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cap = s => s[0].toUpperCase() + s.slice(1), list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const OUT = new Set(ROOMS.filter(o => o.outdoors && !o.balcony).map(o => o.id)), PRIVATE = id => id.startsWith('suite') || id.startsWith('balcony');
const doors = (a, b) => { const seen = new Set([a]); let edge = [a], n = 0; while (!seen.has(b)) { n++; edge = LINKS.flatMap(([x, y]) => (edge.includes(x) ? [y] : edge.includes(y) ? [x] : [])).filter(o => !seen.has(o)); for (const o of edge) seen.add(o); } return n; }, FAR = 3;
export const PLACE = { service: 'the boiler room', kitchen: 'the kitchen', dining: 'the dining room', hall: 'the great hall', bar: 'the bar', spa: 'the spa', library: 'the library', terrace: 'the terrace', lake: 'the lake', station: 'the cable car station' };
export const inside = id => (PLACE[id] ? `${id === 'lake' || id === 'terrace' ? 'on' : 'in'} ${PLACE[id]}` : id.startsWith('balcony') ? 'on their balcony' : 'in their suite');

export const SKIES = {
  clear: { temp: -14, carry: 1.25, sight: 1, line: 'Clear and savagely cold. Water freezes the moment it lands outdoors, and every sound carries.' },
  snow: { temp: -6, carry: 0.75, sight: 0.75, line: 'Heavy snow. It muffles every noise, and there is a great deal of it on the roof.' },
  storm: { temp: -12, carry: 0.55, sight: 0.5, line: 'Storm. The wind drowns most noises, the lights keep failing, and nobody sensible is outdoors.' },
  fog: { temp: -3, carry: 0.9, sight: 0.35, line: 'Fog. Anyone outdoors can see their own drink and very little else.' },
  thaw: { temp: 3, carry: 1, sight: 1, line: 'Thaw. The ice is thin in places, and the snow on the roof is barely holding.' }
};
const INDOORS = ['dining', 'hall', 'bar', 'spa', 'library'], GUEST_ROOMS = { clear: [...INDOORS, 'terrace', 'lake'], snow: [...INDOORS, 'terrace', 'lake'], storm: INDOORS, fog: [...INDOORS, 'terrace'], thaw: [...INDOORS, 'terrace'] };

const FEAST = ['eat', 'drink', 'sit', 'admire'], MOURN = ['read', 'sit', 'look', 'admire', 'listen'], SHOW = ['admire', 'look', 'sit', 'lean'], TUNES = ['listen', 'dance', 'admire', 'sit', 'lean'];
const G = (room, what, verbs) => ({ room, what, verbs });
export const OCCASIONS = [
  { id: 'wedding', line: 'A wedding. The two families are not speaking.', bring: { dining: ['wedding_cake', 'champagne_tower', 'flower_centrepiece'], hall: ['balloon_arch', 'gift_pile', 'confetti_cannon'] }, without: ['security_camera', 'hanging_carcass', 'barbell'], gather: [G('dining', 'to cut the cake', FEAST), G('hall', 'for the first dance', TUNES)], host: 'Giving the speech at the cake. It has been running since eight.', shy: 'Was not invited, and keeps well away from the cake.' },
  { id: 'wake', line: 'A wake for a man nobody here admits to liking.', bring: { library: ['candelabra', 'oil_painting'], dining: ['candelabra', 'flower_centrepiece'], hall: ['floor_candle', 'cello'] }, without: ['balloon_arch', 'confetti_cannon', 'disco_ball', 'jukebox', 'fireworks_crate', 'chocolate_fountain', 'dartboard', 'wedding_cake'], gather: [G('library', 'for another eulogy', MOURN), G('bar', 'to drink to his memory', FEAST)], host: 'Delivering the eulogy. Met him once.', shy: 'Owed the deceased money, and avoids the eulogies.' },
  { id: 'auction', line: 'A charity auction. Nobody has asked which charity.', bring: { hall: ['marble_bust', 'porcelain_vase', 'rope_barrier', 'suit_of_armour'], library: ['globe', 'oil_painting'] }, without: ['chocolate_fountain', 'disco_ball', 'balloon_arch', 'wedding_cake'], gather: [G('hall', 'for the next lot', SHOW)], extra: ['guard'], host: 'Bidding on everything, with somebody else\'s money.', shy: 'Knows where most of the lots came from, and stays away from the bidding.' },
  { id: 'skiclub', line: 'The ski club dinner. Two members are already in plaster.', bring: { dining: ['fondue_pot', 'carving_station', 'whisky_cask'], hall: ['skis', 'christmas_tree'], lake: ['sleigh'] }, without: ['suit_of_armour', 'marble_bust', 'ice_sculpture', 'wedding_cake'], gather: [G('dining', 'for the next course', FEAST), G('terrace', 'to sing', ['warm', 'look', 'drink', 'sit', 'admire', 'open'])], host: 'Club president. Will not miss a course.', shy: 'Was asked to leave the ski club, and will not dine with it.' },
  { id: 'stranded', often: 3, sky: ['storm', 'snow'], line: 'The pass is closed. Everyone who was leaving is still here.', bring: { hall: ['luggage_trolley', 'suitcase', 'leather_armchair'], bar: ['chess_set', 'suitcase'], library: ['electric_blanket'] }, without: ['wedding_cake', 'balloon_arch', 'champagne_tower', 'confetti_cannon', 'ice_sculpture', 'fireworks_crate'], gather: [G('hall', 'to hear that the road is still closed', ['warm', 'sit', 'look', 'admire', 'open'])], more: 1, missing: 'engineer', note: 'The engineer is on the wrong side of it.', host: 'Has appointed themselves leader of the stranded.', shy: 'Told everyone the road would be fine, and is avoiding them.' },
  { id: 'recital', line: 'A piano recital. The pianist has been paid in advance.', bring: { hall: ['grand_piano', 'music_stand', 'cello', 'stage_curtain'], bar: ['gramophone'] }, without: ['jukebox', 'dartboard', 'television', 'balloon_arch', 'wedding_cake'], gather: [G('hall', 'for the next movement', TUNES)], host: 'Turning the pages. Has never read music.', shy: 'Snored through the first half, and is staying out of sight.' },
  { id: 'tasting', line: 'A whisky tasting, now in its sixth hour.', bring: { bar: ['whisky_cask', 'absinthe_drip', 'ice_bucket', 'humidor'], dining: ['champagne_tower'] }, without: ['treadmill', 'barbell', 'wedding_cake', 'gift_pile'], gather: [G('bar', 'for the next glass', ['drink', 'admire', 'sit', 'lean', 'smoke'])], merry: 0.3, host: 'Judging the whisky. Swallows.', shy: 'Sold the bar its whisky, and hopes nobody reads the labels.' },
  { id: 'retreat', line: 'A wellness retreat. Officially, there is no alcohol.', bring: { spa: ['plunge_pool', 'sun_bed', 'treadmill', 'barbell'], library: ['incense_burner'], hall: ['incense_burner'] }, without: ['champagne_tower', 'champagne_bottle', 'wine_glass', 'whisky_cask', 'wedding_cake', 'jukebox', 'absinthe_drip', 'disco_ball'], gather: [G('spa', 'to breathe together', ['relax', 'bathe', 'warm', 'smell', 'look', 'chill'])], host: 'Leading the breathing.', shy: 'Paid for silence, and keeps clear of the breathing.' },
  { id: 'fireworks', sky: ['clear', 'snow', 'fog', 'thaw'], line: 'New Year, a week early. The fireworks were cheaper.', bring: { terrace: ['fireworks_crate', 'confetti_cannon', 'snow_cannon'], hall: ['balloon_arch', 'disco_ball'], bar: ['champagne_bottle'] }, without: ['wedding_cake', 'hanging_carcass', 'music_stand'], gather: [G('terrace', 'for the countdown', ['warm', 'admire', 'look', 'use', 'sit']), G('bar', 'to fill up again', FEAST)], host: 'Doing the countdown. Has started early twice.', shy: 'Hates fireworks, and stays off the terrace.' },
  { id: 'shareholders', line: 'A shareholders\' meeting. The shares are worthless, and that is item nine.', bring: { dining: ['speaker_stack', 'serving_tray', 'wall_menu'], library: ['secret_letter', 'telephone', 'safe'], hall: ['security_camera'] }, without: ['balloon_arch', 'confetti_cannon', 'disco_ball', 'gift_pile', 'wedding_cake', 'sleigh', 'christmas_tree'], gather: [G('dining', 'for the next item', ['sit', 'eat', 'read', 'drink'])], extra: ['guard'], host: 'In the chair. Refuses to take questions.', shy: 'The reason for the meeting, and not planning to attend.' },
  { id: 'hunt', line: 'A hunting supper. Everything on the walls was once somebody\'s afternoon.', bring: { hall: ['stuffed_bear', 'crossed_swords', 'stag_head'], dining: ['carving_station', 'oyster_platter', 'stag_head'], bar: ['dartboard'], kitchen: ['hanging_carcass'] }, without: ['balloon_arch', 'disco_ball', 'wedding_cake', 'gift_pile', 'treadmill'], gather: [G('dining', 'to be carved for', FEAST), G('hall', 'to be told about the bear', SHOW)], host: 'Telling the story of the bear. It gets longer.', shy: 'Is the reason a beater is in hospital, and avoids the hunters.' }
];

const LAND = ['clear', 'snow', 'fog', 'thaw'], H = (id, room, steps, line, more = {}) => ({ id, room, steps, line, kills: [], ...more }), BOLD = { bold: true };
export const HABITS = [
  H('skate', 'lake', [['skate', 'frozen_lake']], 'Goes out skating again and again, always alone.', { ...BOLD, sky: LAND, kills: ['drowned'] }),
  H('snowman', null, [['decorate', 'snowman', 16]], 'Is building a snowman {where}, and will not be helped.', { ...BOLD, sky: LAND }),
  H('sleigh', null, [['ride', 'sleigh', 22]], 'Sits in the sleigh {where} and gives the horses orders.', { ...BOLD, sky: LAND }),
  H('snowmobile', null, [['ride', 'snowmobile', 20]], 'Sits on the snowmobile {where} and revs it.', { ...BOLD, sky: LAND }),
  H('cablecar', 'station', [['ride', 'cable_car']], 'Takes the cable car out and straight back. Says it settles the stomach.', { ...BOLD, sky: LAND, kills: ['fell', 'crushed', 'frozen'] }),
  H('goat', null, [['pet', 'mountain_goat', 10], ['feed', 'mountain_goat', 8]], 'Has made friends with the goat {where}. The goat has not agreed to anything.', { sky: LAND, often: 3 }),
  H('portrait', 'terrace', [['pose', 'press_camera', 12]], 'Keeps going back to the press camera to have a better picture taken.', { sky: LAND, often: 2 }),
  H('meeting', 'station', [['lean', 'cable_car', 18]], 'Meets {friend} at the cable car station, several times a night. Both would deny it.', { ...BOLD, sky: LAND, meets: true }),
  H('lastcar', 'station', [['lean', 'cable_car', 14]], 'Is expecting somebody on the last cable car. Keeps going to the station to look.', { sky: LAND, often: 2 }),
  H('leaving', 'station', [['lean', 'cable_car', 11]], 'Is leaving early. Goes to the cable car to say so, and then comes back.', { sky: LAND, often: 2 }),
  H('station_smoke', 'station', [['smoke', 'cable_car', 14]], 'Smokes at the cable car station, as far as possible from anybody they know.', { sky: LAND, smoker: true, often: 2 }),
  H('hottub', 'spa', [['bathe', 'hot_tub', 26]], 'Never out of the hot tub for long.', { ...BOLD, kills: ['drowned'] }),
  H('plunge', 'spa', [['warm', 'sauna_stove'], ['chill', 'plunge_pool', 20]], 'Sauna, plunge pool, sauna, plunge pool. Keeps count.', { ...BOLD, kills: ['drowned'] }),
  H('sauna', 'spa', [['open', 'sauna_door', 14]], 'Steps into the sauna between drinks.', { ...BOLD, kills: ['overheated'] }),
  H('sunbed', 'spa', [['relax', 'sun_bed', 24]], 'Keeps up a tan, in December, on the sun bed.', { ...BOLD, kills: ['burned'] }),
  H('treadmill', null, [['exercise', 'treadmill', 20]], 'Goes back on the treadmill after every course.', BOLD),
  H('barbell', null, [['exercise', 'barbell', 18]], 'Lifts weights in evening dress. Refuses a spotter.', { ...BOLD, kills: ['crushed'] }),
  H('bath', 'suite', [['wash', 'bathtub', 26]], 'Runs one bath after another and never finishes any of them.', BOLD),
  H('nap', 'suite', [['sleep', 'four_poster_bed', 28]], 'Slips upstairs to nap in the four-poster. Snores.', BOLD),
  H('chute', 'suite', [['open', 'laundry_chute', 9]], 'Sends shirts down the laundry chute and leans in to hear them land.', { ...BOLD, kills: ['fell'] }),
  H('balcony', 'balcony', [['smoke', 'balcony_railing', 10], ['lean', 'balcony_railing', 14]], 'Gave up smoking in March. Smokes on the balcony, where nobody will know.', { ...BOLD, smoker: true, kills: ['fell'] }),
  H('lift', 'hall', [['ride', 'lift']], 'Rides the lift up and down for the view.', { ...BOLD, kills: ['crushed'] }),
  H('kitchen', 'kitchen', [['open', 'walk_in_freezer', 12], ['eat', ['banquet_table', 'stock_pot', 'soup_tureen', 'carving_station'], 8]], 'On a strict diet. Raids the kitchen freezer whenever the chef turns round.', { ...BOLD, kills: ['frozen'] }),
  H('press', 'service', [['use', 'steam_press', 12]], 'Presses their own collars in the boiler room. Trusts nobody with the steam.', { ...BOLD, kills: ['caught in the machinery'] }),
  H('boiler', 'service', [['warm', 'boiler', 14]], 'Holds private meetings by the boiler, where nobody can listen in.', BOLD),
  H('fireworks', 'terrace', [['use', 'fireworks_crate', 12]], 'Has put themselves in charge of the fireworks.', { ...BOLD, sky: LAND, often: 2 }),
  H('cannon', null, [['use', 'snow_cannon', 12]], 'Plays with the snow cannon when they think nobody is looking.', { ...BOLD, sky: LAND }),
  H('eel', null, [['feed', 'aquarium', 12]], 'Feeds the eel by hand {where}, and tells it things.', { ...BOLD, kills: ['electrocuted'] }),
  H('medicine', null, [['use', 'medicine_bottle', 8]], 'Takes a spoonful of something for the nerves, {where}. Often.', { ...BOLD, kills: ['poisoned'] }),
  H('safe', null, [['open', 'safe', 10]], 'Checks the safe {where}, then goes back to check it again.', BOLD),
  H('ladder', 'library', [['use', 'library_ladder', 12]], 'Climbs the library ladder for books nobody else wants.', BOLD),
  H('dog', 'terrace', [['pet', 'dog_kennel', 8], ['feed', 'dog_kennel', 8]], 'Slips out to the kennel with food for the hotel dog.', { sky: LAND, often: 4 }),
  H('crows', 'terrace', [['feed', 'bird_table', 12]], 'Feeds the crows on the terrace. They have started to expect it.', { sky: LAND, often: 7 }),
  H('icicles', 'terrace', [['admire', 'icicles', 12]], 'Goes out to look at the icicles. Finds them restful.', { sky: LAND }),
  H('telescope', null, [['look', 'telescope', 14]], 'Keeps going back to the telescope {where}. Suspects somebody is watching.'),
  H('fire', 'hall', [['warm', 'fireplace', 14]], 'Always cold. Always back at the fire in the great hall.'),
  H('dance', 'hall', [['dance', 'chandelier', 18]], 'Dances in the great hall, alone if necessary.'),
  H('piano', null, [['play', 'grand_piano', 18]], 'Plays one waltz {where}, over and over, and waits for applause.'),
  H('cello', null, [['play', 'cello', 16]], 'Insists on playing the cello {where}.'),
  H('billiards', null, [['play', 'billiard_table', 16]], 'Practises billiards {where} without an opponent, so as not to lose.'),
  H('armour', null, [['admire', 'suit_of_armour', 12]], 'Talks to the suit of armour {where}. Claims to be related.'),
  H('bear', null, [['admire', 'stuffed_bear', 12]], 'Says they shot the bear {where}. Keeps going back to look at it.'),
  H('mirror', null, [['look', ['mirror', 'dressing_table'], 12]], 'Cannot leave the {thing} {where} alone. Hair, mostly.'),
  H('sculpture', null, [['admire', 'ice_sculpture', 12]], 'Visits the ice sculpture {where}. It is of them.'),
  H('massage', 'spa', [['relax', 'massage_table', 20]], 'Books the massage table all night and lies there complaining.'),
  H('bookcase', 'library', [['read', 'bookcase', 16]], 'Reads standing up at the library shelves, mainly to be seen reading.'),
  H('armchair', null, [['sleep', 'leather_armchair', 26]], 'Falls asleep in the armchair {where}, usually mid-sentence.'),
  H('shelf', 'bar', [['drink', 'back_bar', 10], ['lean', 'bar_counter', 8]], 'Drinks whatever is on the top shelf at the bar.'),
  H('cask', null, [['drink', 'whisky_cask', 10]], 'Has a private arrangement with the whisky cask {where}.'),
  H('buffet', null, [['eat', ['oyster_platter', 'wedding_cake', 'chocolate_fountain', 'dessert_trolley', 'fondue_pot', 'carving_station'], 12]], 'Cannot keep away from the {thing} {where}.'),

  H('shave', 'suite', [['shave', 'shaving_stand', 15]], 'Shaves several times a night with an open razor. Hates being disturbed.', { ...BOLD, men: true, often: 2, kills: ['cut their own throat'] }),
  H('wallbed', 'suite', [['sleep', 'wall_bed', 28]], 'Naps in the bed that folds into the wall. Sleeps through anything.', { ...BOLD, often: 2, kills: ['suffocated'] }),
  H('shower', 'suite', [['wash', 'shower_cabin', 18]], 'Sings in the shower, badly, several times a night.', BOLD),
  H('hair', 'suite', [['spray', 'hairspray', 5], ['look', ['mirror', 'dressing_table', 'shaving_stand'], 9]], 'Goes upstairs to put more spray on hair that has not moved since noon.', BOLD),
  H('shoes', 'suite', [['shine', 'shoe_polisher', 12]], 'Has the machine in the suite polish shoes that are already polished.', { ...BOLD, kills: ['caught in the machinery'] }),
  H('float', 'spa', [['relax', 'flotation_tank', 24]], 'Lies in the flotation tank for long spells, to get away from everybody.', { ...BOLD, kills: ['suffocated'] }),
  H('mud', 'spa', [['relax', 'mud_bath', 24]], 'Wallows in the mud bath several times a night. Calls it medical.', { ...BOLD, kills: ['baked'] }),
  H('belt', 'spa', [['jiggle', 'belt_massager', 16]], 'Stands in the belt machine in the spa and calls it exercise.', { ...BOLD, kills: ['caught in the machinery'] }),
  H('chocolates', 'suite', [['eat', 'chocolate_box', 12]], 'Keeps a box of chocolates upstairs and has told nobody.', { ...BOLD, often: 2, kills: ['choked'] })
];

const TASTES = [['smoke', 'drink'], ['eat', 'admire'], ['bathe', 'relax'], ['play', 'listen'], ['read', 'look'], ['lean', 'look'], ['dance', 'drink'], ['admire', 'sit'], ['warm', 'eat'], ['skate', 'ride'], ['exercise', 'wash'], ['sleep', 'read'], ['open', 'use'], ['skate', 'warm'], ['ride', 'smell'], ['play', 'exercise']];
const GRUDGES = ['lost a vineyard to them at cards', 'was engaged to them for one very long weekend', 'lent them a yacht and would like it back', 'wrote their memoirs and was not thanked', 'shares a hedge with them, and a lawyer', 'was their business partner until the fire', 'has seen the will', 'has come second to them eleven years running', 'bought a painting from them while it was still wet', 'holds them responsible for the swans', 'was once left at a motorway services by them', 'taught them to ski, and regrets it', 'is suing them, and losing', 'was best man at all three of their weddings', 'sold them a house and was never paid for the roof', 'has not forgiven them for the toast', 'paid for their statue and was not invited to see it'];
const MENUS = ['Trusts the menu board {where} to say what is safe.', 'Reads the menu board {where} before touching any food.', 'Eats whatever the menu board {where} says is safe.'];
export const MUSIC = ['grand_piano', 'cello', 'gramophone', 'jukebox', 'speaker_stack'], BEASTS = ['aquarium', 'dog_kennel', 'sleigh', 'bird_table', 'beehive'], FOODS = { nuts: 'nut_bowl', shellfish: 'oyster_platter' };
const OWNED = new Set(['grandfather_clock', 'suit_of_armour', 'stuffed_bear', 'marble_bust', 'porcelain_vase', 'grand_piano', 'cello', 'ice_sculpture', 'candelabra', 'christmas_tree', 'champagne_tower', 'champagne_bottle', 'soup_tureen', 'chocolate_fountain', 'wedding_cake', 'flower_centrepiece', 'aquarium', 'oyster_platter', 'dessert_trolley', 'absinthe_drip', 'whisky_cask', 'ice_bucket', 'jukebox', 'bookcase', 'writing_desk', 'globe', 'leather_armchair', 'telescope', 'minibar', 'desk_lamp', 'speaker_stack', 'plinth', 'incense_burner', 'bath_oil', 'massage_table', 'snowman', 'beehive', 'bird_table', 'fondue_pot', 'carving_station']);

export function planNight(r) {
  const weather = pick(r, Object.keys(SKIES)), occasion = pick(r, OCCASIONS.filter(o => !o.sky || o.sky.includes(weather)).flatMap(o => Array(o.often ?? 1).fill(o))), roll = r(), allergy = roll < 0.3 ? 'nuts' : roll < 0.6 ? 'shellfish' : roll < 0.75 && weather !== 'storm' ? 'stings' : null;
  const needs = { dining: FOODS[allergy] ? ['wall_menu', FOODS[allergy]] : [], terrace: [allergy === 'stings' && 'beehive', weather === 'snow' && 'roof_snow'].filter(Boolean) }, bring = {}; for (const room of new Set([...Object.keys(needs), ...Object.keys(occasion.bring)])) { const l = [...new Set([...(needs[room] ?? []), ...(occasion.bring[room] ?? [])])].slice(0, 4); if (l.length) bring[room] = l; }
  const kept = new Set(Object.values(bring).flat()), without = new Set([...new Set([...occasion.without, ...shuffle(r, Object.keys(THINGS).filter(k => !THINGS[k].belongs))])].filter(k => !kept.has(k)).slice(0, 45)); return { weather, occasion, allergy, bring, without };
}

export const guestRooms = (r, weather) => { const rooms = shuffle(r, GUEST_ROOMS[weather]).slice(0, 5); return LAND.includes(weather) && r() < 0.35 ? [...rooms, 'station'] : rooms; };
export const guestLikes = r => [...pick(r, TASTES)];

export function planEvening(r, { name, night, placements, guests, bodyguard }) {
  const { weather, occasion, allergy } = night, storm = weather === 'storm', own = pick(r, ['suite_w', 'suite_e', 'suite_r']), balcony = own.replace('suite', 'balcony'), mine = { suite: own, balcony }, public_ = room => !PRIVATE(room);
  const find = (types, ok = () => true) => placements.flatMap((p, i) => ([].concat(types).includes(p.type) && ok(p.room) ? [i] : [])), type = i => placements[i].type, where = i => inside(placements[i].room), open = room => (public_(room) || room === own || room === balcony) && !(storm && OUT.has(room));
  const crowd = shuffle(r, guests.map((_, i) => i)), [rival, creditor] = crowd, friend = crowd[5];
  const resolve = h => {
    if (h.sky && !h.sky.includes(weather) || h.meets && friend === undefined) return null; if (h.men && isWoman(name)) return null; const at = h.room && (mine[h.room] ?? h.room), steps = h.steps.map(([verb, types, hold = null]) => { const c = find(types, room => (at ? room === at : open(room))).filter(i => !allergy || THINGS[type(i)].allergen !== allergy); return c.length ? { thing: pick(r, c), verb, hold } : null; });
    if (steps.some(s => !s)) return null; const { room } = placements[steps[0].thing]; if (steps.some(s => placements[s.thing].room !== room)) return null; return { id: h.id, room, steps, kills: h.kills, smoker: !!h.smoker, friend: h.meets ? friend + 1 : null, line: h.line.replace('{where}', inside(room)).replace('{friend}', guests[friend]).replace('{thing}', words(type(steps[0].thing))) };
  };
  const pool = shuffle(r, HABITS.flatMap(h => Array(h.often ?? 1).fill(h))).map(h => [h, resolve(h)]).filter(([, x]) => x), first = (pool.find(([h]) => h.bold) ?? pool[0])[1], others = pool.map(([, x]) => x).filter(x => x.room !== first.room && x.steps[0].verb !== first.steps[0].verb), second = others.find(x => doors(x.room, first.room) <= FAR) ?? others[0], habits = [first, second].filter(Boolean);
  const gather = occasion.gather.filter(g => !(storm && OUT.has(g.room))), mood = r(), attends = mood < 0.45, avoids = mood >= 0.7 && !habits.some(h => h.room === gather[0].room), hives = allergy === 'stings' && find('beehive', room => room === 'terrace').length, area = room => (room === balcony ? own : room), taken = new Set(habits.map(h => area(h.room))), linger = [];
  for (const room of [...(hives ? ['terrace'] : []), ...(attends ? [gather[0].room] : []), ...shuffle(r, ['dining', 'hall', 'bar', 'spa', 'library', 'terrace', own]).sort((a, b) => (doors(a, first.room) > FAR) - (doors(b, first.room) > FAR))]) if (linger.length < 2 && !taken.has(room) && open(room) && !(avoids && gather.some(g => g.room === room))) { taken.add(room); linger.push(room); }
  const rooms = [...taken, ...(taken.has(own) ? [balcony] : [])], stops = linger.flatMap(room => [{ kind: 'linger', room, uses: r() < 0.7 ? 2 : 3 }, ...habits.map((h, habit) => ({ kind: 'habit', habit, room: h.room }))]), haunt = pick(r, ['kitchen', 'lake', 'terrace', 'service', 'library'].filter(room => !taken.has(room) && open(room)));
  const reach = i => rooms.includes(placements[i].room) && !OUT.has(placements[i].room), goods = shuffle(r, placements.flatMap((p, i) => (OWNED.has(p.type) && public_(p.room) && !(storm && OUT.has(p.room)) && placements.filter(q => q.type === p.type && q.room === p.room).length === 1 ? [i] : []))).filter((i, n, all) => all.findIndex(j => type(j) === type(i)) === n), treasure = goods.find(i => !reach(i)), hearth = find('fireplace', public_)[0], pills = find('medicine_bottle', open)[0], kennel = find('dog_kennel')[0], did = id => habits.some(h => h.id === id);
  const can = {
    jumpy: { nerves: { nervous: 0.95, curious: 0.15 }, line: 'Easily frightened. One loud bang and they are gone.' }, nosy: { nerves: { nervous: 0.1, curious: 0.98 }, line: 'Has to go and see what every noise was.' }, stolid: { nerves: { nervous: 0.05, curious: 0.1 }, line: 'Ignores noises. Assumes somebody else will deal with them.' },
    drunk: { line: 'Has been drinking since lunch, and is not steady.' }, mess: { line: 'Squeamish. Walks out as soon as anything is spilled or broken.' },
    dark: hearth !== undefined && { thing: hearth, line: `Afraid of the dark. If the lights fail, heads for the fire ${where(hearth)}.` }, music: find(MUSIC, public_).length && { line: 'Cannot hear a tune start up without coming to dance to it.' }, cork: find('champagne_bottle', public_).length && { line: 'Turns up at once whenever a cork pops.' }, phone: find('telephone').length && { line: 'Expecting a call. Runs to any telephone that rings.' },
    pills: pills !== undefined && !did('medicine') && { thing: pills, line: `Takes medicine after every fright. Keeps it ${where(pills)}.` }, dog: kennel !== undefined && !storm && { thing: kennel, line: 'Dotes on the hotel dog. If it ever got loose, would be first out after it.' }, beasts: find(BEASTS, room => rooms.includes(room)).length && !['eel', 'dog', 'crows', 'sleigh'].some(did) && { line: 'Terrified of animals, fish included.' },
    treasure: treasure !== undefined && { thing: treasure, line: `Brought their own ${words(type(treasure))} and stood it ${where(treasure)}. Comes running if anyone touches it.` }, creditor: { who: creditor + 1, line: `Owes ${guests[creditor]} money, and leaves any room ${guests[creditor].split(' ')[0]} walks into. ${guests[creditor].split(' ')[0]} keeps looking.` }, walker: haunt && { room: haunt, line: `Sleepwalks, usually to ${PLACE[haunt]}. The staff have been told not to wake them.` }
  };
  const quirks = []; for (const [id, q] of shuffle(r, Object.entries(can))) if (q && quirks.length < 2 && !(q.nerves && quirks.some(x => x.nerves)) && !(id === 'dog' && quirks.some(x => x.id === 'beasts')) && !(id === 'beasts' && quirks.some(x => x.id === 'dog'))) quirks.push({ id, thing: null, who: null, nerves: null, ...q }); if (quirks.some(q => q.id === 'walker')) stops.push({ kind: 'trance', room: haunt });
  const spoken = new Set(quirks.some(q => q.id === 'treasure') ? [treasure] : []), claim = (who, n, ok) => goods.filter(i => !spoken.has(i) && ok(i)).slice(0, n).map(thing => { spoken.add(thing); return { thing, who }; }), his = claim(rival + 1, 2, reach); if (!his.length) his.push(...claim(rival + 1, 1, () => true)); const owners = [...his, ...crowd.slice(1, 5).flatMap(i => claim(i + 1, 1, () => true)), ...quirks.filter(q => q.id === 'treasure').map(q => ({ thing: q.thing, who: 0 }))];
  const board = find('wall_menu', public_)[0], dish = FOODS[allergy] && find(FOODS[allergy], public_)[0], menu = dish !== undefined && FOODS[allergy] && board !== undefined ? { board, dish } : null, escort = r() < 0.25 && r() >= 0 ? { name: bodyguard, not: first.room } : null, all = [...habits.map(h => h.room), ...linger, ...(attends ? gather.map(g => g.room) : []), ...(quirks.some(q => q.id === 'walker') ? [haunt] : [])];
  const brief = {
    night: [occasion.line, occasion.note, `Every so often everyone is called to ${PLACE[gather[0].room]} ${gather[0].what}${gather[1] ? `, or to ${PLACE[gather[1].room]} ${gather[1].what}` : ''}.`].filter(Boolean).join(' '), sky: SKIES[weather].line, habits: [...habits.map(h => h.line), attends ? occasion.host : avoids ? occasion.shy : null].filter(Boolean),
    weaknesses: [...quirks.map(q => q.line), allergy && `Severe allergy to ${allergy === 'stings' ? 'bee stings' : allergy}.${menu ? ` ${pick(r, MENUS).replace('{where}', where(board))}` : ''}`].filter(Boolean),
    company: [`${guests[rival]} ${pick(r, GRUDGES)}.`, his.length && `${cap(his.length > 1 && where(his[0].thing) === where(his[1].thing) ? `the ${words(type(his[0].thing))} and the ${words(type(his[1].thing))} ${where(his[0].thing)}` : list(his.map(o => `the ${words(type(o.thing))} ${where(o.thing)}`)))} ${his.length > 1 ? 'belong' : 'belongs'} to ${guests[rival].split(' ')[0]}, who is easily upset.`, escort && `Goes everywhere with a bodyguard, ${escort.name}, except to ${PLACE[escort.not] ?? 'the bedroom'}.`].filter(Boolean)
  };
  const feuds = [[0, rival + 1, -0.5 - r() * 0.2], [rival + 1, 0, -0.55 - r() * 0.2], [crowd[2] + 1, crowd[3] + 1, -0.5 - r() * 0.3], [crowd[3] + 1, crowd[2] + 1, -0.4], [crowd[4] + 1, creditor + 1, -0.5], [creditor + 1, 0, -0.4]];
  return { own, rooms, visits: [...new Set(all)], habits, stops, quirks, allergy, menu, attends, avoids, gather, rival: rival + 1, owners, feuds, escort, merry: occasion.merry ?? 0, drunk: quirks.some(q => q.id === 'drunk') ? 0.55 : 0, smoker: habits.some(h => h.smoker), nerves: quirks.find(q => q.nerves)?.nerves ?? null, likes: [...new Set([...pick(r, TASTES), ...habits.map(h => h.steps[0].verb)])], brief };
}

const TICK = 0.5, riding = p => p.using?.verb === 'ride' || p.trapped || p.falling, idle = p => p.wander && p.able && !p.fleeing && p.freeze <= 0 && !p.path.length && !p.goal && !p.using && !p.job;

class Programme {
  constructor(w, p, E, things, r) { Object.assign(this, { w, p, E, things, r, home: p.allowed, at: -1, counts: E.habits.map(() => 0), held: 0, lured: -99, wasDark: false, guess: null }); this.next(); }
  next() { this.at = (this.at + 1) % this.E.stops.length; Object.assign(this, { stop: this.E.stops[this.at], step: 0, tries: 0, uses: 0, want: null, done: false, did: false, rest: null, rounds: this.r() < 0.8 ? 2 : 1, here: null, since: this.w.time, fetched: false, met: false }); this.rooms(); }
  rooms() { const { kind, room } = this.stop; this.p.allowed = kind === 'linger' ? new Set([room]) : this.rest ? new Set([room, ...(room.startsWith('balcony') ? [this.E.own] : [])]) : this.home; }
  near() { const { p } = this, o = p.allowed.has(p.room.id) && p.options().filter(o => o.thing.room === p.room && flat(o.thing.pos, p.pos) < 25).sort((a, b) => b.score - a.score)[0]; if (o) { p.idle = 2 + this.r() * 5; p.goUse(o.thing, o.verb); } return false; }
  again() { const { w, p } = this; if (!this.did || this.rounds < 2) { this.next(); return true; } if (!this.rest) { this.rest = { uses: this.uses, at: w.time }; this.want = null; this.rooms(); } if (this.uses === this.rest.uses && w.time - this.rest.at < 24 && p.options().length) return this.near(); Object.assign(this, { rounds: this.rounds - 1, step: 0, tries: 0, done: false, did: false, rest: null }); this.rooms(); return true; }
  call(room, until) { this.held = until; this.p.allowed = new Set([room]); }
  quirk(id) { return this.E.quirks.find(q => q.id === id); }
  relies(t) { return this.E.habits.some(h => h.steps.some(s => this.things[s.thing] === t)); }

  tick() {
    const { w, p } = this, u = p.using; if (u && u !== this.seen) { this.seen = u; if (u.thing.room.id === this.stop.room || this.rest && p.allowed.has(u.thing.room.id)) this.uses++; if (this.want && u.thing === this.want.thing && u.verb === this.want.verb) { this.done = this.did = true; if (this.want.hold) u.left = this.want.hold * (0.85 + this.r() * 0.3); if (this.stop.kind === 'habit' && !this.step) this.counts[this.stop.habit]++; } }
    this.creditor(); this.meet(); this.lights(); if (this.held) { if (w.time < this.held) return; this.held = 0; this.rooms(); } if (this.trance && (w.time > this.trance.until || p.fleeing)) { Object.assign(p.traits, this.trance.traits); this.trance = null; this.next(); }
    if (!idle(p) || p.idle > TICK + 0.05 || this.trance) return; if (this.guess && w.time > this.guess.at) { const g = this.guess; this.guess = null; return this.lure(g.e, `${this.first} could not read the menu, and guessed.`, () => p.goUse(g.dish, 'eat', { why: g.e }), g.dish.room); } for (let k = 0; k < 8 && this.act(); k++);
  }
  get first() { return this.p.name.split(' ')[0]; }
  act() {
    const { w, p, stop: s } = this; if (s.kind === 'linger') { if (p.room.id === s.room) this.here ??= w.time; if (this.uses < s.uses && w.time - (this.here ?? w.time) < 60 && w.time - this.since < 110) return this.near(); this.next(); return this.stop.kind !== 'linger'; } if (s.kind === 'trance') return this.walk(w.rooms.get(s.room));
    if (this.done || this.tries > 3) { this.step++; this.tries = 0; this.done = false; } const q = this.E.habits[s.habit].steps[this.step]; if (!q) return this.again(); const thing = this.things[q.thing]; this.tries++; if (thing.gone || thing.burning || spent(thing, q.verb) || p.sore(thing, q.verb)) { this.tries = 9; return true; } this.want = { thing, verb: q.verb, hold: q.hold }; p.idle = 1 + this.r() * 1.5; p.goUse(thing, q.verb); return false;
  }
  walk(o) { const { w, p, r } = this, { curious, nervous } = p.traits, at = (a, b, k) => a + (b - a) * (k + r() * 0.3); this.trance = { traits: { curious, nervous }, until: w.time + 80 }; Object.assign(p.traits, { curious: 0, nervous: 0 }); p.goTo({ x: at(o.min.x, o.max.x, 0.35), y: o.min.y, z: at(o.min.z, o.max.z, 0.4) }, { then: () => { p.idle = 15; if (this.trance) this.trance.until = w.time + 14; } }); return false; }

  lure(e, text, go, room) { const { w, p } = this; if (!p.wander || !p.able || p.fleeing || p.goal?.why || w.time - this.lured < 6) return; this.lured = w.time; go(); p.idle = 3; if (e) p.bring(w.emit('drawn', { at: p.pos, who: p, text, cause: e }), room); }
  away() { const at = this.p.room.id, m = this.w.rooms.get(pick(this.r, this.E.rooms.filter(id => id !== at && !id.startsWith('balcony')))); return { m, at: { x: (m.min.x + m.max.x) / 2, y: m.min.y, z: (m.min.z + m.max.z) / 2 } }; }
  creditor() { const { w, p } = this, q = this.quirk('creditor'); const c = q && this.E.people[q.who]; if (!c) return; this.collect(c); const came = c.room === p.room && this.dun !== c.room && this.was === p.room; this.dun = c.room; this.was = p.room; const e = c.goal?.why ?? c.moves.findLast(x => w.time - x.event.time < 40)?.event ?? null; if (!came || !c.able || riding(p) || !e && (p.path.length || w.time - this.lured < 75)) return; this.asks = w.time + 90 + this.r() * 60; const { m, at } = this.away(); this.lure(e, `${this.first} saw ${c.name}, and left.`, () => p.goTo(at, { why: e }), m); }
  collect(c) { const { w, p } = this; this.asks ??= w.time + 30 + this.r() * 40; if (w.time < this.asks || c.room === p.room || w.evening.gathering || !idle(c) || !p.able || !p.using || riding(p) || p.path.length || PRIVATE(p.room.id) || ['kitchen', 'service'].includes(p.room.id)) return; this.asks = w.time + 25; const o = p.room, a = this.r() * Math.PI * 2, into = (v, lo, hi) => Math.min(hi - 0.5, Math.max(lo + 0.5, v)); c.goTo({ x: into(p.pos.x + Math.sin(a) * 2, o.min.x, o.max.x), y: o.min.y, z: into(p.pos.z + Math.cos(a) * 2, o.min.z, o.max.z) }); }
  get guest() { const h = this.stop.kind === 'habit' && this.E.habits[this.stop.habit]; return h && h.friend ? this.E.people[h.friend] : null; }
  meet() { const { p, guest: g } = this, h = this.E.habits[this.stop.habit]; if (!g || !g.wander || !g.able || g.fleeing || g.job || g.goal?.why || riding(g) || this.w.time - this.since > 170) return; const t = this.things[h.steps[0].thing], here = p.using?.thing === t; if (g.using?.thing === t) { g.using.left = Math.max(g.using.left, 2); if (here && !this.met) { this.met = true; p.using.left = Math.max(p.using.left, 12); } return; } if (here && !this.met) p.using.left = Math.max(p.using.left, 2); if (!this.fetched || !g.path.length && !g.using) { this.fetched = true; g.goUse(t, h.steps[0].verb); } }
  lights() { const { w, p } = this, q = this.quirk('dark'), dark = !p.room.outdoors && !w.circuits.get(p.room.circuit).on, f = q && this.things[q.thing]; if (q && dark && !this.wasDark && !riding(p) && !f.gone) { const e = w.events.findLast(x => ['dark', 'fuse_trips'].includes(x.kind)); this.lure(e, `${this.first} did not care for the dark, and made for the fire.`, () => p.goUse(f, 'warm', { why: e }), f.room); } this.wasDark = dark; }

  spoils(e) { return !!this.quirk('mess') && e.room === this.p.room && e.who !== this.p && ['spill', 'shatter', 'burst_open', 'food_ruined'].includes(e.kind); }
  follows(e) {
    const { w, p } = this, thing = e.thing, k = e.kind, dear = this.quirk('treasure'); if (!thing || !p.wander || !p.able || p.fleeing || p.goal?.why || w.time - this.lured < 6 || riding(p)) return null;
    if (this.quirk('music') && MUSIC.includes(thing.type) && ['switched_on', 'ping'].includes(k)) return { thing, verb: 'dance', text: 'heard music, and came to dance.' };
    if (this.quirk('cork') && k === 'launch' && e.what === 'cork') return { thing, verb: 'drink', text: 'heard a cork, and came for a glass.' };
    return dear && thing === this.things[dear.thing] && e.loud > 0 && !this.spoils(e) ? { thing, verb: 'look', text: `went to see who had touched the ${words(thing.type)}.` } : null;
  }
  hear(e) {
    const { w, p } = this, t = e.thing, k = e.kind; if (k === 'message_changed' && this.E.menu && t === this.things[this.E.menu.board]) { const dish = this.things[this.E.menu.dish]; if (dish.gone) return; dish.taintCause = e; this.guess = { e, dish, at: w.time + 8 }; return; }
    if (k === 'drawn' || k === 'uses' || riding(p)) return; const near = e.at && flat(e.at, p.pos) < 40, go = (thing, verb) => () => p.goUse(thing, verb, { why: e }), to = this.follows(e);
    if (to) return this.lure(e, `${this.first} ${to.text}`, go(to.thing, to.verb), to.thing.room);
    if (this.spoils(e)) { const { m, at } = this.away(); return this.lure(e, `${this.first} cannot bear a mess, and left the room.`, () => p.goTo(at, { why: e }), m); }
    if (this.quirk('pills') && e.who === p && ['startled', 'near_miss', 'burnt_hand', 'slipped'].includes(k)) { const m = this.things[this.quirk('pills').thing]; return void w.after(4, () => m.gone || this.lure(e, `${this.first} had a fright, and went to take something for it.`, go(m, 'use'), m.room)); }
    if (k === 'animal_loose' && this.quirk('dog') && e.animal === 'dog') return this.lure(e, `${this.first} went out after the dog.`, go(t, 'pet'), t.room); if (k === 'animal_loose' && this.quirk('beasts') && near) return void w.after(0.6, () => p.able && p.flee(e.at, e));
  }
}

function weatherOn(w, weather, r) {
  const S = SKIES[weather], all = [...w.things.values()], find = type => all.filter(t => t.type === type); w.carry = S.carry; for (const o of w.rooms.values()) if (o.outdoors) o.sight = S.sight;
  if (weather === 'thaw') {
    for (const l of find('frozen_lake')) { const spots = []; for (let i = 0; i < 60 && spots.length < 5; i++) { const a = r() * Math.PI * 2, R = 0.35 + r() * 0.45, q = { x: l.pos.x + Math.sin(a) * l.half.x * R, y: 0, z: l.pos.z + Math.cos(a) * l.half.z * R }; if (spots.every(s => flat(s, q) > 5.6)) spots.push(q); } const e = w.emit('thin_ice', { thing: l }); l.holes = spots.map(at => ({ at, size: 1, cause: e })); }
    for (const t of find('roof_snow')) t.parts['snow guard'].broken = true; for (const t of all) if (t.room.outdoors && !t.def.power && !t.def.flame) t.wet = 0.4;
  }
  if (weather !== 'storm') return; for (const t of all) if (t.room.outdoors && ['candelabra', 'floor_candle'].includes(t.type)) t.lit = false; const box = find('fuse_box')[0];
  const cut = () => { const off = [...w.circuits.values()].filter(c => c.on), e = w.emit('dark', { at: null, room: null }); for (const c of off) c.on = false; w.after(12 + r() * 8, () => { if (!box || box.on) { for (const c of off) if (c.trip === null) c.on = true; w.emit('lights_on', { at: null, room: null, cause: e }); } w.after(70 + r() * 60, cut); }); }; w.after(35 + r() * 40, cut);
}

function follow(w, escort, target, not) {
  if (!escort.able || escort.job || escort.fleeing || escort.goal?.why || escort.using || target.room.id === not || target.onStairs) return; const gap = flat(escort.pos, target.pos) + Math.abs(escort.pos.y - target.pos.y) * 3; if (gap < 4 || (escort.goal && flat(escort.goal.at, target.pos) < 3.5)) return;
  const o = target.room, a = target.yaw + 2.6, into = (v, lo, hi) => Math.min(hi - 0.5, Math.max(lo + 0.5, v)); escort.goTo({ x: into(target.pos.x + Math.sin(a) * 1.8, o.min.x, o.max.x), y: o.min.y, z: into(target.pos.z + Math.cos(a) * 1.8, o.min.z, o.max.z) });
}

export function live(w, contract, { target, guests, staff, things }) {
  const E = { ...contract.evening, people: [target, ...guests] }, r = rng(contract.seed ^ 0xe5e), P = new Programme(w, target, E, things, r), home = new Map(guests.map(g => [g, g.allowed])), escort = E.escort && staff.find(s => s.name === E.escort.name), now = (w.evening = { gathering: null, programme: P, since: w.time, next: 0, until: 0 }); weatherOn(w, contract.weather, r);
  for (const { thing, who } of E.owners) things[thing].owner = E.people[who]; if (E.quirks.some(q => q.id === 'phone')) for (const t of things) if (t.type === 'telephone') t.owner = target; target.drunk = E.drunk; for (const g of guests) g.drunk = E.merry; if (escort) escort.wander = false;
  w.listeners.push(e => { if (e.kind === 'death') { const c = e.room && w.circuits.get(e.room.circuit); e.scene = { dark: !!c && !c.on && w.time - (c.offAt ?? w.time) >= 1, gathering: now.gathering?.room ?? null }; } if (e.kind === 'summoned' && e.to) { if (now.gathering?.by !== e.cause) { now.next = Math.max(now.next, w.time + 150 + r() * 60); begin({ room: e.to.id, by: e.cause }); } if (guests.includes(e.who) && e.who !== P.guest) hold(e.who); } if (!target.dead) P.hear(e); });
  const send = (p, g, used) => { if (!p.wander || !p.able || p.fleeing || p.job || riding(p) || p.goal?.why) return; const o = [...w.things.values()].filter(t => !t.gone && !t.burning && t.room.id === g.room && !used.has(t) && !(t.def.allergen && t.def.allergen === p.traits.allergy)).flatMap(t => t.def.draws.filter(v => g.verbs.includes(v) && (v !== 'smoke' || p.traits.smoker)).map(verb => ({ t, verb }))); if (!o.length) return; const { t, verb } = pick(r, o); used.add(t); p.idle = 2; p.goUse(t, verb); };
  let turn = 0, n = 0, held = []; const hold = p => { held.push(p); p.allowed = new Set([now.gathering.room]); }, end = g => { if (now.gathering !== g) return; for (const p of held) p.allowed = home.get(p); held = []; now.gathering = null; now.since = w.time; }, begin = g => { end(now.gathering); now.gathering = g; now.until = w.time + 42; w.after(42, () => end(g)); };
  const gather = () => { if (now.next - w.time > 0.01) return void w.after(now.next - w.time, gather); const g = { ...E.gather[turn++ % E.gather.length] }, used = new Set(), called = guests.filter(p => r() < 0.8 && p !== P.guest); begin(g); called.forEach((p, i) => { hold(p); w.after(i * 0.35, () => send(p, g, used)); }); if (E.attends && !target.dead && P.stop.kind === 'linger') { P.call(g.room, w.time + 42); send(target, g, used); } now.next = w.time + 150 + r() * 60; w.after(now.next - w.time, gather); }; now.next = w.time + 45 + r() * 50; w.after(now.next - w.time, gather);
  const tick = () => { w.after(TICK, tick); for (const c of w.circuits.values()) if (c.on) c.offAt = null; else c.offAt ??= w.time; if (target.dead) return; P.tick(); target.drunk = Math.max(target.drunk, E.drunk); if (escort && n++ % 3 === 0) follow(w, escort, target, E.escort.not); }; w.after(TICK, tick);
}
