import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sleepHours, sleepStretches } from '../js/domain/sleep.js';
import { habitStats } from '../js/domain/streaks.js';
import { progressFraction } from '../js/domain/habits.js';
import { daysFromToday, setUp } from './helpers.js';

const sleep = { id: 'sleep', name: 'Sleep', type: 'sleep', goal: 8, unit: 'hours' };
const water = { id: 'water', name: 'Drink water', type: 'count', goal: 5, unit: 'cups' };
const pray = { id: 'pray', type: 'count', goal: 5, labels: ['a', 'b', 'c', 'd', 'e'] };

test('sleep across midnight: negative minutes are the evening before', () => {
  setUp({ habits: [sleep], days: { '2026-05-01': { z: { sleep: [{ s: 300, e: 420 }, { s: -60, e: 180 }, { s: 500, e: 400 }] } } } });
  // The broken stretch (ends before it starts) is dropped, the rest sorted.
  assert.deepEqual(sleepStretches(sleep, '2026-05-01'), [{ s: -60, e: 180 }, { s: 300, e: 420 }]);
  assert.equal(sleepHours(sleep, '2026-05-01'), 6);
});

test('sleep progress never goes past 100%', () => {
  setUp({ habits: [sleep], days: { '2026-05-01': { z: { sleep: [{ s: -120, e: 600 }] } } } });
  assert.equal(progressFraction(sleep, '2026-05-01'), 1);
});

test('streaks: today not done yet still counts the run up to yesterday', () => {
  const days = {};
  for (const n of [-1, -2, -3, -5, -6]) days[daysFromToday(n)] = { v: { water: 5 } };
  setUp({ habits: [water], days });
  const stats = habitStats(water);
  assert.equal(stats.cur, 3);
  assert.equal(stats.best, 3);
});

test('streaks: done today extends the run, and the 30-day rate skips an unfinished today', () => {
  const days = { [daysFromToday(0)]: { v: { water: 5 } }, [daysFromToday(-1)]: { v: { water: 5 } }, [daysFromToday(-2)]: { v: { water: 1 } } };
  setUp({ habits: [{ ...water, since: daysFromToday(-2) }], days });
  const stats = habitStats({ ...water, since: daysFromToday(-2) });
  assert.equal(stats.cur, 2);
  assert.equal(stats.rate, 67);
  assert.equal(stats.tot, 11);
});

test('prayers: on-time share over 30 days', () => {
  setUp({ habits: [pray], days: { [daysFromToday(-1)]: { v: { pray: 5 }, b: { pray: 0b11111 }, q: { pray: 0b00011 } } } });
  const stats = habitStats(pray);
  assert.equal(stats.on, 3);
  assert.equal(stats.lt, 2);
  assert.equal(stats.otp, 60);
});
