// Validation rules shared by the browser (inline form errors) and the server
// (authoritative checks), so both always agree. No browser/Node-only APIs here.

import type { CattleListing, CattleType } from '../types';

// ------------------------------------------------------------------------------
// Limits
// ------------------------------------------------------------------------------

export const LISTING_LIMITS = {
  titleMin: 5,
  titleMax: 150,
  breedMin: 2,
  breedMax: 100,
  placeMin: 2,
  placeMax: 100,
  descriptionMin: 20,
  descriptionMax: 5000,
  healthMin: 3,
  healthMax: 255,
  vaccinationMin: 2,
  vaccinationMax: 255,
  ageYearsMax: 30,
  weightMin: 10,
  weightMax: 1500,
  calfWeightMax: 400,
  priceMin: 50_000,
  priceMax: 500_000_000,
  milkMax: 80,
  photosMin: 1,
  photosMax: 10
} as const;

export const OFFER_LIMITS = {
  min: 10_000,
  /** Offers far above the asking price are almost always typos (an extra zero). */
  maxMultipleOfPrice: 3
} as const;

export const TEXT_LIMITS = {
  messageMax: 2000,
  reviewMin: 10,
  reviewMax: 2000,
  reportMin: 15,
  reportMax: 5000,
  nameMin: 2,
  nameMax: 100,
  bioMax: 1000,
  farmMax: 255
} as const;

/** Types that only make sense for one sex. */
export const SEX_FOR_TYPE: Partial<Record<CattleType, 'Male' | 'Female'>> = {
  Bull: 'Male',
  Steer: 'Male',
  Cow: 'Female',
  Heifer: 'Female'
};

export const FIELD_LABELS: Record<string, string> = {
  title: 'Title',
  type: 'Category',
  breed: 'Breed',
  sex: 'Sex',
  ageYears: 'Age',
  ageMonths: 'Age (months)',
  weightKg: 'Weight',
  price: 'Price',
  negotiable: 'Negotiable',
  district: 'District',
  subcounty: 'Sub-county',
  videoUrl: 'Video link',
  description: 'Description',
  healthStatus: 'Health',
  vaccinationStatus: 'Vaccinations',
  horns: 'Horns',
  purpose: 'Purpose',
  pregnancyStatus: 'Pregnancy status',
  calvingHistory: 'Calving history',
  breedingStatus: 'Breeding status',
  dailyMilkYieldLiters: 'Milk yield',
  photos: 'Photos',
  distanceKm: 'Distance',
  status: 'Status',
  featured: 'Featured'
};

// ------------------------------------------------------------------------------
// Text helpers
// ------------------------------------------------------------------------------

/** Remove control characters (keeps newlines/tabs when multiline). */
export function cleanText(value: string, multiline = false): string {
  const stripped = multiline
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    : value.replace(/[\u0000-\u001F\u007F]/g, ' ');
  return multiline ? stripped.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : stripped.replace(/\s+/g, ' ').trim();
}

const len = (v: unknown) => (typeof v === 'string' ? v.trim().length : 0);

const formatUgx = (n: number) => `UGX ${new Intl.NumberFormat('en-UG').format(n)}`;

// ------------------------------------------------------------------------------
// Phone & email
// ------------------------------------------------------------------------------

/** Ugandan mobile number in any common format (0772…, +256 772…, 256772…, 772…). */
export function isValidUgandanMobile(raw: string): boolean {
  const digits = raw.replace(/[\s\-().]/g, '').replace(/^\+/, '').replace(/^00/, '');
  const local = digits.startsWith('256') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
  return /^7\d{8}$/.test(local);
}

// ------------------------------------------------------------------------------
// National ID Number (NIN)
// ------------------------------------------------------------------------------

export const NIN_LENGTH = 14;
export const NIN_HELP = `Your NIN has exactly ${NIN_LENGTH} letters and numbers, e.g. CM1234567890AB.`;

/** Upper-cased NIN without spaces/dashes if it is exactly 14 letters/digits, else null. */
export function normalizeNin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const nin = raw.replace(/[\s-]/g, '').toUpperCase();
  return new RegExp(`^[A-Z0-9]{${NIN_LENGTH}}$`).test(nin) ? nin : null;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (raw: string) => raw.trim().length <= 254 && EMAIL_PATTERN.test(raw.trim());

// ------------------------------------------------------------------------------
// Listings
// ------------------------------------------------------------------------------

export type ListingFields = Partial<
  Pick<
    CattleListing,
    | 'title' | 'type' | 'breed' | 'sex' | 'ageYears' | 'ageMonths' | 'weightKg' | 'price' | 'district' | 'subcounty'
    | 'description' | 'healthStatus' | 'vaccinationStatus' | 'videoUrl' | 'dailyMilkYieldLiters' | 'pregnancyStatus' | 'photos'
  >
>;

export type FieldErrors = Partial<Record<keyof ListingFields, string>>;

/**
 * Check a complete listing (or a draft merged with the saved listing).
 * Returns a message per invalid field; empty object when valid.
 */
export function validateListingFields(l: ListingFields, { requirePhotos = true } = {}): FieldErrors {
  const L = LISTING_LIMITS;
  const e: FieldErrors = {};
  const isFemale = l.sex === 'Female';

  if (len(l.title) < L.titleMin) e.title = `Give the listing a title (at least ${L.titleMin} characters).`;
  else if (len(l.title) > L.titleMax) e.title = `Keep the title under ${L.titleMax} characters.`;

  if (!l.type) e.type = 'Choose a category.';
  if (len(l.breed) < L.breedMin) e.breed = 'Enter the breed.';
  else if (len(l.breed) > L.breedMax) e.breed = `Breed must be under ${L.breedMax} characters.`;

  if (!l.sex) e.sex = 'Choose the sex.';
  else if (l.type && SEX_FOR_TYPE[l.type] && SEX_FOR_TYPE[l.type] !== l.sex) {
    e.sex = `A ${l.type.toLowerCase()} is always ${SEX_FOR_TYPE[l.type]!.toLowerCase()}.`;
  }

  const years = l.ageYears;
  const months = l.ageMonths ?? 0;
  if (years === undefined || !Number.isInteger(years) || years < 0 || years > L.ageYearsMax) {
    e.ageYears = `Enter the age in whole years (0–${L.ageYearsMax}).`;
  } else if (!Number.isInteger(months) || months < 0 || months > 11) {
    e.ageMonths = 'Months must be between 0 and 11.';
  } else if (years === 0 && months === 0 && l.type !== 'Calf') {
    e.ageYears = 'Enter the animal’s age.';
  } else if (l.type === 'Calf' && years * 12 + months > 12) {
    e.ageYears = 'A calf is under 12 months old. Choose another category for older animals.';
  }

  if (typeof l.weightKg !== 'number' || !Number.isFinite(l.weightKg) || l.weightKg < L.weightMin || l.weightKg > L.weightMax) {
    e.weightKg = `Enter the weight in kg (${L.weightMin}–${L.weightMax}).`;
  } else if (l.type === 'Calf' && l.weightKg > L.calfWeightMax) {
    e.weightKg = `That is heavy for a calf. Check the weight (max ${L.calfWeightMax} kg).`;
  }

  if (typeof l.price !== 'number' || !Number.isInteger(l.price) || l.price < L.priceMin || l.price > L.priceMax) {
    e.price = `Enter a price between ${formatUgx(L.priceMin)} and ${formatUgx(L.priceMax)}.`;
  }

  if (len(l.district) < L.placeMin) e.district = 'Choose the district.';
  if (len(l.subcounty) < L.placeMin) e.subcounty = 'Enter the sub-county or village.';
  else if (len(l.subcounty) > L.placeMax) e.subcounty = `Keep it under ${L.placeMax} characters.`;

  if (len(l.healthStatus) < L.healthMin) e.healthStatus = 'Describe the animal’s health (e.g. “Healthy, dewormed in March”).';
  else if (len(l.healthStatus) > L.healthMax) e.healthStatus = `Keep it under ${L.healthMax} characters.`;
  if (len(l.vaccinationStatus) < L.vaccinationMin) e.vaccinationStatus = 'List vaccinations, or write “None” or “Unknown”.';
  else if (len(l.vaccinationStatus) > L.vaccinationMax) e.vaccinationStatus = `Keep it under ${L.vaccinationMax} characters.`;
  if (len(l.description) < L.descriptionMin) e.description = `Describe the animal (at least ${L.descriptionMin} characters).`;
  else if (len(l.description) > L.descriptionMax) e.description = `Keep the description under ${L.descriptionMax} characters.`;

  if (l.videoUrl) {
    try {
      const u = new URL(l.videoUrl);
      if (u.protocol !== 'https:') e.videoUrl = 'The video link must start with https://';
    } catch {
      e.videoUrl = 'Enter a full video link, e.g. https://youtube.com/…';
    }
  }

  if (l.dailyMilkYieldLiters !== undefined && l.dailyMilkYieldLiters !== null) {
    if (!isFemale) e.dailyMilkYieldLiters = 'Milk yield only applies to female animals.';
    else if (!Number.isFinite(l.dailyMilkYieldLiters) || l.dailyMilkYieldLiters < 0 || l.dailyMilkYieldLiters > L.milkMax) {
      e.dailyMilkYieldLiters = `Milk yield must be 0–${L.milkMax} litres a day.`;
    }
  }
  if (l.pregnancyStatus && l.pregnancyStatus !== 'N/A' && !isFemale) {
    e.pregnancyStatus = 'Pregnancy status only applies to female animals.';
  }

  if (requirePhotos) {
    const n = l.photos?.length ?? 0;
    if (n < L.photosMin) e.photos = 'Add at least one photo of the animal.';
    else if (n > L.photosMax) e.photos = `Use at most ${L.photosMax} photos.`;
  }
  return e;
}

/** Validate an offer against the asking price. Returns an error message or null. */
export function validateOffer(amount: number, askingPrice: number): string | null {
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) return 'Enter the offer as a whole number of shillings.';
  if (amount < OFFER_LIMITS.min) return `Offers start at ${formatUgx(OFFER_LIMITS.min)}.`;
  if (askingPrice > 0 && amount > askingPrice * OFFER_LIMITS.maxMultipleOfPrice) {
    return `That is more than ${OFFER_LIMITS.maxMultipleOfPrice}× the asking price (${formatUgx(askingPrice)}). Check for an extra zero.`;
  }
  return null;
}

// ------------------------------------------------------------------------------
// Other forms (same messages in the browser and in the API's `fields`)
// ------------------------------------------------------------------------------

export type Errors<K extends string> = Partial<Record<K, string>>;

/** Drop keys whose message is empty, so `Object.keys(errors).length` means "has errors". */
const compact = <K extends string>(e: Errors<K>): Errors<K> =>
  Object.fromEntries(Object.entries(e).filter(([, v]) => !!v)) as Errors<K>;

export function emailError(raw: unknown): string | undefined {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (!v) return 'Enter your email address.';
  if (!v.includes('@')) return 'An email address needs an @, e.g. name@gmail.com.';
  if (!isValidEmail(v)) return 'Enter a complete email address, e.g. name@gmail.com.';
  return undefined;
}

export type ProfileField = 'name' | 'phone' | 'district' | 'farmName' | 'bio' | 'role';
export type ProfileInput = Partial<Record<ProfileField, unknown>>;

/**
 * Sign-up and profile details. With `partial`, only the keys present are checked
 * (a PATCH that changes one field).
 */
export function validateProfileFields(p: ProfileInput, { partial = false, requireRole = false } = {}): Errors<ProfileField> {
  const has = (k: ProfileField) => !partial || p[k] !== undefined;
  const str = (k: ProfileField) => (typeof p[k] === 'string' ? cleanText(p[k] as string) : '');
  const e: Errors<ProfileField> = {};
  if (has('name')) {
    const n = str('name').length;
    if (n < TEXT_LIMITS.nameMin) e.name = 'Enter your name (at least 2 characters).';
    else if (n > TEXT_LIMITS.nameMax) e.name = `Keep your name under ${TEXT_LIMITS.nameMax} characters.`;
  }
  if (has('phone')) {
    const phone = str('phone');
    if (!phone) e.phone = 'Enter your mobile number.';
    else if (!isValidUgandanMobile(phone)) e.phone = 'Enter a valid Ugandan mobile number, e.g. 0772 123456.';
  }
  if (has('district') && str('district').length < 2) e.district = 'Choose your district.';
  if (p.farmName !== undefined && p.farmName !== null && str('farmName').length > TEXT_LIMITS.farmMax) {
    e.farmName = `Keep the farm name under ${TEXT_LIMITS.farmMax} characters.`;
  }
  if (p.bio !== undefined && p.bio !== null && typeof p.bio === 'string' && p.bio.trim().length > TEXT_LIMITS.bioMax) {
    e.bio = `Keep this under ${TEXT_LIMITS.bioMax} characters.`;
  }
  if (requireRole && p.role !== 'buyer' && p.role !== 'seller') e.role = 'Choose whether you want to buy or sell.';
  return compact(e);
}

export type ReviewField = 'rating' | 'comment';
export function validateReview(r: { rating?: unknown; comment?: unknown }): Errors<ReviewField> {
  const comment = typeof r.comment === 'string' ? cleanText(r.comment, true) : '';
  return compact<ReviewField>({
    rating: Number.isInteger(r.rating) && (r.rating as number) >= 1 && (r.rating as number) <= 5 ? undefined : 'Choose a rating from 1 to 5 stars.',
    comment:
      comment.length < TEXT_LIMITS.reviewMin
        ? `Write a few words about the deal (at least ${TEXT_LIMITS.reviewMin} characters).`
        : comment.length > TEXT_LIMITS.reviewMax
          ? `Keep your review under ${TEXT_LIMITS.reviewMax} characters.`
          : undefined
  });
}

export type ReportField = 'reason' | 'details';
export function validateReport(r: { reason?: unknown; details?: unknown }): Errors<ReportField> {
  const reason = typeof r.reason === 'string' ? r.reason.trim() : '';
  const details = typeof r.details === 'string' ? cleanText(r.details, true) : '';
  return compact<ReportField>({
    reason: reason && reason.length <= 150 ? undefined : 'Choose a reason for the report.',
    details:
      details.length < TEXT_LIMITS.reportMin
        ? `Explain what is wrong (at least ${TEXT_LIMITS.reportMin} characters).`
        : details.length > TEXT_LIMITS.reportMax
          ? `Keep the explanation under ${TEXT_LIMITS.reportMax} characters.`
          : undefined
  });
}

export type VerificationField = 'fullName' | 'nin' | 'mobileMoneyNumber' | 'consent' | 'idFront' | 'idBack' | 'selfie';
export const VERIFICATION_DOC_LABELS: Record<'idFront' | 'idBack' | 'selfie', string> = {
  idFront: 'the front of your ID',
  idBack: 'the back of your ID',
  selfie: 'a selfie holding your ID'
};

/** ID verification request. Photos are only checked for presence here; the server also decodes them. */
export function validateVerificationRequest(v: Partial<Record<VerificationField, unknown>>): Errors<VerificationField> {
  const fullName = typeof v.fullName === 'string' ? cleanText(v.fullName) : '';
  const momo = typeof v.mobileMoneyNumber === 'string' ? v.mobileMoneyNumber : '';
  const e: Errors<VerificationField> = {};
  if (fullName.length < 3) e.fullName = 'Enter your full name exactly as it appears on your National ID.';
  else if (fullName.length > 150) e.fullName = 'Keep the name under 150 characters.';
  if (!normalizeNin(v.nin)) {
    const n = typeof v.nin === 'string' ? v.nin.replace(/[\s-]/g, '').length : 0;
    e.nin = n && n !== NIN_LENGTH ? `${NIN_HELP} You entered ${n}.` : NIN_HELP;
  }
  if (!momo.trim()) e.mobileMoneyNumber = 'Enter your MTN or Airtel Money number.';
  else if (!isValidUgandanMobile(momo)) e.mobileMoneyNumber = 'Enter a Ugandan MTN or Airtel Money number, e.g. 0772 123456.';
  for (const k of ['idFront', 'idBack', 'selfie'] as const) {
    const val = v[k];
    if (typeof val !== 'string' || !val.startsWith('data:image/')) e[k] = `Add a photo of ${VERIFICATION_DOC_LABELS[k]}.`;
  }
  if (v.consent !== true) e.consent = 'Please agree so we can check your documents.';
  return e;
}
