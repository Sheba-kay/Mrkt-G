import express from 'express';
import { normalizePhone, isAllowedCountry } from './phone.ts';
import { getEmailProvider, isDevEmailProvider, normalizeEmail, maskEmail, otpEmail } from './email.ts';
import {
  issueOtp,
  discardOtp,
  checkOtp,
  consumeOtp,
  findUserByEmail,
  markEmailVerified,
  createUser,
  upgradeToSeller,
  updateProfile,
  type ProfileUpdate,
  createSession,
  deleteSession,
  OtpThrottledError,
  OTP_TTL_SECONDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  type SignupProfile
} from './authRepo.ts';
import { requireAuth, readSessionToken, setSessionCookie, clearSessionCookie } from './auth.ts';
import { rateLimit } from './rateLimit.ts';
import { handleDbError } from './db.ts';
import { InvalidPhotoError } from './photoStore.ts';
import { cleanText, validateProfileFields } from '../shared/validation.ts';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const invalidEmail = (res: express.Response) =>
  res.status(400).json({ error: 'Enter a valid email address.', fields: { email: 'Enter a complete email address, e.g. name@gmail.com.' } });

/** Contact number on the profile: any allowed-country mobile number. */
function parsePhone(raw: unknown): string | null {
  const phone = normalizePhone(raw);
  return phone && isAllowedCountry(phone) ? phone : null;
}

/** 400 with the first message, all messages, and a per-field map for inline form errors. */
const invalidFields = (res: express.Response, fields: Record<string, string | undefined>) => {
  const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => !!v)) as Record<string, string>;
  const details = Object.values(clean);
  return res.status(400).json({ error: details[0], details, fields: clean });
};

function parseProfile(raw: any): { profile?: SignupProfile; fields: Record<string, string | undefined> } {
  const fields: Record<string, string | undefined> = validateProfileFields(raw ?? {}, { requireRole: true });
  const name = typeof raw?.name === 'string' ? cleanText(raw.name) : '';
  const district = typeof raw?.district === 'string' ? raw.district.trim() : '';
  const phone = parsePhone(raw?.phone);
  if (!fields.phone && !phone) fields.phone = 'Enter a valid Ugandan mobile number, e.g. 0772 123456.';
  if (!fields.district && district.length > 100) fields.district = 'Choose your district.';
  if (Object.values(fields).some(Boolean)) return { fields };
  return { fields, profile: { name, phone: phone!, district, role: raw.role } };
}

export const authRouter = express.Router();

// Per-IP limits on top of the per-email limits enforced in authRepo.
const requestOtpLimiter = rateLimit({ name: 'otp-request', windowMs: 15 * 60_000, max: 10, message: 'Too many code requests. Please try again later.' });
const verifyOtpLimiter = rateLimit({ name: 'otp-verify', windowMs: 15 * 60_000, max: 30, message: 'Too many attempts. Please try again later.' });

/** Step 1: email a one-time code. */
authRouter.post('/auth/request-otp', requestOtpLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) return invalidEmail(res);

  let mailer;
  try {
    mailer = getEmailProvider();
  } catch (err) {
    console.error('Email provider misconfigured:', (err as Error).message);
    return res.status(503).json({ error: 'Email sign-in is temporarily unavailable.' });
  }

  let otp;
  try {
    otp = await issueOtp(email, req.ip);
  } catch (err) {
    if (err instanceof OtpThrottledError) {
      res.setHeader('Retry-After', err.retryAfterSeconds);
      return res.status(429).json({ error: err.message, retryAfterSeconds: err.retryAfterSeconds });
    }
    return handleDbError(res, err, 'send code');
  }

  try {
    await mailer.send({ to: email, ...otpEmail(otp.code, OTP_TTL_SECONDS / 60) });
  } catch (err) {
    console.error(`Email to ${maskEmail(email)} failed:`, (err as Error).message);
    await discardOtp(otp.id).catch(() => {});
    return res.status(502).json({ error: 'We could not send the email. Please check the address and try again.' });
  }

  // Same response whether or not the address has an account (no enumeration).
  res.json({
    sent: true,
    email,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    // Local development only: echo the code so it can be typed in without an inbox.
    ...(!IS_PRODUCTION && isDevEmailProvider() ? { devCode: otp.code } : {})
  });
});

/**
 * Step 2: verify the code. Existing users are signed in. New users get
 * `{ status: 'profile_required' }` and resubmit the same code with `profile`.
 */
authRouter.post('/auth/verify-otp', verifyOtpLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) return invalidEmail(res);
  const code = typeof req.body?.code === 'string' ? req.body.code.replace(/\s/g, '') : '';
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the 6-digit code from the email.', fields: { code: 'Enter the 6-digit code from the email.' } });

  try {
    const check = await checkOtp(email, code);
    if ('reason' in check) {
      if (check.reason === 'mismatch') {
        return res.status(400).json({
          error: `That code is incorrect. ${check.attemptsRemaining} attempt${check.attemptsRemaining === 1 ? '' : 's'} left.`,
          attemptsRemaining: check.attemptsRemaining
        });
      }
      return res.status(400).json({
        error: check.reason === 'locked'
          ? 'Too many incorrect attempts. Request a new code.'
          : 'This code has expired. Request a new one.',
        codeExpired: true
      });
    }

    let user = await findUserByEmail(email);
    if (user?.suspended) {
      return res.status(403).json({ error: 'This account has been suspended. Contact the marketplace team for help.' });
    }
    if (!user) {
      if (!req.body?.profile) return res.json({ status: 'profile_required' });
      const { profile, fields } = parseProfile(req.body.profile);
      if (!profile) return invalidFields(res, fields);
      if (!(await consumeOtp(check.otpId))) return res.status(400).json({ error: 'This code was already used.', codeExpired: true });
      user = await createUser(email, profile);
    } else {
      if (!(await consumeOtp(check.otpId))) return res.status(400).json({ error: 'This code was already used.', codeExpired: true });
      if (!user.verifiedEmail) user = await markEmailVerified(user.id);
    }

    const token = await createSession(user.id, req.get('user-agent'), req.ip);
    setSessionCookie(res, token);
    res.json({ status: 'signed_in', user });
  } catch (err) {
    if ((err as any)?.code === '23505') {
      // Two sign-ups for the same email raced; ask the user to retry.
      return res.status(409).json({ error: 'This email was just registered. Please sign in again.' });
    }
    handleDbError(res, err, 'verify code');
  }
});

authRouter.get('/auth/me', (req, res) => {
  res.json({ user: req.user ?? null });
});

authRouter.post('/auth/logout', async (req, res) => {
  const token = readSessionToken(req);
  if (token) await deleteSession(token).catch(() => {});
  clearSessionCookie(res);
  res.status(204).end();
});

/** Edit your own profile. Only the fields sent are changed. */
authRouter.patch('/auth/me', requireAuth, async (req, res) => {
  const body = req.body ?? {};
  const update: ProfileUpdate = {};
  const fields: Record<string, string | undefined> = validateProfileFields(body, { partial: true });
  const optionalText = (key: 'farmName' | 'bio', multiline = false): string | null | undefined => {
    const v = body[key];
    if (v === undefined || fields[key]) return undefined;
    if (v === null || (typeof v === 'string' && v.trim() === '')) return null;
    if (typeof v !== 'string') {
      fields[key] = 'Must be text.';
      return undefined;
    }
    return cleanText(v, multiline);
  };

  if (body.name !== undefined && !fields.name) update.name = cleanText(body.name);
  if (body.phone !== undefined && !fields.phone) {
    const phone = parsePhone(body.phone);
    if (!phone) fields.phone = 'Enter a valid Ugandan mobile number, e.g. 0772 123456.';
    else update.phone = phone;
  }
  if (body.district !== undefined && !fields.district) {
    const district = String(body.district).trim();
    if (district.length > 100) fields.district = 'Choose your district.';
    else update.district = district;
  }
  const farmName = optionalText('farmName');
  if (farmName !== undefined) update.farmName = farmName;
  const bio = optionalText('bio', true);
  if (bio !== undefined) update.bio = bio;
  if (body.avatar !== undefined) {
    if (body.avatar === null) update.avatar = null;
    else if (typeof body.avatar === 'string' && /^data:image\/[a-z+.-]+;base64,/.test(body.avatar) && body.avatar.length <= 4_200_000) {
      update.avatar = body.avatar;
    } else fields.avatar = 'Choose a photo (JPEG, PNG or WebP, up to about 3 MB).';
  }
  if (Object.values(fields).some(Boolean)) return invalidFields(res, fields);

  try {
    const user = await updateProfile(req.user!.id, update);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    res.json({ user });
  } catch (err) {
    if (err instanceof InvalidPhotoError) return res.status(400).json({ error: err.message });
    handleDbError(res, err, 'update profile');
  }
});

/** A buyer account starts selling. */
authRouter.post('/auth/become-seller', requireAuth, async (req, res) => {
  try {
    const user = await upgradeToSeller(req.user!.id);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    res.json({ user });
  } catch (err) {
    handleDbError(res, err, 'update account');
  }
});
