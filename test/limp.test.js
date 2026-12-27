import { Meters } from '../src/play/meters.js';
import { gear } from '../src/sim/upgrades.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { page, seen, said } from './page.js';
import { decode } from '../src/world/pack.js';
import { register } from '../src/actors/humanModel.js';
import { BODIES } from '../src/actors/cast.js';
import { buildProps } from '../src/actors/props.js';
import { createActor } from '../src/actors/people.js';
import { makeContract, buildWorld } from '../src/sim/contract.js';
import { fresh, offers } from '../src/play/career.js';
import { DEATHS } from './deaths.js';

const pack = n => { const head = JSON.parse(readFileSync(`public/people/${n}.json`)); return [head, decode(head, new Uint8Array(gunzipSync(readFileSync(`public/people/${n}.pak`))))]; };
for (const b of BODIES) { const [head, attrs] = pack(`${b}_far`), tiny = { head: pack(`${b}_tiny`)[0], attrs: pack(`${b}_tiny`)[1] }; register(b, head, attrs, tiny); register(`${b}_far`, head, attrs, tiny); }
buildProps();
const body = page('desk', 'hud'), { Hud } = await import('../src/play/hud.js'), { Session } = await import('../src/play/session.js'), H = new Hud(), hud = body.querySelector('#hud');
const quiet = () => new Proxy({}, { get: () => () => {} }), c = fresh(1), o = offers(c)[0], k = makeContract(o.seed, { level: o.level });
const session = (w, p) => { const a = createActor(p); p.target = true; const s = Object.assign(Object.create(Session.prototype), buildWorld(k), { world: w, target: p, stage: { props: quiet(), effects: quiet() }, crowd: { actors: new Map([[p, a]]), update: dt => a.update(dt, p, w), mark() {} }, view: {}, look: () => ({ kind: 'person', person: p, zone: 'chest' }), offer: o, career: c, contract: k, kit: [], meters: new Meters(), rifle: gear('rifle'), tool: null, first: null, mode: 'live', acc: 0, reload: 0, slow: 0, lines: [], cursor: w.events.length, shots: 0, ended: null, filing: 0, hover: null, tick: 0, listeners: new Set() }); H.open(s); return s; };
const HIDDEN = { 'in the tank': DEATHS.suffocated.tank, 'in the closed wall bed': DEATHS.suffocated['wall bed'], 'behind the wall bed': DEATHS.crushed['wall bed'], 'under the ice': DEATHS.drowned.lake, 'under a chandelier': DEATHS.crushed.chandelier };

for (const [where, make] of Object.entries(HIDDEN)) test(`dead, and ready to be filed, only once the body lies still: ${where}`, () => {
  const { w, p } = make(), s = session(w, p), step = () => { s.update(1 / 30); H.update({ scoped: true, t: (clock += 1) }); }, who = () => said(hud.querySelector('#who')), slip = () => !hud.querySelector('#file').hidden; let wait = 0, clock = 0;
  for (let i = 0; i < 3600 && !p.dead; i++) step(); assert.ok(p.dead); assert.ok(!s.limp()); s.file(); assert.equal(s.filing, 0);
  for (; !s.limp() && wait < 200; wait++) { assert.match(who(), /Dying/); assert.doesNotMatch(who(), /Dead/); assert.ok(!seen(hud).includes('Dead')); assert.ok(!slip()); s.file(); assert.equal(s.filing, 0); step(); }
  assert.ok(s.limp()); assert.ok(wait > 0 && wait < 30 * 4.2, `${wait} frames`); H.update({ scoped: true, t: (clock += 1) }); assert.match(who(), /Dead/); assert.ok(slip()); s.file(); assert.ok(s.filing > 0); assert.equal(w.filed, w.time); H.close(); clearTimeout(H.timer);
});
