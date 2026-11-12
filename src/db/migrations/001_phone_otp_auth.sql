-- Phone OTP authentication: one-time codes, sessions, phone normalisation.

-- Phone is now the login identifier; email becomes optional.
-- (UNIQUE still applies; multiple NULLs are allowed.)
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Store phones in E.164 (+256772123456) so logins match. Only rewrites values
-- that are already +<digits> with cosmetic spaces/dashes.
UPDATE users
   SET phone = regexp_replace(phone, '[^0-9+]', '', 'g')
 WHERE phone ~ '^\+[0-9][0-9 ()-]+$'
   AND phone <> regexp_replace(phone, '[^0-9+]', '', 'g');

CREATE TABLE IF NOT EXISTS otp_codes (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  phone VARCHAR(20) NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  request_ip VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_otp_codes_phone_created ON otp_codes(phone, created_at DESC);

CREATE TABLE IF NOT EXISTS user_sessions (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  ip VARCHAR(64),
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);
