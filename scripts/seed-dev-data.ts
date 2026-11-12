/**
 * Loads the frontend's mock users, cattle listings and reports into PostgreSQL, keeping
 * their ids (seller1, cat-001, ...) so mock conversations, favourites, reviews
 * and reports that reference them keep working.
 *
 * Safe to re-run: existing rows are left untouched (ON CONFLICT DO NOTHING).
 *
 *   npm run db:seed-dev
 */
import 'dotenv/config';
import pg from 'pg';
import { MOCK_USERS, MOCK_CATTLE, MOCK_REPORTS } from '../src/data/mockData.ts';
import { getDatabaseConnectionString } from '../src/db/dbServer.ts';
import { normalizePhone } from '../src/server/phone.ts';

async function main() {
  const connectionString = getDatabaseConnectionString();
  if (!connectionString) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const client = new pg.Client({ connectionString });
  await client.connect();

  let usersInserted = 0;
  let listingsInserted = 0;
  let photosInserted = 0;
  let reportsInserted = 0;

  try {
    await client.query('BEGIN');

    for (const u of Object.values(MOCK_USERS)) {
      const res = await client.query(
        `INSERT INTO users (id, name, phone, email, role, verification_status, verified_phone, verified_id,
                            avatar_url, location, district, farm_name, bio, rating, review_count,
                            active_listings_count, sold_listings_count, member_since)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (id) DO NOTHING`,
        [
          u.id, u.name, normalizePhone(u.phone) ?? u.phone, u.email ? u.email.trim().toLowerCase() : null, u.role, u.verificationStatus, u.verifiedPhone, u.verifiedId,
          u.avatar, u.location, u.district, u.farmName ?? null, u.bio ?? null, u.rating, u.reviewCount,
          // Mid-year UTC so the year survives any timezone conversion.
          u.activeListingsCount, u.soldListingsCount, `${u.memberSince}-07-01T00:00:00Z`
        ]
      );
      usersInserted += res.rowCount ?? 0;
    }

    for (const c of MOCK_CATTLE) {
      const res = await client.query(
        `INSERT INTO cattle_listings (id, seller_id, title, cattle_type, breed, sex, age_years, age_months,
                                      weight_kg, price_ugx, negotiable, district, subcounty, distance_km,
                                      video_url, description, health_status, vaccination_status, horns,
                                      purpose, pregnancy_status, calving_history, breeding_status,
                                      daily_milk_yield_liters, status, views_count, favorites_count,
                                      inquiries_count, featured, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
                 $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31)
         ON CONFLICT (id) DO NOTHING`,
        [
          c.id, c.sellerId, c.title, c.type, c.breed, c.sex, c.ageYears, c.ageMonths ?? 0,
          c.weightKg, c.price, c.negotiable, c.district, c.subcounty, c.distanceKm ?? null,
          c.videoUrl ?? null, c.description, c.healthStatus, c.vaccinationStatus, c.horns,
          c.purpose, c.pregnancyStatus ?? null, c.calvingHistory ?? null, c.breedingStatus ?? null,
          c.dailyMilkYieldLiters ?? null, c.status, c.views, c.favoritesCount,
          c.inquiriesCount, c.featured, c.createdAt, c.updatedAt
        ]
      );

      // Only add photos for listings created by this run.
      if (res.rowCount) {
        listingsInserted++;
        for (let i = 0; i < c.photos.length; i++) {
          await client.query(
            'INSERT INTO cattle_photos (cattle_id, photo_url, display_order, is_primary) VALUES ($1, $2, $3, $4)',
            [c.id, c.photos[i], i, i === 0]
          );
          photosInserted++;
        }
      }
    }

    for (const r of MOCK_REPORTS) {
      // Some mock reporters aren't in MOCK_USERS; give them a minimal buyer account.
      const reporter = await client.query(
        `INSERT INTO users (id, name, phone, email, role, location, district)
         VALUES ($1, $2, $3, $4, 'buyer', 'Uganda', 'Kampala')
         ON CONFLICT DO NOTHING`,
        [r.reporterId, r.reporterName, `seed:${r.reporterId}`, `${r.reporterId}@example.invalid`]
      );
      usersInserted += reporter.rowCount ?? 0;

      const res = await client.query(
        `INSERT INTO reports (id, reporter_id, seller_id, cattle_id, cattle_title, reason, details, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [r.id, r.reporterId, r.sellerId, r.cattleId ?? null, r.cattleTitle ?? null,
         r.reason, r.details, r.status, r.createdAt]
      );
      reportsInserted += res.rowCount ?? 0;
    }

    await client.query('COMMIT');
    console.log(
      `Seeded ${usersInserted} users, ${listingsInserted} listings, ${photosInserted} photos, ` +
      `${reportsInserted} reports (existing rows skipped).`
    );
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Seeding failed; no changes were made:', err);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
