import { GADGETS } from './gadgets.js';

// How a special use is given: later waits for the word, timer goes off by itself, two needs a second point.
export const KIT = {
  winch: [{ uses: 4, text: 'One more pull' }, { uses: 5, text: 'Another pull' }, { special: 'later', text: 'Set it now, pull it later', key: 'Pull it later' }],
  whistler: [{ uses: 5, text: 'One more whistle' }, { text: 'Heard from further away' }, { special: 'two', text: 'Only one person hears it', key: 'Only they hear it' }],
  thumb: [{ uses: 5, text: 'One more press' }, { uses: 6, text: 'Another press' }, { special: 'timer', text: 'Goes off ten seconds later', key: 'In ten seconds' }],
  frost: [{ text: 'Freezes a bigger patch' }, { text: 'Melts more slowly' }, { special: 'later', text: 'Stays frozen until you say so', key: 'Keep it frozen' }],
  match: [{ uses: 3, text: 'One more shell' }, { text: 'Burns for longer' }, { special: 'later', text: 'Lights when you say so', key: 'Light it later' }],
  page: [{ uses: 3, text: 'One more message' }, { uses: 4, text: 'Another message' }, { special: 'two', text: 'Call any guest you like', key: 'Call this guest' }],
  seasoning: [{ uses: 3, text: 'One more pinch' }, { uses: 4, text: 'Another pinch' }, { text: 'Works on anything people touch' }],
  gust: [{ uses: 4, text: 'One more shell' }, { text: 'Blows a wider area' }, { special: 'two', text: 'Choose which way it blows', key: 'Blow from here' }],
  nightcap: [{ uses: 3, text: 'One more dose' }, { text: 'Works faster' }, { special: 'two', text: 'They sleepwalk where you point', key: 'Send them walking' }],
  slick: [{ uses: 4, text: 'One more shell' }, { text: 'A bigger puddle' }, { special: 'two', text: 'Pours a trail between two points', key: 'Start a trail' }],
  thunder: [{ uses: 2, text: 'One more clap' }, { uses: 3, text: 'Another clap' }, { special: 'later', text: 'Goes off when you say so', key: 'Save it' }],
  letter: [{ uses: 3, text: 'One more letter' }, { uses: 4, text: 'Another letter' }, { special: 'two', text: 'Choose who they go after', key: 'Send this guest' }],
  rifle: [{ reload: 0.6, text: 'Reloads faster' }, { sway: 0.5, text: 'Sways half as much' }, { special: 'two', text: 'Bounce a bullet off a wall', key: 'Bounce it here' }],
  clock: [{ most: 28, text: 'Stops for 28 seconds' }, { most: 36, text: 'Stops for 36 seconds' }, { most: 45, text: 'Stops for 45 seconds' }],
  breath: [{ most: 6, text: 'Lasts 6 seconds' }, { most: 8, text: 'Lasts 8 seconds' }, { most: 10, text: 'Lasts 10 seconds' }]
};
const OWN = { rifle: { name: 'Rifle', reload: 0.9, sway: 1 }, clock: { name: 'Stopped time', most: 20 }, breath: { name: 'Steady aim', most: 4 } };

export const level = (w, id) => w.kit?.[id] ?? 0;
export const gear = (id, n = 0) => { const { text, ...base } = GADGETS[id] ?? OWN[id], steps = KIT[id].slice(0, n).map(({ text: _, ...s }) => s); return Object.assign({ id, text, special: null }, base, ...steps, { level: n }); };
