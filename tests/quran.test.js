import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finishDates, isWrapAround, pageBefore, pagesReadBetween, pagesReadOn, timesFinished, totalPages } from '../js/domain/quran.js';
import { valueFor } from '../js/domain/habits.js';
import { setUp } from './helpers.js';

const quran = { id: 'quran', name: 'Read Quran', type: 'page', goal: 5, unit: 'pages' };
const pages = entries => Object.fromEntries(entries.map(([date, page, finished]) => [date, { p: { quran: page }, ...(finished ? { k: { quran: 1 } } : {}) }]));

test('611 pages unless the habit says otherwise', () => {
  assert.equal(totalPages(quran), 611);
  assert.equal(totalPages({ ...quran, total: 604 }), 604);
});

test('pages read is the distance from the last page you reached', () => {
  setUp({ habits: [quran], days: pages([['2026-01-01', 10], ['2026-01-02', 15], ['2026-01-04', 30]]) });
  assert.equal(pageBefore(quran, '2026-01-04'), 15);
  assert.equal(pagesReadOn(quran, '2026-01-04'), 15);
  assert.equal(valueFor(quran, '2026-01-04'), 15);
  assert.equal(pageBefore({ ...quran, startPage: 7 }, '2026-01-01'), 7);
});

test('near the end, going back to a low page wraps around', () => {
  assert.equal(isWrapAround(quran, 600, 5), true);
  assert.equal(pagesReadBetween(quran, 600, 5), 16);
  // Going back from the middle is a correction, not a finish.
  assert.equal(isWrapAround(quran, 300, 5), false);
  assert.equal(pagesReadBetween(quran, 300, 5), 0);
});

test('finishing the book is counted, with finishes before tracking added on', () => {
  setUp({ habits: [quran], days: pages([['2026-01-01', 590], ['2026-01-02', 605], ['2026-01-03', 4], ['2026-01-04', 20]]) });
  assert.deepEqual(finishDates(quran), ['2026-01-02']);
  assert.equal(timesFinished(quran), 1);
  assert.equal(timesFinished({ ...quran, khatmBase: 3 }), 4);
  assert.equal(pagesReadOn(quran, '2026-01-03'), 10);
});

test('a day marked finished counts even when the jump looks small', () => {
  setUp({ habits: [quran], days: pages([['2026-02-01', 500], ['2026-02-02', 450, true]]) });
  assert.deepEqual(finishDates(quran), ['2026-02-02']);
  assert.equal(pagesReadOn(quran, '2026-02-02'), 611 - 500 + 450);
});

test('reaching the last page counts as a finish', () => {
  setUp({ habits: [quran], days: pages([['2026-03-01', 600], ['2026-03-02', 611]]) });
  assert.deepEqual(finishDates(quran), ['2026-03-02']);
});
