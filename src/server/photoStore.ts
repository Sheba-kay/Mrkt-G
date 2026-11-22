import type pg from 'pg';
import express from 'express';
import { pool } from './db.ts';

// Listing photos uploaded as data URLs are decoded, checked to really be images
// (by their first bytes, not the claimed type), stored in photo_blobs, and
// referenced as /api/photos/<id>.

export const PHOTO_URL_PREFIX = '/api/photos/';
export const PHOTO_URL_PATTERN = /^\/api\/photos\/[0-9a-f-]{36}$/;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export class InvalidPhotoError extends Error {}

const DATA_URL = /^data:image\/[a-z+.-]+;base64,(.+)$/s;

/** Detect the real image type from magic bytes. */
function sniffImageType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a') return 'image/gif';
  // HEIC/HEIF (iPhone): ISO-BMFF "ftyp" box with a heic/heif brand.
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(buf.subarray(8, 12).toString('ascii'))) {
    return 'image/heic';
  }
  return null;
}

/** Decode a base64 image data URL and check it really is an image (by its bytes). */
export function decodeImageDataUrl(dataUrl: string): { data: Buffer; contentType: string } {
  const match = DATA_URL.exec(dataUrl);
  if (!match) throw new InvalidPhotoError('Expected an uploaded image.');
  const data = Buffer.from(match[1], 'base64');
  if (data.length === 0 || data.length > MAX_PHOTO_BYTES) {
    throw new InvalidPhotoError(`Each photo must be under ${MAX_PHOTO_BYTES / 1024 / 1024} MB.`);
  }
  const contentType = sniffImageType(data);
  if (!contentType) throw new InvalidPhotoError('One of the photos is not a JPEG, PNG, WebP, GIF or HEIC image.');
  return { data, contentType };
}

/**
 * Store any data-URL photos and return the list with them replaced by
 * /api/photos/<id> URLs. Other URLs are passed through unchanged.
 */
export async function storeDataUrlPhotos(client: pg.PoolClient, photos: string[], uploadedBy: string | null): Promise<string[]> {
  const out: string[] = [];
  for (const photo of photos) {
    const match = DATA_URL.exec(photo);
    if (!match) {
      out.push(photo);
      continue;
    }
    const { data, contentType } = decodeImageDataUrl(photo);
    const { rows } = await client.query(
      `INSERT INTO photo_blobs (content_type, data, size_bytes, uploaded_by) VALUES ($1, $2, $3, $4) RETURNING id`,
      [contentType, data, data.length, uploadedBy]
    );
    out.push(PHOTO_URL_PREFIX + rows[0].id);
  }
  return out;
}

/** Housekeeping: drop photos no listing or profile uses any more (grace period for in-flight saves). */
export async function purgeOrphanedPhotos(): Promise<number> {
  const res = await pool().query(
    `DELETE FROM photo_blobs b
      WHERE b.created_at < CURRENT_TIMESTAMP - INTERVAL '1 hour'
        AND NOT EXISTS (SELECT 1 FROM cattle_photos p WHERE p.photo_url = '${PHOTO_URL_PREFIX}' || b.id)
        AND NOT EXISTS (SELECT 1 FROM users u WHERE u.avatar_url = '${PHOTO_URL_PREFIX}' || b.id)`
  );
  return res.rowCount ?? 0;
}

export const photosRouter = express.Router();

photosRouter.get('/photos/:id', async (req, res) => {
  if (!/^[0-9a-f-]{36}$/.test(req.params.id)) return res.status(404).end();
  try {
    const { rows } = await pool().query('SELECT content_type, data FROM photo_blobs WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).end();
    res.setHeader('Content-Type', rows[0].content_type);
    // Ids are never reused, so the bytes behind a URL never change.
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.send(rows[0].data);
  } catch (err) {
    console.error('Photo read failed:', (err as Error).message);
    res.status(500).end();
  }
});
