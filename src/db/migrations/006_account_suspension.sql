-- Admins can suspend accounts: suspended users can't sign in, their sessions
-- are ended, and their listings are hidden from the marketplace.
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_reason VARCHAR(500);
CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC);
