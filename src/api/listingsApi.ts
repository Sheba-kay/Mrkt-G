import type { CattleListing, User } from '../types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: string[],
    /** Per-field messages from server validation, for inline form errors. */
    public fields?: Record<string, string>
  ) {
    super(message);
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.error || `Request failed (${res.status})`, res.status, body.details, body.fields);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export type NewListingPayload = Omit<CattleListing, 'seller' | 'views' | 'favoritesCount' | 'inquiriesCount' | 'createdAt' | 'updatedAt'>;
export type ListingCounter = 'views' | 'favorites' | 'inquiries';

export const listingsApi = {
  list: () => request<CattleListing[]>('/api/listings'),

  get: (id: string) => request<CattleListing>(`/api/listings/${encodeURIComponent(id)}`),

  create: (listing: NewListingPayload) =>
    request<CattleListing>('/api/listings', { method: 'POST', body: JSON.stringify(listing) }),

  update: (id: string, updates: Partial<CattleListing>) => {
    // Never send server-managed fields back.
    const { seller, sellerId, views, favoritesCount, inquiriesCount, createdAt, updatedAt, id: _id, ...rest } = updates;
    return request<CattleListing>(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(rest)
    });
  },

  remove: (id: string) => request<void>(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  bumpCounter: (id: string, counter: ListingCounter, delta: 1 | -1 = 1) =>
    request<void>(`/api/listings/${encodeURIComponent(id)}/counters`, {
      method: 'POST',
      body: JSON.stringify({ counter, delta })
    }),

  verifySeller: (userId: string) =>
    request<User>(`/api/users/${encodeURIComponent(userId)}/verify`, { method: 'POST' })
};
