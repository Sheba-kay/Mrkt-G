# Deploying Katale to Render

The repository includes a Render Blueprint (`render.yaml`) that creates the web service and a PostgreSQL database.

## 1. Before you start

- **Push the code to GitHub.** Render deploys from a Git repository.
- **Set up Resend for email.** Render's free web services block outgoing SMTP (ports 25, 465 and 587), so Gmail SMTP will not work there. Katale sends sign-in codes through [Resend](https://resend.com)'s HTTPS API instead:
  1. Create a Resend account.
  2. **Verify a domain you own** under **Domains → Add Domain**, and add the DNS records Resend shows at your domain registrar. Until a domain is verified, Resend only delivers to your own account's address, so other users would never receive their codes. A Gmail address cannot be used as the sender.
  3. Under **API Keys**, create a key with "Sending access".

## 2. Create the services

1. In the Render dashboard, choose **New → Blueprint**.
2. Select the repository. Render reads `render.yaml`.
3. When prompted, fill in:
   - `RESEND_API_KEY`: the key from Resend.
   - `EMAIL_FROM`: an address on your verified domain, for example `Katale <no-reply@yourdomain.com>`. It doesn't need a real inbox.
4. Click **Apply**.

Render then:

- Creates the `katale-db` PostgreSQL database and connects it through `DATABASE_URL`.
- Generates `AUTH_SECRET` and `DB_ADMIN_TOKEN`.
- Builds the app (`npm ci --include=dev && npm run build`).
- On every start, runs the database migrations (`npm start`). On an empty database this creates the full schema with no demo data.
- Waits for `/api/health` to report the database as reachable before sending traffic.

## 3. Create the first admin account

Render's free plan has no shell, so run this from your own computer against the database's **External Database URL** (Render dashboard → `katale-db` → Connect). TLS is switched on automatically for Render URLs.

```powershell
$env:DATABASE_URL = "<External Database URL>"
npm run admin:create -- you@example.com "Your Name" 0772123456
Remove-Item Env:DATABASE_URL
```

Then sign in on the live site with that email address.

## 4. Check the proxy setting (one minute, once)

While signed in as the admin, open `https://<your-app>.onrender.com/api/admin/request-info`.

- `ip` should be your own public IP address (search "what is my IP" to compare).
- If it shows a Render or Cloudflare address instead, change `TRUST_PROXY` in the service's Environment settings (try `2`) and check again.

This matters because the rate limits on sign-in codes are counted per IP address.

## 5. Things to know

| Item | Detail |
|---|---|
| Free web service | Sleeps after about 15 minutes without traffic. The next visit takes up to a minute to wake it. |
| Free database | Expires 30 days after creation. Upgrade it (or export your data) before you rely on it. |
| `AUTH_SECRET` | Never change it once sellers have submitted National IDs. It fingerprints NINs to detect one ID used on several accounts. |
| Photos | Stored in the database, so redeploys don't lose them. |
| AI weight estimator | Optional. Add `GEMINI_API_KEY` to enable the AI part; without it the formula is used. |
| Custom domain | Add it under the service's Settings → Custom Domains. HTTPS is automatic. |

## Required environment variables (production)

The server refuses to start, with a clear message, if any of these are missing:

- `NODE_ENV=production`
- `DATABASE_URL`
- `AUTH_SECRET` (at least 32 characters)
- `EMAIL_PROVIDER`, plus that provider's settings:
  - `resend` (used by `render.yaml`): `RESEND_API_KEY` and `EMAIL_FROM` on a verified domain
  - `brevo`: `BREVO_API_KEY` and `EMAIL_FROM`
  - `smtp`: `SMTP_*` and `EMAIL_FROM` (paid instances only on Render)

See `.env.example` for every option.
