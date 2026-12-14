/* The offline app (outside Claude): cache every file so it opens with no connection,
   and ask the browser to keep this device's data. */

export function registerOfflineCache() {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (location.protocol !== 'https:' && !local) return;
  navigator.serviceWorker.register('service-worker.js').catch(error => console.error('Offline cache not set up:', error));
}

/* Without this, Safari may clear website data after a week without visits.
   Apps added to the Home Screen are kept anyway; this covers the browser tab too. */
export function keepDataOnDevice() {
  navigator.storage?.persist?.().catch(() => { });
}
