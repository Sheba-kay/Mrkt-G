import {
  pgTable,
  text,
  varchar,
  integer,
  numeric,
  bigint,
  boolean,
  timestamp,
  pgEnum,
  jsonb,
  uuid,
  index,
  uniqueIndex,
  customType
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

/** PostgreSQL BYTEA (binary) column. */
const bytea = customType<{ data: Buffer }>({
  dataType() {
    return 'bytea';
  }
});

// ==========================================
// POSTGRESQL ENUMS
// ==========================================

export const userRoleEnum = pgEnum('user_role', ['buyer', 'seller', 'admin']);

export const verificationStatusEnum = pgEnum('verification_status', [
  'verified',
  'pending',
  'unverified'
]);

export const cattleTypeEnum = pgEnum('cattle_type', [
  'Bull',
  'Cow',
  'Heifer',
  'Calf',
  'Steer',
  'Breeding Stock'
]);

export const cattleSexEnum = pgEnum('cattle_sex', ['Male', 'Female']);

export const listingStatusEnum = pgEnum('listing_status', [
  'active',
  'pending',
  'sold',
  'paused',
  'rejected',
  'reported'
]);

export const hornsTypeEnum = pgEnum('horns_type', [
  'Long Horned',
  'Polled (Hornless)',
  'Standard Horns',
  'Dehorned'
]);

export const cattlePurposeEnum = pgEnum('cattle_purpose', [
  'Dairy',
  'Beef',
  'Breeding',
  'Dual Purpose'
]);

export const breedPrimaryUseEnum = pgEnum('breed_primary_use', [
  'Beef',
  'Dairy',
  'Dual Purpose',
  'Cultural & Beef'
]);

export const dealStatusEnum = pgEnum('deal_status', [
  'inquiring',
  'offer_made',
  'deal_accepted',
  'deal_declined',
  'deal_completed'
]);

export const messageTypeEnum = pgEnum('message_type', [
  'text',
  'offer',
  'offer_accepted',
  'offer_declined',
  'system'
]);

export const reportStatusEnum = pgEnum('report_status', [
  'pending',
  'resolved',
  'dismissed'
]);

export const notificationTypeEnum = pgEnum('notification_type', [
  'message',
  'offer',
  'price_drop',
  'saved_search_match',
  'verification',
  'deal_completed',
  'system'
]);

export const districtRegionEnum = pgEnum('district_region', [
  'South Western',
  'Central / Cattle Corridor',
  'Eastern',
  'Northern',
  'Karamoja'
]);

export const marketDemandLevelEnum = pgEnum('market_demand_level', [
  'High',
  'Moderate',
  'Very High',
  'Low'
]);

export const marketSupplyLevelEnum = pgEnum('market_supply_level', [
  'Adequate',
  'Constrained',
  'Surplus',
  'Tight'
]);

export const quarantineStatusEnum = pgEnum('quarantine_status', [
  'Free / Clear',
  'Monitored',
  'Movement Permit Required'
]);

export const permitStatusEnum = pgEnum('permit_status', [
  'active',
  'expired',
  'revoked',
  'completed'
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  'initiated',
  'held_in_escrow',
  'released_to_seller',
  'refunded_to_buyer',
  'disputed'
]);

// ==========================================
// 1. USERS TABLE
// ==========================================

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 50 }).notNull(), // contact number, not unique
    email: varchar('email', { length: 255 }).unique(), // lower-case sign-in identifier
    passwordHash: text('password_hash'),
    role: userRoleEnum('role').default('seller').notNull(),
    verificationStatus: verificationStatusEnum('verification_status').default('unverified').notNull(),
    verifiedPhone: boolean('verified_phone').default(false).notNull(),
    verifiedEmail: boolean('verified_email').default(false).notNull(),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    suspendedReason: varchar('suspended_reason', { length: 500 }),
    verifiedId: boolean('verified_id').default(false).notNull(),
    avatarUrl: text('avatar_url'),
    location: varchar('location', { length: 255 }).notNull(),
    district: varchar('district', { length: 100 }).notNull(),
    subcounty: varchar('subcounty', { length: 100 }),
    farmName: varchar('farm_name', { length: 255 }),
    bio: text('bio'),
    rating: numeric('rating', { precision: 3, scale: 2 }).default('5.00').notNull(),
    reviewCount: integer('review_count').default(0).notNull(),
    activeListingsCount: integer('active_listings_count').default(0).notNull(),
    soldListingsCount: integer('sold_listings_count').default(0).notNull(),
    memberSince: timestamp('member_since', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('users_district_idx').on(table.district),
    index('users_role_idx').on(table.role),
    index('users_verification_idx').on(table.verificationStatus),
    index('idx_users_phone').on(table.phone)
  ]
);

// ==========================================
// 2. BREEDS TABLE (Catalogue Matrix)
// ==========================================

export const breeds = pgTable(
  'breeds',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    name: varchar('name', { length: 150 }).notNull().unique(),
    origin: varchar('origin', { length: 150 }).notNull(),
    primaryUse: breedPrimaryUseEnum('primary_use').notNull(),
    hornsCharacteristic: varchar('horns_characteristic', { length: 100 }).notNull(),
    climateTolerance: varchar('climate_tolerance', { length: 255 }).notNull(),
    typicalWeightRange: varchar('typical_weight_range', { length: 100 }).notNull(),
    description: text('description').notNull(),
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('breeds_primary_use_idx').on(table.primaryUse)
  ]
);

// ==========================================
// 3. CATTLE LISTINGS TABLE
// ==========================================

export const cattleListings = pgTable(
  'cattle_listings',
  {
    id: text('id').primaryKey(),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    cattleType: cattleTypeEnum('cattle_type').notNull(),
    breed: varchar('breed', { length: 100 }).notNull(),
    breedId: varchar('breed_id', { length: 64 }).references(() => breeds.id, {
      onDelete: 'set null'
    }),
    sex: cattleSexEnum('sex').notNull(),
    ageYears: integer('age_years').notNull(),
    ageMonths: integer('age_months').default(0),
    weightKg: numeric('weight_kg', { precision: 7, scale: 2 }).notNull(),
    priceUgx: bigint('price_ugx', { mode: 'number' }).notNull(),
    negotiable: boolean('negotiable').default(true).notNull(),
    district: varchar('district', { length: 100 }).notNull(),
    subcounty: varchar('subcounty', { length: 100 }).notNull(),
    distanceKm: numeric('distance_km', { precision: 6, scale: 2 }),
    videoUrl: text('video_url'),
    description: text('description').notNull(),
    healthStatus: varchar('health_status', { length: 255 })
      .default('Dewormed & Tick Spray Routine Active')
      .notNull(),
    vaccinationStatus: varchar('vaccination_status', { length: 255 })
      .default('FMD & CBPP Up to Date')
      .notNull(),
    horns: hornsTypeEnum('horns').default('Long Horned').notNull(),
    purpose: cattlePurposeEnum('purpose').default('Beef').notNull(),
    pregnancyStatus: varchar('pregnancy_status', { length: 100 }),
    calvingHistory: varchar('calving_history', { length: 150 }),
    breedingStatus: varchar('breeding_status', { length: 150 }),
    dailyMilkYieldLiters: numeric('daily_milk_yield_liters', {
      precision: 5,
      scale: 2
    }),
    status: listingStatusEnum('status').default('active').notNull(),
    viewsCount: integer('views_count').default(0).notNull(),
    favoritesCount: integer('favorites_count').default(0).notNull(),
    inquiriesCount: integer('inquiries_count').default(0).notNull(),
    featured: boolean('featured').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('listings_seller_idx').on(table.sellerId),
    index('listings_district_idx').on(table.district),
    index('listings_type_idx').on(table.cattleType),
    index('listings_breed_idx').on(table.breed),
    index('listings_status_idx').on(table.status),
    index('listings_price_idx').on(table.priceUgx),
    index('listings_weight_idx').on(table.weightKg),
    index('listings_created_idx').on(table.createdAt)
  ]
);

// ==========================================
// 4. CATTLE PHOTOS TABLE
// ==========================================

export const cattlePhotos = pgTable(
  'cattle_photos',
  {
    id: text('id').primaryKey(),
    cattleId: text('cattle_id')
      .notNull()
      .references(() => cattleListings.id, { onDelete: 'cascade' }),
    photoUrl: text('photo_url').notNull(),
    displayOrder: integer('display_order').default(0).notNull(),
    isPrimary: boolean('is_primary').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('photos_cattle_id_idx').on(table.cattleId)
  ]
);

// ==========================================
// 5. USER FAVORITES TABLE
// ==========================================

export const userFavorites = pgTable(
  'user_favorites',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    cattleId: text('cattle_id')
      .notNull()
      .references(() => cattleListings.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    uniqueIndex('user_cattle_favorite_unique').on(table.userId, table.cattleId),
    index('favorites_user_idx').on(table.userId),
    index('favorites_cattle_idx').on(table.cattleId)
  ]
);

// ==========================================
// 6. SAVED SEARCHES & ALERTS TABLE
// ==========================================

export const savedSearches = pgTable(
  'saved_searches',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    parameters: jsonb('parameters').default({}).notNull(),
    notificationsEnabled: boolean('notifications_enabled').default(true).notNull(),
    matchCount: integer('match_count').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('saved_searches_user_idx').on(table.userId)
  ]
);

// ==========================================
// 7. CONVERSATIONS TABLE
// ==========================================

export const conversations = pgTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    cattleId: text('cattle_id')
      .notNull()
      .references(() => cattleListings.id, { onDelete: 'cascade' }),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dealStatus: dealStatusEnum('deal_status').default('inquiring').notNull(),
    currentOfferUgx: bigint('current_offer_ugx', { mode: 'number' }),
    lastMessageText: text('last_message_text'),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).defaultNow().notNull(),
    unreadCountBuyer: integer('unread_count_buyer').default(0).notNull(),
    unreadCountSeller: integer('unread_count_seller').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('conversations_buyer_idx').on(table.buyerId),
    index('conversations_seller_idx').on(table.sellerId),
    index('conversations_cattle_idx').on(table.cattleId),
    index('conversations_last_msg_idx').on(table.lastMessageAt)
  ]
);

// ==========================================
// 8. MESSAGES TABLE
// ==========================================

export const messages = pgTable(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: text('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    messageType: messageTypeEnum('message_type').default('text').notNull(),
    offerAmountUgx: bigint('offer_amount_ugx', { mode: 'number' }),
    isRead: boolean('is_read').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('messages_conversation_idx').on(table.conversationId),
    index('messages_sender_idx').on(table.senderId),
    index('messages_created_idx').on(table.createdAt)
  ]
);

// ==========================================
// 9. REVIEWS TABLE
// ==========================================

export const reviews = pgTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    reviewerId: text('reviewer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    cattleId: text('cattle_id').references(() => cattleListings.id, {
      onDelete: 'set null'
    }),
    cattleTitle: varchar('cattle_title', { length: 255 }),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    verifiedDeal: boolean('verified_deal').default(true).notNull(),
    reviewerRole: varchar('reviewer_role', { length: 50 }).default('Verified Buyer').notNull(),
    // The completed deal being reviewed (one review per deal).
    conversationId: text('conversation_id').references(() => conversations.id, { onDelete: 'set null' }).unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('reviews_seller_idx').on(table.sellerId),
    index('reviews_reviewer_idx').on(table.reviewerId)
  ]
);

// ==========================================
// 10. MODERATION & SAFETY REPORTS TABLE
// ==========================================

export const reports = pgTable(
  'reports',
  {
    id: text('id').primaryKey(),
    reporterId: text('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    cattleId: text('cattle_id').references(() => cattleListings.id, {
      onDelete: 'set null'
    }),
    cattleTitle: varchar('cattle_title', { length: 255 }),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: varchar('reason', { length: 150 }).notNull(),
    details: text('details').notNull(),
    status: reportStatusEnum('status').default('pending').notNull(),
    actionTaken: varchar('action_taken', { length: 255 }),
    resolvedBy: text('resolved_by').references(() => users.id, {
      onDelete: 'set null'
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true })
  },
  (table) => [
    index('reports_status_idx').on(table.status),
    index('reports_seller_idx').on(table.sellerId)
  ]
);

// ==========================================
// 11. NOTIFICATIONS TABLE
// ==========================================

export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    message: text('message').notNull(),
    notificationType: notificationTypeEnum('notification_type').notNull(),
    linkCattleId: text('link_cattle_id').references(() => cattleListings.id, {
      onDelete: 'set null'
    }),
    linkConversationId: text('link_conversation_id').references(() => conversations.id, {
      onDelete: 'set null'
    }),
    isRead: boolean('is_read').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('notifications_user_idx').on(table.userId),
    index('notifications_read_idx').on(table.isRead)
  ]
);

// ==========================================
// 12. AI BIOMETRIC & WEIGHT ESTIMATION LOGS
// ==========================================

export const aiWeightEstimations = pgTable(
  'ai_weight_estimations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    cattleId: text('cattle_id').references(() => cattleListings.id, {
      onDelete: 'set null'
    }),
    imageUrl: text('image_url'),
    breed: varchar('breed', { length: 100 }).notNull(),
    heartGirthCm: numeric('heart_girth_cm', { precision: 6, scale: 2 }),
    bodyLengthCm: numeric('body_length_cm', { precision: 6, scale: 2 }),
    bodyConditionScore: integer('body_condition_score'),
    estimatedWeightKg: numeric('estimated_weight_kg', { precision: 7, scale: 2 }).notNull(),
    weightConfidenceMinKg: numeric('weight_confidence_min_kg', { precision: 7, scale: 2 }),
    weightConfidenceMaxKg: numeric('weight_confidence_max_kg', { precision: 7, scale: 2 }),
    estimatedCarcassWeightKg: numeric('estimated_carcass_weight_kg', { precision: 7, scale: 2 }),
    dressingPercentage: numeric('dressing_percentage', { precision: 4, scale: 2 }),
    hornSpanCm: numeric('horn_span_cm', { precision: 6, scale: 2 }),
    hornGrade: varchar('horn_grade', { length: 50 }),
    estimatedValuationUgx: bigint('estimated_valuation_ugx', { mode: 'number' }).notNull(),
    districtBenchmarkUgxPerKg: integer('district_benchmark_ugx_per_kg'),
    formulaType: varchar('formula_type', { length: 100 }).notNull(),
    aiConfidenceScore: numeric('ai_confidence_score', { precision: 4, scale: 2 }),
    analysisJson: jsonb('analysis_json').default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('ai_estimations_user_idx').on(table.userId),
    index('ai_estimations_breed_idx').on(table.breed)
  ]
);

// ==========================================
// 13. DISTRICT LIVEWEIGHT PRICE BENCHMARK INDEX
// ==========================================

export const districtPriceIndices = pgTable(
  'district_price_indices',
  {
    id: text('id').primaryKey(),
    district: varchar('district', { length: 100 }).notNull().unique(),
    region: districtRegionEnum('region').notNull(),
    marketName: varchar('market_name', { length: 255 }).notNull(),
    marketDays: jsonb('market_days').default([]).notNull(),
    averagePricePerKgLive: integer('average_price_per_kg_live').notNull(),
    changePercentWeek: numeric('change_percent_week', { precision: 4, scale: 2 }).default('0.00').notNull(),
    volumeTradedWeekly: integer('volume_traded_weekly').default(0).notNull(),
    demandLevel: marketDemandLevelEnum('demand_level').default('High').notNull(),
    supplyLevel: marketSupplyLevelEnum('supply_level').default('Adequate').notNull(),
    quarantineStatus: quarantineStatusEnum('quarantine_status').default('Free / Clear').notNull(),
    ankolePricePerKg: integer('ankole_price_per_kg').notNull(),
    boranPricePerKg: integer('boran_price_per_kg').notNull(),
    friesianCrossPricePerKg: integer('friesian_cross_price_per_kg').notNull(),
    zebuPricePerKg: integer('zebu_price_per_kg').notNull(),
    slaughterSteerPricePerKg: integer('slaughter_steer_price_per_kg').notNull(),
    breedingHeiferAvgPrice: bigint('breeding_heifer_avg_price', { mode: 'number' }).notNull(),
    dairyCowAvgPrice: bigint('dairy_cow_avg_price', { mode: 'number' }).notNull(),
    studBullAvgPrice: bigint('stud_bull_avg_price', { mode: 'number' }).notNull(),
    keyNotes: text('key_notes'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('district_prices_region_idx').on(table.region),
    index('district_prices_quarantine_idx').on(table.quarantineStatus)
  ]
);

// ==========================================
// 14. HISTORICAL PRICE TRAJECTORY TRENDS
// ==========================================

export const historicalPriceTrends = pgTable(
  'historical_price_trends',
  {
    id: text('id').primaryKey(),
    monthLabel: varchar('month_label', { length: 50 }).notNull(),
    year: integer('year').notNull(),
    monthNumber: integer('month_number').notNull(),
    ankolePricePerKg: integer('ankole_price_per_kg').notNull(),
    boranPricePerKg: integer('boran_price_per_kg').notNull(),
    friesianCrossPricePerKg: integer('friesian_cross_price_per_kg').notNull(),
    zebuPricePerKg: integer('zebu_price_per_kg').notNull(),
    nationalAverageKg: integer('national_average_kg').notNull(),
    seasonTag: varchar('season_tag', { length: 150 }),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('historical_trends_year_month_idx').on(table.year, table.monthNumber)
  ]
);

// ==========================================
// 15. CATTLE MARKET DAYS & MUNICIPAL BOMAS
// ==========================================

export const cattleMarketDays = pgTable(
  'cattle_market_days',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    district: varchar('district', { length: 100 }).notNull(),
    location: varchar('location', { length: 255 }).notNull(),
    daysSchedule: varchar('days_schedule', { length: 255 }).notNull(),
    estimatedHeadsPerDay: integer('estimated_heads_per_day').default(0).notNull(),
    primaryBreeds: jsonb('primary_breeds').default([]).notNull(),
    facilities: jsonb('facilities').default([]).notNull(),
    veterinaryPresence: boolean('veterinary_presence').default(true).notNull(),
    loadingRamps: boolean('loading_ramps').default(true).notNull(),
    weighbridgeAvailable: boolean('weighbridge_available').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('market_days_district_idx').on(table.district)
  ]
);

// ==========================================
// 16. DISTRICT LIVESTOCK MOVEMENT PERMITS (DLMP)
// ==========================================

export const cattleMovementPermits = pgTable(
  'cattle_movement_permits',
  {
    id: text('id').primaryKey(),
    permitNumber: varchar('permit_number', { length: 100 }).notNull().unique(),
    applicantId: text('applicant_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    originDistrict: varchar('origin_district', { length: 100 }).notNull(),
    originSubcounty: varchar('origin_subcounty', { length: 100 }).notNull(),
    destinationDistrict: varchar('destination_district', { length: 100 }).notNull(),
    destinationMarket: varchar('destination_market', { length: 255 }).notNull(),
    vehicleRegistration: varchar('vehicle_registration', { length: 50 }).notNull(),
    driverName: varchar('driver_name', { length: 150 }).notNull(),
    driverPhone: varchar('driver_phone', { length: 50 }).notNull(),
    headCount: integer('head_count').notNull(),
    cattleIds: jsonb('cattle_ids').default([]).notNull(),
    inspectionOfficer: varchar('inspection_officer', { length: 150 }).notNull(),
    inspectionOfficerLicense: varchar('inspection_officer_license', { length: 100 }).notNull(),
    fmdFreeCertified: boolean('fmd_free_certified').default(true).notNull(),
    permitStatus: permitStatusEnum('permit_status').default('active').notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('permits_applicant_idx').on(table.applicantId),
    index('permits_status_idx').on(table.permitStatus),
    index('permits_origin_dest_idx').on(table.originDistrict, table.destinationDistrict)
  ]
);

// ==========================================
// 17. ESCROW TRANSACTIONS TABLE
// ==========================================

export const escrowTransactions = pgTable(
  'escrow_transactions',
  {
    id: text('id').primaryKey(),
    transactionCode: varchar('transaction_code', { length: 100 }).notNull().unique(),
    conversationId: text('conversation_id').references(() => conversations.id, {
      onDelete: 'set null'
    }),
    cattleId: text('cattle_id')
      .notNull()
      .references(() => cattleListings.id, { onDelete: 'restrict' }),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    sellerId: text('seller_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    agreedAmountUgx: bigint('agreed_amount_ugx', { mode: 'number' }).notNull(),
    escrowFeeUgx: bigint('escrow_fee_ugx', { mode: 'number' }).notNull(),
    totalPaidUgx: bigint('total_paid_ugx', { mode: 'number' }).notNull(),
    paymentChannel: varchar('payment_channel', { length: 50 })
      .default('MTN MoMo / Airtel Money')
      .notNull(),
    paymentStatus: paymentStatusEnum('payment_status').default('held_in_escrow').notNull(),
    veterinaryInspectionPassed: boolean('veterinary_inspection_passed').default(false).notNull(),
    buyerConfirmedDelivery: boolean('buyer_confirmed_delivery').default(false).notNull(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('escrow_buyer_idx').on(table.buyerId),
    index('escrow_seller_idx').on(table.sellerId),
    index('escrow_cattle_idx').on(table.cattleId),
    index('escrow_status_idx').on(table.paymentStatus)
  ]
);

// ==========================================
// SECURITY & ACCESS (email sign-in, sessions, rate limits)
// ==========================================

export const otpCodes = pgTable(
  'otp_codes',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    email: varchar('email', { length: 254 }).notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    requestIp: varchar('request_ip', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [index('idx_otp_codes_email_created').on(table.email, table.createdAt)]
);

export const userSessions = pgTable(
  'user_sessions',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    userId: varchar('user_id', { length: 64 }).notNull().references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    userAgent: text('user_agent'),
    ip: varchar('ip', { length: 64 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('idx_user_sessions_user').on(table.userId),
    index('idx_user_sessions_expires').on(table.expiresAt)
  ]
);

export const photoBlobs = pgTable(
  'photo_blobs',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    contentType: varchar('content_type', { length: 50 }).notNull(),
    data: bytea('data').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedBy: varchar('uploaded_by', { length: 64 }).references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [index('idx_photo_blobs_created').on(table.createdAt)]
);

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: varchar('key', { length: 200 }).primaryKey(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    hits: integer('hits').default(0).notNull()
  },
  (table) => [index('idx_rate_limits_expires').on(table.expiresAt)]
);

// ==========================================
// RELATIONS CONFIGURATION
// ==========================================

export const usersRelations = relations(users, ({ many }) => ({
  listings: many(cattleListings),
  favorites: many(userFavorites),
  savedSearches: many(savedSearches),
  buyerConversations: many(conversations, { relationName: 'buyerConversations' }),
  sellerConversations: many(conversations, { relationName: 'sellerConversations' }),
  sentMessages: many(messages),
  reviewsGiven: many(reviews, { relationName: 'reviewsGiven' }),
  reviewsReceived: many(reviews, { relationName: 'reviewsReceived' }),
  reportsSubmitted: many(reports, { relationName: 'reporter' }),
  notifications: many(notifications),
  aiEstimations: many(aiWeightEstimations),
  permits: many(cattleMovementPermits),
  buyerEscrows: many(escrowTransactions, { relationName: 'buyerEscrows' }),
  sellerEscrows: many(escrowTransactions, { relationName: 'sellerEscrows' })
}));

export const cattleListingsRelations = relations(cattleListings, ({ one, many }) => ({
  seller: one(users, {
    fields: [cattleListings.sellerId],
    references: [users.id]
  }),
  breedInfo: one(breeds, {
    fields: [cattleListings.breedId],
    references: [breeds.id]
  }),
  photos: many(cattlePhotos),
  favoritedBy: many(userFavorites),
  conversations: many(conversations),
  escrowDeals: many(escrowTransactions),
  aiEstimations: many(aiWeightEstimations)
}));

export const cattlePhotosRelations = relations(cattlePhotos, ({ one }) => ({
  cattle: one(cattleListings, {
    fields: [cattlePhotos.cattleId],
    references: [cattleListings.id]
  })
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  cattle: one(cattleListings, {
    fields: [conversations.cattleId],
    references: [cattleListings.id]
  }),
  buyer: one(users, {
    fields: [conversations.buyerId],
    references: [users.id],
    relationName: 'buyerConversations'
  }),
  seller: one(users, {
    fields: [conversations.sellerId],
    references: [users.id],
    relationName: 'sellerConversations'
  }),
  messages: many(messages),
  escrowDeal: one(escrowTransactions)
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id]
  }),
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id]
  })
}));
