import { hitch } from './animals.js';
import { SHY, earshot, fright, hearing } from './fright.js';

const DISTURBED = new Set(['snap', 'scatter', 'burst_open', 'knocked_off', 'topple', 'fall', 'crash', 'rattle', 'dragged']);

export function letOut(w, t, cause) { if (t.def.animals && !t.fled) t.fled = w.emit('animal_loose', { thing: t, animal: t.def.animals, cause }); }

export function rules(w, e) {
  const t = e.thing; if (t?.def.animals && !t.def.tied && e.cause && DISTURBED.has(e.kind)) letOut(w, t, e);
  if (e.at) frighten(w, e);
}

const home = t => t.def.animals && !t.fled && !t.gone;

function frighten(w, e) {
  for (const a of [...w.animals]) a.hears(e); if (!earshot(w, e)) return;
  const near = [...w.things.values()].filter(t => (home(t) || SHY[t.type]) && !t.gone && hearing(w, e, t.room, t.pos)); if (!near.length) return; const ours = w.chain(e).some(c => c.kind === 'shot' || c.kind === 'gadget');
  w.after(0.05, () => { for (const t of near) { if (t.gone) continue; if (SHY[t.type]) shy(w, t, e, ours); else if (ours && home(t)) alarm(w, t, e); } });
}

function shy(w, t, e, ours) {
  if (e.thing === t || !ours && !t.moving) return; const f = fright(w, e, t, x => x.thing === t && x.kind !== 'shot'); if (f) SHY[t.type](w, t, e, f);
}

function alarm(w, t, e) {
  const kind = t.def.animals; if (kind === 'crows') return letOut(w, t, e); if (!t.def.tied || t.strained > w.time) return; t.strained = w.time + 3;
  if (kind !== 'horses') return void w.emit('strains', { thing: t, animal: kind, loud: 0.25, cause: e });
  if (w.people.some(p => p.using?.thing === t)) t.spooked ??= e; else if (!w.animals.some(a => a.harness === t)) hitch(w, t, e);
}
