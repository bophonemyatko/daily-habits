/* The offline app's files: the service worker's file list is current, every import resolves to a
   cached file, and the manifest's icons exist. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { appFiles, currentBlock, expectedBlock, root } from '../tools/precache.js';

test('service-worker.js lists every app file at the current version (run: npm run precache)', () => {
  assert.equal(currentBlock(), expectedBlock());
});

test('every import in js/ points at a file the offline cache has', () => {
  const files = new Set(appFiles());
  for (const file of appFiles().filter(path => path.endsWith('.js'))) {
    const source = readFileSync(join(root, file), 'utf8');
    for (const match of source.matchAll(/(?:from\s+|import\()\s*'(\.[^']+)'/g)) {
      const target = normalize(join(dirname(file), match[1])).split('\\').join('/');
      assert.ok(files.has(target), `${file} imports ${match[1]}, which is not in the cache list`);
    }
  }
});

test('index.html links the manifest, and every file it loads is cached', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const files = new Set(appFiles());
  for (const match of html.matchAll(/(?:href|src)="([^":#]+)"/g)) assert.ok(files.has(match[1]), match[1]);
  assert.match(html, /rel="manifest" href="manifest.webmanifest"/);
});

test('manifest icons exist', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.ok(existsSync(join(root, icon.src)), icon.src);
});
