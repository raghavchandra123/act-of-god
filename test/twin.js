const STEP = 0.1, MOVED = 0.5, PLACE = 0.4, TOGETHER = 0.3, AGAIN = 1, THERE = 2.5;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), faces = (p, at) => Math.cos(p.yaw - Math.atan2(at.x - p.pos.x, at.z - p.pos.z)) > 0.95;

// Asks in one world and shoots in a second one of the same making, so nothing the prediction touched can reach what people then do.
// Somebody else is there first (beaten) when they set off sooner and also stand at the hole sooner, not when they run away or come from far off.
// make() returns { w, ... }, ask(made) what drawn() says, fire(made) shoots once. A reaction is half a metre walked because of the shot, or standing turned to the hole, or having been called and standing where the mark says; what the rule writes down does not count.
export function twin(make, ask, fire, { seconds } = {}) {
  const asked = make(), d = ask(asked), who = d?.who ? asked.w.people.indexOf(d.who) : -1, said = d && { who, mood: d.mood, to: d.to && { ...d.to }, shots: d.shots }, besides = (d?.also ?? []).map(a => ({ who: asked.w.people.indexOf(a.who), mood: a.mood, to: a.to && { ...a.to } })), made = make(), { w } = made, p = w.people[who] ?? null;
  const same = w.people.length === asked.w.people.length && w.people.every((q, i) => flat(q.pos, asked.w.people[i].pos) < 1e-9); asked.w.physics.free();
  const start = w.time, long = seconds ?? made.seconds ?? 20, roots = [], shoot = () => { const n = w.events.length; fire(made); roots.push(w.events[n]); }, root = e => (e ? roots.indexOf(w.chain(e)[0]) : -1), seen = new Map(w.people.map(q => [q, { q, walked: 0, was: { ...q.pos }, when: null, there: null, shot: null, how: null, called: null, hurt: null, stopped: false, off: Infinity }])), me = p && seen.get(p), ran = besides.map(a => ({ ...a, s: seen.get(w.people[a.who]) })), sit = (s, to) => { if (s.when !== null && to && !s.q.path.length && Math.abs(s.q.pos.y - to.y) < 1) s.off = Math.min(s.off, flat(s.q.pos, to)); };
  const hole = made.at, room = hole && w.roomAt(hole), before = () => [...seen.values()].filter(s => s !== me && !ran.some(a => a.s === s) && s.when !== null && s.when < me.when - TOGETHER - 1e-6), arrived = () => !hole || me.there !== null || before().every(s => s.q.dead || s.q.fleeing) || before().some(s => s.there !== null);
  shoot(); for (let i = 1; i <= long / STEP; i++) {
    w.run(STEP); if (said?.shots === 2 && i === AGAIN / STEP) shoot(); const now = +(w.time - start).toFixed(1);
    for (const s of seen.values()) {
      const { q } = s, cause = [q.fleeing?.cause, q.goal?.why, q.lure?.phase === 'notice' ? null : q.lure?.cause].find(e => root(e) >= 0), bound = root(q.lure?.cause) >= 0 || root(q.fleeing?.cause) >= 0, step = flat(q.pos, s.was); s.was = { ...q.pos }; if (cause && step < 1) s.walked += step; if (cause) s.called = cause; const to = s === me ? said.to : ran.find(a => a.s === s)?.to, here = !!s.called && !!to && !q.path.length && flat(q.pos, to) < PLACE;
      if (s.when === null && (here || cause && (s.walked >= MOVED || q.lure?.phase === 'look' && !q.path.length && faces(q, q.lure.at)))) Object.assign(s, { when: now, shot: root(s.called), how: q.fleeing ? 'flees' : q.lure ? { afraid: 'walks away', alarmed: 'leaves' }[q.lure.mood] ?? 'is drawn' : s.called.kind });
      if (s.when !== null && s.there === null && hole && !q.fleeing && !q.dead && q.room === room && flat(q.pos, hole) < THERE) s.there = now;
      if (s.hurt === null && (root(q.dead?.event) >= 0 || q.down > 0 && root(q.downCause) >= 0)) Object.assign(s, { hurt: now, stopped: bound || s.bound }); s.bound = bound;
    }
    for (const a of ran) sit(a.s, a.to); if (!me || me.when === null) continue; sit(me, said.to); if (ran.every(a => a.s.when !== null && (!a.to || a.s.off < PLACE)) && (!said.to || me.off < PLACE) && now > me.when + TOGETHER + STEP && arrived()) break;
  }
  const reacted = [...seen.values()].filter(s => s.when !== null).sort((a, b) => a.when - b.when), others = reacted.filter(s => s !== me && !ran.some(a => a.s === s)), ahead = me && me.when !== null && before();
  const verdict = !me ? null : me.when === null ? (me.hurt === null ? 'never' : 'hurt') : ahead.length ? 'later' : others.some(s => s.when <= me.when + TOGETHER + 1e-6) ? 'together' : 'first';
  const beaten = verdict === 'later' && (!hole || ahead.some(s => s.there !== null && (me.there === null || s.there < me.there)));
  return { ...made, said, p, same, reacted, others, verdict, beaten, early: said?.shots === 2 && reacted.some(s => s.shot === 0), off: me?.off ?? null, place: !!me && me.off < PLACE, stopped: !!me?.stopped && !(me.off < PLACE), start, also: ran.map(({ s, mood, to }) => ({ q: s.q, mood, to, when: s.when, off: s.off, place: !to || s.off < PLACE, stopped: s.hurt !== null && !(s.off < PLACE) })) };
}
