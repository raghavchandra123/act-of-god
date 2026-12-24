import { makeContract } from '../src/sim/contract.js';
import { furnish } from '../src/sim/furnish.js';
import { planNight } from '../src/sim/evening.js';
import { rng } from '../src/sim/world.js';

export const nights = Array.from({ length: 600 }, (_, i) => ({ seed: 1 + i * 7919, night: planNight(rng(1 + i * 7919)) }));
const count = (list, key, v) => list.filter(h => h.night[key] === v).length, chosen = [];
for (const h of nights) if (count(chosen, 'occasion', h.night.occasion) < 2 && !chosen.some(o => o.night.occasion === h.night.occasion && o.night.weather === h.night.weather)) chosen.push(h);
for (const h of nights) if (!chosen.includes(h) && count(chosen, 'weather', h.night.weather) < 4) chosen.push(h);
export const HOTELS = chosen.length;

const house = i => { const h = chosen[i]; h.placements ??= furnish(rng(h.seed ^ 0xf00d), h.night); return h; }, told = new Map();
export const evening = (i, n = i, level = 1) => { const k = `${i} ${n} ${level}`; if (!told.has(k)) told.set(k, makeContract(1 + i * 104729 + n * 7919, { level, hotel: house(i) })); return told.get(k); };
export const evenings = each => Array.from({ length: each * HOTELS }, (_, k) => evening(k % HOTELS, Math.floor(k / HOTELS), 1 + (k + Math.floor(k / HOTELS)) % 6));
export const seek = (ok, when = () => true) => { const open = chosen.map((h, i) => i).filter(i => when(chosen[i].night)).sort((a, b) => !!chosen[b].placements - !!chosen[a].placements); for (const i of open) for (let n = 0; n < 60; n++) { const c = evening(i, n); if (ok(c)) return c; } throw new Error('no such evening in any of the hotels'); };
