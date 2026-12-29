import { any, clamp } from './synth.js';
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

// First the sheet fractures, then fragments from different heights touch
// down. Keep one pitch per shard across its first impact and rebound.
export function paneBreaks(k, to, t, e, g, world) {
  const pane = world?.built?.panes?.find(p => p.index === e.pane);
  const floor = e.dir > 0 && world && e.at ? world.roomAt({ ...e.at, z: 0.8 })?.min.y ?? 0 : e.room?.min.y ?? 0;
  const y0 = pane?.y0 ?? floor + 0.1, y1 = pane?.y1 ?? y0 + 4;
  const area = pane ? (pane.x1 - pane.x0) * (y1 - y0) : 8;
  const size = clamp(Math.sqrt(area / 8), 0.55, 1.2), speed = clamp((e.speed ?? 6) / 12, 0, 1);
  const strength = g * (0.67 + 0.33 * speed), n = k.live > 150 ? 8 : Math.round(11 + 8 * size);
  k.hiss(to, t, { type: 'lowpass', f: 800 + 480 * speed, end: 170, gain: strength, attack: 0.001, decay: 0.16 });
  k.hiss(to, t, { type: 'highpass', f: 3900, gain: 0.72 * strength, attack: 0.001, decay: 0.16 + 0.08 * size });
  for (const f of [155, 236]) k.tone(to, t, { f: f / size, end: f * 0.48 / size, gain: 0.38 * g, attack: 0.002, decay: 0.2 * size });
  for (let i = 0; i < n; i++) {
    const y = y0 + (y1 - y0) * (i + Math.random()) / n;
    const delay = Math.min(0.35, Math.abs(y - (e.at?.y ?? y)) * 0.05 + any(0.01, 0.12));
    const fall = Math.sqrt(2 * Math.max(0, y - floor) / 9.81), land = t + delay + fall;
    const f = any(1650, 6200), gain = g * any(0.07, 0.16) * (e.dir > 0 ? 0.77 : 1);
    k.tone(to, t + delay, { f: any(1100, 6600), gain: any(0.09, 0.2) * strength, attack: 0.001, decay: any(0.07, 0.24) });
    k.tone(to, land, { f, gain, attack: 0.001, decay: any(0.06, 0.19) });
    k.hiss(to, land, { f: f * 1.24, q: 1.4, gain: 1.3 * gain, attack: 0.001, decay: 0.03 });
    if (i % 2) k.tone(to, land + fall * any(0.14, 0.34), { f, gain: 0.4 * gain, attack: 0.001, decay: 0.085 });
  }
}

// The bolt runs faster with the upgrade. The empty case still takes the
// same time to fall after it clears the ejection port.
export function mechanism(k, to, t, reload) {
  const scale = cycleScale(reload), eject = t + EJECT * scale, land = eject + LAND, pitch = any(0.94, 1.06);
  k.hiss(to, t + 0.29 * scale, { f: 1100, end: 2900, q: 1.2, gain: 0.16, attack: 0.012, decay: 0.16 * scale });
  k.hiss(to, eject, { f: 3200 * pitch, q: 1.2, gain: 0.24, attack: 0.001, decay: 0.042 });
  k.tone(to, eject, { f: 870 * pitch, gain: 0.085, attack: 0.001, decay: 0.06 });
  k.hiss(to, t + 0.56 * scale, { f: 2400, end: 760, q: 1, gain: 0.17, attack: 0.064 * scale, decay: 0.18 * scale });
  k.hiss(to, t + 0.7 * scale, { f: 1600, gain: 0.22, attack: 0.001, decay: 0.052 });
  k.tone(to, t + 0.81 * scale, { f: 390 * pitch, end: 240, gain: 0.105, attack: 0.001, decay: 0.07 });
  k.tone(to, land, { f: 3700 * pitch, gain: 0.045, attack: 0.001, decay: 0.145 });
  k.hiss(to, land, { f: 1900, gain: 0.075, attack: 0.001, decay: 0.033 });
}
