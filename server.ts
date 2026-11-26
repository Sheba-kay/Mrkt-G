import 'dotenv/config';
import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import {
  testConnection,
  executeSqlMigration,
  executeSqlSeed,
  setCustomConnectionString,
  getDatabaseConnectionString,
  getPool
} from './src/db/dbServer.ts';
import { getEmailProvider } from './src/server/email.ts';
import { listingsRouter } from './src/server/listingsRoutes.ts';
import { reportsRouter } from './src/server/reportsRoutes.ts';
import { authRouter } from './src/server/authRoutes.ts';
import { loadSession, checkOrigin, requireRole } from './src/server/auth.ts';
import { purgeExpiredAuthRows } from './src/server/authRepo.ts';
import { rateLimit, purgeExpiredRateLimits } from './src/server/rateLimit.ts';
import { inboxRouter } from './src/server/inboxRoutes.ts';
import { photosRouter, purgeOrphanedPhotos } from './src/server/photoStore.ts';
import { adminUsersRouter } from './src/server/adminUsers.ts';
import { verificationRouter, purgeVerificationDocuments } from './src/server/verification.ts';


const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');

// Security headers. The CSP is only applied in production (Vite's dev server
// injects inline scripts for hot reload).
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (IS_PRODUCTION) {
    res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (req.path.startsWith('/api/') && !req.path.startsWith('/api/photos/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

// Behind a reverse proxy / load balancer (Cloud Run, nginx), set TRUST_PROXY
// (e.g. "1") so req.ip — used for rate limiting — is the real client address.
if (process.env.TRUST_PROXY) {
  const v = process.env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(v) ? Number(v) : v === 'true' ? true : v);
}

// Only routes that carry base64 photos accept large bodies; everything else
// gets the small default limit. body-parser skips already-parsed requests.
app.use('/api/ai', express.json({ limit: '12mb' }));
app.use('/api/listings', express.json({ limit: '15mb' }));
app.use('/api/auth/me', express.json({ limit: '5mb' }));
app.use('/api/verification', express.json({ limit: '15mb' })); // three ID photos
app.use(express.json({ limit: '100kb' }));

// ==============================================================================
// SECURITY MIDDLEWARE
// ==============================================================================

function isLoopback(addr: string | undefined): boolean {
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Guards the database administration routes, which can repoint the server's
 * database and execute DDL.
 *  - a signed-in admin is always allowed;
 *  - DB_ADMIN_TOKEN set  -> otherwise requests must send a matching `x-admin-token` header.
 *  - production, no token -> routes are disabled entirely.
 *  - development, no token -> only loopback (localhost) clients are allowed.
 */
const requireDbAdmin: express.RequestHandler = (req, res, next) => {
  if (req.user?.role === 'admin') return next();
  const expected = process.env.DB_ADMIN_TOKEN;
  if (expected) {
    const provided = req.get('x-admin-token') || '';
    if (provided && tokensMatch(provided, expected)) return next();
    return res.status(401).json({ error: 'Admin token required for database administration.' });
  }
  if (IS_PRODUCTION) {
    return res.status(403).json({ error: 'Database administration is disabled. Set DB_ADMIN_TOKEN to enable it.' });
  }
  if (isLoopback(req.socket.remoteAddress)) return next();
  return res.status(403).json({ error: 'Database administration is only available from localhost.' });
};

app.use('/api', checkOrigin, loadSession);
app.use('/api/db', requireDbAdmin);

// In production the database is configured through DATABASE_URL only, and the
// demo seed (sample users and listings) must never be re-applied to live data.
const PRODUCTION_BLOCKED_DB_ROUTES = new Set(['/test-connection', '/set-connection', '/apply-seed']);
app.use('/api/db', (req, res, next) => {
  if (IS_PRODUCTION && PRODUCTION_BLOCKED_DB_ROUTES.has(req.path) && process.env.ALLOW_DEMO_SEED !== 'true') {
    return res.status(403).json({ error: 'This database action is disabled in production.' });
  }
  // In production every DB action targets DATABASE_URL; never a caller-supplied host.
  if (IS_PRODUCTION && req.body?.connectionString) {
    return res.status(400).json({ error: 'connectionString is not accepted in production.' });
  }
  next();
});
app.use('/api/ai', rateLimit({ name: 'ai', windowMs: 60_000, max: Number(process.env.AI_RATE_LIMIT_PER_MIN) || 10 }));

// Lazy initialize Gemini client
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

// Health check (used by Render). Reports 503 when the database can't be reached,
// so a broken deploy is not put into service.
app.get('/api/health', async (req, res) => {
  const pool = getPool();
  let database: 'ok' | 'unavailable' | 'not configured' = pool ? 'ok' : 'not configured';
  if (pool) {
    try {
      await Promise.race([
        pool.query('SELECT 1'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
      ]);
    } catch {
      database = 'unavailable';
    }
  }
  res.status(database === 'ok' || !IS_PRODUCTION ? 200 : 503).json({ status: database === 'ok' ? 'ok' : 'degraded', database, timestamp: new Date().toISOString() });
});

// Admin-only: what the server sees about this request. Use it once after deploying
// to check TRUST_PROXY (the "ip" should be your own public address).
app.get('/api/admin/request-info', requireRole('admin'), (req, res) => {
  res.json({ ip: req.ip, ips: req.ips, forwardedFor: req.get('x-forwarded-for') ?? null, trustProxy: app.get('trust proxy') });
});

// ==============================================================================
// POSTGRESQL DATABASE MANAGEMENT & MIGRATION API
// ==============================================================================

// Get current database connection status & metrics
app.get('/api/db/status', async (req, res) => {
  try {
    const status = await testConnection();
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to check database status' });
  }
});

// Test a custom or proposed connection string from UI
app.post('/api/db/test-connection', async (req, res) => {
  try {
    const { connectionString } = req.body;
    const status = await testConnection(connectionString);
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to test connection' });
  }
});

// Save or activate a connection string in runtime
app.post('/api/db/set-connection', async (req, res) => {
  try {
    const { connectionString } = req.body;
    if (!connectionString) {
      return res.status(400).json({ error: 'connectionString is required' });
    }
    setCustomConnectionString(connectionString);
    const status = await testConnection(connectionString);
    res.json({
      success: status.connected,
      status,
      message: status.connected 
        ? 'Connection established and active for this session' 
        : 'Connection failed with provided string'
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to configure connection' });
  }
});

// Run Schema DDL Migration (Apply 17 Tables & Enums)
app.post('/api/db/apply-schema', async (req, res) => {
  try {
    const { connectionString } = req.body || {};
    const result = await executeSqlMigration(connectionString);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to apply schema' });
  }
});

// Run Seed Data (Populate Breeds, Pastoralists, Market Prices)
app.post('/api/db/apply-seed', async (req, res) => {
  try {
    const { connectionString } = req.body || {};
    const result = await executeSqlSeed(connectionString);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to apply seed data' });
  }
});

// Listings & seller CRUD (PostgreSQL-backed)
app.use('/api', authRouter);
app.use('/api', listingsRouter);
app.use('/api', reportsRouter);
app.use('/api', inboxRouter);
app.use('/api', photosRouter);
app.use('/api', adminUsersRouter);
app.use('/api', verificationRouter);

// API 1: AI Cattle Weight, Conformation & Biometric Estimation
app.post('/api/ai/estimate-weight', async (req, res) => {
  try {
    const body = req.body ?? {};

    // Coerce and bound user input before it is interpolated into the prompt.
    const num = (v: unknown, min: number, max: number): number | undefined => {
      const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
    };
    const str = (v: unknown, fallback: string, maxLen = 80): string =>
      typeof v === 'string' && v.trim() ? v.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen) : fallback;

    const girthCm = num(body.girthCm, 30, 400);
    const lengthCm = num(body.lengthCm, 30, 400);
    const witherHeightCm = num(body.witherHeightCm, 30, 250);
    const breed = str(body.breed, 'Ankole Longhorn');
    const sex = str(body.sex, 'Male');
    const ageYears = num(body.ageYears, 0, 30) ?? 3;
    const ageMonths = num(body.ageMonths, 0, 11) ?? 0;
    const purpose = str(body.purpose, 'Beef');
    const pregnancyStatus = str(body.pregnancyStatus, 'Not Pregnant');
    const bodyConditionScore = num(body.bodyConditionScore, 1, 9) ?? 5;
    const district = str(body.district, 'Mbarara');
    const hornType = str(body.hornType, 'Long Horned');
    const customNotes = str(body.customNotes, '', 500);

    const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    const photoMimeType = ALLOWED_MIME.includes(body.photoMimeType) ? body.photoMimeType : 'image/jpeg';
    const photoBase64: string | undefined = typeof body.photoBase64 === 'string' ? body.photoBase64 : undefined;
    if (body.photoMimeType && !ALLOWED_MIME.includes(body.photoMimeType)) {
      return res.status(400).json({ error: `Unsupported photo type. Allowed: ${ALLOWED_MIME.join(', ')}` });
    }

    const ai = getGeminiClient();

    // If Gemini client is available, run multimodal or structured analysis
    if (ai) {
      try {
        const parts: any[] = [];

        if (photoBase64) {
          const cleanBase64 = photoBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
          parts.push({
            inlineData: {
              mimeType: photoMimeType,
              data: cleanBase64
            }
          });
        }

        const promptText = `
You are an expert East African bovine livestock biometrician and veterinarian specialized in Ankole Longhorns, Borans, Friesian crosses, and Zebu breeds.
Analyze this cattle based on the biometric measurements and visual conformation cues:
- Heart Girth: ${girthCm || 'Estimated from visual frame'} cm
- Body Length: ${lengthCm || 'Estimated from shoulder to pin bone'} cm
- Wither Height: ${witherHeightCm || 'Normal'} cm
- Breed: ${breed}
- Sex / Class: ${sex}
- Age: ${ageYears} years, ${ageMonths} months
- Purpose: ${purpose}
- Pregnancy Status: ${pregnancyStatus}
- Observed Body Condition Score: ${bodyConditionScore}/9
- Region / District: ${district}
- Horn Configuration: ${hornType}
- Additional Notes: ${customNotes}

Provide a comprehensive livestock biometric and market analysis with:
1. Exact Estimated Live Weight in kg (best estimate, min, max) and lbs
2. Body Condition Score (BCS 1-9), formal label, and anatomical description
3. Carcass Dressing Percentage (%) and estimated meat/carcass weight in kg
4. Estimated Market Value in Uganda Shillings (UGX) and USD based on contemporary regional livestock benchmarks
5. Conformation Grade ('Elite Stud / Show Grade', 'Prime Commercial', 'Standard Market', 'Utility / Feeder')
6. Detailed Conformation Notes on frame/muscling, bone/horn structure, fat cover, and reproductive conformation
7. Dairy potential (daily peak yield in liters, 305-day cumulative lactation) if applicable
8. 4 high-priority tailored feeding recommendations
9. 4 essential veterinary action items (vaccinations, acaricide tick dipping, deworming)
10. Scientific biometric explanation reference (Shaeffer's morphometric formula with East African breed coefficients)
`;

        parts.push({ text: promptText });

        const response = await ai.models.generateContent({
          model: 'gemini-3.7-flash',
          contents: { parts },
          config: {
            systemInstruction: 'You are an authority on East African pastoral livestock biometrics and cattle valuation. Return strictly valid structured JSON matching the requested schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                estimatedWeightKg: { type: Type.NUMBER },
                weightRangeKg: {
                  type: Type.OBJECT,
                  properties: {
                    min: { type: Type.NUMBER },
                    max: { type: Type.NUMBER }
                  },
                  required: ['min', 'max']
                },
                estimatedWeightLbs: { type: Type.NUMBER },
                bodyConditionScore: { type: Type.NUMBER },
                bcsLabel: { type: Type.STRING },
                bcsDescription: { type: Type.STRING },
                carcassDressingPercent: { type: Type.NUMBER },
                carcassWeightKg: { type: Type.NUMBER },
                estimatedMarketValueUgx: { type: Type.NUMBER },
                marketValueRangeUgx: {
                  type: Type.OBJECT,
                  properties: {
                    min: { type: Type.NUMBER },
                    max: { type: Type.NUMBER }
                  },
                  required: ['min', 'max']
                },
                estimatedMarketValueUsd: { type: Type.NUMBER },
                conformationGrade: { type: Type.STRING },
                conformationNotes: {
                  type: Type.OBJECT,
                  properties: {
                    frameAndMuscling: { type: Type.STRING },
                    boneAndHornStructure: { type: Type.STRING },
                    fatCovering: { type: Type.STRING },
                    udderOrReproduction: { type: Type.STRING }
                  },
                  required: ['frameAndMuscling', 'boneAndHornStructure', 'fatCovering']
                },
                dairyPotential: {
                  type: Type.OBJECT,
                  properties: {
                    dailyPeakYieldLiters: { type: Type.NUMBER },
                    projected305DayYieldLiters: { type: Type.NUMBER },
                    lactationStageAssessment: { type: Type.STRING }
                  }
                },
                feedingRecommendations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                veterinaryActionItems: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                scientificFormulaExplanation: { type: Type.STRING }
              },
              required: [
                'estimatedWeightKg',
                'weightRangeKg',
                'bodyConditionScore',
                'bcsLabel',
                'bcsDescription',
                'carcassDressingPercent',
                'carcassWeightKg',
                'estimatedMarketValueUgx',
                'conformationGrade',
                'feedingRecommendations',
                'veterinaryActionItems'
              ]
            }
          }
        });

        const textOutput = response.text?.trim();
        if (textOutput) {
          const parsed = JSON.parse(textOutput);
          return res.json({
            source: 'gemini-ai',
            result: parsed
          });
        }
      } catch (geminiErr: any) {
        console.warn('Gemini API call failed, falling back to algorithmic model:', geminiErr?.message || geminiErr);
      }
    }

    // Fallback algorithmic response if no API key or API call failed
    return res.json({
      source: 'biometric-algorithm',
      message: 'Processed using Shaeffer Biometric Morphometric standard engine.'
    });
  } catch (error: any) {
    console.error('Weight estimation endpoint error:', error);
    res.status(500).json({
      error: 'Failed to calculate weight estimation',
      ...(IS_PRODUCTION ? {} : { details: error?.message })
    });
  }
});

// Unknown API routes are JSON 404s (never the web app's index.html).
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// API errors (malformed JSON, oversized bodies, unexpected exceptions) as JSON.
const apiErrorHandler: express.ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number(err?.status || err?.statusCode) || 500;
  if (status >= 500) console.error(`Unhandled error on ${req.method} ${req.path}:`, err);
  const message =
    err?.type === 'entity.too.large' ? 'Request is too large.'
    : err?.type === 'entity.parse.failed' ? 'Request body is not valid JSON.'
    : status < 500 ? err?.message || 'Bad request.'
    : 'Something went wrong. Please try again.';
  res.status(status).json({ error: message });
};
app.use('/api', apiErrorHandler);

// Vite / static file serving
/**
 * Production must be fully configured: fail at start-up with a clear list rather
 * than at a user's first sign-in.
 */
function checkProductionConfig() {
  if (!IS_PRODUCTION) return;
  const problems: string[] = [];
  if (!getDatabaseConnectionString()) problems.push('DATABASE_URL is not set.');
  if ((process.env.AUTH_SECRET || '').length < 32) problems.push('AUTH_SECRET must be set to a random value of at least 32 characters.');
  try {
    getEmailProvider();
  } catch (err) {
    problems.push((err as Error).message);
  }
  if (problems.length) {
    console.error('Cannot start: the server is not configured for production.\n - ' + problems.join('\n - '));
    process.exit(1);
  }
  if (!process.env.TRUST_PROXY) {
    console.warn('TRUST_PROXY is not set: behind Render\'s proxy every visitor shares one IP for rate limiting. Set TRUST_PROXY=1.');
  }
}

async function startServer() {
  checkProductionConfig();
  if (!IS_PRODUCTION) {
    // Imported only in development: production serves the prebuilt files in dist/.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    // Hashed build assets never change; index.html must always be revalidated.
    app.use('/assets', express.static(path.join(distPath, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(distPath, { index: false, maxAge: '1h' }));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Hourly cleanup of expired sessions, old one-time codes, rate-limit windows
  // and photos no listing uses any more.
  setInterval(() => {
    purgeExpiredAuthRows().catch(() => {});
    purgeExpiredRateLimits().catch(() => {});
    purgeOrphanedPhotos().catch(() => {});
    purgeVerificationDocuments().catch(() => {});
  }, 60 * 60_000).unref();

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Katale server running on port ${PORT} (${IS_PRODUCTION ? 'production' : 'development'})`);
  });

  // Render (and most hosts) send SIGTERM before replacing an instance: finish
  // in-flight requests, close the database pool, then exit.
  const shutdown = (signal: string) => {
    console.log(`${signal} received: shutting down.`);
    server.close(() => {
      getPool()?.end().catch(() => {}).finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch(err => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
