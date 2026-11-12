import type { AppNotification, Conversation, Review, SavedSearch } from '../types';
import { request } from './listingsApi';

export interface Inbox {
  favorites: string[];
  savedSearches: SavedSearch[];
  conversations: Conversation[];
  notifications: AppNotification[];
}

const post = <T>(url: string, body?: unknown) =>
  request<T>(url, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

const enc = encodeURIComponent;

export const inboxApi = {
  load: () => request<Inbox>('/api/me/inbox'),

  // Favourites
  addFavorite: (cattleId: string) =>
    request<{ favoritesCount: number }>(`/api/me/favorites/${enc(cattleId)}`, { method: 'PUT' }),
  removeFavorite: (cattleId: string) =>
    request<{ favoritesCount: number }>(`/api/me/favorites/${enc(cattleId)}`, { method: 'DELETE' }),

  // Saved searches
  saveSearch: (input: { title: string; parameters: SavedSearch['parameters']; matchCount: number }) =>
    post<SavedSearch>('/api/me/saved-searches', input),
  setSearchAlerts: (id: string, notificationsEnabled: boolean) =>
    request<SavedSearch>(`/api/me/saved-searches/${enc(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ notificationsEnabled })
    }),
  deleteSearch: (id: string) => request<void>(`/api/me/saved-searches/${enc(id)}`, { method: 'DELETE' }),

  // Notifications
  markNotificationRead: (id: string) => post<void>(`/api/me/notifications/${enc(id)}/read`),
  markAllNotificationsRead: () => post<void>('/api/me/notifications/read-all'),

  // Conversations & offers
  startConversation: (cattleId: string) => post<Conversation>('/api/conversations', { cattleId }),
  sendMessage: (id: string, text: string) => post<Conversation>(`/api/conversations/${enc(id)}/messages`, { text }),
  makeOffer: (id: string, amount: number) => post<Conversation>(`/api/conversations/${enc(id)}/offers`, { amount }),
  acceptOffer: (id: string) => post<Conversation>(`/api/conversations/${enc(id)}/accept`),
  declineOffer: (id: string) => post<Conversation>(`/api/conversations/${enc(id)}/decline`),
  completeDeal: (id: string) => post<Conversation>(`/api/conversations/${enc(id)}/complete`),
  markConversationRead: (id: string) => post<void>(`/api/conversations/${enc(id)}/read`),

  // Reviews
  listReviews: () => request<Review[]>('/api/reviews'),
  createReview: (input: { cattleId: string; rating: number; comment: string }) =>
    post<{ review: Review; sellerRating: number; sellerReviewCount: number }>('/api/reviews', input)
};
