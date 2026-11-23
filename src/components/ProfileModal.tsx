import React, { useEffect, useRef, useState } from 'react';
import { X, Loader2, Camera, Trash2, UserRound } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { DISTRICTS } from '../data/mockData';
import { compressImage } from '../utils/imageCompress';
import type { ProfileUpdate } from '../api/authApi';
import { Avatar } from './ui/Avatar';
import { toast } from './ui/Toaster';
import { validateProfileFields, TEXT_LIMITS, type ProfileField } from '../shared/validation';
import { ApiError } from '../api/listingsApi';
import { FieldError, CharCount, invalid, errorRing, useFieldErrors } from './ui/Field';

const inputClass =
  'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-stone-600 focus:outline-none focus:border-emerald-500';

/** Lets the signed-in user edit their name, phone, district, farm, bio and photo. */
export const ProfileModal: React.FC = () => {
  const { isProfileModalOpen, setIsProfileModalOpen, authUser, saveProfile } = useMarketplace();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('');
  const [farmName, setFarmName] = useState('');
  const [bio, setBio] = useState('');
  // undefined = unchanged, null = remove, string = new photo (data URL)
  const [avatar, setAvatar] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // The phone is only re-checked when changed, so an older saved number never blocks other edits.
  const phoneChanged = !authUser || phone.trim() !== authUser.phone;
  const errors = validateProfileFields({ name, district, farmName, bio, ...(phoneChanged ? { phone } : {}) }, { partial: true });
  const form = useFieldErrors<ProfileField | 'avatar'>(errors);
  const { reset } = form;

  useEffect(() => {
    if (!isProfileModalOpen || !authUser) return;
    setName(authUser.name);
    setPhone(authUser.phone);
    setDistrict(authUser.district);
    setFarmName(authUser.farmName ?? '');
    setBio(authUser.bio ?? '');
    setAvatar(undefined);
    setError(null);
    reset();
  }, [isProfileModalOpen, authUser, reset]);

  if (!isProfileModalOpen || !authUser) return null;

  const close = () => setIsProfileModalOpen(false);
  const shownAvatar = avatar === undefined ? authUser.avatar : avatar ?? '';

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    setPreparingPhoto(true);
    try {
      setAvatar(await compressImage(file, { maxDimension: 512, quality: 0.85 }));
    } catch (err: any) {
      toast.error(err?.message || 'Could not use that photo.');
    } finally {
      setPreparingPhoto(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.check()) return;

    // Send only what changed.
    const update: ProfileUpdate = {};
    if (name.trim() !== authUser.name) update.name = name.trim();
    if (phone.trim() !== authUser.phone) update.phone = phone.trim();
    if (district !== authUser.district) update.district = district;
    if (farmName.trim() !== (authUser.farmName ?? '')) update.farmName = farmName.trim() || null;
    if (bio.trim() !== (authUser.bio ?? '')) update.bio = bio.trim() || null;
    if (avatar !== undefined) update.avatar = avatar;
    if (Object.keys(update).length === 0) return close();

    setBusy(true);
    setError(null);
    try {
      await saveProfile(update);
      toast.success('Profile updated.');
      close();
    } catch (err: any) {
      // Field problems show under the fields; anything else in the footer.
      if (!(err instanceof ApiError && form.fromServer(err.fields))) setError(err?.message || 'Could not save your profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-title"
      onMouseDown={e => e.target === e.currentTarget && close()}
    >
      <form ref={form.formRef} noValidate onSubmit={onSubmit} className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md p-6 shadow-2xl text-stone-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <UserRound className="w-5 h-5" />
            </div>
            <div>
              <h3 id="profile-title" className="font-bold text-sm text-white">Your profile</h3>
              <p className="text-[11px] text-stone-400">{authUser.email} · shown to people you trade with</p>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar src={shownAvatar} name={name || authUser.name} className="w-20 h-20 text-2xl border-2 border-emerald-600/40" />
            {preparingPhoto && (
              <div className="absolute inset-0 rounded-full bg-stone-950/70 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-white" />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={preparingPhoto}
              className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" /> {shownAvatar ? 'Change photo' : 'Add photo'}
            </button>
            {shownAvatar && (
              <button type="button" onClick={() => setAvatar(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-stone-400 hover:text-rose-400 flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" /> Remove photo
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*,.heic,.heif" className="hidden"
              onChange={e => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>
        <FieldError id="profile-avatar" message={form.errorFor('avatar')} className="-mt-2" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="profile-name" className="text-xs font-bold text-stone-300 block mb-1.5">Name</label>
            <input id="profile-name" value={name} maxLength={TEXT_LIMITS.nameMax} autoComplete="name"
              onChange={e => { setName(e.target.value); form.changed('name'); }} onBlur={form.blur('name', name)}
              {...invalid('profile-name', form.errorFor('name'))} className={inputClass + errorRing(form.errorFor('name'))} />
            <FieldError id="profile-name" message={form.errorFor('name')} />
          </div>
          <div>
            <label htmlFor="profile-phone" className="text-xs font-bold text-stone-300 block mb-1.5">Mobile number</label>
            <input id="profile-phone" type="tel" inputMode="tel" value={phone} autoComplete="tel" placeholder="0772 123456"
              onChange={e => { setPhone(e.target.value); form.changed('phone'); }} onBlur={form.blur('phone', phone)}
              {...invalid('profile-phone', form.errorFor('phone'))} className={inputClass + errorRing(form.errorFor('phone'))} />
            <FieldError id="profile-phone" message={form.errorFor('phone')} />
          </div>
          <div>
            <label htmlFor="profile-district" className="text-xs font-bold text-stone-300 block mb-1.5">District</label>
            <select id="profile-district" value={district} onChange={e => { setDistrict(e.target.value); form.changed('district'); }}
              {...invalid('profile-district', form.errorFor('district'))} className={inputClass + errorRing(form.errorFor('district'))}>
              {!district && <option value="">Choose district…</option>}
              {!DISTRICTS.includes(district) && district && <option value={district}>{district}</option>}
              {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <FieldError id="profile-district" message={form.errorFor('district')} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="profile-farm" className="text-xs font-bold text-stone-300 block mb-1.5">Farm or ranch name <span className="font-normal text-stone-500">(optional)</span></label>
            <input id="profile-farm" value={farmName} maxLength={TEXT_LIMITS.farmMax} placeholder="e.g. Rwizi Valley Ranch"
              onChange={e => { setFarmName(e.target.value); form.changed('farmName'); }} onBlur={form.blur('farmName', farmName)}
              {...invalid('profile-farm', form.errorFor('farmName'))} className={inputClass + errorRing(form.errorFor('farmName'))} />
            <FieldError id="profile-farm" message={form.errorFor('farmName')} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="profile-bio" className="text-xs font-bold text-stone-300 block mb-1.5">About you <span className="font-normal text-stone-500">(optional)</span></label>
            <textarea id="profile-bio" value={bio} maxLength={TEXT_LIMITS.bioMax} rows={3}
              onChange={e => { setBio(e.target.value); form.changed('bio'); }} onBlur={form.blur('bio', bio)}
              {...invalid('profile-bio', form.errorFor('bio'))}
              placeholder="Breeds you keep, years of experience, delivery options…" className={`${inputClass} resize-none${errorRing(form.errorFor('bio'))}`} />
            <div className="flex items-start justify-between gap-2">
              <FieldError id="profile-bio" message={form.errorFor('bio')} />
              <span className="ml-auto mt-1"><CharCount value={bio} max={TEXT_LIMITS.bioMax} /></span>
            </div>
          </div>
        </div>

        {error && <p className="text-xs text-rose-400" role="alert">{error}</p>}
        <div className="flex gap-2 justify-end">
          <button type="button" onClick={close} className="px-4 py-2.5 rounded-xl text-sm text-stone-300 hover:text-white">Cancel</button>
          <button type="submit" disabled={busy || preparingPhoto}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
          </button>
        </div>
      </form>
    </div>
  );
};
