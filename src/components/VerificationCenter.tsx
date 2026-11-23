import React, { useEffect, useRef, useState } from 'react';
import { X, Loader2, ShieldCheck, Phone, Mail, Check, Clock, AlertTriangle, Camera, IdCard, Lock } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { verificationApi, type MyVerification } from '../api/verificationApi';
import { compressImage } from '../utils/imageCompress';
import { normalizeNin, NIN_LENGTH, validateVerificationRequest, type VerificationField } from '../shared/validation';
import { toast } from './ui/Toaster';
import { FieldError, invalid, errorRing, useFieldErrors } from './ui/Field';

const input =
  'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-stone-600 focus:outline-none focus:border-emerald-500';

type DocKey = 'idFront' | 'idBack' | 'selfie';
const DOCS: { key: DocKey; label: string; hint: string; capture: 'environment' | 'user' }[] = [
  { key: 'idFront', label: 'Front of National ID', hint: 'All four corners visible, no glare', capture: 'environment' },
  { key: 'idBack', label: 'Back of National ID', hint: 'Make sure the text is readable', capture: 'environment' },
  { key: 'selfie', label: 'Selfie holding your ID', hint: 'Your face and the ID photo both clear', capture: 'user' }
];

const Step: React.FC<{ done: boolean; pending?: boolean; title: string; children?: React.ReactNode; icon: React.ReactNode }> = ({ done, pending, title, children, icon }) => (
  <div className="flex items-start gap-3">
    <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${done ? 'bg-emerald-600 text-white' : pending ? 'bg-amber-500/20 text-amber-300' : 'bg-stone-800 text-stone-400'}`}>
      {done ? <Check className="w-4 h-4" /> : icon}
    </div>
    <div className="min-w-0">
      <p className={`text-sm font-semibold ${done ? 'text-white' : 'text-stone-200'}`}>{title}</p>
      {children && <div className="text-xs text-stone-400 mt-0.5">{children}</div>}
    </div>
  </div>
);

/** Seller-facing verification: progress through Levels 1–2 and the ID submission form. */
export const VerificationCenter: React.FC = () => {
  const { isVerificationOpen, setIsVerificationOpen, authUser, reloadData } = useMarketplace();
  const [state, setState] = useState<MyVerification | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [nin, setNin] = useState('');
  const [momo, setMomo] = useState('');
  const [docs, setDocs] = useState<Partial<Record<DocKey, string>>>({});
  const [preparing, setPreparing] = useState<DocKey | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileRefs = useRef<Partial<Record<DocKey, HTMLInputElement | null>>>({});
  const form = useFieldErrors<VerificationField>(
    validateVerificationRequest({ fullName, nin, mobileMoneyNumber: momo, consent, ...docs })
  );
  const { reset: resetForm } = form;
  const err = form.errorFor;

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setState(await verificationApi.me());
    } catch (err: any) {
      setLoadError(
        err?.status === 404
          ? 'Verification isn’t available on the server yet. If you run the server yourself, restart it so it picks up the latest code.'
          : err?.message || 'Could not load your verification status.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isVerificationOpen || !authUser) return;
    setShowForm(false);
    setFullName(authUser.name);
    setNin('');
    setMomo(authUser.phone);
    setDocs({});
    setConsent(false);
    setSubmitError(null);
    resetForm();
    void load();
  }, [isVerificationOpen, authUser?.id, resetForm]);

  if (!isVerificationOpen || !authUser) return null;
  const close = () => setIsVerificationOpen(false);

  const pick = async (key: DocKey, file?: File) => {
    if (!file) return;
    setPreparing(key);
    try {
      const url = await compressImage(file, { maxDimension: 1600, quality: 0.85 });
      setDocs(d => ({ ...d, [key]: url }));
      form.changed(key);
    } catch (err: any) {
      toast.error(err?.message || 'Could not use that photo.');
    } finally {
      setPreparing(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!form.check()) return;
    const cleanNin = normalizeNin(nin);
    setBusy(true);
    try {
      await verificationApi.submit({ fullName: fullName.trim(), nin: cleanNin!, mobileMoneyNumber: momo, idFront: docs.idFront!, idBack: docs.idBack!, selfie: docs.selfie!, consent });
      toast.success('Submitted. We usually review within 2 working days.');
      setShowForm(false);
      await load();
      reloadData();
    } catch (e: any) {
      if (!form.fromServer(e?.fields)) setSubmitError(e?.message || 'Could not submit. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const req = state?.latestRequest;
  const level = state?.level ?? 0;
  const canSubmit = state && !state.idVerified && req?.status !== 'pending';
  const nameDiffers = fullName.trim() && fullName.trim().toLowerCase() !== authUser.name.trim().toLowerCase();

  return (
    <div className="fixed inset-0 z-[60] bg-stone-950/85 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog" aria-modal="true" aria-labelledby="verify-title">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-xl my-4 shadow-2xl text-stone-200 flex flex-col max-h-[94dvh]">
        <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
            <div>
              <h3 id="verify-title" className="font-bold text-sm text-white">Seller verification</h3>
              <p className="text-[11px] text-stone-400">Verified sellers get a badge buyers trust, and rank higher in search</p>
            </div>
          </div>
          <button onClick={close} aria-label="Close" className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 overscroll-contain">
          {loading && !state ? (
            <div className="py-12 flex justify-center text-stone-500"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : loadError && !state ? (
            <div className="py-8 text-center space-y-3" role="alert">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-sm text-stone-300 max-w-sm mx-auto">{loadError}</p>
              <button onClick={() => void load()} className="bg-stone-800 hover:bg-stone-700 text-white font-semibold px-4 py-2 rounded-xl text-xs">
                Try again
              </button>
            </div>
          ) : state && (
            <>
              {/* Level 1 */}
              <section className="bg-stone-950/60 border border-stone-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">Level 1 · Contact verified</h4>
                  {level >= 1 && <span className="text-[10px] font-bold text-emerald-400">COMPLETE</span>}
                </div>
                <Step done={state.emailVerified} title="Email confirmed" icon={<Mail className="w-3.5 h-3.5" />}>
                  {authUser.email}
                </Step>
                <Step done={state.phoneVerified} title="Phone number confirmed" icon={<Phone className="w-3.5 h-3.5" />}>
                  {state.phoneVerified ? state.phone : (
                    <>Our team will call <strong className="text-stone-200">{state.phone}</strong> to confirm it's yours. It's confirmed automatically if your mobile money number below is the same number.</>
                  )}
                </Step>
              </section>

              {/* Level 2 */}
              <section className="bg-stone-950/60 border border-stone-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">Level 2 · ID verified</h4>
                  {state.idVerified && <span className="text-[10px] font-bold text-emerald-400">COMPLETE</span>}
                </div>
                {state.idVerified ? (
                  <Step done title="National ID checked" icon={<IdCard className="w-3.5 h-3.5" />}>
                    Your Verified badge is showing on your profile and listings.
                  </Step>
                ) : req?.status === 'pending' ? (
                  <Step done={false} pending title="Under review" icon={<Clock className="w-3.5 h-3.5" />}>
                    Submitted {new Date(req.createdAt).toLocaleDateString()} (ID ending {req.ninLast4}). We usually review within 2 working days and will notify you.
                  </Step>
                ) : (
                  <>
                    {req?.status === 'rejected' && (
                      <div className="flex gap-2 bg-rose-950/50 border border-rose-800 rounded-xl px-3 py-2 text-xs text-rose-200">
                        <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                        <span><strong>Last submission not approved:</strong> {req.rejectionReason} Please fix this and submit again.</span>
                      </div>
                    )}
                    <p className="text-xs text-stone-400">
                      You'll need your <strong className="text-stone-200">National ID</strong> and the <strong className="text-stone-200">mobile money number</strong> registered in your name.
                      We send UGX 500 to that number to check the registered name matches your ID.
                    </p>
                    {!showForm && canSubmit && (
                      <button onClick={() => setShowForm(true)} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-sm">
                        {req?.status === 'rejected' ? 'Submit again' : 'Start ID verification'}
                      </button>
                    )}
                  </>
                )}
              </section>

              {showForm && canSubmit && (
                <form ref={form.formRef} noValidate onSubmit={submit} className="space-y-4">
                  <div>
                    <label htmlFor="v-name" className="text-xs font-bold text-stone-300 block mb-1.5">Full name as on your ID</label>
                    <input id="v-name" value={fullName} maxLength={150}
                      onChange={e => { setFullName(e.target.value); form.changed('fullName'); }} onBlur={form.blur('fullName', fullName)}
                      {...invalid('v-name', err('fullName'))} className={input + errorRing(err('fullName'))} />
                    <FieldError id="v-name" message={err('fullName')} />
                    {nameDiffers && !err('fullName') && (
                      <p className="text-[11px] text-amber-300 mt-1">This differs from your profile name ({authUser.name}). The names must match — update your profile if needed.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="v-nin" className="text-xs font-bold text-stone-300 block mb-1.5">National ID Number (NIN)</label>
                      <input id="v-nin" value={nin} maxLength={20} placeholder="CM1234567890AB" autoComplete="off"
                        onChange={e => { setNin(e.target.value.toUpperCase()); form.changed('nin'); }} onBlur={form.blur('nin', nin)}
                        {...invalid('v-nin', err('nin'))} className={`${input} font-mono tracking-wider${errorRing(err('nin'))}`} />
                      {err('nin') ? (
                        <FieldError id="v-nin" message={err('nin')} />
                      ) : (
                        <p className={`text-[11px] mt-1 ${nin.replace(/[\s-]/g, '').length === NIN_LENGTH ? 'text-emerald-400' : 'text-stone-500'}`}>
                          {nin.replace(/[\s-]/g, '').length}/{NIN_LENGTH} characters
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="v-momo" className="text-xs font-bold text-stone-300 block mb-1.5">Mobile money number</label>
                      <input id="v-momo" type="tel" inputMode="tel" value={momo} placeholder="0772 123456"
                        onChange={e => { setMomo(e.target.value); form.changed('mobileMoneyNumber'); }} onBlur={form.blur('mobileMoneyNumber', momo)}
                        {...invalid('v-momo', err('mobileMoneyNumber'))} className={input + errorRing(err('mobileMoneyNumber'))} />
                      <FieldError id="v-momo" message={err('mobileMoneyNumber')} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {DOCS.map(d => (
                      <div key={d.key}>
                        <button type="button" onClick={() => fileRefs.current[d.key]?.click()} disabled={preparing !== null}
                          className={`w-full aspect-[4/3] rounded-xl border-2 border-dashed overflow-hidden relative flex flex-col items-center justify-center gap-1 text-center px-2 transition ${
                            err(d.key) ? 'border-rose-600' : docs[d.key] ? 'border-emerald-600' : 'border-stone-700 hover:border-emerald-500'}`}
                          {...invalid(`v-${d.key}`, err(d.key))}
                          aria-label={`${docs[d.key] ? 'Replace' : 'Add'} ${d.label}`}>
                          {docs[d.key] ? (
                            <img src={docs[d.key]} alt={d.label} className="absolute inset-0 w-full h-full object-cover" />
                          ) : preparing === d.key ? (
                            <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
                          ) : (
                            <>
                              <Camera className="w-5 h-5 text-stone-400" />
                              <span className="text-[11px] font-semibold text-stone-300">{d.label}</span>
                              <span className="text-[10px] text-stone-500">{d.hint}</span>
                            </>
                          )}
                        </button>
                        <input ref={el => { fileRefs.current[d.key] = el; }} type="file" accept="image/*" capture={d.capture} className="hidden"
                          onChange={e => { void pick(d.key, e.target.files?.[0]); e.target.value = ''; }} />
                        <FieldError id={`v-${d.key}`} message={err(d.key)} />
                      </div>
                    ))}
                  </div>

                  <div className="bg-stone-950 border border-stone-800 rounded-xl p-3 text-[11px] text-stone-400 space-y-1.5">
                    <p className="font-bold text-stone-300 flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> How we handle your ID</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      <li>Only marketplace reviewers can see your ID photos, and every view is logged.</li>
                      <li>We keep only the last 4 characters of your NIN, plus a one-way fingerprint to stop the same ID being used on several accounts.</li>
                      <li>Your ID photos are deleted {30} days after we make a decision.</li>
                      <li>Used only to verify you as a seller, and handled in line with Uganda's Data Protection and Privacy Act, 2019.</li>
                    </ul>
                  </div>
                  <div>
                    <label className={`flex items-start gap-2 text-xs ${err('consent') ? 'text-rose-300' : 'text-stone-300'}`}>
                      <input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); form.changed('consent'); }}
                        {...invalid('v-consent', err('consent'))} className="mt-0.5 accent-emerald-500 w-4 h-4" />
                      I agree to the marketplace checking these documents to verify my identity.
                    </label>
                    <FieldError id="v-consent" message={err('consent')} />
                  </div>
                  {submitError && <p className="text-xs text-rose-400" role="alert">{submitError}</p>}

                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl text-sm text-stone-300 hover:text-white">Cancel</button>
                    <button type="submit" disabled={busy || preparing !== null}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2">
                      {busy && <Loader2 className="w-4 h-4 animate-spin" />} Submit for review
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
