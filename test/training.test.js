import test from 'node:test';
import assert from 'node:assert/strict';
import { page, seen, said } from './page.js';
import { dummy } from '../src/play/glyphs.js';
import { fresh, load, record, improve, offers, keeping, RANKS } from '../src/play/career.js';

const body = page('desk'), { Desk, CONTROLS, LEARNED } = await import('../src/play/desk.js'), desk = body.querySelector('#desk'), D = new Desk(null), few = (l, n) => assert.ok(l.length <= n, `${l.length}: ${l.join(' ')}`), all = q => desk.querySelectorAll(q), named = text => all('button').find(b => b.textContent === text), words = L => L.map(b => seen(b).join(' '));
let focused = null; Object.getPrototypeOf(desk).focus = function () { focused = this; };
const home = c => { const did = [], on = what => () => did.push(what); D.home(c, { take: on('take'), near: on('near'), ledger: on('ledger'), shop: on('shop'), train: on('train'), skip: on('skip') }); return did; }, stored = text => { const kept = new Map([['act-of-god', text]]); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }; const c = load(); delete globalThis.localStorage; return c; };
const result = { verdict: 'accident', suspicion: 10, pay: 3000, links: 3, shots: 1, fresh: true, signature: { how: 'crushed', tool: 'chandelier', weapon: 'chandelier' } };

test('a new career is untrained, and a claim or a second try does not change that', () => { for (const trained of [false, true]) { const c = { ...fresh(1), trained }, o = offers(c)[0], one = record(c, o, result); assert.equal(fresh(1).trained, false); assert.equal(one.career.trained, trained); assert.equal(improve(one, o, { ...result, pay: 9000 }).career.trained, trained); } });
test('an old save comes back untrained and otherwise exactly as it was', () => { const { trained, ...old } = record({ ...fresh(4), money: 900 }, offers(fresh(4))[0], result).career, { trained: now, ...rest } = stored(JSON.stringify(old)); assert.equal(now, false); assert.deepEqual(rest, old); });
test('training is kept in a save, and only a plain yes counts', () => { for (const [kept, is] of [[true, true], [false, false], ['yes', false], [1, false], [null, false]]) assert.equal(stored(JSON.stringify({ ...fresh(4), trained: kept })).trained, is, String(kept)); });

test('a new player finds one big sheet and a way past it, in at most eight words', () => {
  const did = home(fresh(1)), tray = desk.querySelector('.tray'); assert.equal(all('.sheet').length, 1); assert.deepEqual(words(tray.querySelectorAll('button')), ['First day Learn the job', 'Skip']); few(seen(tray), 8); assert.ok(tray.querySelector('.photo').querySelector('svg')); assert.ok(!all('button').some(b => b.classList.contains('lesser')));
  const sheet = desk.querySelector('.sheet'); assert.match(said(sheet), /five short lessons/); assert.equal(sheet.onpointerenter, undefined); sheet.onclick(); named('Skip').onclick(); assert.deepEqual(did, ['train', 'skip']);
});
test('everybody else finds the three cases, and training beside the book', () => { for (const c of [{ ...fresh(1), trained: true }, { ...fresh(2), done: 1 }, { ...fresh(3), done: 9, money: RANKS[3].at, trained: true }]) { const did = home(c); assert.equal(all('.case').length, 3); assert.ok(!named('Skip')); const b = desk.querySelector('.foot').querySelectorAll('button'); for (const x of b) x.onclick(); assert.deepEqual(did, c.done ? ['ledger', 'shop', 'train'] : ['ledger', 'train']); assert.equal(b.at(-1).textContent, 'Training'); assert.ok(b.at(-1).querySelector('svg')); few(seen(desk), 47); } });
test('trouble with the save is told to a new player as well', () => { keeping.trouble = 'blocked'; home(fresh(1)); assert.ok(desk.querySelector('.notice')); keeping.trouble = null; home(fresh(1)); assert.ok(!desk.querySelector('.notice')); });

test('on hold in a lesson there are the keys and three buttons, one of them to start over, and nothing about a case', () => {
  const c = { ...fresh(2), done: 2 }; D.brief(c, offers(c)[0], { go() {}, back() {} }); named('Take the case').onclick(); const did = [], on = { resume: () => did.push('resume'), leave: () => did.push('leave'), redo: () => did.push('redo') };
  D.pause({ ...on, lesson: true }); assert.ok(!desk.querySelector('.sheet') && !desk.querySelector('.kitlist')); assert.deepEqual(all('dt').map(d => d.textContent), CONTROLS.map(([k]) => k)); assert.deepEqual(all('button').map(b => b.textContent), ['Carry on', 'Restart lesson', 'Skip training']); assert.equal(focused, named('Carry on')); for (const b of all('button')) b.onclick(); assert.deepEqual(did, ['resume', 'redo', 'leave']);
  D.pause(on); assert.ok(desk.querySelector('.sheet') && desk.querySelector('.kitlist')); assert.deepEqual(all('button').map(b => b.textContent), ['Carry on', 'Drop the case']);
});

test('the last page says what was learned in pictures, stamps it and leads to the first case', async () => {
  let went = 0; const stamped = []; D.sound = { stamp: () => stamped.push(1) }; D.graduate({ go: () => went++, first: false }); assert.deepEqual(all('button').map(b => b.textContent), ['Next case']); D.graduate({ go: () => went++, first: true }); assert.equal(all('.sheet').length, 1); few(seen(desk), 6); assert.deepEqual(all('button').map(b => b.textContent), ['First case']); assert.equal(focused, named('First case'));
  const rows = all('.learned').flatMap(l => l.children); assert.equal(rows.length, 6); assert.equal(LEARNED.length, 6); for (const [i, row] of rows.entries()) { assert.deepEqual(seen(row), []); assert.ok(row.querySelectorAll('.pic').length >= 2); assert.ok(said(row).split(' ').length >= 5, said(row)); assert.equal(row.tabIndex, 0); assert.equal(row.getAttribute('data-tip'), LEARNED[i].full); }
  assert.match(said(rows[0]), /[Nn]ever shoot/); assert.match(said(rows[4]), /no bullet hole/); assert.match(said(rows[5]), /cable car/); const stamp = desk.querySelector('.stamp'); assert.equal(stamp.textContent, 'Hired'); assert.ok(!stamp.classList.contains('down')); await new Promise(r => setTimeout(r, 900)); assert.ok(stamp.classList.contains('down')); assert.equal(stamped.length, 1); named('First case').onclick(); assert.equal(went, 1);
});
test('leaving the last page before the stamp comes down leaves the stamp up', async () => { const stamped = []; D.sound = { stamp: () => stamped.push(1) }; D.graduate({ go() {} }); D.hide(); await new Promise(r => setTimeout(r, 900)); assert.equal(stamped.length, 0); D.sound = null; });
test('the dummy is drawn twice, standing and flat, without a word on it', () => { const L = [dummy(), dummy(true)]; assert.notEqual(...L); for (const s of L) { assert.match(s, /^<svg[^>]*aria-hidden="true"/); assert.ok(!/<text|NaN|undefined/.test(s)); } });
