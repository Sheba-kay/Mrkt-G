// Live-weight estimate from tape measurements.
//
// Method: weight ≈ k × girth² × length (metres) — the heart-girth × body-length
// method (Schaeffer / Quetelet). With k ≈ 92.3 this is exactly Schaeffer's
// formula: lb = girth(in)² × length(in) / 300.
//
// What changed from the old calculator, and why:
// - Girth already reflects body condition, gut fill and pregnancy, so the old
//   extra multipliers for BCS, sex and breed, and the fixed +12 kg "horn mass"
//   and +28/+55 kg pregnancy additions, counted the same thing twice. They are
//   gone. BCS now only affects the carcass estimate.
// - The k per breed group is a starting point. Zebu and Ankole cattle carry
//   less body mass for a given chest size than European breeds, so their k is
//   lower. Local calibration (a few animals weighed on a scale) replaces it.
// - Ranges reflect the real error of tape methods (about ±8% when measured
//   well), not ±4%.

export type BreedGroup = 'ankole' | 'zebu' | 'dairy' | 'beef';
export type AnimalClass = 'bull' | 'steer' | 'cow' | 'heifer' | 'calf';
export type Pregnancy = 'none' | 'early' | 'mid' | 'late';

export const BREED_GROUPS: { id: BreedGroup; label: string; examples: string; k: number; dressing: number }[] = [
  { id: 'ankole', label: 'Ankole', examples: 'Ankole, Ankole-Watusi, Ankole crosses', k: 86, dressing: 50 },
  { id: 'zebu', label: 'Zebu types', examples: 'Boran, Sahiwal, Brahman, Nganda, Nguni, East African Zebu', k: 88, dressing: 52 },
  { id: 'dairy', label: 'Dairy breeds & crosses', examples: 'Friesian/Holstein, Jersey, Ayrshire, Guernsey', k: 90, dressing: 48 },
  { id: 'beef', label: 'European beef & crosses', examples: 'Simmental, Charolais, Hereford, Angus', k: 94, dressing: 55 }
];

export const ANIMAL_CLASSES: { id: AnimalClass; label: string }[] = [
  { id: 'bull', label: 'Bull' },
  { id: 'steer', label: 'Steer / ox' },
  { id: 'cow', label: 'Cow' },
  { id: 'heifer', label: 'Heifer' },
  { id: 'calf', label: 'Calf (under 1 year)' }
];

export const BCS_LABELS: Record<number, string> = {
  1: 'Emaciated', 2: 'Very thin', 3: 'Thin', 4: 'Moderately thin', 5: 'Moderate',
  6: 'Good', 7: 'Fleshy', 8: 'Fat', 9: 'Very fat'
};

/** Typical length ÷ girth for adult cattle, used only when length was not measured. */
export const LENGTH_TO_GIRTH = 0.84;

export const LIMITS = { girthMin: 60, girthMax: 260, lengthMin: 40, lengthMax: 220 } as const;

export function breedGroupFor(breed: string | undefined): BreedGroup {
  const b = (breed ?? '').toLowerCase();
  if (/ankole|watusi|nyankole/.test(b)) return 'ankole';
  if (/friesian|holstein|jersey|ayrshire|guernsey|dairy/.test(b)) return 'dairy';
  if (/simmental|fleckvieh|charolais|hereford|angus|limousin/.test(b)) return 'beef';
  return 'zebu';
}

export function classFor(type: string | undefined, sex: string | undefined): AnimalClass {
  const t = (type ?? '').toLowerCase();
  if (t === 'bull' || t === 'steer' || t === 'cow' || t === 'heifer' || t === 'calf') return t;
  return (sex ?? '').toLowerCase() === 'female' ? 'cow' : 'bull';
}

export function pregnancyFor(status: string | undefined): Pregnancy {
  const s = (status ?? '').toLowerCase();
  if (!s || s === 'n/a' || /open|not pregnant|ready/.test(s)) return 'none';
  if (/7\+|heavily|late|[789]\s*month/.test(s)) return 'late';
  if (/4-6|mid|[456]\s*month/.test(s)) return 'mid';
  if (/2-3|1-3|early|[123]\s*month|in-calf|pregnant/.test(s)) return 'early';
  return 'none';
}

export interface Calibration {
  /** Measured scale weight ÷ formula estimate, one entry per weighed animal. */
  ratios: number[];
}

export interface EstimateInput {
  girthCm: number;
  /** Omit when it could not be measured; it is then assumed from girth. */
  lengthCm?: number;
  group: BreedGroup;
  animalClass: AnimalClass;
  ageMonthsTotal: number;
  pregnancy: Pregnancy;
  bcs: number;
  calibration?: Calibration;
}

export interface Estimate {
  weightKg: number;
  minKg: number;
  maxKg: number;
  /** ± fraction used for the range, e.g. 0.08. */
  uncertainty: number;
  /** k actually applied (after calibration). */
  k: number;
  calibrationFactor: number;
  calibrationCount: number;
  lengthAssumed: boolean;
  dressingPercent: number;
  carcassKg: number;
  dryMatterKg: { min: number; max: number };
  warnings: string[];
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const round5 = (n: number) => Math.round(n / 5) * 5;

/** Formula weight before calibration (kg). */
export function rawWeightKg(girthCm: number, lengthCm: number, k: number): number {
  return k * (girthCm / 100) ** 2 * (lengthCm / 100);
}

/** Usable calibration factor: mean ratio, ignoring outliers, kept within ±20%. */
export function calibrationFactor(cal?: Calibration): { factor: number; count: number } {
  const ratios = (cal?.ratios ?? []).filter(r => Number.isFinite(r) && r > 0.6 && r < 1.4);
  if (!ratios.length) return { factor: 1, count: 0 };
  return { factor: Math.min(1.2, Math.max(0.8, mean(ratios))), count: ratios.length };
}

export function estimateWeight(input: EstimateInput): Estimate {
  const group = BREED_GROUPS.find(g => g.id === input.group) ?? BREED_GROUPS[1];
  const warnings: string[] = [];
  const girth = input.girthCm;
  const lengthAssumed = !input.lengthCm;
  const length = input.lengthCm || girth * LENGTH_TO_GIRTH;

  const { factor, count } = calibrationFactor(input.calibration);
  const k = group.k * factor;
  const weight = rawWeightKg(girth, length, k);

  // Uncertainty: ±8% for a good tape measurement; wider where the method is weaker.
  let u = count >= 3 ? 0.06 : count >= 1 ? 0.07 : 0.08;
  if (lengthAssumed) u += 0.05;
  // Age 0 means "not given", not a newborn.
  if (input.animalClass === 'calf' || (input.ageMonthsTotal > 0 && input.ageMonthsTotal < 12)) u += 0.03;
  if (input.pregnancy === 'late') u += 0.03;
  if (input.bcs <= 2 || input.bcs >= 8) u += 0.02;

  // Plausibility checks: most bad estimates come from a mis-read or mis-placed tape.
  if (!lengthAssumed) {
    const ratio = length / girth;
    if (ratio < 0.65) warnings.push('Body length looks short for that girth. Measure from the point of the shoulder to the pin bone (beside the tail), with the animal standing square.');
    else if (ratio > 1.05) warnings.push('Body length looks long for that girth. Make sure the tape stops at the pin bone, not the tail, and that the girth tape is snug behind the front legs.');
  }
  if (input.animalClass === 'calf' && weight > 300) warnings.push('That is heavy for a calf under a year. Check the class and the measurements.');
  if (input.ageMonthsTotal >= 30 && weight < 150 && input.animalClass !== 'calf') warnings.push('That is light for an adult animal. Check that the girth was measured in centimetres all the way round.');
  if (input.pregnancy === 'late') warnings.push('In late pregnancy the belly is not in the girth line, so the tape can under-read. Treat the range as approximate.');
  if (lengthAssumed) warnings.push('Body length was not measured, so it was assumed from the girth. Measure it to narrow the range.');

  // Carcass yield: breed group, adjusted for class and condition (fatter animals dress out higher).
  let dressing = group.dressing;
  if (input.animalClass === 'bull' || input.animalClass === 'steer') dressing += 1;
  if (input.animalClass === 'cow') dressing -= 1;
  if (input.animalClass === 'calf') dressing -= 2;
  dressing += input.bcs >= 5 ? (input.bcs - 5) * 1 : (input.bcs - 5) * 1.5;
  dressing = Math.min(60, Math.max(42, dressing));

  return {
    weightKg: round5(weight),
    minKg: round5(weight * (1 - u)),
    maxKg: round5(weight * (1 + u)),
    uncertainty: u,
    k: Math.round(k * 10) / 10,
    calibrationFactor: factor,
    calibrationCount: count,
    lengthAssumed,
    dressingPercent: Math.round(dressing * 10) / 10,
    carcassKg: round5((weight * dressing) / 100),
    dryMatterKg: { min: Math.round(weight * 0.025), max: Math.round(weight * 0.03) },
    warnings
  };
}

// ------------------------------------------------------------------------------
// Value from real marketplace listings (asking prices), not a fixed price table.
// ------------------------------------------------------------------------------

export interface PriceComparable {
  price: number;
  weightKg: number;
  district: string;
  breed: string;
}

const quantile = (sorted: number[], q: number) => {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
};

export interface ValueEstimate {
  pricePerKg: number;
  valueUgx: number;
  minUgx: number;
  maxUgx: number;
  basis: string;
  count: number;
}

/**
 * Median asking price per kg of comparable active listings: same breed group and
 * district if there are at least 3, else same breed group anywhere, else all.
 * Returns null when there are fewer than 3 usable listings.
 */
export function estimateValue(est: Pick<Estimate, 'weightKg' | 'minKg' | 'maxKg'>, group: BreedGroup, district: string, listings: PriceComparable[]): ValueEstimate | null {
  const usable = listings.filter(l => l.weightKg >= 30 && l.price > 0 && l.price / l.weightKg > 1000 && l.price / l.weightKg < 60000);
  const sameGroup = usable.filter(l => breedGroupFor(l.breed) === group);
  const groupLabel = BREED_GROUPS.find(g => g.id === group)?.label ?? 'similar';
  const tiers: [PriceComparable[], string][] = [
    [sameGroup.filter(l => l.district.toLowerCase() === district.toLowerCase()), `${groupLabel} listings in ${district}`],
    [sameGroup, `${groupLabel} listings`],
    [usable, 'listings on Katale']
  ];
  const tier = tiers.find(([xs]) => xs.length >= 3);
  if (!tier) return null;
  const perKg = tier[0].map(l => l.price / l.weightKg).sort((a, b) => a - b);
  const median = quantile(perKg, 0.5);
  const round = (n: number) => Math.round(n / 10_000) * 10_000;
  return {
    pricePerKg: Math.round(median),
    valueUgx: round(est.weightKg * median),
    minUgx: round(est.minKg * quantile(perKg, 0.25)),
    maxUgx: round(est.maxKg * quantile(perKg, 0.75)),
    basis: tier[1],
    count: tier[0].length
  };
}
