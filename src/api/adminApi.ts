import type { User, UserRole } from '../types';
import { request } from './listingsApi';

export interface AdminUserRow {
  user: User;
  createdAt: string;
  lastSeenAt?: string;
  listingsCount: number;
  suspendedAt?: string;
  suspendedReason?: string;
}

const enc = encodeURIComponent;

export const adminApi = {
  listUsers: (params: { q?: string; role?: UserRole | '' } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.role) qs.set('role', params.role);
    return request<AdminUserRow[]>(`/api/admin/users${qs.toString() ? `?${qs}` : ''}`);
  },
  setRole: (id: string, role: UserRole) =>
    request<AdminUserRow>(`/api/admin/users/${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  setSuspended: (id: string, suspended: boolean, reason?: string) =>
    request<AdminUserRow>(`/api/admin/users/${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ suspended, reason }) }),
  deleteUser: (id: string) => request<void>(`/api/admin/users/${enc(id)}`, { method: 'DELETE' }),
  verifySeller: (id: string) => request<User>(`/api/users/${enc(id)}/verify`, { method: 'POST' })
};
