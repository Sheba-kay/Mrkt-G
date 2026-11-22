import crypto from 'crypto';
import express from 'express';
import { pool, withTransaction, handleDbError, ID_PATTERN, toIso, toOptIso } from './db.ts';
import { requireAuth, requireRole } from './auth.ts';
import { rateLimit } from './rateLimit.ts';
import { decodeImageDataUrl, InvalidPhotoError } from './photoStore.ts';
import { normalizePhone } from './phone.ts';
import { cleanText, normalizeNin, NIN_HELP } from '../shared/validation.ts';
import { logEvent, notifyUser, recomputeVerification, revokeIdVerification } from './verificationCore.ts';
export { recomputeVerification, revokeIdVerification, handleProfileChangeForVerification } from './verificationCore.ts';

// ==============================================================================
// Seller verification protocol (Levels 1–2)
//   Level 1 "Contact verified": email confirmed at sign-in + phone confirmed
//            (admin phone call, or mobile-money number = account phone at Level 2 review)
//   Level 2 "ID verified": Level 1 + National ID, selfie and mobile-money name
//            reviewed and approved by an admin.
// Every action is recorded in verification_events. ID images are private and
// deleted DOCUMENT_RETENTION_DAYS after a decision.
// ==============================================================================

export const DOCUMENT_RETENTION_DAYS = 30;
const DOC_KINDS = ['id_front', 'id_back', 'selfie'] as const;
type DocKind = (typeof DOC_KINDS)[number];

class VerificationError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Keyed hash of a NIN, so the same ID on two accounts can be spotted without storing the number. */
// Uses VERIFICATION_SECRET if set, otherwise AUTH_SECRET. Must never change once
// IDs have been submitted, or duplicate-ID detection stops matching older ones.
function ninHash(nin: string): string {
  const key = process.env.VERIFICATION_SECRET || process.env.AUTH_SECRET;
  if (!key || key.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET (or VERIFICATION_SECRET) must be set, at least 32 characters, to process ID verification.');
    }
    return crypto.createHmac('sha256', 'dev-only-verification-key').update(nin).digest('hex');
  }
  return crypto.createHmac('sha256', key).update(nin).digest('hex');
}

// ==============================================================================
// Mapping
// ==============================================================================

function mapRequest(r: any) {
  return {
    id: r.id,
    userId: r.user_id,
    status: r.status as 'pending' | 'approved' | 'rejected',
    fullNameOnId: r.full_name_on_id,
    ninLast4: r.nin_last4,
    mobileMoneyNumber: r.mobile_money_number,
    mobileMoneyName: r.mobile_money_name ?? undefined,
    rejectionReason: r.rejection_reason ?? undefined,
    reviewedAt: toOptIso(r.reviewed_at),
    documentsPurged: !!r.documents_purged_at,
    createdAt: toIso(r.created_at)
  };
}

// ==============================================================================
// Routes
// ==============================================================================

export const verificationRouter = express.Router();

const submitLimiter = rateLimit({
  name: 'verification-submit',
  // Counts every attempt (including ones with typos), so allow a few corrections.
  windowMs: 60 * 60_000,
  max: 10,
  key: req => req.user?.id ?? req.ip ?? 'unknown',
  message: 'Too many verification attempts. Please wait an hour and try again.'
});

function fail(res: express.Response, err: unknown, action: string) {
  if (err instanceof VerificationError) return res.status(err.status).json({ error: err.message });
  if (err instanceof InvalidPhotoError) return res.status(400).json({ error: err.message });
  return handleDbError(res, err, action);
}

// ---- Seller ---------------------------------------------------------------------

/** My verification status. */
verificationRouter.get('/verification/me', requireAuth, async (req, res) => {
  try {
    const { rows: u } = await pool().query(
      'SELECT verification_level, verified_email, verified_phone, verified_id, phone FROM users WHERE id = $1',
      [req.user!.id]
    );
    const { rows: r } = await pool().query(
      'SELECT * FROM verification_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [req.user!.id]
    );
    res.json({
      level: u[0].verification_level,
      emailVerified: !!u[0].verified_email,
      phoneVerified: !!u[0].verified_phone,
      idVerified: !!u[0].verified_id,
      phone: u[0].phone,
      latestRequest: r[0] ? mapRequest(r[0]) : null
    });
  } catch (err) {
    fail(res, err, 'load verification');
  }
});

/** Submit National ID + selfie + mobile money number for Level 2 review. */
verificationRouter.post('/verification/requests', requireAuth, submitLimiter, async (req, res) => {
  const b = req.body ?? {};
  const errors: string[] = [];
  const fullName = typeof b.fullName === 'string' ? cleanText(b.fullName) : '';
  if (fullName.length < 3 || fullName.length > 150) errors.push('Enter your full name exactly as it appears on your National ID.');
  const nin = normalizeNin(b.nin);
  if (!nin) errors.push(NIN_HELP);
  const momo = normalizePhone(b.mobileMoneyNumber);
  if (!momo || !momo.startsWith('+256')) errors.push('Enter the MTN or Airtel Money number registered in your name.');
  if (b.consent !== true) errors.push('Please agree to the processing of your ID for verification.');
  const docs: { kind: DocKind; data: Buffer; contentType: string }[] = [];
  const labels: Record<DocKind, string> = { id_front: 'the front of your ID', id_back: 'the back of your ID', selfie: 'a selfie holding your ID' };
  const keys: Record<DocKind, string> = { id_front: 'idFront', id_back: 'idBack', selfie: 'selfie' };
  for (const kind of DOC_KINDS) {
    const raw = b[keys[kind]];
    if (typeof raw !== 'string' || !raw.startsWith('data:image/')) {
      errors.push(`Add a photo of ${labels[kind]}.`);
      continue;
    }
    try {
      docs.push({ kind, ...decodeImageDataUrl(raw) });
    } catch (err) {
      errors.push(`Photo of ${labels[kind]}: ${(err as Error).message}`);
    }
  }
  if (errors.length) return res.status(400).json({ error: errors[0], details: errors });

  try {
    const request = await withTransaction(async client => {
      const { rows: me } = await client.query(
        'SELECT verified_id, verified_email FROM users WHERE id = $1 FOR UPDATE',
        [req.user!.id]
      );
      if (me[0].verified_id) throw new VerificationError(409, 'Your ID is already verified.');
      if (!me[0].verified_email) throw new VerificationError(400, 'Sign in with your email code first so we can confirm your email.');
      const pending = await client.query(`SELECT 1 FROM verification_requests WHERE user_id = $1 AND status = 'pending'`, [req.user!.id]);
      if (pending.rowCount) throw new VerificationError(409, 'You already have a submission waiting for review.');

      const { rows } = await client.query(
        `INSERT INTO verification_requests (user_id, full_name_on_id, nin_last4, nin_hash, mobile_money_number)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user!.id, fullName, nin!.slice(-4), ninHash(nin!), momo]
      );
      for (const d of docs) {
        await client.query(
          `INSERT INTO verification_documents (request_id, kind, content_type, data, size_bytes) VALUES ($1, $2, $3, $4, $5)`,
          [rows[0].id, d.kind, d.contentType, d.data, d.data.length]
        );
      }
      await logEvent(client, { userId: req.user!.id, actorId: req.user!.id, requestId: rows[0].id, action: 'submitted' });
      await recomputeVerification(client, req.user!.id);
      return mapRequest(rows[0]);
    });
    res.status(201).json(request);
  } catch (err) {
    fail(res, err, 'submit verification');
  }
});

// ---- Admin -------------------------------------------------------------------------

verificationRouter.use('/admin/verification', requireRole('admin'));

verificationRouter.get('/admin/verification/requests', async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(String(req.query.status)) ? String(req.query.status) : 'pending';
  try {
    const { rows } = await pool().query(
      `SELECT r.*,
              u.name AS user_name, u.email AS user_email, u.phone AS user_phone, u.district AS user_district,
              u.verified_phone, u.verified_email, u.created_at AS user_created_at, u.suspended_at,
              (SELECT COUNT(*) FROM cattle_listings l WHERE l.seller_id = u.id) AS listings_count,
              rv.name AS reviewer_name,
              COALESCE((SELECT json_agg(json_build_object('id', d.id, 'kind', d.kind)) FROM verification_documents d WHERE d.request_id = r.id), '[]') AS documents,
              COALESCE((SELECT json_agg(DISTINCT jsonb_build_object('id', o.id, 'name', o.name, 'email', o.email))
                          FROM verification_requests r2 JOIN users o ON o.id = r2.user_id
                         WHERE r2.nin_hash = r.nin_hash AND r2.user_id <> r.user_id), '[]') AS same_id_accounts
         FROM verification_requests r
         JOIN users u ON u.id = r.user_id
         LEFT JOIN users rv ON rv.id = r.reviewed_by
        WHERE r.status = $1::verification_request_status
        ORDER BY ${status === 'pending' ? 'r.created_at ASC' : 'r.reviewed_at DESC'}
        LIMIT 200`,
      [status]
    );
    res.json(rows.map(r => ({
      ...mapRequest(r),
      user: {
        id: r.user_id, name: r.user_name, email: r.user_email, phone: r.user_phone, district: r.user_district,
        phoneVerified: !!r.verified_phone, emailVerified: !!r.verified_email, suspended: !!r.suspended_at,
        memberSince: toIso(r.user_created_at), listingsCount: Number(r.listings_count)
      },
      mobileMoneyIsAccountPhone: r.mobile_money_number === r.user_phone,
      reviewerName: r.reviewer_name ?? undefined,
      documents: r.documents,
      sameIdAccounts: r.same_id_accounts
    })));
  } catch (err) {
    fail(res, err, 'load verification requests');
  }
});

/** ID image (admins only; every view is logged). */
verificationRouter.get('/admin/verification/documents/:id', async (req, res) => {
  if (!ID_PATTERN.test(req.params.id)) return res.status(404).end();
  try {
    const { rows } = await pool().query(
      `SELECT d.content_type, d.data, d.kind, r.id AS request_id, r.user_id
         FROM verification_documents d JOIN verification_requests r ON r.id = d.request_id WHERE d.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Document not found (it may have been deleted after review).' });
    await logEvent(pool(), { userId: rows[0].user_id, actorId: req.user!.id, requestId: rows[0].request_id, action: 'document_viewed', note: rows[0].kind });
    res.setHeader('Content-Type', rows[0].content_type);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.send(rows[0].data);
  } catch (err) {
    fail(res, err, 'load document');
  }
});

verificationRouter.post('/admin/verification/requests/:id/approve', async (req, res) => {
  const b = req.body ?? {};
  const momoName = typeof b.mobileMoneyName === 'string' ? cleanText(b.mobileMoneyName) : '';
  if (b.idMatchesName !== true || b.selfieMatchesId !== true || b.mobileMoneyNameMatches !== true) {
    return res.status(400).json({ error: 'Confirm all three checks (ID name, selfie, mobile money name) before approving.' });
  }
  if (momoName.length < 3) return res.status(400).json({ error: 'Enter the name shown on the mobile money transfer.' });
  const note = typeof b.note === 'string' ? cleanText(b.note).slice(0, 500) : null;
  try {
    const result = await withTransaction(async client => {
      const { rows } = await client.query(
        `SELECT r.*, u.phone AS user_phone, u.verified_phone, u.suspended_at FROM verification_requests r JOIN users u ON u.id = r.user_id
          WHERE r.id = $1 FOR UPDATE OF r`,
        [req.params.id]
      );
      const r = rows[0];
      if (!r) throw new VerificationError(404, 'Submission not found.');
      if (r.status !== 'pending') throw new VerificationError(409, 'This submission has already been reviewed.');
      if (r.user_id === req.user!.id) throw new VerificationError(403, 'Another admin must review your own verification.');
      if (r.suspended_at) throw new VerificationError(409, 'This account is suspended.');
      const momoIsAccountPhone = r.mobile_money_number === r.user_phone;
      if (!r.verified_phone && !momoIsAccountPhone) {
        throw new VerificationError(409, "The mobile money number isn't the account phone. Confirm the account phone by calling the seller first.");
      }
      await client.query(
        `UPDATE verification_requests SET status = 'approved', mobile_money_name = $2, checklist = $3, reviewed_by = $4, reviewed_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [r.id, momoName, JSON.stringify({ idMatchesName: true, selfieMatchesId: true, mobileMoneyNameMatches: true }), req.user!.id]
      );
      await client.query(
        `UPDATE users SET verified_id = TRUE, verified_phone = verified_phone OR $2::boolean WHERE id = $1`,
        [r.user_id, momoIsAccountPhone]
      );
      if (momoIsAccountPhone && !r.verified_phone) {
        await logEvent(client, { userId: r.user_id, actorId: req.user!.id, requestId: r.id, action: 'phone_confirmed', note: 'Mobile money number matches the account phone' });
      }
      await logEvent(client, { userId: r.user_id, actorId: req.user!.id, requestId: r.id, action: 'approved', note });
      await recomputeVerification(client, r.user_id);
      await notifyUser(client, r.user_id, 'You are now a verified seller ✓', 'Your ID was checked and approved. Buyers will now see the Verified badge on your profile and listings.');
      return { userId: r.user_id };
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    fail(res, err, 'approve verification');
  }
});

verificationRouter.post('/admin/verification/requests/:id/reject', async (req, res) => {
  const reason = typeof req.body?.reason === 'string' ? cleanText(req.body.reason) : '';
  if (reason.length < 5 || reason.length > 500) return res.status(400).json({ error: 'Give the seller a reason (5–500 characters) so they can fix it.' });
  try {
    await withTransaction(async client => {
      const { rows } = await client.query('SELECT * FROM verification_requests WHERE id = $1 FOR UPDATE', [req.params.id]);
      const r = rows[0];
      if (!r) throw new VerificationError(404, 'Submission not found.');
      if (r.status !== 'pending') throw new VerificationError(409, 'This submission has already been reviewed.');
      if (r.user_id === req.user!.id) throw new VerificationError(403, 'Another admin must review your own verification.');
      await client.query(
        `UPDATE verification_requests SET status = 'rejected', rejection_reason = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [r.id, reason, req.user!.id]
      );
      await logEvent(client, { userId: r.user_id, actorId: req.user!.id, requestId: r.id, action: 'rejected', note: reason });
      await recomputeVerification(client, r.user_id);
      await notifyUser(client, r.user_id, 'Verification needs another look', `Your ID verification was not approved: ${reason} You can submit again.`);
    });
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, 'reject verification');
  }
});

/** Level 1: admin confirms (or un-confirms) the account phone after calling it. */
verificationRouter.post('/admin/verification/users/:id/phone', async (req, res) => {
  const confirmed = req.body?.confirmed;
  const note = typeof req.body?.note === 'string' ? cleanText(req.body.note) : '';
  if (typeof confirmed !== 'boolean') return res.status(400).json({ error: 'confirmed must be true or false.' });
  if (note.length < 3) return res.status(400).json({ error: 'Add a short note about the call (e.g. "Called, owner answered and confirmed").' });
  if (req.params.id === req.user!.id) return res.status(403).json({ error: 'Another admin must confirm your phone.' });
  try {
    await withTransaction(async client => {
      const { rowCount } = await client.query('UPDATE users SET verified_phone = $2 WHERE id = $1', [req.params.id, confirmed]);
      if (!rowCount) throw new VerificationError(404, 'Account not found.');
      if (!confirmed) await client.query('UPDATE users SET verified_id = FALSE WHERE id = $1', [req.params.id]);
      await logEvent(client, { userId: req.params.id, actorId: req.user!.id, action: confirmed ? 'phone_confirmed' : 'phone_unconfirmed', note });
      await recomputeVerification(client, req.params.id);
      if (confirmed) await notifyUser(client, req.params.id, 'Phone number confirmed', 'Your phone number is confirmed. You are now contact verified (Level 1).');
    });
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, 'update phone verification');
  }
});

/** Remove ID verification (e.g. after an upheld fraud report). */
verificationRouter.post('/admin/verification/users/:id/revoke', async (req, res) => {
  const reason = typeof req.body?.reason === 'string' ? cleanText(req.body.reason) : '';
  if (reason.length < 5) return res.status(400).json({ error: 'Give a reason (at least 5 characters). The seller will see it.' });
  try {
    await withTransaction(client => revokeIdVerification(client, req.params.id, { actorId: req.user!.id, reason, notify: true }));
    res.json({ ok: true });
  } catch (err) {
    fail(res, err, 'revoke verification');
  }
});

/** Audit trail for one account. */
verificationRouter.get('/admin/verification/users/:id/events', async (req, res) => {
  try {
    const { rows } = await pool().query(
      `SELECT e.*, a.name AS actor_name FROM verification_events e LEFT JOIN users a ON a.id = e.actor_id
        WHERE e.user_id = $1 ORDER BY e.created_at DESC LIMIT 200`,
      [req.params.id]
    );
    res.json(rows.map(e => ({ id: e.id, action: e.action, note: e.note ?? undefined, actorName: e.actor_name ?? undefined, createdAt: toIso(e.created_at) })));
  } catch (err) {
    fail(res, err, 'load verification history');
  }
});

// ==============================================================================
// Housekeeping
// ==============================================================================

/** Delete ID images DOCUMENT_RETENTION_DAYS after a decision (data minimisation). */
export async function purgeVerificationDocuments(): Promise<number> {
  return withTransaction(async client => {
    const { rows } = await client.query(
      `UPDATE verification_requests SET documents_purged_at = CURRENT_TIMESTAMP
        WHERE status <> 'pending' AND documents_purged_at IS NULL
          AND reviewed_at < CURRENT_TIMESTAMP - make_interval(days => $1)
        RETURNING id`,
      [DOCUMENT_RETENTION_DAYS]
    );
    if (!rows.length) return 0;
    await client.query('DELETE FROM verification_documents WHERE request_id = ANY($1)', [rows.map(r => r.id)]);
    return rows.length;
  });
}
