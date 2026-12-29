import * as THREE from 'three';
import { covers, dangers } from '../sim/dangers.js';
import { LESSONS, lost, roles, soaked } from '../sim/lessons.js';
import { words } from '../sim/things.js';
import { glyph } from './glyphs.js';
import { Glow } from './glow.js';
import { Sprites } from './marks.js';
import { place } from './plan.js';

const CHALK = new THREE.Color('#f4f7fb'), LOOK = 1, GLANCE = 7, NEAR = 0.2, ASK = 0.25, SAID = 1.9, GREETING = 7, STUCK = 8, EDGE = 0.8, REEL = 4, MISSED = 1.2;
export const HOLD = 0.6;
const press = (key, say, more) => ({ keys: [key], say, ...more }), click = (say, more) => ({ pic: 'mouse_left', keys: ['Click'], say, ...more });
const shot = (role, part = c => c.roles[role].part) => c => c.world.events.some(e => e.kind === 'shot' && e.thing === c.roles[role].thing && [e.part, null].includes(part(c))), dead = c => !!c.target.dead, reeling = c => dead(c) || c.world.events.some(e => e.kind === 'gadget' && e.gadget === 'winch' && c.world.time - e.time < REEL);
const scope = { pic: 'mouse_right', keys: ['Right click'], say: 'Look closer.', live: true, done: c => c.scoped };

export const STEPS = {
  drop: [
    press('T', 'Find the one in crimson.', { done: c => c.found || c.scoped }), scope,
    click(c => `Not the person. The ${c.roles.hang.part}.`, { point: 'hang', done: dead })
  ],
  lure: [
    press('Space', 'Stop time.', { done: c => c.mode === 'still' }), scope, { say: 'The ring is where it lands.', point: 'ring', done: c => c.rested > LOOK || c.waited > GLANCE || c.called },
    click('Shoot the wall. People come to look.', { point: 'wall', live: true, done: c => c.called || c.under || dead(c) }), press('Hold F', 'Here they come.', { live: true, done: c => c.under || dead(c) }), press('Space', 'Under it. Stop time.', { done: c => c.mode === 'still' || dead(c) }), click('Now drop it.', { hint: 'hang', done: dead })
  ],
  chain: [
    click('One thing sets off the next. Spill the champagne.', { hint: 'first', done: c => shot('first', () => null)(c) || soaked(c.world) || dead(c) }), click('Wet floor. Now the heat lamp.', { hint: 'second', done: c => shot('second')(c) || dead(c) })
  ],
  tools: [
    press('1', 'The winch leaves no hole.', { live: true, done: c => c.tool === 'winch' || reeling(c) }), click(c => `Hook the ${name(c.roles.pull)}.`, { hint: 'pull', live: true, done: c => c.hooked === c.roles.pull.thing || reeling(c) }), click('Tip it onto them. Short pulls look natural.', { hint: 'to', live: true, done: reeling })
  ],
  free: [{ say: 'Your turn. Stay unnoticed.', done: c => c.waited > GREETING }]
};
const name = r => (r.part && r.thing.def.parts.length > 1 ? r.part : words(r.thing.type));
const FILE = press('Enter', 'Now file the claim.');
export const FAILED = { missed: 'Missed. Again.', murder: 'That is murder. Again.', away: 'Got away. Again.', toll: 'Too many dead. Again.' };

// The first step that is not done yet. A step stays done, unless it is one the player can slip out of again.
export function next(steps, c, done) { for (const s of steps) { if (done.has(s)) continue; if (!s.done(c)) return s; if (!s.live) done.add(s); } return null; }

export class Coach {
  constructor(stage, view, art) {
    this.stage = stage; this.view = view; this.root = document.getElementById('coach'); this.root.innerHTML = '<div id="veil"></div><div id="lesson" role="status"></div><div id="redo"><kbd>Hold R</kbd> <b>Restart lesson</b></div>'; this.card = this.root.querySelector('#lesson'); this.chip = this.root.querySelector('#redo'); this.held = 0; this.sprites = new Sprites(8, art); stage.scene.add(this.sprites.mesh); this.glow = new Glow(stage.scene); this.s = null; this.time = 0;
  }
  open(session, i, tell) {
    Object.assign(this, { s: session, i, tell, id: LESSONS[i].id, roles: roles(session.world, LESSONS[i].id), done: new Set(), step: undefined, waited: 0, rested: 0, ask: 0, under: false, called: false, found: false, fate: null, told: false, tried: null }); this.root.hidden = false; this.root.classList.remove('dark'); this.last = null;
    session.on(kind => { if (kind === 'find') this.found = true; else if (kind === 'crack') this.tried = this.time; });
  }
  close() { this.s = null; this.root.hidden = true; this.hide(); }
  dim() { this.root.classList.add('dark'); }
  redo() { this.told = true; this.tell('again', 0); }
  hold(dt, on) { const was = this.held; this.held = on ? Math.min(HOLD, was + dt) : 0; if (this.held !== was) this.chip.style.setProperty('--held', this.held / HOLD); if (this.held === HOLD && was < HOLD) this.redo(); }
  hide() { this.glow.hide(); this.sprites.begin(0); this.sprites.end(); }
  get world() { return this.s.world; } get target() { return this.s.target; } get mode() { return this.s.mode; } get scoped() { return this.view.scoped; } get tool() { return this.s.tool?.id ?? null; } get hooked() { return this.s.first?.thing ?? null; } get halt() { return !!this.s && this.under && !this.target.dead; }

  notice() {
    const { target: t, world: w, roles: R } = this; this.fate ??= lost(w, this.id, t); if (this.id !== 'lure' || t.dead) return;
    const d = dangers(w).find(d => d.thing === R.hang.thing && d.part === R.hang.part); this.under = !!d && covers(d, t.pos) && !t.path.length; this.called = !!(t.lure || t.goal?.why);
  }
  // Nothing while they are still dying or the claim is on its way.
  now() {
    if (this.fate) return null;
    if (dead(this)) return this.s.limp() && !this.s.filing && !this.s.ended ? FILE : null;
    // Clear the arrow and card as soon as the chain lets go. The falling
    // chandelier crosses the card before the lesson knows the outcome.
    const light = this.roles.hang?.thing;
    if (light && (light.gone || !light.fixed)) return null;
    return next(STEPS[this.id], this, this.done);
  }
  follow() { const step = this.now(); if (step === this.step) return; if (this.step && !this.fate) this.tell('step'); this.step = step; this.waited = this.rested = 0; this.tried = null; }
  shows(step) { if (!step) return null; const late = this.waited > STUCK || this.tried !== null && this.time - this.tried > MISSED; return step.point ?? (late && step.hint || null); }
  update(dt, s, redo = false) {
    if (this.s) this.root.hidden = !s; if (!s || s !== this.s) return this.hide(); this.hold(dt, redo); this.time += dt; this.waited += dt; if ((this.ask -= dt) <= 0 || s.mode === 'fast') { this.ask = ASK; this.notice(); }
    if (!this.told && (this.fate || s.ended)) { this.told = true; this.left = this.fate ? SAID : 0; this.tell(this.fate ? 'again' : 'next', this.left); }
    this.follow(); const { step } = this; this.write(this.fate ? { say: FAILED[this.fate] } : step); const to = this.shows(step); this.point(to && !this.target.dead ? this.roles[to] : null, dt);
  }
  write(step) {
    const say = step && (typeof step.say === 'function' ? step.say(this) : step.say), html = step ? `<ol aria-hidden="true">${LESSONS.map((_, i) => `<li class="${i < this.i ? 'done' : i === this.i ? 'now' : ''}"></li>`).join('')}</ol><p>${step.pic ? `<span class="pic">${glyph(step.pic)}</span>` : ''}${(step.keys ?? []).map(k => `<kbd>${k}</kbd>`).join('')}<b>${say}</b></p>` : ''; if (html === this.last) return; this.last = this.card.innerHTML = html; this.card.classList.toggle('bad', !!this.fate);
  }
  spot(role) { if (role.at) return role.at; const middle = this.stage.effects.spot(role.thing, role.part); return this.glow.near(middle) ?? middle; }
  point(role, dt) {
    const S = this.sprites, { camera, scoped } = this.view; this.glow.hide(); S.begin(this.time); if (role) {
      if (role.thing) this.glow.show(this.stage.props.views.get(role.thing.id), role.part, 0.55 + 0.45 * Math.sin(this.time * 5)); const at = this.spot(role), p = place(camera, at, scoped), bob = 5 * Math.sin(this.time * 5); this.rested = p && scoped && Math.hypot(p.x * p.wide, p.y) < NEAR ? this.rested + dt : 0;
      if (p) S.sign(at, 'arrow', 34, CHALK, 1, { turn: -Math.PI / 2, up: 40 + bob }); else { const v = new THREE.Vector3(at.x, at.y, at.z).project(camera), m = camera.projectionMatrix.elements, wide = m[5] / m[0], turn = Math.atan2(v.y, v.x * wide), far = Math.min(scoped ? 1.02 : EDGE * wide / Math.max(Math.abs(Math.cos(turn)), 1e-3), EDGE / Math.max(Math.abs(Math.sin(turn)), 1e-3)); S.sign({ x: Math.cos(turn) * far / wide, y: Math.sin(turn) * far }, 'arrow', 38 + bob, CHALK, 1, { flat: 1, turn }); }
    } S.end();
  }
}
