import type express from 'express';

/**
 * Minimal fixed-window rate limiter (in-memory, single instance only — use a
 * shared store such as Redis if the server is ever scaled out).
 */
export function rateLimit({
  windowMs,
  max,
  key = req => req.ip || req.socket.remoteAddress || 'unknown',
  message = 'Too many requests. Please try again shortly.'
}: {
  windowMs: number;
  max: number;
  key?: (req: express.Request) => string;
  message?: string;
}): express.RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits) if (entry.resetAt <= now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count++;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', retryAfter);
      return res.status(429).json({ error: message, retryAfterSeconds: retryAfter });
    }
    next();
  };
}
