import * as THREE from 'three';
import { Plan } from '../src/play/plan.js';

export const camera = (x = 0, zoom = 1, to = null) => { const c = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(17 * Math.PI / 180) / zoom) * 180 / Math.PI, 16 / 9, 1, 2200); c.position.set(x, 10.4, 103); if (to) c.lookAt(to.x, to.y, to.z); else c.rotation.set(-0.012, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); return c; };
const struck = (w, plan, from, dir) => { const d = plan.list.filter(d => d.part).map(d => { const at = d.aim ?? d.thing.pos, x = at.x - from.x, y = at.y - from.y, z = at.z - from.z, n = Math.hypot(x, y, z); return { d, off: 1 - (x * dir.x + y * dir.y + z * dir.z) / n }; }).sort((a, b) => a.off - b.off)[0]?.d; return d && { thing: d.thing, part: d.part }; };
export const table = (w, target, c = camera(), scoped = false, ask) => {
  const view = { camera: c, scoped, zoom: 1, k: scoped ? 1 : 0, dir: c.getWorldDirection(new THREE.Vector3()), renderer: { getSize: v => v.set(1600, 900) } }, stage = { scene: new THREE.Scene(), effects: { spot: t => t.pos, known: new Map() } }, plan = new Plan(stage, view, new THREE.Texture(), ask), session = { world: w, target, aim: { cast: (from, dir) => w.free ?? struck(w, plan, from, dir) }, mode: 'live', offer: { clause: { id: 'alone' } }, hover: null, tool: null, ended: null, filing: 0, whereabouts: p => new THREE.Vector3(p.pos.x, p.pos.y + 1.6, p.pos.z) }; return { plan, session, view };
};
export const on = (plan, type) => [...plan.shown.values()].filter(m => m.type === type && m.on);
