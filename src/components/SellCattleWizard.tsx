import React, { useRef, useState } from 'react';
import {
  PlusCircle,
  ArrowRight,
  ArrowLeft,
  Upload,
  Sparkles,
  Check,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  Video,
  ShieldCheck,
  MapPin,
  Edit2,
  Trash2
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { CattleType, CattleSex } from '../types';
import { DISTRICTS } from '../data/mockData';
import { BREEDS_DATA } from '../data/breedsData';
import { formatCurrency, formatAge } from '../utils/formatters';
import { PhotoManager } from './ui/PhotoManager';
import { toast } from './ui/Toaster';
import { validateListingFields, FIELD_LABELS, LISTING_LIMITS, type ListingFields } from '../shared/validation';
import { FieldError, CharCount, invalid, errorRing, focusFirstInvalid } from './ui/Field';

/** The input each field's error points at (for focus and aria-describedby). */
const FIELD_IDS: Partial<Record<keyof ListingFields, string>> = {
  type: 'wz-type',
  breed: 'wz-breed',
  sex: 'wz-sex',
  ageYears: 'wz-age-years',
  ageMonths: 'wz-age-months',
  weightKg: 'wz-weight',
  dailyMilkYieldLiters: 'wz-milk',
  pregnancyStatus: 'wz-preg',
  price: 'wz-price',
  district: 'wz-district',
  subcounty: 'wz-subcounty',
  photos: 'wz-photos',
  videoUrl: 'wz-video',
  title: 'wz-title',
  healthStatus: 'wz-health',
  vaccinationStatus: 'wz-vacc',
  description: 'wz-desc'
};

/** Which wizard step each field is entered on. */
const STEP_FIELDS: Record<number, (keyof ListingFields)[]> = {
  1: ['type'],
  2: ['breed', 'sex', 'ageYears', 'ageMonths', 'weightKg', 'dailyMilkYieldLiters', 'pregnancyStatus'],
  3: ['price'],
  4: ['district', 'subcounty'],
  5: ['photos', 'videoUrl'],
  6: ['title', 'healthStatus', 'vaccinationStatus', 'description']
};

const PRESET_PHOTOS = [
  'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1527153857715-3908f2ae5e81?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1596733430284-f7437764b1a9?auto=format&fit=crop&w=1200&q=80'
];

export const SellCattleWizard: React.FC = () => {
  const { createListing, setActiveTab, openCattleDetail, currency, dataSource } = useMarketplace();
  // Stock photos are only for the offline demo; real listings must show the real animal.
  const isDemo = dataSource === 'offline';

  const [currentStep, setCurrentStep] = useState<number>(1);

  // Form State
  const [type, setType] = useState<CattleType>('Bull');
  const [breed, setBreed] = useState<string>('Ankole-Watusi');
  const [customBreed, setCustomBreed] = useState<string>('');
  const [sex, setSex] = useState<CattleSex>('Male');
  const [ageYears, setAgeYears] = useState<number>();
  const [ageMonths, setAgeMonths] = useState<number>();
  const [weightKg, setWeightKg] = useState<number>();
  const [horns, setHorns] = useState<'Long Horned' | 'Polled (Hornless)' | 'Standard Horns' | 'Dehorned'>('Long Horned');
  const [purpose, setPurpose] = useState<'Dairy' | 'Beef' | 'Breeding' | 'Dual Purpose'>('Breeding');
  
  // Female-specific conditional fields
  const [pregnancyStatus, setPregnancyStatus] = useState<string>('N/A');
  const [calvingHistory, setCalvingHistory] = useState<string>('');
  const [dailyMilkYieldLiters, setDailyMilkYieldLiters] = useState<number | undefined>(undefined);
  
  // Male/Breeding specific
  const [breedingStatus, setBreedingStatus] = useState<string>('');

  // Pricing
  const [priceUGX, setPriceUGX] = useState<number>(0);
  const [negotiable, setNegotiable] = useState<boolean>(true);

  // Location
  const [district, setDistrict] = useState<string>('');
  const [subcounty, setSubcounty] = useState<string>('');

  // Media
  const [photos, setPhotos] = useState<string[]>(() => (dataSource === 'offline' ? [PRESET_PHOTOS[0]] : []));
  const [videoUrl, setVideoUrl] = useState<string>('');

  // Description & Health
  const [healthStatus, setHealthStatus] = useState<string>('');
  const [vaccinationStatus, setVaccinationStatus] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  // Step whose problems are being shown (after the seller pressed Next/Publish).
  const [checkedStep, setCheckedStep] = useState<number | null>(null);
  // Fields the seller has filled in and left: their errors show without pressing Next.
  const [touched, setTouched] = useState<Partial<Record<keyof ListingFields, true>>>({});
  const [title, setTitle] = useState<string>('');
  const stepRef = useRef<HTMLDivElement>(null);

  const draft = (): ListingFields => ({
    title: title.trim() || getGeneratedTitle(),
    type,
    breed: breed === 'Other' ? customBreed : breed,
    sex,
    ageYears,
    ageMonths,
    weightKg,
    price: priceUGX,
    district,
    subcounty,
    description,
    healthStatus,
    vaccinationStatus,
    videoUrl: videoUrl.trim() || undefined,
    dailyMilkYieldLiters: sex === 'Female' ? dailyMilkYieldLiters : undefined,
    pregnancyStatus: sex === 'Female' ? pregnancyStatus : undefined,
    photos
  });

  const errorsForStep = (step: number) => {
    const all = validateListingFields(draft(), { requirePhotos: !isDemo });
    return (STEP_FIELDS[step] ?? []).filter(f => all[f]).map(f => ({ field: f, message: all[f]! }));
  };

  // Auto-generate title if empty
  const getGeneratedTitle = () => {
    const finalBreed = breed === 'Other' ? customBreed || 'Crossbred' : breed;
    const age = ageYears ? `${ageYears} Year${ageYears === 1 ? '' : 's'}` : ageMonths ? `${ageMonths} Month${ageMonths === 1 ? '' : 's'}` : '';
    return age ? `${finalBreed} ${type} (${age})` : `${finalBreed} ${type}`;
  };

  const handleNext = () => {
    if (currentStep === 1) {
      // Auto adjust sex default depending on category
      if (type === 'Bull' || type === 'Steer') setSex('Male');
      if (type === 'Cow' || type === 'Heifer') setSex('Female');
    }
    if (currentStep === 6 && !title.trim()) {
      setTitle(getGeneratedTitle());
    }
    const problems = errorsForStep(currentStep);
    if (problems.length) {
      setCheckedStep(currentStep);
      focusFirstInvalid(stepRef.current);
      return;
    }
    setCheckedStep(null);
    setCurrentStep(prev => Math.min(7, prev + 1));
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(1, prev - 1));
  };

  const handleAddPhotoPreset = (url: string) => {
    if (!photos.includes(url)) {
      setPhotos(prev => [...prev, url]);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const handleGenerateSmartDescription = () => {
    const finalBreed = breed === 'Other' ? customBreed || 'Indigenous Cross' : breed;
    const desc = `Top-quality ${finalBreed} ${type.toLowerCase()} (${formatAge(ageYears, ageMonths)}) weighing approximately ${weightKg}kg in ${district}. Raised under exceptional farm management with ${healthStatus.toLowerCase()}. ${vaccinationStatus}. Ideal for ${purpose.toLowerCase()} purposes. Ready for immediate loading or inspection at our kraal in ${subcounty}, ${district}.`;
    setDescription(desc);
  };

  const handlePublish = () => {
    for (let step = 1; step <= 6; step++) {
      const problems = errorsForStep(step);
      if (problems.length) {
        setCurrentStep(step);
        setCheckedStep(step);
        toast.error(`Step ${step} (${stepTitles[step - 1]}) needs attention.`);
        focusFirstInvalid(stepRef.current);
        return;
      }
    }
    const finalTitle = title.trim() || getGeneratedTitle();
    const finalBreed = breed === 'Other' ? customBreed || 'Crossbred' : breed;

    const newId = createListing({
      title: finalTitle,
      type,
      breed: finalBreed.trim(),
      sex,
      ageYears,
      ageMonths,
      weightKg,
      price: priceUGX,
      negotiable,
      district,
      subcounty,
      distanceKm: 25,
      photos: photos.length > 0 || !isDemo ? photos : [PRESET_PHOTOS[0]],
      videoUrl: videoUrl.trim() || undefined,
      description,
      healthStatus,
      vaccinationStatus,
      horns,
      purpose,
      pregnancyStatus: sex === 'Female' ? pregnancyStatus : undefined,
      calvingHistory: sex === 'Female' ? calvingHistory : undefined,
      dailyMilkYieldLiters: type === 'Cow' ? dailyMilkYieldLiters : undefined,
      breedingStatus: type === 'Bull' || type === 'Breeding Stock' ? breedingStatus : undefined,
      status: 'active',
      featured: false
    });

    // Open detail
    openCattleDetail(newId);
    setActiveTab('browse');
  };

  // Computed here, after every helper it uses is defined.
  // After Next is pressed: every problem on the step. Before: only fields filled in and left.
  const shownErrors = errorsForStep(currentStep).filter(e => checkedStep === currentStep || touched[e.field]);
  const summaryErrors = checkedStep === currentStep ? shownErrors : [];
  const fieldMessages: Partial<Record<keyof ListingFields, string>> = Object.fromEntries(shownErrors.map(e => [e.field, e.message]));
  const fe = (field: keyof ListingFields) => fieldMessages[field];
  /** id + aria + blur-tracking for the input of `field`. */
  const bind = (field: keyof ListingFields) => ({
    id: FIELD_IDS[field],
    ...invalid(FIELD_IDS[field]!, fe(field)),
    onBlur: () => setTouched(t => (t[field] ? t : { ...t, [field]: true }))
  });
  const err = (field: keyof ListingFields) => <FieldError id={FIELD_IDS[field]!} message={fe(field)} />;
  const numOrUndef = (v: string) => (v === '' ? undefined : Number(v));

  const stepTitles = [
    'Category',
    'Animal Details',
    'Price',
    'Location',
    'Photos & Video',
    'Description',
    'Preview & Publish'
  ];

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      {/* Wizard Header */}
      <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 shadow-xl mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-black text-stone-100 flex items-center gap-2">
              <span className="text-amber-400"></span> Sell on Katale
            </h1>
            <p className="text-xs text-stone-400 mt-1">
              Follow the 7 structured steps to list your cattle for thousands of verified pastoralists and buyers
            </p>
          </div>
          <span className="text-xs bg-amber-500/20 text-amber-300 font-bold px-3 py-1 rounded-full border border-amber-500/30">
            Step {currentStep} of 7: {stepTitles[currentStep - 1]}
          </span>
        </div>

        {/* Step Progress Bar */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {stepTitles.map((st, idx) => {
            const stepNum = idx + 1;
            const isCompleted = stepNum < currentStep;
            const isCurrent = stepNum === currentStep;

            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  if (stepNum < currentStep) setCurrentStep(stepNum);
                }}
                className={`py-2 px-1 rounded-xl text-center flex flex-col items-center gap-1 transition ${
                  isCurrent
                    ? 'bg-amber-500 text-stone-950 font-bold shadow-lg'
                    : isCompleted
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold'
                    : 'bg-stone-950/60 text-stone-500 border border-stone-800'
                }`}
              >
                <span className="text-[10px] sm:text-xs">
                  {isCompleted ? '✓' : `0${stepNum}`}
                </span>
                <span className="text-[9px] sm:text-[10px] truncate max-w-full hidden sm:block">
                  {st}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content Container */}
      <div ref={stepRef} className="bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl text-stone-200">
        {/* Summary of this step's problems; each links to its field. */}
        {summaryErrors.length > 0 && (
          <div role="alert" className="mb-5 bg-rose-950/50 border border-rose-800 rounded-2xl px-4 py-3 text-xs text-rose-200 space-y-1.5">
            <p className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-400" /> Please fix {summaryErrors.length === 1 ? 'this' : `these ${summaryErrors.length}`} before continuing:
            </p>
            <ul className="list-disc pl-5 space-y-0.5">
              {summaryErrors.map(e => (
                <li key={e.field}>
                  <button type="button" className="text-left hover:underline"
                    onClick={() => document.getElementById(FIELD_IDS[e.field] ?? '')?.focus()}>
                    <span className="font-semibold">{FIELD_LABELS[e.field] ?? e.field}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* STEP 1: CATEGORY */}

        {currentStep === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Step 1 — What category of cattle are you selling?</h2>
              <p className="text-xs text-stone-400">Select the primary livestock class for this animal</p>
            </div>

            {err('type')}
            <div {...bind('type')} tabIndex={-1} role="radiogroup" aria-label="Category" className="grid grid-cols-2 sm:grid-cols-3 gap-3 outline-none">
              {(['Bull', 'Cow', 'Heifer', 'Calf', 'Steer', 'Breeding Stock'] as CattleType[]).map((cat) => {
                const isSelected = type === cat;
                const icons: Record<CattleType, string> = {
                  'Bull': '🐂',
                  'Cow': '🐄',
                  'Heifer': '🐮',
                  'Calf': '🍼',
                  'Steer': '🥩',
                  'Breeding Stock': '👑'
                };
                const descriptions: Record<CattleType, string> = {
                  'Bull': 'Intact mature male for breeding, herd sire or draught',
                  'Cow': 'Mature female that has calved, in-milk or dry',
                  'Heifer': 'Young female that has not yet had a calf, maiden or in-calf',
                  'Calf': 'Young animal under 1 year old, weaned or suckling',
                  'Steer': 'Castrated male fattened for beef production',
                  'Breeding Stock': 'Elite foundation pedigree pairs, studs or registered stock'
                };

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setType(cat);
                      if (cat === 'Bull' || cat === 'Steer') setSex('Male');
                      if (cat === 'Cow' || cat === 'Heifer') setSex('Female');
                    }}
                    className={`p-4 rounded-2xl text-left border transition flex flex-col justify-between ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/30'
                        : 'bg-stone-950/60 border-stone-800 hover:border-stone-700'
                    }`}
                  >
                    <div>
                      <span className="text-3xl block mb-2">{icons[cat]}</span>
                      <h3 className={`font-bold text-base ${isSelected ? 'text-amber-400' : 'text-stone-100'}`}>
                        {cat}
                      </h3>
                      <p className="text-[11px] text-stone-400 mt-1 leading-relaxed">
                        {descriptions[cat]}
                      </p>
                    </div>
                    {isSelected && (
                      <span className="mt-3 text-[11px] font-bold text-amber-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Selected
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: DETAILS */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Step 2 — Cattle Breed & Physical Details</h2>
              <p className="text-xs text-stone-400">Provide accurate biological specifications for prospective buyers</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Breed */}
              <div>
                <label htmlFor="wz-breed-select" className="text-xs font-bold text-stone-300 block mb-1.5">Breed</label>
                <select
                  id="wz-breed-select"
                  value={breed}
                  onChange={(e) => setBreed(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-stone-100 focus:outline-none focus:border-amber-500"
                >
                  {BREEDS_DATA.map(b => (
                    <option key={b.id} value={b.name}>{b.name} ({b.primaryUse})</option>
                  ))}
                  <option value="Other">Other / Local Indigenous Cross</option>
                </select>
                {breed === 'Other' && (
                  <input
                    {...bind('breed')}
                    type="text"
                    aria-label="Breed name"
                    placeholder="Enter breed name..."
                    maxLength={LISTING_LIMITS.breedMax}
                    value={customBreed}
                    onChange={(e) => setCustomBreed(e.target.value)}
                    className={'w-full mt-2 bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('breed'))}
                  />
                )}
                {err('breed')}
              </div>

              {/* Sex */}
              <div>
                <label className="text-xs font-bold text-stone-300 block mb-1.5">Sex</label>
                <div {...bind('sex')} tabIndex={-1} role="radiogroup" aria-label="Sex"
                  className={`grid grid-cols-2 gap-2 rounded-xl outline-none ${fe('sex') ? 'ring-1 ring-rose-500' : ''}`}>
                  {(['Male', 'Female'] as CattleSex[]).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSex(s)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                        sex === s ? 'bg-amber-500 text-stone-950 border-amber-400' : 'bg-stone-950 border-stone-800 text-stone-400'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {err('sex')}
              </div>

              {/* Age */}
              <div>
                <label htmlFor="wz-age-years" className="text-xs font-bold text-stone-300 block mb-1.5">Age</label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      {...bind('ageYears')}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={LISTING_LIMITS.ageYearsMax}
                      placeholder="0"
                      value={ageYears ?? ''}
                      onChange={(e) => setAgeYears(numOrUndef(e.target.value))}
                      className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-sm text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('ageYears'))}
                    />
                    <span className="text-[10px] text-stone-500 block mt-0.5">Years</span>
                  </div>
                  <div>
                    <input
                      {...bind('ageMonths')}
                      type="number"
                      inputMode="numeric"
                      aria-label="Age, extra months"
                      min={0}
                      max={11}
                      placeholder="0"
                      value={ageMonths ?? ''}
                      onChange={(e) => setAgeMonths(numOrUndef(e.target.value))}
                      className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-sm text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('ageMonths'))}
                    />
                    <span className="text-[10px] text-stone-500 block mt-0.5">Months</span>
                  </div>
                </div>
                {err('ageYears')}
                {err('ageMonths')}
              </div>

              {/* Weight */}
              <div>
                <label htmlFor="wz-weight" className="text-xs font-bold text-stone-300 block mb-1.5">Approximate Weight (kg)</label>
                <input
                  {...bind('weightKg')}
                  type="number"
                  inputMode="decimal"
                  min={LISTING_LIMITS.weightMin}
                  max={LISTING_LIMITS.weightMax}
                  value={weightKg ?? ''}
                  onChange={(e) => setWeightKg(numOrUndef(e.target.value))}
                  className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-sm text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('weightKg'))}
                />
                {fe('weightKg') ? err('weightKg') : weightKg ? (
                  <span className="text-[10px] text-stone-500 block mt-0.5">(~{Math.round(weightKg * 2.20462)} lbs)</span>
                ) : null}
              </div>

              {/* Horns */}
              <div>
                <label className="text-xs font-bold text-stone-300 block mb-1.5">Horns Configuration</label>
                <select
                  value={horns}
                  onChange={(e) => setHorns(e.target.value as any)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-stone-100 focus:border-amber-500"
                >
                  <option value="Long Horned">Long Horned (Lyre / Crescent)</option>
                  <option value="Standard Horns">Standard Horns</option>
                  <option value="Polled (Hornless)">Polled (Naturally Hornless)</option>
                  <option value="Dehorned">Dehorned for intensive yarding</option>
                </select>
              </div>

              {/* Purpose */}
              <div>
                <label className="text-xs font-bold text-stone-300 block mb-1.5">Primary Purpose</label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as any)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-stone-100 focus:border-amber-500"
                >
                  <option value="Breeding">Breeding Stud & Foundation Stock</option>
                  <option value="Dairy">Dairy & Commercial Milk</option>
                  <option value="Beef">Beef & Finishing</option>
                  <option value="Dual Purpose">Dual Purpose (Milk & Beef)</option>
                </select>
              </div>
            </div>

            {/* Conditional female fields */}
            {sex === 'Female' && (
              <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800 space-y-3">
                <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Female Reproductive Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wz-preg" className="text-xs text-stone-400 block mb-1">Pregnancy Status</label>
                    <select
                      {...bind('pregnancyStatus')}
                      value={pregnancyStatus}
                      onChange={(e) => setPregnancyStatus(e.target.value)}
                      className={'w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-200' + errorRing(fe('pregnancyStatus'))}
                    >
                      <option value="N/A">Not Applicable / Open</option>
                      <option value="Confirmed In-Calf (2-3 Months)">Confirmed In-Calf (2-3 Months)</option>
                      <option value="Confirmed In-Calf (4-6 Months)">Confirmed In-Calf (4-6 Months)</option>
                      <option value="Heavily In-Calf (7+ Months)">Heavily In-Calf (7+ Months)</option>
                      <option value="Open / Ready for AI or Service">Open / Ready for AI or Service</option>
                    </select>
                    {err('pregnancyStatus')}
                  </div>
                  <div>
                    <label className="text-xs text-stone-400 block mb-1">Calving History</label>
                    <input
                      type="text"
                      placeholder="e.g. Maiden Heifer / 2 Previous Calvings"
                      value={calvingHistory}
                      onChange={(e) => setCalvingHistory(e.target.value)}
                      className="w-full bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-200"
                    />
                  </div>
                </div>

                {type === 'Cow' && (
                  <div>
                    <label htmlFor="wz-milk" className="text-xs text-stone-400 block mb-1">Daily Milk Yield (Liters/Day)</label>
                    <input
                      {...bind('dailyMilkYieldLiters')}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={LISTING_LIMITS.milkMax}
                      step={0.5}
                      placeholder="e.g. 24"
                      value={dailyMilkYieldLiters ?? ''}
                      onChange={(e) => setDailyMilkYieldLiters(numOrUndef(e.target.value))}
                      className={'w-full sm:w-1/2 bg-stone-900 border border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-200' + errorRing(fe('dailyMilkYieldLiters'))}
                    />
                    {err('dailyMilkYieldLiters')}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: PRICE */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Step 3 — Price & Negotiation Terms</h2>
              <p className="text-xs text-stone-400">Set a competitive price in Uganda Shillings (UGX)</p>
            </div>

            <div className="max-w-md mx-auto space-y-4">
              <div className="bg-stone-950 p-6 rounded-3xl border border-stone-800 text-center">
                <label htmlFor="wz-price" className="text-xs font-bold text-stone-400 uppercase tracking-wider block mb-2">
                  Selling Price (UGX)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-3 text-stone-400 font-bold text-sm">UGX</span>
                  <input
                    {...bind('price')}
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={0}
                    value={priceUGX || ''}
                    placeholder="e.g. 3500000"
                    onChange={(e) => setPriceUGX(Math.max(0, Math.round(Number(e.target.value))))}
                    className={'w-full bg-stone-900 border border-stone-700 rounded-2xl pl-16 pr-4 py-3 text-2xl font-black text-amber-400 text-center focus:outline-none focus:border-amber-500' + errorRing(fe('price'))}
                  />
                </div>
                {fe('price') ? (
                  <div className="flex justify-center">{err('price')}</div>
                ) : (
                  <p className="text-xs text-stone-400 mt-2 font-medium">
                    {formatCurrency(priceUGX, 'UGX')} (~{formatCurrency(priceUGX, 'USD')})
                  </p>
                )}
              </div>

              {/* Price Terms: Negotiable vs Fixed */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setNegotiable(true)}
                  className={`p-4 rounded-2xl border text-left transition ${
                    negotiable
                      ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                      : 'bg-stone-950 border-stone-800 text-stone-400'
                  }`}
                >
                  <span className="font-bold text-sm block">Negotiable</span>
                  <span className="text-[11px] block mt-1">
                    Buyers can submit chat counter-offers through Kraal Market
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setNegotiable(false)}
                  className={`p-4 rounded-2xl border text-left transition ${
                    !negotiable
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-stone-950 border-stone-800 text-stone-400'
                  }`}
                >
                  <span className="font-bold text-sm block">Fixed Price</span>
                  <span className="text-[11px] block mt-1">
                    Firm reserve price with no discount negotiations
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: LOCATION */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Step 4 — Kraal / Farm Location</h2>
              <p className="text-xs text-stone-400">Where can the prospective buyer inspect or load the cattle?</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wz-district" className="text-xs font-bold text-stone-300 block mb-1.5">District</label>
                <select
                  {...bind('district')}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('district'))}
                >
                  {/* Without this the first district *looked* chosen while the value was still empty. */}
                  <option value="">Choose district…</option>
                  {DISTRICTS.map(d => (
                    <option key={d} value={d}>{d} District</option>
                  ))}
                </select>
                {err('district')}
              </div>

              <div>
                <label htmlFor="wz-subcounty" className="text-xs font-bold text-stone-300 block mb-1.5">Town / Sub-county / Parish</label>
                <input
                  {...bind('subcounty')}
                  type="text"
                  maxLength={LISTING_LIMITS.placeMax}
                  placeholder="e.g. Nyakashashara, Sanga, Kashari"
                  value={subcounty}
                  onChange={(e) => setSubcounty(e.target.value)}
                  className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('subcounty'))}
                />
                {err('subcounty')}
              </div>
            </div>

            <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-stone-400">
                <span className="font-bold text-stone-200 block mb-0.5">Livestock Movement Compliance</span>
                Official district livestock movement permits and health passports will be verified before loading to prevent tick & quarantine violations.
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: PHOTOS & VIDEO */}
        {currentStep === 5 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-white mb-1">Step 5 — Upload Photos & Video</h2>
              <p className="text-xs text-stone-400">High-clarity photographs increase buyer inquiries by over 300%</p>
            </div>

            <div {...bind('photos')} tabIndex={-1} className={`rounded-2xl outline-none ${fe('photos') ? 'ring-1 ring-rose-500 p-1' : ''}`}>
              <PhotoManager photos={photos} onChange={setPhotos} />
            </div>
            {err('photos')}

            {/* Stock photos: offline demo only */}
            {isDemo && (
            <div>
              <label className="text-xs font-bold text-stone-400 block mb-2">
                Or Add High-Definition Cattle Presets:
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {PRESET_PHOTOS.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleAddPhotoPreset(p)}
                    className="w-20 h-14 rounded-lg overflow-hidden border border-stone-700 flex-shrink-0 hover:border-amber-400 transition"
                  >
                    <img src={p} alt="Preset" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
            )}

            {/* Video URL */}
            <div>
              <label htmlFor="wz-video" className="text-xs font-bold text-stone-300 mb-1.5 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-amber-400" /> Video Clip URL (Optional)
              </label>
              <input
                {...bind('videoUrl')}
                type="url"
                inputMode="url"
                placeholder="https://youtube.com/watch?v=... or MP4 link"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('videoUrl'))}
              />
              {err('videoUrl')}
            </div>
          </div>
        )}

        {/* STEP 6: DESCRIPTION & HEALTH */}
        {currentStep === 6 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white mb-1">Step 6 — Description & Health Certifications</h2>
                <p className="text-xs text-stone-400">Describe temperament, pedigree lineage, and veterinary records</p>
              </div>
              <button
                type="button"
                onClick={handleGenerateSmartDescription}
                className="bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> Auto-Generate
              </button>
            </div>

            {/* Listing Title */}
            <div>
              <label htmlFor="wz-title" className="text-xs font-bold text-stone-300 block mb-1.5">Listing Title</label>
              <input
                {...bind('title')}
                type="text"
                maxLength={LISTING_LIMITS.titleMax}
                placeholder={getGeneratedTitle()}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('title'))}
              />
              {fe('title') ? err('title') : !title.trim() && (
                <p className="text-[11px] text-stone-500 mt-1">Leave blank to use “{getGeneratedTitle()}”.</p>
              )}
            </div>

            {/* Vaccination Status */}
            <div>
              <label htmlFor="wz-vacc" className="text-xs font-bold text-stone-300 block mb-1.5">Vaccination Status</label>
              <input
                {...bind('vaccinationStatus')}
                type="text"
                maxLength={LISTING_LIMITS.vaccinationMax}
                value={vaccinationStatus}
                placeholder="e.g. FMD and LSD vaccinated (Jan 2026), or None / Unknown"
                onChange={(e) => setVaccinationStatus(e.target.value)}
                className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('vaccinationStatus'))}
              />
              {err('vaccinationStatus')}
            </div>

            {/* General Health Status */}
            <div>
              <label htmlFor="wz-health" className="text-xs font-bold text-stone-300 block mb-1.5">Health & Vet Status</label>
              <input
                {...bind('healthStatus')}
                type="text"
                maxLength={LISTING_LIMITS.healthMax}
                value={healthStatus}
                placeholder="e.g. Healthy, dewormed last month, no lameness"
                onChange={(e) => setHealthStatus(e.target.value)}
                className={'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('healthStatus'))}
              />
              {err('healthStatus')}
            </div>

            {/* Detailed Description */}
            <div>
              <label htmlFor="wz-desc" className="text-xs font-bold text-stone-300 block mb-1.5">Full Description</label>
              <textarea
                {...bind('description')}
                rows={4}
                maxLength={LISTING_LIMITS.descriptionMax}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={'w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100 focus:outline-none focus:border-amber-500' + errorRing(fe('description'))}
                placeholder="Describe your cattle's lineage, feeding regimen, milking records, temperament..."
              />
              <div className="flex items-start justify-between gap-2">
                {err('description')}
                <span className="ml-auto mt-1"><CharCount value={description} min={LISTING_LIMITS.descriptionMin} max={LISTING_LIMITS.descriptionMax} /></span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 7: PREVIEW & PUBLISH */}
        {currentStep === 7 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white mb-1">Step 7 — Preview Your Listing</h2>
                <p className="text-xs text-stone-400">Review all details before publishing live to the marketplace</p>
              </div>
              <span className="text-xs bg-emerald-950 text-emerald-300 font-bold px-3 py-1 rounded-full border border-emerald-800">
                Ready to Publish
              </span>
            </div>

            {/* Preview Card */}
            <div className="bg-stone-950 border border-stone-800 rounded-3xl overflow-hidden shadow-2xl">
              <div className="relative aspect-[16/9] sm:aspect-[21/9] bg-stone-900">
                <img
                  src={photos[0] || (isDemo ? PRESET_PHOTOS[0] : '')}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 left-4 flex gap-2">
                  <span className="bg-stone-900/90 text-amber-400 font-bold text-xs px-3 py-1 rounded-xl">
                    {type}
                  </span>
                  <span className="bg-stone-900/90 text-stone-200 font-bold text-xs px-3 py-1 rounded-xl">
                    {breed === 'Other' ? customBreed : breed}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-white">
                      {title.trim() || getGeneratedTitle()}
                    </h3>
                    <p className="text-xs text-stone-400 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-amber-500" />
                      {subcounty ? `${subcounty}, ` : ''}{district} District
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-black text-amber-400">
                      {formatCurrency(priceUGX, 'UGX')}
                    </div>
                    <span className="text-[11px] text-stone-400 font-medium">
                      {negotiable ? 'Price Negotiable' : 'Fixed Price'}
                    </span>
                  </div>
                </div>

                {/* Specs Table */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-stone-900/80 p-4 rounded-2xl border border-stone-800 text-xs">
                  <div>
                    <span className="text-stone-500 block text-[10px]">Age</span>
                    <span className="font-bold text-stone-200">{formatAge(ageYears, ageMonths)}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block text-[10px]">Weight</span>
                    <span className="font-bold text-stone-200">{weightKg} kg</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block text-[10px]">Sex</span>
                    <span className="font-bold text-stone-200">{sex}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block text-[10px]">Horns</span>
                    <span className="font-bold text-stone-200">{horns}</span>
                  </div>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  {description}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Wizard Navigation Footer */}
        <div className="mt-8 pt-6 border-t border-stone-800 flex items-center justify-between">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              className="bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {currentStep < 7 ? (
            <button
              type="button"
              onClick={handleNext}
              className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black px-6 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-amber-900/30 transition"
            >
              <span>Next: {stepTitles[currentStep]}</span>
              <ArrowRight className="w-4 h-4 stroke-[3]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublish}
              className="bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black px-8 py-3 rounded-2xl text-sm flex items-center gap-2 shadow-xl shadow-emerald-950 transition transform hover:scale-[1.02]"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              <span>Publish Listing Live</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
