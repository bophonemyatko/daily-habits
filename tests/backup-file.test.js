import test from 'node:test';
import assert from 'node:assert/strict';
import { readBackup, exportFileName } from '../js/domain/backup-file.js';
import { MIGRATIONS, SCHEMA_VERSION, migrate } from '../js/domain/migrations.js';

const backup = (extra = {}) => JSON.stringify({
  app: 'Daily Habits',
  format: 1,
  exportedAt: '2026-12-14T08:11:00.000Z',
  habits: [{ id: 'water', name: 'Drink water', type: 'count', goal: 5 }],
  days: { '2026-12-13': { v: { water: 3 } }, '2026-12-14': { v: { water: 5 }, b: {} } },
  outings: [{ id: 'o1', d: '2026-12-13', stops: [{ n: 'Cafe' }] }],
  ...extra
});

test('reads a Mac app backup into records', () => {
  const result = readBackup(backup());
  assert.equal(result.ok, true);
  const { habits, days, outings, exportedAt } = result.backup;
  assert.deepEqual(habits, [{ id: 'water', data: { name: 'Drink water', type: 'count', goal: 5 } }]);
  assert.deepEqual(days.map(day => day.id), ['2026-12-13', '2026-12-14']);
  assert.deepEqual(days[0].data, { d: '2026-12-13', v: { water: 3 } });
  assert.deepEqual(outings[0], { id: 'o1', data: { d: '2026-12-13', stops: [{ n: 'Cafe' }] } });
  assert.equal(exportedAt, '2026-12-14T08:11:00.000Z');
});

test('a backup without outings still imports', () => {
  const result = readBackup(backup({ outings: undefined }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.backup.outings, []);
});

test('drops unknown day fields', () => {
  const result = readBackup(backup({ days: { '2026-12-14': { v: { water: 1 }, junk: { x: 1 } } } }));
  assert.deepEqual(result.backup.days[0].data, { d: '2026-12-14', v: { water: 1 } });
});

test('refuses files that are not a usable backup', () => {
  const cases = [
    ['not json', /isn’t JSON/],
    [JSON.stringify({ app: 'Other' }), /isn’t a Daily Habits backup/],
    [backup({ format: 2 }), /format/],
    [backup({ habits: 'x' }), /missing/],
    [backup({ habits: [{ name: 'No id' }] }), /habit .* damaged/],
    [backup({ days: { 'yesterday': {} } }), /day .* damaged/],
    [backup({ outings: [{ d: '2026-12-14' }] }), /outing .* damaged/],
    [backup({ schemaVersion: SCHEMA_VERSION + 1 }), /newer version/]
  ];
  for (const [text, message] of cases) {
    const result = readBackup(text);
    assert.equal(result.ok, false, text.slice(0, 40));
    assert.match(result.error, message);
  }
});

test('export file name has the date', () => {
  assert.equal(exportFileName('2026-12-14'), 'daily-habits-2026-12-14.json');
});

test('migrations: one step per version, run in order', () => {
  assert.equal(MIGRATIONS.length, SCHEMA_VERSION);
  const data = { habits: { a: { name: 'A' } }, days: {}, outings: {} };
  assert.deepEqual(migrate(data, 0), data);
  assert.deepEqual(migrate(data, SCHEMA_VERSION), data);
  assert.throws(() => migrate(data, SCHEMA_VERSION + 1), /newer version/);
  assert.throws(() => migrate(data, -1), /Unknown data version/);
});
