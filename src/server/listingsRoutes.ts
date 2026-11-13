import express from 'express';
import {
  listListings,
  getListing,
  createListing,
  updateListing,
  deleteListing,
  incrementCounter,
  verifySeller,
  type ListingInput,
} from './listingsRepo.ts';
import { notifySavedSearchMatches } from './inboxRepo.ts';
import { InvalidPhotoError, PHOTO_URL_PATTERN } from './photoStore.ts';
import { validateListingFields, cleanText, FIELD_LABELS, type ListingFields } from '../shared/validation.ts';

/** Saved-search alerts for a listing that just went live (best effort, never fails the request). */
function alertSavedSearches(listingId: string) {
  notifySavedSearchMatches(listingId).catch(err => console.error('Saved-search alerts failed:', err.message));
}
import { handleDbError, ID_PATTERN } from './db.ts';

function handleError(res: express.Response, err: unknown, action: string) {
  if (err instanceof InvalidPhotoError) return res.status(400).json({ error: err.message });
  return handleDbError(res, err, action);
}
import { requireAuth, requireRole, isAdmin } from './auth.ts';

// Authorisation rules:
//  - anyone may read listings and record a view;
//  - sellers (and admins) create listings, always as themselves;
//  - only the owner or an admin may edit/delete a listing;
//  - owners may only move between active/paused/sold; approving, rejecting,
//    flagging and featuring are admin-only.
const OWNER_SETTABLE_STATUSES = ['active', 'paused', 'sold'];

const CATTLE_TYPES = ['Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock'];
const SEXES = ['Male', 'Female'];
const STATUSES = ['active', 'pending', 'sold', 'paused', 'rejected', 'reported'];
const HORNS = ['Long Horned', 'Polled (Hornless)', 'Standard Horns', 'Dehorned'];
const PURPOSES = ['Dairy', 'Beef', 'Breeding', 'Dual Purpose'];

const MAX_PHOTOS = 10;
const MAX_PHOTO_CHARS = 4_000_000; // ~3 MB image once base64-encoded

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
  ageMonths: { kind: 'int', min: 0, max: 11 },
  weightKg: { kind: 'number', min: 1, max: 99999 },
  price: { kind: 'number', min: 0, max: 1_000_000_000_000 }, // whole-UGX and range rules: shared validateListingFields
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

const MULTILINE_FIELDS = new Set(['description', 'calvingHistory']);

interface ValidationResult {
  value: ListingInput;
  errors: string[];
  /** First message per field, for inline form errors. */
  fieldErrors: Record<string, string>;
}

/**
 * Format checks (types, enums, raw ranges) for the fields present in the body.
 * Business rules (required fields, sensible ranges, type/sex consistency…) run
 * afterwards on the complete listing via validateListingFields.
 */
function validateListing(body: any, mode: 'create' | 'update'): ValidationResult {
  const errors: string[] = [];
  const fieldErrors: Record<string, string> = {};
  const value: Record<string, unknown> = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { value: {}, errors: ['Request body must be a JSON object.'], fieldErrors };
  }

  for (const [field, rule] of Object.entries(RULES)) {
    const raw = body[field];
    if (raw === undefined) continue;

    const label = FIELD_LABELS[field] ?? field;
    const fail = (msg: string) => {
      errors.push(msg);
      fieldErrors[field] ??= msg;
    };
    const blank = raw === null || raw === '' || (typeof raw === 'string' && cleanText(raw) === '');
    if (blank) {
      if ('nullable' in rule && rule.nullable) value[field] = null;
      else fail(`${label} cannot be empty.`);
      continue;
    }

    switch (rule.kind) {
      case 'string': {
        if (typeof raw !== 'string') { fail(`${label} must be text.`); break; }
        const text = cleanText(raw, MULTILINE_FIELDS.has(field));
        if (text.length > rule.max) fail(`${label} must be at most ${rule.max} characters.`);
        else value[field] = text;
        break;
      }
      case 'enum':
        if (!rule.values.includes(raw)) fail(`${label} must be one of: ${rule.values.join(', ')}.`);
        else value[field] = raw;
        break;
      case 'int':
        if (!Number.isInteger(raw) || raw < rule.min || raw > rule.max) fail(`${label} must be a whole number between ${rule.min} and ${rule.max}.`);
        else value[field] = raw;
        break;
      case 'number':
        if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < rule.min || raw > rule.max) fail(`${label} must be a number between ${rule.min} and ${rule.max}.`);
        else value[field] = raw;
        break;
      case 'bool':
        if (typeof raw !== 'boolean') fail(`${label} must be true or false.`);
        else value[field] = raw;
        break;
    }
  }

  if (body.photos !== undefined) {
    const photos = body.photos;
    const isPhoto = (p: unknown) =>
      typeof p === 'string' &&
      p.length <= MAX_PHOTO_CHARS &&
      (/^https:\/\//.test(p) || PHOTO_URL_PATTERN.test(p) || /^data:image\/(jpeg|png|webp|gif|heic|heif);base64,/.test(p));
    if (!Array.isArray(photos) || photos.length > MAX_PHOTOS || !photos.every(isPhoto)) {
      const msg = `Photos must be up to ${MAX_PHOTOS} images (https links or uploads, max ~3 MB each).`;
      errors.push(msg);
      fieldErrors.photos = msg;
    } else {
      value.photos = photos;
    }
  }

  if (mode === 'create') {
    if (body.id !== undefined) {
      if (typeof body.id !== 'string' || !ID_PATTERN.test(body.id)) errors.push('id must be 1-64 letters, digits, - or _.');
      else value.id = body.id;
    }
  }

  return { value: value as ListingInput, errors, fieldErrors };
}

/**
 * Apply the shared business rules. On update, the change is merged with the
 * saved listing and only problems in the changed fields are reported, so an
 * older listing can still be edited.
 */
function applyListingRules(result: ValidationResult, existing?: ListingFields): void {
  const changed = result.value as ListingFields;
  const merged: ListingFields = { ...(existing ?? {}), ...stripNulls(changed) };
  const ruleErrors = validateListingFields(merged, { requirePhotos: !existing || changed.photos !== undefined });
  const relevant = new Set(Object.keys(changed));
  // Category and sex are checked together.
  if (relevant.has('type')) relevant.add('sex');
  if (relevant.has('sex') || relevant.has('type')) { relevant.add('dailyMilkYieldLiters'); relevant.add('pregnancyStatus'); relevant.add('ageYears'); relevant.add('weightKg'); }
  if (relevant.has('ageMonths')) relevant.add('ageYears');
  for (const [field, message] of Object.entries(ruleErrors)) {
    if (existing && !relevant.has(field)) continue;
    if (result.fieldErrors[field]) continue; // already has a format error
    result.fieldErrors[field] = message!;
    result.errors.push(message!);
  }
}

const stripNulls = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === null ? undefined : v])) as ListingFields;

const sendInvalid = (res: express.Response, result: ValidationResult, fallback: string) =>
  res.status(400).json({ error: result.errors[0] ?? fallback, details: result.errors, fields: result.fieldErrors });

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

listingsRouter.post('/listings', requireRole('seller', 'admin'), async (req, res) => {
  const result = validateListing(req.body, 'create');
  applyListingRules(result);
  if (result.errors.length) return sendInvalid(res, result, 'Invalid listing.');
  const { value } = result;
  if (!isAdmin(req)) {
    if (value.featured) return res.status(403).json({ error: 'Only moderators can feature listings.' });
    if (value.status && value.status !== 'active') {
      return res.status(403).json({ error: 'New listings must start as active.' });
    }
  }
  try {
    // The seller is always the signed-in user, whatever the body says.
    const created = await createListing({ ...value, sellerId: req.user!.id });
    res.status(201).json(created);
    if (created.status === 'active') alertSavedSearches(created.id);
  } catch (err) {
    handleError(res, err, 'create listing');
  }
});

/** Load the listing and check the caller may change it. Sends the error response itself. */
async function loadOwnedListing(req: express.Request, res: express.Response) {
  const listing = await getListing(req.params.id);
  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return null;
  }
  if (!isAdmin(req) && listing.sellerId !== req.user!.id) {
    res.status(403).json({ error: 'You can only change your own listings.' });
    return null;
  }
  return listing;
}

listingsRouter.patch('/listings/:id', requireAuth, async (req, res) => {
  const result = validateListing(req.body, 'update');
  if (result.errors.length) return sendInvalid(res, result, 'Invalid listing update.');
  const { value } = result;
  try {
    const listing = await loadOwnedListing(req, res);
    if (!listing) return;
    applyListingRules(result, listing);
    if (result.errors.length) return sendInvalid(res, result, 'Invalid listing update.');

    if (!isAdmin(req)) {
      if (value.featured !== undefined && value.featured !== listing.featured) {
        return res.status(403).json({ error: 'Only moderators can feature listings.' });
      }
      if (value.status !== undefined && value.status !== listing.status) {
        if (!OWNER_SETTABLE_STATUSES.includes(listing.status) || !OWNER_SETTABLE_STATUSES.includes(value.status)) {
          return res.status(403).json({ error: 'This status change needs a moderator.' });
        }
      }
    }

    const updated = await updateListing(req.params.id, value, req.user!.id);
    if (!updated) return res.status(404).json({ error: 'Listing not found.' });
    res.json(updated);
    // First time live (e.g. approved by a moderator) — not when un-pausing.
    if (updated.status === 'active' && !['active', 'paused', 'sold'].includes(listing.status)) {
      alertSavedSearches(updated.id);
    }
  } catch (err) {
    handleError(res, err, 'update listing');
  }
});

listingsRouter.delete('/listings/:id', requireAuth, async (req, res) => {
  try {
    const listing = await loadOwnedListing(req, res);
    if (!listing) return;
    const deleted = await deleteListing(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Listing not found.' });
    res.status(204).end();
  } catch (err) {
    handleError(res, err, 'delete listing');
  }
});

// View counter (anonymous). Favourites and inquiries are counted by the server
// when a favourite is saved or a conversation is started, so they can't be faked.
listingsRouter.post('/listings/:id/counters', async (req, res) => {
  const counter = req.body?.counter;
  const delta = req.body?.delta ?? 1;
  if (counter !== 'views' || delta !== 1) {
    return res.status(400).json({ error: 'Only { counter: "views", delta: 1 } is accepted.' });
  }
  try {
    const ok = await incrementCounter(req.params.id, 'views', 1);
    if (!ok) return res.status(404).json({ error: 'Listing not found.' });
    res.status(204).end();
  } catch (err) {
    handleError(res, err, 'update counter');
  }
});

// Admin: mark a seller as verified (ID + phone).
listingsRouter.post('/users/:id/verify', requireRole('admin'), async (req, res) => {
  try {
    const user = await verifySeller(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json(user);
  } catch (err) {
    handleError(res, err, 'verify seller');
  }
});
