import type pg from 'pg';

// Verification state helpers shared by the verification routes, profile updates
// and account suspension. No route/auth imports here (avoids import cycles).

export async function logEvent(
  db: pg.Pool | pg.PoolClient,
  e: { userId: string; actorId?: string | null; requestId?: string | null; action: string; note?: string | null }
) {
  await db.query(
    `INSERT INTO verification_events (user_id, actor_id, request_id, action, note) VALUES ($1, $2, $3, $4, $5)`,
    [e.userId, e.actorId ?? null, e.requestId ?? null, e.action, e.note?.slice(0, 500) ?? null]
  );
}

export async function notifyUser(db: pg.PoolClient, userId: string, title: string, message: string) {
  await db.query(
    `INSERT INTO notifications (user_id, title, message, notification_type) VALUES ($1, $2, $3, 'verification')`,
    [userId, title, message]
  );
}

/** Recompute level + status from the evidence flags. Call after any change. */
export async function recomputeVerification(db: pg.Pool | pg.PoolClient, userId: string): Promise<void> {
  await db.query(
    `UPDATE users u SET
        verification_level = CASE
          WHEN u.verified_email AND u.verified_phone AND u.verified_id THEN 2
          WHEN u.verified_email AND u.verified_phone THEN 1
          ELSE 0 END,
        verification_status = (CASE
          WHEN u.verified_email AND u.verified_phone AND u.verified_id THEN 'verified'
          WHEN EXISTS (SELECT 1 FROM verification_requests r WHERE r.user_id = u.id AND r.status = 'pending') THEN 'pending'
          ELSE 'unverified' END)::verification_status
      WHERE u.id = $1`,
    [userId]
  );
}

/** Remove ID verification (e.g. suspension, profile change). Records why. */
export async function revokeIdVerification(
  db: pg.PoolClient,
  userId: string,
  opts: { actorId?: string | null; reason: string; dropPhone?: boolean; notify?: boolean }
) {
  const { rows } = await db.query(
    `UPDATE users SET verified_id = FALSE${opts.dropPhone ? ', verified_phone = FALSE' : ''}
      WHERE id = $1 AND (verified_id${opts.dropPhone ? ' OR verified_phone' : ''}) RETURNING id`,
    [userId]
  );
  if (!rows.length) return;
  await logEvent(db, { userId, actorId: opts.actorId, action: 'revoked', note: opts.reason });
  await recomputeVerification(db, userId);
  if (opts.notify) {
    await notifyUser(db, userId, 'Verification removed', `Your verified badge was removed: ${opts.reason}`);
  }
}

/**
 * Profile changes undo the checks they affect: a new phone number needs
 * confirming again; a new name no longer matches the verified ID.
 */
export async function handleProfileChangeForVerification(
  db: pg.PoolClient,
  userId: string,
  before: { name: string; phone: string; verified_id: boolean; verified_phone: boolean },
  after: { name: string; phone: string }
) {
  const phoneChanged = before.phone !== after.phone && before.verified_phone;
  const nameChanged = before.name !== after.name && before.verified_id;
  if (!phoneChanged && !nameChanged) return;
  await db.query(
    `UPDATE users SET verified_phone = verified_phone AND NOT $2::boolean, verified_id = verified_id AND NOT $3::boolean WHERE id = $1`,
    [userId, phoneChanged, nameChanged]
  );
  const what = [phoneChanged && 'phone number', nameChanged && 'name'].filter(Boolean).join(' and ');
  await logEvent(db, { userId, actorId: userId, action: 'reset_profile_change', note: `User changed their ${what}` });
  await recomputeVerification(db, userId);
}

