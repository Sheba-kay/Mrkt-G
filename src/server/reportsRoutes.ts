import express from 'express';
import {
  listReports,
  createReport,
  closeReport,
  removeListingForReport,
  getAdminStats,
  ReportAlreadyClosedError,
  type NewReport
} from './reportsRepo.ts';
import { handleDbError, ID_PATTERN } from './db.ts';

// NOTE: no authentication yet — reporterId / resolvedBy are trusted from the
// request body, and moderation routes are open. Gate them by role once auth lands.

const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v);
const isText = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

function validateNewReport(body: any): { value?: NewReport; errors: string[] } {
  const errors: string[] = [];
  if (!body || typeof body !== 'object') return { errors: ['Request body must be a JSON object.'] };

  if (body.id !== undefined && !isId(body.id)) errors.push('id must be 1-64 letters, digits, - or _.');
  if (!isId(body.reporterId)) errors.push('reporterId is required.');
  if (!isId(body.sellerId)) errors.push('sellerId is required.');
  if (body.cattleId !== undefined && body.cattleId !== null && !isId(body.cattleId)) errors.push('cattleId is invalid.');
  if (body.cattleTitle !== undefined && body.cattleTitle !== null && !isText(body.cattleTitle, 255)) {
    errors.push('cattleTitle must be at most 255 characters.');
  }
  if (!isText(body.reason, 150)) errors.push('reason is required (max 150 characters).');
  if (!isText(body.details, 5000)) errors.push('details are required (max 5000 characters).');

  if (errors.length) return { errors };
  return {
    errors,
    value: {
      id: body.id,
      reporterId: body.reporterId,
      sellerId: body.sellerId,
      cattleId: body.cattleId ?? undefined,
      cattleTitle: body.cattleTitle?.trim() || undefined,
      reason: body.reason.trim(),
      details: body.details.trim()
    }
  };
}

const optionalResolver = (body: any): string | undefined => (isId(body?.resolvedBy) ? body.resolvedBy : undefined);

export const reportsRouter = express.Router();

reportsRouter.get('/reports', async (_req, res) => {
  try {
    res.json(await listReports());
  } catch (err) {
    handleDbError(res, err, 'load reports');
  }
});

reportsRouter.post('/reports', async (req, res) => {
  const { value, errors } = validateNewReport(req.body);
  if (!value) return res.status(400).json({ error: 'Invalid report.', details: errors });
  try {
    res.status(201).json(await createReport(value));
  } catch (err) {
    handleDbError(res, err, 'submit report');
  }
});

// Close a report with no side effects: { action: 'resolve' | 'dismiss', resolvedBy? }
reportsRouter.post('/reports/:id/close', async (req, res) => {
  const action = req.body?.action;
  if (action !== 'resolve' && action !== 'dismiss') {
    return res.status(400).json({ error: "action must be 'resolve' or 'dismiss'." });
  }
  try {
    const report = await closeReport(req.params.id, action === 'resolve' ? 'resolved' : 'dismissed', optionalResolver(req.body));
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    res.json(report);
  } catch (err) {
    handleDbError(res, err, 'close report');
  }
});

// Remove the reported listing, resolve related reports, and notify the seller.
reportsRouter.post('/reports/:id/remove-listing', async (req, res) => {
  try {
    const result = await removeListingForReport(req.params.id, optionalResolver(req.body));
    if (!result) return res.status(404).json({ error: 'Report not found.' });
    res.json(result);
  } catch (err) {
    if (err instanceof ReportAlreadyClosedError) {
      return res.status(409).json({ error: err.message, report: err.report });
    }
    handleDbError(res, err, 'remove listing for report');
  }
});

reportsRouter.get('/admin/stats', async (_req, res) => {
  try {
    res.json(await getAdminStats());
  } catch (err) {
    handleDbError(res, err, 'load admin statistics');
  }
});
