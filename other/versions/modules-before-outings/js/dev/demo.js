/* Sample data shown when the page is not signed in to Claude. Loaded only in demo mode. */
import { render } from '../app/render.js';
import { state } from '../data/state.js';
import { addDays, minutesToHHMM, todayKey } from '../domain/dates.js';
import { countBits } from '../domain/numbers.js';

const DEMO_HABITS = [
  {
    id: 'pray',
    name: 'Pray',
    icon: 'moon',
    color: 'indigo',
    type: 'count',
    goal: 5,
    unit: 'prayers',
    labels: ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'],
    order: 0
  },
  {
    id: 'quran',
    name: 'Read Quran',
    icon: 'book',
    color: 'green',
    type: 'page',
    goal: 1,
    unit: 'pages',
    total: 611,
    startPage: 0,
    quick: [1, 2, 5],
    order: 1
  },
  { id: 'water', name: 'Drink water', icon: 'drop', color: 'blue', type: 'count', goal: 5, unit: 'cups', order: 2 },
  {
    id: 'pushups',
    name: 'Push-ups',
    icon: 'dumbbell',
    color: 'orange',
    type: 'count',
    goal: 50,
    unit: 'push-ups',
    quick: [10, 25],
    order: 3
  }
];
const DEMO_SLEEP_HABIT = { id: 'sleep', name: 'Sleep', icon: 'bed', color: 'purple', type: 'sleep', goal: 8, unit: 'hours', order: 4 };
function demoOutings() {
  const today = todayKey();
  const places = [
    ['Corner Street Bakery', 'cafe'],
    ['Riverside Park', 'outdoors'],
    ['Hotpot House', 'food'],
    ['Night market', 'event'],
    ['Noodle Bar 88', 'food'],
    ['Book Café', 'cafe'],
    ['Hill trail', 'outdoors'],
    ['Board game night', 'hangout'],
    ['Beach weekend', 'trip'],
    ['Cinema', 'event']
  ];
  const friends = ['Aung', 'Mya', 'Ko Ko', 'Thiri', 'Zaw'];
  const notes = ['Croissants were gone by 11. Go earlier.', 'Too spicy. Get the mild broth next time.', 'Sunset was worth the climb.', '', ''];
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const outings = {};
  for (let i = 0; i < 34; i++) {
    const daysAgo = 1 + Math.floor(random() * 120);
    const [place, tag] = places[Math.floor(random() * places.length)];
    const people = friends.filter(() => random() < .3);
    if (!people.length) people.push(friends[Math.floor(random() * friends.length)]);
    const tags = [tag];
    if (tag === 'hangout' || random() < .15) tags.push(tag === 'food' ? 'hangout' : 'food');
    outings['d' + i] = {
      id: 'd' + i,
      d: addDays(today, -daysAgo),
      t: minutesToHHMM(600 + Math.floor(random() * 24) * 30),
      places: [place],
      place: place,
      types: tags,
      type: tag,
      who: people,
      note: notes[Math.floor(random() * notes.length)],
      rate: random() < .6 ? 3 + Math.floor(random() * 3) : 0,
      again: random() < .3,
      at: i
    };
  }
  outings.t1 = {
    id: 't1',
    d: today,
    t: '10:30',
    place: 'Corner Street Bakery',
    type: 'cafe',
    who: ['Aung', 'Mya'],
    note: 'Croissants were gone by 11. Go earlier.',
    rate: 4,
    again: true,
    at: 100
  };
  outings.t2 = {
    id: 't2',
    d: today,
    t: '16:00',
    stops: [{ n: 'Riverside Park', t: ['outdoors'] }, { n: 'Ice cream stand', t: ['food', 'hangout'] }, { n: 'Night market', t: ['event', 'food'] }],
    who: ['Ko Ko'],
    note: '',
    rate: 0,
    again: false,
    at: 101
  };
  return outings;
}
export function loadDemo() {
  state.mode = 'demo';
  const today = todayKey();
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  state.habits = Object.fromEntries(DEMO_HABITS.concat([DEMO_SLEEP_HABIT]).map(habit => [habit.id, { ...habit, since: addDays(today, -150) }]));
  let page = 0;
  for (let i = 150; i >= 1; i--) {
    const dateKey = addDays(today, -i);
    let mask = 0;
    for (let j = 0; j < 5; j++)if (random() < .88) mask |= 1 << j;
    let madeUp = 0;
    for (let j = 0; j < 5; j++)if (mask >> j & 1 && random() < .15) madeUp |= 1 << j;
    state.days[dateKey] = {
      d: dateKey,
      b: { pray: mask },
      q: { pray: madeUp },
      v: {
        pray: countBits(mask),
        quran: random() < .78 ? Math.ceil(random() * random() * 9) : 0,
        water: Math.min(7, Math.round(2 + random() * 4.6)),
        pushups: random() < .7 ? [20, 30, 50, 50, 60][Math.floor(random() * 5)] : 0
      }
    };
    if (i <= 60 && i % 4 === 1) {
      const stage = Math.floor((60 - i) / 8);
      const benchKg = 50 + stage * 2.5;
      const pullUps = 7 + Math.floor(stage / 2);
      const exercises = [{          
n: 'Pull-up', s: [
          { r: pullUps, kg: 0 },
          { r: pullUps, kg: 0 },
          { r: pullUps - 1, kg: 0 },
          { r: pullUps - 2, kg: 0 }
        ]        
}, {          
n: 'Bench press', s: [
          { r: 8, kg: benchKg },
          { r: 8, kg: benchKg },
          { r: 6, kg: benchKg + 2.5 },
          { r: 6, kg: benchKg + 2.5 }
        ]        
}];
      if (i % 8 === 1) exercises.push({          
n: 'Squat', s: [
          { r: 8, kg: 70 + stage * 5 },
          { r: 8, kg: 70 + stage * 5 },
          { r: 8, kg: 70 + stage * 5 },
          { r: 6, kg: 70 + stage * 5 }
        ]        
});
      state.days[dateKey].g = { pushups: 1 };
      state.days[dateKey].w = { pushups: exercises };
    }
    {
      const pushups = state.days[dateKey].v.pushups;
      if (pushups && !(state.days[dateKey].g && state.days[dateKey].g.pushups)) {
        const firstSet = Math.min(pushups, 13 + Math.floor((150 - i) / 12) + Math.floor(random() * 3));
        const sets = [firstSet];
        let remaining = pushups - firstSet;
        while (remaining > 0) {
          const nextSet = Math.min(remaining, Math.max(5, firstSet - 3 * sets.length));
          sets.push(nextSet);
          remaining -= nextSet;
        }
        state.days[dateKey].s = { pushups: sets };
      }
    }
    if (i <= 40) {
      const bedtime = -120 + Math.round(random() * 150 / 15) * 15;
      const wake = 360 + Math.round(random() * 150 / 15) * 15;
      const stretches = i % 6 === 2 ? [{ s: bedtime, e: 150 }, { s: 270, e: wake }] : [{ s: bedtime, e: wake }];
      state.days[dateKey].z = { sleep: stretches };
      state.days[dateKey].v.sleep = stretches.reduce((total, stretch) => total + stretch.e - stretch.s, 0) / 60;
    }
    const pagesRead = state.days[dateKey].v.quran;
    if (pagesRead) {
      page += pagesRead;
      if (page > 611) page -= 611;
      state.days[dateKey].p = { quran: page };
    }
  }
  state.days[today] = {
    d: today,
    v: { pray: 3, quran: 2, water: 3, pushups: 20 },
    b: { pray: 7 },
    q: { pray: 1 },
    p: { quran: page + 2 },
    s: { pushups: [20] }
  };
  state.outings = demoOutings();
  state.outingsLoaded = true;
  render();
}
