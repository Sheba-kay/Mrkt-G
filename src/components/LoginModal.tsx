import React, { useEffect, useRef, useState } from 'react';
import { X, Mail, KeyRound, UserRound, ArrowLeft, Loader2 } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { authApi, type SignupProfile } from '../api/authApi';
import { ApiError } from '../api/listingsApi';
import { DISTRICTS } from '../data/mockData';
import { suggestEmailFix } from '../utils/emailTypos';
import { emailError, validateProfileFields, TEXT_LIMITS, type ProfileField } from '../shared/validation';
import { FieldError, invalid, errorRing, useFieldErrors } from './ui/Field';

type Step = 'email' | 'code' | 'profile';

const errorMessage = (err: unknown) =>
  err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong. Please try again.';

export const LoginModal: React.FC = () => {
  const { isLoginModalOpen, closeLoginModal, completeSignIn, loginReason } = useMarketplace();

  const [step, setStep] = useState<Step>('email');
  const [emailInput, setEmailInput] = useState('');
  const [email, setEmail] = useState(''); // normalised by the server
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [profile, setProfile] = useState<SignupProfile>({ name: '', phone: '', district: '', role: 'buyer' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  // Address the user already confirmed despite a typo warning.
  const [typoAccepted, setTypoAccepted] = useState<string | null>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);

  const emailForm = useFieldErrors<'email'>({ email: emailError(emailInput) });
  const profileForm = useFieldErrors<ProfileField>(validateProfileFields(profile, { requireRole: true }));
  const resetEmailForm = emailForm.reset;
  const resetProfileForm = profileForm.reset;

  // Reset whenever the modal opens.
  useEffect(() => {
    if (isLoginModalOpen) {
      setStep('email');
      setCode('');
      setDevCode(null);
      setError(null);
      setBusy(false);
      resetEmailForm();
      resetProfileForm();
    }
  }, [isLoginModalOpen, resetEmailForm, resetProfileForm]);

  // Resend countdown.
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn(n => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeInputRef.current?.focus();
  }, [step]);

  if (!isLoginModalOpen) return null;

  const sendCode = async (target = emailInput) => {
    setBusy(true);
    setError(null);
    try {
      const res = await authApi.requestOtp(target);
      setEmail(res.email);
      setDevCode(res.devCode ?? null);
      setResendIn(res.resendAfterSeconds);
      setCode('');
      setStep('code');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429 && step === 'code') {
        // Cooldown while already on the code step: keep the existing code.
        setError(err.message);
      } else if (!(err instanceof ApiError && step === 'email' && emailForm.fromServer(err.fields))) {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const verify = async (withProfile?: SignupProfile) => {
    setBusy(true);
    setError(null);
    try {
      const res = await authApi.verifyOtp(email, code, withProfile);
      if (res.status === 'profile_required') {
        setStep('profile');
      } else {
        completeSignIn(res.user);
      }
    } catch (err) {
      const onProfileFields = err instanceof ApiError && step === 'profile' && profileForm.fromServer(err.fields);
      if (!onProfileFields) setError(errorMessage(err));
      // Expired/locked code: send the user back to request a new one.
      if (err instanceof ApiError && (err as any).status === 400 && /expired|Request a new code|already used/i.test(err.message)) {
        setStep('code');
        setCode('');
      }
    } finally {
      setBusy(false);
    }
  };

  const typoSuggestion = emailInput.trim() && typoAccepted !== emailInput.trim() ? suggestEmailFix(emailInput) : null;

  const onEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!emailForm.check()) return;
    if (typoSuggestion) {
      setError(null);
      return; // ask first: "Did you mean …?"
    }
    void sendCode();
  };

  const onCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(code)) void verify();
    else {
      setError(`Enter all 6 digits from the email (${code.length} so far).`);
      codeInputRef.current?.focus();
    }
  };

  const onProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!profileForm.check()) return;
    void verify({ ...profile, name: profile.name.trim() });
  };

  const setProfileField = (k: 'name' | 'phone' | 'district', value: string) => {
    setProfile(p => ({ ...p, [k]: value }));
    profileForm.changed(k);
  };
  const emailShown = emailForm.errorFor('email') ?? (step === 'email' && error ? error : undefined);
  const codeShown = step === 'code' && error ? error : undefined;

  const header = {
    email: { icon: <Mail className="w-5 h-5" />, title: 'Sign in with your email', sub: "We'll email you a 6-digit code" },
    code: { icon: <KeyRound className="w-5 h-5" />, title: 'Check your email', sub: `Code sent to ${email}` },
    profile: { icon: <UserRound className="w-5 h-5" />, title: 'Create your account', sub: `New account for ${email}` }
  }[step];

  const inputClass =
    'w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-stone-600 focus:outline-none focus:border-emerald-500';

  return (
    <div
      className="fixed inset-0 z-[60] bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
    >
      <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-sm p-6 shadow-2xl text-stone-200">
        <div className="flex items-center justify-between pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              {header.icon}
            </div>
            <div>
              <h3 id="login-title" className="font-bold text-sm text-white">{header.title}</h3>
              <p className="text-[11px] text-stone-400">{header.sub}</p>
            </div>
          </div>
          <button
            onClick={closeLoginModal}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-stone-800 text-stone-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loginReason && step === 'email' && (
          <p className="mt-4 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
            {loginReason}
          </p>
        )}

        {step === 'email' && (
          <form ref={emailForm.formRef} noValidate onSubmit={onEmailSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="login-email" className="text-xs font-bold text-stone-300 block mb-1.5">Email address</label>
              <input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                placeholder="you@example.com"
                value={emailInput}
                onChange={e => { setEmailInput(e.target.value); emailForm.changed('email'); setError(null); }}
                onBlur={emailForm.blur('email', emailInput)}
                {...invalid('login-email', emailShown)}
                className={inputClass + errorRing(emailShown)}
              />
              {emailShown
                ? <FieldError id="login-email" message={emailShown} />
                : <p className="text-[11px] text-stone-500 mt-1.5">No password needed. New here? We'll set up your account.</p>}
            </div>
            {typoSuggestion && (
              <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 space-y-1.5">
                <p>Did you mean <strong>{typoSuggestion}</strong>?</p>
                <div className="flex gap-3">
                  <button type="button" className="font-bold text-emerald-400 hover:text-emerald-300" onClick={() => setEmailInput(typoSuggestion)}>
                    Yes, use it
                  </button>
                  <button type="button" className="text-stone-400 hover:text-white" onClick={() => setTypoAccepted(emailInput.trim())}>
                    No, keep {emailInput.trim()}
                  </button>
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={busy || !!typoSuggestion}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Send code
            </button>
          </form>
        )}

        {step === 'code' && (
          <form noValidate onSubmit={onCodeSubmit} className="mt-4 space-y-4">
            {devCode && (
              <p className="text-[11px] text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-xl px-3 py-2">
                Development mode — no email was sent. Your code is <strong className="font-mono">{devCode}</strong>.
              </p>
            )}
            <div>
              <label htmlFor="login-code" className="text-xs font-bold text-stone-300 block mb-1.5">6-digit code</label>
              <input
                id="login-code"
                ref={codeInputRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="••••••"
                value={code}
                onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null); }}
                {...invalid('login-code', codeShown)}
                className={`${inputClass} font-mono text-lg tracking-[0.5em] text-center${errorRing(codeShown)}`}
              />
              <FieldError id="login-code" message={codeShown} />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify
            </button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => { setStep('email'); setError(null); resetEmailForm(); }}
                className="text-stone-400 hover:text-white flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Change email
              </button>
              <button
                type="button"
                disabled={busy || resendIn > 0}
                onClick={() => void sendCode(email)}
                className="text-emerald-400 hover:text-emerald-300 disabled:text-stone-600"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 'profile' && (
          <form ref={profileForm.formRef} noValidate onSubmit={onProfileSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="signup-name" className="text-xs font-bold text-stone-300 block mb-1.5">Your name or farm name</label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                autoFocus
                maxLength={TEXT_LIMITS.nameMax}
                value={profile.name}
                onChange={e => setProfileField('name', e.target.value)}
                onBlur={profileForm.blur('name', profile.name)}
                {...invalid('signup-name', profileForm.errorFor('name'))}
                className={inputClass + errorRing(profileForm.errorFor('name'))}
              />
              <FieldError id="signup-name" message={profileForm.errorFor('name')} />
            </div>
            <div>
              <label htmlFor="signup-phone" className="text-xs font-bold text-stone-300 block mb-1.5">Mobile number</label>
              <input
                id="signup-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0772 123456"
                value={profile.phone}
                onChange={e => setProfileField('phone', e.target.value)}
                onBlur={profileForm.blur('phone', profile.phone)}
                {...invalid('signup-phone', profileForm.errorFor('phone'))}
                className={inputClass + errorRing(profileForm.errorFor('phone'))}
              />
              {profileForm.errorFor('phone')
                ? <FieldError id="signup-phone" message={profileForm.errorFor('phone')} />
                : <p className="text-[11px] text-stone-500 mt-1.5">Shown to people you trade with so they can call you.</p>}
            </div>
            <div>
              <label htmlFor="signup-district" className="text-xs font-bold text-stone-300 block mb-1.5">District</label>
              <select
                id="signup-district"
                value={profile.district}
                onChange={e => setProfileField('district', e.target.value)}
                {...invalid('signup-district', profileForm.errorFor('district'))}
                className={inputClass + errorRing(profileForm.errorFor('district'))}
              >
                <option value="">Choose district…</option>
                {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <FieldError id="signup-district" message={profileForm.errorFor('district')} />
            </div>
            <fieldset>
              <legend className="text-xs font-bold text-stone-300 mb-1.5">I want to</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['buyer', 'seller'] as const).map(role => (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={profile.role === role}
                    onClick={() => setProfile(p => ({ ...p, role }))}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      profile.role === role
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    {role === 'buyer' ? 'Buy cattle' : 'Sell cattle'}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-stone-500 mt-1.5">Buyers can start selling later at any time.</p>
            </fieldset>
            {error && <p className="text-xs text-rose-400" role="alert">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Create account
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
