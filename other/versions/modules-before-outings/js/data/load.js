/* Loading from the Claude database and starting the app. */
import { render } from '../app/render.js';
import { route } from '../app/router.js';
import { initDesktop, scheduleBackup } from './backup.js';
import { db, setDb } from './db.js';
import { sameDayData, state, withPending } from './state.js';
import { outingSearchResults } from '../features/outings.js';
import { $, patch } from '../ui/dom.js';
import { toast } from '../ui/toast.js';

async function loadOlderDays(from) {
  state.loadingOlder = true;
  state.olderDays = state.olderDays || {};
  try {
    let cursor = from;
    for (let i = 0; i < 40; i++) {
      const snapshot = await db.collection('days').where('d', '<', cursor).orderBy('d', 'desc').limit(500).get();
      snapshot.docs.forEach(doc => {
        state.olderDays[doc.id] = doc.data();
      });
      if (snapshot.docs.length < 500) break;
      cursor = snapshot.docs[snapshot.docs.length - 1].id;
    }
    state.olderDaysLoaded = true;
    state.days = { ...state.olderDays, ...state.days };
    state.daysLoaded = true;
    render();
    scheduleBackup();
  }
  catch (error) {
    console.error(error);
    toast('Couldn’t load your oldest days. Recent ones are fine.');
  }
  state.loadingOlder = false;
}
let outingsSubscribed = false;
export function subscribeOutings() {
  if (outingsSubscribed || !db) return;
  outingsSubscribed = true;
  db.collection('outings').onSnapshot(snapshot => {
    state.outings = Object.fromEntries(snapshot.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id }]));
    if (!snapshot.metadata.fromCache) state.outingsLoaded = true;
    state.outingsError = false;
    if (state.tab === 'outings') {
      if (state.outingSearchOpen) {
        const results = $('#ores');
        if (results) patch(results, outingSearchResults());
      } else render();
    }
    scheduleBackup();
  }, error => {
    console.error(error);
    state.outingsError = true;
    if (state.tab === 'outings' && !state.outingSearchOpen) render();
  });
}
export async function boot() {
  route();
  let claudeDb = null;
  try {
    claudeDb = window.claude && window.claude.use ? await window.claude.use('db') : null;
  } catch (error) {
    claudeDb = null;
  }
  if (!claudeDb) {
    import('../dev/demo.js').then(module => module.loadDemo());
    return;
  }
  setDb(claudeDb);
  initDesktop();
  const slowTimer = setTimeout(() => {
    state.slow = true;
    render();
  }, 10000);
  const fail = error => {
    console.error(error);
    clearTimeout(slowTimer);
    state.loadError = (error && (error.code || error.message)) || true;
    if (state.mode === 'loading') state.mode = 'live';
    render();
  };
  db.collection('habits').onSnapshot(snapshot => {
    state.habits = Object.fromEntries(snapshot.docs.map(doc => [doc.id, { ...doc.data(), id: doc.id }]));
    state.mode = 'live';
    if (!snapshot.metadata.fromCache) {
      clearTimeout(slowTimer);
      state.slow = false;
    }
    render();
    scheduleBackup();
  }, fail);
  if (state.tab === 'outings') subscribeOutings();
  db.collection('days').orderBy('d', 'desc').limit(500).onSnapshot(snapshot => {
    const docs = {};
    snapshot.docs.forEach(doc => {
      docs[doc.id] = doc.data();
    });
    const before = withPending(state.days);
    const wasLoaded = state.daysLoaded;
    state.days = { ...state.olderDays, ...docs };
    state.daysLoaded = snapshot.docs.length < 500 || state.olderDaysLoaded;
    if (state.mode === 'live' && (wasLoaded !== state.daysLoaded || !sameDayData(before, withPending(state.days)))) render();
    if (snapshot.docs.length >= 500 && !state.loadingOlder && !state.olderDaysLoaded) loadOlderDays(snapshot.docs[snapshot.docs.length - 1].id); else scheduleBackup();
  }, fail);
}
