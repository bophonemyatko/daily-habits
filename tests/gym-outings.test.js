import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exerciseLog, exerciseNames, groupSets, newBestText, summarizeSets } from '../js/domain/gym.js';
import { friendSummaries, outingStops, outingTags, outingsCsv, sortedOutings, tagInfo } from '../js/domain/outings.js';
import { daysFromToday, setUp } from './helpers.js';

const pushups = { id: 'pushups', type: 'count', goal: 50 };

test('set summaries', () => {
  assert.equal(summarizeSets([{ r: 8, kg: 40 }, { r: 8, kg: 40 }, { r: 8, kg: 40 }]), '3 × 8 @ 40 kg');
  assert.equal(summarizeSets([{ r: 8, kg: 40 }, { r: 5, kg: 50 }]), '2 sets · top 50 kg × 5');
  assert.equal(groupSets([{ r: 10 }, { r: 10 }, { r: 8, kg: 20 }]), '2 × 10, 1 × 8 @ 20 kg');
});

test('exercise history matches names regardless of case and spacing', () => {
  setUp({
    habits: [pushups],
    days: {
      '2026-04-01': { g: { pushups: 1 }, w: { pushups: [{ n: 'Bench Press', s: [{ r: 8, kg: 40 }] }] } },
      '2026-04-03': { g: { pushups: 1 }, w: { pushups: [{ n: ' bench press', s: [{ r: 6, kg: 45 }] }, { n: 'Squat', s: [] }] } },
    },
  });
  assert.equal(exerciseLog('BENCH PRESS').length, 2);
  // Exercises with no sets are left out; the most recent spelling wins.
  assert.deepEqual(exerciseNames(false), [' bench press']);
  assert.equal(exerciseNames(true).includes('Squat'), true);
});

test('personal bests: heavier weight, or more reps when there is no weight', () => {
  const history = [{ s: [{ r: 8, kg: 40 }] }];
  assert.equal(newBestText(history, [{ r: 5, kg: 42.5 }]), 'New best: 42.5 kg');
  assert.equal(newBestText(history, [{ r: 12, kg: 40 }]), '');
  assert.equal(newBestText([{ s: [{ r: 10 }] }], [{ r: 12 }]), 'New best: 12 reps in one set');
});

test('outings: every older saved shape reads as stops', () => {
  assert.deepEqual(outingStops({ place: 'Blue Bottle', type: 'cafe' }), [{ n: 'Blue Bottle', t: ['cafe'] }]);
  assert.deepEqual(outingStops({ places: ['Park', 'Diner'], types: ['outdoors', 'food'] }), [{ n: 'Park', t: ['outdoors', 'food'] }, { n: 'Diner', t: [] }]);
  assert.deepEqual(outingStops({ stops: [{ n: ' Museum ', t: ['event', 'event', ''] }, { n: '' }] }), [{ n: 'Museum', t: ['event'] }]);
  assert.deepEqual(outingTags({ place: 'Somewhere' }), ['other']);
});

test('outings: custom tags get a stable colour from their name', () => {
  assert.equal(tagInfo('cafe')[1], 'Café');
  assert.deepEqual(tagInfo('Karaoke'), tagInfo('Karaoke'));
  assert.equal(tagInfo('Karaoke')[3], 'tag');
});

test('outings: friends are counted case-insensitively, most frequent first', () => {
  setUp({
    outings: [
      { d: daysFromToday(-10), place: 'A', who: ['Mya', 'Ko'] },
      { d: daysFromToday(-3), place: 'B', who: ['mya'] },
      { d: daysFromToday(5), place: 'C', who: ['Ko'] },
      { d: daysFromToday(-1), who: ['Nobody'] },
    ],
  });
  assert.equal(sortedOutings().length, 3);
  const friends = friendSummaries();
  assert.deepEqual(friends.map(friend => [friend.n, friend.c]), [['Ko', 2], ['mya', 2]]);
  // "last" is the latest outing that already happened.
  assert.equal(friends.find(friend => friend.n === 'Ko').last, daysFromToday(-10));
});

test('outings CSV quotes commas, quotes and new lines', () => {
  const csv = outingsCsv([{ d: '2026-01-02', stops: [{ n: 'Café, "the" one', t: ['cafe'] }], who: ['A'], note: 'line 1\nline 2', rate: 4, again: true }]);
  assert.equal(csv, 'date,time,places,tags,with,rating,go again,note\n2026-01-02,,"Café, ""the"" one (Café)",Café,A,4,yes,"line 1\nline 2"\n');
});
