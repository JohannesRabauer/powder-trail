// Tiny static server for local play: http://localhost:4175/powder-trail/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const port = Number(process.env.PORT) || 4175;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const helper = { '/bots.mjs': '../tests/bots.mjs', '/freeze.js': './freeze.js', '/audit.js': './audit.js' }[path];
  if (helper) { // lets a bot or a frozen clock play the real page, see README
    const code = await readFile(new URL(helper, import.meta.url), 'utf8');
    res.writeHead(200, { 'Content-Type': types['.js'], 'Cache-Control': 'no-store' }).end(code.replace('../public/', '/powder-trail/'));
    return;
  }
  if (!path.startsWith('/powder-trail/')) {
    res.writeHead(302, { Location: '/powder-trail/' }).end();
    return;
  }
  const file = normalize(join(root, path.slice('/powder-trail/'.length) || 'index.html'));
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, () => console.log(`http://localhost:${port}/powder-trail/`));
