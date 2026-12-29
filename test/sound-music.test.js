import test from 'node:test';
import assert from 'node:assert/strict';
import { Life } from '../src/play/sound/life.js';

function player() {
  const param = () => ({
    value: 1, cancelScheduledValues() {},
    setTargetAtTime(value, time, lag) { Object.assign(this, { value, time, lag }); }
  });
  const node = () => ({
    gain: param(), playbackRate: param(), frequency: param(),
    connect(next) { return next; }, disconnect() {},
    start(time, offset) { this.offset = offset; }, stop(time) { this.end = time; }
  });
  const ctx = { createGain: node, createBufferSource: node, createBiquadFilter: node, currentTime: 0 };
  const life = new Life({
    ctx, buffers: new Map(['strings', 'piano', 'crackle'].map(key => [key, { duration: 20 }])),
    focusOn: () => 0, hear: at => ({ gain: at.gain, focus: 1 }),
    spot: () => ({ in: node(), aim() {}, close() {} })
  });
  const horn = { type: 'gramophone', id: 1, pos: { gain: 1 }, on: true, def: { sound: 'music' } };
  const piano = { type: 'grand_piano', id: 2, pos: { gain: 1 }, def: {} };
  const world = {
    things: new Map([[1, horn], [2, piano]]), powered: () => false, puddles: [], animals: [],
    people: [{ id: 3, using: { thing: piano, verb: 'play' }, drunk: 1 }]
  };
  const tick = (music = true) => {
    ctx.currentTime += 0.25;
    life.update(world, null, { music, wind: 0, rate: 1 });
  };
  return { life, tick, horn, ctx };
}

test('changing rooms crossfades one performance at its original speed and keeps the playhead', () => {
  const { life, tick, horn, ctx } = player();
  tick();
  assert.deepEqual([...life.on.keys()], ['p3:2']);
  const piano = life.on.get('p3:2');
  horn.pos.gain = 1.8;
  tick();
  const record = life.on.get('m1');
  assert.equal(piano.source.playbackRate.value, 1);
  assert.equal(piano.gain.gain.value, 0);
  assert.equal(piano.gain.gain.time, ctx.currentTime);
  assert.equal(piano.gain.gain.lag, record.gain.gain.lag);
  assert.equal(record.source.offset, 0.25);
  assert.equal(life.on.size, 2);
  assert.ok(life.on.has('g1'));
  tick(false);
  assert.equal(life.on.size, 0, 'surface noise follows the gramophone');
});

test('shooting a turntable out of earshot still stops it', () => {
  const { life, tick, horn } = player();
  tick();
  life.heard({ kind: 'shot', thing: horn });
  horn.pos.gain = 2;
  tick();
  assert.deepEqual([...life.on.keys()], ['p3:2']);
});
