import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayData, sameDayData, withPending } from '../js/data/state.js';
import { allowsMakeUp, dayProgress, doneMask, goalFor, isDone, isGymDay, isTapToCount, logsInSets, madeUpMask, progressFraction, progressText, valueFor } from '../js/domain/habits.js';
import { setUp } from './helpers.js';

const DAY = '2026-06-10';
const water = { id: 'water', name: 'Drink water', type: 'count', goal: 5, unit: 'cups' };
const pray = { id: 'pray', name: 'Pray', type: 'count', goal: 5, unit: 'prayers', labels: ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] };
const pushups = { id: 'pushups', name: 'Push-ups', type: 'count', goal: 50, unit: 'push-ups', quick: [10, 25] };
const walk = { id: 'walk', name: 'Walk', type: 'check' };

test('unsaved taps override what is saved, field by field', () => {
  setUp({ habits: [water], days: { [DAY]: { v: { water: 2, tea: 1 } } }, pending: { [DAY]: { v: { water: 3 } } } });
  assert.deepEqual(dayData(DAY).v, { water: 3, tea: 1 });
  const merged = withPending({ [DAY]: { v: { water: 2 } } });
  assert.equal(merged[DAY].v.water, 3);
  assert.equal(sameDayData({ [DAY]: { v: { a: 1 } } }, { [DAY]: { v: { a: 1 }, b: {} } }), true);
  assert.equal(sameDayData({ [DAY]: { v: { a: 1 } } }, { [DAY]: { v: { a: 2 } } }), false);
});

test('goals: a check habit always needs 1', () => {
  setUp({ habits: [walk, water] });
  assert.equal(goalFor(walk, DAY), 1);
  assert.equal(goalFor(water, DAY), 5);
});

test('prayers: on time and made up are bit masks, and made up only counts if done', () => {
  setUp({ habits: [pray], days: { [DAY]: { v: { pray: 3 }, b: { pray: 0b10011 }, q: { pray: 0b01001 } } } });
  assert.equal(doneMask(pray, DAY), 0b10011);
  // Bit 3 is marked made up but not done, so it is ignored.
  assert.equal(madeUpMask(pray, DAY), 0b00001);
  assert.equal(allowsMakeUp(pray), true);
  assert.equal(allowsMakeUp({ ...pray, makeup: false }), false);
  assert.equal(progressText(pray, DAY), '2 prayers to go · 1 made up');
});

test('progress is capped at 2x, and at 1x for sleep', () => {
  setUp({ habits: [water], days: { [DAY]: { v: { water: 15 } } } });
  assert.equal(progressFraction(water, DAY), 2);
  assert.equal(isDone(water, DAY), true);
});

test('the day ring averages habits, capped at 100% each until every habit is done', () => {
  setUp({ habits: [water, walk], days: { [DAY]: { v: { water: 10, walk: 0 } } } });
  assert.equal(dayProgress(DAY), 0.5);
  setUp({ habits: [water, walk], days: { [DAY]: { v: { water: 10, walk: 1 } } } });
  assert.equal(dayProgress(DAY), 1.5);
});

test('tap-to-count: small goals counted one at a time', () => {
  setUp({ habits: [water, pushups] });
  assert.equal(isTapToCount(water), true);
  assert.equal(isTapToCount(pushups), false);
  assert.equal(logsInSets(pushups), true);
});

test('gym day: push-ups swapped for a workout count sets instead', () => {
  const workout = [{ n: 'Bench press', s: [{ r: 8, kg: 40 }, { r: 8, kg: 40 }] }, { n: 'Squat', s: [{ r: 5, kg: 60 }] }];
  setUp({ habits: [pushups], days: { [DAY]: { v: { pushups: 20 }, g: { pushups: 1 }, w: { pushups: workout } } } });
  assert.equal(isGymDay(pushups, DAY), true);
  assert.equal(valueFor(pushups, DAY), 3);
  assert.equal(goalFor(pushups, DAY), 12);
  assert.equal(progressText(pushups, DAY), '9 sets to go');
});
