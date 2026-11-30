import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAutoSubmitRoutes } from './services/auto_submit/index.js';

try { process.loadEnvFile(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const root = fileURLToPath(new URL('./public', import.meta.url));
const sources = fileURLToPath(new URL('./src', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const port = Number(process.env.PORT ?? 3000);
const autoSubmitRoutes = createAutoSubmitRoutes();

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (await autoSubmitRoutes(request, response, url)) return;
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    const isSource = pathname.startsWith('/src/');
    const directory = isSource ? sources : root;
    const asset = isSource ? pathname.slice(4) : pathname === '/' ? '/index.html' : pathname;
    const filename = resolve(directory, '.' + asset);
    const type = types[extname(filename)];
    if (!filename.startsWith(directory + sep) || !type || (isSource && extname(filename) !== '.js') ||
        !(await stat(filename)).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': type + '; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(filename).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '0.0.0.0', () => console.log('RTI-Vaani is listening on http://localhost:' + port));
