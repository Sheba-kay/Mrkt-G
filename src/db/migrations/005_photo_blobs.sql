-- Uploaded listing photos are stored once as binary and referenced by URL
-- (/api/photos/<id>) instead of embedding base64 text in cattle_photos.photo_url,
-- which made every listings response carry megabytes of image data.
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
