import pg from 'pg';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const { Pool } = pg;

export interface DbStatusResponse {
  connected: boolean;
  database: string;
  host: string;
  port: number;
  user: string;
  serverVersion?: string;
  currentTime?: string;
  latencyMs?: number;
  tablesCount: number;
  tables: string[];
  recordsCount: Record<string, number>;
  connectionSource: 'DATABASE_URL' | 'PG_* env' | 'custom' | 'unconfigured';
  error?: string;
  message?: string;
}

// Global pool instance (lazy loaded)
let globalPool: pg.Pool | null = null;
let currentConnectionString: string | null = null;

/**
 * TLS settings for a connection string.
 * DATABASE_SSL=true|false overrides. Otherwise TLS is used for hosted providers
 * (Render external URLs, Supabase, Neon) and when the URL asks for it
 * (sslmode=require/verify-*). Render's internal URL (host like "dpg-xxxx-a",
 * no dots) is a private network and needs no TLS.
 */
export function sslFor(url: string): false | { rejectUnauthorized: boolean } {
  const flag = (process.env.DATABASE_SSL || '').toLowerCase();
  if (flag === 'false' || flag === 'off' || flag === 'disable') return false;
  if (flag === 'true' || flag === 'on' || flag === 'require') return { rejectUnauthorized: false };
  if (/sslmode=disable/.test(url)) return false;
  return /render\.com|supabase\.co|neon\.tech|sslmode=(require|verify-ca|verify-full)/.test(url)
    ? { rejectUnauthorized: false }
    : false;
}

export function getDatabaseConnectionString(): string | null {
  if (currentConnectionString) return currentConnectionString;
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.PGHOST && process.env.PGDATABASE) {
    const user = process.env.PGUSER || 'postgres';
    const pass = process.env.PGPASSWORD ? `:${process.env.PGPASSWORD}` : '';
    const host = process.env.PGHOST || 'localhost';
    const port = process.env.PGPORT || '5432';
    const db = process.env.PGDATABASE || 'cattle_marketplace';
    return `postgresql://${user}${pass}@${host}:${port}/${db}`;
  }
  return null;
}

export function setCustomConnectionString(connStr: string) {
  if (globalPool) {
    globalPool.end().catch(() => {});
    globalPool = null;
  }
  currentConnectionString = connStr;
}

export function getPool(customUrl?: string): pg.Pool | null {
  const url = customUrl || getDatabaseConnectionString();
  if (!url) {
    return null;
  }

  if (globalPool && !customUrl) {
    return globalPool;
  }

  try {
    const pool = new Pool({
      connectionString: url,
      ssl: sslFor(url),
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
      max: 10
    });

    if (!customUrl) {
      globalPool = pool;
    }
    return pool;
  } catch (err) {
    console.error('Error creating PostgreSQL pool:', err);
    return null;
  }
}

export async function testConnection(customUrl?: string): Promise<DbStatusResponse> {
  const connUrl = customUrl || getDatabaseConnectionString();
  
  if (!connUrl) {
    return {
      connected: false,
      database: 'cattle_marketplace',
      host: 'localhost',
      port: 5432,
      user: 'postgres',
      tablesCount: 0,
      tables: [],
      recordsCount: {},
      connectionSource: 'unconfigured',
      error: 'DATABASE_URL environment variable is not set. Local connection is ready to be configured.',
      message: 'Provide your local PostgreSQL connection string (e.g. postgresql://postgres:postgres@localhost:5432/cattle_marketplace)'
    };
  }

  const startTime = Date.now();
  let tempClient: pg.Client | null = null;

  try {
    tempClient = new pg.Client({
      connectionString: connUrl,
      ssl: sslFor(connUrl),
      connectionTimeoutMillis: 4000
    });

    await tempClient.connect();
    const latencyMs = Date.now() - startTime;

    // Get DB info
    const versionRes = await tempClient.query(
      'SELECT version() as version, current_database() as db_name, current_user as db_user, NOW() as current_time;'
    );
    const row = versionRes.rows[0] || {};

    // Get table list
    const tablesRes = await tempClient.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name ASC;
    `);

    const tables = tablesRes.rows.map((r: any) => r.table_name as string);

    // Get record counts for existing tables
    const recordsCount: Record<string, number> = {};
    const keyTables = [
      'users',
      'breeds',
      'cattle_listings',
      'district_price_indices',
      'cattle_market_days',
      'historical_price_trends',
      'conversations',
      'messages',
      'escrow_transactions'
    ];

    for (const tbl of keyTables) {
      if (tables.includes(tbl)) {
        try {
          const countRes = await tempClient.query(`SELECT COUNT(*) as count FROM "${tbl}";`);
          recordsCount[tbl] = parseInt(countRes.rows[0]?.count || '0', 10);
        } catch {
          recordsCount[tbl] = 0;
        }
      }
    }

    // Parse host and port from URL
    let host = 'localhost';
    let port = 5432;
    try {
      const parsedUrl = new URL(connUrl);
      host = parsedUrl.hostname || 'localhost';
      port = parseInt(parsedUrl.port || '5432', 10);
    } catch {
      // ignore
    }

    await tempClient.end();

    return {
      connected: true,
      database: row.db_name || 'cattle_marketplace',
      host,
      port,
      user: row.db_user || 'postgres',
      serverVersion: row.version?.split(' ')?.[0] + ' ' + (row.version?.split(' ')?.[1] || ''),
      currentTime: row.current_time ? new Date(row.current_time).toISOString() : new Date().toISOString(),
      latencyMs,
      tablesCount: tables.length,
      tables,
      recordsCount,
      connectionSource: customUrl ? 'custom' : (process.env.DATABASE_URL ? 'DATABASE_URL' : 'PG_* env'),
      message: `Successfully connected to PostgreSQL (${tables.length} tables found in public schema)`
    };
  } catch (err: any) {
    if (tempClient) {
      try { await tempClient.end(); } catch {}
    }

    let host = 'localhost';
    let port = 5432;
    try {
      const parsedUrl = new URL(connUrl);
      host = parsedUrl.hostname || 'localhost';
      port = parseInt(parsedUrl.port || '5432', 10);
    } catch {}

    return {
      connected: false,
      database: 'cattle_marketplace',
      host,
      port,
      user: 'postgres',
      tablesCount: 0,
      tables: [],
      recordsCount: {},
      connectionSource: customUrl ? 'custom' : (process.env.DATABASE_URL ? 'DATABASE_URL' : 'PG_* env'),
      error: err.message || 'Connection failed',
      message: 'Could not connect to PostgreSQL on specified host and port. Ensure postgres service is running.'
    };
  }
}

export async function executeSqlMigration(customUrl?: string): Promise<{ success: boolean; message: string; tablesCreated?: string[]; error?: string }> {
  const connUrl = customUrl || getDatabaseConnectionString();
  if (!connUrl) {
    return { success: false, message: 'Database connection not configured.', error: 'Missing DATABASE_URL' };
  }

  let client: pg.Client | null = null;
  try {
    client = new pg.Client({
      connectionString: connUrl,
      ssl: sslFor(connUrl),
    });
    await client.connect();

    // Read schema.sql
    const schemaPath = path.join(process.cwd(), 'src', 'db', 'schema.sql');
    let sqlContent = '';
    if (fs.existsSync(schemaPath)) {
      sqlContent = fs.readFileSync(schemaPath, 'utf-8');
    } else {
      throw new Error('schema.sql file not found on server.');
    }

    // Execute full DDL script
    await client.query(sqlContent);

    // Verify created tables
    const tablesRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name ASC;
    `);

    const tablesCreated = tablesRes.rows.map((r: any) => r.table_name as string);

    await client.end();
    return {
      success: true,
      message: `Database schema created successfully! (${tablesCreated.length} tables verified in PostgreSQL public schema).`,
      tablesCreated
    };
  } catch (err: any) {
    if (client) {
      try { await client.end(); } catch {}
    }
    return {
      success: false,
      message: 'Failed to apply schema migration to PostgreSQL.',
      error: err.message || String(err)
    };
  }
}

export async function executeSqlSeed(customUrl?: string): Promise<{ success: boolean; message: string; seedSummary?: Record<string, number>; error?: string }> {
  const connUrl = customUrl || getDatabaseConnectionString();
  if (!connUrl) {
    return { success: false, message: 'Database connection not configured.', error: 'Missing DATABASE_URL' };
  }

  let client: pg.Client | null = null;
  try {
    client = new pg.Client({
      connectionString: connUrl,
      ssl: sslFor(connUrl),
    });
    await client.connect();

    // Read seed.sql
    const seedPath = path.join(process.cwd(), 'src', 'db', 'seed.sql');
    let sqlContent = '';
    if (fs.existsSync(seedPath)) {
      sqlContent = fs.readFileSync(seedPath, 'utf-8');
    } else {
      throw new Error('seed.sql file not found on server.');
    }

    // Execute full seed script
    await client.query(sqlContent);

    // Verify row counts
    const seedSummary: Record<string, number> = {};
    const keyTables = ['breeds', 'users', 'district_price_indices', 'historical_price_trends', 'cattle_market_days'];
    for (const tbl of keyTables) {
      try {
        const countRes = await client.query(`SELECT COUNT(*) as count FROM "${tbl}";`);
        seedSummary[tbl] = parseInt(countRes.rows[0]?.count || '0', 10);
      } catch {
        seedSummary[tbl] = 0;
      }
    }

    await client.end();
    return {
      success: true,
      message: 'Seed dataset inserted successfully into PostgreSQL tables!',
      seedSummary
    };
  } catch (err: any) {
    if (client) {
      try { await client.end(); } catch {}
    }
    return {
      success: false,
      message: 'Failed to populate seed data into PostgreSQL.',
      error: err.message || String(err)
    };
  }
}
