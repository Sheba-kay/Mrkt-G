/**
 * Create an administrator account, or promote an existing account to admin.
 * The admin then signs in normally with an emailed code.
 *
 *   npm run admin:create -- someone@example.com
 *   npm run admin:create -- someone@example.com "Jane Admin" 0772123456
 */
import 'dotenv/config';
import pg from 'pg';
import { getDatabaseConnectionString, sslFor } from '../src/db/dbServer.ts';
import { normalizeEmail } from '../src/server/email.ts';
import { normalizePhone } from '../src/server/phone.ts';

async function main() {
  const [rawEmail, name = 'Administrator', rawPhone = ''] = process.argv.slice(2);
  const email = normalizeEmail(rawEmail);
  if (!email) {
    console.error('Usage: npm run admin:create -- <email> ["Full name"] [phone]');
    process.exit(1);
  }
  const phone = rawPhone ? normalizePhone(rawPhone) : '';
  if (rawPhone && !phone) {
    console.error(`"${rawPhone}" is not a valid mobile number.`);
    process.exit(1);
  }

  const connectionString = getDatabaseConnectionString();
  if (!connectionString) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }
  const client = new pg.Client({ connectionString, ssl: sslFor(connectionString) });
  await client.connect();
  try {
    const existing = await client.query('SELECT id, name, role, suspended_at FROM users WHERE email = $1', [email]);
    if (existing.rows[0]) {
      const u = existing.rows[0];
      await client.query(
        `UPDATE users SET role = 'admin', suspended_at = NULL, suspended_reason = NULL WHERE id = $1`,
        [u.id]
      );
      console.log(`${u.name} <${email}> is now an admin${u.role === 'admin' ? ' (already was)' : ` (was ${u.role})`}.`);
    } else {
      await client.query(
        `INSERT INTO users (email, name, phone, district, location, role, verified_email)
         VALUES ($1, $2, $3, 'Kampala', 'Kampala', 'admin', FALSE)`,
        [email, name.slice(0, 255), phone ?? '']
      );
      console.log(`Created admin account ${name} <${email}>. Sign in with that email to get a code.`);
    }
  } finally {
    await client.end();
  }
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
