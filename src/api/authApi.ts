import type { User } from '../types';
import { request } from './listingsApi';

export interface RequestOtpResult {
  sent: true;
  phone: string; // normalised E.164
  expiresInSeconds: number;
  resendAfterSeconds: number;
  devCode?: string; // local development only
}

export type VerifyOtpResult =
  | { status: 'signed_in'; user: User }
  | { status: 'profile_required' };

export interface SignupProfile {
  name: string;
  district: string;
  role: 'buyer' | 'seller';
}

export const authApi = {
  me: () => request<{ user: User | null }>('/api/auth/me'),

  requestOtp: (phone: string) =>
    request<RequestOtpResult>('/api/auth/request-otp', { method: 'POST', body: JSON.stringify({ phone }) }),

  verifyOtp: (phone: string, code: string, profile?: SignupProfile) =>
    request<VerifyOtpResult>('/api/auth/verify-otp', { method: 'POST', body: JSON.stringify({ phone, code, profile }) }),

  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),

  becomeSeller: () => request<{ user: User }>('/api/auth/become-seller', { method: 'POST' })
};
