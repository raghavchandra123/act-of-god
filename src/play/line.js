import * as THREE from 'three';
import { Sprites } from './marks.js';
import { blast, swingsTo } from '../sim/gadgets.js';

export const AMBER = new THREE.Color('#ffc23d').multiplyScalar(1.15);
const FROST = new THREE.Color('#dfe8f5'), v = new THREE.Vector3(), q = new THREE.Quaternion(), CORNERS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z]))), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
const cross = (o, a, b) => (a.px - o.px) * (b.py - o.py) - (a.py - o.py) * (b.px - o.px), half = list => list.reduce((out, p) => { while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); return out; }, []).slice(0, -1);

// The outline of a box as it looks from here: its corners, in order round the edge.
export function outline(camera, { at, turn, half: h }) {
  q.set(turn.x, turn.y, turn.z, turn.w); const list = CORNERS.map(([x, y, z]) => { v.set(x * h.x, y * h.y, z * h.z).applyQuaternion(q); const p = { x: at.x + v.x, y: at.y + v.y, z: at.z + v.z }; v.set(p.x, p.y, p.z).project(camera); return { ...p, px: v.x, py: v.y }; }).sort((a, b) => a.px - b.px || a.py - b.py); return [...half(list), ...half(list.reverse())];
}

// While the first point of the winch is set: which end would move, and where it would stop.
export class Line {
  constructor(stage, view, art) { this.view = view; this.sprites = new Sprites(48, art); stage.scene.add(this.sprites.mesh); this.clear(); }
  clear() { this.last = null; this.fade = this.sure = this.shown = this.set = 0; this.way = this.sent = null; }
  update(dt, s) {
    const on = !!s?.pull && !!s.first && !!s.hover; if (on) { if (this.last?.pull !== s.pull) this.sure = 0; this.last = { pull: s.pull, a: s.first.at, b: s.hover.at }; } this.fade = clamp(this.fade + dt * (on ? 8 : -6), 0, 1); this.sure = clamp(this.sure + (this.last?.pull.stop ? dt * 7 : -1), 0, 1); if (!this.fade) this.last = null;
    this.push(dt, s); this.special(dt, s); this.sprites.begin(0); if (this.sent) this.send(this.sent, this.set, 1 + clamp(this.view.k ?? 0, 0, 1) * 0.3); if (this.way) this.swing(this.way, this.shown, 1 + clamp(this.view.k ?? 0, 0, 1) * 0.3); if (this.last) this.draw(this.last, this.fade, 1 + clamp(this.view.k ?? 0, 0, 1) * 0.3); this.sprites.end();
  }
  // With the air shell in hand: the way a hanging thing will swing if it is hit just there. Up means away from here.
  push(dt, s) { const h = s?.hover, t = s?.tool?.id === 'gust' && !s.first && h?.kind === 'thing' ? h.thing : null, hit = t && s.aimed(h), d = t && swingsTo(t, hit); if (d) this.way = { thing: t, d, f: hit.dir }; this.shown = clamp(this.shown + dt * (d ? 8 : -6), 0, 1); if (!this.shown) this.way = null; }
  // After the first point of a special use: which way it will blow, run or fly from there.
  special(dt, s) {
    const a = s?.first?.special && !s.ended && !(s.filing > 0) ? s.first : null; this.set = clamp(this.set + dt * (a ? 8 : -6), 0, 1); if (!this.set) this.sent = null; if (!a) return; const { world: w, way } = s, { id } = s.tool ?? s.rifle, low = p => ({ ...p, y: (w.roomAt(p)?.min.y ?? p.y) + 0.04 }), from = a.who ? { ...a.who.pos, y: a.who.pos.y + 1.2 } : a.at;
    if (!way) this.sent = { from: id === 'slick' ? low(from) : from }; else if (id === 'gust') { const x = way.to.x - from.x, z = way.to.z - from.z, k = blast(w).things / (Math.hypot(x, z) || 1); this.sent = { from, to: way.ok ? { x: from.x + x * k, y: from.y, z: from.z + z * k } : null, ok: way.ok, arrow: true }; } else this.sent = id === 'slick' ? { from: low(from), to: low(way.to), ok: way.ok } : { from, to: way.to, ok: way.ok, arrow: id !== 'rifle' };
  }
  send({ from, to, ok, arrow }, alpha, big) {
    const S = this.sprites; S.dot(from, 9 * big, FROST, alpha); if (!to) return; if (!ok) { S.line(from, to, 1.6 * big, AMBER, alpha * 0.8, 8); return S.sign(mix(from, to, 0.5), 'lock', 24 * big, AMBER, alpha); }
    S.line(from, to, 2.4 * big, FROST, alpha * 0.9); if (arrow) S.sign(to, 'arrow', 22 * big, FROST, alpha, { turn: this.turn(from, to) }); else S.dot(to, 7 * big, FROST, alpha);
  }
  swing({ thing: t, d, f }, alpha, big) {
    const n = Math.hypot(f.x, f.z) || 1, u = { x: -f.z / n, z: f.x / n }, side = d.x * u.x + d.z * u.z, away = (d.x * f.x + d.z * f.z) / n, far = Math.abs(u.x) * t.half.x + Math.abs(u.z) * t.half.z + 0.35, at = k => ({ x: t.pos.x + u.x * side * k, y: t.pos.y + away * k * 0.6, z: t.pos.z + u.z * side * k });
    this.sprites.line(at(far * 0.35), at(far), 2.4 * big, FROST, alpha); this.sprites.sign(at(far), 'arrow', 24 * big, FROST, alpha, { turn: Math.atan2(away, side) });
  }
  turn(a, b) { const { camera } = this.view, m = camera.projectionMatrix.elements; v.set(a.x, a.y, a.z).project(camera); const { x, y } = v; v.set(b.x, b.y, b.z).project(camera); return Math.atan2(v.y - y, (v.x - x) * m[5] / m[0]); }
  arrow(from, to, at, big, alpha) { this.sprites.sign(at, 'arrow', 19 * big, FROST, alpha, { turn: this.turn(from, to) }); }
  draw({ pull, a, b }, alpha, big) {
    const S = this.sprites, { how, stop } = pull; S.line(a, b, 1.3 * big, FROST, alpha * (how === 'nothing' || how === 'string' ? 0.6 : 0.35), how === 'nothing' ? 8 : 0); if (how === 'nothing') return S.sign(mix(a, b, 0.5), 'lock', 24 * big, FROST, alpha);
    if (how === 'string') { for (const p of [a, b]) S.dot(p, 8 * big, FROST, alpha); return S.sign(mix(a, b, 0.5), 'slips', 26 * big, FROST, alpha); }
    if (how === 'hook') { for (const { who, to } of pull.caught) { const chest = { ...who.pos, y: who.pos.y + 1.2 }; this.arrow(chest, to, mix(chest, to, 0.3), big, alpha); S.sign(chest, 'slips', 26 * big, FROST, alpha, { up: 34 * big }); } return; }
    const from = pull.thing.gone ? pull.from : pull.thing.pos, end = stop?.at ?? pull.to; this.arrow(from, end, mix(from, end, stop ? 0.5 : 0.35), big, alpha); if (!stop) return; const sure = alpha * this.sure; S.line(from, stop.at, 2.4 * big, FROST, sure); if (stop.gone || !stop.half) return S.dot(stop.at, 10 * big, FROST, sure);
    const edge = outline(this.view.camera, stop); edge.forEach((p, i) => S.line(p, edge[(i + 1) % edge.length], 1.7 * big, FROST, sure * 0.9));
  }
}
