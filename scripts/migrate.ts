/**
 * Brings the database schema up to date. Safe to run on every deploy.
 *
 * - Empty database: applies src/db/schema.sql (the complete current schema) and
 *   records every migration as applied. No demo data is inserted.
 * - Existing database: applies pending files from src/db/migrations in filename
 *   order, each in its own transaction, recorded in schema_migrations.
 *
 *   npm run db:migrate              (development, via tsx)
 *   node dist/migrate.cjs           (production build)
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import pg from 'pg';
import { getDatabaseConnectionString, sslFor } from '../src/db/dbServer.ts';

const DB_DIR = path.join(process.cwd(), 'src', 'db');
const MIGRATIONS_DIR = path.join(DB_DIR, 'migrations');
const LOCK_ID = 727_401; // arbitrary constant: one migrator at a time

async function main() {
  const connectionString = getDatabaseConnectionString();
  if (!connectionString) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const client = new pg.Client({ connectionString, ssl: sslFor(connectionString), connectionTimeoutMillis: 15_000 });
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const files = fs.readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith('.sql')).sort();

    const { rows: usersTable } = await client.query(`SELECT to_regclass('public.users') AS t`);
    if (!usersTable[0].t) {
      console.log('Empty database: creating the schema from schema.sql ...');
      const schema = fs.readFileSync(path.join(DB_DIR, 'schema.sql'), 'utf-8');
      await client.query('BEGIN');
      try {
        await client.query(schema);
        for (const f of files) {
          await client.query('INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING', [f]);
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      }
      console.log(`Schema created; ${files.length} migrations marked as applied.`);
      return;
    }

    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map(r => r.name));
    const pending = files.filter(f => !applied.has(f));
    if (pending.length === 0) {
      console.log('Database schema is up to date.');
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
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    await client.end();
  }
}

main().catch(err => {
  console.error('Migration failed:', err?.message || err);
  process.exit(1);
});
