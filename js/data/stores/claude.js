// @ts-check
/* Store adapter for the Claude artifact database. It makes exactly the database calls the app
   made before the store existed, so the published page behaves the same. */

/** @typedef {import('../store.js').Store} Store */

/** @param {any} snapshot */
const docsOf = snapshot => snapshot.docs.map(doc => ({ id: doc.id, data: doc.data() }));
/** @param {any} snapshot */
const fromCache = snapshot => !!(snapshot.metadata && snapshot.metadata.fromCache);

/**
 * @param {any} db  what `await window.claude.use('db')` returned
 * @returns {Store}
 */
export function claudeStore(db) {
  return {
    kind: 'claude',
    watchHabits(onData, onError) {
      db.collection('habits').onSnapshot(snapshot => onData(docsOf(snapshot), fromCache(snapshot)), onError);
    },
    watchOutings(onData, onError) {
      db.collection('outings').onSnapshot(snapshot => onData(docsOf(snapshot), fromCache(snapshot)), onError);
    },
    watchRecentDays(limit, onData, onError) {
      db.collection('days').orderBy('d', 'desc').limit(limit).onSnapshot(snapshot => onData(docsOf(snapshot), fromCache(snapshot)), onError);
    },
    async daysBefore(before, limit) {
      return docsOf(await db.collection('days').where('d', '<', before).orderBy('d', 'desc').limit(limit).get());
    },
    put(collection, id, data) {
      return db.doc(collection + '/' + id).set(data);
    },
    remove(collection, id) {
      return db.doc(collection + '/' + id).delete();
    },
    async mergeDay(dateKey, fields, fullDay) {
      const ref = db.doc('days/' + dateKey);
      try {
        await ref.update(fields);
      } catch (error) {
        // The day has no document yet: create it whole.
        if (error && error.code === 'invalid_argument') await ref.set(fullDay());
        else throw error;
      }
    },
    async getSetting(key) {
      const snapshot = await db.doc('settings/' + key).get();
      return snapshot.exists ? snapshot.data() : null;
    },
    setSetting(key, value) {
      return db.doc('settings/' + key).set(value);
    }
  };
}
