import { World, rng } from './world.js';
import { Person } from './person.js';
import { SKIES, planNight, planEvening, guestRooms, guestLikes, live } from './evening.js';
import { furnish } from './furnish.js';
import { ROOMS, LINKS, EXIT } from './hotel.js';
import { makeBeds } from './habits-backrooms.js';
import { giveStool } from './stools.js';
import { within } from './quarrel.js';
import { begin } from './attention.js';

const FIRST = ['Ottoline', 'Casimir', 'Beatrix', 'Lucian', 'Priya', 'Tobias', 'Ingrid', 'Rafael', 'Mei', 'Augustin', 'Zadie', 'Leopold', 'Noor', 'Bastian', 'Cordelia', 'Emeka', 'Yuki', 'Magnus', 'Delphine', 'Anton', 'Saoirse', 'Farid', 'Hester', 'Milos'];
const LAST = ['Vantongeren', 'Ashdown', 'Quill', 'Okonjo-Reyes', 'Hartzenbusch', 'Lindqvist', 'Pemberley', 'Drax-Moreau', 'Szabo', 'Whitlock', 'Castellane', 'Oyelaran', 'Brandt', 'Novikova', 'Fairweather', 'Mirza', 'Tanaka', 'Rothmere', 'Delacroix', 'Van Aldin', 'Strand', 'Bellweather', 'Osei', 'Kaltenbach'];
const CRIMES = ['sold the same lifeboat to nine cruise lines', 'runs a charity for orphans who do not exist', 'patented a medicine and then hid the cure', 'insured a dam, then opened it', 'sells fake smoke alarms to hospitals', 'blackmails half the guests in this hotel', 'swapped a national museum\'s collection for copies', 'evicted a village to build a golf course', 'fixed the safety tests on a children\'s ride', 'sold a warlord his third navy'];
const COVERS = ['philanthropist', 'art dealer', 'pharmaceutical heir', 'retired general', 'luxury developer', 'wellness guru', 'opera patron', 'shipping magnate', 'celebrity chef', 'hedge fund founder'];
const ALLERGY = ['nuts', 'shellfish', 'pollen', 'stings'];

const pick = (r, a) => a[Math.floor(r() * a.length)];
const shuffle = (r, a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// The line comes from the number itself, so the desk can tell what it has shown before it builds a whole hotel. The draw stays, or every other detail of every contract would move.
export const lineOf = seed => CRIMES[seed % CRIMES.length];

export function makeContract(seed, { level = 1, hotel = null } = {}) {
  const r = rng(seed), first = shuffle(r, FIRST), names = shuffle(r, LAST).slice(0, first.length).map((l, i) => `${first[i]} ${l}`), night = hotel?.night ?? planNight(r), { weather, occasion } = night, placements = hotel?.placements ?? furnish(rng(seed ^ 0xf00d), night);
  const traits = () => ({ curious: +r().toFixed(2), nervous: +r().toFixed(2), clumsy: +(r() * 0.6).toFixed(2), likes: guestLikes(r), smoker: r() < 0.3, allergy: r() < 0.2 ? pick(r, ALLERGY) : null });
  const guests = names.slice(1, 9 + Math.min(level, 4) + (occasion.more ?? 0)).map(name => { const rooms = guestRooms(r, weather); return { name, role: 'guest', traits: traits(), rooms, start: pick(r, rooms) }; }), { brief, ...evening } = planEvening(r, { name: names[0], night, placements, guests: guests.map(g => g.name), bodyguard: names.at(-1) });
  const target = { name: names[0], role: 'guest', cover: pick(r, COVERS), crime: (r(), lineOf(seed)), traits: { ...traits(), curious: +(0.3 + r() * 0.4).toFixed(2), nervous: +(0.1 + r() * 0.5).toFixed(2), ...evening.nerves, likes: evening.likes, smoker: evening.smoker || evening.likes.includes('smoke'), allergy: evening.allergy }, rooms: evening.rooms, start: evening.stops[0].room };
  const duty = [['engineer', 'service'], ['cleaner', 'hall'], ['cleaner', 'dining'], ['chef', 'kitchen'], ...Array.from({ length: 1 + Math.ceil(level / 2) }, (_, i) => ['guard', i ? 'terrace' : 'hall']), ...(occasion.extra ?? []).map(role => [role, 'dining'])].filter(([role]) => role !== occasion.missing), shift = ([role, start], name, jumpy) => ({ name, role, traits: { ...traits(), jumpy: role === 'guard' ? jumpy : 0, smoker: false, allergy: null }, start });
  const staff = duty.map((d, i) => shift(d, names[14 + i], +r().toFixed(2))); if (evening.escort) { const s = shift(['guard', target.start], evening.escort.name, 0.2); s.traits.curious = 0.8; staff.push(s); }
  const dossier = [`${target.name}, ${target.cover}, ${target.crime}.`, brief.night, ...brief.habits, ...brief.weaknesses, ...brief.company]; return { seed, level, weather, occasion: occasion.id, target, guests, staff, grudges: evening.feuds, placements, evening, brief, dossier };
}

// What a letter could make of somebody who has come to this telephone.
const temptation = (w, t) => { const near = within(w, t); return near.has('blade') * 2 + near.has('heavy') + [...w.things.values()].some(o => o.type === 'secret_letter' && o.room === t.room) * 2; };

export function buildWorld(contract) {
  const world = new World({ seed: contract.seed }), out = SKIES[contract.weather].temp; for (const r of ROOMS) world.addRoom({ ...r, temp: r.outdoors ? out : 20 }); for (const [a, b, at, end, width] of LINKS) { const l = world.link(a, b, at, width ? { width } : {}); if (end) l.end = end; } world.exit = EXIT; world.addWall({ x: 0, y: -0.9, z: 10 }, { x: 160, y: 0.5, z: 130 }); world.weather = contract.weather;
  const things = contract.placements.map(p => world.add(p.type, p.at, { yaw: p.yaw, room: p.room })), r = rng(contract.seed ^ 0x5eed); for (const t of things) if (t.def.stool) giveStool(world, t); makeBeds(world);
  const spawn = d => { const room = world.rooms.get(d.start), by = things[d.beside]; let at = null; for (let i = 0; i < 160 && !at; i++) { const q = { x: room.min.x + 0.6 + r() * (room.max.x - room.min.x - 1.2), y: room.min.y, z: room.min.z + 0.6 + r() * (room.max.z - room.min.z - 1.2) }; if ((!by || i > 120 || Math.hypot(q.x - by.pos.x, q.z - by.pos.z) < 4 + Math.min(2, by.half.x)) && !world.near({ ...q, y: q.y + 0.5 }, 0.45).length) at = q; } const p = new Person(world, { ...d, traits: { ...d.traits }, at: at ?? { x: room.min.x + 0.6, y: room.min.y, z: room.max.z - 0.6 }, target: d === contract.target, allowed: d.rooms ? new Set(d.rooms) : null }); if (!d.rooms) p.allowed = new Set([...world.rooms.keys()].filter(k => !['lake', 'station'].includes(k))); world.people.push(p); return p; };
  const target = spawn(contract.target), guests = contract.guests.map(spawn), staff = contract.staff.map(spawn), all = [target, ...guests]; for (const [a, b, v] of contract.grudges) if (all[a] && all[b] && a !== b) all[a].feelings.set(all[b], v);
  const phones = [...world.things.values()].filter(t => t.type === 'telephone'); const rival = guests[contract.evening.rival - 1], his = phones.slice(1).map(t => ({ t, worth: temptation(world, t) })).sort((a, b) => b.worth - a.worth)[0]?.t; phones.forEach((p, i) => (p.owner = i === 0 ? target : p === his ? rival : guests[i % guests.length])); live(world, contract, { target, guests, staff, things }); if (!contract.lesson || contract.lesson === 'free') begin(world); return { world, target, guests, staff };
}
