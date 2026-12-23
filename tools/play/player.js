import * as THREE from 'three';

const v = new THREE.Vector3(), wait = ms => new Promise(r => setTimeout(r, ms));
export const session = () => window.game.session;
export const things = type => [...session().world.things.values()].filter(t => t.type === type && !t.gone);
export function spot(thing, part) {
  const s = session(), view = s.stage.props.views.get(thing.id); if (!view) return null; const k = view.parts.indexOf(part), g = view.mesh.geometry, S = g.attributes.surf, P = g.attributes.position, idx = []; for (let i = 0; i < S.count; i++) if (S.getY(i) === k) idx.push(i); const o = s.view.camera.position.clone();
  for (let q = 0; q < 60; q++) { const i = idx[Math.floor((q * 0.618 % 1) * idx.length)]; if (i === undefined) return null; v.fromBufferAttribute(P, i).applyMatrix4(view.mesh.matrixWorld); const h = s.aim.cast(o, v.clone().sub(o).normalize()); if (h?.thing === thing && h.part === part) return v.clone(); } return null;
}
export const aim = (p, mag = 6) => { const g = window.game; g.view.aimAt(p, mag); g.held.add('ShiftLeft'); };
export const click = (button = 0) => document.querySelector('canvas').dispatchEvent(new MouseEvent('mousedown', { button, bubbles: true }));
export const key = code => { dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
export async function snipe(thing, part, mag = 6) { for (const x of [null, -18, 14, -32, 32]) { if (x !== null) { window.game.view.wantX = window.game.view.x = x; await wait(120); } const p = spot(thing, part); if (!p) continue; aim(p, mag); await wait(350); aim(p, mag); await wait(60); const h = session().aim.cast(undefined, undefined, true), before = session().world.events.length; click(); window.game.held.clear(); return { x, aimed: `${h?.thing?.type}.${h?.part}`, events: session().world.events.slice(before).map(e => e.kind) }; } return null; }
export async function until(ok, ms = 20000, speed = null) { const t = performance.now(); if (speed) window.game.held.add(speed); while (performance.now() - t < ms) { if (ok()) { window.game.held.clear(); return true; } await wait(60); } window.game.held.clear(); return false; }
export { wait };
