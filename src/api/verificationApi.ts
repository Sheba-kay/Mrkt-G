import { request } from './listingsApi';

export interface VerificationRequestSummary {
  id: string;
  userId: string;
  status: 'pending' | 'approved' | 'rejected';
  fullNameOnId: string;
  ninLast4: string;
  mobileMoneyNumber: string;
  mobileMoneyName?: string;
  rejectionReason?: string;
  reviewedAt?: string;
  documentsPurged: boolean;
  createdAt: string;
}

export interface MyVerification {
  level: 0 | 1 | 2;
  emailVerified: boolean;
  phoneVerified: boolean;
  idVerified: boolean;
  phone: string;
  latestRequest: VerificationRequestSummary | null;
}

export interface VerificationSubmission {
  fullName: string;
  nin: string;
  mobileMoneyNumber: string;
  idFront: string; // data URLs
  idBack: string;
  selfie: string;
  consent: boolean;
}

export interface AdminVerificationRequest extends VerificationRequestSummary {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    district: string;
    phoneVerified: boolean;
    emailVerified: boolean;
    suspended: boolean;
    memberSince: string;
    listingsCount: number;
  };
  mobileMoneyIsAccountPhone: boolean;
  reviewerName?: string;
  documents: { id: string; kind: 'id_front' | 'id_back' | 'selfie' }[];
  /** Other accounts that submitted the same National ID number. */
  sameIdAccounts: { id: string; name: string; email: string }[];
}

export interface VerificationEvent {
  id: string;
  action: string;
  note?: string;
  actorName?: string;
  createdAt: string;
}

const post = <T>(url: string, body?: unknown) =>
  request<T>(url, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
const enc = encodeURIComponent;

export const verificationApi = {
  me: () => request<MyVerification>('/api/verification/me'),
  submit: (s: VerificationSubmission) => post<VerificationRequestSummary>('/api/verification/requests', s),

  // Admin
  list: (status: 'pending' | 'approved' | 'rejected' = 'pending') =>
    request<AdminVerificationRequest[]>(`/api/admin/verification/requests?status=${status}`),
  documentUrl: (docId: string) => `/api/admin/verification/documents/${enc(docId)}`,
  approve: (id: string, body: { idMatchesName: boolean; selfieMatchesId: boolean; mobileMoneyNameMatches: boolean; mobileMoneyName: string; note?: string }) =>
    post<{ ok: true }>(`/api/admin/verification/requests/${enc(id)}/approve`, body),
  reject: (id: string, reason: string) => post<{ ok: true }>(`/api/admin/verification/requests/${enc(id)}/reject`, { reason }),
  setPhone: (userId: string, confirmed: boolean, note: string) =>
    post<{ ok: true }>(`/api/admin/verification/users/${enc(userId)}/phone`, { confirmed, note }),
  revoke: (userId: string, reason: string) => post<{ ok: true }>(`/api/admin/verification/users/${enc(userId)}/revoke`, { reason }),
  events: (userId: string) => request<VerificationEvent[]>(`/api/admin/verification/users/${enc(userId)}/events`)
};
