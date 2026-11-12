import type { AdminStats, AppNotification, Report } from '../types';
import { request } from './listingsApi';

export interface NewReportPayload {
  id: string;
  reporterId: string;
  sellerId: string;
  cattleId?: string;
  cattleTitle?: string;
  reason: string;
  details: string;
}

export interface RemoveListingResult {
  resolvedReports: Report[];
  removedListingId: string | null;
  notification: AppNotification;
}

export const reportsApi = {
  list: () => request<Report[]>('/api/reports'),

  create: (report: NewReportPayload) =>
    request<Report>('/api/reports', { method: 'POST', body: JSON.stringify(report) }),

  close: (id: string, action: 'resolve' | 'dismiss', resolvedBy?: string) =>
    request<Report>(`/api/reports/${encodeURIComponent(id)}/close`, {
      method: 'POST',
      body: JSON.stringify({ action, resolvedBy })
    }),

  removeListing: (id: string, resolvedBy?: string) =>
    request<RemoveListingResult>(`/api/reports/${encodeURIComponent(id)}/remove-listing`, {
      method: 'POST',
      body: JSON.stringify({ resolvedBy })
    }),

  adminStats: () => request<AdminStats>('/api/admin/stats')
};
