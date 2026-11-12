import type pg from 'pg';
import { getPool } from '../db/dbServer.ts';
import type { CattleListing, User } from '../types.ts';

// ==============================================================================
// Row <-> domain mapping
// ==============================================================================

// Postgres returns NUMERIC and BIGINT as strings; convert them back to numbers.
const toNum = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const toOptNum = (v: unknown): number | undefined => (v === null || v === undefined ? undefined : Number(v));
const toOptStr = (v: unknown): string | undefined => (v === null || v === undefined ? undefined : String(v));
const toIso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

export function mapUser(u: any): User {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    role: u.role,
    verificationStatus: u.verification_status,
    verifiedPhone: !!u.verified_phone,
    verifiedId: !!u.verified_id,
    avatar: u.avatar_url || '',
    location: u.location,
    district: u.district,
    memberSince: String(new Date(u.member_since).getUTCFullYear()),
    activeListingsCount: toNum(u.active_listings_count),
    soldListingsCount: toNum(u.sold_listings_count),
    rating: toNum(u.rating),
    reviewCount: toNum(u.review_count),
    bio: toOptStr(u.bio),
    farmName: toOptStr(u.farm_name)
  };
}

function mapListing(row: any): CattleListing {
  return {
    id: row.id,
    sellerId: row.seller_id,
    seller: mapUser(row.seller),
    title: row.title,
    type: row.cattle_type,
    breed: row.breed,
    sex: row.sex,
    ageYears: toNum(row.age_years),
    ageMonths: toOptNum(row.age_months),
    weightKg: toNum(row.weight_kg),
    price: toNum(row.price_ugx),
    negotiable: !!row.negotiable,
    district: row.district,
    subcounty: row.subcounty,
    distanceKm: toOptNum(row.distance_km),
    photos: Array.isArray(row.photos) ? row.photos : [],
    videoUrl: toOptStr(row.video_url),
    description: row.description,
    healthStatus: row.health_status,
    vaccinationStatus: row.vaccination_status,
    horns: row.horns,
    purpose: row.purpose,
    pregnancyStatus: toOptStr(row.pregnancy_status),
    calvingHistory: toOptStr(row.calving_history),
    breedingStatus: toOptStr(row.breeding_status),
    dailyMilkYieldLiters: toOptNum(row.daily_milk_yield_liters),
    status: row.status,
    views: toNum(row.views_count),
    favoritesCount: toNum(row.favorites_count),
    inquiriesCount: toNum(row.inquiries_count),
    featured: !!row.featured,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

// Listing columns plus the seller (without password hash) and ordered photo URLs.
const LISTING_SELECT = `
  SELECT l.*,
         to_jsonb(u) - 'password_hash' AS seller,
         COALESCE(
           (SELECT json_agg(p.photo_url ORDER BY p.display_order, p.created_at)
              FROM cattle_photos p WHERE p.cattle_id = l.id),
           '[]'::json
         ) AS photos
    FROM cattle_listings l
    JOIN users u ON u.id = l.seller_id
`;

// ==============================================================================
// Field whitelist: domain field -> column
// ==============================================================================

const WRITABLE_FIELDS: Record<string, string> = {
  title: 'title',
  type: 'cattle_type',
  breed: 'breed',
  sex: 'sex',
  ageYears: 'age_years',
  ageMonths: 'age_months',
  weightKg: 'weight_kg',
  price: 'price_ugx',
  negotiable: 'negotiable',
  district: 'district',
  subcounty: 'subcounty',
  distanceKm: 'distance_km',
  videoUrl: 'video_url',
  description: 'description',
  healthStatus: 'health_status',
  vaccinationStatus: 'vaccination_status',
  horns: 'horns',
  purpose: 'purpose',
  pregnancyStatus: 'pregnancy_status',
  calvingHistory: 'calving_history',
  breedingStatus: 'breeding_status',
  dailyMilkYieldLiters: 'daily_milk_yield_liters',
  status: 'status',
  featured: 'featured'
};

export type ListingInput = Partial<Omit<CattleListing, 'seller' | 'views' | 'favoritesCount' | 'inquiriesCount' | 'createdAt' | 'updatedAt'>>;

export const COUNTER_COLUMNS = {
  views: 'views_count',
  favorites: 'favorites_count',
  inquiries: 'inquiries_count'
} as const;
export type CounterName = keyof typeof COUNTER_COLUMNS;

// ==============================================================================
// Queries
// ==============================================================================

export class DbUnavailableError extends Error {
  constructor() {
    super('Database is not configured.');
  }
}

function pool(): pg.Pool {
  const p = getPool();
  if (!p) throw new DbUnavailableError();
  return p;
}

export async function listListings(): Promise<CattleListing[]> {
  const { rows } = await pool().query(`${LISTING_SELECT} ORDER BY l.created_at DESC`);
  return rows.map(mapListing);
}

export async function getListing(id: string, client: pg.Pool | pg.PoolClient = pool()): Promise<CattleListing | null> {
  const { rows } = await client.query(`${LISTING_SELECT} WHERE l.id = $1`, [id]);
  return rows[0] ? mapListing(rows[0]) : null;
}

async function replacePhotos(client: pg.PoolClient, listingId: string, photos: string[]) {
  await client.query('DELETE FROM cattle_photos WHERE cattle_id = $1', [listingId]);
  for (let i = 0; i < photos.length; i++) {
    await client.query(
      'INSERT INTO cattle_photos (cattle_id, photo_url, display_order, is_primary) VALUES ($1, $2, $3, $4)',
      [listingId, photos[i], i, i === 0]
    );
  }
}

export async function createListing(input: ListingInput & { sellerId: string }): Promise<CattleListing> {
  const client = await pool().connect();
  try {
    await client.query('BEGIN');

    const columns: string[] = ['seller_id'];
    const values: unknown[] = [input.sellerId];
    if (input.id) {
      columns.push('id');
      values.push(input.id);
    }
    for (const [field, column] of Object.entries(WRITABLE_FIELDS)) {
      const value = (input as any)[field];
      if (value !== undefined) {
        columns.push(column);
        values.push(value);
      }
    }

    const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
    const { rows } = await client.query(
      `INSERT INTO cattle_listings (${columns.join(', ')}) VALUES (${placeholders}) RETURNING id`,
      values
    );
    const id: string = rows[0].id;

    await replacePhotos(client, id, input.photos ?? []);
    if ((input.status ?? 'active') === 'active') {
      await client.query(
        'UPDATE users SET active_listings_count = active_listings_count + 1 WHERE id = $1',
        [input.sellerId]
      );
    }

    const created = await getListing(id, client);
    await client.query('COMMIT');
    return created!;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function updateListing(id: string, updates: ListingInput): Promise<CattleListing | null> {
  const client = await pool().connect();
  try {
    await client.query('BEGIN');

    const before = await client.query(
      'SELECT seller_id, status FROM cattle_listings WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (before.rowCount === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const { seller_id: sellerId, status: oldStatus } = before.rows[0];

    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [field, column] of Object.entries(WRITABLE_FIELDS)) {
      const value = (updates as any)[field];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }

    if (sets.length > 0) {
      values.push(id);
      await client.query(
        `UPDATE cattle_listings SET ${sets.join(', ')} WHERE id = $${values.length}`,
        values
      );
    }

    // Keep the seller's denormalised listing counters in step with status changes.
    const newStatus = updates.status;
    if (newStatus && newStatus !== oldStatus) {
      const activeDelta = (newStatus === 'active' ? 1 : 0) - (oldStatus === 'active' ? 1 : 0);
      const soldDelta = (newStatus === 'sold' ? 1 : 0) - (oldStatus === 'sold' ? 1 : 0);
      if (activeDelta !== 0 || soldDelta !== 0) {
        await client.query(
          `UPDATE users
              SET active_listings_count = GREATEST(active_listings_count + $1, 0),
                  sold_listings_count = GREATEST(sold_listings_count + $2, 0)
            WHERE id = $3`,
          [activeDelta, soldDelta, sellerId]
        );
      }
    }

    if (updates.photos) {
      await replacePhotos(client, id, updates.photos);
    }

    const updated = await getListing(id, client);
    await client.query('COMMIT');
    return updated;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteListing(id: string): Promise<boolean> {
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'DELETE FROM cattle_listings WHERE id = $1 RETURNING seller_id, status',
      [id]
    );
    if (rows[0]?.status === 'active') {
      await client.query(
        'UPDATE users SET active_listings_count = GREATEST(active_listings_count - 1, 0) WHERE id = $1',
        [rows[0].seller_id]
      );
    }
    await client.query('COMMIT');
    return rows.length > 0;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function incrementCounter(id: string, counter: CounterName, delta: 1 | -1): Promise<boolean> {
  const column = COUNTER_COLUMNS[counter];
  const res = await pool().query(
    `UPDATE cattle_listings SET ${column} = GREATEST(${column} + $1, 0) WHERE id = $2`,
    [delta, id]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function verifySeller(userId: string): Promise<User | null> {
  const { rows } = await pool().query(
    `UPDATE users
        SET verification_status = 'verified', verified_id = TRUE, verified_phone = TRUE
      WHERE id = $1
  RETURNING *`,
    [userId]
  );
  return rows[0] ? mapUser(rows[0]) : null;
}
