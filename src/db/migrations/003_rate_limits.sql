-- Shared rate-limit counters (fixed windows), so limits hold across all
-- server instances without Redis. Rows are purged once their window expires.
CREATE TABLE IF NOT EXISTS rate_limits (
  key VARCHAR(200) PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at);

-- One conversation per buyer and listing (the app already enforces this).
CREATE UNIQUE INDEX IF NOT EXISTS uq_conversations_buyer_cattle ON conversations(buyer_id, cattle_id);
-- Inbox queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages(conversation_id, created_at);
