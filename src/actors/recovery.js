import * as THREE from 'three';

const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
const axis = new THREE.Vector3(), temp = new THREE.Vector3(), pole = new THREE.Vector3(), q = new THREE.Quaternion(), inv = new THREE.Quaternion();
const angle = v => Math.atan2(v.x, v.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = THREE.MathUtils.smoothstep, BLEND = 0.55, RELEASE = 0.96;

function chain(A, local, side, leg) {
  const [base, upper, lower, end, tip] = leg ? ['hips', 'thigh', 'shin', 'foot', 'toe'] : ['chest', 'arm', 'fore', 'hand', 'fing'];
  const u = upper + side, l = lower + side, e = end + side, x = side === 'L' ? 1 : -1;
  const at = A.P[e].clone().sub(A.P.hips).setY(A.P[e].y).applyQuaternion(local);
  const orientation = A.Q[e].clone().premultiply(local);
  const bend = A.P[l].clone().sub(temp.lerpVectors(A.P[u], A.P[e], 0.5)).applyQuaternion(local);
  axis.subVectors(A.P[e], A.P[u]).applyQuaternion(local).normalize();
  const swivel = angle(bend.applyQuaternion(inv.setFromUnitVectors(axis, down)));
  const upperSq = A.r[u].distanceToSquared(A.r[l]), lowerSq = A.r[l].distanceToSquared(A.r[e]);
  return { base, u, l, e, tip: tip + side, leg, x, at, swivel, upperSq, lowerSq, orientation, target: at.clone(), rotation: orientation.clone(), bend };
}

// Measure swivel around the long axis of the limb. Rotating this frame
// with the leg avoids a knee flip when the ankle passes under the pelvis.
function pivot(A, f, t, dt) {
  const start = A.P[f.u], d = Math.max(0.09, axis.subVectors(f.target, start).length());
  axis.normalize(); q.setFromUnitVectors(down, axis);
  const toward = angle(f.bend.applyQuaternion(inv.copy(q).invert()));
  const rate = dt * (5 + 7 * ease(t, 0.18, 0.50));
  f.swivel += THREE.MathUtils.clamp(wrap(toward - f.swivel), -rate, rate);

  // The two bone lengths define a circle of possible knee/elbow positions.
  // Constrain the bend to the arc that clears the ground.
  const along = (d * d + f.upperSq - f.lowerSq) / (2 * d), radius = Math.sqrt(Math.max(0, f.upperSq - along * along));
  const height = start.y + axis.y * along, room = radius * Math.hypot(axis.x, axis.z), low = f.leg ? 0.056 : 0.042;
  if (room > 1e-5 && height < low + room) {
    const limit = Math.acos(THREE.MathUtils.clamp((low - height) / room, -1, 1));
    const off = wrap(f.swivel - angle(axis));
    f.swivel += THREE.MathUtils.clamp(off, -limit, limit) - off;
  }
  return pole.set(Math.sin(f.swivel), 0, Math.cos(f.swivel)).applyQuaternion(q);
}

// A hand starting above the head can bring a sleeve through a half turn
// as the elbow bends. Follow the solved bone axis but ease its twist.
function untwist(A, parent, n, end, last, dt) {
  temp.subVectors(A.r[end], A.r[n]).normalize();
  axis.copy(temp).applyQuaternion(A.Q[n]);
  last.premultiply(q.setFromUnitVectors(temp.applyQuaternion(last), axis)).rotateTowards(A.Q[n], 9 * dt);
  A.set(n, parent, inv.copy(A.Q[parent]).invert().multiply(last));
}

function tuck(A, f, t) {
  // If the ankle started behind the hips, bring it around to the side
  // after the hands take the weight, leaving room for the bent knee.
  const behind = f.x > 0 && f.at.z < 0;
  const pull = behind ? ease(t, 0.15, 0.58) : f.x > 0 ? ease(t, 0, 0.41) : ease(t, 0.08, 0.55);
  const lift = 4 * pull * (1 - pull);
  f.target.lerpVectors(f.at, A.P[f.e], pull);
  f.rotation.slerpQuaternions(f.orientation, A.Q[f.e], pull);
  f.target.x += lift * (behind ? 0.25 : f.x > 0 ? 0.09 : -0.18);
  // Roll onto the toes as the back heel comes up.
  const pitch = temp.set(0, 0, 1).applyQuaternion(f.rotation).y;
  f.flex = Math.min(0, pitch) * ease(t, 0, 0.10) * (1 - ease(t, 0.78, RELEASE));
  const ground = Math.max(A.r[f.e].y, A.r[f.tip].y - temp.subVectors(A.r[f.tip], A.r[f.e]).applyQuaternion(f.rotation).y - 0.010 * f.flex);
  f.target.y += Math.max(0, ground - f.target.y) * ease(t, 0, 0.09) * (1 - ease(t, 0.8, RELEASE));
  if (f.x < 0) f.target.y += 0.04 * lift;
  // Hand the bend direction back to the standing pose as the feet settle.
  f.bend.subVectors(A.P[f.l], temp.lerpVectors(A.P[f.u], A.P[f.e], 0.5)).normalize();
  f.bend.lerp(temp.set(f.x * 0.16, 0, 1), 1 - ease(t, BLEND, 0.84));
}

function brace(A, f, t) {
  const reach = ease(t, 0, 0.17), release = ease(t, f.x > 0 ? 0.21 : 0.27, 0.60);
  f.target.lerpVectors(f.at, f.brace, reach).lerp(A.P[f.e], release);
  f.target.x += f.x * 0.10 * 4 * reach * (1 - reach);
  f.rotation.slerpQuaternions(f.orientation, f.palm, reach).slerp(A.Q[f.e], release);
  const fingers = temp.subVectors(A.r[f.tip], A.r[f.e]).applyQuaternion(f.rotation);
  f.target.y += Math.max(0, 0.060 - f.target.y - 1.7 * fingers.y) * ease(t, 0, 0.06);
  f.bend.subVectors(A.P[f.l], temp.lerpVectors(A.P[f.u], A.P[f.e], 0.5)).normalize();
  f.bend.lerp(temp.set(f.x, 0.1, -0.30), 1 - release);
}

// Blend the torso locally, but move hands and shoes in the plane of the floor.
// Blending thigh and knee rotations alone can sweep a heel through the floor.
export class Recovery {
  constructor(A, turn) {
    this.t = 0;
    const B = A.h.bones, names = new Map(Object.entries(B).map(([n, b]) => [b, n]));
    this.hip = new THREE.Vector3(0, B.hips.position.y, 0);
    const local = q.setFromAxisAngle(up, -turn);
    this.joints = [];
    for (const [n, b] of Object.entries(B)) {
      const from = b.quaternion.clone();
      if (n === 'hips') from.premultiply(local);
      this.joints.push({ n, b, parent: names.get(b.parent), from });
    }
    this.limbs = [];
    const back = temp.subVectors(A.P.neck, A.P.hips).applyQuaternion(local).z < 0;
    for (const side of ['L', 'R']) {
      const arm = chain(A, local, side, false);
      arm.brace = new THREE.Vector3(arm.x * 0.36, 0.062, back ? -0.28 : 0.28);
      // Turn the fingers forward and the palm down, slightly splayed.
      arm.palm = new THREE.Quaternion().setFromAxisAngle(up, arm.x * 0.38)
        .multiply(inv.setFromAxisAngle(temp.set(1, 0, 1).normalize(), Math.PI)).multiply(A.palm[side]);
      // A short faint can be over before the shoulder gets near the floor.
      if (A.P[arm.u].y < 0.42) {
        arm.shoulder = A.Q[arm.u].clone().premultiply(local);
        arm.elbow = A.Q[arm.l].clone().premultiply(local);
        this.limbs.push(arm);
      }
      this.limbs.push(chain(A, local, side, true));
    }
  }

  step(A, dt) {
    const t = (this.t += dt), k = ease(t, 0, BLEND);
    if (t >= RELEASE) return;
    for (const f of this.limbs) {
      if (f.leg) tuck(A, f, t);
      else brace(A, f, t);
    }
    if (k < 1) {
      A.P.hips.lerp(this.hip, 1 - ease(t, 0.095, BLEND)); A.h.bones.hips.position.copy(A.P.hips);
      // Refresh the cached joint transforms too. Another fall may start mid-rise.
      for (const { n, b, parent, from } of this.joints) A.set(n, parent, q.slerpQuaternions(from, b.quaternion, k));
    }
    for (const f of this.limbs) {
      A.limb(f.base, f.u, f.l, f.e, f.target, pivot(A, f, t, dt), f.rotation);
      if (!f.leg) {
        untwist(A, f.base, f.u, f.l, f.shoulder, dt);
        untwist(A, f.u, f.l, f.e, f.elbow, dt);
        A.set(f.e, f.l, inv.copy(A.Q[f.l]).invert().multiply(f.rotation));
      }
      A.set(f.tip, f.e, f.leg ? A.rot(f.flex) : A.h.bones[f.tip].quaternion);
      if (A.skirt && f.leg) {
        const i = f.x > 0 ? 0 : 3;
        A.h.legs[i].copy(A.P[f.u]); A.h.legs[i + 1].copy(A.P[f.l]); A.h.legs[i + 2].copy(A.P[f.e]);
      }
    }
  }
}
