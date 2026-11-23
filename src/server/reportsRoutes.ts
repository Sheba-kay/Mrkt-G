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
import { requireAuth, requireRole } from './auth.ts';
import { cleanText, validateReport } from '../shared/validation.ts';

// Any signed-in user may file a report (as themselves). Reading reports,
// moderating them and the admin statistics are admin-only.

const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v);
const isText = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

function validateNewReport(body: any): { value?: NewReport; errors: string[]; fields?: Record<string, string> } {
  const errors: string[] = [];
  if (!body || typeof body !== 'object') return { errors: ['Request body must be a JSON object.'] };
  const fields = validateReport(body) as Record<string, string>;

  if (body.id !== undefined && !isId(body.id)) errors.push('id must be 1-64 letters, digits, - or _.');
  if (!isId(body.sellerId)) errors.push('sellerId is required.');
  if (body.cattleId !== undefined && body.cattleId !== null && !isId(body.cattleId)) errors.push('cattleId is invalid.');
  if (body.cattleTitle !== undefined && body.cattleTitle !== null && !isText(body.cattleTitle, 255)) {
    errors.push('cattleTitle must be at most 255 characters.');
  }
  errors.push(...Object.values(fields));

  if (errors.length) return { errors, fields };
  return {
    errors,
    value: {
      id: body.id,
      reporterId: '', // set from the session by the route
      sellerId: body.sellerId,
      cattleId: body.cattleId ?? undefined,
      cattleTitle: body.cattleTitle?.trim() || undefined,
      reason: body.reason.trim(),
      details: cleanText(body.details, true)
    }
  };
}


export const reportsRouter = express.Router();

reportsRouter.get('/reports', requireRole('admin'), async (_req, res) => {
  try {
    res.json(await listReports());
  } catch (err) {
    handleDbError(res, err, 'load reports');
  }
});

reportsRouter.post('/reports', requireAuth, async (req, res) => {
  const { value, errors, fields } = validateNewReport(req.body);
  if (!value) return res.status(400).json({ error: errors[0] ?? 'Invalid report.', details: errors, fields });
  if (value.sellerId === req.user!.id) return res.status(400).json({ error: 'You cannot report yourself.' });
  try {
    res.status(201).json(await createReport({ ...value, reporterId: req.user!.id }));
  } catch (err) {
    handleDbError(res, err, 'submit report');
  }
});

// Close a report with no side effects: { action: 'resolve' | 'dismiss' }
reportsRouter.post('/reports/:id/close', requireRole('admin'), async (req, res) => {
  const action = req.body?.action;
  if (action !== 'resolve' && action !== 'dismiss') {
    return res.status(400).json({ error: "action must be 'resolve' or 'dismiss'." });
  }
  try {
    const report = await closeReport(req.params.id, action === 'resolve' ? 'resolved' : 'dismissed', req.user!.id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    res.json(report);
  } catch (err) {
    handleDbError(res, err, 'close report');
  }
});

// Remove the reported listing, resolve related reports, and notify the seller.
reportsRouter.post('/reports/:id/remove-listing', requireRole('admin'), async (req, res) => {
  try {
    const result = await removeListingForReport(req.params.id, req.user!.id);
    if (!result) return res.status(404).json({ error: 'Report not found.' });
    res.json(result);
  } catch (err) {
    if (err instanceof ReportAlreadyClosedError) {
      return res.status(409).json({ error: err.message, report: err.report });
    }
    handleDbError(res, err, 'remove listing for report');
  }
});

reportsRouter.get('/admin/stats', requireRole('admin'), async (_req, res) => {
  try {
    res.json(await getAdminStats());
  } catch (err) {
    handleDbError(res, err, 'load admin statistics');
  }
});
