import type express from 'express';
import type { User, UserRole } from '../types.ts';
import { getSessionUser, SESSION_TTL_SECONDS } from './authRepo.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by `loadSession` when the request carries a valid session cookie. */
      user?: User;
    }
  }
}

export const SESSION_COOKIE = 'mrkt_session';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function readCookie(req: express.Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function readSessionToken(req: express.Request): string | undefined {
  const token = readCookie(req, SESSION_COOKIE);
  return token && /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : undefined;
}

export function setSessionCookie(res: express.Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS * 1000
  });
}

export function clearSessionCookie(res: express.Response) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: IS_PRODUCTION, sameSite: 'lax', path: '/' });
}

/** Attach `req.user` from the session cookie. Never fails the request. */
export const loadSession: express.RequestHandler = async (req, _res, next) => {
  const token = readSessionToken(req);
  if (token) {
    try {
      req.user = (await getSessionUser(token)) ?? undefined;
    } catch (err) {
      // DB unavailable etc.: treat as signed out rather than failing public routes.
      console.warn('Session lookup failed:', (err as Error)?.message);
    }
  }
  next();
};

/**
 * Defence in depth against CSRF (the cookie is already SameSite=Lax): reject
 * state-changing requests whose Origin header names a different host.
 */
export const checkOrigin: express.RequestHandler = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next();
  try {
    if (new URL(origin).host === req.get('host')) return next();
  } catch {
    // fall through
  }
  return res.status(403).json({ error: 'Cross-origin request rejected.' });
};

export const requireAuth: express.RequestHandler = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
};

export function requireRole(...roles: UserRole[]): express.RequestHandler {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this.' });
    }
    next();
  };
}

export const isAdmin = (req: express.Request) => req.user?.role === 'admin';
