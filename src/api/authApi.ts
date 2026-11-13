import type { User } from '../types';
import { request } from './listingsApi';

export interface RequestOtpResult {
  sent: true;
  email: string; // normalised (lower-case)
  expiresInSeconds: number;
  resendAfterSeconds: number;
  devCode?: string; // local development only
}

export type VerifyOtpResult =
  | { status: 'signed_in'; user: User }
  | { status: 'profile_required' };

export interface ProfileUpdate {
  name?: string;
  phone?: string;
  district?: string;
  farmName?: string | null;
  bio?: string | null;
  /** data: URL of a new photo, or null to remove it. Omit to keep the current one. */
  avatar?: string | null;
}

export interface SignupProfile {
  name: string;
  /** Contact number shown to buyers/sellers. */
  phone: string;
  district: string;
  role: 'buyer' | 'seller';
}

export const authApi = {
  me: () => request<{ user: User | null }>('/api/auth/me'),

  requestOtp: (email: string) =>
    request<RequestOtpResult>('/api/auth/request-otp', { method: 'POST', body: JSON.stringify({ email }) }),

  verifyOtp: (email: string, code: string, profile?: SignupProfile) =>
    request<VerifyOtpResult>('/api/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, code, profile }) }),

  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),

  becomeSeller: () => request<{ user: User }>('/api/auth/become-seller', { method: 'POST' }),

  updateProfile: (update: ProfileUpdate) =>
    request<{ user: User }>('/api/auth/me', { method: 'PATCH', body: JSON.stringify(update) })
};
