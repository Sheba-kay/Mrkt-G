/**
 * Applies pending SQL migrations from src/db/migrations in filename order.
 * Each file runs in its own transaction and is recorded in schema_migrations,
 * so re-running only applies new files.
 *
 *   npm run db:migrate
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import pg from 'pg';
import { getDatabaseConnectionString } from '../src/db/dbServer.ts';

const MIGRATIONS_DIR = path.join(process.cwd(), 'src', 'db', 'migrations');

async function main() {
  const connectionString = getDatabaseConnectionString();
  if (!connectionString) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map(r => r.name));

    const files = fs.readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith('.sql')).sort();
    const pending = files.filter(f => !applied.has(f));
    if (pending.length === 0) {
      console.log('No pending migrations.');
      return;
    }

    for (const file of pending) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`Applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error(`Migration ${file} failed; rolled back:`, err);
        process.exitCode = 1;
        return;
      }
    }
  } finally {
    await client.end();
  }
}

main();
