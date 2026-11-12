import type pg from 'pg';
import type express from 'express';
import { getPool } from '../db/dbServer.ts';

export class DbUnavailableError extends Error {
  constructor() {
    super('Database is not configured.');
  }
}

export function pool(): pg.Pool {
  const p = getPool();
  if (!p) throw new DbUnavailableError();
  return p;
}

/** Run `fn` inside a transaction; rolls back on any thrown error. */
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Postgres returns NUMERIC and BIGINT as strings; convert them back to numbers.
export const toNum = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
export const toOptNum = (v: unknown): number | undefined => (v === null || v === undefined ? undefined : Number(v));
export const toOptStr = (v: unknown): string | undefined => (v === null || v === undefined ? undefined : String(v));
export const toIso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());
export const toOptIso = (v: unknown): string | undefined => (v === null || v === undefined ? undefined : toIso(v));

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Translate DB / infrastructure errors into HTTP responses. */
export function handleDbError(res: express.Response, err: any, action: string) {
  if (err instanceof DbUnavailableError) {
    return res.status(503).json({ error: 'Database is not configured.' });
  }
  switch (err?.code) {
    case '23503': return res.status(400).json({ error: 'A referenced record (user or listing) does not exist.' });
    case '23505': return res.status(409).json({ error: 'A record with this id already exists.' });
    case '23514':
    case '22P02': return res.status(400).json({ error: 'Invalid data.' });
    case 'ECONNREFUSED':
    case '28P01': return res.status(503).json({ error: 'Database is unavailable.' });
  }
  console.error(`API: failed to ${action}:`, err);
  return res.status(500).json({ error: `Failed to ${action}.` });
}
