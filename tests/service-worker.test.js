/* The offline cache (service-worker.js), run in Node against stand-ins for the browser's caches and network. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { root } from '../tools/precache.js';

const ORIGIN = 'https://habits.example';
function loadWorker({ existingCaches = [], online = true } = {}) {
  const stores = new Map(existingCaches.map(name => [name, new Map()]));
  const handlers = {};
  const log = { skipWaiting: 0, claimed: 0, network: [] };
  const keyOf = input => new URL(typeof input === 'string' ? input : input.url, ORIGIN + '/').pathname;
  const cacheApi = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const entries = stores.get(name);
    return {
      async addAll(requests) {
        for (const request of requests) entries.set(keyOf(request), { body: 'cached ' + keyOf(request), cacheMode: request.cache });
      },
      async match(input, options) {
        const key = keyOf(input);
        return entries.get(options && options.ignoreSearch ? key.split('?')[0] : key) || entries.get(key === '/' ? '/' : key) || undefined;
      }
    };
  };
  const context = {
    URL,
    Request: class {
      constructor(url, init = {}) {
        this.url = new URL(url, ORIGIN + '/').href;
        this.cache = init.cache;
      }
    },
    location: new URL(ORIGIN + '/service-worker.js'),
    caches: {
      open: async name => cacheApi(name),
      keys: async () => [...stores.keys()],
      delete: async name => stores.delete(name)
    },
    fetch: async request => {
      log.network.push(request.url);
      if (!online) throw new TypeError('offline');
      return { body: 'network ' + request.url };
    },
    self: {
      addEventListener: (type, handler) => (handlers[type] = handler),
      skipWaiting: async () => log.skipWaiting++,
      clients: { claim: async () => log.claimed++ }
    }
  };
  vm.runInNewContext(readFileSync(join(root, 'service-worker.js'), 'utf8'), context);
  const run = async (type, event = {}) => {
    let waited = null, response = null;
    handlers[type]({ ...event, waitUntil: promise => (waited = promise), respondWith: promise => (response = promise) });
    await waited;
    return response ? await response : null;
  };
  const files = vm.runInNewContext('FILES', context);
  const cacheName = vm.runInNewContext('CACHE', context);
  return { run, stores, log, files, cacheName };
}
const get = (path, mode = 'no-cors') => ({ request: { method: 'GET', url: ORIGIN + path, mode } });

test('installing saves every app file, fresh from the network, then takes over', async () => {
  const worker = loadWorker();
  await worker.run('install');
  const saved = worker.stores.get(worker.cacheName);
  assert.equal(saved.size, worker.files.length);
  assert.ok(saved.has('/js/main.js') && saved.has('/index.html') && saved.has('/'));
  assert.ok([...saved.values()].every(entry => entry.cacheMode === 'reload'));
  assert.equal(worker.log.skipWaiting, 1);
});

test('a new version removes the old app caches only', async () => {
  const worker = loadWorker({ existingCaches: ['daily-habits-old', 'something-else'] });
  await worker.run('install');
  await worker.run('activate');
  assert.deepEqual([...worker.stores.keys()].sort(), [worker.cacheName, 'something-else'].sort());
  assert.equal(worker.log.claimed, 1);
});

test('offline: app files and pages come from the cache', async () => {
  const worker = loadWorker({ online: false });
  await worker.run('install');
  assert.equal((await worker.run('fetch', get('/js/data/store.js'))).body, 'cached /js/data/store.js');
  assert.equal((await worker.run('fetch', get('/?demo', 'navigate'))).body, 'cached /');
  assert.equal((await worker.run('fetch', get('/some/other/page', 'navigate'))).body, 'cached /index.html');
  assert.deepEqual(worker.log.network, []);
});

test('leaves other sites and saves alone; unknown files go to the network', async () => {
  const worker = loadWorker();
  await worker.run('install');
  assert.equal(await worker.run('fetch', { request: { method: 'GET', url: 'https://elsewhere.example/x.js', mode: 'cors' } }), null);
  assert.equal(await worker.run('fetch', { request: { method: 'POST', url: ORIGIN + '/api', mode: 'cors' } }), null);
  assert.equal((await worker.run('fetch', get('/not-cached.txt'))).body, 'network ' + ORIGIN + '/not-cached.txt');
});
