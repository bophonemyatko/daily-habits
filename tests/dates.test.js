import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, formatHoursMinutes, minutesToHHMM, parseDateKey, parseTimeToMinutes, toDateKey } from '../js/domain/dates.js';
import { countBits, formatNumber, parseNumberList, unitForCount } from '../js/domain/numbers.js';

test('addDays crosses months, years and leap days', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('addDays is not thrown off by daylight saving changes', () => {
  // Walk a whole year one day at a time: every step must land on the next calendar day.
  let key = '2026-01-01';
  for (let i = 0; i < 365; i++) {
    const next = addDays(key, 1);
    assert.equal(parseDateKey(next) - parseDateKey(key) > 22 * 3600e3, true, `${key} -> ${next}`);
    key = next;
  }
  assert.equal(key, '2027-01-01');
});

test('date keys survive a round trip', () => {
  assert.equal(toDateKey(parseDateKey('2026-07-04')), '2026-07-04');
});

test('clock times: parse HH:MM and wrap minutes into one day', () => {
  assert.equal(parseTimeToMinutes('07:30'), 450);
  assert.equal(parseTimeToMinutes('7:05'), 425);
  assert.equal(parseTimeToMinutes(''), null);
  assert.equal(minutesToHHMM(-60), '23:00');
  assert.equal(minutesToHHMM(1440 + 15), '00:15');
});

test('hours read as hours and minutes', () => {
  assert.equal(formatHoursMinutes(0.5), '30m');
  assert.equal(formatHoursMinutes(8), '8h');
  assert.equal(formatHoursMinutes(7.25), '7h 15m');
});

test('number helpers', () => {
  assert.equal(countBits(0b10110), 3);
  assert.equal(unitForCount('cups', 1), 'cup');
  assert.equal(unitForCount('cups', 2), 'cups');
  assert.equal(unitForCount('glass', 1), 'glass');
  assert.equal(formatNumber(2.25), '2.3');
  assert.deepEqual(parseNumberList('5, 10 x 20 0 30 40'), [5, 10, 20, 30]);
});
