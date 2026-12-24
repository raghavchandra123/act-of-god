import { ownPhone } from '../sim/lure.js';

export function haunts(w, target, most = 2) {
  const P = w.evening?.programme, out = []; if (!P || target.dead) return out; const phone = P.quirk('stolid') ? ownPhone(w, target) : null; if (phone) out.push({ thing: phone, verb: 'answer', part: 'bell', own: true }); const { stops, habits } = P.E, busy = [target.using?.thing, target.goal?.use];
  for (let i = 0; i < stops.length && out.length < most; i++) {
    const { kind, habit } = stops[(P.at + i) % stops.length]; if (kind !== 'habit') continue; const { steps } = habits[habit], { thing: n, verb } = steps.reduce((a, b) => ((b.hold ?? 0) > (a.hold ?? 0) ? b : a)), thing = P.things[n];
    if (!thing.gone && !thing.burning && !busy.includes(thing) && !out.some(o => o.thing === thing)) out.push({ thing, verb });
  } return out;
}
