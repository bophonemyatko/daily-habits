// @ts-check
/* Store adapter that keeps everything on this device, for the offline app.
   It works on any Backend (IndexedDB in the browser, memory in tests) and runs data migrations
   when it opens. */
import { SCHEMA_VERSION, migrate } from '../../domain/migrations.js';

/** @typedef {import('../store.js').Store} Store */
/** @typedef {import('../store.js').StoredDoc} StoredDoc */
/** @typedef {import('../store.js').OnDocs} OnDocs */

/**
 * A key-value place to keep records, one table per collection plus 'settings' and 'meta'.
 * @typedef {object} Backend
 * @property {(table: string) => Promise<StoredDoc[]>} getAll
 * @property {(table: string, id: string) => Promise<any>} get  undefined when missing.
 * @property {(table: string, entries: StoredDoc[], removeIds?: string[]) => Promise<void>} putMany  One transaction.
 * @property {(table: string, id: string) => Promise<void>} remove
 */

export const TABLES = ['habits', 'days', 'outings', 'settings', 'meta'];
const COLLECTIONS = /** @type {const} */ (['habits', 'days', 'outings']);

/** Brings the device's data up to SCHEMA_VERSION before anything reads it.
 *  @param {Backend} backend */
async function upgradeSavedData(backend) {
  let version = await backend.get('meta', 'schemaVersion');
  const all = {};
  for (const collection of COLLECTIONS) all[collection] = Object.fromEntries((await backend.getAll(collection)).map(doc => [doc.id, doc.data]));
  if (version === undefined) {
    const empty = COLLECTIONS.every(collection => !Object.keys(all[collection]).length);
    version = empty ? SCHEMA_VERSION : 0;
  }
  if (version !== SCHEMA_VERSION) {
    const upgraded = migrate(/** @type {any} */ (all), version);
    for (const collection of COLLECTIONS) {
      const entries = Object.entries(upgraded[collection]).map(([id, data]) => ({ id, data }));
      const removeIds = Object.keys(all[collection]).filter(id => !(id in upgraded[collection]));
      await backend.putMany(collection, entries, removeIds);
    }
  }
  await backend.putMany('meta', [{ id: 'schemaVersion', data: SCHEMA_VERSION }]);
}

/**
 * Opens the device store. Rejects if the saved data comes from a newer app version.
 * @param {Backend} backend
 * @returns {Promise<Store & { putMany: (collection: 'habits' | 'days' | 'outings', entries: StoredDoc[]) => Promise<void> }>}
 */
export async function openLocalStore(backend) {
  await upgradeSavedData(backend);
  /** @type {Record<string, Array<(docs: StoredDoc[]) => void>>} */
  const listeners = { habits: [], days: [], outings: [] };
  /** @type {Record<string, any>} */
  const scheduled = {};
  /* Tell every watcher of a collection about its current records. Several writes in a row send one update. */
  const emit = (/** @type {string} */ collection) => {
    if (scheduled[collection]) return;
    scheduled[collection] = setTimeout(async () => {
      scheduled[collection] = null;
      const docs = await backend.getAll(collection);
      listeners[collection].forEach(listener => listener(docs));
    }, 0);
  };
  /** @param {string} collection @param {(docs: StoredDoc[]) => void} listener @param {(error: any) => void} onError */
  const watch = (collection, listener, onError) => {
    listeners[collection].push(docs => {
      try {
        listener(docs);
      } catch (error) {
        onError(error);
      }
    });
    backend.getAll(collection).then(listener, onError);
  };
  const newestFirst = (/** @type {StoredDoc[]} */ docs) => docs.slice().sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  return {
    kind: 'local',
    watchHabits(onData, onError) {
      watch('habits', docs => onData(docs, false), onError);
    },
    watchOutings(onData, onError) {
      watch('outings', docs => onData(docs, false), onError);
    },
    watchRecentDays(limit, onData, onError) {
      watch('days', docs => onData(newestFirst(docs).slice(0, limit), false), onError);
    },
    async daysBefore(before, limit) {
      return newestFirst((await backend.getAll('days')).filter(doc => doc.id < before)).slice(0, limit);
    },
    async put(collection, id, data) {
      await backend.putMany(collection, [{ id, data }]);
      emit(collection);
    },
    async putMany(collection, entries) {
      await backend.putMany(collection, entries);
      emit(collection);
    },
    async remove(collection, id) {
      await backend.remove(collection, id);
      emit(collection);
    },
    async mergeDay(dateKey, fields) {
      const saved = (await backend.get('days', dateKey)) || { d: dateKey };
      const day = { ...saved, d: dateKey };
      for (const field in fields) day[field] = { ...(saved[field] || {}), ...fields[field] };
      await backend.putMany('days', [{ id: dateKey, data: day }]);
      emit('days');
    },
    async getSetting(key) {
      const value = await backend.get('settings', key);
      return value === undefined ? null : value;
    },
    async setSetting(key, value) {
      await backend.putMany('settings', [{ id: key, data: value }]);
    }
  };
}

/** A Backend that keeps records in memory (tests, and nothing else). */
export function memoryBackend() {
  /** @type {Record<string, Map<string, string>>} */
  const tables = Object.fromEntries(TABLES.map(table => [table, new Map()]));
  return {
    tables,
    /** @param {string} table */
    async getAll(table) {
      return [...tables[table]].map(([id, json]) => ({ id, data: JSON.parse(json) }));
    },
    /** @param {string} table @param {string} id */
    async get(table, id) {
      const json = tables[table].get(id);
      return json === undefined ? undefined : JSON.parse(json);
    },
    /** @param {string} table @param {StoredDoc[]} entries @param {string[]} [removeIds] */
    async putMany(table, entries, removeIds = []) {
      removeIds.forEach(id => tables[table].delete(id));
      entries.forEach(entry => tables[table].set(entry.id, JSON.stringify(entry.data)));
    },
    /** @param {string} table @param {string} id */
    async remove(table, id) {
      tables[table].delete(id);
    }
  };
}

