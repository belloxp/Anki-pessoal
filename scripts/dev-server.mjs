// Local dev server that mirrors the Vercel setup: static files + /api/kv on Neon.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { neon } from '@neondatabase/serverless';

const ROOT = join(process.cwd(), 'public');
const PORT = process.env.PORT || 4321;
const sql = neon(process.env.DATABASE_URL);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

function body(req) {
  return new Promise((res) => {
    let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => res(d));
  });
}

const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  try {
    if (u.pathname === '/api/kv') {
      res.setHeader('Cache-Control', 'no-store');
      if (req.method === 'GET') {
        const rows = await sql`SELECT value FROM kv WHERE key = ${u.searchParams.get('key')}`;
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ value: rows.length ? rows[0].value : null }));
      }
      if (req.method === 'POST') {
        const { key, value } = JSON.parse((await body(req)) || '{}');
        await sql`INSERT INTO kv (key,value,updated_at) VALUES (${key},${value},now())
          ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`;
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ ok: true }));
      }
    }
    let p = u.pathname === '/' ? '/index.html' : u.pathname;
    const file = join(ROOT, normalize(p).replace(/^(\.\.[/\\])+/, ''));
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch (e) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found: ' + e.message);
  }
});

server.listen(PORT, () => console.log('dev server on http://localhost:' + PORT));
