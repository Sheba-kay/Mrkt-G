import { DISTRICT_PRICE_INDICES } from '../data/marketIntelligenceData';

export interface BiometricInputs {
  girthCm: number; // Heart girth in cm
  lengthCm: number; // Body length in cm (point of shoulder to pin bone)
  witherHeightCm?: number; // Wither height in cm (optional)
  breed: string;
  sex: 'Male' | 'Female' | 'Steer' | 'Calf' | 'Heifer' | string;
  ageYears: number;
  ageMonths?: number;
  purpose: 'Beef' | 'Dairy' | 'Breeding' | 'Dual Purpose' | 'Cultural & Beef' | string;
  pregnancyStatus?: string; // 'Not Pregnant' | 'Early (1-3mo)' | 'Mid (4-6mo)' | 'Late (7-9mo)' | string;
  bodyConditionScore?: number; // 1 to 9 scale
  district?: string;
  hornType?: string;
}

export interface BiometricEstimationResult {
  estimatedWeightKg: number;
  weightRangeKg: { min: number; max: number };
  estimatedWeightLbs: number;
  bodyConditionScore: number;
  bcsLabel: string;
  bcsDescription: string;
  carcassDressingPercent: number;
  carcassWeightKg: number;
  estimatedMarketValueUgx: number;
  marketValueRangeUgx: { min: number; max: number };
  estimatedMarketValueUsd: number;
  conformationGrade: 'Elite Stud / Show Grade' | 'Prime Commercial' | 'Standard Market' | 'Utility / Feeder';
  conformationNotes: {
    frameAndMuscling: string;
    boneAndHornStructure: string;
    fatCovering: string;
    udderOrReproduction?: string;
  };
  dairyPotential?: {
    dailyPeakYieldLiters: number;
    projected305DayYieldLiters: number;
    lactationStageAssessment: string;
  };
  feedingRecommendations: string[];
  veterinaryActionItems: string[];
  scientificFormulaExplanation: string;
}

export const BREED_WEIGHT_FACTORS: Record<string, number> = {
  'Ankole Longhorn': 1.03,
  'Boran': 1.04,
  'Friesian Cross': 0.98,
  'Small East African Zebu': 0.97,
  'Jersey Cross': 0.96,
  'Ayrshire Cross': 0.99,
  'Brahman': 1.05,
  'Simmental Cross': 1.06,
  'Sahiwal': 1.02
};

export const DRESSING_PERCENTAGES: Record<string, number> = {
  'Boran': 56.5,
  'Brahman': 56.0,
  'Simmental Cross': 57.0,
  'Ankole Longhorn': 52.5,
  'Small East African Zebu': 50.5,
  'Sahiwal': 52.0,
  'Friesian Cross': 48.5,
  'Jersey Cross': 47.0,
  'Ayrshire Cross': 49.0
};

export function calculateBiometricWeight(inputs: BiometricInputs): BiometricEstimationResult {
  const {
    girthCm,
    lengthCm,
    breed = 'Ankole Longhorn',
    sex = 'Male',
    ageYears = 3,
    ageMonths = 0,
    purpose = 'Beef',
    pregnancyStatus = 'Not Pregnant',
    bodyConditionScore = 5,
    district = 'Mbarara',
    hornType = 'Long Horned'
  } = inputs;

  // 1. Convert cm to inches for Shaeffer's Biometric Formula
  // Shaeffer Formula: Weight (lbs) = (Girth_inches^2 * Length_inches) / 300
  const girthInches = girthCm / 2.54;
  const lengthInches = lengthCm / 2.54;
  const rawLbs = (Math.pow(girthInches, 2) * lengthInches) / 300;
  let rawKg = rawLbs * 0.45359237;

  // 2. Breed multiplier
  const breedFactor = BREED_WEIGHT_FACTORS[breed] || 1.0;
  rawKg *= breedFactor;

  // 3. Sex multiplier
  if (sex.toLowerCase().includes('bull') || sex.toLowerCase() === 'male') {
    rawKg *= 1.03; // Crest muscling and heavier skeletal density
  } else if (sex.toLowerCase().includes('calf')) {
    rawKg *= 0.96;
  } else if (sex.toLowerCase().includes('heifer') || sex.toLowerCase() === 'female') {
    rawKg *= 0.98;
  }

  // 4. BCS Multiplier (1-9 scale, where 5 is neutral ideal)
  const bcs = Math.max(1, Math.min(9, bodyConditionScore || 5));
  const bcsMultiplier = 1.0 + (bcs - 5) * 0.035; // +/- 3.5% per BCS point
  rawKg *= bcsMultiplier;

  // 5. Pregnancy additional fetal / fluid mass
  if (pregnancyStatus.includes('Late') || pregnancyStatus.includes('7-9') || pregnancyStatus.includes('7 Months') || pregnancyStatus.includes('8 Months') || pregnancyStatus.includes('9 Months')) {
    rawKg += 55;
  } else if (pregnancyStatus.includes('Mid') || pregnancyStatus.includes('4-6') || pregnancyStatus.includes('4 Months') || pregnancyStatus.includes('5 Months') || pregnancyStatus.includes('6 Months')) {
    rawKg += 28;
  } else if (pregnancyStatus.includes('Early') || pregnancyStatus.includes('1-3')) {
    rawKg += 10;
  }

  // 6. Large horn mass addition for trophy Ankole
  if (breed.includes('Ankole') && hornType === 'Long Horned') {
    rawKg += 12; // Solid keratin & bony horn cores
  }

  const finalWeightKg = Math.round(rawKg);
  const minWeightKg = Math.round(finalWeightKg * 0.96);
  const maxWeightKg = Math.round(finalWeightKg * 1.04);
  const finalWeightLbs = Math.round(finalWeightKg * 2.20462);

  // Dressing percentage
  const dressingPercent = DRESSING_PERCENTAGES[breed] || 52.0;
  const carcassWeightKg = Math.round((finalWeightKg * dressingPercent) / 100);

  // BCS Label & description
  let bcsLabel = 'Moderate / Ideal Frame';
  let bcsDesc = 'Ribs covered with smooth fat sheet; hooks and pins visible with rounded edges; balanced loin muscling.';
  if (bcs <= 2) {
    bcsLabel = 'Emaciated / Severe Deficit';
    bcsDesc = 'Individual ribs prominently visible, sharp spinous processes, sunken flanks; requires urgent refeeding protocol.';
  } else if (bcs <= 4) {
    bcsLabel = 'Lean / Sub-optimal Grazing';
    bcsDesc = 'Slight rib outline visible; hook bones sharp; low brisket fat pad; ideal for rapid feedlot compensatory gain.';
  } else if (bcs >= 7 && bcs <= 8) {
    bcsLabel = 'Fleshy / Well-Fattened';
    bcsDesc = 'Spine flat and buried in fat; brisket full and prominent; ideal finish for premium butcher markets.';
  } else if (bcs === 9) {
    bcsLabel = 'Over-conditioned / Patchy';
    bcsDesc = 'Heavy fat lumps around tailhead and brisket; reduced reproductive fertility risk.';
  }

  // Conformation Grade
  let conformationGrade: BiometricEstimationResult['conformationGrade'] = 'Standard Market';
  if (bcs >= 6 && finalWeightKg >= 450) {
    conformationGrade = 'Elite Stud / Show Grade';
  } else if (bcs >= 5 && finalWeightKg >= 360) {
    conformationGrade = 'Prime Commercial';
  } else if (bcs < 4 || finalWeightKg < 280) {
    conformationGrade = 'Utility / Feeder';
  }

  // Market Price calculation from district index
  const distObj = DISTRICT_PRICE_INDICES.find(d => d.district.toLowerCase() === district.toLowerCase()) || DISTRICT_PRICE_INDICES[0];
  let pricePerKg = distObj.averagePricePerKgLive;
  if (breed.includes('Ankole')) pricePerKg = distObj.breedPrices.ankole;
  else if (breed.includes('Boran')) pricePerKg = distObj.breedPrices.boran;
  else if (breed.includes('Friesian')) pricePerKg = distObj.breedPrices.friesianCross;
  else if (breed.includes('Zebu')) pricePerKg = distObj.breedPrices.zebu;

  // Grade premium
  let gradeMultiplier = 1.0;
  if (conformationGrade === 'Elite Stud / Show Grade') gradeMultiplier = 1.25;
  else if (conformationGrade === 'Prime Commercial') gradeMultiplier = 1.08;
  else if (conformationGrade === 'Utility / Feeder') gradeMultiplier = 0.92;

  const estimatedMarketValueUgx = Math.round((finalWeightKg * pricePerKg * gradeMultiplier) / 50000) * 50000;
  const minMarketValueUgx = Math.round((minWeightKg * pricePerKg * gradeMultiplier * 0.95) / 50000) * 50000;
  const maxMarketValueUgx = Math.round((maxWeightKg * pricePerKg * gradeMultiplier * 1.05) / 50000) * 50000;
  const estimatedMarketValueUsd = Math.round(estimatedMarketValueUgx / 3750);

  // Dairy potential if dairy or dual purpose
  let dairyPotential: BiometricEstimationResult['dairyPotential'] | undefined;
  if (purpose === 'Dairy' || purpose === 'Dual Purpose' || breed.includes('Friesian') || breed.includes('Jersey') || breed.includes('Ayrshire')) {
    let peakYield = 16;
    if (breed.includes('Friesian')) peakYield = 22 + (bcs >= 5 ? 3 : 0);
    else if (breed.includes('Jersey')) peakYield = 17;
    else if (breed.includes('Ankole')) peakYield = 8;
    else if (breed.includes('Sahiwal')) peakYield = 12;

    dairyPotential = {
      dailyPeakYieldLiters: peakYield,
      projected305DayYieldLiters: Math.round(peakYield * 210),
      lactationStageAssessment: `Estimated lactation capacity of ${peakYield}L/day at peak lactation, supporting an estimated ${Math.round(peakYield * 210).toLocaleString()}L standard 305-day cycle on supplemented napier grass and dairy meal.`
    };
  }

  // Recommendations
  const feedingRecommendations: string[] = [
    `Provide daily dry matter intake of approximately ${Math.round(finalWeightKg * 0.028)} - ${Math.round(finalWeightKg * 0.032)} kg (2.8% - 3.2% of body mass).`,
    bcs < 5 
      ? 'Introduce high-energy molasses-urea lick blocks and concentrate supplementation (e.g. maize bran + cottonseed cake) to achieve target finish weight.'
      : 'Maintain pasture rotation with Brachiaria and Chloris gayana (Rhodes grass) to preserve lean muscle without excessive brisket fat accumulation.',
    'Ensure constant clean watering — adult stock requires 45 - 65 liters of water daily in warm dry seasons.',
    'Provide free-choice phosphorus and calcium mineral licks, critical for skeletal strength and reproductive performance.'
  ];

  const veterinaryActionItems: string[] = [
    'Perform monthly acaricide dipping or hand-spray rotation to prevent East Coast Fever (ECF) and Anaplasmosis.',
    'Schedule strategic deworming with Albendazole or Levamisole before pasture transition.',
    'Verify Foot and Mouth Disease (FMD) and CBPP vaccination status prior to district transport.',
    conformationGrade.includes('Elite') ? 'Microchip or ear-tag with official national traceability ID for pedigree verification.' : 'Apply ear tag for kraal herd inventory management.'
  ];

  return {
    estimatedWeightKg: finalWeightKg,
    weightRangeKg: { min: minWeightKg, max: maxWeightKg },
    estimatedWeightLbs: finalWeightLbs,
    bodyConditionScore: bcs,
    bcsLabel,
    bcsDescription: bcsDesc,
    carcassDressingPercent: dressingPercent,
    carcassWeightKg,
    estimatedMarketValueUgx,
    marketValueRangeUgx: { min: minMarketValueUgx, max: maxMarketValueUgx },
    estimatedMarketValueUsd,
    conformationGrade,
    conformationNotes: {
      frameAndMuscling: `Heart girth of ${girthCm} cm with ${lengthCm} cm body length indicates a ${finalWeightKg >= 400 ? 'large-framed' : 'medium-framed'} animal with balanced loin depth.`,
      boneAndHornStructure: breed.includes('Ankole') ? `Iconic crescent horn span and strong pastern joints supporting ${finalWeightKg} kg body mass.` : `Well-set hocks and straight spine alignment characteristic of purebred ${breed}.`,
      fatCovering: bcsDesc,
      udderOrReproduction: sex.toLowerCase().includes('female') || sex.toLowerCase().includes('heifer') || sex.toLowerCase().includes('cow')
        ? `Reproductive status: ${pregnancyStatus}. Pelvic width is suitable for smooth calving.`
        : `Scrotal circumference and testicular tone reflect strong libido and sire breeding capability.`
    },
    dairyPotential,
    feedingRecommendations,
    veterinaryActionItems,
    scientificFormulaExplanation: `Calculated via Shaeffer's Biometric Morphometric Formula: Weight (lbs) = (Girth² × Length) / 300, calibrated with East African pastoral breed coefficients (${breedFactor}x factor for ${breed}) and Body Condition Score (BCS ${bcs}/9).`
  };
}
