import type pg from 'pg';
import type { AppNotification, Conversation, Message, SavedSearch } from '../types.ts';
import { pool, withTransaction, toNum, toOptNum, toIso } from './db.ts';
import { validateOffer } from '../shared/validation.ts';

// Per-user data: favourites, saved searches, conversations/offers, notifications.
// Every function takes the acting user's id; callers never pass ids from the client
// for ownership.

type Db = pg.Pool | pg.PoolClient;

const formatUgx = (n: number) => `UGX ${new Intl.NumberFormat('en-UG').format(n)}`;

export class InboxError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ==============================================================================
// Favourites
// ==============================================================================

export async function listFavorites(userId: string): Promise<string[]> {
  const { rows } = await pool().query(
    'SELECT cattle_id FROM user_favorites WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(r => r.cattle_id);
}

/** Add or remove a favourite. Keeps the listing's favourites counter exact. Returns the new count. */
export async function setFavorite(userId: string, cattleId: string, on: boolean): Promise<number> {
  return withTransaction(async client => {
    const exists = await client.query('SELECT 1 FROM cattle_listings WHERE id = $1', [cattleId]);
    if (exists.rowCount === 0) throw new InboxError(404, 'Listing not found.');

    const changed = on
      ? await client.query(
          `INSERT INTO user_favorites (user_id, cattle_id) VALUES ($1, $2)
           ON CONFLICT (user_id, cattle_id) DO NOTHING`,
          [userId, cattleId]
        )
      : await client.query('DELETE FROM user_favorites WHERE user_id = $1 AND cattle_id = $2', [userId, cattleId]);

    const delta = (changed.rowCount ?? 0) > 0 ? (on ? 1 : -1) : 0;
    const { rows } = await client.query(
      `UPDATE cattle_listings SET favorites_count = GREATEST(favorites_count + $1, 0)
        WHERE id = $2 RETURNING favorites_count`,
      [delta, cattleId]
    );
    return toNum(rows[0].favorites_count);
  });
}

// ==============================================================================
// Saved searches
// ==============================================================================

function mapSavedSearch(r: any): SavedSearch {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    parameters: r.parameters ?? {},
    notificationsEnabled: !!r.notifications_enabled,
    matchCount: toNum(r.match_count),
    createdAt: toIso(r.created_at)
  };
}

export async function listSavedSearches(userId: string): Promise<SavedSearch[]> {
  const { rows } = await pool().query(
    'SELECT * FROM saved_searches WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(mapSavedSearch);
}

export const MAX_SAVED_SEARCHES = 50;

export async function createSavedSearch(
  userId: string,
  input: { title: string; parameters: SavedSearch['parameters']; matchCount: number }
): Promise<SavedSearch> {
  return withTransaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`saved-search:${userId}`]);
    const count = await client.query('SELECT COUNT(*) AS n FROM saved_searches WHERE user_id = $1', [userId]);
    if (toNum(count.rows[0].n) >= MAX_SAVED_SEARCHES) {
      throw new InboxError(400, `You can keep up to ${MAX_SAVED_SEARCHES} saved searches. Delete one first.`);
    }
    const { rows } = await client.query(
      `INSERT INTO saved_searches (user_id, title, parameters, match_count)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [userId, input.title, JSON.stringify(input.parameters), input.matchCount]
    );
    return mapSavedSearch(rows[0]);
  });
}

export async function updateSavedSearch(userId: string, id: string, notificationsEnabled: boolean): Promise<SavedSearch | null> {
  const { rows } = await pool().query(
    `UPDATE saved_searches SET notifications_enabled = $3 WHERE id = $1 AND user_id = $2 RETURNING *`,
    [id, userId, notificationsEnabled]
  );
  return rows[0] ? mapSavedSearch(rows[0]) : null;
}

export async function deleteSavedSearch(userId: string, id: string): Promise<boolean> {
  const res = await pool().query('DELETE FROM saved_searches WHERE id = $1 AND user_id = $2', [id, userId]);
  return (res.rowCount ?? 0) > 0;
}

// ==============================================================================
// Notifications
// ==============================================================================

function mapNotification(r: any): AppNotification {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    message: r.message,
    type: r.notification_type,
    linkCattleId: r.link_cattle_id ?? undefined,
    linkConversationId: r.link_conversation_id ?? undefined,
    read: !!r.is_read,
    createdAt: toIso(r.created_at)
  };
}

export async function listNotifications(userId: string): Promise<AppNotification[]> {
  const { rows } = await pool().query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100',
    [userId]
  );
  return rows.map(mapNotification);
}

export async function markNotificationRead(userId: string, id: string): Promise<boolean> {
  const res = await pool().query(
    'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await pool().query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [userId]);
}

async function notify(
  db: Db,
  n: { userId: string; title: string; message: string; type: AppNotification['type']; cattleId?: string; conversationId?: string }
) {
  await db.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, link_cattle_id, link_conversation_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [n.userId, n.title.slice(0, 255), n.message, n.type, n.cattleId ?? null, n.conversationId ?? null]
  );
}

// ==============================================================================
// Conversations & offers
// ==============================================================================

const MESSAGES_PER_CONVERSATION = 200;

const CONVERSATION_SELECT = `
  SELECT c.*,
         l.title AS cattle_title, l.price_ugx AS cattle_price, l.cattle_type, l.district AS cattle_district,
         l.breed AS cattle_breed, l.status AS cattle_status,
         (SELECT p.photo_url FROM cattle_photos p WHERE p.cattle_id = l.id
           ORDER BY p.display_order, p.created_at LIMIT 1) AS cattle_photo,
         b.name AS buyer_name, b.avatar_url AS buyer_avatar,
         s.name AS seller_name, s.avatar_url AS seller_avatar,
         (SELECT m.sender_id FROM messages m WHERE m.conversation_id = c.id AND m.message_type = 'offer'
           ORDER BY m.created_at DESC LIMIT 1) AS current_offer_by,
         EXISTS (SELECT 1 FROM reviews r WHERE r.conversation_id = c.id) AS reviewed,
         COALESCE((
           SELECT json_agg(x ORDER BY x.created_at) FROM (
             SELECT m.id, m.sender_id, m.text, m.message_type, m.offer_amount_ugx, m.created_at,
                    u.name AS sender_name, u.avatar_url AS sender_avatar
               FROM messages m JOIN users u ON u.id = m.sender_id
              WHERE m.conversation_id = c.id
              ORDER BY m.created_at DESC
              LIMIT ${MESSAGES_PER_CONVERSATION}
           ) x
         ), '[]'::json) AS messages
    FROM conversations c
    JOIN cattle_listings l ON l.id = c.cattle_id
    JOIN users b ON b.id = c.buyer_id
    JOIN users s ON s.id = c.seller_id
`;

function mapMessage(conversationId: string, m: any): Message {
  return {
    id: m.id,
    conversationId,
    senderId: m.sender_id,
    senderName: m.sender_name,
    senderAvatar: m.sender_avatar || '',
    text: m.text,
    type: m.message_type,
    offerAmount: toOptNum(m.offer_amount_ugx),
    timestamp: toIso(m.created_at)
  };
}

function mapConversation(r: any): Conversation {
  return {
    id: r.id,
    cattleId: r.cattle_id,
    cattle: {
      id: r.cattle_id,
      title: r.cattle_title,
      price: toNum(r.cattle_price),
      photo: r.cattle_photo || '',
      type: r.cattle_type,
      district: r.cattle_district,
      breed: r.cattle_breed,
      status: r.cattle_status
    },
    buyerId: r.buyer_id,
    buyerName: r.buyer_name,
    buyerAvatar: r.buyer_avatar || '',
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    sellerAvatar: r.seller_avatar || '',
    lastMessage: r.last_message_text || '',
    updatedAt: toIso(r.last_message_at),
    unreadCountBuyer: toNum(r.unread_count_buyer),
    unreadCountSeller: toNum(r.unread_count_seller),
    dealStatus: r.deal_status,
    currentOffer: toOptNum(r.current_offer_ugx),
    currentOfferBy: r.current_offer_by ?? undefined,
    reviewed: !!r.reviewed,
    messages: (Array.isArray(r.messages) ? r.messages : []).map((m: any) => mapMessage(r.id, m))
  };
}

export async function listConversations(userId: string): Promise<Conversation[]> {
  const { rows } = await pool().query(
    `${CONVERSATION_SELECT} WHERE c.buyer_id = $1 OR c.seller_id = $1 ORDER BY c.last_message_at DESC LIMIT 100`,
    [userId]
  );
  return rows.map(mapConversation);
}

async function getConversation(db: Db, id: string): Promise<Conversation | null> {
  const { rows } = await db.query(`${CONVERSATION_SELECT} WHERE c.id = $1`, [id]);
  return rows[0] ? mapConversation(rows[0]) : null;
}

/** Lock a conversation the user takes part in. */
async function lockConversation(client: pg.PoolClient, id: string, userId: string) {
  const { rows } = await client.query(
    `SELECT c.*, l.title AS cattle_title FROM conversations c
       JOIN cattle_listings l ON l.id = c.cattle_id
      WHERE c.id = $1 FOR UPDATE OF c`,
    [id]
  );
  const conv = rows[0];
  if (!conv || (conv.buyer_id !== userId && conv.seller_id !== userId)) {
    throw new InboxError(404, 'Conversation not found.');
  }
  const isBuyer = conv.buyer_id === userId;
  return { conv, isBuyer, otherId: isBuyer ? conv.seller_id : conv.buyer_id };
}

async function addMessage(
  client: pg.PoolClient,
  conv: any,
  senderId: string,
  msg: { text: string; type: Message['type']; offerAmount?: number },
  extra: { dealStatus?: Conversation['dealStatus']; currentOffer?: number | null } = {}
) {
  await client.query(
    `INSERT INTO messages (conversation_id, sender_id, text, message_type, offer_amount_ugx)
     VALUES ($1, $2, $3, $4, $5)`,
    [conv.id, senderId, msg.text, msg.type, msg.offerAmount ?? null]
  );
  const senderIsBuyer = conv.buyer_id === senderId;
  await client.query(
    `UPDATE conversations
        SET last_message_text = $2,
            last_message_at = CURRENT_TIMESTAMP,
            unread_count_buyer = unread_count_buyer + $3,
            unread_count_seller = unread_count_seller + $4,
            deal_status = COALESCE($5::deal_status, deal_status),
            current_offer_ugx = CASE WHEN $6::boolean THEN $7::bigint ELSE current_offer_ugx END
      WHERE id = $1`,
    [
      conv.id,
      msg.text.slice(0, 500),
      senderIsBuyer ? 0 : 1,
      senderIsBuyer ? 1 : 0,
      extra.dealStatus ?? null,
      extra.currentOffer !== undefined,
      extra.currentOffer ?? null
    ]
  );
}

/** Find the buyer's conversation about a listing, or start one (with an opening message). */
export async function startConversation(buyerId: string, buyerName: string, cattleId: string): Promise<Conversation> {
  return withTransaction(async client => {
    const { rows } = await client.query(
      'SELECT id, seller_id, title, breed, cattle_type, district, status FROM cattle_listings WHERE id = $1',
      [cattleId]
    );
    const listing = rows[0];
    if (!listing) throw new InboxError(404, 'Listing not found.');
    if (listing.seller_id === buyerId) throw new InboxError(400, "You can't message yourself about your own listing.");

    // One conversation per buyer and listing (serialise concurrent starts).
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`conv:${buyerId}:${cattleId}`]);
    const existing = await client.query(
      'SELECT id FROM conversations WHERE buyer_id = $1 AND cattle_id = $2',
      [buyerId, cattleId]
    );
    if (existing.rows[0]) return (await getConversation(client, existing.rows[0].id))!;

    if (listing.status !== 'active') throw new InboxError(400, 'This listing is not available.');

    const created = await client.query(
      `INSERT INTO conversations (cattle_id, buyer_id, seller_id) VALUES ($1, $2, $3) RETURNING *`,
      [cattleId, buyerId, listing.seller_id]
    );
    const conv = created.rows[0];
    await addMessage(client, conv, buyerId, {
      type: 'text',
      text: `Hello, I am interested in your ${listing.breed} ${listing.cattle_type} ("${listing.title}"). Is it still available for inspection in ${listing.district}?`
    });
    await client.query('UPDATE cattle_listings SET inquiries_count = inquiries_count + 1 WHERE id = $1', [cattleId]);
    await notify(client, {
      userId: listing.seller_id,
      title: 'New inquiry',
      message: `${buyerName} is asking about "${listing.title}".`,
      type: 'message',
      cattleId,
      conversationId: conv.id
    });
    return (await getConversation(client, conv.id))!;
  });
}

export async function sendMessage(userId: string, conversationId: string, text: string): Promise<Conversation> {
  return withTransaction(async client => {
    const { conv } = await lockConversation(client, conversationId, userId);
    await addMessage(client, conv, userId, { type: 'text', text });
    return (await getConversation(client, conversationId))!;
  });
}

export async function makeOffer(userId: string, userName: string, conversationId: string, amount: number): Promise<Conversation> {
  return withTransaction(async client => {
    const { conv, otherId } = await lockConversation(client, conversationId, userId);
    if (conv.deal_status === 'deal_accepted' || conv.deal_status === 'deal_completed') {
      throw new InboxError(409, 'A price has already been agreed for this deal.');
    }
    const asking = await client.query('SELECT price_ugx, status FROM cattle_listings WHERE id = $1', [conv.cattle_id]);
    if (asking.rows[0]?.status === 'sold') throw new InboxError(409, 'This animal has already been sold.');
    const offerError = validateOffer(amount, toNum(asking.rows[0]?.price_ugx));
    if (offerError) throw new InboxError(400, offerError);
    await addMessage(
      client,
      conv,
      userId,
      { type: 'offer', text: `Offer of ${formatUgx(amount)}`, offerAmount: amount },
      { dealStatus: 'offer_made', currentOffer: amount }
    );
    await notify(client, {
      userId: otherId,
      title: 'New offer',
      message: `${userName} offered ${formatUgx(amount)} for "${conv.cattle_title}".`,
      type: 'offer',
      cattleId: conv.cattle_id,
      conversationId
    });
    return (await getConversation(client, conversationId))!;
  });
}

/** Accept or decline the pending offer. Only the party who did NOT make it may respond. */
export async function respondToOffer(
  userId: string,
  userName: string,
  conversationId: string,
  accept: boolean
): Promise<Conversation> {
  return withTransaction(async client => {
    const { conv, otherId } = await lockConversation(client, conversationId, userId);
    if (conv.deal_status !== 'offer_made' || conv.current_offer_ugx === null) {
      throw new InboxError(409, 'There is no pending offer to respond to.');
    }
    const offerBy = await client.query(
      `SELECT sender_id FROM messages WHERE conversation_id = $1 AND message_type = 'offer'
        ORDER BY created_at DESC LIMIT 1`,
      [conversationId]
    );
    if (offerBy.rows[0]?.sender_id === userId) {
      throw new InboxError(403, 'You made this offer, so the other party has to respond to it.');
    }
    const amount = toNum(conv.current_offer_ugx);
    await addMessage(
      client,
      conv,
      userId,
      accept
        ? { type: 'offer_accepted', text: `Offer of ${formatUgx(amount)} accepted.`, offerAmount: amount }
        : { type: 'offer_declined', text: `Offer of ${formatUgx(amount)} declined.`, offerAmount: amount },
      { dealStatus: accept ? 'deal_accepted' : 'deal_declined' }
    );
    await notify(client, {
      userId: otherId,
      title: accept ? 'Offer accepted 🎉' : 'Offer declined',
      message: `${userName} ${accept ? 'accepted' : 'declined'} the offer of ${formatUgx(amount)} for "${conv.cattle_title}".`,
      type: 'offer',
      cattleId: conv.cattle_id,
      conversationId
    });
    return (await getConversation(client, conversationId))!;
  });
}

/** Confirm handover after an accepted offer: closes the deal and marks the listing sold. */
export async function completeDeal(userId: string, userName: string, conversationId: string): Promise<Conversation> {
  return withTransaction(async client => {
    const { conv, otherId } = await lockConversation(client, conversationId, userId);
    if (conv.deal_status !== 'deal_accepted') {
      throw new InboxError(409, 'Only an accepted deal can be completed.');
    }
    await addMessage(
      client,
      conv,
      userId,
      { type: 'system', text: 'Deal completed and confirmed. The listing is now marked as sold.' },
      { dealStatus: 'deal_completed' }
    );

    const listing = await client.query(
      'SELECT status, seller_id FROM cattle_listings WHERE id = $1 FOR UPDATE',
      [conv.cattle_id]
    );
    const oldStatus = listing.rows[0]?.status;
    if (listing.rows[0] && oldStatus !== 'sold') {
      await client.query(`UPDATE cattle_listings SET status = 'sold' WHERE id = $1`, [conv.cattle_id]);
      await client.query(
        `UPDATE users
            SET active_listings_count = GREATEST(active_listings_count - $1, 0),
                sold_listings_count = sold_listings_count + 1
          WHERE id = $2`,
        [oldStatus === 'active' ? 1 : 0, listing.rows[0].seller_id]
      );
    }

    await notify(client, {
      userId: otherId,
      title: 'Deal completed',
      message: `${userName} confirmed the deal for "${conv.cattle_title}" is done.`,
      type: 'deal_completed',
      cattleId: conv.cattle_id,
      conversationId
    });
    return (await getConversation(client, conversationId))!;
  });
}

/** Clear the user's unread count for a conversation. */
export async function markConversationRead(userId: string, conversationId: string): Promise<boolean> {
  const res = await pool().query(
    `UPDATE conversations
        SET unread_count_buyer = CASE WHEN buyer_id = $2 THEN 0 ELSE unread_count_buyer END,
            unread_count_seller = CASE WHEN seller_id = $2 THEN 0 ELSE unread_count_seller END
      WHERE id = $1 AND (buyer_id = $2 OR seller_id = $2)`,
    [conversationId, userId]
  );
  if ((res.rowCount ?? 0) > 0) {
    await pool().query(
      'UPDATE messages SET is_read = TRUE WHERE conversation_id = $1 AND sender_id <> $2 AND is_read = FALSE',
      [conversationId, userId]
    );
  }
  return (res.rowCount ?? 0) > 0;
}

// ==============================================================================
// Saved-search alerts
// ==============================================================================

/**
 * Notify everyone whose saved search (with alerts on) matches a listing that just
 * went live. Matching mirrors the browse filters. Returns the number notified.
 */
export async function notifySavedSearchMatches(listingId: string): Promise<number> {
  const { rows } = await pool().query(
    `WITH l AS (
       SELECT l.*, u.verification_status AS seller_verification
         FROM cattle_listings l JOIN users u ON u.id = l.seller_id
        WHERE l.id = $1 AND l.status = 'active'
     ), matches AS (
       SELECT DISTINCT ON (s.user_id) s.id, s.user_id, s.title, l.id AS cattle_id, l.title AS cattle_title,
              l.district, l.price_ugx
         FROM saved_searches s CROSS JOIN l
        WHERE s.notifications_enabled
          AND s.user_id <> l.seller_id
          AND (COALESCE(s.parameters->>'type', '') = '' OR s.parameters->>'type' = l.cattle_type::text)
          AND (COALESCE(s.parameters->>'breed', '') = '' OR strpos(lower(l.breed), lower(s.parameters->>'breed')) > 0)
          AND (COALESCE(s.parameters->>'sex', '') = '' OR s.parameters->>'sex' = l.sex::text)
          AND (COALESCE(s.parameters->>'district', '') = '' OR lower(s.parameters->>'district') = lower(l.district))
          AND (jsonb_typeof(s.parameters->'minPrice') IS DISTINCT FROM 'number' OR l.price_ugx >= (s.parameters->>'minPrice')::numeric)
          AND (jsonb_typeof(s.parameters->'maxPrice') IS DISTINCT FROM 'number' OR l.price_ugx <= (s.parameters->>'maxPrice')::numeric)
          AND (COALESCE(s.parameters->>'verifiedOnly', 'false') <> 'true' OR l.seller_verification = 'verified')
          AND (COALESCE(s.parameters->>'query', '') = '' OR strpos(
                lower(concat_ws(' ', l.title, l.breed, l.district, l.subcounty, l.description, l.cattle_type, l.purpose, l.horns)),
                lower(trim(s.parameters->>'query'))) > 0)
        ORDER BY s.user_id, s.created_at
     ), bumped AS (
       UPDATE saved_searches s SET match_count = match_count + 1
         FROM matches m WHERE s.id = m.id
     )
     INSERT INTO notifications (user_id, title, message, notification_type, link_cattle_id)
     SELECT m.user_id,
            left('New match: ' || m.title, 255),
            m.cattle_title || ' in ' || m.district || ' — UGX ' || to_char(m.price_ugx, 'FM999,999,999,999'),
            'saved_search_match',
            m.cattle_id
       FROM matches m
     RETURNING id`,
    [listingId]
  );
  return rows.length;
}
