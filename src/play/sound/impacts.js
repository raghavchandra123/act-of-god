import { any, clamp, pick } from './synth.js';
import { main, mass, second } from './shared.js';
import { cycleScale, EJECT, LAND } from '../../world/perch.js';

// A heavy object can transfer a lot of energy at low speed. Use energy for
// the low-end thump and change in speed for the sharpness of the contact.
export function crash(k, to, t, e, g) {
  const kg = mass(e), energy = e.energy, other = second(e.thing);
  const strike = energy == null ? 1 : clamp(Math.sqrt(2 * Math.max(0, energy) / kg) / 8, 0, 1);
  const weight = energy == null ? 1 : clamp(Math.log1p(Math.max(0, energy) / 50) / 4, 0, 1);
  k.hit(to, t, main(e.thing), (0.65 + 0.35 * strike) * g, kg, strike);
  if (kg > 25) k.thud(to, t, (0.18 + 0.42 * weight) * g, kg);
  if (other) k.hit(to, t + 0.018 + 0.035 * (1 - strike), other, (0.12 + 0.28 * strike) * g, kg * 0.3, strike);
}

// The break already includes the shower of splinters. Time just the floor
// contacts separately, from a lower cluster and one high piece of glass.
export function paneBreaks(k, to, t, e, g, world) {
  const pane = world?.built?.panes?.find(p => p.index === e.pane);
  const floor = e.dir > 0 && world && e.at ? world.roomAt({ ...e.at, z: 0.8 })?.min.y ?? 0 : e.room?.min.y ?? 0;
  const y0 = pane?.y0 ?? floor + 0.1, y1 = pane?.y1 ?? y0 + 4;
  const area = pane ? (pane.x1 - pane.x0) * (y1 - y0) : 8;
  const size = clamp(Math.sqrt(area / 8), 0.55, 1.2), speed = clamp((e.speed ?? 6) / 12, 0, 1);
  const strength = g * (0.67 + 0.33 * speed), debris = strength * (e.dir > 0 ? 0.77 : 1);
  k.sample(to, t, pick(['glass1', 'glass2']), strength, { rate: any(0.94, 1.04) * size ** -0.24 });
  const contact = height => {
    const y = y0 + height * (y1 - y0);
    const delay = Math.min(0.25, Math.abs(y - (e.at?.y ?? y)) / (20 + 24 * speed));
    const flight = Math.sqrt(2 * Math.max(0, y - floor) / 9.81);
    return { land: t + delay + flight, flight };
  };
  k.sample(to, contact(any(0.1, 0.23)).land, 'scatter', 0.32 * debris, { rate: any(0.9, 1.1) });
  if (k.live > 150) return;

  const { land, flight } = contact(any(0.74, 0.95)), rate = any(0.83, 1.19);
  // The glass animation caps the upward speed of a rebounding piece at 1.1 m/s.
  const bounce = 2 * clamp(9.81 * flight * 0.12, 0.12, 1.1) / 9.81;
  k.sample(to, land, 'shard', 0.19 * debris, { rate });
  k.sample(to, land + bounce, 'shard', 0.065 * debris, { rate });
}

// The clacks are 160 and 200 ms into the two recordings. Anchor those
// transients to the motion even when the player has the faster bolt.
export function mechanism(k, to, t, reload) {
  const scale = cycleScale(reload), eject = t + EJECT * scale, lock = t + 0.81 * scale;
  const rate = any(0.97, 1.03) / Math.sqrt(scale);
  k.sample(to, eject - 0.16 / rate, 'open', 0.31, { rate });
  k.sample(to, lock - 0.2 / rate, 'close', 0.34, { rate });
  k.sample(to, eject + LAND, 'brass', 0.12, { rate: any(0.95, 1.05) });
}
