export type CattleType = 'Bull' | 'Cow' | 'Heifer' | 'Calf' | 'Steer' | 'Breeding Stock';

export type CattleSex = 'Male' | 'Female';

export type ListingStatus = 'active' | 'pending' | 'sold' | 'paused' | 'rejected' | 'reported';

export type UserRole = 'buyer' | 'seller' | 'admin';

export type VerificationStatus = 'verified' | 'pending' | 'unverified';

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  verifiedPhone: boolean;
  /** Signed in with an emailed code at least once. */
  verifiedEmail?: boolean;
  /** 0 = account only, 1 = contact verified (email + phone), 2 = ID verified. */
  verificationLevel?: 0 | 1 | 2;
  /** Suspended by an administrator (can't sign in; listings hidden). */
  suspended?: boolean;
  verifiedId: boolean;
  avatar: string;
  location: string;
  district: string;
  memberSince: string;
  activeListingsCount: number;
  soldListingsCount: number;
  rating: number;
  reviewCount: number;
  bio?: string;
  farmName?: string;
}

export interface CattleListing {
  id: string;
  sellerId: string;
  seller: User;
  title: string;
  type: CattleType;
  breed: string;
  sex: CattleSex;
  ageYears: number;
  ageMonths?: number;
  weightKg: number;
  price: number; // in UGX
  negotiable: boolean;
  district: string;
  subcounty: string;
  distanceKm?: number;
  photos: string[];
  videoUrl?: string;
  description: string;
  healthStatus: string;
  vaccinationStatus: string;
  horns: 'Long Horned' | 'Polled (Hornless)' | 'Standard Horns' | 'Dehorned';
  purpose: 'Dairy' | 'Beef' | 'Breeding' | 'Dual Purpose';
  pregnancyStatus?: string; // e.g. 'Pregnant (4 Months)', 'Open / Not In Calf', 'N/A'
  calvingHistory?: string; // e.g. '2 Previous Calves', 'Maiden Heifer'
  breedingStatus?: string; // e.g. 'Proven Stud', 'AI Sired', 'Virgin'
  dailyMilkYieldLiters?: number; // for dairy cows
  status: ListingStatus;
  views: number;
  favoritesCount: number;
  inquiriesCount: number;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BreedInfo {
  id: string;
  name: string;
  origin: string;
  primaryUse: 'Beef' | 'Dairy' | 'Dual Purpose' | 'Cultural & Beef';
  horns: string;
  climateTolerance: string;
  typicalWeightKg: string;
  description: string;
  image: string;
}

export interface SavedSearch {
  id: string;
  userId: string;
  title: string;
  parameters: {
    type?: CattleType | '';
    breed?: string;
    sex?: CattleSex | '';
    minPrice?: number;
    maxPrice?: number;
    district?: string;
    maxDistance?: number;
    verifiedOnly?: boolean;
    query?: string;
  };
  notificationsEnabled: boolean;
  matchCount: number;
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  type: 'text' | 'offer' | 'offer_accepted' | 'offer_declined' | 'system';
  offerAmount?: number;
  timestamp: string;
}

export interface Conversation {
  id: string;
  cattleId: string;
  cattle: {
    id: string;
    title: string;
    price: number;
    photo: string;
    type: CattleType;
    district: string;
    breed: string;
    status: ListingStatus;
  };
  buyerId: string;
  buyerName: string;
  buyerAvatar: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  lastMessage: string;
  updatedAt: string;
  unreadCountBuyer: number;
  unreadCountSeller: number;
  dealStatus: 'inquiring' | 'offer_made' | 'deal_accepted' | 'deal_declined' | 'deal_completed';
  currentOffer?: number;
  /** User who made the current offer (only the other party may accept/decline). */
  currentOfferBy?: string;
  /** The buyer has reviewed this (completed) deal. */
  reviewed?: boolean;
  messages: Message[];
}

export interface Review {
  id: string;
  reviewerId: string;
  reviewerName: string;
  reviewerAvatar: string;
  reviewerRole: string;
  sellerId: string;
  cattleId: string;
  cattleTitle: string;
  rating: number;
  comment: string;
  date: string;
  verifiedDeal: boolean;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  cattleId?: string;
  cattleTitle?: string;
  sellerId: string;
  sellerName: string;
  reason: string;
  details: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: string;
  actionTaken?: string; // e.g. 'listing_removed', 'dismissed'
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface AdminStats {
  totalListings: number;
  activeListings: number;
  activeDistricts: number;
  pendingReports: number;
  totalSellers: number;
  verifiedSellers: number;
  pendingVerifications: number;
  reportsResolvedLast30Days: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'message' | 'offer' | 'price_drop' | 'saved_search_match' | 'verification' | 'deal_completed' | 'system';
  linkCattleId?: string;
  linkConversationId?: string;
  read: boolean;
  createdAt: string;
}

export interface FilterState {
  query: string;
  type: CattleType | '';
  breed: string;
  sex: CattleSex | '';
  minAge: number | '';
  maxAge: number | '';
  minPrice: number | '';
  maxPrice: number | '';
  district: string;
  maxDistance: number | '';
  verifiedOnly: boolean;
  purpose: string;
  horns: string;
  sortBy: 'newest' | 'price_low' | 'price_high' | 'weight_desc' | 'distance' | 'age_young' | 'popular';
}
