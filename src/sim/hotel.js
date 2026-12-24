const R = (id, name, area, x0, x1, y0, y1, z0, z1, more = {}) => ({ id, name, area, min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 }, ...more });

export const ROOMS = [
  R('service', 'Boiler room', ['service'], -40, -30, 0, 4.4, -12, 0),
  R('kitchen', 'Kitchen', ['kitchen'], -30, -18, 0, 4.4, -12, 0),
  R('dining', 'Dining room', ['dining'], -18, -4, 0, 4.4, -12, 0),
  R('hall', 'Great hall', ['hall'], -4, 11, 0, 9.4, -14, 0, { hang: 7.7 }),
  R('bar', 'Bar', ['bar'], 11, 21, 0, 4.4, -12, 0),
  R('spa', 'Spa', ['spa'], 21, 34, 0, 4.4, -12, 0),
  R('library', 'Library', ['library'], -30, -17, 5, 8.8, -12, 0),
  R('suite_w', 'West suite', ['suite'], -17, -4, 5, 8.8, -12, 0),
  R('suite_e', 'East suite', ['suite'], 11, 22, 5, 8.8, -12, 0),
  R('suite_r', 'Royal suite', ['suite'], 22, 34, 5, 8.8, -12, 0),
  R('balcony_w', 'West balcony', [], -17, -4, 5, 9.8, 0, 2.2, { outdoors: true, balcony: true, solids: [[-17, -12, 5, 6.1, 2.1, 2.18], [-9, -4, 5, 6.1, 2.1, 2.18], [-17.04, -16.96, 5, 6.1, 0.1, 2.2], [-4.04, -3.96, 5, 6.1, 0.1, 2.2]] }),
  R('balcony_e', 'East balcony', [], 11, 22, 5, 9.8, 0, 2.2, { outdoors: true, balcony: true, solids: [[11, 15, 5, 6.1, 2.1, 2.18], [18, 22, 5, 6.1, 2.1, 2.18], [10.96, 11.04, 5, 6.1, 0.1, 2.2], [21.96, 22.04, 5, 6.1, 0.1, 2.2]] }),
  R('balcony_r', 'Royal balcony', [], 22, 34, 5, 9.8, 0, 2.2, { outdoors: true, balcony: true, solids: [[22, 23.5, 5, 6.1, 2.1, 2.18], [26.5, 29.5, 5, 6.1, 2.1, 2.18], [32.5, 34, 5, 6.1, 2.1, 2.18], [33.96, 34.04, 5, 6.1, 0.1, 2.2]] }),
  R('terrace', 'Terrace', ['terrace'], -40, 34, 0, 18, 0, 16, { outdoors: true, solids: [[-40, -7, 0, 1.1, 15.64, 15.96], [-3, 34, 0, 1.1, 15.64, 15.96]] }),
  R('lake', 'Frozen lake', ['lake'], -30, 20, 0, 12, 16, 48, { outdoors: true }),
  R('station', 'Cable car station', ['station'], 34, 44, 0, 12, -6, 16, { outdoors: true, solids: [[36.5, 43.5, -0.8, 0, 17, 48]] })
];

export const LINKS = [
  ['service', 'kitchen', { x: -30, y: 0, z: -2.4 }], ['kitchen', 'dining', { x: -18, y: 0, z: -6 }], ['dining', 'hall', { x: -4, y: 0, z: -2.6 }], ['hall', 'bar', { x: 11, y: 0, z: -2.6 }], ['bar', 'spa', { x: 21, y: 0, z: -6 }],
  ['kitchen', 'terrace', { x: -24, y: 0, z: 0 }], ['dining', 'terrace', { x: -11, y: 0, z: 0 }], ['hall', 'terrace', { x: 3.5, y: 0, z: 0 }], ['bar', 'terrace', { x: 16, y: 0, z: 0 }], ['spa', 'terrace', { x: 28, y: 0, z: 0 }],
  ['library', 'suite_w', { x: -17, y: 5, z: -6 }], ['suite_e', 'suite_r', { x: 22, y: 5, z: -6 }],
  ['hall', 'suite_w', { x: -3.2, y: 0, z: -4.9 }, { x: -3.95, y: 5, z: -11.3, top: -10.35 }], ['hall', 'suite_e', { x: 10.2, y: 0, z: -4.9 }, { x: 10.95, y: 5, z: -11.3, top: -10.35 }], ['kitchen', 'library', { x: -29.2, y: 0, z: -4.4 }, { x: -29.2, y: 5, z: -10.8, top: -10.3 }],
  ['suite_w', 'balcony_w', { x: -10.5, y: 5, z: 0 }], ['suite_e', 'balcony_e', { x: 16.5, y: 5, z: 0 }], ['suite_r', 'balcony_r', { x: 28, y: 5, z: 0 }],
  ['terrace', 'lake', { x: -5, y: 0, z: 16 }, null, 4], ['terrace', 'station', { x: 34, y: 0, z: 8 }, null, 16]
];

const Z = (x0, x1, y0, y1, z0, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y: y0, h: y1 - y0 });
export const PLACED = { frozen_lake: { x: -5, y: -0.25, z: 32 }, cable_car: { x: 40, y: 0.02, z: -1 }, hotel_sign: { x: 3.5, y: 9.2, z: 0.6 } };
const RISE = 7.5 * 1.5 / 40;
export const KEEP_CLEAR = { hall: [Z(-4, -2.3, 0, 7.4, -12.4, -3.8), Z(9.3, 11, 0, 7.4, -12.4, -3.8)], kitchen: [Z(-30, -28.3, 0, 4.4, -11.8, -3.4)], library: [Z(-30, -28.3, 5, 8.8, -11.9, -4)], suite_w: [Z(-6, -4, 5, 8.8, -12, -10.2)], suite_e: [Z(11, 13, 5, 8.8, -12, -10.2)], station: [Z(38.4, 41.6, 0, 12, -2.8, 1.2), ...Array.from({ length: 74 }, (_, i) => { const z = 1.2 + i / 5; return Z(38.4, 41.6, Math.max(0, PLACED.cable_car.y + RISE * (z - PLACED.cable_car.z - 1.6) - 0.1), 12, z, z + 0.2); })] };

export const BANKS = [[19, 28.5, 10.9], [18, 19, 12.4], [28.5, 34, 12.9], [15, 19, 13.3], [-40, -34, 12.4], [-34, -27, 13.4], [34, 44, 13.6]].map(([a, b, z]) => ({ x: [a, b], z: [z, 16] })), RAILING = [[-40, -7], [-3, 34]].flatMap(x => [{ x, z: [6.9, 9.9] }, { x, z: [15, 16] }]), SHORE = { x: -5, z: 32.5, hx: 25.5, hz: 16.4 };
export const NEVER_BARE = { terrace: [[15, 34]] };
export const EXIT = { x: 3, y: 0, z: 13 };

export const RIDGE = { x: 3.5, y: 16.25, z: [0.8, 2.1] };
export const POSTS = [{ x: -40, foot: 0, top: 4.4 }, { x: -30, foot: 0, top: 8.8 }, { x: -18, foot: 0, top: 4.5 }, { x: -17, foot: 4.95, top: 8.8 }, { x: -4, foot: 0, top: 9.4 }, { x: 11, foot: 0, top: 9.4 }, { x: 21, foot: 0, top: 4.5 }, { x: 22, foot: 4.95, top: 8.8 }, { x: 34, foot: 0, top: 8.8 }];
export const EDGES = [
  { over: 'terrace', x: [-30.6, -17.2], y: 8.85, z: 1.6, eaves: true, snow: 1.45 }, { over: 'balcony_w', x: [-17, -4], y: 8.85, z: 1.6, eaves: true, snow: 1.45 }, { over: 'balcony_e', x: [11, 22], y: 8.85, z: 1.6, eaves: true, snow: 1.45 }, { over: 'balcony_r', x: [22, 34], y: 8.85, z: 1.6, eaves: true, snow: 1.45 }, { over: 'terrace', x: [-40, -30.4], y: 4.45, z: 1, eaves: true, snow: 1.2 },
  { over: 'terrace', x: [-17, -4.4], y: 4.7, z: 2.2 }, { over: 'terrace', x: [11.4, 22], y: 4.7, z: 2.2 }, { over: 'terrace', x: [22, 33.6], y: 4.7, z: 2.2 }, { over: 'terrace', x: [-29.6, -18.4], y: 4.6, z: 0.28 }
];

export const ALWAYS = {
  service: ['fuse_box', 'boiler', 'steel_worktop', ['generator', 'steam_press', 'laundry_cart']], kitchen: ['gas_hob', 'dumbwaiter', 'steel_worktop', ['deep_fryer', 'walk_in_freezer', 'dishwasher']], dining: ['banquet_table', ['banquet_table', 'carving_station', 'dessert_trolley']], hall: ['lift', 'fireplace', 'chandelier', ['banquet_table', 'writing_desk'], 'telephone'],
  bar: ['back_bar', 'bar_counter', 'bar_stool'], spa: [['hot_tub', 'hot_tub', 'plunge_pool'], ['sauna_stove', 'sauna_stove', 'treadmill']], library: ['bookcase', 'writing_desk'], suite_w: ['four_poster_bed'], suite_e: ['four_poster_bed'], suite_r: ['four_poster_bed'],
  balcony_w: ['balcony_railing'], balcony_e: ['balcony_railing'], balcony_r: ['balcony_railing', 'balcony_railing'], terrace: ['hotel_sign', ['icicles', 'roof_snow'], ['string_lights', 'stone_gargoyle', 'icicles']], lake: ['frozen_lake'], station: ['cable_car']
};
export const COUNT = { service: 7, kitchen: 11, dining: 15, hall: 22, bar: 12, spa: 12, library: 12, suite_w: 14, suite_e: 13, suite_r: 15, balcony_w: 4, balcony_e: 4, balcony_r: 4, terrace: 12, lake: 4, station: 3 };
export const LEAST = { rolls: 3, tips: 20, cuts: 5 };
export const SETS = { suit_of_armour: [1, 2], dining_chair: [3, 5], bar_stool: [2, 4], bookcase: [2, 3], dinner_plate: [2, 4], wine_glass: [2, 4] };
export const COPIES = { suit_of_armour: 2, grand_piano: 1, wedding_cake: 1, weathervane: 1, stone_gargoyle: 2, suitcase: 2, chandelier: 4, plinth: 7, writing_desk: 4, banquet_table: 4, bookcase: 2, leather_armchair: 4, wardrobe: 2, dressing_table: 3, bathtub: 3, water_heater: 2, minibar: 3, patio_heater: 3, icicles: 4, roof_snow: 3, telephone: 4, string_lights: 2, long_curtains: 3, ceiling_fan: 3 };
export const PAIRS = { sauna_stove: 'sauna_door', sauna_door: 'sauna_stove' };
export const NOT_DRAWN = new Set(['frozen_lake', 'cable_car', 'balcony_railing', 'lift', 'halberd', 'hotel_sign', 'back_bar', 'bar_counter']);

const SUITES = ['suite_w', 'suite_e', 'suite_r'], BALCONIES = ['balcony_w', 'balcony_e', 'balcony_r'], INDOORS = ['hall', 'dining', 'bar', 'library', ...SUITES];
export const HOME = {
  long_curtains: ['dining', 'bar', 'library', ...SUITES], window_box: BALCONIES, bay_window: ['terrace'], banquet_table: ['dining', 'hall', 'kitchen', 'terrace'], billiard_table: ['bar', 'hall', 'library'], writing_desk: ['library', 'hall', 'service', 'spa', ...SUITES], safe: ['library', 'service', 'suite_r'],
  skis: ['hall', 'service', 'terrace', 'lake', 'station'], ladder: ['terrace', 'service'], luggage_trolley: ['hall', 'station', 'terrace', 'service'], firewood_stack: ['hall', 'library', 'service', 'station', 'terrace', ...BALCONIES], barbell: ['spa', 'service'], cleaning_cart: ['service', 'hall', 'spa', 'kitchen', ...SUITES],
  plinth: ['spa', 'terrace', 'kitchen', 'service', ...INDOORS, ...BALCONIES], fireworks_crate: ['terrace', 'service', 'station'], snowman: ['terrace', 'lake', 'station', ...BALCONIES], sleigh: ['terrace', 'lake', 'station'], snowmobile: ['terrace', 'station', 'lake'], snow_cannon: ['terrace', 'station', 'lake'], bird_table: ['terrace', 'lake', 'station', ...BALCONIES],
  patio_heater: ['terrace', 'station', ...BALCONIES], dog_kennel: ['terrace', 'station'], flagpole: ['terrace', 'station'], icicles: ['terrace', ...BALCONIES], roof_snow: ['terrace', ...BALCONIES], string_lights: ['terrace', ...BALCONIES], security_camera: ['service', 'hall', 'bar', 'kitchen', 'dining'], fire_alarm: ['service', 'kitchen', 'hall', 'dining', 'spa', 'library'],
  sprinkler: ['service', 'kitchen', 'dining', 'bar', 'spa', 'library'], fire_extinguisher: ['kitchen', 'service', 'bar', 'spa', 'hall'], cooking_oil_drum: ['kitchen', 'service'], flour_sacks: ['kitchen', 'service'], sandbag: ['hall', 'service'], spotlight: ['hall', 'service', 'bar', 'dining'], library_ladder: ['library', 'service'], confetti_cannon: ['hall', 'dining', 'bar', 'terrace', 'service']
};
const ROUND = ['porcelain_vase', 'marble_bust', 'candelabra', 'oil_painting', 'mirror', 'gramophone', 'champagne_bottle', 'telephone', 'ashtray', 'serving_tray', 'flower_centrepiece', 'secret_letter', 'grandfather_clock', 'ceiling_fan', 'chandelier', 'nut_bowl', 'gift_pile', 'desk_lamp', 'floor_candle', 'stag_head', 'crossed_swords', 'cello', 'music_stand', 'chess_set', 'globe', 'humidor', 'leather_armchair'];
const PARTY = ['balloon_arch', 'speaker_stack', 'jukebox', 'disco_ball', 'rope_barrier', 'champagne_tower', 'chocolate_fountain', 'oyster_platter', 'ice_sculpture', 'aquarium', 'television', 'dartboard', 'whisky_cask', 'stuffed_bear', 'grand_piano', 'telescope', 'wine_glass', 'ice_bucket', 'suit_of_armour'];
const BEDROOM = [...ROUND, 'suitcase', 'telescope', 'incense_burner', 'bath_oil', 'towel_stack', 'ice_bucket', 'wine_glass', 'pepper_mill', 'suit_of_armour'];
const BALCONY = ['telescope', 'floor_candle', 'suitcase', 'champagne_bottle', 'ashtray', 'porcelain_vase', 'marble_bust', 'music_stand', 'bar_stool', 'leather_armchair', 'gift_pile', 'secret_letter'];
export const ALSO = {
  hall: [...ROUND, ...PARTY, 'dessert_trolley', 'minibar'], dining: [...ROUND, ...PARTY], bar: [...ROUND, ...PARTY, 'minibar'], library: [...ROUND, 'stuffed_bear', 'suit_of_armour', 'whisky_cask', 'telescope', 'champagne_tower', 'television', 'minibar', 'grand_piano'], suite_w: BEDROOM, suite_e: BEDROOM, suite_r: [...BEDROOM, 'champagne_tower', 'grand_piano', 'aquarium'],
  spa: ['porcelain_vase', 'marble_bust', 'mirror', 'telephone', 'flower_centrepiece', 'aquarium', 'ceiling_fan', 'television', 'champagne_bottle', 'serving_tray', 'oyster_platter', 'ice_sculpture', 'floor_candle', 'gramophone', 'nut_bowl', 'leather_armchair', 'bathtub', 'ice_bucket', 'oil_painting', 'minibar', 'grandfather_clock'],
  kitchen: ['champagne_bottle', 'oyster_platter', 'serving_tray', 'soup_tureen', 'dinner_plate', 'wedding_cake', 'chocolate_fountain', 'dessert_trolley', 'carving_station', 'nut_bowl', 'fondue_pot', 'pepper_mill', 'whisky_cask', 'telephone', 'ice_sculpture', 'ice_bucket', 'laundry_cart', 'champagne_tower'],
  service: ['whisky_cask', 'suitcase', 'gift_pile', 'gramophone', 'telephone', 'water_heater', 'dishwasher', 'stag_head', 'oil_painting', 'speaker_stack', 'globe', 'floor_candle', 'fire_blanket', 'minibar', 'towel_stack', 'desk_lamp', 'champagne_bottle'],
  terrace: ['ice_sculpture', 'telescope', 'gift_pile', 'speaker_stack', 'music_stand', 'rope_barrier', 'christmas_tree', 'balloon_arch', 'whisky_cask', 'champagne_tower', 'champagne_bottle', 'candelabra', 'flower_centrepiece', 'floor_candle'], lake: ['ice_sculpture', 'rope_barrier', 'gift_pile', 'speaker_stack', 'christmas_tree', 'telescope'], station: ['suitcase', 'rope_barrier', 'gift_pile', 'whisky_cask', 'cleaning_cart', 'fire_pit', 'christmas_tree'],
  balcony_w: BALCONY, balcony_e: BALCONY, balcony_r: BALCONY
};
