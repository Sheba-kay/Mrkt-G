import express from 'express';
import type { UserRole } from '../types.ts';
import { pool, withTransaction, handleDbError, ID_PATTERN, toNum, toIso, toOptIso } from './db.ts';
import { requireRole } from './auth.ts';
import { mapUser } from './listingsRepo.ts';
import { revokeIdVerification } from './verificationCore.ts';

// Account management for administrators: search users, change roles, suspend
// or reinstate, and delete accounts. Admins can't act on their own account, so
// there is always at least one admin left.

export interface AdminUserRow {
  user: ReturnType<typeof mapUser>;
  createdAt: string;
  lastSeenAt?: string;
  listingsCount: number;
  suspendedAt?: string;
  suspendedReason?: string;
}

const ROLES: UserRole[] = ['buyer', 'seller', 'admin'];

function mapRow(r: any): AdminUserRow {
  return {
    user: { ...mapUser(r), email: r.email ?? '' },
    createdAt: toIso(r.created_at),
    lastSeenAt: toOptIso(r.last_seen_at),
    listingsCount: toNum(r.listings_count),
    suspendedAt: toOptIso(r.suspended_at),
    suspendedReason: r.suspended_reason ?? undefined
  };
}

const USER_SELECT = `
  SELECT u.*,
         (SELECT MAX(s.last_seen_at) FROM user_sessions s WHERE s.user_id = u.id) AS last_seen_at,
         (SELECT COUNT(*) FROM cattle_listings l WHERE l.seller_id = u.id) AS listings_count
    FROM users u
`;

export const adminUsersRouter = express.Router();
adminUsersRouter.use('/admin/users', requireRole('admin'));

adminUsersRouter.get('/admin/users', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const role = typeof req.query.role === 'string' && ROLES.includes(req.query.role as UserRole) ? req.query.role : null;
  try {
    const { rows } = await pool().query(
      `${USER_SELECT}
        WHERE ($1 = '' OR strpos(lower(concat_ws(' ', u.name, u.email, u.phone, u.district)), lower($1)) > 0)
          AND ($2::user_role IS NULL OR u.role = $2::user_role)
        ORDER BY (u.role = 'admin') DESC, u.created_at DESC
        LIMIT 500`,
      [q, role]
    );
    res.json(rows.map(mapRow));
  } catch (err) {
    handleDbError(res, err, 'load accounts');
  }
});

adminUsersRouter.patch('/admin/users/:id', async (req, res) => {
  const id = req.params.id;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: 'Invalid id.' });
  if (id === req.user!.id) {
    return res.status(400).json({ error: "You can't change your own account here (this keeps at least one admin)." });
  }
  const { role, suspended } = req.body ?? {};
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : null;
  if (role !== undefined && !ROLES.includes(role)) return res.status(400).json({ error: 'role must be buyer, seller or admin.' });
  if (suspended !== undefined && typeof suspended !== 'boolean') return res.status(400).json({ error: 'suspended must be true or false.' });
  if (role === undefined && suspended === undefined) return res.status(400).json({ error: 'Nothing to change.' });

  try {
    const row = await withTransaction(async client => {
      const found = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [id]);
      if (!found.rowCount) return null;
      if (role !== undefined) {
        await client.query('UPDATE users SET role = $2 WHERE id = $1', [id, role]);
      }
      if (suspended === true) {
        await client.query(
          'UPDATE users SET suspended_at = COALESCE(suspended_at, CURRENT_TIMESTAMP), suspended_reason = $2 WHERE id = $1',
          [id, reason || null]
        );
        // Sign them out everywhere and drop any pending sign-in codes.
        await client.query('DELETE FROM user_sessions WHERE user_id = $1', [id]);
        await client.query('DELETE FROM otp_codes WHERE email = (SELECT email FROM users WHERE id = $1)', [id]);
        await revokeIdVerification(client, id, { actorId: req.user!.id, reason: `Account suspended${reason ? `: ${reason}` : ''}` });
      } else if (suspended === false) {
        await client.query('UPDATE users SET suspended_at = NULL, suspended_reason = NULL WHERE id = $1', [id]);
      }
      const { rows } = await client.query(`${USER_SELECT} WHERE u.id = $1`, [id]);
      return rows[0];
    });
    if (!row) return res.status(404).json({ error: 'Account not found.' });
    res.json(mapRow(row));
  } catch (err) {
    handleDbError(res, err, 'update account');
  }
});

adminUsersRouter.delete('/admin/users/:id', async (req, res) => {
  const id = req.params.id;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: 'Invalid id.' });
  if (id === req.user!.id) return res.status(400).json({ error: "You can't delete your own account." });
  try {
    const result = await pool().query('DELETE FROM users WHERE id = $1', [id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Account not found.' });
    res.status(204).end();
  } catch (err) {
    if ((err as any)?.code === '23503') {
      return res.status(409).json({ error: 'This account has escrow or permit records and cannot be deleted. Suspend it instead.' });
    }
    handleDbError(res, err, 'delete account');
  }
});
