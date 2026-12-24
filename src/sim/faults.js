const SOON = 5;

// Whoever has just put a thing right and sees it fail at once knows that something else is wrong.
const again = (w, p, t, e) => { const x = t && w.events.findLast(x => x.kind === 'repaired' && x.thing === t && x.who === p && x.time <= e.time); return !!x && e.time - x.time < SOON; };
const live = t => !!t?.live && !t.gone;
export const culprit = (w, p, t, e) => (again(w, p, t, e) && w.web(e).map(x => x.thing).find(live)) || null;
export const own = (w, j) => (j.cause.kind === 'fuse_trips' && [...w.things.values()].find(t => t.type === 'fuse_box' && !t.gone)) || j.thing;

// Whoever has had to look for the cause sees the job through to the end, even if they are knocked down on the way.
export function unfinished(w, j) {
  const t = own(w, j), { who: p, first } = j; if (j.role !== 'engineer' || j.tried.has(p)) return false; j.first = null; j.sought ||= !!first;
  if (first ? first === t && j.fixed === t : !j.sought || j.fixed === t) { if (first || !live(t) || !again(w, p, t, t.live.cause)) return false; j.cause = t.live.cause; } j.since = w.time; return true;
}
