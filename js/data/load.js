/* Starting the app: pick where data lives (Claude database or this device), then load it. */
import { render } from '../app/render.js';
import { route } from '../app/router.js';
import { initDesktop, scheduleBackup } from './backup.js';
import { keepDataOnDevice, registerOfflineCache } from '../app/offline.js';
import { setStore, store } from './store.js';
import { claudeStore } from './stores/claude.js';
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
      const docs = await store.daysBefore(cursor, 500);
      docs.forEach(doc => {
        state.olderDays[doc.id] = doc.data;
      });
      if (docs.length < 500) break;
      cursor = docs[docs.length - 1].id;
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
  if (outingsSubscribed || !store) return;
  outingsSubscribed = true;
  store.watchOutings((docs, fromCache) => {
    state.outings = Object.fromEntries(docs.map(doc => [doc.id, { ...doc.data, id: doc.id }]));
    if (!fromCache) state.outingsLoaded = true;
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
const startDemo = () => import('../dev/demo.js').then(module => module.loadDemo());

/* Inside Claude: the Claude database (sample data when signed out).
   Anywhere else (the offline app): this device's IndexedDB, or sample data with ?demo in the address. */
async function chooseStore() {
  state.inClaude = !!(window.claude && window.claude.use);
  if (state.inClaude) {
    let claudeDb = null;
    try {
      claudeDb = await window.claude.use('db');
    } catch (error) {
      claudeDb = null;
    }
    if (!claudeDb) return false;
    setStore(claudeStore(claudeDb));
    initDesktop();
    return true;
  }
  registerOfflineCache();
  if (new URLSearchParams(location.search).has('demo')) return false;
  try {
    const [{ openLocalStore }, { idbBackend }] = await Promise.all([import('./stores/local.js'), import('./stores/idb.js')]);
    setStore(await openLocalStore(await idbBackend()));
  } catch (error) {
    console.error(error);
    state.storageError = String(error && error.message || error).slice(0, 160);
    return false;
  }
  keepDataOnDevice();
  import('../features/device-data.js').then(module => module.loadDeviceDataInfo().then(render));
  // Outings load at start here (not only on the Outings tab) so an export always includes them.
  subscribeOutings();
  return true;
}
export async function boot() {
  route();
  if (!(await chooseStore())) {
    startDemo();
    return;
  }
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
  store.watchHabits((docs, fromCache) => {
    state.habits = Object.fromEntries(docs.map(doc => [doc.id, { ...doc.data, id: doc.id }]));
    state.mode = 'live';
    if (!fromCache) {
      clearTimeout(slowTimer);
      state.slow = false;
    }
    render();
    scheduleBackup();
  }, fail);
  if (state.tab === 'outings') subscribeOutings();
  store.watchRecentDays(500, recent => {
    const docs = {};
    recent.forEach(doc => {
      docs[doc.id] = doc.data;
    });
    const before = withPending(state.days);
    const wasLoaded = state.daysLoaded;
    state.days = { ...state.olderDays, ...docs };
    state.daysLoaded = recent.length < 500 || state.olderDaysLoaded;
    if (state.mode === 'live' && (wasLoaded !== state.daysLoaded || !sameDayData(before, withPending(state.days)))) render();
    if (recent.length >= 500 && !state.loadingOlder && !state.olderDaysLoaded) loadOlderDays(recent[recent.length - 1].id); else scheduleBackup();
  }, fail);
}
