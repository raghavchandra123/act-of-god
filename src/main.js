import './style.css';
import './play/coach.css';
import './play/meters.css';
import './play/alarm.css';
import './play/shop.css';
import * as THREE from 'three';
import { Stage } from './world/stage.js';
import { THINGS } from './sim/things.js';
import { setWeather } from './world/landscape.js';
import { loadAnimals } from './actors/animals.js';
import { loadPeople, warmPeople } from './actors/people.js';
import { makeContract, buildWorld } from './sim/contract.js';
import { LESSONS, lessonContract } from './sim/lessons.js';
import { DT } from './sim/world.js';
import { View, LANE } from './play/view.js';
import { Pace } from './play/pace.js';
import { Plan } from './play/plan.js';
import { Line } from './play/line.js';
import { Crowd } from './play/crowd.js';
import { Session } from './play/session.js';
import { Ready } from './play/ready.js';
import { Hud } from './play/hud.js';
import { Coach } from './play/coach.js';
import { Desk } from './play/desk.js';
import { Sound } from './play/sound.js';
import { load, save, offers, fresh, buy, told } from './play/career.js';
import { nudge } from './play/swing.js';
import { fixture } from './play/glyphs.js';
import { castFor } from './actors/cast.js';
import { pointer, wheel } from './play/controls.js';

const BREATH = ['ShiftLeft', 'ShiftRight'], SLICE = 6, DIM = 0.3, $ = id => document.getElementById(id), canvas = document.querySelector('canvas'), loading = $('loading');
$('fixture').innerHTML = fixture();
function opening(text, progress) {
  if (loading.classList.contains('failed')) return;
  if ($('progress').textContent !== text) $('progress').textContent = text;
  loading.style.setProperty('--loaded', progress);
}
opening('Lighting the hotel', .04);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); const pace = new Pace(devicePixelRatio); renderer.setPixelRatio(pace.ratio); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;

const stage = new Stage(renderer);
await stage.load(k => opening('Lighting the hotel', .04 + .38 * k));
const drawn = { noise: stage.noise, wrap: m => stage.lighting.wrap(m) };
const seated = fraction => opening('Seating the guests', .42 + .31 * fraction);
seated(0);
const [detail] = await Promise.all([loadPeople({ ...drawn, progressive: true, progress: seated }), loadAnimals(drawn)]);
await warmPeople(renderer);
await stage.pieces.warm(THINGS, k => opening('Loosening the screws', .75 + .20 * k));
opening('Opening the doors', .96);
const view = new View(renderer, stage), plan = new Plan(stage, view), line = new Line(stage, view, plan.sprites.uniforms.uArt.value), sound = new Sound(), hud = new Hud(), coach = new Coach(stage, view, plan.sprites.uniforms.uArt.value), lessons = LESSONS.map((_, i) => lessonContract(i)), desk = new Desk(sound), held = new Set(), game = (window.game = { stage, view, plan, renderer, sound, desk, hud, coach, held, session: null, turn: null, ready: null, career: load(), state: 'home', frames: 0, idle: null });
let pausedFrame = false;
const fit = () => { pausedFrame = false; renderer.setSize(innerWidth, innerHeight); view.resize(innerWidth, innerHeight); }; addEventListener('resize', fit); fit(); const sharpen = r => { if (!r) return; renderer.setPixelRatio(r); view.resize(innerWidth, innerHeight); };

const { lock, unlock } = pointer(canvas, document, () => game.state === 'hunt' && !game.headless);
function leaveWorld() {
  // Previews and active cases own separate Rapier worlds. Retire only the one
  // being displayed, after all overlays and moving pieces have detached.
  const previous = game.idle ?? game.session?.world;
  if (!previous) return;
  // Fade the old scene before synchronous teardown and loading block the next frame.
  sound.enter(null);
  held.clear();
  plan.clear(); plan.cool(); plan.world = null; line.clear();
  game.crowd?.dispose();
  if (game.session) game.session.close();
  else stage.close();
  game.idle = game.crowd = game.session = null;
  previous.physics.free();
}
function backdrop() { const c = makeContract(offers(game.career)[0].seed), { world } = buildWorld(c); world.run(3); stage.open(world); game.crowd = new Crowd(stage, world); game.idle = world; view.reset(-4, -0.13); }
function home() { game.state = 'home'; leave(); hud.close(); coach.close(); unlock(); leaveWorld(); backdrop(); tray(); }
const leave = () => { game.ready?.drop(); game.ready = null; }, prepare = (c, start = null) => { if (game.ready?.contract === c) return; leave(); game.ready = new Ready(c, start); };
const trained = () => { game.career = { ...game.career, trained: true }; save(game.career); }, train = () => { sound.start(); sound.tap(); teach(0); };
const tray = () => { if (!game.career.done && !game.career.trained) prepare(lessons[0], 0); desk.home(game.career, { take: brief, near: o => prepare(desk.contract(o)), ledger: () => desk.ledger(game.career, { back: home }), shop: () => shop(tray), train, skip: () => { trained(); tray(); } }); };
const seen = c => { game.career = told(c); save(game.career); return game.career; }, shop = back => { sound.start(); sound.tap(); desk.shop(seen(game.career), { buy: id => seen(buy(game.career, id)), back }); };
function brief(offer) { const c = desk.contract(offer); prepare(c); setWeather(stage, c.weather); sound.start(); sound.tap(); game.state = 'brief'; desk.brief(game.career, offer, { back: tray, go: kit => hunt(offer, kit) }); }
function enter(offer, career, kit, again = null) {
  const { ready } = game; game.ready = null; game.swing = game.turn = null; sharpen(pace.contract());
  leaveWorld(); view.reset(-2, 0); const s = (game.session = new Session(stage, view, offer, career, kit, { ready, again })); sound.enter(s.world); game.kit = kit; game.state = 'hunt'; desk.hide(); hud.open(s);
  s.on((kind, d) => { if (kind === 'event') sound.event(d); else if (kind === 'crack') sound.crack(s.rifle.reload); else if (kind === 'pane') sound.shatter('glass', 0.3, 0.04); else if (kind === 'refused' || kind === 'tool' || kind === 'first' || kind === 'released') sound.tap(); else if (kind === 'lost') sound.stamp(); else if (d.which === 'focus' || d.spent === 'focus') { sound.breath(false); for (const k of BREATH) held.delete(k); } }); lock(); return s;
}
function hunt(offer, kit, again = null) {
  prepare(desk.contract(offer)); const s = enter(offer, again?.before ?? game.career, kit, again); hud.say(`Somewhere in there is ${s.target.name}, in crimson.`, 5200, true);
  s.on((kind, d) => { if (kind === 'report') { game.career = d.career; save(game.career); game.state = 'report'; hud.close(); unlock(); prepare(desk.contract(offer), s.start); desk.report(s, { desk: home, shop, again: () => hunt(offer, kit, { before: { ...s.career, kit: game.career.kit }, career: game.career, best: d.best }) }); } if (kind === 'failed') { game.state = 'report'; hud.close(); unlock(); prepare(desk.contract(offer), s.start); desk.failed(s, { desk: home, again: () => hunt(offer, kit, again) }); } });
}
function teach(i) {
  prepare(lessons[i], 0); setWeather(stage, lessons[i].weather); const s = enter({ lesson: i }, fresh(), LESSONS[i].kit); if (lessons[i + 1]) prepare(lessons[i + 1], 0);
  coach.open(s, i, (what, left) => { if (what === 'step') return sound.tap(); const to = what === 'again' ? i : i + 1; game.turn = { to, left: left + DIM }; if (lessons[to]) prepare(lessons[to], 0); });
}
function turn(dt) { const t = game.turn; if ((t.left -= dt) < DIM) coach.dim(); if (t.left > 0) return; game.turn = null; if (lessons[t.to]) teach(t.to); else graduate(); }
function graduate() { trained(); game.state = 'report'; hud.close(); coach.close(); unlock(); desk.graduate({ go: home, first: !game.career.done }); }
function pause() { if (game.state !== 'hunt') return; game.state = 'pause'; pausedFrame = false; held.clear(); unlock(); const { lesson } = game.session; desk.pause({ resume, lesson, redo: () => { resume(); coach.redo(); }, leave: lesson ? () => { trained(); home(); } : home }); }
function resume() { game.state = 'hunt'; desk.hide(); lock(); }
Object.assign(game, { home, brief, hunt, teach, pause, resume });

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas && game.state !== 'hunt') unlock();
  else if (!document.pointerLockElement && game.state === 'hunt' && !game.session.filing) pause();
});
addEventListener('mousemove', e => { if (game.state === 'hunt' && (document.pointerLockElement || game.headless)) { const by = game.swing ? nudge(game.swing, e.movementX, e.movementY) : { x: e.movementX, y: e.movementY }; if (by) { game.swing = null; view.look(by.x * desk.controls.sensitivity, by.y * desk.controls.sensitivity); } } });
canvas.addEventListener('mousedown', e => { if (game.state !== 'hunt') return; sound.start(); if (!document.pointerLockElement && !game.headless) return lock(); if (e.button === 2) { if (game.session.first) return game.session.back(); view.scoped = !view.scoped; sound.tap(); } else if (e.button === 0) game.session.shoot(); });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (game.state === 'hunt') wheel(view, e); }, { passive: true });
addEventListener('keydown', e => {
  if (e.repeat) return; if (e.code === 'Escape' && game.state === 'hunt' && !document.pointerLockElement) return pause(); if (game.state !== 'hunt') return; const s = game.session; held.add(e.code); if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space') { s.still(); sound.tap(); } else if (e.code.startsWith('Digit') && s.kit[+e.code[5] - 1]) s.pick(+e.code[5] - 1); else if (e.code === 'KeyQ') s.pick(null); else if (e.code === 'KeyE') s.special(); else if (e.code === 'KeyG') s.go(); else if (e.code === 'Enter') s.file(); else if (e.code === 'KeyT') { const x = s.vantage(); if (x === null) hud.say(`${s.target.name} is out of sight for now.`); else view.wantX = x; plan.remind(); s.tell('find'); game.swing = { left: 1.8 }; } else if (BREATH.includes(e.code) && s.breathe()) sound.breath(true);
});
addEventListener('keyup', e => { if (held.delete(e.code) && BREATH.includes(e.code) && game.state === 'hunt') sound.breath(false); });
addEventListener('blur', () => {
  held.clear();
  if (game.state === 'hunt' && !game.session.filing) pause();
});

function swing(dt) { const t = game.session.whereabouts(), c = view.camera.position, dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z, k = 1 - Math.exp(-7 * dt); view.yaw += (Math.atan2(-dx, -dz) - view.yaw) * k; view.pitch += (Math.atan2(dy, Math.hypot(dx, dz)) - view.pitch) * k; if ((game.swing.left -= dt) <= 0 && Math.abs(view.wantX - view.x) < 0.1) game.swing = null; }
let acc = 0;
game.tick = dt => {
  // The pause menu is HTML. Keep the last frame in the compositor until a
  // resize or resume, but let Web Audio finish fading the room loops.
  if (game.state === 'pause' && pausedFrame) {
    sound.update({ view, world: stage.world, wind: stage.weather?.wind ?? .4, rate: 0, music: false });
    return;
  }
  game.ready?.work(SLICE);
  const s = game.session, live = game.state === 'hunt'; let ds = dt; if (s) { if (live) { const breath = BREATH.some(k => held.has(k)); if (s.mode !== 'still') s.mode = breath && s.meters.can('focus') ? 'focus' : held.has('KeyF') && !coach.halt ? 'fast' : 'live'; const go = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0); view.wantX = Math.min(LANE.max, Math.max(LANE.min, view.wantX + go * dt * 11)); if (game.swing) swing(dt); ds = s.update(dt); } else ds = 0; } else if (game.idle) { acc += dt; while (acc >= DT) { game.idle.step(); acc -= DT; } game.crowd.update(dt, 1); view.yaw = -0.13 + Math.sin(stage.time * 0.05) * 0.03; }
  const cameraDt = game.state === 'pause' ? 0 : dt;
  stage.update(ds);
  view.update(cameraDt, { still: s?.mode === 'focus' || s?.mode === 'still', stopped: s?.mode === 'still', sway: s ? s.rifle.sway : 1 });
  if (live) s.preview(dt);
  stage.lines(s);
  plan.update(dt, live ? s : null); line.update(dt, live ? s : null); coach.update(dt, live ? s : null, held.has('KeyR')); stage.perch.shown = !['home', 'brief'].includes(game.state); stage.perch.update(cameraDt, view, s?.rifle.reload); stage.shadows(s && live ? [...new Set([(s.hover?.thing ?? s.hover?.person)?.room?.id, s.target.room?.id].filter(Boolean))].map(id => stage.roomIndex(id)) : null); view.render(dt); pausedFrame = game.state === 'pause'; hud.update(view, !live); if (live && game.turn) turn(dt); const w = stage.world;
  sound.update({ view, world: w, music: !!w && ['home', 'brief', 'hunt'].includes(game.state) && w.circuits.get('hall').on && !w.events.some(e => e.kind === 'alarm' || e.kind === 'explosion'), wind: stage.weather?.wind ?? 0.4, rate: game.state === 'pause' ? 0 : s && live ? s.rate() : 1 }); game.frames++;
};
home(); stage.effects.warm(stage.world.rooms.get('hall'), new THREE.Vector3(-4, 3, 2)); view.update(0); stage.perch.update(0, view); plan.warm(stage.world.rooms.get('hall'), new THREE.Vector3(-4, 3, 2)); view.warm(); view.render(0); stage.effects.cool(); plan.cool(); let last = performance.now(); renderer.setAnimationLoop(() => { const n = performance.now(), ms = n - last; last = n; if (game.manual) return; if (game.state === 'hunt') sharpen(pace.frame(ms)); game.tick(Math.min(0.05, ms / 1000)); }); opening('Opening the doors', 1); loading.classList.add('gone');
// Start close-up downloads after the desk can be painted. The first lesson
// or highlighted case gets priority on a slow connection.
game.detail = detail(renderer, castFor(game.ready?.contract.target ?? lessons[0].target).body);
