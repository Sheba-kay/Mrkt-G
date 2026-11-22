-- Seller verification protocol, Levels 1–2.
--   Level 0: account only
--   Level 1: contact verified  (email via sign-in code + phone confirmed)
--   Level 2: ID verified       (Level 1 + National ID, selfie and mobile-money name reviewed by an admin)
-- verification_status stays for compatibility: 'verified' = Level 2,
-- 'pending' = an ID submission is awaiting review.

ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_level SMALLINT NOT NULL DEFAULT 0
  CHECK (verification_level BETWEEN 0 AND 2);

-- Existing data: keep earned levels.
UPDATE users SET verification_level = CASE
    WHEN verification_status = 'verified' AND verified_id AND verified_phone AND verified_email THEN 2
    WHEN verified_phone AND verified_email THEN 1
    ELSE 0 END;
-- "Verified" without full evidence is no longer valid.
UPDATE users SET verification_status = 'unverified' WHERE verification_status = 'verified' AND verification_level < 2;

DO $$ BEGIN
  CREATE TYPE verification_request_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- One row per ID submission. The full NIN is never stored: only its last 4
-- characters (shown to reviewers) and a keyed hash (to spot one ID used on
-- several accounts).
CREATE TABLE IF NOT EXISTS verification_requests (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status verification_request_status NOT NULL DEFAULT 'pending',
  full_name_on_id VARCHAR(150) NOT NULL,
  nin_last4 VARCHAR(4) NOT NULL,
  nin_hash VARCHAR(64) NOT NULL,
  mobile_money_number VARCHAR(20) NOT NULL,
  mobile_money_name VARCHAR(150),          -- name the reviewer saw on the test transfer
  checklist JSONB,                         -- reviewer's confirmations
  rejection_reason VARCHAR(500),
  reviewed_by VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  documents_purged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_verification_requests_status ON verification_requests(status, created_at);
CREATE INDEX IF NOT EXISTS idx_verification_requests_user ON verification_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_requests_nin ON verification_requests(nin_hash);
-- At most one open submission per user.
CREATE UNIQUE INDEX IF NOT EXISTS uq_verification_requests_pending ON verification_requests(user_id) WHERE status = 'pending';

-- ID images. Private: only served to admins, never via /api/photos.
CREATE TABLE IF NOT EXISTS verification_documents (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  request_id VARCHAR(64) NOT NULL REFERENCES verification_requests(id) ON DELETE CASCADE,
  kind VARCHAR(20) NOT NULL CHECK (kind IN ('id_front', 'id_back', 'selfie')),
  content_type VARCHAR(50) NOT NULL,
  data BYTEA NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (request_id, kind)
);

-- Audit trail: who did what to whose verification, and why.
CREATE TABLE IF NOT EXISTS verification_events (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  request_id VARCHAR(64) REFERENCES verification_requests(id) ON DELETE SET NULL,
  action VARCHAR(40) NOT NULL,
  note VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_verification_events_user ON verification_events(user_id, created_at DESC);
