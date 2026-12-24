import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { loadPack } from './pack.js';
import { INDEX, INDOORS } from './light.js';
import { surfaceTable, GLASSY } from './surfaces.js';
import { HANDS } from '../actors/hands.js';
import { EDGE, weapons } from '../actors/weapons.js';
THREE.Mesh.prototype.raycast = acceleratedRaycast;

// Surfaces that a model gets here and not in its file.
const WOOL = ['wool', 0.07, 0.22, 0.12, 0.95, 0], DRESSED = { electric_blanket: { pink: 'wool' } };
function split(head, attrs) {
  const glassy = new Set(head.surfaces.map(([n], i) => (GLASSY.has(n) ? i : -1))), out = {};
  for (const [name, it] of Object.entries(head.items)) {
    const [v0, vn] = it.v, [t0, tn] = it.t, P = new Float32Array(vn * 3), S = attrs.S.subarray(v0 * 4, (v0 + vn) * 4), T = attrs.T.subarray(t0 * 3, (t0 + tn) * 3), a = [], b = [], dress = DRESSED[name]; if (dress) for (let i = 0; i < vn; i++) { const to = dress[head.surfaces[S[i * 4]][0]]; if (to) S[i * 4] = head.surfaces.findIndex(s => s[0] === to); } for (let i = 0; i < vn * 3; i++) P[i] = attrs.P[v0 * 3 + i] * it.scale; for (let i = 0; i < tn; i++) (glassy.has(S[T[i * 3] * 4]) ? b : a).push(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(attrs.N.slice(v0 * 4, (v0 + vn) * 4), 4, true)); g.setAttribute('surf', new THREE.BufferAttribute(S.slice(), 4)); g.setIndex([...a, ...b].length > 65535 || vn > 65535 ? new THREE.BufferAttribute(Uint32Array.from(a.concat(b)), 1) : new THREE.BufferAttribute(Uint16Array.from(a.concat(b)), 1)); if (a.length) g.addGroup(0, a.length, 0); if (b.length) g.addGroup(a.length, b.length, 1); g.computeBoundingSphere(); g.computeBoundingBox(); const size = g.boundingBox.getSize(new THREE.Vector3()), bulk = it.parts.map((_, k) => { const b = new THREE.Box3(), q = new THREE.Vector3(); for (let i = 0; i < vn; i++) if (S[i * 4 + 1] === k) b.expandByPoint(q.fromArray(P, i * 3)); if (b.isEmpty()) return 0; b.getSize(q); return (q.x / size.x + q.y / size.y + q.z / size.z) / 3; }); out[name] = { geometry: g, parts: it.parts, bulk, surfaces: head.surfaces };
  }
  return out;
}

export async function loadModels() {
  const [t, h] = await Promise.all([loadPack('./things'), loadPack('./hotel')]); t.head.surfaces.push(WOOL, EDGE); return { things: { ...split(t.head, t.attrs), ...weapons(t.head.surfaces) }, thingTable: surfaceTable(t.head.surfaces), hotel: split(h.head, h.attrs), hotelTable: surfaceTable(h.head.surfaces) };
}

const bvhs = new WeakMap(); export const withBVH = g => { if (!bvhs.has(g)) { g.boundsTree = new MeshBVH(g, { indirect: true }); bvhs.set(g, true); } return g; };

export const charred = ({ burned, burning: b }) => (burned ? 1 : b ? Math.min(0.97, 1 - b.left / b.total * Math.exp((b.left - b.total) / 14)) : 0);

export class Props {
  constructor(models, surfaces, groups) { this.models = models; this.surfaces = surfaces; this.groups = groups; this.views = new Map(); this.blend = 1; }
  mark() { for (const v of this.views.values()) { const b = v.thing.body; if (v.thing.gone || v.thing.fixed || b.isSleeping?.()) { v.from = null; continue; } const p = b.translation(), q = b.rotation(); v.from = { p: new THREE.Vector3(p.x, p.y, p.z), q: new THREE.Quaternion(q.x, q.y, q.z, q.w) }; } }
  add(thing) {
    const model = this.models.things[thing.type]; if (!model) return null; const state = this.surfaces.state(model.geometry), outdoors = thing.room.outdoors, mesh = new THREE.Mesh(model.geometry, [this.surfaces.solid(this.models.thingTable, state, { outdoors }), this.surfaces.glass(this.models.thingTable, state, { outdoors })]);
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.thing = thing; const view = { thing, mesh, state, parts: model.parts, bulk: model.bulk, room: INDEX[thing.room.id], hidden: new Set(), flick: Math.random() * 9 }; state.uSeed.value = (thing.id * 0.618) % 1;
    mesh.onBeforeRender = (r, s, c, g, m) => { if (m.userData.hides && state.uHide.value) { m.uniforms.uHide.value = state.uHide.value; m.uniformsNeedUpdate = true; } }; mesh.onAfterRender = (r, s, c, g, m) => { if (m.userData.hides && m.uniforms.uHide.value) { m.uniforms.uHide.value = 0; m.uniformsNeedUpdate = true; } };
    this.groups[view.room].add(mesh); this.views.set(thing.id, view); this.place(view, true); return view;
  }
  place(view, force) {
    const { thing: t, mesh } = view, b = t.body, p = t.pos; if (!force && b.isSleeping?.() && view.still && !(t.flat && view.high > t.flat.k + 0.01)) return; view.still = !!b.isSleeping?.() || t.fixed; mesh.position.set(p.x, p.y, p.z); if (b.rotation) { const q = b.rotation(); mesh.quaternion.set(q.x, q.y, q.z, q.w); } if (view.from && !force) { mesh.position.lerpVectors(view.from.p, mesh.position, this.blend); mesh.quaternion.copy(tq.copy(view.from.q).slerp(mesh.quaternion, this.blend)); }
    if (t.askew && t.fixed) mesh.rotation.z += 0.12; if (t.spun) t.def.round === 'x' ? mesh.rotateX(t.spun) : mesh.rotateY(t.spun); if (t.flat) { const { axis, k } = t.flat; view.high = (view.high ?? 1) + (k - (view.high ?? 1)) * 0.35; mesh.scale[axis] = view.high; mesh.position.y += (view.high / k - 1) * t.half[axis]; } mesh.updateMatrixWorld();
  }
  reshape(view) { const name = this.models.things[view.thing.shape] ? view.thing.shape : view.thing.type, model = this.models.things[name], gone = [...view.hidden].map(i => view.parts[i]); view.shape = view.thing.shape; view.mesh.geometry = model.geometry; view.parts = model.parts; view.bulk = model.bulk; view.hidden.clear(); view.state.uHide.value = 0; for (const p of gone) this.hide(view, p); }
  hide(view, part) { const i = view.parts.indexOf(part); if (i >= 0) { view.hidden.add(i); view.state.uHide.value |= 1 << i; } }
  show(view, part) { const i = view.parts.indexOf(part); view.hidden.delete(i); view.state.uHide.value &= ~(1 << i); }
  update(world, time) {
    for (const v of this.views.values()) {
      const t = v.thing; if (t.gone) { v.mesh.visible = false; continue; } if ((v.shape ?? null) !== (t.shape ?? null)) this.reshape(v); this.place(v); if (HANDS.size) HANDS.get(t)?.hold(v.mesh); v.mesh.layers.set(t.fixed && t.def.mount === 'ceiling' && !t.room.outdoors ? 1 : 0); const powered = t.def.power ? world.powered(t) && !t.dark : true, flick = t.live || t.runaway ? (Math.sin(time * 41 + v.flick) + Math.sin(time * 67) > 0.2 ? 1.3 : 0.25) : 1; v.state.uGlow.value.set(powered ? flick : 0, t.lit || t.burning ? 1 : 0);
      v.state.uChar.value = charred(t); v.state.uWet.value = t.wet; const sl = v.state.uSlide.value; if (t.slid || sl.w >= 0) { if (t.slid) sl.w = [t.slid.part].flat().reduce((m, n) => m | 1 << v.parts.indexOf(n), 0); [sl.x, sl.y, sl.z] = [sl.x, sl.y, sl.z].map((q, i) => q + ((t.slid?.by[i] ?? 0) - q) * 0.3); } if (t.def.bucks) { v.state.uBuck.value = t.buck ? t.def.bucks.parts.reduce((m, n) => m | 1 << v.parts.indexOf(n), 0) : 0; v.state.uBend.value.set(t.buck?.yaw ?? 0, t.buck?.pitch ?? 0, t.def.bucks.y, t.def.bucks.z ?? 0); } const s = t.ice < 1 && t.materials().every(m => m.becomes) ? 0.35 + 0.65 * t.ice : 1; if (!t.flat && v.mesh.scale.y !== s) { v.mesh.scale.set(0.6 + 0.4 * s, s, 0.6 + 0.4 * s); v.mesh.updateMatrixWorld(); }
      const r = INDEX[t.room.id]; if (r !== v.room) { this.groups[r].add(v.mesh); v.room = r; }
    }
  }
  pick(ray) {
    let best = null; const look = (v, mesh, hidden) => {
      const g = mesh.geometry, s = g.boundingSphere; if (ray.ray.distanceSqToPoint(tmp.copy(s.center).applyMatrix4(mesh.matrixWorld)) > (s.radius + 0.05) ** 2) return; ray.firstHitOnly = !hidden?.size; withBVH(g); hits.length = 0; mesh.raycast(ray, hits); hits.sort((a, b) => a.distance - b.distance);
      const surf = g.attributes.surf; for (const h of hits) { const k = surf.getY(h.face.a); if (hidden?.has(k)) continue; if (!best || h.distance < best.distance) best = { distance: h.distance, point: h.point.clone(), normal: h.face.normal.clone().transformDirection(mesh.matrixWorld), thing: v.thing, part: v.parts[k], view: v, surface: this.models.things[v.thing.type].surfaces[surf.getX(h.face.a)][0] }; break; }
    }; for (const v of this.views.values()) if (v.mesh.visible) { look(v, v.mesh, v.hidden); if (v.kept) for (const list of v.kept.values()) for (const m of list) look(v, m); } return best;
  }
}
const tmp = new THREE.Vector3(), tq = new THREE.Quaternion(), hits = [];

export const LANTERNS = { facade: 'hall', station: 'station' };
export const WIRED = new Set(['model_airship']);
export const lanterns = (hotel, fade) => { for (const m of hotel) if (LANTERNS[m.name]) { const f = fade[INDEX[LANTERNS[m.name]]], q = m.material[0]; q.userData.u.uGlow.value.y = f; if (m.name in INDEX) q.envMapIntensity = f; } };
export function buildHotel(models, surfaces, groups, scene) {
  const meshes = []; for (const [name, m] of Object.entries(models.hotel)) { const inside = INDEX[name], room = inside ?? INDEX.terrace, st = surfaces.state(), mesh = new THREE.Mesh(m.geometry, [surfaces.solid(models.hotelTable, st, { room, outdoors: inside === undefined })]); mesh.receiveShadow = true; mesh.castShadow = (inside === undefined || inside >= INDOORS) && name !== 'ground' && name !== 'cableway'; mesh.name = name; mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; scene.add(mesh); meshes.push(mesh); withBVH(m.geometry); } return meshes;
}
