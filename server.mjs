// Production server (Railway): serves the static PWA + the /api/kv data API.
// Reads DATABASE_URL and PORT from the environment — no secrets in source.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), 'public');
const PORT = process.env.PORT || 8080;
const sql = neon(process.env.DATABASE_URL);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

function readBody(req) {
  return new Promise((res) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => res(d)); });
}

const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  try {
    if (u.pathname === '/api/kv') {
      res.setHeader('Cache-Control', 'no-store');
      if (req.method === 'GET') {
        const key = u.searchParams.get('key');
        if (!key) { res.writeHead(400); return res.end('{"error":"missing key"}'); }
        const rows = await sql`SELECT value FROM kv WHERE key = ${key}`;
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ value: rows.length ? rows[0].value : null }));
      }
      if (req.method === 'POST') {
        const { key, value } = JSON.parse((await readBody(req)) || '{}');
        if (!key || typeof value !== 'string') { res.writeHead(400); return res.end('{"error":"bad body"}'); }
        await sql`INSERT INTO kv (key,value,updated_at) VALUES (${key},${value},now())
          ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`;
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end('{"ok":true}');
      }
      res.writeHead(405); return res.end('{"error":"method not allowed"}');
    }

    // static files (path-traversal safe)
    const safe = normalize(u.pathname).replace(/^(\.\.[/\\])+/, '');
    const p = safe === '/' ? '/index.html' : safe;
    const file = join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
    const data = await readFile(file);
    const headers = { 'content-type': TYPES[extname(file)] || 'application/octet-stream' };
    if (file.endsWith('sw.js')) headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    res.writeHead(200, headers);
    res.end(data);
  } catch (e) {
    if (e.code === 'ENOENT') { res.writeHead(404); return res.end('not found'); }
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: String(e?.message || e) }));
  }
});

server.listen(PORT, () => console.log('Curva server listening on :' + PORT));
