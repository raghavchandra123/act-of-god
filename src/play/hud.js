import { describe, touch, doing, creature } from './describe.js';
import { clauseMet, strictness } from './career.js';
import { SCOPE } from './view.js';
import { inspect } from '../sim/inspector.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const TICKS = [-4, -3, -2, -1, 1, 2, 3, 4], EDGE = Math.round(500 * SCOPE) - 15;
const RETICLE = `<svg id="reticle" viewBox="-500 -500 1000 1000" fill="none" stroke="#05080f" stroke-width="1.5"><path d="M-${EDGE} 0H-26M26 0H${EDGE}M0 -${EDGE}V-26M0 26V${EDGE}"/><path stroke-width="5" d="M-${EDGE} 0H-250M250 0H${EDGE}M0 ${EDGE}V250"/>${TICKS.map(t => `<path d="M${t * 50} -6V6M-6 ${t * 50}H6"/>`).join('')}<circle r="2.4" fill="#d8323e" stroke="none"/></svg>`;
const MODES = { still: 'Time stopped. Look around, then fire or press Space', focus: 'Holding your breath', fast: 'Passing the time' };

export const clauseNow = (offer, world, victim, result) => result.verdict !== 'murder' && clauseMet(offer, { world, victim, result });
export const filing = r => { const n = r.evidence.filter(e => e.text.startsWith('An odd hole')).length; return r.signature.how === 'shot' ? 'File the claim, for what it is worth' : `File the claim. The inspector will find ${n === 0 ? (r.evidence.some(e => /bullet/.test(e.text)) ? 'the mark on somebody from your bullet, and nothing will hide that' : 'no bullet holes') : n === 1 ? 'one bullet hole, unless you burn what it is in' : `${n} bullet holes, unless you burn what they are in`}`; };

export class Hud {
  constructor() { this.root = document.getElementById('hud'); this.root.innerHTML = `${RETICLE}<div id="dot"></div><div id="what"></div><div id="who"></div><div id="clause"></div><div id="mode"></div><p id="note" role="status"></p><ul id="log"></ul><p id="file" hidden></p><p id="coach"></p><ol id="kit"></ol><div id="keys"></div>`; for (const id of ['what', 'who', 'clause', 'mode', 'note', 'log', 'file', 'coach', 'kit', 'keys']) this[id] = this.root.querySelector(`#${id}`); this.last = {}; }
  put(id, html) { if (this.last[id] !== html) this[id].innerHTML = this.last[id] = html; }
  open(session) {
    this.s = session; this.root.hidden = false; this.last = {}; this.n = 0; this.met = false; this.clause.classList.remove('met'); this.log.replaceChildren(); this.kit.replaceChildren(...session.kit.map((g, i) => el('li', { innerHTML: `<b>${i + 1} ${g.name}</b><span></span>` }))); this.put('keys', session.career.done > 1 ? 'All controls <kbd>Esc</kbd>' : 'Scope <kbd>Right click</kbd><br>Fire <kbd>Click</kbd><br>Stop time <kbd>Space</kbd><br>Hold breath <kbd>Shift</kbd><br>Pass time <kbd>F</kbd><br>Move <kbd>A</kbd><kbd>D</kbd><br>Find target <kbd>T</kbd><br>All controls <kbd>Esc</kbd>');
    session.on((kind, d) => { if (kind === 'line') { const li = el('li', { textContent: d.text }); this.log.append(li); setTimeout(() => li.classList.add('fading'), 8000); setTimeout(() => li.remove(), 9200); if (this.log.children.length > 5) this.log.firstChild.remove(); } else if (kind === 'refused' || kind === 'missed') this.say(d.why); else if (kind === 'first') this.say('Now pick the second point'); else if (kind === 'tool' && d.tool) this.say(d.tool.text); else if (kind === 'killed') this.say(d.how === 'shot' ? 'That will be hard to explain.' : `${session.target.name} is dead.`, 4200); });
  }
  close() { this.root.hidden = true; this.s = null; }
  say(text, ms = 2600, intro = false) { this.intro = intro; this.note.textContent = text; this.note.classList.add('on'); clearTimeout(this.timer); this.timer = setTimeout(() => this.note.classList.remove('on'), ms); }
  update(view, hidden = false) {
    const s = this.s; if (!s) return; this.root.hidden = hidden; if (hidden) return; const w = s.world, t = s.target, h = s.hover; this.root.classList.toggle('scoped', view.scoped); if (view.scoped && this.intro) { this.intro = false; this.note.classList.remove('on'); }
    let what = ''; if (h?.kind === 'thing') { const d = describe(w, h.thing, h.part); what = `<b>${d.name}</b>${d.part && d.part[0].toUpperCase() + d.part.slice(1)}<span>${d.note}</span>`; } else if (h?.kind === 'person') what = `<b>${h.person.name}</b>${h.person === t ? 'Your policyholder' : h.person.role[0].toUpperCase() + h.person.role.slice(1)}<span>${touch(h) ?? doing(h.person)}</span>`; else if (h?.kind === 'animal') { const d = creature(w, h); what = `<b>${d.name}</b>${d.part}<span>${d.note}</span>`; } this.put('what', view.scoped || s.mode === 'still' ? what : '');
    this.put('who', `<b>${t.name}</b>${t.room?.name ?? 'Outside'}<br>${doing(t)}`); this.put('mode', s.filing ? 'Waiting for the inspector' : MODES[s.mode] ?? ''); this.file.hidden = !t.dead || !!s.filing || !!s.ended; this.put('coach', s.career.done || t.dead || s.filing ? '' : view.scoped ? (s.shots ? 'Watch what that does. If it comes to nothing, try something else' : 'Aim at anything near them to read what it does, then break the right part') : `Right click to raise the scope. <kbd>T</kbd> finds ${t.name.split(' ')[0]}`);
    if (++this.n % 30 === 1) { let met = false; if (t.dead) { const r = inspect(w, t, s.career.past, { strictness: strictness(s.career) }); met = clauseNow(s.offer, w, t, r); this.put('file', `<kbd>Enter</kbd> ${filing(r)}`); } if (met !== this.met) { this.met = met; this.clause.classList.toggle('met', met); if (t.dead) this.say(met ? `${t.name} is dead, and the special clause is met.` : 'That breaks the special clause.', 4200); } this.put('clause', `<small>${met ? 'Clause met' : 'Special clause'}, pays ×${s.offer.clause.pays}</small>${s.offer.clause.text}`); }
    [...this.kit.children].forEach((li, i) => { const g = s.kit[i]; li.classList.toggle('on', s.tool === g); li.classList.toggle('empty', !g.left); const n = `${g.left} left`; if (li.lastChild.textContent !== n) li.lastChild.textContent = n; });
  }
}
