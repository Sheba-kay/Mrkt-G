import express from 'express';
import {
  listListings,
  getListing,
  createListing,
  updateListing,
  deleteListing,
  incrementCounter,
  verifySeller,
  DbUnavailableError,
  COUNTER_COLUMNS,
  type ListingInput,
  type CounterName
} from './listingsRepo.ts';

// NOTE: there is no authentication yet, so these routes trust the caller
// (including `sellerId` on create and the admin-only verify route). Ownership
// and role checks belong here once auth lands.

const CATTLE_TYPES = ['Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock'];
const SEXES = ['Male', 'Female'];
const STATUSES = ['active', 'pending', 'sold', 'paused', 'rejected', 'reported'];
const HORNS = ['Long Horned', 'Polled (Hornless)', 'Standard Horns', 'Dehorned'];
const PURPOSES = ['Dairy', 'Beef', 'Breeding', 'Dual Purpose'];

const MAX_PHOTOS = 10;
const MAX_PHOTO_CHARS = 4_000_000; // ~3 MB image once base64-encoded
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

type FieldRule =
  | { kind: 'string'; max: number; nullable?: boolean }
  | { kind: 'enum'; values: string[] }
  | { kind: 'int'; min: number; max: number }
  | { kind: 'number'; min: number; max: number; nullable?: boolean }
  | { kind: 'bool' };

const RULES: Record<string, FieldRule> = {
  title: { kind: 'string', max: 255 },
  type: { kind: 'enum', values: CATTLE_TYPES },
  breed: { kind: 'string', max: 100 },
  sex: { kind: 'enum', values: SEXES },
  ageYears: { kind: 'int', min: 0, max: 40 },
  ageMonths: { kind: 'int', min: 0, max: 12 },
  weightKg: { kind: 'number', min: 1, max: 99999 },
  price: { kind: 'int', min: 0, max: 1_000_000_000_000 },
  negotiable: { kind: 'bool' },
  district: { kind: 'string', max: 100 },
  subcounty: { kind: 'string', max: 100 },
  distanceKm: { kind: 'number', min: 0, max: 9999, nullable: true },
  videoUrl: { kind: 'string', max: 2000, nullable: true },
  description: { kind: 'string', max: 10_000 },
  healthStatus: { kind: 'string', max: 255 },
  vaccinationStatus: { kind: 'string', max: 255 },
  horns: { kind: 'enum', values: HORNS },
  purpose: { kind: 'enum', values: PURPOSES },
  pregnancyStatus: { kind: 'string', max: 100, nullable: true },
  calvingHistory: { kind: 'string', max: 150, nullable: true },
  breedingStatus: { kind: 'string', max: 150, nullable: true },
  dailyMilkYieldLiters: { kind: 'number', min: 0, max: 200, nullable: true },
  status: { kind: 'enum', values: STATUSES },
  featured: { kind: 'bool' }
};

const REQUIRED_ON_CREATE = [
  'title', 'type', 'breed', 'sex', 'ageYears', 'weightKg', 'price', 'district', 'subcounty', 'description'
];

function validateListing(body: any, mode: 'create' | 'update'): { value: ListingInput; errors: string[] } {
  const errors: string[] = [];
  const value: Record<string, unknown> = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { value: {}, errors: ['Request body must be a JSON object.'] };
  }

  for (const [field, rule] of Object.entries(RULES)) {
    const raw = body[field];
    if (raw === undefined) continue;

    if (raw === null || raw === '') {
      if ('nullable' in rule && rule.nullable) value[field] = null;
      else errors.push(`${field} cannot be empty.`);
      continue;
    }

    switch (rule.kind) {
      case 'string':
        if (typeof raw !== 'string') errors.push(`${field} must be a string.`);
        else if (raw.length > rule.max) errors.push(`${field} must be at most ${rule.max} characters.`);
        else value[field] = raw.trim();
        break;
      case 'enum':
        if (!rule.values.includes(raw)) errors.push(`${field} must be one of: ${rule.values.join(', ')}.`);
        else value[field] = raw;
        break;
      case 'int':
        if (!Number.isInteger(raw) || raw < rule.min || raw > rule.max) {
          errors.push(`${field} must be an integer between ${rule.min} and ${rule.max}.`);
        } else value[field] = raw;
        break;
      case 'number':
        if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < rule.min || raw > rule.max) {
          errors.push(`${field} must be a number between ${rule.min} and ${rule.max}.`);
        } else value[field] = raw;
        break;
      case 'bool':
        if (typeof raw !== 'boolean') errors.push(`${field} must be true or false.`);
        else value[field] = raw;
        break;
    }
  }

  if (body.photos !== undefined) {
    const photos = body.photos;
    const isPhoto = (p: unknown) =>
      typeof p === 'string' &&
      p.length <= MAX_PHOTO_CHARS &&
      (/^https?:\/\//.test(p) || /^data:image\/(jpeg|png|webp|gif|heic|heif);base64,/.test(p));
    if (!Array.isArray(photos) || photos.length > MAX_PHOTOS || !photos.every(isPhoto)) {
      errors.push(`photos must be an array of up to ${MAX_PHOTOS} image URLs or base64 image data URLs (max ~3 MB each).`);
    } else {
      value.photos = photos;
    }
  }

  if (mode === 'create') {
    for (const field of REQUIRED_ON_CREATE) {
      if (value[field] === undefined || value[field] === null) errors.push(`${field} is required.`);
    }
    if (typeof body.sellerId !== 'string' || !ID_PATTERN.test(body.sellerId)) {
      errors.push('sellerId is required.');
    } else {
      value.sellerId = body.sellerId;
    }
    if (body.id !== undefined) {
      if (typeof body.id !== 'string' || !ID_PATTERN.test(body.id)) errors.push('id must be 1-64 letters, digits, - or _.');
      else value.id = body.id;
    }
  }

  return { value: value as ListingInput, errors };
}

/** Translate DB / infrastructure errors into HTTP responses. */
function handleError(res: express.Response, err: any, action: string) {
  if (err instanceof DbUnavailableError) {
    return res.status(503).json({ error: 'Database is not configured.' });
  }
  switch (err?.code) {
    case '23503': return res.status(400).json({ error: 'Referenced seller does not exist.' });
    case '23505': return res.status(409).json({ error: 'A listing with this id already exists.' });
    case '23514':
    case '22P02': return res.status(400).json({ error: 'Invalid listing data.' });
    case 'ECONNREFUSED':
    case '28P01': return res.status(503).json({ error: 'Database is unavailable.' });
  }
  console.error(`Listings API: failed to ${action}:`, err);
  return res.status(500).json({ error: `Failed to ${action}.` });
}

export const listingsRouter = express.Router();

listingsRouter.get('/listings', async (_req, res) => {
  try {
    res.json(await listListings());
  } catch (err) {
    handleError(res, err, 'load listings');
  }
});

listingsRouter.get('/listings/:id', async (req, res) => {
  try {
    const listing = await getListing(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    res.json(listing);
  } catch (err) {
    handleError(res, err, 'load listing');
  }
});

listingsRouter.post('/listings', async (req, res) => {
  const { value, errors } = validateListing(req.body, 'create');
  if (errors.length) return res.status(400).json({ error: 'Invalid listing.', details: errors });
  try {
    const created = await createListing(value as ListingInput & { sellerId: string });
    res.status(201).json(created);
  } catch (err) {
    handleError(res, err, 'create listing');
  }
});

listingsRouter.patch('/listings/:id', async (req, res) => {
  const { value, errors } = validateListing(req.body, 'update');
  if (errors.length) return res.status(400).json({ error: 'Invalid listing update.', details: errors });
  try {
    const updated = await updateListing(req.params.id, value);
    if (!updated) return res.status(404).json({ error: 'Listing not found.' });
    res.json(updated);
  } catch (err) {
    handleError(res, err, 'update listing');
  }
});

listingsRouter.delete('/listings/:id', async (req, res) => {
  try {
    const deleted = await deleteListing(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Listing not found.' });
    res.status(204).end();
  } catch (err) {
    handleError(res, err, 'delete listing');
  }
});

// Engagement counters (views, favourites, inquiries).
listingsRouter.post('/listings/:id/counters', async (req, res) => {
  const counter = req.body?.counter as CounterName;
  const delta = req.body?.delta ?? 1;
  if (!(counter in COUNTER_COLUMNS) || (delta !== 1 && delta !== -1)) {
    return res.status(400).json({ error: `counter must be one of ${Object.keys(COUNTER_COLUMNS).join(', ')}; delta must be 1 or -1.` });
  }
  try {
    const ok = await incrementCounter(req.params.id, counter, delta);
    if (!ok) return res.status(404).json({ error: 'Listing not found.' });
    res.status(204).end();
  } catch (err) {
    handleError(res, err, 'update counter');
  }
});

// Admin: mark a seller as verified (ID + phone).
listingsRouter.post('/users/:id/verify', async (req, res) => {
  try {
    const user = await verifySeller(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json(user);
  } catch (err) {
    handleError(res, err, 'verify seller');
  }
});
