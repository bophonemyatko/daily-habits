/* Keeps service-worker.js in step with the app's files: the list of files to cache for offline use,
   and a version that changes whenever any of them changes (so phones pick up the new version).
   Run after changing any app file:   npm run precache
   tests/offline.test.js fails (and so does a commit) if you forget. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));
const SW = join(root, 'service-worker.js');
const START = '// FILES-START (written by tools/precache.js)';
const END = '// FILES-END';

/** Every file the app needs, as paths relative to the app folder. */
export function appFiles() {
  const files = ['index.html', 'manifest.webmanifest'];
  const walk = (dir, keep) => {
    for (const name of readdirSync(join(root, dir)).sort()) {
      const path = join(dir, name);
      if (statSync(join(root, path)).isDirectory()) walk(path, keep);
      else if (keep(name)) files.push(path.split(sep).join('/'));
    }
  };
  walk('icons', name => name.endsWith('.png'));
  walk('css', name => name.endsWith('.css'));
  walk('js', name => name.endsWith('.js'));
  return files;
}

/** The block of service-worker.js between the markers, as it should be now. */
export function expectedBlock() {
  const files = appFiles();
  const hash = createHash('sha256');
  files.forEach(file => hash.update(file + '\0').update(readFileSync(join(root, file))));
  const version = hash.digest('hex').slice(0, 12);
  return `${START}\nconst VERSION = '${version}';\nconst FILES = [\n  './',\n${files.map(file => `  '${file}'`).join(',\n')}\n];\n${END}`;
}

export function currentBlock() {
  const text = readFileSync(SW, 'utf8');
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start < 0 || end < 0) throw new Error('service-worker.js is missing its FILES markers');
  return text.slice(start, end + END.length);
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '') {
  const text = readFileSync(SW, 'utf8');
  const updated = text.replace(currentBlock(), expectedBlock());
  if (updated === text) console.log('service-worker.js is already up to date.');
  else {
    writeFileSync(SW, updated);
    console.log('service-worker.js updated: ' + appFiles().length + ' files.');
  }
}
