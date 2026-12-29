import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { action, details, hotel, lounge } from '../src/play/sound/takes.js';
import { SETS } from '../src/play/sound/life.js';

// The mono MPEG-1 banks have an Info tag after the frame header and 17 bytes
// of side information. Its frame count excludes the tag frame itself.
function seconds(url) {
  const data = readFileSync(url);
  assert.equal(data.toString('ascii', 0, 3), 'ID3');
  const frame = 10 + data.subarray(6, 10).reduce((size, byte) => size * 128 + byte, 0);
  assert.equal(data.readUInt16BE(frame), 0xfffb, 'MPEG-1 Layer III');
  assert.equal(data[frame + 3] >> 6, 3, 'mono');
  const rate = [44100, 48000, 32000][(data[frame + 2] >> 2) & 3];
  const info = frame + 4 + 17;
  assert.equal(data.toString('ascii', info, info + 4), 'Info');
  assert.equal(data.readUInt32BE(info + 4), 15, 'full Info tag');
  assert.equal(data.readUInt32BE(info + 12), data.length - frame, 'complete audio file');
  const frames = data.readUInt32BE(info + 8);
  // Two 12-bit values in the encoder extension give delay and end padding.
  const trim = data.readUIntBE(info + 120 + 21, 3);
  return (frames * 1152 - (trim >> 12) - (trim & 4095)) / rate;
}

const required = {
  action: 'rifle1 rifle2 valley open close brass glass1 glass2 shard scatter thud steel wood stone chain crash tap key stamp inhale exhale boom'.split(' '),
  details: 'step snow cloth paper grunt gasp bell creak scrape whoosh ceramic cable ratchet steam splash drop zap ice flame goat eagle parrot parrot2 pistol fallCry longCry phone gong horn cuckoo coins kettle ricochet plaster door split skid shutter cough sneeze steps china knock canvas'.split(' '),
  hotel: ['wind', 'howl', ...Object.keys(SETS)],
  lounge: ['strings', 'swing', 'piano', 'violin', 'cello']
};

for (const [bank, { url, clips }] of Object.entries({ action, details, hotel, lounge })) {
  test(`the ${bank} bank has a separate, complete recording for every sound`, () => {
    assert.ok(url.pathname.endsWith(`/${bank}.mp3`));
    assert.deepEqual(new Set(Object.keys(clips)), new Set(required[bank]));
    const duration = seconds(url);
    let end = 0;
    for (const [name, [start, length]] of Object.entries(clips).sort((a, b) => a[1][0] - b[1][0])) {
      assert.ok(Number.isFinite(start) && start >= end, `${name} starts before ${end}s`);
      assert.ok(Number.isFinite(length) && length > 0, `${name} has invalid length`);
      end = start + length;
      assert.ok(end <= duration, `${name} runs past ${duration}s`);
    }
  });
}

test('menu preloading prepares the action bank once without opening a live audio context', async t => {
  const {preload, loadSounds} = await import('../src/play/sound/bank.js');
  const requests = [];
  let ready;
  const prepared = new Promise(resolve => { ready = resolve; });
  class Decoder {
    createBuffer(channels, length, rate) {
      const data = new Float32Array(length);
      return {sampleRate:rate, duration:length/rate, getChannelData:() => data};
    }
    async decodeAudioData(bank) {
      const [start, length] = Object.values(bank.clips).at(-1);
      if (bank === action) setImmediate(ready);
      return this.createBuffer(1, Math.ceil((start + length + 0.05) * 8000), 8000);
    }
  }
  const previous = globalThis.OfflineAudioContext;
  t.after(() => {
    if (previous === undefined) delete globalThis.OfflineAudioContext;
    else globalThis.OfflineAudioContext = previous;
  });
  globalThis.OfflineAudioContext = Decoder;
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url.href);
    const bank = [action, details, hotel, lounge].find(entry => entry.url.href === url.href);
    return { ok: true, arrayBuffer: async () => bank };
  });
  preload(); preload();
  await prepared;
  assert.deepEqual(requests,[action.url.href]);
  const sound = {ctx:new Decoder(), buffers:new Map(), life:{startWeather() {}}};
  const loaded = loadSounds(sound);
  assert.ok(sound.buffers.has('tap') && sound.buffers.has('rifle1'), 'first input can play synchronously');
  assert.deepEqual(await loaded,[true,true,true,true]);
  assert.equal(requests.filter(url => url === action.url.href).length,1);
});
