import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../src/play/sound.js';
import { Life } from '../src/play/sound/life.js';
import { cut } from '../src/play/sound/bank.js';
import { hotel as ambience } from '../src/play/sound/takes.js';
import { at, hotel } from './bench.js';

const centre = p => at((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, p.z);
const smash = (w, p) => w.breakPane(p, null, 1, null, centre(p), 10);

test('a broken pane lets the direct sound through only where the listener can hear past the frame', t => {
  const w = hotel(), s = new Sound(); t.after(() => w.physics.free()); s.world = w;
  const pane = w.panes.find(p => p.index === 0), { room } = pane, { x, y } = centre(pane);
  const ear = at(x, y, 103), source = at(x, y, -10);
  s.view = { camera: { position: ear, aspect: 1.78, fov: 34 }, dir: at(0, 0, -1), k: 0, zoom: 1 };
  const heard = () => s.hear(source, true, room), before = heard();
  smash(w, pane);
  const open = heard(); assert.ok(open.cutoff > 2 * before.cutoff && open.gain > before.gain);
  assert.equal(open.focus, before.focus); assert.equal(open.pan, before.pan);
  assert.deepEqual(s.hear(source, true, w.rooms.get('library')), before);
  ear.x = x + (pane.x1 - x) * 113 / 10;
  assert.ok(heard().cutoff > before.cutoff && heard().cutoff < open.cutoff);
  ear.x += 12; assert.equal(heard().cutoff, before.cutoff);
});

test('wind through broken glazing follows the weather and shares a single voice per room', t => {
  const w = hotel(), life = Object.assign(Object.create(Life.prototype), { sound: { ctx: { currentTime: 0 } }, rings: [] });
  t.after(() => w.physics.free());
  const [a, b] = w.panes.filter(p => p.room.id === 'kitchen'), wind = k => life.wants(w, k).filter(v => v.loop === 'draught');
  assert.equal(wind(1).length, 0); smash(w, a);
  const first = wind(1)[0]; assert.deepEqual(first.at, centre(a));
  assert.ok(first.level > wind(0.3)[0].level); assert.equal(wind(0).length, 0);
  smash(w, b); const both = wind(1); assert.equal(both.length, 1); assert.equal(both[0].key, first.key);
  assert.equal(both[0].at.x, (centre(a).x + centre(b).x) / 2); assert.ok(both[0].level > first.level);
});

test('the recorded draught loops smoothly even when decoded endpoints differ', () => {
  const span = ambience.clips.draught;
  assert.ok(span, 'missing draught recording');
  const rate = 44100, [start, count] = span.map(s => Math.round(s * rate));
  const ctx = { createBuffer(channels, length, sampleRate) {
    const data = new Float32Array(length);
    return { sampleRate, getChannelData: () => data };
  } };
  const decoded = ctx.createBuffer(1, start + count + 1, rate);
  const samples = decoded.getChannelData(0).subarray(start, start + count);
  for (let i = 0; i < count; i++) samples[i] = 0.2 + 0.6 * i / (count - 1);
  const loop = cut(ctx, decoded, span, true).getChannelData(0);
  assert.equal(loop.length, count);
  assert.ok(Math.abs(loop[Math.floor(count / 2)] - 0.5) < 1e-5);
  assert.ok(Math.abs(loop.at(-1) - loop[0]) < 1e-6);
  let step = 0;
  for (let i = 1; i < count; i++) step = Math.max(step, Math.abs(loop[i] - loop[i - 1]));
  assert.ok(step < 0.01, 'the join should not move the click to an adjacent sample');
});
