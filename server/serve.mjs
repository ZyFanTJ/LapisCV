import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAiMiddleware } from './ai.mjs';
import { createWorkspaceMiddleware } from './workspace.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const ai = createAiMiddleware();
const workspace = createWorkspaceMiddleware();
const port = Number(process.env.PORT || 5173);
const server = createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) { await workspace(req, res, () => ai(req, res)); return; }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400); res.end(); return; }
  const filename = resolve(root, `.${path === '/' ? '/index.html' : path}`);
  if (!filename.startsWith(resolve(root) + sep)) { res.writeHead(403); res.end(); return; }
  try {
    const data = await readFile(filename);
    res.writeHead(200, { 'Content-Type': types[extname(filename)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404); res.end('Not found. Build with npm run build first.'); }
});
server.listen(port, '127.0.0.1', () => console.log(`LapisCV: http://127.0.0.1:${port}/`));
