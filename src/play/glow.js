import * as THREE from 'three';

const tri = new THREE.Triangle(), eye = new THREE.Vector3(), on = new THREE.Vector3(), back = new THREE.Matrix4();

export class Glow {
  constructor(scene) { this.cuts = new WeakMap(); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false })); this.mesh.matrixAutoUpdate = this.mesh.frustumCulled = this.mesh.visible = false; this.mesh.renderOrder = 5; scene.add(this.mesh); }
  cut(whole, k) {
    if (!this.cuts.has(whole)) this.cuts.set(whole, new Map()); const cuts = this.cuts.get(whole); if (cuts.has(k)) return cuts.get(k);
    const { position, surf } = whole.attributes, all = whole.index.array, own = []; for (let i = 0; i < all.length; i += 3) if (surf.getY(all[i]) === k) own.push(all[i], all[i + 1], all[i + 2]);
    const g = own.length ? new THREE.BufferGeometry().setAttribute('position', position).setIndex(own) : null; cuts.set(k, g); return g;
  }
  show(view, part, alpha) {
    const k = view?.mesh.visible ? view.parts.indexOf(part) : -1, g = k >= 0 && !view.hidden.has(k) && this.cut(view.mesh.geometry, k), { mesh } = this; mesh.visible = !!g; if (!g) return;
    mesh.geometry = g; mesh.material.opacity = alpha * 0.55; mesh.matrix.copy(view.mesh.matrixWorld); mesh.matrixWorld.copy(mesh.matrix);
  }
  near(from) {
    const { mesh } = this; if (!mesh.visible) return null; const { index, attributes: { position } } = mesh.geometry, best = new THREE.Vector3(); let least = Infinity; eye.copy(from).applyMatrix4(back.copy(mesh.matrixWorld).invert());
    for (let i = 0; i < index.count; i += 3) { tri.setFromAttributeAndIndices(position, index.getX(i), index.getX(i + 1), index.getX(i + 2)).closestPointToPoint(eye, on); const d = on.distanceToSquared(eye); if (d < least) { least = d; best.copy(on); } } return best.applyMatrix4(mesh.matrixWorld);
  }
  hide() { this.mesh.visible = false; }
}
