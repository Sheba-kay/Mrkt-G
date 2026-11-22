import crypto from 'crypto';
import type { User, UserRole } from '../types.ts';
import { pool, withTransaction } from './db.ts';
import { mapUser } from './listingsRepo.ts';
import { storeDataUrlPhotos } from './photoStore.ts';
import { handleProfileChangeForVerification } from './verificationCore.ts';

// ==============================================================================
// Configuration
// ==============================================================================

export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_PER_EMAIL_PER_HOUR = 5;
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

let devSecret: string | null = null;

/** Secret used to HMAC OTP codes. Required in production. */
function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET must be set (at least 32 characters) in production.');
  }
  if (!devSecret) {
    devSecret = crypto.randomBytes(32).toString('hex');
    console.warn('AUTH_SECRET not set: using a random per-process secret (pending OTP codes reset on restart).');
  }
  return devSecret;
}

const hashOtp = (email: string, code: string) =>
  crypto.createHmac('sha256', authSecret()).update(`${email}:${code}`).digest('hex');

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

// ==============================================================================
// OTP codes
// ==============================================================================

export class OtpThrottledError extends Error {
  constructor(message: string, public retryAfterSeconds: number) {
    super(message);
  }
}

/**
 * Issue a fresh 6-digit code for `email`, invalidating any earlier unused code.
 * Enforces a resend cooldown and an hourly cap per email number.
 */
export async function issueOtp(email: string, requestIp: string | undefined): Promise<{ code: string; id: string }> {
  return withTransaction(async client => {
    // Serialise concurrent requests for the same email.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`otp:${email}`]);

    const recent = await client.query(
      `SELECT
         COUNT(*) FILTER (WHERE created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour') AS last_hour,
         MAX(created_at) AS last_sent
       FROM otp_codes WHERE email = $1`,
      [email]
    );
    const lastHour = Number(recent.rows[0].last_hour);
    const lastSent: Date | null = recent.rows[0].last_sent;

    if (lastSent) {
      const elapsed = (Date.now() - new Date(lastSent).getTime()) / 1000;
      if (elapsed < OTP_RESEND_COOLDOWN_SECONDS) {
        const wait = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - elapsed);
        throw new OtpThrottledError(`Please wait ${wait}s before requesting another code.`, wait);
      }
    }
    if (lastHour >= OTP_MAX_PER_EMAIL_PER_HOUR) {
      throw new OtpThrottledError('Too many codes requested for this email address. Try again in an hour.', 3600);
    }

    await client.query(
      'UPDATE otp_codes SET consumed_at = CURRENT_TIMESTAMP WHERE email = $1 AND consumed_at IS NULL',
      [email]
    );

    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const { rows } = await client.query(
      `INSERT INTO otp_codes (email, code_hash, expires_at, request_ip)
       VALUES ($1, $2, CURRENT_TIMESTAMP + make_interval(secs => $3), $4)
       RETURNING id`,
      [email, hashOtp(email, code), OTP_TTL_SECONDS, requestIp ?? null]
    );
    return { code, id: rows[0].id };
  });
}

/** Remove a code that could not be delivered, so it doesn't count against the user. */
export async function discardOtp(id: string): Promise<void> {
  await pool().query('DELETE FROM otp_codes WHERE id = $1', [id]);
}

export type OtpCheck =
  | { ok: true; otpId: string }
  | { ok: false; reason: 'missing' | 'locked' | 'mismatch'; attemptsRemaining?: number };

/**
 * Check `code` against the latest live code for `email`. A wrong guess uses up
 * an attempt; a correct code is NOT consumed here (see consumeOtp), so the
 * client can complete sign-up details and resubmit it.
 */
export async function checkOtp(email: string, code: string): Promise<OtpCheck> {
  return withTransaction(async client => {
    const { rows } = await client.query(
      `SELECT id, code_hash, attempts FROM otp_codes
        WHERE email = $1 AND consumed_at IS NULL AND expires_at > CURRENT_TIMESTAMP
        ORDER BY created_at DESC LIMIT 1
        FOR UPDATE`,
      [email]
    );
    const otp = rows[0];
    if (!otp) return { ok: false, reason: 'missing' };

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      await client.query('UPDATE otp_codes SET consumed_at = CURRENT_TIMESTAMP WHERE id = $1', [otp.id]);
      return { ok: false, reason: 'locked' };
    }

    if (!safeEqualHex(otp.code_hash, hashOtp(email, code))) {
      const attempts = otp.attempts + 1;
      await client.query(
        `UPDATE otp_codes SET attempts = $2::int,
                consumed_at = CASE WHEN $2::int >= $3::int THEN CURRENT_TIMESTAMP ELSE consumed_at END
          WHERE id = $1`,
        [otp.id, attempts, OTP_MAX_ATTEMPTS]
      );
      return attempts >= OTP_MAX_ATTEMPTS
        ? { ok: false, reason: 'locked' }
        : { ok: false, reason: 'mismatch', attemptsRemaining: OTP_MAX_ATTEMPTS - attempts };
    }
    return { ok: true, otpId: otp.id };
  });
}

/** Mark a code as used. Returns false if it was already used (e.g. a double submit). */
export async function consumeOtp(otpId: string): Promise<boolean> {
  const res = await pool().query(
    'UPDATE otp_codes SET consumed_at = CURRENT_TIMESTAMP WHERE id = $1 AND consumed_at IS NULL',
    [otpId]
  );
  return (res.rowCount ?? 0) > 0;
}

// ==============================================================================
// Users
// ==============================================================================

export async function findUserByEmail(email: string): Promise<User | null> {
  const { rows } = await pool().query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function markEmailVerified(userId: string): Promise<User> {
  const { rows } = await pool().query(
    'UPDATE users SET verified_email = TRUE WHERE id = $1 RETURNING *',
    [userId]
  );
  return mapUser(rows[0]);
}

export interface SignupProfile {
  name: string;
  /** Contact number (E.164). Not verified. */
  phone: string;
  district: string;
  role: Extract<UserRole, 'buyer' | 'seller'>;
}

export async function createUser(email: string, profile: SignupProfile): Promise<User> {
  const { rows } = await pool().query(
    `INSERT INTO users (email, phone, name, district, location, role, verified_email)
     VALUES ($1, $2, $3, $4, $4, $5, TRUE)
     RETURNING *`,
    [email, profile.phone, profile.name, profile.district, profile.role]
  );
  return mapUser(rows[0]);
}

export interface ProfileUpdate {
  name?: string;
  phone?: string;
  district?: string;
  farmName?: string | null;
  bio?: string | null;
  /** data: URL to upload, or null to remove the photo. */
  avatar?: string | null;
}

export async function updateProfile(userId: string, update: ProfileUpdate): Promise<User | null> {
  return withTransaction(async client => {
    const { rows: beforeRows } = await client.query(
      'SELECT name, phone, verified_id, verified_phone FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    if (!beforeRows[0]) return null;
    const sets: string[] = [];
    const values: unknown[] = [];
    const set = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };
    if (update.name !== undefined) set('name', update.name);
    if (update.phone !== undefined) set('phone', update.phone);
    if (update.district !== undefined) {
      set('district', update.district);
      set('location', update.district);
    }
    if (update.farmName !== undefined) set('farm_name', update.farmName);
    if (update.bio !== undefined) set('bio', update.bio);
    if (update.avatar !== undefined) {
      const [url] = update.avatar ? await storeDataUrlPhotos(client, [update.avatar], userId) : [null];
      set('avatar_url', url);
    }
    if (sets.length === 0) {
      const { rows } = await client.query('SELECT * FROM users WHERE id = $1', [userId]);
      return rows[0] ? mapUser(rows[0]) : null;
    }
    values.push(userId);
    const { rows } = await client.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (!rows[0]) return null;
    await handleProfileChangeForVerification(client, userId, beforeRows[0], rows[0]);
    const { rows: after } = await client.query('SELECT * FROM users WHERE id = $1', [userId]);
    return mapUser(after[0]);
  });
}

export async function upgradeToSeller(userId: string): Promise<User | null> {
  const { rows } = await pool().query(
    `UPDATE users SET role = 'seller' WHERE id = $1 AND role = 'buyer' RETURNING *`,
    [userId]
  );
  if (rows[0]) return mapUser(rows[0]);
  const current = await pool().query('SELECT * FROM users WHERE id = $1', [userId]);
  return current.rows[0] ? mapUser(current.rows[0]) : null;
}

// ==============================================================================
// Sessions
// ==============================================================================

export async function createSession(userId: string, userAgent: string | undefined, ip: string | undefined): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  await pool().query(
    `INSERT INTO user_sessions (user_id, token_hash, user_agent, ip, expires_at)
     VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + make_interval(secs => $5))`,
    [userId, hashToken(token), userAgent?.slice(0, 500) ?? null, ip ?? null, SESSION_TTL_SECONDS]
  );
  return token;
}

export async function getSessionUser(token: string): Promise<User | null> {
  // Refresh last_seen_at at most every 5 minutes to avoid a write per request.
  const { rows } = await pool().query(
    `WITH s AS (
       SELECT id, user_id, last_seen_at FROM user_sessions
        WHERE token_hash = $1 AND expires_at > CURRENT_TIMESTAMP
     ), touch AS (
       UPDATE user_sessions SET last_seen_at = CURRENT_TIMESTAMP
        WHERE id IN (SELECT id FROM s WHERE last_seen_at < CURRENT_TIMESTAMP - INTERVAL '5 minutes')
     )
     SELECT u.* FROM s JOIN users u ON u.id = s.user_id WHERE u.suspended_at IS NULL`,
    [hashToken(token)]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function deleteSession(token: string): Promise<void> {
  await pool().query('DELETE FROM user_sessions WHERE token_hash = $1', [hashToken(token)]);
}

/** Housekeeping: drop expired sessions and old OTP rows. */
export async function purgeExpiredAuthRows(): Promise<void> {
  await pool().query('DELETE FROM user_sessions WHERE expires_at < CURRENT_TIMESTAMP');
  await pool().query(`DELETE FROM otp_codes WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '1 day'`);
}
