-- Reviews are tied to the completed deal (conversation) they review: one review
-- per deal, written by the buyer.
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS conversation_id VARCHAR(64)
  REFERENCES conversations(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_conversation ON reviews(conversation_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at DESC);

-- Saved-search alerts: only searches with alerts on are matched against new listings.
CREATE INDEX IF NOT EXISTS idx_saved_searches_alerts ON saved_searches(notifications_enabled) WHERE notifications_enabled;
