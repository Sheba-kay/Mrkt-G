-- Switch sign-in from SMS codes to email codes.

-- Email is the login identifier now. Store it lower-cased so logins match.
ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_email BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE users SET email = lower(trim(email)) WHERE email IS NOT NULL AND email <> lower(trim(email));
UPDATE users SET email = NULL WHERE email = '';

-- Phone stays a contact number but is no longer verified, so it must not be
-- unique: otherwise anyone could block a number by registering it first.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_phone_key;
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);

-- One-time codes are keyed by email instead of phone. Old phone codes are useless.
DELETE FROM otp_codes;
DROP INDEX IF EXISTS idx_otp_codes_phone_created;
ALTER TABLE otp_codes RENAME COLUMN phone TO email;
ALTER TABLE otp_codes ALTER COLUMN email TYPE VARCHAR(254);
CREATE INDEX IF NOT EXISTS idx_otp_codes_email_created ON otp_codes(email, created_at DESC);
