import express from 'express';
import { normalizePhone, isAllowedCountry, maskPhone } from './phone.ts';
import { getSmsProvider, isDevSmsProvider } from './sms.ts';
import {
  issueOtp,
  discardOtp,
  checkOtp,
  consumeOtp,
  findUserByPhone,
  markPhoneVerified,
  createUser,
  upgradeToSeller,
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

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const invalidPhone = (res: express.Response) =>
  res.status(400).json({ error: 'Enter a valid Ugandan mobile number, e.g. 0772 123456.' });

function parsePhone(raw: unknown): string | null {
  const phone = normalizePhone(raw);
  return phone && isAllowedCountry(phone) ? phone : null;
}

function parseProfile(raw: any): { profile?: SignupProfile; errors: string[] } {
  const errors: string[] = [];
  const name = typeof raw?.name === 'string' ? raw.name.trim().replace(/\s+/g, ' ') : '';
  const district = typeof raw?.district === 'string' ? raw.district.trim() : '';
  const role = raw?.role;
  if (name.length < 2 || name.length > 100) errors.push('Enter your name (2-100 characters).');
  if (district.length < 2 || district.length > 100) errors.push('Choose your district.');
  if (role !== 'buyer' && role !== 'seller') errors.push("Choose whether you want to buy or sell.");
  return errors.length ? { errors } : { errors, profile: { name, district, role } };
}

export const authRouter = express.Router();

// Per-IP limits on top of the per-phone limits enforced in authRepo.
const requestOtpLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many code requests. Please try again later.' });
const verifyOtpLimiter = rateLimit({ windowMs: 15 * 60_000, max: 30, message: 'Too many attempts. Please try again later.' });

/** Step 1: send a one-time code by SMS. */
authRouter.post('/auth/request-otp', requestOtpLimiter, async (req, res) => {
  const phone = parsePhone(req.body?.phone);
  if (!phone) return invalidPhone(res);

  let sms;
  try {
    sms = getSmsProvider();
  } catch (err) {
    console.error('SMS provider misconfigured:', (err as Error).message);
    return res.status(503).json({ error: 'SMS sign-in is temporarily unavailable.' });
  }

  let otp;
  try {
    otp = await issueOtp(phone, req.ip);
  } catch (err) {
    if (err instanceof OtpThrottledError) {
      res.setHeader('Retry-After', err.retryAfterSeconds);
      return res.status(429).json({ error: err.message, retryAfterSeconds: err.retryAfterSeconds });
    }
    return handleDbError(res, err, 'send code');
  }

  try {
    await sms.send(phone, `Your Cattle Marketplace code is ${otp.code}. It expires in ${OTP_TTL_SECONDS / 60} minutes. Never share this code.`);
  } catch (err) {
    console.error(`SMS to ${maskPhone(phone)} failed:`, (err as Error).message);
    await discardOtp(otp.id).catch(() => {});
    return res.status(502).json({ error: 'We could not send the SMS. Please check the number and try again.' });
  }

  // Same response whether or not the number has an account (no enumeration).
  res.json({
    sent: true,
    phone,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    // Local development only: echo the code so it can be typed in without a phone.
    ...(!IS_PRODUCTION && isDevSmsProvider() ? { devCode: otp.code } : {})
  });
});

/**
 * Step 2: verify the code. Existing users are signed in. New users get
 * `{ status: 'profile_required' }` and resubmit the same code with `profile`.
 */
authRouter.post('/auth/verify-otp', verifyOtpLimiter, async (req, res) => {
  const phone = parsePhone(req.body?.phone);
  if (!phone) return invalidPhone(res);
  const code = typeof req.body?.code === 'string' ? req.body.code.replace(/\s/g, '') : '';
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the 6-digit code from the SMS.' });

  try {
    const check = await checkOtp(phone, code);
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

    let user = await findUserByPhone(phone);
    if (!user) {
      if (!req.body?.profile) return res.json({ status: 'profile_required' });
      const { profile, errors } = parseProfile(req.body.profile);
      if (!profile) return res.status(400).json({ error: errors[0], details: errors });
      if (!(await consumeOtp(check.otpId))) return res.status(400).json({ error: 'This code was already used.', codeExpired: true });
      user = await createUser(phone, profile);
    } else {
      if (!(await consumeOtp(check.otpId))) return res.status(400).json({ error: 'This code was already used.', codeExpired: true });
      if (!user.verifiedPhone) user = await markPhoneVerified(user.id);
    }

    const token = await createSession(user.id, req.get('user-agent'), req.ip);
    setSessionCookie(res, token);
    res.json({ status: 'signed_in', user });
  } catch (err) {
    if ((err as any)?.code === '23505') {
      // Two sign-ups for the same phone raced; ask the user to retry.
      return res.status(409).json({ error: 'This number was just registered. Please sign in again.' });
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
