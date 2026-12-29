import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../src/play/sound.js';
import { Life } from '../src/play/sound/life.js';
import { bake } from '../src/play/sound/loops.js';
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

test('the wind across a broken edge has headroom and loops without a click', () => {
  const d = bake('draught'); let step = 0, peak = 0;
  for (let i = 1; i < d.length; i++) { step = Math.max(step, Math.abs(d[i] - d[i - 1])); peak = Math.max(peak, Math.abs(d[i])); }
  assert.ok(peak > 0.1 && peak <= 0.96); assert.ok(Math.abs(d[0] - d.at(-1)) < step);
});
