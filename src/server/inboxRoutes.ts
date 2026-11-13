import express from 'express';
import { requireAuth } from './auth.ts';
import { handleDbError, ID_PATTERN } from './db.ts';
import { rateLimit } from './rateLimit.ts';
import {
  InboxError,
  listFavorites,
  setFavorite,
  listSavedSearches,
  createSavedSearch,
  updateSavedSearch,
  deleteSavedSearch,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  listConversations,
  startConversation,
  sendMessage,
  makeOffer,
  respondToOffer,
  completeDeal,
  markConversationRead
} from './inboxRepo.ts';
import { listReviews, createReview } from './reviewsRepo.ts';
import { cleanText, TEXT_LIMITS } from '../shared/validation.ts';

// Everything here is per signed-in user; ids from the client are only used to
// look up rows the user owns or takes part in.

export const inboxRouter = express.Router();
inboxRouter.use(['/me', '/conversations'], requireAuth);

const MAX_MESSAGE_LENGTH = 2000;
const MAX_OFFER_UGX = 1_000_000_000_000;

const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v);

function fail(res: express.Response, err: unknown, action: string) {
  if (err instanceof InboxError) return res.status(err.status).json({ error: err.message });
  return handleDbError(res, err, action);
}

/** Validates :id route params. */
function idParam(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!isId(req.params.id)) return res.status(400).json({ error: 'Invalid id.' });
  next();
}

// Messages and offers are user-generated: keep spam in check (per user).
const writeLimiter = rateLimit({
  name: 'inbox-write',
  windowMs: 60_000,
  max: 30,
  key: req => req.user?.id ?? req.ip ?? 'unknown',
  message: 'You are sending messages too quickly. Please wait a moment.'
});

// ------------------------------------------------------------------------------
// Inbox summary (one request on page load / poll)
// ------------------------------------------------------------------------------

inboxRouter.get('/me/inbox', async (req, res) => {
  const userId = req.user!.id;
  try {
    const [favorites, savedSearches, conversations, notifications] = await Promise.all([
      listFavorites(userId),
      listSavedSearches(userId),
      listConversations(userId),
      listNotifications(userId)
    ]);
    res.json({ favorites, savedSearches, conversations, notifications });
  } catch (err) {
    fail(res, err, 'load your inbox');
  }
});

// ------------------------------------------------------------------------------
// Favourites
// ------------------------------------------------------------------------------

inboxRouter.put('/me/favorites/:id', idParam, async (req, res) => {
  try {
    res.json({ favoritesCount: await setFavorite(req.user!.id, req.params.id, true) });
  } catch (err) {
    fail(res, err, 'save favourite');
  }
});

inboxRouter.delete('/me/favorites/:id', idParam, async (req, res) => {
  try {
    res.json({ favoritesCount: await setFavorite(req.user!.id, req.params.id, false) });
  } catch (err) {
    fail(res, err, 'remove favourite');
  }
});

// ------------------------------------------------------------------------------
// Saved searches
// ------------------------------------------------------------------------------

const SEARCH_PARAM_RULES: Record<string, 'string' | 'number' | 'boolean'> = {
  type: 'string',
  breed: 'string',
  sex: 'string',
  minPrice: 'number',
  maxPrice: 'number',
  district: 'string',
  maxDistance: 'number',
  verifiedOnly: 'boolean',
  query: 'string'
};

function parseSearchParameters(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(SEARCH_PARAM_RULES)) {
    const value = (raw as any)[key];
    if (value === undefined || value === null) continue;
    if (kind === 'number' ? !Number.isFinite(value) || value < 0 : typeof value !== kind) return null;
    if (kind === 'string' && (value as string).length > 200) return null;
    out[key] = value;
  }
  return out;
}

inboxRouter.post('/me/saved-searches', async (req, res) => {
  const title = typeof req.body?.title === 'string' ? cleanText(req.body.title) : '';
  const parameters = parseSearchParameters(req.body?.parameters);
  if (parameters && typeof parameters.minPrice === 'number' && typeof parameters.maxPrice === 'number' && parameters.minPrice > parameters.maxPrice) {
    return res.status(400).json({ error: 'The minimum price is higher than the maximum price.' });
  }
  const matchCount = Number.isInteger(req.body?.matchCount) && req.body.matchCount >= 0 ? req.body.matchCount : 0;
  if (!title || title.length > 255) return res.status(400).json({ error: 'title is required (max 255 characters).' });
  if (!parameters) return res.status(400).json({ error: 'parameters are invalid.' });
  try {
    res.status(201).json(await createSavedSearch(req.user!.id, { title, parameters, matchCount }));
  } catch (err) {
    fail(res, err, 'save search');
  }
});

inboxRouter.patch('/me/saved-searches/:id', idParam, async (req, res) => {
  if (typeof req.body?.notificationsEnabled !== 'boolean') {
    return res.status(400).json({ error: 'notificationsEnabled must be true or false.' });
  }
  try {
    const updated = await updateSavedSearch(req.user!.id, req.params.id, req.body.notificationsEnabled);
    if (!updated) return res.status(404).json({ error: 'Saved search not found.' });
    res.json(updated);
  } catch (err) {
    fail(res, err, 'update saved search');
  }
});

inboxRouter.delete('/me/saved-searches/:id', idParam, async (req, res) => {
  try {
    if (!(await deleteSavedSearch(req.user!.id, req.params.id))) {
      return res.status(404).json({ error: 'Saved search not found.' });
    }
    res.status(204).end();
  } catch (err) {
    fail(res, err, 'delete saved search');
  }
});

// ------------------------------------------------------------------------------
// Notifications
// ------------------------------------------------------------------------------

inboxRouter.post('/me/notifications/read-all', async (req, res) => {
  try {
    await markAllNotificationsRead(req.user!.id);
    res.status(204).end();
  } catch (err) {
    fail(res, err, 'update notifications');
  }
});

inboxRouter.post('/me/notifications/:id/read', idParam, async (req, res) => {
  try {
    if (!(await markNotificationRead(req.user!.id, req.params.id))) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    res.status(204).end();
  } catch (err) {
    fail(res, err, 'update notification');
  }
});

// ------------------------------------------------------------------------------
// Conversations & offers
// ------------------------------------------------------------------------------

inboxRouter.post('/conversations', writeLimiter, async (req, res) => {
  if (!isId(req.body?.cattleId)) return res.status(400).json({ error: 'cattleId is required.' });
  try {
    res.status(201).json(await startConversation(req.user!.id, req.user!.name, req.body.cattleId));
  } catch (err) {
    fail(res, err, 'start conversation');
  }
});

inboxRouter.post('/conversations/:id/messages', idParam, writeLimiter, async (req, res) => {
  const text = typeof req.body?.text === 'string' ? cleanText(req.body.text, true) : '';
  if (!text || text.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ error: `Message must be 1-${MAX_MESSAGE_LENGTH} characters.` });
  }
  try {
    res.json(await sendMessage(req.user!.id, req.params.id, text));
  } catch (err) {
    fail(res, err, 'send message');
  }
});

inboxRouter.post('/conversations/:id/offers', idParam, writeLimiter, async (req, res) => {
  const amount = req.body?.amount;
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_OFFER_UGX) {
    return res.status(400).json({ error: 'amount must be a whole number of UGX greater than 0.' });
  }
  try {
    res.json(await makeOffer(req.user!.id, req.user!.name, req.params.id, amount));
  } catch (err) {
    fail(res, err, 'make offer');
  }
});

inboxRouter.post('/conversations/:id/accept', idParam, async (req, res) => {
  try {
    res.json(await respondToOffer(req.user!.id, req.user!.name, req.params.id, true));
  } catch (err) {
    fail(res, err, 'accept offer');
  }
});

inboxRouter.post('/conversations/:id/decline', idParam, async (req, res) => {
  try {
    res.json(await respondToOffer(req.user!.id, req.user!.name, req.params.id, false));
  } catch (err) {
    fail(res, err, 'decline offer');
  }
});

inboxRouter.post('/conversations/:id/complete', idParam, async (req, res) => {
  try {
    res.json(await completeDeal(req.user!.id, req.user!.name, req.params.id));
  } catch (err) {
    fail(res, err, 'complete deal');
  }
});

// ------------------------------------------------------------------------------
// Reviews (public to read; only the buyer of a completed deal may write one)
// ------------------------------------------------------------------------------

inboxRouter.get('/reviews', async (req, res) => {
  const sellerId = req.query.sellerId;
  if (sellerId !== undefined && !isId(sellerId)) return res.status(400).json({ error: 'Invalid sellerId.' });
  try {
    res.json(await listReviews(sellerId as string | undefined));
  } catch (err) {
    fail(res, err, 'load reviews');
  }
});

inboxRouter.post('/reviews', requireAuth, writeLimiter, async (req, res) => {
  const { cattleId, rating } = req.body ?? {};
  const comment = typeof req.body?.comment === 'string' ? cleanText(req.body.comment, true) : '';
  if (!isId(cattleId)) return res.status(400).json({ error: 'cattleId is required.' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'rating must be 1-5.' });
  if (comment.length < TEXT_LIMITS.reviewMin || comment.length > TEXT_LIMITS.reviewMax) {
    return res.status(400).json({ error: `Write a few words about the deal (${TEXT_LIMITS.reviewMin}–${TEXT_LIMITS.reviewMax} characters).` });
  }
  try {
    res.status(201).json(await createReview(req.user!.id, { cattleId, rating, comment }));
  } catch (err) {
    fail(res, err, 'save review');
  }
});

inboxRouter.post('/conversations/:id/read', idParam, async (req, res) => {
  try {
    if (!(await markConversationRead(req.user!.id, req.params.id))) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    res.status(204).end();
  } catch (err) {
    fail(res, err, 'update conversation');
  }
});
