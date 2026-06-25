import { neon } from '@neondatabase/serverless';

// Simple key/value store backed by Neon Postgres.
// GET  /api/kv?key=...        -> { value: string | null }
// POST /api/kv  { key, value } -> { ok: true }
// The DB connection string lives only on the server (env DATABASE_URL); it is
// never shipped to the browser.

// Connection string comes from the DATABASE_URL environment variable, set in
// Vercel → Project → Settings → Environment Variables. It stays SERVER-SIDE and
// is never sent to the browser.
const sql = neon(process.env.DATABASE_URL);

async function readBody(req) {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const key = req.query?.key || new URL(req.url, 'http://x').searchParams.get('key');
      if (!key) return res.status(400).json({ error: 'missing key' });
      const rows = await sql`SELECT value FROM kv WHERE key = ${key}`;
      return res.status(200).json({ value: rows.length ? rows[0].value : null });
    }

    if (req.method === 'POST') {
      const { key, value } = await readBody(req);
      if (!key || typeof value !== 'string') {
        return res.status(400).json({ error: 'key and string value required' });
      }
      await sql`
        INSERT INTO kv (key, value, updated_at) VALUES (${key}, ${value}, now())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
