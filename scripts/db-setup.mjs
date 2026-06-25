import { neon } from '@neondatabase/serverless';
const sql = neon(process.env.DATABASE_URL);
await sql`CREATE TABLE IF NOT EXISTS kv (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
)`;
const v = await sql`SELECT version()`;
const rows = await sql`SELECT key, length(value) AS bytes, updated_at FROM kv ORDER BY key`;
console.log('OK:', v[0].version.split(',')[0]);
console.log('rows:', rows);
