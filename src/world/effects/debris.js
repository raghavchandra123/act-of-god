// All small fragments share one tetrahedron with a flat base. Change its
// proportions and response to impact without adding bodies or draw calls.
const splinter = { length: 2.1, width: 0.33, depth: 1, rebound: 0.25, skid: 0.53 };
const sliver = { length: 1.35, width: 0.72, depth: 0.44, rebound: 0.36, skid: 0.72 };
const rubble = { length: 0.95, width: 0.92, depth: 2.6, rebound: 0.16, skid: 0.43 };
const scrap = { length: 1.45, width: 1, depth: 0.28, rebound: 0, skid: 0, drag: 4.2 };
const chip = { length: 1, width: 0.86, depth: 1, rebound: 0.26, skid: 0.55 };
const shapes = { wood: splinter, rope: splinter, glass: sliver, crystal: sliver, ice: sliver, stone: rubble, plaster: rubble, paper: scrap, plant: scrap, fabric: scrap, fur: scrap };

const G = 9.81, rnd = () => Math.random() * 2 - 1;
export function fragment(at, half, material, push, floor, normal) {
  const shape = shapes[material] ?? chip, s = (0.02 + Math.random() ** 2 * 0.075) * (normal ? 0.45 : 1);
  const x = rnd() * half.x, y = rnd() * half.y, z = rnd() * half.z;
  // Small pieces leave faster. Bias the spray out from the centre of the break.
  const speed = push * (1.18 - 4 * s), radial = 0.55 / Math.max(0.04, Math.sqrt(x * x + y * y + z * z));
  let vx = speed * (rnd() * 0.8 + radial * x), vy = speed * (1.15 * Math.random() + radial * y), vz = speed * (rnd() * 0.8 + radial * z);
  if (normal) {
    const lift = speed * (0.3 + Math.random() * 0.65) - (vx * normal.x + vy * normal.y + vz * normal.z);
    vx += normal.x * lift; vy += normal.y * lift; vz += normal.z * lift;
  }
  const ground = floor + 0.001 + 0.002 * Math.random();
  return {
    shape, x: at.x + x, y: Math.max(at.y + y, ground), z: at.z + z, ground, vx, vy, vz,
    rx: rnd() * Math.PI, ry: rnd() * Math.PI, wx: rnd() * 16, wy: rnd() * 9,
    sx: s * shape.length, sy: s * shape.depth, sz: s * shape.width * (1 + 0.32 * rnd()), still: false
  };
}

function rest(p) {
  p.y = p.ground;
  p.vx = p.vy = p.vz = p.rx = p.wx = p.wy = 0;
  p.still = true;
}

export function tumble(p, dt) {
  const { drag, rebound, skid } = p.shape;
  if (drag) {
    // Light scraps reach terminal velocity and settle on first contact.
    const f = Math.exp(-drag * dt), travel = (1 - f) / drag, terminal = G / drag;
    p.x += p.vx * travel; p.z += p.vz * travel; p.y += (p.vy + terminal) * travel - terminal * dt;
    p.vx *= f; p.vz *= f; p.vy = (p.vy + terminal) * f - terminal;
    p.rx += p.wx * dt; p.ry += p.wy * dt;
    if (p.y <= p.ground) rest(p);
    return;
  }
  // Split the frame at contact. At 5x speed a single frame can contain a
  // whole bounce. Integrating gravity for that entire step kept chips hopping.
  while (dt > 0) {
    const y = p.y + (p.vy - 0.5 * G * dt) * dt, hit = y <= p.ground;
    const t = hit ? (p.vy + Math.sqrt(p.vy * p.vy + 2 * G * (p.y - p.ground))) / G : dt;
    p.x += p.vx * t; p.z += p.vz * t; p.rx += p.wx * t; p.ry += p.wy * t; p.vy -= G * t;
    if (!hit) { p.y = y; return; }
    p.y = p.ground; p.vy *= -rebound;
    if (p.vy < 0.24) { rest(p); return; }
    p.vx *= skid; p.vz *= skid; p.wx *= -0.52; p.wy *= skid; dt -= t;
  }
}
