-- ==============================================================================
-- EAST AFRICAN CATTLE MARKETPLACE (LIVESTOCK HUB)
-- PRODUCTION POSTGRESQL DATABASE SCHEMA (DDL)
-- Ready for export / deployment to PostgreSQL 14+, Cloud SQL, Supabase, Neon, RDS
-- ==============================================================================

-- Enable UUID & cryptographic extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. ENUM TYPES
-- ==============================================================================

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('buyer', 'seller', 'admin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('verified', 'pending', 'unverified');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE cattle_type AS ENUM ('Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE cattle_sex AS ENUM ('Male', 'Female');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE listing_status AS ENUM ('active', 'pending', 'sold', 'paused', 'rejected', 'reported');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE horns_type AS ENUM ('Long Horned', 'Polled (Hornless)', 'Standard Horns', 'Dehorned');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE cattle_purpose AS ENUM ('Dairy', 'Beef', 'Breeding', 'Dual Purpose');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE breed_primary_use AS ENUM ('Beef', 'Dairy', 'Dual Purpose', 'Cultural & Beef');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE deal_status AS ENUM ('inquiring', 'offer_made', 'deal_accepted', 'deal_declined', 'deal_completed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE message_type AS ENUM ('text', 'offer', 'offer_accepted', 'offer_declined', 'system');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE report_status AS ENUM ('pending', 'resolved', 'dismissed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE notification_type AS ENUM ('message', 'offer', 'price_drop', 'saved_search_match', 'verification', 'deal_completed', 'system');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE district_region AS ENUM ('South Western', 'Central / Cattle Corridor', 'Eastern', 'Northern', 'Karamoja');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE market_demand_level AS ENUM ('High', 'Moderate', 'Very High', 'Low');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE market_supply_level AS ENUM ('Adequate', 'Constrained', 'Surplus', 'Tight');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE quarantine_status AS ENUM ('Free / Clear', 'Monitored', 'Movement Permit Required');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE permit_status AS ENUM ('active', 'expired', 'revoked', 'completed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('initiated', 'held_in_escrow', 'released_to_seller', 'refunded_to_buyer', 'disputed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ==============================================================================
-- 2. AUTOMATIC UPDATED_AT TRIGGER FUNCTION
-- ==============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- 3. CORE APPLICATION TABLES
-- ==============================================================================

-- 3.1 USERS & PASTORALISTS
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL, -- contact number (E.164); not unique, not verified
  email VARCHAR(255) UNIQUE, -- lower-case; the sign-in identifier (emailed codes)
  password_hash TEXT,
  role user_role NOT NULL DEFAULT 'seller',
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  verified_phone BOOLEAN NOT NULL DEFAULT FALSE,
  verified_email BOOLEAN NOT NULL DEFAULT FALSE,
  verified_id BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  location VARCHAR(255) NOT NULL,
  district VARCHAR(100) NOT NULL,
  subcounty VARCHAR(100),
  farm_name VARCHAR(255),
  bio TEXT,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00 CHECK (rating >= 0 AND rating <= 5.00),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  active_listings_count INTEGER NOT NULL DEFAULT 0 CHECK (active_listings_count >= 0),
  sold_listings_count INTEGER NOT NULL DEFAULT 0 CHECK (sold_listings_count >= 0),
  member_since TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_district ON users(district);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_verification ON users(verification_status);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 3.2 BREEDS DIRECTORY & GENETICS MATRIX
CREATE TABLE IF NOT EXISTS breeds (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  origin VARCHAR(150) NOT NULL,
  primary_use breed_primary_use NOT NULL,
  horns_characteristic VARCHAR(100) NOT NULL,
  climate_tolerance VARCHAR(255) NOT NULL,
  typical_weight_range VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_breeds_primary_use ON breeds(primary_use);

-- 3.3 CATTLE LISTINGS
CREATE TABLE IF NOT EXISTS cattle_listings (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  cattle_type cattle_type NOT NULL,
  breed VARCHAR(100) NOT NULL,
  breed_id VARCHAR(64) REFERENCES breeds(id) ON DELETE SET NULL,
  sex cattle_sex NOT NULL,
  age_years INTEGER NOT NULL CHECK (age_years >= 0),
  age_months INTEGER DEFAULT 0 CHECK (age_months >= 0 AND age_months <= 12),
  weight_kg NUMERIC(7, 2) NOT NULL CHECK (weight_kg > 0),
  price_ugx BIGINT NOT NULL CHECK (price_ugx >= 0),
  negotiable BOOLEAN NOT NULL DEFAULT TRUE,
  district VARCHAR(100) NOT NULL,
  subcounty VARCHAR(100) NOT NULL,
  distance_km NUMERIC(6, 2),
  video_url TEXT,
  description TEXT NOT NULL,
  health_status VARCHAR(255) NOT NULL DEFAULT 'Dewormed & Tick Spray Routine Active',
  vaccination_status VARCHAR(255) NOT NULL DEFAULT 'FMD & CBPP Up to Date',
  horns horns_type NOT NULL DEFAULT 'Long Horned',
  purpose cattle_purpose NOT NULL DEFAULT 'Beef',
  pregnancy_status VARCHAR(100),
  calving_history VARCHAR(150),
  breeding_status VARCHAR(150),
  daily_milk_yield_liters NUMERIC(5, 2),
  status listing_status NOT NULL DEFAULT 'active',
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  favorites_count INTEGER NOT NULL DEFAULT 0 CHECK (favorites_count >= 0),
  inquiries_count INTEGER NOT NULL DEFAULT 0 CHECK (inquiries_count >= 0),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cattle_seller ON cattle_listings(seller_id);
CREATE INDEX IF NOT EXISTS idx_cattle_district ON cattle_listings(district);
CREATE INDEX IF NOT EXISTS idx_cattle_type ON cattle_listings(cattle_type);
CREATE INDEX IF NOT EXISTS idx_cattle_breed ON cattle_listings(breed);
CREATE INDEX IF NOT EXISTS idx_cattle_status ON cattle_listings(status);
CREATE INDEX IF NOT EXISTS idx_cattle_price ON cattle_listings(price_ugx);
CREATE INDEX IF NOT EXISTS idx_cattle_weight ON cattle_listings(weight_kg);
CREATE INDEX IF NOT EXISTS idx_cattle_created_at ON cattle_listings(created_at DESC);

CREATE TRIGGER trg_cattle_listings_updated_at
  BEFORE UPDATE ON cattle_listings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 3.4 CATTLE PHOTOGRAPHS
CREATE TABLE IF NOT EXISTS cattle_photos (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  cattle_id VARCHAR(64) NOT NULL REFERENCES cattle_listings(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cattle_photos_cattle_id ON cattle_photos(cattle_id);

-- 3.5 USER FAVORITES / SHORTLIST
CREATE TABLE IF NOT EXISTS user_favorites (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cattle_id VARCHAR(64) NOT NULL REFERENCES cattle_listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_user_cattle_favorite UNIQUE(user_id, cattle_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user ON user_favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_cattle ON user_favorites(cattle_id);

-- 3.6 SAVED SEARCHES & CORRIDOR ALERTS
CREATE TABLE IF NOT EXISTS saved_searches (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  match_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_saved_searches_user ON saved_searches(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_searches_params ON saved_searches USING gin(parameters);

CREATE TRIGGER trg_saved_searches_updated_at
  BEFORE UPDATE ON saved_searches
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 3.7 CONVERSATIONS & DIRECT NEGOTIATIONS
CREATE TABLE IF NOT EXISTS conversations (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  cattle_id VARCHAR(64) NOT NULL REFERENCES cattle_listings(id) ON DELETE CASCADE,
  buyer_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deal_status deal_status NOT NULL DEFAULT 'inquiring',
  current_offer_ugx BIGINT,
  last_message_text TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unread_count_buyer INTEGER NOT NULL DEFAULT 0,
  unread_count_seller INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_conversations_buyer ON conversations(buyer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_seller ON conversations(seller_id);
CREATE INDEX IF NOT EXISTS idx_conversations_cattle ON conversations(cattle_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON conversations(last_message_at DESC);

CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 3.8 MESSAGES & FORMAL OFFERS
CREATE TABLE IF NOT EXISTS messages (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  conversation_id VARCHAR(64) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  message_type message_type NOT NULL DEFAULT 'text',
  offer_amount_ugx BIGINT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);

-- 3.9 REVIEWS & REPUTATION RATINGS
CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  reviewer_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cattle_id VARCHAR(64) REFERENCES cattle_listings(id) ON DELETE SET NULL,
  cattle_title VARCHAR(255),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  verified_deal BOOLEAN NOT NULL DEFAULT TRUE,
  reviewer_role VARCHAR(50) NOT NULL DEFAULT 'Verified Buyer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reviews_seller ON reviews(seller_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer ON reviews(reviewer_id);

-- 3.10 MODERATION, FRAUD & DISEASE REPORTS
CREATE TABLE IF NOT EXISTS reports (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  reporter_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cattle_id VARCHAR(64) REFERENCES cattle_listings(id) ON DELETE SET NULL,
  cattle_title VARCHAR(255),
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason VARCHAR(150) NOT NULL,
  details TEXT NOT NULL,
  status report_status NOT NULL DEFAULT 'pending',
  action_taken VARCHAR(255),
  resolved_by VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_seller ON reports(seller_id);

-- 3.11 USER NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  notification_type notification_type NOT NULL,
  link_cattle_id VARCHAR(64) REFERENCES cattle_listings(id) ON DELETE SET NULL,
  link_conversation_id VARCHAR(64) REFERENCES conversations(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read);

-- 3.12 AI WEIGHT, BIOMETRIC & CONFORMATION ESTIMATIONS
CREATE TABLE IF NOT EXISTS ai_weight_estimations (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  cattle_id VARCHAR(64) REFERENCES cattle_listings(id) ON DELETE SET NULL,
  image_url TEXT,
  breed VARCHAR(100) NOT NULL,
  heart_girth_cm NUMERIC(6, 2),
  body_length_cm NUMERIC(6, 2),
  body_condition_score INTEGER CHECK (body_condition_score >= 1 AND body_condition_score <= 9),
  estimated_weight_kg NUMERIC(7, 2) NOT NULL CHECK (estimated_weight_kg > 0),
  weight_confidence_min_kg NUMERIC(7, 2),
  weight_confidence_max_kg NUMERIC(7, 2),
  estimated_carcass_weight_kg NUMERIC(7, 2),
  dressing_percentage NUMERIC(4, 2),
  horn_span_cm NUMERIC(6, 2),
  horn_grade VARCHAR(50),
  estimated_valuation_ugx BIGINT NOT NULL,
  district_benchmark_ugx_per_kg INTEGER,
  formula_type VARCHAR(100) NOT NULL,
  ai_confidence_score NUMERIC(4, 2),
  analysis_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_estimations_user ON ai_weight_estimations(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_estimations_breed ON ai_weight_estimations(breed);

-- 3.13 DISTRICT LIVEWEIGHT PRICE BENCHMARK INDEX
CREATE TABLE IF NOT EXISTS district_price_indices (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  district VARCHAR(100) NOT NULL UNIQUE,
  region district_region NOT NULL,
  market_name VARCHAR(255) NOT NULL,
  market_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  average_price_per_kg_live INTEGER NOT NULL,
  change_percent_week NUMERIC(4, 2) NOT NULL DEFAULT 0.00,
  volume_traded_weekly INTEGER NOT NULL DEFAULT 0,
  demand_level market_demand_level NOT NULL DEFAULT 'High',
  supply_level market_supply_level NOT NULL DEFAULT 'Adequate',
  quarantine_status quarantine_status NOT NULL DEFAULT 'Free / Clear',
  ankole_price_per_kg INTEGER NOT NULL,
  boran_price_per_kg INTEGER NOT NULL,
  friesian_cross_price_per_kg INTEGER NOT NULL,
  zebu_price_per_kg INTEGER NOT NULL,
  slaughter_steer_price_per_kg INTEGER NOT NULL,
  breeding_heifer_avg_price BIGINT NOT NULL,
  dairy_cow_avg_price BIGINT NOT NULL,
  stud_bull_avg_price BIGINT NOT NULL,
  key_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_district_prices_region ON district_price_indices(region);
CREATE INDEX IF NOT EXISTS idx_district_prices_quarantine ON district_price_indices(quarantine_status);

CREATE TRIGGER trg_district_price_indices_updated_at
  BEFORE UPDATE ON district_price_indices
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 3.14 HISTORICAL PRICE TRAJECTORY TRENDS
CREATE TABLE IF NOT EXISTS historical_price_trends (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  month_label VARCHAR(50) NOT NULL,
  year INTEGER NOT NULL,
  month_number INTEGER NOT NULL,
  ankole_price_per_kg INTEGER NOT NULL,
  boran_price_per_kg INTEGER NOT NULL,
  friesian_cross_price_per_kg INTEGER NOT NULL,
  zebu_price_per_kg INTEGER NOT NULL,
  national_average_kg INTEGER NOT NULL,
  season_tag VARCHAR(150),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_historical_trends_time ON historical_price_trends(year, month_number);

-- 3.15 CATTLE MARKET DAYS & MUNICIPAL BOMAS
CREATE TABLE IF NOT EXISTS cattle_market_days (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  district VARCHAR(100) NOT NULL,
  location VARCHAR(255) NOT NULL,
  days_schedule VARCHAR(255) NOT NULL,
  estimated_heads_per_day INTEGER NOT NULL DEFAULT 0,
  primary_breeds JSONB NOT NULL DEFAULT '[]'::jsonb,
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  veterinary_presence BOOLEAN NOT NULL DEFAULT TRUE,
  loading_ramps BOOLEAN NOT NULL DEFAULT TRUE,
  weighbridge_available BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_market_days_district ON cattle_market_days(district);

-- 3.16 DISTRICT LIVESTOCK MOVEMENT PERMITS (DLMP)
CREATE TABLE IF NOT EXISTS cattle_movement_permits (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  permit_number VARCHAR(100) NOT NULL UNIQUE,
  applicant_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  origin_district VARCHAR(100) NOT NULL,
  origin_subcounty VARCHAR(100) NOT NULL,
  destination_district VARCHAR(100) NOT NULL,
  destination_market VARCHAR(255) NOT NULL,
  vehicle_registration VARCHAR(50) NOT NULL,
  driver_name VARCHAR(150) NOT NULL,
  driver_phone VARCHAR(50) NOT NULL,
  head_count INTEGER NOT NULL CHECK (head_count > 0),
  cattle_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  inspection_officer VARCHAR(150) NOT NULL,
  inspection_officer_license VARCHAR(100) NOT NULL,
  fmd_free_certified BOOLEAN NOT NULL DEFAULT TRUE,
  permit_status permit_status NOT NULL DEFAULT 'active',
  issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_permits_applicant ON cattle_movement_permits(applicant_id);
CREATE INDEX IF NOT EXISTS idx_permits_status ON cattle_movement_permits(permit_status);
CREATE INDEX IF NOT EXISTS idx_permits_corridor ON cattle_movement_permits(origin_district, destination_district);

-- 3.17 LIVESTOCK ESCROW DEPOSIT TRANSACTIONS
CREATE TABLE IF NOT EXISTS escrow_transactions (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  transaction_code VARCHAR(100) NOT NULL UNIQUE,
  conversation_id VARCHAR(64) REFERENCES conversations(id) ON DELETE SET NULL,
  cattle_id VARCHAR(64) NOT NULL REFERENCES cattle_listings(id) ON DELETE RESTRICT,
  buyer_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  seller_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  agreed_amount_ugx BIGINT NOT NULL CHECK (agreed_amount_ugx > 0),
  escrow_fee_ugx BIGINT NOT NULL CHECK (escrow_fee_ugx >= 0),
  total_paid_ugx BIGINT NOT NULL CHECK (total_paid_ugx >= agreed_amount_ugx),
  payment_channel VARCHAR(50) NOT NULL DEFAULT 'MTN MoMo / Airtel Money',
  payment_status payment_status NOT NULL DEFAULT 'held_in_escrow',
  veterinary_inspection_passed BOOLEAN NOT NULL DEFAULT FALSE,
  buyer_confirmed_delivery BOOLEAN NOT NULL DEFAULT FALSE,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_escrow_buyer ON escrow_transactions(buyer_id);
CREATE INDEX IF NOT EXISTS idx_escrow_seller ON escrow_transactions(seller_id);
CREATE INDEX IF NOT EXISTS idx_escrow_cattle ON escrow_transactions(cattle_id);
CREATE INDEX IF NOT EXISTS idx_escrow_status ON escrow_transactions(payment_status);

CREATE TRIGGER trg_escrow_transactions_updated_at
  BEFORE UPDATE ON escrow_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 4. VIEWS FOR ANALYTICS & MARKETPLACE STATS
-- ==============================================================================

CREATE OR REPLACE VIEW v_active_marketplace_summary AS
SELECT
  c.district,
  c.breed,
  c.cattle_type,
  COUNT(*) AS active_head_count,
  AVG(c.price_ugx) AS avg_price_ugx,
  AVG(c.weight_kg) AS avg_weight_kg,
  MIN(c.price_ugx) AS min_price_ugx,
  MAX(c.price_ugx) AS max_price_ugx,
  ROUND(AVG(c.price_ugx / NULLIF(c.weight_kg, 0))) AS calculated_price_per_kg
FROM cattle_listings c
WHERE c.status = 'active'
GROUP BY c.district, c.breed, c.cattle_type;

COMMENT ON TABLE users IS 'Registered pastoralists, commercial ranchers, butcher traders and platform administrators';
COMMENT ON TABLE cattle_listings IS 'Live cattle listings with verified biometrics, horns classification, and veterinary health records';
COMMENT ON TABLE ai_weight_estimations IS 'Gemini Vision & Barymetric body-length weight calculations for cattle valuation';
COMMENT ON TABLE district_price_indices IS 'Weekly liveweight price benchmark across 12 key East African cattle districts';
COMMENT ON TABLE escrow_transactions IS 'Guaranteed mobile money & bank transfer escrow protection for cattle trade transactions';

-- ==============================================================================
-- AUTHENTICATION (emailed one-time codes) — mirrors migrations/001 and 002
-- ==============================================================================

CREATE TABLE IF NOT EXISTS otp_codes (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email VARCHAR(254) NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  request_ip VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_otp_codes_email_created ON otp_codes(email, created_at DESC);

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

-- ==============================================================================
-- RATE LIMITING & INBOX INDEXES — mirrors migrations/003_rate_limits.sql
-- ==============================================================================

-- Shared fixed-window counters so limits hold across all server instances.
CREATE TABLE IF NOT EXISTS rate_limits (
  key VARCHAR(200) PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at);

CREATE UNIQUE INDEX IF NOT EXISTS uq_conversations_buyer_cattle ON conversations(buyer_id, cattle_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages(conversation_id, created_at);

-- ==============================================================================
-- REVIEWS PER DEAL, ALERT INDEX & UPLOADED PHOTOS — mirrors migrations/004 and 005
-- ==============================================================================

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS conversation_id VARCHAR(64)
  REFERENCES conversations(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_conversation ON reviews(conversation_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_searches_alerts ON saved_searches(notifications_enabled) WHERE notifications_enabled;

-- Uploaded listing photos, served at /api/photos/<id>.
CREATE TABLE IF NOT EXISTS photo_blobs (
  id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  content_type VARCHAR(50) NOT NULL,
  data BYTEA NOT NULL,
  size_bytes INTEGER NOT NULL,
  uploaded_by VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_photo_blobs_created ON photo_blobs(created_at);
CREATE INDEX IF NOT EXISTS idx_cattle_photos_url ON cattle_photos(photo_url);

-- ==============================================================================
-- ACCOUNT SUSPENSION — mirrors migrations/006_account_suspension.sql
-- ==============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_reason VARCHAR(500);
CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC);

-- ==============================================================================
-- SELLER VERIFICATION (Levels 1-2) — mirrors migrations/007_seller_verification.sql
-- ==============================================================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_level SMALLINT NOT NULL DEFAULT 0
  CHECK (verification_level BETWEEN 0 AND 2);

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
