import type { Review } from '../types.ts';
import { pool, withTransaction, toNum, toIso } from './db.ts';
import { InboxError } from './inboxRepo.ts';

// Reviews can only be written by the buyer of a completed deal, once per deal.
// The seller's rating and review count are recomputed from the reviews table.

function mapReview(r: any): Review {
  return {
    id: r.id,
    reviewerId: r.reviewer_id,
    reviewerName: r.reviewer_name,
    reviewerAvatar: r.reviewer_avatar || '',
    reviewerRole: r.reviewer_role,
    sellerId: r.seller_id,
    cattleId: r.cattle_id ?? '',
    cattleTitle: r.cattle_title ?? '',
    rating: toNum(r.rating),
    comment: r.comment,
    date: toIso(r.created_at).slice(0, 10),
    verifiedDeal: !!r.verified_deal
  };
}

const REVIEW_SELECT = `
  SELECT r.*, u.name AS reviewer_name, u.avatar_url AS reviewer_avatar
    FROM reviews r JOIN users u ON u.id = r.reviewer_id
`;

export async function listReviews(sellerId?: string): Promise<Review[]> {
  const { rows } = sellerId
    ? await pool().query(`${REVIEW_SELECT} WHERE r.seller_id = $1 ORDER BY r.created_at DESC LIMIT 200`, [sellerId])
    : await pool().query(`${REVIEW_SELECT} ORDER BY r.created_at DESC LIMIT 500`);
  return rows.map(mapReview);
}

export async function createReview(
  reviewerId: string,
  input: { cattleId: string; rating: number; comment: string }
): Promise<{ review: Review; sellerRating: number; sellerReviewCount: number }> {
  return withTransaction(async client => {
    const { rows } = await client.query(
      `SELECT c.id, c.seller_id, c.deal_status, l.title
         FROM conversations c JOIN cattle_listings l ON l.id = c.cattle_id
        WHERE c.buyer_id = $1 AND c.cattle_id = $2
        FOR UPDATE OF c`,
      [reviewerId, input.cattleId]
    );
    const conv = rows[0];
    if (!conv || conv.deal_status !== 'deal_completed') {
      throw new InboxError(403, 'You can review a seller after completing a deal with them.');
    }
    const existing = await client.query('SELECT 1 FROM reviews WHERE conversation_id = $1', [conv.id]);
    if (existing.rowCount) throw new InboxError(409, 'You have already reviewed this deal.');

    const inserted = await client.query(
      `INSERT INTO reviews (reviewer_id, seller_id, cattle_id, cattle_title, rating, comment, verified_deal, reviewer_role, conversation_id)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'Verified Buyer', $7)
       RETURNING id`,
      [reviewerId, conv.seller_id, input.cattleId, conv.title, input.rating, input.comment, conv.id]
    );

    const stats = await client.query(
      `UPDATE users u
          SET rating = s.avg_rating, review_count = s.n
         FROM (SELECT ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*) AS n
                 FROM reviews WHERE seller_id = $1) s
        WHERE u.id = $1
        RETURNING u.rating, u.review_count`,
      [conv.seller_id]
    );

    const review = await client.query(`${REVIEW_SELECT} WHERE r.id = $1`, [inserted.rows[0].id]);
    return {
      review: mapReview(review.rows[0]),
      sellerRating: toNum(stats.rows[0].rating),
      sellerReviewCount: toNum(stats.rows[0].review_count)
    };
  });
}
