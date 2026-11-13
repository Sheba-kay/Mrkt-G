import React, { useEffect, useMemo, useState } from 'react';
import { X, Loader2, Pencil } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { DISTRICTS } from '../data/mockData';
import type { CattleListing } from '../types';
import { PhotoManager } from './ui/PhotoManager';
import { toast } from './ui/Toaster';
import { validateListingFields, type FieldErrors } from '../shared/validation';
import { ApiError } from '../api/listingsApi';

type Draft = Pick<
  CattleListing,
  | 'title' | 'price' | 'negotiable' | 'weightKg' | 'ageYears' | 'ageMonths' | 'district' | 'subcounty'
  | 'description' | 'healthStatus' | 'vaccinationStatus' | 'horns' | 'purpose' | 'photos' | 'dailyMilkYieldLiters' | 'pregnancyStatus'
>;

const FIELDS: (keyof Draft)[] = [
  'title', 'price', 'negotiable', 'weightKg', 'ageYears', 'ageMonths', 'district', 'subcounty',
  'description', 'healthStatus', 'vaccinationStatus', 'horns', 'purpose', 'photos', 'dailyMilkYieldLiters', 'pregnancyStatus'
];
const HORNS: CattleListing['horns'][] = ['Long Horned', 'Standard Horns', 'Polled (Hornless)', 'Dehorned'];
const PURPOSES: CattleListing['purpose'][] = ['Beef', 'Dairy', 'Breeding', 'Dual Purpose'];

const input =
  'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-stone-600 focus:outline-none focus:border-amber-500';
const label = 'text-xs font-bold text-stone-300 block mb-1.5';

const FieldError: React.FC<{ message?: string }> = ({ message }) =>
  message ? <p className="text-[11px] text-rose-400 mt-1" role="alert">{message}</p> : null;

const pick = (c: CattleListing): Draft =>
  Object.fromEntries(FIELDS.map(k => [k, k === 'photos' ? [...c.photos] : c[k]])) as Draft;

/** Seller (or admin) edits an existing listing: details, price, photos. */
export const EditListingModal: React.FC = () => {
  const { editingListingId, setEditingListingId, listings, saveListingEdits } = useMarketplace();
  const listing = listings.find(c => c.id === editingListingId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    setDraft(listing ? pick(listing) : null);
    setError(null);
    setShowErrors(false);
    setServerFieldErrors({});
    // Only reset when a different listing is opened, not on every listings refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingListingId]);

  const changes = useMemo(() => {
    if (!listing || !draft) return {};
    const out: Partial<CattleListing> = {};
    for (const k of FIELDS) {
      const before = listing[k];
      const after = draft[k];
      if (JSON.stringify(before ?? null) !== JSON.stringify(after ?? null)) (out as any)[k] = after;
    }
    return out;
  }, [listing, draft]);
  const dirty = Object.keys(changes).length > 0;

  const fieldErrors: FieldErrors = useMemo(() => {
    if (!listing || !draft) return {};
    const all = validateListingFields({ ...listing, ...draft }, { requirePhotos: true });
    const changedKeys = new Set(Object.keys(changes));
    // Photos must never be emptied; other rules apply to what the seller changed.
    return Object.fromEntries(
      Object.entries(all).filter(([k]) => changedKeys.has(k) || k === 'photos' || (k === 'ageYears' && changedKeys.has('ageMonths')))
    ) as FieldErrors;
  }, [listing, draft, changes]);
  const errorFor = (field: keyof FieldErrors) => (showErrors ? fieldErrors[field] : undefined) ?? serverFieldErrors[field];

  const closeRef = React.useRef<() => void>(() => {});
  useEffect(() => {
    if (!editingListingId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingListingId]);

  if (!editingListingId || !listing || !draft) return null;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => (d ? { ...d, [key]: value } : d));
  const close = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setEditingListingId(null);
  };

  closeRef.current = close;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty) return setEditingListingId(null);
    setShowErrors(true);
    if (Object.keys(fieldErrors).length) {
      setError(Object.values(fieldErrors)[0]!);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const payload = { ...changes };
      if (payload.title) payload.title = payload.title.trim();
      if (payload.description) payload.description = payload.description.trim();
      await saveListingEdits(listing.id, payload);
      toast.success('Listing updated.');
      setEditingListingId(null);
    } catch (err: any) {
      if (err instanceof ApiError && err.fields) setServerFieldErrors(err.fields as FieldErrors);
      setError(err?.message || 'Could not save your changes.');
    } finally {
      setBusy(false);
    }
  };

  const num = (v: string) => (v === '' ? 0 : Number(v));

  return (
    <div
      className="fixed inset-0 z-[55] bg-stone-950/85 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-listing-title"
    >
      <form noValidate onSubmit={onSubmit} className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-3xl my-4 shadow-2xl text-stone-200 flex flex-col max-h-[94dvh]">
        <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="edit-listing-title" className="font-bold text-sm text-white truncate">Edit listing</h3>
              <p className="text-[11px] text-stone-400 truncate">{listing.breed} {listing.type} · {listing.sex}</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6 overscroll-contain">
          <section className="space-y-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-stone-400">Photos</h4>
            <PhotoManager photos={draft.photos} onChange={photos => set('photos', photos)} />
            <FieldError message={errorFor('photos')} />
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="el-title" className={label}>Title</label>
              <input id="el-title" aria-invalid={!!errorFor('title')} value={draft.title} onChange={e => set('title', e.target.value)} maxLength={255} className={input} />
              <FieldError message={errorFor('title')} />
            </div>
            <div>
              <label htmlFor="el-price" className={label}>Price (UGX)</label>
              <input id="el-price" aria-invalid={!!errorFor('price')} type="number" min={0} step={1} inputMode="numeric" value={draft.price || ''}
                onChange={e => set('price', Math.round(num(e.target.value)))} className={input} />
              <FieldError message={errorFor('price')} />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-stone-200 bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 w-full cursor-pointer">
                <input type="checkbox" checked={draft.negotiable} onChange={e => set('negotiable', e.target.checked)} className="accent-amber-500 w-4 h-4" />
                Price is negotiable
              </label>
            </div>
            <div>
              <label htmlFor="el-weight" className={label}>Weight (kg)</label>
              <input id="el-weight" aria-invalid={!!errorFor('weightKg')} type="number" min={1} inputMode="decimal" value={draft.weightKg || ''}
                onChange={e => set('weightKg', num(e.target.value))} className={input} />
              <FieldError message={errorFor('weightKg')} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="el-years" className={label}>Age (years)</label>
                <input id="el-years" type="number" min={0} max={40} value={draft.ageYears}
                  onChange={e => set('ageYears', Math.round(num(e.target.value)))} className={input} />
              <FieldError message={errorFor('ageYears')} />
              </div>
              <div>
                <label htmlFor="el-months" className={label}>+ months</label>
                <input id="el-months" type="number" min={0} max={11} value={draft.ageMonths ?? 0}
                  onChange={e => set('ageMonths', Math.min(11, Math.round(num(e.target.value))))} className={input} />
              </div>
            </div>
            <div>
              <label htmlFor="el-district" className={label}>District</label>
              <select id="el-district" value={draft.district} onChange={e => set('district', e.target.value)} className={input}>
                {!DISTRICTS.includes(draft.district) && <option value={draft.district}>{draft.district}</option>}
                {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="el-subcounty" className={label}>Sub-county / village</label>
              <input id="el-subcounty" value={draft.subcounty} onChange={e => set('subcounty', e.target.value)} maxLength={100} className={input} />
              <FieldError message={errorFor('subcounty')} />
            </div>
            <div>
              <label htmlFor="el-purpose" className={label}>Purpose</label>
              <select id="el-purpose" value={draft.purpose} onChange={e => set('purpose', e.target.value as Draft['purpose'])} className={input}>
                {PURPOSES.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="el-horns" className={label}>Horns</label>
              <select id="el-horns" value={draft.horns} onChange={e => set('horns', e.target.value as Draft['horns'])} className={input}>
                {HORNS.map(h => <option key={h}>{h}</option>)}
              </select>
            </div>
            {listing.type === 'Cow' && (
              <div>
                <label htmlFor="el-milk" className={label}>Milk yield (litres/day)</label>
                <input id="el-milk" type="number" min={0} max={200} step={0.5} value={draft.dailyMilkYieldLiters ?? ''}
                  onChange={e => set('dailyMilkYieldLiters', e.target.value === '' ? undefined : num(e.target.value))} className={input} />
              <FieldError message={errorFor('dailyMilkYieldLiters')} />
              </div>
            )}
            {listing.sex === 'Female' && (
              <div>
                <label htmlFor="el-preg" className={label}>Pregnancy status</label>
                <input id="el-preg" value={draft.pregnancyStatus ?? ''} placeholder="e.g. Pregnant (4 months)" maxLength={100}
                  onChange={e => set('pregnancyStatus', e.target.value || undefined)} className={input} />
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 gap-3">
            <div>
              <label htmlFor="el-health" className={label}>Health</label>
              <input id="el-health" value={draft.healthStatus} onChange={e => set('healthStatus', e.target.value)} maxLength={255} className={input} />
              <FieldError message={errorFor('healthStatus')} />
            </div>
            <div>
              <label htmlFor="el-vacc" className={label}>Vaccinations</label>
              <input id="el-vacc" value={draft.vaccinationStatus} onChange={e => set('vaccinationStatus', e.target.value)} maxLength={255} className={input} />
              <FieldError message={errorFor('vaccinationStatus')} />
            </div>
            <div>
              <label htmlFor="el-desc" className={label}>Description</label>
              <textarea id="el-desc" aria-invalid={!!errorFor('description')} rows={5} value={draft.description} onChange={e => set('description', e.target.value)} maxLength={10000}
                className={`${input} resize-y`} />
              <FieldError message={errorFor('description')} />
            </div>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-stone-800 flex items-center justify-between gap-3 flex-shrink-0">
          <p className="text-[11px] text-stone-500" aria-live="polite">
            {error ? <span className="text-rose-400" role="alert">{error}</span> : dirty ? `${Object.keys(changes).length} unsaved change${Object.keys(changes).length === 1 ? '' : 's'}` : 'No changes yet'}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={close} className="px-4 py-2.5 rounded-xl text-sm text-stone-300 hover:text-white">Cancel</button>
            <button type="submit" disabled={busy || !dirty}
              className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-bold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
