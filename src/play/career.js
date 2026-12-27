import { castFor } from '../actors/cast.js';
import { rng } from '../sim/world.js';
import { makeContract, lineOf } from '../sim/contract.js';
import { GADGETS } from '../sim/gadgets.js';
import { KIT } from '../sim/upgrades.js';
import { words } from '../sim/things.js';
import { CLAUSES, others, clauseFor, clauseMet, open } from './clauses.js';
export { CLAUSES, others, clauseMet };

export const RANKS = [
  { name: 'Trainee', at: 0, strictness: 0.8, slots: 3 }, { name: 'Clerk', at: 6000, strictness: 0.92, slots: 3 }, { name: 'Adjuster', at: 18000, strictness: 1.05, slots: 3 }, { name: 'Senior adjuster', at: 40000, strictness: 1.2, slots: 4 }, { name: 'Underwriter', at: 75000, strictness: 1.35, slots: 4 }, { name: 'Partner', at: 130000, strictness: 1.5, slots: 5 }
];
export const VERDICTS = [35, 70];
export const CAUSES = {
  crushed: { noun: 'a crushing', name: 'Crushed', hint: 'Everything heavy in there is held up by something small.' }, stabbed: { noun: 'a stabbing', name: 'Stabbed', hint: 'Swords, antlers and icicles, all on open display.' }, struck: { noun: 'a nasty knock', name: 'Struck', hint: 'Things under pressure travel a surprisingly long way.' },
  electrocuted: { noun: 'an electrocution', name: 'Electrocuted', hint: 'One loose wire, one spilled drink.' }, burned: { noun: 'a burning', name: 'Burned', hint: 'Spirits, curtains and a candle in the wrong place.' }, explosion: { noun: 'an explosion', name: 'Blown up', hint: 'Gas collects quietly until it meets a flame.' }, smoke: { noun: 'a room full of smoke', name: 'Smoke', hint: 'Every fireplace has a damper.' }, scalded: { noun: 'a scalding', name: 'Scalded', hint: 'Very hot water, and someone too drunk or sleepy to notice.' }, overheated: { noun: 'an overlong sauna', name: 'Overheated', hint: 'The sauna door has been known to stick.' },
  drowned: { noun: 'a drowning', name: 'Drowned', hint: 'Baths, tubs, and a lake with thin ice.' }, frozen: { noun: 'a freezing', name: 'Frozen', hint: 'The kitchen has a freezer you can walk into.' }, fell: { noun: 'a fall', name: 'Fell', hint: 'A railing is only as good as its bolts.' }, 'cracked their head': { noun: 'a slip', name: 'Slipped', hint: 'A wet floor, a hurry, and something hard nearby.' }, 'caught in the machinery': { noun: 'a mishap with machinery', name: 'Caught in the machinery', hint: 'Mixers and slicers do not care whose sleeve it is.' },
  poisoned: { noun: 'a poisoning', name: 'Poisoned', hint: 'Medicine relies on people reading the label.' }, 'allergic reaction': { noun: 'an allergic reaction', name: 'Allergic reaction', hint: 'Read the medical file, then the menu.' }, stung: { noun: 'a bee sting', name: 'Stung', hint: 'Somebody up there keeps bees.' }, trampled: { noun: 'a trampling', name: 'Trampled', hint: 'The sleigh comes with horses. Horses come with nerves.' }, 'shot by a guard': { noun: 'a nervous guard', name: 'Shot by a guard', hint: 'The guards are armed, and they jump at noises.' },
  beheaded: { noun: 'a beheading', name: 'Beheaded', hint: 'It is only a magic trick while the safety catch is on.' }, 'put to sleep': { noun: 'a long sleep', name: 'Never woke up', hint: 'A stove with its flue shut gives no warning at all.' },
  'shot in a duel': { noun: 'a duel', name: 'Lost a duel', hint: 'Find two people with a grudge and unlock the pistols.' }, 'shot by accident': { noun: 'a misfire', name: 'Misfire', hint: 'Antique pistols should never be kept loaded.' },
  suffocated: { noun: 'a shortage of air', name: 'Ran out of air', hint: 'Some beds fold away, one bookcase is also a door, and the spa sells silence by the hour.' }, choked: { noun: 'a chocolate', name: 'Choked', hint: 'Never startle anyone who has their mouth full.' }, 'cut their own throat': { noun: 'a close shave', name: 'Close shave', hint: 'Shaving takes a steady hand and a quiet house.' },
  baked: { noun: 'a mud bath', name: 'Baked', hint: 'Mud is only soft while it is lukewarm.' }, gassed: { noun: 'bad air', name: 'Gassed', hint: 'The pool chemicals are kept in separate drums for a reason.' }, 'burned by chemicals': { noun: 'the wrong bath salts', name: 'Chemical burns', hint: 'A small pump decides how much goes in the bath.' }
};

export const fresh = seed => ({ seed, money: 0, spent: 0, kit: {}, done: 0, heat: 0, past: [], ledger: {}, shown: [], best: 0, longest: 0, trained: false, told: [] });
export const rankOf = c => RANKS.findLastIndex(r => c.money >= r.at);
export const strictness = c => RANKS[rankOf(c)].strictness + c.heat * 0.12;
export const loadout = c => { const r = rankOf(c); return { slots: RANKS[r].slots, unlocked: Object.keys(GADGETS).filter(k => GADGETS[k].rank <= r) }; };

const COST = [1000, 2000, 4000], DEARER = 1, rankFor = id => GADGETS[id]?.rank ?? 0;
export const balance = c => c.money - c.spent;
export const stock = c => Object.keys(KIT).filter(id => rankFor(id) <= rankOf(c));
export const nextStep = (c, id) => { const n = c.kit[id] ?? 0, step = KIT[id][n]; return step ? { n: n + 1, text: step.text, price: Math.round((COST[n] * (1 + rankFor(id) * DEARER)) / 100) * 100 } : null; };
export const buy = (c, id) => { const s = stock(c).includes(id) && nextStep(c, id); return s && s.price <= balance(c) ? { ...c, spent: c.spent + s.price, kit: { ...c.kit, [id]: s.n } } : c; };
export const reach = c => stock(c).flatMap(id => { const s = nextStep(c, id); return s && s.price <= balance(c) ? [`${id} ${s.n}`] : []; });
export const told = c => ({ ...c, told: reach(c) }), tempted = c => reach(c).some(k => !c.told.includes(k));

export const nextRank = c => { const r = rankOf(c) + 1, n = RANKS[r]; return n ? { name: n.name, needs: n.at - c.money, gadgets: Object.keys(GADGETS).filter(k => GADGETS[k].rank === r), slots: n.slots - RANKS[r - 1].slots, share: (c.money - RANKS[r - 1].at) / (n.at - RANKS[r - 1].at) } : null; };
export const toolName = t => GADGETS[t]?.name.toLowerCase() ?? words(t);
export const mood = c => (c.heat >= 2 ? 'The inspector has your photograph on the wall.' : c.heat >= 1 ? 'The inspector has asked to see your files.' : c.heat >= 0.3 ? 'The inspector has started to notice you.' : 'The inspector suspects nothing.');
export const habits = c => { const seen = new Map(); for (const p of [...c.past].reverse()) if (p.how !== 'shot' && p.tool) { const k = `${p.how}|${p.tool}`, h = seen.get(k) ?? { how: p.how, tool: p.tool, times: 0 }; h.times++; seen.set(k, h); } return [...seen.values()].sort((a, b) => b.times - a.times); };

const SEEN = 6, dealt = new WeakMap(), memory = o => ({ seed: o.seed, clause: o.clause.id });
export const offers = c => { if (!dealt.has(c)) dealt.set(c, deal(c)); return dealt.get(c); };
function deal(c) {
  const figure = k => castFor({ ...k.target, target: true }).body;
  const r = rng(c.seed * 7919 + c.done * 104729 + 13), level = 1 + rankOf(c), lines = new Set(c.shown.map(o => lineOf(o.seed))), used = new Set(c.shown.map(o => o.clause)), cases = [];
  while (cases.length < 3) { const seed = 1 + Math.floor(r() * 9e6), line = lineOf(seed); if (lines.has(line) || cases.some(({ k: o }) => o.target.crime === line)) continue; const k = makeContract(seed, { level }), first = k.target.name.split(' ')[0]; if (open(k, level - 1, used).length < 3 || cases.some(({ k: o }) => o.target.cover === k.target.cover || o.occasion === k.occasion || o.target.name.split(' ')[0] === first || figure(o) === figure(k)) || (cases.length === 2 && cases.every(({ k: o }) => o.weather === k.weather))) continue; cases.push({ seed, k }); }
  return cases.map(({ seed, k }) => ({ seed, level, clause: clauseFor(r, k, { rank: level - 1, used }) }));
}

export const payout = (offer, result, met) => Math.round(result.pay * (met && result.verdict !== 'murder' ? offer.clause.pays : 1));

function claim(c, offer, result, met) {
  const murder = result.verdict === 'murder', pay = payout(offer, result, met), key = `${result.signature.how}|${result.signature.tool}`, discovered = !murder && !c.ledger[key], was = rankOf(c);
  const ledger = murder ? c.ledger : { ...c.ledger, [key]: { how: result.signature.how, tool: result.signature.tool, times: (c.ledger[key]?.times ?? 0) + 1, best: Math.max(pay, c.ledger[key]?.best ?? 0) } };
  const career = { ...c, money: c.money + pay, done: c.done + 1, heat: Math.max(0, c.heat + (murder ? 1 : result.verdict === 'suspicious' ? 0.35 : -0.5)), past: [...c.past, result.signature].slice(-8), ledger, best: Math.max(c.best, pay), longest: murder ? c.longest : Math.max(c.longest, result.links) }, now = rankOf(career);
  return { career, pay, worth: pay, best: pay, met, discovered, beat: { chain: !murder && c.longest > 0 && result.links > c.longest, pay: !murder && c.best > 0 && pay > c.best }, promoted: now > was ? RANKS[now].name : null, unlocked: Object.keys(GADGETS).filter(k => GADGETS[k].rank > was && GADGETS[k].rank <= now) };
}

export function record(c, offer, result, { met = false } = {}) { const now = claim(c, offer, result, met); return { ...now, career: { ...now.career, shown: [...c.shown, ...offers(c).map(memory)].slice(-SEEN) } }; }

// Another try at a contract that is already on file: only what it is worth above the best try so far is paid, and the best try is the one that stays on file.
export function improve({ career: c, best }, offer, result, { met = false } = {}) {
  const now = claim(c, offer, result, met), { worth } = now, pay = Math.max(0, worth - best), career = { ...c, money: c.money + pay, past: pay ? [...c.past.slice(0, -1), result.signature] : c.past, ledger: now.career.ledger, best: Math.max(c.best, worth), longest: now.career.longest }, was = rankOf(c), rank = rankOf(career);
  return { ...now, career, pay, best: Math.max(best, worth), promoted: rank > was ? RANKS[rank].name : null, unlocked: Object.keys(GADGETS).filter(k => GADGETS[k].rank > was && GADGETS[k].rank <= rank) };
}

const KEY = 'act-of-god', newSeed = () => 1 + Math.floor(Math.random() * 1e6), num = (v, least = 0) => (Number.isFinite(v) ? Math.max(least, v) : least), known = e => typeof e?.how === 'string' && (e.tool == null || typeof e.tool === 'string');
const tidy = c => ({ ...fresh(newSeed()), ...c, seed: Number.isFinite(c.seed) ? c.seed : newSeed(), money: num(c.money), spent: Math.min(num(c.spent), num(c.money)), kit: Object.fromEntries(Object.entries(c.kit ?? {}).filter(([k, n]) => KIT[k] && Number.isInteger(n) && n > 0).map(([k, n]) => [k, Math.min(3, n)])), done: Math.floor(num(c.done)), heat: num(c.heat), best: num(c.best), longest: num(c.longest), trained: c.trained === true, told: Array.isArray(c.told) ? c.told.filter(k => typeof k === 'string') : [], shown: Array.isArray(c.shown) ? c.shown.filter(o => Number.isInteger(o?.seed) && typeof o.clause === 'string').slice(-SEEN) : [], past: Array.isArray(c.past) ? c.past.filter(known).slice(-8) : [], ledger: Object.fromEntries(Object.entries(c.ledger ?? {}).filter(([, e]) => known(e)).map(([k, e]) => [k, { ...e, times: num(e.times, 1), best: num(e.best) }])) });
export const keeping = { trouble: null };
export const save = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); if (keeping.trouble === 'blocked') keeping.trouble = null; } catch { keeping.trouble = 'blocked'; } };
export function load() {
  let text, c = null; try { text = localStorage.getItem(KEY); } catch { keeping.trouble = 'blocked'; return fresh(newSeed()); }
  if (text !== null) { try { c = JSON.parse(text); } catch (e) { if (!(e instanceof SyntaxError)) throw e; } if (c && typeof c === 'object' && !Array.isArray(c)) return tidy(c); keeping.trouble = 'unreadable'; }
  c = fresh(newSeed()); save(c); return c;
}
