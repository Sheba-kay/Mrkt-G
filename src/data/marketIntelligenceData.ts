export interface DistrictPriceIndex {
  district: string;
  region: 'South Western' | 'Central / Cattle Corridor' | 'Eastern' | 'Northern' | 'Karamoja';
  marketName: string;
  marketDays: string[];
  averagePricePerKgLive: number; // UGX/kg
  changePercentWeek: number; // e.g. +2.4%
  volumeTradedWeekly: number; // heads
  demandLevel: 'High' | 'Moderate' | 'Very High' | 'Low';
  supplyLevel: 'Adequate' | 'Constrained' | 'Surplus' | 'Tight';
  quarantineStatus: 'Free / Clear' | 'Monitored' | 'Movement Permit Required';
  breedPrices: {
    ankole: number;
    boran: number;
    friesianCross: number;
    zebu: number;
  };
  classPrices: {
    slaughterSteer: number; // UGX/kg
    breedingHeifer: number; // avg total UGX
    dairyCow: number; // avg total UGX
    studBull: number; // avg total UGX
  };
  keyNotes: string;
}

export interface HistoricalPricePoint {
  month: string;
  year: number;
  ankolePricePerKg: number;
  boranPricePerKg: number;
  friesianCrossPricePerKg: number;
  zebuPricePerKg: number;
  nationalAverageKg: number;
  seasonTag?: string; // 'Rainy Flush', 'Dry Season Dip', 'Eid / Festive Peak', etc.
}

export interface CattleMarketDay {
  id: string;
  name: string;
  district: string;
  location: string;
  days: string;
  estimatedHeadsPerDay: number;
  primaryBreeds: string[];
  facilities: string[];
  veterinaryPresence: boolean;
  loadingRamps: boolean;
  weighbridgeAvailable: boolean;
}

export const DISTRICT_PRICE_INDICES: DistrictPriceIndex[] = [
  {
    district: 'Mbarara',
    region: 'South Western',
    marketName: 'Rwentobo & Biharwe Cattle Hub',
    marketDays: ['Monday', 'Thursday'],
    averagePricePerKgLive: 8600,
    changePercentWeek: 3.2,
    volumeTradedWeekly: 1450,
    demandLevel: 'Very High',
    supplyLevel: 'Adequate',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 8800,
      boran: 9200,
      friesianCross: 7900,
      zebu: 7500
    },
    classPrices: {
      slaughterSteer: 8900,
      breedingHeifer: 2800000,
      dairyCow: 4200000,
      studBull: 5500000
    },
    keyNotes: 'Heavy buyer competition from Kampala meat processors and regional abattoirs; premium paid for Ankole trophy horns.'
  },
  {
    district: 'Kiruhura',
    region: 'South Western',
    marketName: 'Sanga & Nyakashashara Kraal Yard',
    marketDays: ['Tuesday', 'Friday'],
    averagePricePerKgLive: 8900,
    changePercentWeek: 4.1,
    volumeTradedWeekly: 1980,
    demandLevel: 'Very High',
    supplyLevel: 'Tight',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 9400,
      boran: 9500,
      friesianCross: 8300,
      zebu: 7800
    },
    classPrices: {
      slaughterSteer: 9100,
      breedingHeifer: 3200000,
      dairyCow: 4500000,
      studBull: 6800000
    },
    keyNotes: 'Prime origin for pedigree Ankole genetics. Steady demand for heifers for cross-breeding programs.'
  },
  {
    district: 'Nakasongola',
    region: 'Central / Cattle Corridor',
    marketName: 'Nabiswera & Kakooge Cattle Mart',
    marketDays: ['Wednesday', 'Saturday'],
    averagePricePerKgLive: 8200,
    changePercentWeek: -1.2,
    volumeTradedWeekly: 1120,
    demandLevel: 'High',
    supplyLevel: 'Adequate',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 8100,
      boran: 8700,
      friesianCross: 7600,
      zebu: 7400
    },
    classPrices: {
      slaughterSteer: 8400,
      breedingHeifer: 2400000,
      dairyCow: 3600000,
      studBull: 4800000
    },
    keyNotes: 'Strategic corridor transit hub. Excellent Boran and Zebu beef lots with direct highway access.'
  },
  {
    district: 'Mukono / Kyetume',
    region: 'Central / Cattle Corridor',
    marketName: 'Kyetume Livestock Terminal',
    marketDays: ['Wednesday', 'Saturday'],
    averagePricePerKgLive: 9600,
    changePercentWeek: 2.8,
    volumeTradedWeekly: 2600,
    demandLevel: 'Very High',
    supplyLevel: 'Constrained',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 9500,
      boran: 9900,
      friesianCross: 8900,
      zebu: 8400
    },
    classPrices: {
      slaughterSteer: 9800,
      breedingHeifer: 2900000,
      dairyCow: 4100000,
      studBull: 5800000
    },
    keyNotes: 'Primary wholesale hub serving metropolitan Kampala. Weighbridge operational on market mornings.'
  },
  {
    district: 'Ntungamo',
    region: 'South Western',
    marketName: 'Rubaare & Kafunjo Ground',
    marketDays: ['Thursday', 'Sunday'],
    averagePricePerKgLive: 8400,
    changePercentWeek: 1.5,
    volumeTradedWeekly: 1300,
    demandLevel: 'High',
    supplyLevel: 'Adequate',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 8700,
      boran: 9000,
      friesianCross: 8100,
      zebu: 7300
    },
    classPrices: {
      slaughterSteer: 8600,
      breedingHeifer: 2700000,
      dairyCow: 3900000,
      studBull: 5200000
    },
    keyNotes: 'Active cross-border trade route. High quality pasture-raised Ankole steers ready for fattening.'
  },
  {
    district: 'Sembabule',
    region: 'Central / Cattle Corridor',
    marketName: 'Lwemiyaga & Mateete Yard',
    marketDays: ['Monday', 'Friday'],
    averagePricePerKgLive: 8300,
    changePercentWeek: 0.8,
    volumeTradedWeekly: 980,
    demandLevel: 'Moderate',
    supplyLevel: 'Surplus',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 8500,
      boran: 8800,
      friesianCross: 7800,
      zebu: 7200
    },
    classPrices: {
      slaughterSteer: 8500,
      breedingHeifer: 2350000,
      dairyCow: 3500000,
      studBull: 4600000
    },
    keyNotes: 'Extensive ranch holdings; bulk herd lot discounts common for 10+ head orders.'
  },
  {
    district: 'Isingiro',
    region: 'South Western',
    marketName: 'Kaberebere & Endiinzi Market',
    marketDays: ['Wednesday', 'Saturday'],
    averagePricePerKgLive: 8100,
    changePercentWeek: -0.5,
    volumeTradedWeekly: 1050,
    demandLevel: 'Moderate',
    supplyLevel: 'Adequate',
    quarantineStatus: 'Monitored',
    breedPrices: {
      ankole: 8400,
      boran: 8600,
      friesianCross: 7700,
      zebu: 7100
    },
    classPrices: {
      slaughterSteer: 8300,
      breedingHeifer: 2250000,
      dairyCow: 3400000,
      studBull: 4500000
    },
    keyNotes: 'Border transit sector; check district livestock movement permit (DLMP) requirements before transit.'
  },
  {
    district: 'Soroti',
    region: 'Eastern',
    marketName: 'Arapai Cattle Mart',
    marketDays: ['Thursday'],
    averagePricePerKgLive: 7800,
    changePercentWeek: 3.6,
    volumeTradedWeekly: 1650,
    demandLevel: 'High',
    supplyLevel: 'Adequate',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 7900,
      boran: 8400,
      friesianCross: 7400,
      zebu: 7600
    },
    classPrices: {
      slaughterSteer: 8100,
      breedingHeifer: 1950000,
      dairyCow: 2900000,
      studBull: 3900000
    },
    keyNotes: 'Eastern hub renowned for hearty Short-Horned Zebu and draught oxen pairs.'
  },
  {
    district: 'Gulu',
    region: 'Northern',
    marketName: 'Layibi & Unyama Livestock Ground',
    marketDays: ['Tuesday', 'Saturday'],
    averagePricePerKgLive: 7900,
    changePercentWeek: 1.9,
    volumeTradedWeekly: 890,
    demandLevel: 'High',
    supplyLevel: 'Constrained',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 8000,
      boran: 8500,
      friesianCross: 7600,
      zebu: 7700
    },
    classPrices: {
      slaughterSteer: 8200,
      breedingHeifer: 2100000,
      dairyCow: 3100000,
      studBull: 4200000
    },
    keyNotes: 'Growing restocking initiatives driving demand for hardy Zebu and Boran cross heifers.'
  },
  {
    district: 'Ngora',
    region: 'Eastern',
    marketName: 'Mukura Cattle Mart',
    marketDays: ['Monday', 'Friday'],
    averagePricePerKgLive: 7600,
    changePercentWeek: 0.5,
    volumeTradedWeekly: 740,
    demandLevel: 'Moderate',
    supplyLevel: 'Adequate',
    quarantineStatus: 'Free / Clear',
    breedPrices: {
      ankole: 7700,
      boran: 8200,
      friesianCross: 7200,
      zebu: 7500
    },
    classPrices: {
      slaughterSteer: 7800,
      breedingHeifer: 1850000,
      dairyCow: 2750000,
      studBull: 3600000
    },
    keyNotes: 'High availability of working draft oxen pairs and disease-hardy indigenous feeder stock.'
  },
  {
    district: 'Kotido',
    region: 'Karamoja',
    marketName: 'Kotido Central Livestock Boma',
    marketDays: ['Wednesday'],
    averagePricePerKgLive: 7200,
    changePercentWeek: -2.1,
    volumeTradedWeekly: 2100,
    demandLevel: 'High',
    supplyLevel: 'Surplus',
    quarantineStatus: 'Monitored',
    breedPrices: {
      ankole: 7300,
      boran: 7800,
      friesianCross: 6800,
      zebu: 7300
    },
    classPrices: {
      slaughterSteer: 7400,
      breedingHeifer: 1650000,
      dairyCow: 2400000,
      studBull: 3200000
    },
    keyNotes: 'Largest feeder cattle supply point in the northeast. Bulk traders assemble herds for southern fattening feedlots.'
  },
  {
    district: 'Busia',
    region: 'Eastern',
    marketName: 'Busia Border Cattle Terminal',
    marketDays: ['Tuesday', 'Friday'],
    averagePricePerKgLive: 9400,
    changePercentWeek: 5.2,
    volumeTradedWeekly: 1800,
    demandLevel: 'Very High',
    supplyLevel: 'Tight',
    quarantineStatus: 'Movement Permit Required',
    breedPrices: {
      ankole: 9300,
      boran: 9700,
      friesianCross: 8800,
      zebu: 8900
    },
    classPrices: {
      slaughterSteer: 9600,
      breedingHeifer: 2800000,
      dairyCow: 3950000,
      studBull: 5400000
    },
    keyNotes: 'Cross-border premium hub with active export demand. Mandatory EAC veterinary inspection documentation.'
  }
];

export const HISTORICAL_PRICE_TRENDS: HistoricalPricePoint[] = [
  { month: 'Sep 2025', year: 2025, ankolePricePerKg: 7800, boranPricePerKg: 8200, friesianCrossPricePerKg: 7200, zebuPricePerKg: 6900, nationalAverageKg: 7525, seasonTag: 'Post-Dry Recovery' },
  { month: 'Oct 2025', year: 2025, ankolePricePerKg: 8000, boranPricePerKg: 8400, friesianCrossPricePerKg: 7400, zebuPricePerKg: 7100, nationalAverageKg: 7725, seasonTag: 'Short Rains Pasture Flush' },
  { month: 'Nov 2025', year: 2025, ankolePricePerKg: 8200, boranPricePerKg: 8650, friesianCrossPricePerKg: 7600, zebuPricePerKg: 7250, nationalAverageKg: 7925 },
  { month: 'Dec 2025', year: 2025, ankolePricePerKg: 9100, boranPricePerKg: 9600, friesianCrossPricePerKg: 8400, zebuPricePerKg: 8100, nationalAverageKg: 8800, seasonTag: 'Festive Holiday Peak' },
  { month: 'Jan 2026', year: 2026, ankolePricePerKg: 8300, boranPricePerKg: 8700, friesianCrossPricePerKg: 7700, zebuPricePerKg: 7300, nationalAverageKg: 8000, seasonTag: 'Post-Holiday Cooling' },
  { month: 'Feb 2026', year: 2026, ankolePricePerKg: 8100, boranPricePerKg: 8500, friesianCrossPricePerKg: 7500, zebuPricePerKg: 7100, nationalAverageKg: 7800, seasonTag: 'Dry Season Dip' },
  { month: 'Mar 2026', year: 2026, ankolePricePerKg: 8400, boranPricePerKg: 8800, friesianCrossPricePerKg: 7800, zebuPricePerKg: 7400, nationalAverageKg: 8100, seasonTag: 'Long Rains Onset' },
  { month: 'Apr 2026', year: 2026, ankolePricePerKg: 8650, boranPricePerKg: 9100, friesianCrossPricePerKg: 8050, zebuPricePerKg: 7650, nationalAverageKg: 8360, seasonTag: 'Peak Forage Growth' },
  { month: 'May 2026', year: 2026, ankolePricePerKg: 8800, boranPricePerKg: 9300, friesianCrossPricePerKg: 8200, zebuPricePerKg: 7800, nationalAverageKg: 8525 },
  { month: 'Jun 2026', year: 2026, ankolePricePerKg: 9200, boranPricePerKg: 9750, friesianCrossPricePerKg: 8500, zebuPricePerKg: 8200, nationalAverageKg: 8910, seasonTag: 'Eid-al-Adha Livestock Spike' },
  { month: 'Jul 2026', year: 2026, ankolePricePerKg: 8500, boranPricePerKg: 8900, friesianCrossPricePerKg: 7900, zebuPricePerKg: 7500, nationalAverageKg: 8200, seasonTag: 'Mid-Year Market Readjustment' },
  { month: 'Aug 2026', year: 2026, ankolePricePerKg: 8750, boranPricePerKg: 9250, friesianCrossPricePerKg: 8150, zebuPricePerKg: 7750, nationalAverageKg: 8475, seasonTag: 'Current Week Live Benchmark' },
];

export const CATTLE_MARKET_DAYS: CattleMarketDay[] = [
  {
    id: 'mkt-1',
    name: 'Kyetume Cattle Mart & Abattoir Yard',
    district: 'Mukono',
    location: 'Kyetume Trading Centre, along Jinja Road bypass',
    days: 'Wednesdays & Saturdays (5:00 AM - 2:00 PM)',
    estimatedHeadsPerDay: 2600,
    primaryBreeds: ['Ankole', 'Boran', 'Friesian', 'Zebu'],
    facilities: ['Electronic Weighbridge', 'Veterinary Checkpost', 'Bank Agents / Mobile Money Tents', 'Offloading Ramps'],
    veterinaryPresence: true,
    loadingRamps: true,
    weighbridgeAvailable: true
  },
  {
    id: 'mkt-2',
    name: 'Rwentobo Livestock Hub',
    district: 'Mbarara / Ntungamo border',
    location: 'Rwentobo Town, Mbarara-Kabale Highway',
    days: 'Mondays (6:00 AM - 1:00 PM)',
    estimatedHeadsPerDay: 1800,
    primaryBreeds: ['Ankole Longhorn', 'Boran Beef', 'Cross Heifers'],
    facilities: ['Dip Tank Treatment Point', 'Holding Bomas', 'Veterinary Inspection Shed', 'Transporter Assembly Point'],
    veterinaryPresence: true,
    loadingRamps: true,
    weighbridgeAvailable: false
  },
  {
    id: 'mkt-3',
    name: 'Sanga Pastoral Gathering',
    district: 'Kiruhura',
    location: 'Sanga Town, adjacent to Lake Mburo corridor',
    days: 'Tuesdays & Fridays (6:00 AM - 12:00 PM)',
    estimatedHeadsPerDay: 1400,
    primaryBreeds: ['Registered Ankole Longhorns', 'Dairy Heifers', 'Stud Bulls'],
    facilities: ['Genetics Registration Desk', 'Shaded Pens', 'Veterinary Tagging Office'],
    veterinaryPresence: true,
    loadingRamps: true,
    weighbridgeAvailable: false
  },
  {
    id: 'mkt-4',
    name: 'Nabiswera Livestock Mart',
    district: 'Nakasongola',
    location: 'Nabiswera Centre, Central Corridor',
    days: 'Wednesdays (6:30 AM - 3:00 PM)',
    estimatedHeadsPerDay: 1100,
    primaryBreeds: ['Boran', 'Zebu', 'Fattened Steers'],
    facilities: ['Watering Troughs', 'Loading Chutes', 'District Permit Clearance Desk'],
    veterinaryPresence: true,
    loadingRamps: true,
    weighbridgeAvailable: true
  },
  {
    id: 'mkt-5',
    name: 'Arapai Cattle Auction',
    district: 'Soroti',
    location: 'Arapai Sub-county, Soroti-Moroto Road',
    days: 'Thursdays (5:30 AM - 2:00 PM)',
    estimatedHeadsPerDay: 1700,
    primaryBreeds: ['Small East African Zebu', 'Draft Oxen', 'Feeder Calves'],
    facilities: ['Auction Ring with PA System', 'Veterinary Quarantine Yard', 'Direct Rail & Road Siding'],
    veterinaryPresence: true,
    loadingRamps: true,
    weighbridgeAvailable: false
  },
  {
    id: 'mkt-6',
    name: 'Busia Border Livestock Exchange',
    district: 'Busia',
    location: 'Busia Export Clearance Zone',
    days: 'Tuesdays & Fridays (6:00 AM - 4:00 PM)',
    estimatedHeadsPerDay: 1900,
    primaryBreeds: ['Crossbred Slaughter Bulls', 'Zebu Steers', 'Ankole Beef'],
    facilities: ['EAC Cross-Border Vet Laboratory', 'Quarantine Holding Pens', 'Customs Clearance Office'],
    veterinaryPresence: true,
    loadingRamps: true,
    weighbridgeAvailable: true
  }
];
