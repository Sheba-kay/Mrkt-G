import type express from 'express';
import { pool } from './db.ts';

/**
 * Fixed-window rate limiter.
 *
 * Counters live in PostgreSQL (table `rate_limits`) so limits hold across every
 * server instance — no Redis needed. If the database can't be reached, the
 * limiter falls back to per-process memory so requests are still limited.
 *
 * RATE_LIMIT_STORE=memory forces the in-memory store (single instance only).
 */

interface LimitOptions {
  /** Distinguishes limiters that share client keys (e.g. 'otp-request', 'ai'). */
  name: string;
  windowMs: number;
  max: number;
  key?: (req: express.Request) => string;
  message?: string;
}

const useMemoryOnly = () => (process.env.RATE_LIMIT_STORE || '').toLowerCase() === 'memory';

// ------------------------------------------------------------------------------
// Stores
// ------------------------------------------------------------------------------

const memoryHits = new Map<string, { count: number; resetAt: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [k, entry] of memoryHits) if (entry.resetAt <= now) memoryHits.delete(k);
}, 60_000).unref();

function hitMemory(key: string, windowStart: number, windowMs: number): number {
  const resetAt = windowStart + windowMs;
  let entry = memoryHits.get(key);
  if (!entry || entry.resetAt !== resetAt) {
    entry = { count: 0, resetAt };
    memoryHits.set(key, entry);
  }
  return ++entry.count;
}

async function hitPostgres(key: string, windowStart: number, windowMs: number): Promise<number> {
  const { rows } = await pool().query(
    `INSERT INTO rate_limits (key, window_start, expires_at, hits)
     VALUES ($1, to_timestamp($2::double precision / 1000), to_timestamp($3::double precision / 1000), 1)
     ON CONFLICT (key) DO UPDATE
       SET hits = CASE WHEN rate_limits.window_start = EXCLUDED.window_start THEN rate_limits.hits + 1 ELSE 1 END,
           window_start = EXCLUDED.window_start,
           expires_at = EXCLUDED.expires_at
     RETURNING hits`,
    [key, windowStart, windowStart + windowMs]
  );
  return Number(rows[0].hits);
}

let warnedFallback = false;

async function hit(key: string, windowStart: number, windowMs: number): Promise<number> {
  if (useMemoryOnly()) return hitMemory(key, windowStart, windowMs);
  try {
    return await hitPostgres(key, windowStart, windowMs);
  } catch (err) {
    if (!warnedFallback) {
      console.warn('Rate limiter: database unavailable, using in-memory counters.', (err as Error).message);
      warnedFallback = true;
    }
    return hitMemory(key, windowStart, windowMs);
  }
}

/** Housekeeping: drop expired windows. */
export async function purgeExpiredRateLimits(): Promise<void> {
  if (useMemoryOnly()) return;
  await pool().query('DELETE FROM rate_limits WHERE expires_at < CURRENT_TIMESTAMP');
}

// ------------------------------------------------------------------------------
// Middleware
// ------------------------------------------------------------------------------

export function rateLimit({
  name,
  windowMs,
  max,
  key = req => req.ip || req.socket.remoteAddress || 'unknown',
  message = 'Too many requests. Please try again shortly.'
}: LimitOptions): express.RequestHandler {
  return (req, res, next) => {
    const now = Date.now();
    const windowStart = Math.floor(now / windowMs) * windowMs;
    hit(`${name}:${key(req)}`.slice(0, 200), windowStart, windowMs)
      .then(count => {
        if (count > max) {
          const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
          res.setHeader('Retry-After', retryAfter);
          return res.status(429).json({ error: message, retryAfterSeconds: retryAfter });
        }
        next();
      })
      .catch(next);
  };
}
