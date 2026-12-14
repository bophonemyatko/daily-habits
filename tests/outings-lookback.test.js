import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onThisDay, ordinal, outingBadges, outingHistory, placeSummaries, weekStart, weekStreaks, yearRecap } from '../js/domain/outings.js';

const TODAY = '2026-12-14'; // a Monday
const outing = (d, place, extra = {}) => ({ d, stops: [{ n: place, t: extra.tags || [] }], who: extra.who || [], rate: extra.rate || 0, again: !!extra.again, note: '' });

test('ordinals', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']);
});

test('weeks start on Monday', () => {
  assert.equal(weekStart('2026-12-14'), '2026-12-14');
  assert.equal(weekStart('2026-12-13'), '2026-12-07');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
});

test('badges: first outing, new places, repeat visits and friend milestones', () => {
  const outings = [
    outing('2026-12-01', 'Blue Bottle', { who: ['Mya'] }),
    outing('2026-12-02', 'Park', { who: ['Mya', 'Ko'] }),
    outing('2026-12-03', 'blue bottle ', { who: ['mya'] }),
    outing('2026-12-20', 'Blue Bottle'), // in the future: not counted yet
  ];
  const history = outingHistory(outings, TODAY);
  assert.deepEqual(outingBadges(outings[0], history).map(b => b.text), ['Your first outing']);
  assert.deepEqual(outingBadges(outings[1], history).map(b => b.text), ['First outing with Ko', 'New place: Park']);
  assert.deepEqual(outingBadges(outings[2], history).map(b => b.text), ['2nd visit to blue bottle']);
  assert.deepEqual(outingBadges(outings[3], history), []);
});

test('badges: every 5th, 10th, 25th... outing is a milestone', () => {
  const outings = Array.from({ length: 10 }, (_, i) => outing(`2026-11-${String(i + 1).padStart(2, '0')}`, 'Gym ' + i, { who: ['Ko'] }));
  const history = outingHistory(outings, TODAY);
  assert.equal(outingBadges(outings[4], history)[0].text, 'Your 5th outing');
  assert.equal(outingBadges(outings[4], history)[1].text, '5th outing with Ko');
  assert.equal(outingBadges(outings[9], history)[0].text, 'Your 10th outing');
});

test('places: visits, last visit, who with, rating and go-again until you return', () => {
  const outings = [
    outing('2026-10-01', 'Noodle Bar', { tags: ['food'], who: ['Ko'], rate: 4, again: true }),
    outing('2026-11-01', 'Cinema', { tags: ['event'], again: true }),
    outing('2026-11-05', 'noodle bar', { who: ['Ko', 'Mya'], rate: 5 }),
    outing('2026-12-30', 'Cinema'),
  ];
  const places = placeSummaries(outings, TODAY);
  const noodle = places.find(place => place.key === 'noodle bar');
  assert.equal(noodle.visits, 2);
  assert.equal(noodle.first, '2026-10-01');
  assert.equal(noodle.last, '2026-11-05');
  assert.equal(noodle.rating, 4.5);
  assert.deepEqual(noodle.who, ['Ko', 'Mya']);
  assert.equal(noodle.tag, 'food');
  assert.equal(noodle.goAgain, false, 'went back on Nov 5');
  const cinema = places.find(place => place.key === 'cinema');
  assert.equal(cinema.goAgain, true, 'the Dec 30 plan is in the future');
  assert.equal(cinema.next, '2026-12-30');
  assert.equal(places[0].key, 'noodle bar');
});

test('on this day: same date in earlier months and years', () => {
  const outings = [
    outing('2025-12-14', 'A'), outing('2026-11-14', 'B'), outing('2026-06-14', 'C'), outing('2024-12-14', 'D'),
    outing('2026-12-13', 'E'), outing('2023-03-14', 'F'),
  ];
  assert.deepEqual(onThisDay(outings, TODAY).map(group => group.label), ['1 month ago', '6 months ago', '1 year ago', '2 years ago']);
});

test('week streaks', () => {
  const outings = ['2026-11-16', '2026-11-25', '2026-12-02', '2026-12-08', '2026-10-01', '2026-10-08'].map(d => outing(d, 'X'));
  // Weeks of Nov 16, Nov 23, Nov 30, Dec 7 in a row; this week (Dec 14) has none yet, so the streak runs to last week.
  assert.deepEqual(weekStreaks(outings, TODAY), { current: 4, longest: 4 });
  assert.deepEqual(weekStreaks([outing('2026-12-14', 'Y')].concat(outings), TODAY), { current: 5, longest: 5 });
  assert.deepEqual(weekStreaks([outing('2026-11-30', 'Z')], TODAY), { current: 0, longest: 1 });
});

test('year recap', () => {
  const outings = [
    outing('2025-12-20', 'Old Café', { who: ['Mya'] }),
    outing('2026-01-03', 'Old Café', { who: ['Mya'], tags: ['cafe'] }),
    outing('2026-01-10', 'Museum', { who: ['Mya', 'Ko'], tags: ['event'], rate: 5 }),
    outing('2026-03-07', 'Museum', { who: ['Ko'], tags: ['event'] }),
    outing('2027-01-01', 'Future', {}),
  ];
  const recap = yearRecap(outings, 2026, TODAY);
  assert.equal(recap.outings, 3);
  assert.equal(recap.places, 2);
  assert.equal(recap.newPlaces, 1, 'Old Café was first visited in 2025');
  assert.deepEqual(recap.friends.map(f => [f.n, f.c]), [['Ko', 2], ['Mya', 2]]);
  assert.deepEqual(recap.tags, [{ tag: 'event', c: 2 }, { tag: 'cafe', c: 1 }]);
  assert.equal(recap.months[0], 2);
  assert.equal(recap.months[2], 1);
  assert.equal(recap.busiestWeekday, '2024-01-06', 'Saturday');
  assert.equal(recap.first.d, '2026-01-03');
  assert.equal(recap.favourites.length, 1);
  assert.equal(recap.longestWeekStreak, 2);
});
