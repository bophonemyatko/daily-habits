/* A small in-memory stand-in for the Claude database (window.claude.use('db')), enough for the store tests.
   It records every call so tests can check the Claude adapter makes the same calls the app always made. */
export function fakeClaudeDb() {
  const data = { habits: {}, days: {}, outings: {}, settings: {} };
  const calls = [];
  const listeners = [];
  const clone = value => JSON.parse(JSON.stringify(value));
  const snapshotOf = docs => ({ docs: docs.map(([id, value]) => ({ id, data: () => clone(value) })), metadata: { fromCache: false } });
  const notify = () => setTimeout(() => listeners.forEach(listener => listener()), 0);
  const query = (name, steps = []) => ({
    where: (field, op, value) => query(name, [...steps, ['where', field, op, value]]),
    orderBy: (field, direction) => query(name, [...steps, ['orderBy', field, direction]]),
    limit: count => query(name, [...steps, ['limit', count]]),
    run() {
      let docs = Object.entries(data[name]);
      for (const [kind, a, b, c] of steps) {
        if (kind === 'where' && b === '<') docs = docs.filter(([, value]) => value[a] < c);
        if (kind === 'orderBy') docs.sort((x, y) => (x[1][a] < y[1][a] ? -1 : 1) * (b === 'desc' ? -1 : 1));
        if (kind === 'limit') docs = docs.slice(0, a);
      }
      return snapshotOf(docs);
    },
    async get() {
      calls.push(['get', name, steps]);
      return this.run();
    },
    onSnapshot(onData) {
      calls.push(['onSnapshot', name, steps]);
      const send = () => onData(this.run());
      listeners.push(send);
      setTimeout(send, 0);
    }
  });
  return {
    data,
    calls,
    collection: name => query(name),
    doc(path) {
      const [name, id] = path.split('/');
      return {
        async get() {
          calls.push(['get', path]);
          return { exists: id in data[name], data: () => clone(data[name][id]) };
        },
        async set(value) {
          calls.push(['set', path, clone(value)]);
          data[name][id] = clone(value);
          notify();
        },
        async update(fields) {
          calls.push(['update', path, clone(fields)]);
          if (!(id in data[name])) throw Object.assign(new Error('No document to update'), { code: 'invalid_argument' });
          for (const field in fields) data[name][id][field] = { ...(data[name][id][field] || {}), ...clone(fields[field]) };
          notify();
        },
        async delete() {
          calls.push(['delete', path]);
          delete data[name][id];
          notify();
        }
      };
    }
  };
}
