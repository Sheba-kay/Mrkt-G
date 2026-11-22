/**
 * PostgreSQL Schema & Export Generator
 * Provides raw SQL strings, DDL exports, and table metadata for easy database setup
 */

export interface DbTableInfo {
  name: string;
  category: 'Core Commerce' | 'Biometrics & AI' | 'Market Intelligence' | 'Trust & Compliance' | 'Security & Access';
  description: string;
  columnsCount: number;
  primaryKey: string;
  indexesCount: number;
  foreignKeys: string[];
}

export const DB_TABLES_METADATA: DbTableInfo[] = [
  {
    name: 'users',
    category: 'Core Commerce',
    description: 'Pastoralists, commercial ranchers, butcher traders, and admins. Sign in by emailed code; phone is a contact number',
    columnsCount: 26,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 6,
    foreignKeys: []
  },
  {
    name: 'breeds',
    category: 'Market Intelligence',
    description: 'East African indigenous and commercial cattle genetics catalogue (Ankole, Boran, Zebu, Friesian)',
    columnsCount: 9,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: []
  },
  {
    name: 'cattle_listings',
    category: 'Core Commerce',
    description: 'Active, sold, and pending cattle inventory with biometrics, horn spans, health records & price in UGX',
    columnsCount: 29,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 8,
    foreignKeys: ['users.id (seller_id)', 'breeds.id (breed_id)']
  },
  {
    name: 'cattle_photos',
    category: 'Core Commerce',
    description: 'High-resolution livestock photographs and horn conformation imagery',
    columnsCount: 6,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: ['cattle_listings.id (cattle_id)']
  },
  {
    name: 'user_favorites',
    category: 'Core Commerce',
    description: 'User saved cattle bookmarks and buyer shortlists',
    columnsCount: 4,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: ['users.id (user_id)', 'cattle_listings.id (cattle_id)']
  },
  {
    name: 'saved_searches',
    category: 'Core Commerce',
    description: 'Dynamic JSONB filter alerts and corridor livestock notifications',
    columnsCount: 7,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: ['users.id (user_id)']
  },
  {
    name: 'conversations',
    category: 'Core Commerce',
    description: 'Direct buyer-seller negotiation channels with offer negotiation status',
    columnsCount: 12,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 4,
    foreignKeys: ['cattle_listings.id (cattle_id)', 'users.id (buyer_id)', 'users.id (seller_id)']
  },
  {
    name: 'messages',
    category: 'Core Commerce',
    description: 'Negotiation messages, counter-offers, and system audit events',
    columnsCount: 8,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 3,
    foreignKeys: ['conversations.id (conversation_id)', 'users.id (sender_id)']
  },
  {
    name: 'reviews',
    category: 'Trust & Compliance',
    description: 'Verified deal transaction ratings, pastoral reputations, and feedback',
    columnsCount: 9,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: ['users.id (reviewer_id)', 'users.id (seller_id)', 'cattle_listings.id (cattle_id)']
  },
  {
    name: 'reports',
    category: 'Trust & Compliance',
    description: 'Moderation flags for disease alerts, fraudulent claims, and pricing disputes',
    columnsCount: 11,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: ['users.id (reporter_id)', 'users.id (seller_id)', 'cattle_listings.id (cattle_id)']
  },
  {
    name: 'notifications',
    category: 'Core Commerce',
    description: 'In-app and SMS alerts for price changes, counter offers, and quarantine updates',
    columnsCount: 8,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: ['users.id (user_id)', 'cattle_listings.id (link_cattle_id)', 'conversations.id (link_conversation_id)']
  },
  {
    name: 'ai_weight_estimations',
    category: 'Biometrics & AI',
    description: 'Gemini Vision & Barymetric body dimension weight estimates and carcass valuations',
    columnsCount: 20,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: ['users.id (user_id)', 'cattle_listings.id (cattle_id)']
  },
  {
    name: 'district_price_indices',
    category: 'Market Intelligence',
    description: 'Weekly liveweight price benchmarks across 12 East African pastoral districts',
    columnsCount: 19,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 2,
    foreignKeys: []
  },
  {
    name: 'historical_price_trends',
    category: 'Market Intelligence',
    description: '12-month historical price curves by breed, seasonal pasture cycles, and holiday peaks',
    columnsCount: 10,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: []
  },
  {
    name: 'cattle_market_days',
    category: 'Market Intelligence',
    description: 'Official auction schedules, weighbridge facilities, and veterinary presence in municipal bomas',
    columnsCount: 11,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: []
  },
  {
    name: 'cattle_movement_permits',
    category: 'Trust & Compliance',
    description: 'District Livestock Movement Permits (DLMP) for veterinary disease corridor transit',
    columnsCount: 17,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 3,
    foreignKeys: ['users.id (applicant_id)']
  },
  {
    name: 'escrow_transactions',
    category: 'Trust & Compliance',
    description: 'Mobile money & bank transfer escrow protection with delivery & health verification gates',
    columnsCount: 16,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 4,
    foreignKeys: ['cattle_listings.id (cattle_id)', 'users.id (buyer_id)', 'users.id (seller_id)', 'conversations.id (conversation_id)']
  },
  {
    name: 'otp_codes',
    category: 'Security & Access',
    description: 'Hashed 6-digit sign-in codes sent by email, with expiry, attempt counter and resend throttling',
    columnsCount: 8,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: []
  },
  {
    name: 'user_sessions',
    category: 'Security & Access',
    description: 'Signed-in browser sessions (hashed cookie tokens) with expiry and last-seen time',
    columnsCount: 8,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 3,
    foreignKeys: ['users.id (user_id)']
  },
  {
    name: 'photo_blobs',
    category: 'Core Commerce',
    description: 'Uploaded listing photos (type-checked JPEG/PNG/WebP/GIF/HEIC bytes) served at /api/photos/<id>',
    columnsCount: 6,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: ['users.id (uploaded_by)']
  },
  {
    name: 'verification_requests',
    category: 'Trust & Compliance',
    description: 'Seller ID verification submissions: name on ID, NIN last 4 + keyed hash, mobile money number, review outcome',
    columnsCount: 14,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 4,
    foreignKeys: ['users.id (user_id)', 'users.id (reviewed_by)']
  },
  {
    name: 'verification_documents',
    category: 'Trust & Compliance',
    description: 'Private ID images (front, back, selfie), admin-only, deleted 30 days after a decision',
    columnsCount: 7,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: ['verification_requests.id (request_id)']
  },
  {
    name: 'verification_events',
    category: 'Trust & Compliance',
    description: 'Audit log of verification actions: submissions, approvals, rejections, phone checks, document views',
    columnsCount: 7,
    primaryKey: 'id (VARCHAR)',
    indexesCount: 1,
    foreignKeys: ['users.id (user_id)', 'users.id (actor_id)', 'verification_requests.id (request_id)']
  },
  {
    name: 'rate_limits',
    category: 'Security & Access',
    description: 'Shared fixed-window request counters so rate limits hold across every server instance',
    columnsCount: 4,
    primaryKey: 'key (VARCHAR)',
    indexesCount: 1,
    foreignKeys: []
  }
];

export function downloadSqlFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/sql;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
