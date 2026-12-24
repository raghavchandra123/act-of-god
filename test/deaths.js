import { at, lab, who } from './bench.js';

const uses = (w, p, t, verb, s = 6, hold = 60) => { p.goUse(t, verb); for (let i = 0; i < s * 60 && p.using?.verb !== verb && !p.trapped && !p.dead; i++) w.step(); if (p.using) p.using.left = hold; w.run(1.5); };
const yard = () => lab({ outdoors: true, temp: 8, min: at(-30, 0, -30), max: at(30, 9, 30) });
const small = () => lab({ min: at(-4, 0, -4), max: at(4, 3.4, 4) });
const loose = (w, type, part, x, z) => { w.add(type, at(-20, 0, -20)); const t = [...w.things.values()].at(-1); w.run(0.2); w.shoot(t, part); const a = w.animals[0]; w.run(0.7); Object.assign(a, { path: [], goal: null, bolt: 0, pause: 0, think: 9, inside: null, room: w.roomAt(at(x, 0, z)) }); a.pos.x = x; a.pos.z = z; a.pos.y = 0; return a; };
const balcony = () => { const w = lab({ min: at(-12, 0, 0), max: at(12, 8, 12), outdoors: true }); w.addRoom({ id: 'balcony', min: at(-3, 5, -3), max: at(3, 8, 0), outdoors: true }); return w; };
const inside = (type, verb, parts, o = {}) => () => { const w = lab(), t = w.add(type, at(0, o.y ?? 0, 0), { ...o.with }), p = who(w, 1.5, 2.2, o.who); if (o.drunk) p.drunk = o.drunk; o.near?.(w); uses(w, p, t, verb, 8); for (const n of parts) w.shoot(t, n); return { w, p }; };

export const DEATHS = {
  crushed: {
    chandelier: () => { const w = lab(), c = w.add('chandelier', at(0, 6, 0)), p = who(w, 0, 0); w.run(1.5); w.shoot(c, 'chain'); return { w, p }; },
    barbell: inside('barbell', 'exercise', ['rack pin']),
    'wall bed': () => { const w = lab(), t = w.add('wall_bed', at(0, 0, -12.8)), p = who(w, 0, -9); w.shoot(t, 'spring'); w.run(1); p.pos = at(0, 0, -12.2); w.run(1.5); w.shoot(t, 'counterweight'); return { w, p }; }
  },
  stabbed: { icicles: () => { const w = lab(), t = w.add('icicles', at(0, 3.6, 0)), p = who(w, 5, 0); w.run(0.2); uses(w, p, t, 'admire'); w.shoot(t, 'spikes', at(0, 0, -1)); return { w, p }; } },
  struck: {
    'cream siphon': () => { const w = lab(), t = w.add('cream_siphon', at(0, 0, 0)), p = who(w, 0, 2); w.shoot(t, 'nozzle'); w.run(0.5); p.goUse(t, 'eat'); return { w, p }; }
  },
  electrocuted: {
    puddle: () => { const w = lab(), v = w.add('porcelain_vase', at(0.4, 0, 0)), j = w.add('jukebox', at(0, 0, -0.8)), p = who(w, 0.6, 0.5); w.run(1.5); w.shoot(v, 'body'); w.shoot(j, 'cable'); return { w, p }; },
    'plunge pool': inside('plunge_pool', 'bathe', ['lamp'])
  },
  burned: {
    'sun bed': inside('sun_bed', 'relax', ['timer']),
    hairspray: () => { const w = lab(), t = w.add('hairspray', at(0, 0, 0)), c = w.add('candelabra', at(4, 0, 0)), p = who(w, 0, 1); w.shoot(t, 'nozzle'); uses(w, p, t, 'spray', 4); p.goUse(c, 'admire'); return { w, p }; }
  },
  explosion: {
    'gas and a smoker': () => { const w = lab({ min: at(-3, 0, -3), max: at(3, 3, 3) }), h = w.add('patio_heater', at(-2, 0, -2)), a = w.add('ashtray', at(2, 0, 2)); a.lit = h.lit = false; const p = who(w, 0, 2, { traits: { smoker: true, noNose: true } }); w.shoot(h, 'hose'); w.run(14); p.goUse(a, 'smoke'); return { w, p }; },
    'pressure cooker': () => { const w = lab(), t = w.add('pressure_cooker', at(0, 0, 0)), p = who(w, 6, 6); w.shoot(t, 'relief weight'); w.run(8); p.leave(); p.pos = at(0, 0, 0.8); return { w, p }; }
  },
  smoke: { 'fishing hut': () => { const w = lab({ outdoors: true, temp: -6 }), h = w.add('fishing_hut', at(0, 0, 0)), p = who(w, 0, 3); uses(w, p, h, 'fish', 12); w.shoot(h, 'stovepipe'); w.shoot(h, 'door bolt'); return { w, p }; } },
  scalded: { 'hot tub': inside('hot_tub', 'bathe', ['thermostat'], { drunk: 0.9 }), shower: inside('shower_cabin', 'wash', ['door latch', 'thermostat']), 'hot water bottle': () => { const w = lab(), b = w.add('four_poster_bed', at(0, 0, 0)), t = w.add('hot_water_bottle', at(0.4, b.half.y * 2 + 0.01, 0)), p = who(w, 2, 2); w.shoot(t, 'seam'); w.run(1); p.goUse(b, 'sleep'); return { w, p }; } },
  overheated: { sauna: () => { const w = lab(), t = w.add('sauna_door', at(0, 0, 0)), s = w.add('sauna_stove', at(2, 0, -2)), p = who(w, 0, 2); s.lit = true; w.shoot(s, 'thermostat'); uses(w, p, t, 'open', 5); w.shoot(t, 'handle'); return { w, p }; } },
  drowned: {
    'hot tub': inside('hot_tub', 'bathe', ['jets']),
    bathtub: () => { const w = lab(), t = w.add('bathtub', at(0, 0, 0)), p = who(w, 2, 2); uses(w, p, t, 'relax', 6); p.knock(12, w.emit('test')); return { w, p }; },
    lake: () => { const w = lab({ outdoors: true, temp: -6 }), l = w.add('frozen_lake', at(0, -0.25, 0)), p = who(w, 1, 1); uses(w, p, l, 'skate', 5); for (let i = 0; i < 3; i++) w.shoot(l, 'sheet', at(0, -1, 0), null, { ...p.pos }); return { w, p }; }
  },
  frozen: { freezer: () => { const w = lab(), t = w.add('walk_in_freezer', at(0, 0, 0)), p = who(w, 2, 3); p.goUse(t, 'open'); w.run(3.2); w.shoot(t, 'door latch'); return { w, p }; }, nitrogen: () => { const w = lab(), f = w.add('nitrogen_flask', at(0, 0, 0)), p = who(w, 0.7, 0); w.run(0.5); p.knock(20, null); w.run(1.5); w.shoot(f, 'flask'); return { w, p }; } },
  fell: { balcony: () => { const w = balcony(), r = w.add('balcony_railing', at(0, 5, -0.05), { room: 'balcony' }), p = who(w, 0, -2, { y: 5 }); w.run(0.3); w.shoot(r, 'left bolt'); p.goUse(r, 'lean'); return { w, p }; } },
  'cracked their head': { 'wet floor': () => { const w = lab(), p = who(w, 0, 0), shot = w.emit('shot', { at: at(12, 0, 12) }); w.add('billiard_table', at(-1.9, 0, 0)); w.run(1); p.yaw = Math.PI / 2; p.goal = { at: at(9, 0, 0), run: true }; p.path = [at(9, 0, 0)]; w.after(0.02, () => p.slip(1e6, shot, 1)); return { w, p }; } },
  'caught in the machinery': {
    'steam press': inside('steam_press', 'use', ['hinge']), 'stand mixer': inside('stand_mixer', 'clean', ['switch'], { who: { role: 'cleaner' } }), 'belt massager': inside('belt_massager', 'jiggle', ['drive wheel']), 'shoe polisher': inside('shoe_polisher', 'shine', ['switch']),
    'meat slicer': () => { const w = lab(), b = w.add('steel_worktop', at(0, 0, 0)), t = w.add('meat_slicer', at(0, b.half.y * 2 + 0.01, 0.1)), p = who(w, 1, 2, { role: 'chef' }); w.run(0.4); uses(w, p, t, 'cook', 6); w.shoot(t, 'switch'); return { w, p }; }
  },
  poisoned: { medicine: () => { const w = lab(), m = w.add('medicine_bottle', at(0, 0, 0)), p = who(w, 2, 0); w.shoot(m, 'label'); p.goUse(m, 'use'); return { w, p }; } },
  'allergic reaction': { nuts: () => { const w = lab(), n = w.add('nut_bowl', at(0, 0, 0)), p = who(w, 1, 1, { traits: { allergy: 'nuts', curious: 0, nervous: 0 } }); p.goUse(n, 'eat'); return { w, p }; } },
  stung: { bees: () => { const w = yard(), p = who(w, 6, 0, { traits: { curious: 0, nervous: 0, allergy: 'stings' } }); p.yaw = Math.PI / 2; loose(w, 'beehive', 'lid', 0, 0); return { w, p }; } },
  trampled: { horses: () => { const w = yard(), p = who(w, 0.2, 14); loose(w, 'sleigh', 'harness', 0, 0).yaw = 0; p.yaw = 0; w.emit('shot', { at: at(0, 0, -2), part: 'wall', loud: 0.1 }); return { w, p }; } },
  'shot by a guard': { 'balloon arch': () => { const w = lab(), b = w.add('balloon_arch', at(0, 0, -3)), g = who(w, 0, 2, { role: 'guard', name: 'Bob Drax', traits: { jumpy: 1 } }), p = who(w, 0, -1); w.run(0.5); w.emit('shot', { at: at(1, 1, 2), part: 'wall', dir: at(0, 0, -1) }); w.run(1); w.shoot(b, 'balloons'); return { w, p, also: g }; } },
  beheaded: { guillotine: () => { const w = lab(), t = w.add('trick_guillotine', at(0, 0, 0)), p = who(w, 0, 3); w.shoot(t, 'safety catch'); p.goUse(t, 'volunteer'); return { w, p }; } },
  'put to sleep': { stove: () => { const w = small(), t = w.add('tiled_stove', at(0, 0, -3)), p = who(w, 1, 1); w.shoot(t, 'flue damper'); return { w, p }; } },
  'shot in a duel': { pistols: () => { const w = lab(), c = w.add('duelling_pistols', at(0, 0, -3)), a = who(w, -2, 2), b = who(w, 2, 2, { name: 'Bob Drax' }), v = w.add('porcelain_vase', at(1.4, 0, 1.2)); a.feelings.set(b, -0.6); v.owner = a; v.litres = 0; w.shoot(c, 'lock'); w.shoot(v, 'body'); return { w, p: b, also: a }; } },
  'shot by accident': { pistol: () => { const w = lab(); w.add('writing_desk', at(0, 0, 0)); const c = w.add('duelling_pistols', at(0, 0.81, 0)), p = who(w, 4, 0.4); w.run(1.5); w.shoot(c, 'right pistol'); return { w, p }; } },
  suffocated: { tank: () => { const w = lab(), t = w.add('flotation_tank', at(0, 0, 0)), p = who(w, 3, 2); w.shoot(t, 'air vent'); uses(w, p, t, 'relax', 8); w.shoot(t, 'lid strut'); return { w, p }; }, 'wall bed': () => { const w = lab(), t = w.add('wall_bed', at(0, 0, -12.8)), p = who(w, 3, -8); uses(w, p, t, 'sleep', 10); w.shoot(t, 'spring'); return { w, p }; } },
  choked: { chocolate: () => { const w = lab(), t = w.add('chocolate_box', at(0, 0, 0)), p = who(w, 0, 1); uses(w, p, t, 'eat', 4); w.emit('bang', { at: at(5, 1, 0), loud: 1.4 }); return { w, p }; } },
  'cut their own throat': { razor: inside('shaving_stand', 'shave', ['mirror']) },
  baked: { 'mud bath': inside('mud_bath', 'relax', ['thermostat']) },
  gassed: { 'pool chemicals': () => { const w = lab({ min: at(-5, 0, -5), max: at(5, 4, 5) }), t = w.add('pool_chemicals', at(0, 0, 0)), p = who(w, 3, 0); w.run(1); p.doze(w.emit('test')); w.shoot(t, 'bleach drum'); w.shoot(t, 'acid drum'); return { w, p }; } },
  'burned by chemicals': { 'bath salts': () => { const w = lab(), t = w.add('hot_tub', at(0, 0, 0)), p = who(w, 3, 0); p.drunk = 0.9; t.overdosed = w.emit('overdosed', { thing: t }); p.goUse(t, 'bathe'); return { w, p }; } }
};
