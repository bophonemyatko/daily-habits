/* Serves the app on this Mac only, to try the offline version: http://localhost:8080
   Run: npm start   (stop with Ctrl+C). Only the app's own files are served: never backups/, other/,
   tools/, tests/ or hidden files. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json'
};
const ALLOWED = /^(index\.html|manifest\.webmanifest|service-worker\.js|icons\/[\w.-]+\.png|css\/[\w.-]+\.css|js\/[\w./-]+\.js)$/;

createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).slice(1) || 'index.html';
  path = normalize(path).split('\\').join('/');
  if (!ALLOWED.test(path) || path.split('/').some(part => part.startsWith('.'))) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(join(root, path));
    response.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Daily Habits: http://localhost:${port}  (Ctrl+C to stop)`));
