// @ts-check
/* Where saved data lives. The rest of the app talks only to `store`, never to a database directly.
   Two adapters share this shape:
     stores/claude.js  the Claude artifact database (the published page inside Claude)
     stores/local.js   IndexedDB on this device (the offline app, anywhere outside Claude)
   load.js picks one at start with setStore(). */

/** A saved record: its id (habit id, YYYY-MM-DD for days, outing id) and its fields. */
/** @typedef {{ id: string, data: any }} StoredDoc */
/** @typedef {(docs: StoredDoc[], fromCache: boolean) => void} OnDocs */
/** @typedef {(error: any) => void} OnError */
/** @typedef {'habits' | 'days' | 'outings'} Collection */

/**
 * @typedef {object} Store
 * @property {'claude' | 'local'} kind
 * @property {(onData: OnDocs, onError: OnError) => void} watchHabits  Calls onData now and after every change.
 * @property {(onData: OnDocs, onError: OnError) => void} watchOutings
 * @property {(limit: number, onData: OnDocs, onError: OnError) => void} watchRecentDays  Newest first.
 * @property {(before: string, limit: number) => Promise<StoredDoc[]>} daysBefore  Days older than `before`, newest first.
 * @property {(collection: Collection, id: string, data: any) => Promise<void>} put  Replaces the whole record.
 * @property {(collection: Collection, id: string) => Promise<void>} remove
 * @property {(dateKey: string, fields: Record<string, Record<string, any>>, fullDay: () => any) => Promise<void>} mergeDay
 *   Merges each field map into the saved day (habit by habit). `fullDay()` builds the whole day if the store needs it.
 * @property {(key: string) => Promise<any>} getSetting  null when never saved.
 * @property {(key: string, value: any) => Promise<void>} setSetting
 */

/** @type {Store | null} */
export let store = null;
/** @param {Store | null} value */
export function setStore(value) {
  store = value;
}
