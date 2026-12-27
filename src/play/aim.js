import * as THREE from 'three';
import { height } from '../world/landscape.js';
import { withBVH } from '../world/props.js';
import { beside, crossing } from '../sim/fright.js';
import { struck, brushed } from './body.js';
import panes from '../world/panes.json' with { type: 'json' };

const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), hits = [], UP = new THREE.Vector3(0, 1, 0), SLIM = 0.09, GRACE = 0.014, near = new THREE.Ray(), back = new THREE.Matrix4(), snug = new THREE.Box3(), hand = h => { const [thin, wide, long] = [...h.thing.def.size].sort((a, b) => a - b); return long <= 0.26 || thin <= 0.05 && wide <= 0.2; };

const BEASTS = {
  dog: { half: 0.4, gap: 0.8, r: { chest: 0.15, spine: 0.13, hips: 0.14, neck2: 0.12, head: 0.12 } }, horses: { half: 1, gap: 1.6, r: { chest: 0.29, spine: 0.24, hips: 0.26, neck1: 0.22, neck2: 0.17, head: 0.15 } },
  crows: { half: 0.2, gap: 0.7, leaves: true, r: { body: 0.12 } }, bees: { half: 0.6, gap: 1, leaves: true }, eel: { half: 0.3, gap: 0.6, loose: true, r: { b1: 0.07, b4: 0.07, b7: 0.07, b10: 0.07, b13: 0.07 } }
};

export class Aim {
  constructor(stage, view, actors, herd = { packs: [] }) { this.stage = stage; this.view = view; this.actors = actors; this.herd = herd; this.ray = new THREE.Raycaster(); }
  beast(ray) {
    const tight = this.view.zoom > 3.5 ? 1 : 0.7; let best = null; for (const pack of this.herd.packs) {
      const B = BEASTS[pack.kind], loose = pack.animal; if (!B || !loose && (B.loose || pack.cloud) || B.leaves && loose?.left <= 0) continue; const take = (d, at) => { if (!best || d < best.distance) best = { distance: d, pack, B, at: at.clone() }; };
      if (pack.cloud) { v.copy(pack.cloud.position); if (ray.distanceSqToPoint(v) < 0.36) take(ray.direction.dot(w.copy(v).sub(ray.origin)) + 0.6, v); continue; }
      for (const rig of pack.rigs) { if (!rig.root.visible || ray.distanceSqToPoint(rig.root.getWorldPosition(v)) > 7) continue; for (const n in B.r) { rig.bones[n].getWorldPosition(v); const R = B.r[n] * tight, d2 = ray.distanceSqToPoint(v); if (d2 < R * R) take(ray.direction.dot(w.copy(v).sub(ray.origin)) - Math.sqrt(R * R - d2), rig.root.getWorldPosition(a1)); } }
    } if (!best) return null; const { pack, B, distance } = best, at = pack.animal && pack.kind !== 'eel' ? pack.animal.pos : best.at, p = beside(ray.origin, ray.direction, at, B.half, B.gap);
    return { kind: 'animal', animal: pack.kind, loose: pack.animal, home: pack.thing, distance, point: new THREE.Vector3(p.x, pack.floor(p.x, p.z), p.z), normal: UP.clone() };
  }
  tame(ray, hit) {
    const t = hit.thing, r = t.room, h = Math.max(t.half.x, t.half.z), p = beside(ray.origin, ray.direction, t.pos, h, h + 0.6), y = r.outdoors && !r.balcony ? Math.max(r.min.y, height(p.x, p.z)) : r.min.y, up = t.pos.y - t.half.y > y + 2.5;
    return { kind: 'animal', animal: t.def.beast.kind, loose: null, home: t, distance: hit.distance, point: new THREE.Vector3(p.x, up ? t.pos.y : y, p.z), normal: up ? null : UP.clone() };
  }
  person(ray) {
    let best = null; for (const a of this.actors.values()) {
      if (!a.root.visible) continue; a.human.bones.hips.getWorldPosition(v); if (ray.distanceSqToPoint(v) > 4) continue;
      const h = struck(ray, a); if (h && (!best || h.distance < best.distance)) best = { kind: 'person', person: a.person, ...h, point: ray.at(h.distance, new THREE.Vector3()) };
    } return best;
  }
  gripped(ray, hit) {
    let best = hit, far = hit ? hit.distance + (hit.kind === 'wall' && hit.normal.y > 0.7 ? 0.4 : 0.02) : Infinity; for (const t of this.stage.world.things.values()) {
      if (!t.wielded || t.gone) continue; const view = this.stage.props.views.get(t.id); if (!view || view.parts.length > 1) continue; near.copy(ray).applyMatrix4(back.copy(view.mesh.matrixWorld).invert()); if (!near.intersectBox(snug.copy(view.mesh.geometry.boundingBox).expandByScalar(GRACE), v)) continue; const d = v.applyMatrix4(view.mesh.matrixWorld).distanceTo(ray.origin); if (d >= far) continue;
      far = d; best = { kind: 'thing', distance: d, point: v.clone(), normal: ray.direction.clone().negate(), thing: t, part: view.parts[0], view, surface: Object.values(t.parts)[0].material };
    } return best;
  }
  brush(ray, hit) {
    if (hit && (hit.kind === 'thing' || hit.kind === 'animal' || hit.zone === 'carried' || hit.zone === 'hat')) return hit; let best = hit, far = hit ? hit.distance + 0.02 : Infinity; for (const a of this.actors.values()) { if (!a.root.visible || !a.held.size) continue; const h = brushed(ray, a); if (!h || h.distance >= far) continue; far = h.distance; best = { kind: 'person', person: a.person, actor: a, ...h, point: ray.at(far, new THREE.Vector3()) }; } return best;
  }
  ground(ray, far) {
    let last = 0; for (let d = 20; d < Math.min(far, 700); d += d < 150 ? 1.2 : 8) { ray.at(d, v); if (v.y < height(v.x, v.z)) { let a = last, b = d; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; ray.at(m, v); if (v.y < height(v.x, v.z)) b = m; else a = m; } return { kind: 'ground', distance: b, point: ray.at(b, new THREE.Vector3()), normal: UP.clone() }; } last = d; } return null;
  }
  lake(ray) {
    const t = this.lakeThing; if (!t || ray.direction.y >= 0) return null; const y = t.pos.y + t.half.y, d = (y - ray.origin.y) / ray.direction.y; ray.at(d, v); if (Math.hypot((v.x + 5) / 25.5, (v.z - 32.5) / 16.4) > 1) return null; return { kind: 'thing', thing: t, part: Object.values(t.parts).find(p => p.role === 'ice_sheet').name, distance: d, point: v.clone(), normal: UP.clone(), surface: 'ice' };
  }
  slim(ray, hit) {
    const origin = ray.origin.clone(), right = new THREE.Vector3().crossVectors(ray.direction, UP).normalize(), up = new THREE.Vector3().crossVectors(right, ray.direction), past = (x, y) => { ray.origin.copy(origin).addScaledVector(right, x * SLIM).addScaledVector(up, y * SLIM); const h = this.solid(ray); return !h || h.distance > hit.distance + 0.3; }, both = (x, y) => past(x, y) && past(-x, -y);
    const thin = both(1, 0) || both(0, 1) || both(1, 1) && both(1, -1); ray.origin.copy(origin); return thin;
  }
  walls(ray) {
    let hit = this.solid(ray); for (let i = 0; hit && i < 6 && this.slim(ray, hit); i++) { this.ray.near = hit.distance + 0.25; hit = this.solid(ray); } this.ray.near = 0; return hit;
  }
  solid(ray) { let best = null; for (const m of this.stage.hotel) { hits.length = 0; withBVH(m.geometry); m.raycast(this.ray, hits); for (const h of hits) if (!best || h.distance < best.distance) best = { kind: 'wall', distance: h.distance, point: h.point.clone(), normal: h.face.normal.clone() }; } if (best && best.normal.dot(ray.direction) > 0) best.normal.negate(); return best; }
  rods(ray, slack) {
    let best = null; for (const { thing, part, x, z, y0, y1, to } of this.stage.hung) { if (!part || thing.parts[part].broken || y1 - y0 < 0.1) continue; const { d, off, at } = crossing(ray.origin, ray.direction, { x, y: y0, z }, to ?? { x, y: y1, z }); if (d < 0 || off > 0.02 + slack * d || best && best.distance < d) continue; best = { distance: d, thing, part, point: new THREE.Vector3(at.x, at.y, at.z), normal: new THREE.Vector3(0, 0, 1), surface: 'chain', thin: true }; } return best;
  }
  small(h) { if (!h) return false; if (h.thin) return true; if (!h.view) return false; return this.works(h) && (hand(h) || h.view.bulk[h.view.parts.indexOf(h.part)] < 0.34); }
  works(h) { const r = h.thing?.parts[h.part]; return !!r && !r.broken && (r.role !== 'body' || hand(h)); }
  // The crosshair is on a part of its own, not on the big rest of the thing: that is the part they mean.
  meant(h) { if (!h.view || !this.works(h)) return false; const { bulk, parts } = h.view, b = bulk[parts.indexOf(h.part)]; return bulk.some(o => o > b); }
  assist(ray, limit, any = false, ropes = false) {
    const step = this.view.camera.fov * Math.PI / 180, right = a1.setFromMatrixColumn(this.view.camera.matrixWorld, 0), up = a2.setFromMatrixColumn(this.view.camera.matrixWorld, 1), base = a3.copy(ray.direction); let best = this.rods(ray, step * 0.011); if (best && best.distance > limit) best = null;
    for (const [n, r] of [[6, 0.005], [10, 0.011]]) { if (best || ropes) break; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ray.direction.copy(base).addScaledVector(right, Math.cos(a) * r * step).addScaledVector(up, Math.sin(a) * r * step).normalize(); const h = this.stage.props.pick(this.ray); if (h && h.distance < limit && (any ? this.works(h) : this.small(h)) && (!best || h.distance < best.distance)) best = h; } } ray.direction.copy(base); if (!best) return null;
    ray.direction.copy(best.point).sub(ray.origin).normalize(); const wall = this.walls(ray); ray.direction.copy(base); return wall && wall.distance < best.distance - 0.1 ? null : { kind: 'thing', ...best };
  }
  cast(origin = this.view.camera.position, dir = this.view.dir, help = false, people = true) {
    const ray = this.ray.ray; ray.origin.copy(origin); ray.direction.copy(dir); this.ray.near = 0; this.ray.far = 900; this.ray.firstHitOnly = true; this.lakeThing ??= [...this.stage.world.things.values()].find(t => t.type === 'frozen_lake');
    const thing = this.stage.props.pick(this.ray), found = [thing && { kind: 'thing', ...thing }, people && this.person(ray), people && this.beast(ray), this.walls(ray), this.lake(ray)].filter(Boolean), near = Math.min(...found.map(h => h.distance), Infinity), g = this.ground(ray, near); if (g) found.push(g); found.sort((a, b) => a.distance - b.distance); let hit = found[0] ?? null; if (people) hit = this.brush(ray, this.gripped(ray, hit)); if (!hit) return null; if (hit.kind === 'animal' && this.view.zoom <= 3.5) hit = found.find(h => h.distance < hit.distance + 3 && (h.kind === 'person' || h.kind === 'thing' && this.small(h))) ?? (help ? this.assist(ray, hit.distance + 0.6) : null) ?? hit; if (help && hit.kind !== 'person' && hit.kind !== 'animal' && !(hit.kind === 'thing' && this.small(hit))) hit = this.assist(ray, hit.distance + (hit.kind === 'wall' && hit.distance > 103 ? 0.4 : hit.kind === 'thing' ? 0.6 : 0), !(hit.kind === 'thing' && this.works(hit)), hit.kind === 'thing' && this.meant(hit)) ?? hit; if (people && hit.kind === 'thing' && hit.thing.def.beast?.parts.includes(hit.part) && !hit.thing.parts[hit.part].away) hit = this.tame(ray, hit);
    const d = -ray.origin.z / ray.direction.z; if (d > 0 && d < hit.distance) { ray.at(d, v); const out = this.stage.world.panes, i = panes.findIndex(([x0, x1, y0, y1], n) => v.x > x0 && v.x < x1 && v.y > y0 && v.y < y1 && !out.some(q => q.index === n && q.broken)); if (i >= 0) hit.glass = { at: v.clone(), pane: i }; } hit.at = { x: hit.point.x, y: hit.point.y, z: hit.point.z }; return hit;
  }
}
