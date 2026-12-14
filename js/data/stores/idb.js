// @ts-check
/* The browser's built-in database (IndexedDB) as a Backend for the local store. Hand-written, no library. */
import { TABLES } from './local.js';

/** @typedef {import('./local.js').Backend} Backend */

const DB_NAME = 'daily-habits';

/** @param {IDBRequest} request @returns {Promise<any>} */
const done = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
/** @param {IDBTransaction} transaction @returns {Promise<void>} */
const committed = transaction => new Promise((resolve, reject) => {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error);
  transaction.onabort = () => reject(transaction.error || new Error('Saving was cancelled'));
});

/** Opens (creating on first use) the device database. @returns {Promise<Backend>} */
export async function idbBackend() {
  const openRequest = indexedDB.open(DB_NAME, 1);
  openRequest.onupgradeneeded = () => {
    const database = openRequest.result;
    TABLES.forEach(table => {
      if (!database.objectStoreNames.contains(table)) database.createObjectStore(table);
    });
  };
  /** @type {IDBDatabase} */
  const database = await done(openRequest);
  // Another tab opening a newer version of the app asks this one to let go.
  database.onversionchange = () => database.close();
  /** @param {string} table @param {IDBTransactionMode} mode */
  const tableOf = (table, mode) => database.transaction(table, mode).objectStore(table);
  return {
    async getAll(table) {
      const objectStore = tableOf(table, 'readonly');
      const [keys, values] = await Promise.all([done(objectStore.getAllKeys()), done(objectStore.getAll())]);
      return keys.map((key, i) => ({ id: String(key), data: values[i] }));
    },
    get(table, id) {
      return done(tableOf(table, 'readonly').get(id));
    },
    async putMany(table, entries, removeIds = []) {
      const transaction = database.transaction(table, 'readwrite');
      const objectStore = transaction.objectStore(table);
      removeIds.forEach(id => objectStore.delete(id));
      entries.forEach(entry => objectStore.put(entry.data, entry.id));
      await committed(transaction);
    },
    async remove(table, id) {
      const transaction = database.transaction(table, 'readwrite');
      transaction.objectStore(table).delete(id);
      await committed(transaction);
    }
  };
}
