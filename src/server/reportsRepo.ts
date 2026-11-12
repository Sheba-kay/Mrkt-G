import type pg from 'pg';
import type { AdminStats, AppNotification, Report } from '../types.ts';
import { pool, withTransaction, toNum, toOptStr, toIso, toOptIso } from './db.ts';

function mapReport(row: any): Report {
  return {
    id: row.id,
    reporterId: row.reporter_id,
    reporterName: row.reporter_name,
    cattleId: toOptStr(row.cattle_id),
    cattleTitle: toOptStr(row.cattle_title),
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    reason: row.reason,
    details: row.details,
    status: row.status,
    createdAt: toIso(row.created_at),
    actionTaken: toOptStr(row.action_taken),
    resolvedBy: toOptStr(row.resolved_by),
    resolvedAt: toOptIso(row.resolved_at)
  };
}

function mapNotification(row: any): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    type: row.notification_type,
    linkCattleId: toOptStr(row.link_cattle_id),
    linkConversationId: toOptStr(row.link_conversation_id),
    read: !!row.is_read,
    createdAt: toIso(row.created_at)
  };
}

const REPORT_SELECT = `
  SELECT r.*, reporter.name AS reporter_name, seller.name AS seller_name
    FROM reports r
    JOIN users reporter ON reporter.id = r.reporter_id
    JOIN users seller   ON seller.id   = r.seller_id
`;

async function getReport(id: string, client: pg.Pool | pg.PoolClient = pool()): Promise<Report | null> {
  const { rows } = await client.query(`${REPORT_SELECT} WHERE r.id = $1`, [id]);
  return rows[0] ? mapReport(rows[0]) : null;
}

export async function listReports(): Promise<Report[]> {
  const { rows } = await pool().query(`${REPORT_SELECT} ORDER BY r.created_at DESC`);
  return rows.map(mapReport);
}

export interface NewReport {
  id?: string;
  reporterId: string;
  sellerId: string;
  cattleId?: string;
  cattleTitle?: string;
  reason: string;
  details: string;
}

export async function createReport(input: NewReport): Promise<Report> {
  return withTransaction(async client => {
    const { rows } = await client.query(
      `INSERT INTO reports (id, reporter_id, seller_id, cattle_id, cattle_title, reason, details)
       VALUES (COALESCE($1, gen_random_uuid()::text), $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [input.id ?? null, input.reporterId, input.sellerId, input.cattleId ?? null,
       input.cattleTitle ?? null, input.reason, input.details]
    );
    return (await getReport(rows[0].id, client))!;
  });
}

export class ReportAlreadyClosedError extends Error {
  constructor(public report: Report) {
    super(`Report is already ${report.status}.`);
  }
}

/**
 * Close a pending report without other side effects (resolve or dismiss).
 * Idempotent: an already-closed report is returned unchanged.
 */
export async function closeReport(
  id: string,
  status: 'resolved' | 'dismissed',
  resolvedBy: string | undefined
): Promise<Report | null> {
  return withTransaction(async client => {
    await client.query(
      `UPDATE reports
          SET status = $2, action_taken = $3, resolved_by = $4, resolved_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND status = 'pending'`,
      [id, status, status === 'dismissed' ? 'dismissed' : 'resolved', resolvedBy ?? null]
    );
    return getReport(id, client);
  });
}

export interface RemoveListingResult {
  /** Every report closed by this action (the target plus other pending reports on the same listing). */
  resolvedReports: Report[];
  removedListingId: string | null;
  notification: AppNotification;
}

/**
 * Moderation action, applied atomically: delete the reported listing, resolve
 * this report and any other pending reports on the same listing, and notify
 * the seller.
 */
export async function removeListingForReport(id: string, resolvedBy: string | undefined): Promise<RemoveListingResult | null> {
  return withTransaction(async client => {
    const found = await client.query(`${REPORT_SELECT} WHERE r.id = $1 FOR UPDATE OF r`, [id]);
    if (found.rowCount === 0) return null;
    const report = mapReport(found.rows[0]);
    if (report.status !== 'pending') throw new ReportAlreadyClosedError(report);

    // Close reports first: deleting the listing sets their cattle_id to NULL.
    const closed = await client.query(
      `UPDATE reports
          SET status = 'resolved', action_taken = 'listing_removed',
              resolved_by = $2, resolved_at = CURRENT_TIMESTAMP
        WHERE id = $1 OR (cattle_id IS NOT NULL AND cattle_id = $3 AND status = 'pending')
    RETURNING id`,
      [id, resolvedBy ?? null, report.cattleId ?? null]
    );

    let removedListingId: string | null = null;
    if (report.cattleId) {
      const deleted = await client.query(
        'DELETE FROM cattle_listings WHERE id = $1 RETURNING id, seller_id, status',
        [report.cattleId]
      );
      if (deleted.rows[0]) {
        removedListingId = deleted.rows[0].id;
        if (deleted.rows[0].status === 'active') {
          await client.query(
            'UPDATE users SET active_listings_count = GREATEST(active_listings_count - 1, 0) WHERE id = $1',
            [deleted.rows[0].seller_id]
          );
        }
      }
    }

    const message = report.cattleTitle
      ? `"${report.cattleTitle}" was removed following a "${report.reason}" report. Repeated violations may suspend your account.`
      : `Your account received a warning following a "${report.reason}" report.`;
    const notif = await client.query(
      `INSERT INTO notifications (user_id, title, message, notification_type)
       VALUES ($1, 'Listing removed by moderators', $2, 'system')
       RETURNING *`,
      [report.sellerId, message]
    );

    const ids = closed.rows.map(r => r.id);
    const { rows } = await client.query(`${REPORT_SELECT} WHERE r.id = ANY($1::text[])`, [ids]);

    return {
      resolvedReports: rows.map(mapReport),
      removedListingId,
      notification: mapNotification(notif.rows[0])
    };
  });
}

export async function getAdminStats(): Promise<AdminStats> {
  const { rows } = await pool().query(`
    SELECT
      (SELECT COUNT(*) FROM cattle_listings)                                     AS total_listings,
      (SELECT COUNT(*) FROM cattle_listings WHERE status = 'active')             AS active_listings,
      (SELECT COUNT(DISTINCT district) FROM cattle_listings WHERE status = 'active') AS active_districts,
      (SELECT COUNT(*) FROM reports WHERE status = 'pending')                    AS pending_reports,
      (SELECT COUNT(*) FROM users WHERE role = 'seller')                         AS total_sellers,
      (SELECT COUNT(*) FROM users WHERE role = 'seller' AND verification_status = 'verified') AS verified_sellers,
      (SELECT COUNT(*) FROM users WHERE role = 'seller' AND verification_status = 'pending')  AS pending_verifications,
      (SELECT COUNT(*) FROM reports
        WHERE status <> 'pending' AND resolved_at >= CURRENT_TIMESTAMP - INTERVAL '30 days') AS reports_resolved_30d
  `);
  const r = rows[0];
  return {
    totalListings: toNum(r.total_listings),
    activeListings: toNum(r.active_listings),
    activeDistricts: toNum(r.active_districts),
    pendingReports: toNum(r.pending_reports),
    totalSellers: toNum(r.total_sellers),
    verifiedSellers: toNum(r.verified_sellers),
    pendingVerifications: toNum(r.pending_verifications),
    reportsResolvedLast30Days: toNum(r.reports_resolved_30d)
  };
}
