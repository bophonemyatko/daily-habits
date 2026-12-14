/* The storage adapters. The same checks run against the Claude adapter (on a fake Claude database)
   and the local adapter (on the in-memory backend), so both behave the same for the app. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { claudeStore } from '../js/data/stores/claude.js';
import { memoryBackend, openLocalStore } from '../js/data/stores/local.js';
import { SCHEMA_VERSION } from '../js/domain/migrations.js';
import { fakeClaudeDb } from './fake-claude-db.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 5));
/* The latest records a watch has delivered. */
function latest(watchFn) {
  const seen = { docs: null, count: 0 };
  watchFn(docs => {
    seen.docs = docs;
    seen.count++;
  }, error => {
    throw error;
  });
  return seen;
}
const ids = docs => docs.map(doc => doc.id);

const adapters = {
  claude: async () => claudeStore(fakeClaudeDb()),
  local: async () => openLocalStore(memoryBackend())
};

for (const [name, open] of Object.entries(adapters)) {
  test(`${name} store: habits are saved, watched, replaced and removed`, async () => {
    const store = await open();
    const habits = latest((onData, onError) => store.watchHabits(onData, onError));
    await tick();
    assert.deepEqual(habits.docs, []);
    await store.put('habits', 'water', { name: 'Water', goal: 5 });
    await store.put('habits', 'pray', { name: 'Pray' });
    await tick();
    assert.deepEqual(ids(habits.docs).sort(), ['pray', 'water']);
    await store.put('habits', 'water', { name: 'Water', goal: 8 });
    await tick();
    assert.equal(habits.docs.find(doc => doc.id === 'water').data.goal, 8);
    await store.remove('habits', 'pray');
    await tick();
    assert.deepEqual(ids(habits.docs), ['water']);
  });

  test(`${name} store: a day is created, then merged habit by habit`, async () => {
    const store = await open();
    const days = latest((onData, onError) => store.watchRecentDays(500, onData, onError));
    const fields = { v: { water: 2 }, b: {} };
    await store.mergeDay('2026-12-14', fields, () => ({ d: '2026-12-14', ...fields }));
    await store.mergeDay('2026-12-14', { v: { pray: 3 } }, () => assert.fail('the day exists already'));
    await tick();
    const day = days.docs.find(doc => doc.id === '2026-12-14').data;
    assert.deepEqual(day.v, { water: 2, pray: 3 });
    assert.equal(day.d, '2026-12-14');
  });

  test(`${name} store: recent days come newest first, older ones on request`, async () => {
    const store = await open();
    for (const dateKey of ['2026-12-01', '2026-12-03', '2026-12-02', '2026-11-30']) {
      await store.put('days', dateKey, { d: dateKey, v: { water: 1 } });
    }
    const days = latest((onData, onError) => store.watchRecentDays(2, onData, onError));
    await tick();
    assert.deepEqual(ids(days.docs), ['2026-12-03', '2026-12-02']);
    assert.deepEqual(ids(await store.daysBefore('2026-12-02', 500)), ['2026-12-01', '2026-11-30']);
  });

  test(`${name} store: outings and settings`, async () => {
    const store = await open();
    const outings = latest((onData, onError) => store.watchOutings(onData, onError));
    await store.put('outings', 'o1', { d: '2026-12-14', stops: [{ n: 'Cafe' }] });
    await tick();
    assert.equal(outings.docs[0].data.stops[0].n, 'Cafe');
    assert.equal(await store.getSetting('backup'), null);
    await store.setSetting('backup', { dir: '~/Backups' });
    assert.deepEqual(await store.getSetting('backup'), { dir: '~/Backups' });
  });
}

test('claude store makes the same database calls the app always made', async () => {
  const db = fakeClaudeDb();
  const store = claudeStore(db);
  store.watchHabits(() => { }, () => { });
  store.watchRecentDays(500, () => { }, () => { });
  await store.daysBefore('2026-01-01', 500);
  await store.mergeDay('2026-12-14', { v: { water: 1 } }, () => ({ d: '2026-12-14', v: { water: 1 } }));
  await store.put('outings', 'o1', { d: '2026-12-14' });
  await store.remove('outings', 'o1');
  await store.setSetting('backup', { dir: '~/x' });
  assert.deepEqual(db.calls, [
    ['onSnapshot', 'habits', []],
    ['onSnapshot', 'days', [['orderBy', 'd', 'desc'], ['limit', 500]]],
    ['get', 'days', [['where', 'd', '<', '2026-01-01'], ['orderBy', 'd', 'desc'], ['limit', 500]]],
    ['update', 'days/2026-12-14', { v: { water: 1 } }],
    ['set', 'days/2026-12-14', { d: '2026-12-14', v: { water: 1 } }],
    ['set', 'outings/o1', { d: '2026-12-14' }],
    ['delete', 'outings/o1'],
    ['set', 'settings/backup', { dir: '~/x' }]
  ]);
});

test('local store: putMany saves many records and tells watchers once', async () => {
  const store = await openLocalStore(memoryBackend());
  const days = latest((onData, onError) => store.watchRecentDays(500, onData, onError));
  await tick();
  const before = days.count;
  await store.putMany('days', [1, 2, 3].map(n => ({ id: `2026-12-0${n}`, data: { d: `2026-12-0${n}`, v: {} } })));
  await tick();
  assert.equal(days.docs.length, 3);
  assert.equal(days.count, before + 1);
});

test('local store: a new device starts at the current data version', async () => {
  const backend = memoryBackend();
  await openLocalStore(backend);
  assert.equal(await backend.get('meta', 'schemaVersion'), SCHEMA_VERSION);
});

test('local store: data saved before versions existed is kept and marked current', async () => {
  const backend = memoryBackend();
  await backend.putMany('habits', [{ id: 'water', data: { name: 'Water' } }]);
  await openLocalStore(backend);
  assert.equal(await backend.get('meta', 'schemaVersion'), SCHEMA_VERSION);
  assert.deepEqual(await backend.get('habits', 'water'), { name: 'Water' });
});

test('local store: refuses data saved by a newer app', async () => {
  const backend = memoryBackend();
  await backend.putMany('meta', [{ id: 'schemaVersion', data: SCHEMA_VERSION + 1 }]);
  await assert.rejects(openLocalStore(backend), /newer version/);
});
