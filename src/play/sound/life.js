import { clamp, any } from './synth.js';
import { compose, STYLE } from './band.js';

const KEEP = 14, LULL = 0.36, WEARY = new Set(['buzz', 'hiss', 'motor', 'water']), LID = { strings: 2600, swing: 5200, piano: 5600, cello: 2300, violin: 3600 }, PLAYS = { strings: 0.5, swing: 0.22, piano: 0.2, cello: 0.38, violin: 0.46 };
const QUIET = { talk: 16, crowd: 16, telly: 10, air: 17, draught: 12, fire: 2, sizzle: 12, water: 11, bubble: 8, hiss: 5, blow: 6, motor: 0, buzz: 2, clock: 0, bees: 8, gallop: 4, bark: 4, caw: 3, skate: 6, snore: 0, drip: 6, crackle: 4, alarm: 7 };
export const SETS = Object.fromEntries(Object.entries(QUIET).map(([k, db]) => [k, 0.42 * 10 ** (-db / 20)]));
const MACHINE = { floor_polisher: ['motor', 1.6, 0.4], belt_massager: ['motor', 1.1, 0.4], shoe_polisher: ['motor', 1.9, 0.35], pool_chemicals: ['motor', 2.7, 0.16], pressure_cooker: ['bubble', 0.7, 0.3], mud_bath: ['bubble', 0.55, 0.3], mechanical_bull: ['motor', 0.8, 0.6], revolving_buffet: ['motor', 0.5, 0.2], snow_groomer: ['motor', 0.55, 1.4], static_machine: ['buzz', 0.8, 0.3], stand_mixer: ['motor', 1.5, 0.5], meat_slicer: ['motor', 2.3, 0.4], treadmill: ['motor', 1.25, 0.4], hair_dryer: ['motor', 3.4, 0.4], snow_cannon: ['motor', 2, 0.9], generator: ['motor', 0.62, 0.8], steam_press: ['motor', 0.8, 0.4], ceiling_fan: ['motor', 0.5, 0.16], lift: ['motor', 0.9, 0.35], cable_car: ['motor', 0.7, 0.5], snowmobile: ['motor', 1.2, 1], hot_tub: ['bubble', 1, 0.4], deep_fryer: ['sizzle', 1, 0.45], chocolate_fountain: ['bubble', 1.3, 0.14] };
const ANIMAL = { horses: ['gallop', 0.8], dog: ['bark', 0.7], crows: ['caw', 0.55], bees: ['bees', 0.55] }, TUNE = { speaker_stack: 'strings', gramophone: 'strings', jukebox: 'swing', grand_piano: 'piano', cello: 'cello', music_stand: 'violin' };
const busy = (w, t, verbs) => w.people.some(p => !p.dead && p.using?.thing === t && (!verbs || verbs.includes(p.using.verb))), centre = r => ({ x: (r.min.x + r.max.x) / 2, y: r.min.y + 1.5, z: (r.min.z + r.max.z) / 2 });

export class Life {
  constructor(sound) {
    this.sound = sound; this.on = new Map(); this.plinks = new Map(); this.stopped = new Set(); this.rings = []; this.hush = new Map(); this.quiet = 0; this.tune = null; this.nextBar = 0; this.due = 0; this.lulled = 0; const { ctx, out, synth } = sound; this.gale = ctx.createGain(); this.gale.connect(out);
    this.wind = [-0.7, 0.7].map(side => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = synth.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.value = 260; g.gain.value = 0; p.pan.value = side; s.connect(f).connect(g).connect(p).connect(this.gale); s.start(0, side + 1); return { f, g, side }; });
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); this.howl = ctx.createGain(); this.howl.gain.value = 0; this.howlF = f; s.buffer = synth.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 26; f.frequency.value = 620; s.connect(f).connect(this.howl).connect(this.gale); s.start();
  }
  lull(secs) { const { gain } = this.gale, t = this.sound.ctx.currentTime; if (t + secs <= this.lulled) return; this.lulled = t + secs; gain.cancelScheduledValues(t); gain.setTargetAtTime(LULL, t, 0.07); gain.setTargetAtTime(1, this.lulled, 0.45); }
  playing(w, t) { if (t.gone || this.stopped.has(t) || t.burning) return false; if (t.type === 'gramophone') return t.on || busy(w, t, ['listen', 'use']); return w.powered(t); }

  heard(e, w) {
    const t = e.thing, now = this.sound.ctx.currentTime; if (e.kind === 'shot' && t && TUNE[t.type] && !t.def.power && (t.type !== 'gramophone' || this.on.has(`m${t.id}`))) this.stopped.add(t); if (t && ['switched_on', 'repaired'].includes(e.kind) && e.cause?.kind !== 'shot') this.stopped.delete(t);
    if (e.kind === 'alarm') this.rings.push({ id: e.id, at: e.at, room: e.room, from: now }); if (e.kind === 'alarm' || e.kind === 'explosion') this.over = true; if (e.loud >= 0.8 && e.who === undefined && !['alarm', 'switched_on'].includes(e.kind)) { const until = now + 1.2 + e.loud * 1.2; if (e.loud >= 1.4) this.quiet = until; else if (e.room) this.hush.set(e.room.id, until); }
  }

  wants(w, wind = 0.4) {
    const out = [], now = this.sound.ctx.currentTime, add = (key, loop, at, room, level, more) => out.push({ key, loop, at, room, level, ...more });
    for (const t of w.things.values()) {
      if (t.gone) continue; const id = t.id, live = w.powered(t);
      if (!this.over && t.def.sound === 'music' && this.playing(w, t)) { add(`m${id}`, null, t.pos, t.room, 0.85, { style: TUNE[t.type] ?? 'strings', thin: t.type === 'gramophone' ? 480 : 0 }); if (t.type === 'gramophone') add(`g${id}`, 'crackle', t.pos, t.room, 0.5, { shy: 1 }); }
      if (t.def.sound === 'chatter' && live && !t.parts.screen?.broken) add(`v${id}`, 'telly', t.pos, t.room, 0.35, { shy: 1 });
      if (t.burning) add(`f${id}`, 'fire', t.pos, t.room, 0.7 + Math.min(0.6, t.half.x * t.half.z)); else if (t.lit && t.half.x * t.half.z > 0.3) add(`f${id}`, 'fire', t.pos, t.room, 0.3, { shy: 0.6 });
      if ((t.live || t.charged) && w.circuits.get(t.room.circuit).on) add(`z${id}`, 'buzz', t.pos, t.room, 0.4);
      if (t.leak > 0 && t.litres > 0) { const dry = t.fluid.airborne; add(`l${id}`, dry ? 'hiss' : 'water', t.pos, t.room, t.type === 'sprinkler' ? 0.8 : dry ? 0.35 : 0.5, { speed: dry ? 1.2 : 1 }); } else if (t.venting) add(`l${id}`, 'hiss', t.pos, t.room, 0.35, { speed: 0.7 });
      if (t.boiling && t.litres > 0) add(`b${id}`, 'bubble', t.pos, t.room, 0.6);
      const m = MACHINE[t.type]; if (m && (live || t.type === 'generator' && t.on || t.type === 'snowmobile' && t.runaway || t.type === 'snow_groomer' && t.moving) && (t.runaway || t.surprise || t.ride || t.moving || t.def.power?.on === false || busy(w, t))) add(`e${id}`, m[0], t.pos, t.room, m[2] * (t.runaway || t.surprise ? 1.6 : 1), { speed: m[1] * (t.runaway ? 1.35 : 1), shy: t.runaway || t.surprise ? 0 : 0.7 });
      if (t.def.blows && live && Object.values(t.parts).every(p => p.role !== 'blade' || !p.broken)) add(`w${id}`, 'blow', t.pos, t.room, t.def.aims ? 0.9 : 0.25, { speed: t.def.aims ? 1.1 : 0.7, shy: t.def.aims ? 0.2 : 0.95 });
      if (t.type === 'grandfather_clock' && !t.cause) add(`c${id}`, 'clock', t.pos, t.room, 0.6, { shy: 1 });
    }
    for (const q of w.puddles) { if (q.burning) add(`q${q.id}`, 'fire', q.at, q.room, 1); if (q.live && !q.frozen) add(`u${q.id}`, 'buzz', q.at, q.room, 0.45); }
    w.animals.forEach((a, i) => { const k = ANIMAL[a.kind]; if (k && a.left > 0) add(`a${i}`, k[0], a.pos, a.room, k[1]); });
    const crowd = new Map(); for (const p of w.people) {
      if (p.dead) continue; const u = p.using; if (p.asleep && p.down > 0) add(`s${p.id}`, 'snore', p.pos, p.room, 0.5, { shy: 0.8 }); if (u?.verb === 'skate') add(`k${p.id}`, 'skate', p.pos, p.room, 0.3, { shy: 0.7 }); if (!this.over && u?.verb === 'play' && TUNE[u.thing.type] && !(p.freeze > 0) && !this.stopped.has(u.thing)) add(`p${p.id}:${u.thing.id}`, null, u.thing.pos, p.room, 0.8, { style: TUNE[u.thing.type], drunk: p.drunk });
      if (p.able && !p.asleep && !p.fleeing) crowd.set(p.room, [...(crowd.get(p.room) ?? []), p]);
    }
    for (const [r, all] of crowd) { if (all.length < 2 || now < this.quiet || now < (this.hush.get(r.id) ?? 0)) continue; const mid = k => all.reduce((s, p) => s + p.pos[k], 0) / all.length, n = all.length; add(`t${r.id}${n > 4 ? 'c' : ''}`, n > 4 ? 'crowd' : 'talk', { x: mid('x'), y: r.min.y + 1.5, z: mid('z') }, r, 0.34 + 0.09 * Math.min(6, n), { calm: 1 }); }
    // One source per room even when an explosion takes out the whole front.
    if (w.draughts?.length && wind > 0) {
      const gaps = new Map();
      for (const { room, at, cause } of w.draughts) {
        if (cause?.pane == null) continue;
        if (!gaps.has(room)) gaps.set(room, { x: 0, y: 0, z: 0, n: 0 });
        const g = gaps.get(room); g.x += at.x; g.y += at.y; g.z += at.z; g.n++;
      }
      for (const [room, { x, y, z, n }] of gaps) {
        const level = (0.18 + 0.2 * Math.min(2, wind)) * Math.min(1.5, Math.sqrt(n));
        add(`draught:${room.id}`, 'draught', { x: x / n, y: y / n, z: z / n }, room, level, { indoors: false, shy: 0.9 });
      }
    }
    if (w.weather === 'thaw') add('drip', 'drip', { x: -3, y: 4, z: 1 }, w.rooms.get('terrace'), 0.35);
    this.rings = this.rings.filter(r => now - r.from < 16); for (const r of this.rings) add(`r${r.id}`, 'alarm', r.at, r.room, 1.1 * Math.min(1, (16 - now + r.from) / 11) ** 1.5);
    return out;
  }

  update(w, view, { wind, rate, music }) {
    const { sound } = this, { ctx } = sound, t = ctx.currentTime; if (t < this.due) return; this.due = t + 0.1; const inside = sound.focusOn(w, view), base = 0.19 + 0.3 * wind ** 0.7, tone = 190 + 60 * wind, howl = clamp(wind - 1.5, 0, 1), gust = 0.5 + 0.28 * Math.sin(t * 0.31) + 0.22 * Math.sin(t * 0.113 + 2), near = 1 - 0.45 * inside, still = rate === 0 ? 0.35 : 1;
    for (const { f, g, side } of this.wind) { const sway = gust + 0.2 * Math.sin(t * 0.23 + side * 2); g.gain.setTargetAtTime(0.115 * base * near * still * (0.55 + 0.7 * sway * Math.min(1, 0.4 + wind * 0.3)), t, 0.5); f.frequency.setTargetAtTime(tone * (0.75 + 0.6 * sway), t, 0.7); } this.howl.gain.setTargetAtTime(howl * 0.16 * near * still * Math.max(0, gust - 0.45) ** 1.5, t, 0.8); this.howlF.frequency.setTargetAtTime(520 + 330 * gust, t, 0.9);
    const list = w && rate > 0 ? this.wants(w, wind).filter(n => (n.loop ? sound.buffers.has(n.loop) : music)) : []; if (w && rate > 0 && inside > 0.05 && sound.buffers.has('air')) list.push({ key: 'air', loop: 'air', at: sound.mark(view), room: null, level: 0.3 * inside, indoors: true }); for (const n of list) { n.ear = sound.hear(n.at, n.indoors ?? !n.room?.outdoors, n.loop ? n.room : null); n.loud = n.level * n.ear.gain * (1 - (n.shy ?? 0) * (1 - n.ear.focus) * 0.9) * (n.calm ? 1 - 0.2 * n.ear.focus : 1); }
    const keep = new Set(list.sort((a, b) => b.loud - a.loud).slice(0, KEEP).map(n => n.key)); for (const [key, v] of this.on) if (!keep.has(key)) this.stop(key, v, v.bend && w && rate > 0 && music ? 0.7 : 0.25);
    let fresh = false; for (const n of list) { if (!keep.has(n.key)) continue; let v = this.on.get(n.key); if (!v) { v = this.begin(n); this.on.set(n.key, v); fresh ||= !n.loop; }
      const speed = n.speed ?? 1;
      if (v.source && speed !== v.speed) {
        v.speed = speed;
        v.source.playbackRate.setTargetAtTime(v.pitch * speed, t, 0.12);
      }
      v.drunk = n.drunk ?? 0; v.spot.aim(n.ear, t); const worn = WEARY.has(n.loop) ? 0.3 + 0.7 * Math.exp((v.born - t) / 15) : 1; v.gain.gain.setTargetAtTime(n.loud * (worn + (1 - worn) * n.ear.focus) * (n.loop ? SETS[n.loop] : PLAYS[n.style] / Math.sqrt([...this.on.values()].filter(o => o.style).length)), t, 0.2); }
    this.perform(t, fresh); this.drip(w, rate, t);
  }

  drip(w, rate, t) {
    const { sound } = this, next = new Map(); if (w?.drips && rate > 0) for (const d of w.drips) {
      const floor = { x: d.at.x, y: d.room.min.y, z: d.at.z }, ear = sound.hear(floor, !d.room.outdoors, d.room), key = `${d.room.id}:${Math.round(floor.x * 2)}:${Math.round(floor.z * 2)}`; if (ear.focus < 0.3) continue; let due = this.plinks.get(key) ?? t + any(0, 0.3);
      if (due < t + 0.1) { if (sound.synth.live < 170) { const s = sound.spot(ear, { echo: 0.03 }); sound.synth.drops(s.in, Math.max(t, due), 1, 0, 0.5, 750, 1700); sound.synth.hiss(s.in, Math.max(t, due), { f: 2700, q: 0.8, gain: 0.06, attack: 0.001, decay: 0.03 }); } due = Math.max(t, due) + any(0.7, 1.3) * 1.1 / (1 + 9 * d.rate); } next.set(key, due);
    } this.plinks = next;
  }

  begin(n) {
    const { sound } = this, { ctx } = sound, spot = sound.spot({ ...n.ear, gain: 1 }, { echo: n.room?.outdoors ? 0.25 : 0.05, thin: n.thin }), gain = ctx.createGain(), born = ctx.currentTime; gain.gain.value = 0; if (!n.loop) { const bend = ctx.createConstantSource(), lid = ctx.createBiquadFilter(); lid.type = 'lowpass'; lid.frequency.value = LID[n.style]; bend.offset.value = 0; bend.start(); gain.connect(lid).connect(spot.in); return { spot, gain, lid, bend, born, style: n.style }; } gain.connect(spot.in);
    const s = ctx.createBufferSource(), pitch = any(0.95, 1.05), speed = n.speed ?? 1;
    s.buffer = sound.buffers.get(n.loop); s.loop = true; s.playbackRate.value = speed * pitch;
    s.connect(gain); s.start(ctx.currentTime, any(0, s.buffer.duration));
    return { spot, gain, born, source: s, pitch, speed };
  }
  stop(key, v, fade) { const { ctx } = this.sound, t = ctx.currentTime, end = t + fade, src = v.bend ?? v.source; this.on.delete(key); v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, v.bend && fade > 0.5 ? t + fade * 0.5 : t, fade * 0.18); if (v.bend && fade > 0.5) v.bend.offset.linearRampToValueAtTime(-1700, end); src.onended = () => { for (const n of [src, v.gain, v.lid]) n?.disconnect(); v.spot.close(); }; src.stop(end + 0.1); }
  clear() {
    if (this.lulled) {
      const t = this.sound.ctx.currentTime;
      this.gale.gain.cancelScheduledValues(t); this.gale.gain.setTargetAtTime(1, t, 0.07); this.lulled = 0;
    }
    for (const [key, v] of [...this.on]) this.stop(key, v, 0.25); this.stopped.clear(); this.plinks.clear(); this.hush.clear(); this.rings = []; this.quiet = 0; this.over = false; this.tune = null; this.nextBar = 0; this.due = 0; }

  perform(t, fresh) {
    const band = [...this.on.values()].filter(v => v.style); if (!band.length) return; if (!this.tune || fresh && t < this.rest) { this.tune = compose(); this.bar = 0; this.nextBar = Math.max(t + 0.08, 0); this.rest = 0; } if (t < this.nextBar - 0.25) return;
    if (this.bar >= this.tune.bars.length) { this.rest = this.nextBar + any(7, 15); this.tune = compose(); this.bar = 0; this.nextBar = this.rest; return; } const at = Math.max(t, this.nextBar), bar = this.tune.bars[this.bar++]; this.nextBar = at + this.tune.beat * 3; for (const v of band) STYLE[v.style](this.sound.synth, v.gain, at, bar, this.tune, v.bend, v.drunk);
  }
}
