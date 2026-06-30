// Reseta o PROGRESSO de todos os cards (interval/ease/reps/lapses/seen/due)
// como se nunca tivessem sido estudados. Mantém o conteúdo (frente/verso/exemplo/baralho).
// Faz backup antes: arquivo local + chave curva_cards_v1_bak no banco.
import { neon } from '@neondatabase/serverless';
import { writeFile } from 'node:fs/promises';

const sql = neon(process.env.DATABASE_URL);
const KEY = 'curva_cards_v1';

const rows = await sql`SELECT value FROM kv WHERE key = ${KEY}`;
if (!rows.length) { console.log('Nada para resetar.'); process.exit(0); }

const raw = rows[0].value;
const cards = JSON.parse(raw);

// estado novo, igual ao freshState() do app
const dayStart = (d => (d.setHours(0,0,0,0), d.getTime()))(new Date());
const fresh = () => ({ interval:0, ease:2.5, reps:0, lapses:0, seen:false, due: dayStart });

let dirsReset = 0;
for (const c of cards) {
  for (const dir of Object.keys(c.dirs || {})) { c.dirs[dir] = fresh(); dirsReset++; }
}

// backup local + no banco
const stamp = String(dayStart);
await writeFile(`scripts/backup-cards-${stamp}.json`, raw);
await sql`INSERT INTO kv (key,value,updated_at) VALUES (${'curva_cards_v1_bak'}, ${raw}, now())
  ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`;

// grava os cards resetados
const out = JSON.stringify(cards);
await sql`UPDATE kv SET value = ${out}, updated_at = now() WHERE key = ${KEY}`;

console.log(`OK: ${cards.length} cards, ${dirsReset} direções resetadas para "novo".`);
console.log(`Backup: scripts/backup-cards-${stamp}.json + chave curva_cards_v1_bak no banco.`);
