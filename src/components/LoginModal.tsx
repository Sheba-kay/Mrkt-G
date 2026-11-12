import React, { useEffect, useRef, useState } from 'react';
import { X, Smartphone, KeyRound, UserRound, ArrowLeft, Loader2 } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { authApi, type SignupProfile } from '../api/authApi';
import { ApiError } from '../api/listingsApi';
import { DISTRICTS } from '../data/mockData';

type Step = 'phone' | 'code' | 'profile';

const errorMessage = (err: unknown) =>
  err instanceof ApiError || err instanceof Error ? err.message : 'Something went wrong. Please try again.';

export const LoginModal: React.FC = () => {
  const { isLoginModalOpen, closeLoginModal, completeSignIn, loginReason } = useMarketplace();

  const [step, setStep] = useState<Step>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState(''); // normalised by the server
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [profile, setProfile] = useState<SignupProfile>({ name: '', district: '', role: 'buyer' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const codeInputRef = useRef<HTMLInputElement>(null);

  // Reset whenever the modal opens.
  useEffect(() => {
    if (isLoginModalOpen) {
      setStep('phone');
      setCode('');
      setDevCode(null);
      setError(null);
      setBusy(false);
    }
  }, [isLoginModalOpen]);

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

  const sendCode = async (target = phoneInput) => {
    setBusy(true);
    setError(null);
    try {
      const res = await authApi.requestOtp(target);
      setPhone(res.phone);
      setDevCode(res.devCode ?? null);
      setResendIn(res.resendAfterSeconds);
      setCode('');
      setStep('code');
    } catch (err) {
      if (err instanceof ApiError && err.status === 429 && step === 'code') {
        // Cooldown while already on the code step: keep the existing code.
        setError(err.message);
      } else {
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
      const res = await authApi.verifyOtp(phone, code, withProfile);
      if (res.status === 'profile_required') {
        setStep('profile');
      } else {
        completeSignIn(res.user);
      }
    } catch (err) {
      setError(errorMessage(err));
      // Expired/locked code: send the user back to request a new one.
      if (err instanceof ApiError && (err as any).status === 400 && /expired|Request a new code|already used/i.test(err.message)) {
        setStep('code');
        setCode('');
      }
    } finally {
      setBusy(false);
    }
  };

  const onPhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneInput.trim()) void sendCode();
  };

  const onCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(code)) void verify();
  };

  const onProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (profile.name.trim().length < 2) return setError('Enter your name.');
    if (!profile.district) return setError('Choose your district.');
    void verify({ ...profile, name: profile.name.trim() });
  };

  const header = {
    phone: { icon: <Smartphone className="w-5 h-5" />, title: 'Sign in with your phone', sub: "We'll text you a 6-digit code" },
    code: { icon: <KeyRound className="w-5 h-5" />, title: 'Enter your code', sub: `Sent to ${phone}` },
    profile: { icon: <UserRound className="w-5 h-5" />, title: 'Create your account', sub: 'Just a few details to get started' }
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

        {loginReason && step === 'phone' && (
          <p className="mt-4 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
            {loginReason}
          </p>
        )}

        {step === 'phone' && (
          <form onSubmit={onPhoneSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="login-phone" className="text-xs font-bold text-stone-300 block mb-1.5">Mobile number</label>
              <input
                id="login-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                placeholder="0772 123456"
                value={phoneInput}
                onChange={e => setPhoneInput(e.target.value)}
                className={inputClass}
              />
              <p className="text-[11px] text-stone-500 mt-1.5">Ugandan MTN or Airtel numbers. Standard SMS rates may apply.</p>
            </div>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={busy || !phoneInput.trim()}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Send code
            </button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={onCodeSubmit} className="mt-4 space-y-4">
            {devCode && (
              <p className="text-[11px] text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-xl px-3 py-2">
                Development mode — no SMS was sent. Your code is <strong className="font-mono">{devCode}</strong>.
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
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${inputClass} font-mono text-lg tracking-[0.5em] text-center`}
              />
            </div>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify
            </button>
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => { setStep('phone'); setError(null); }}
                className="text-stone-400 hover:text-white flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Change number
              </button>
              <button
                type="button"
                disabled={busy || resendIn > 0}
                onClick={() => void sendCode(phone)}
                className="text-emerald-400 hover:text-emerald-300 disabled:text-stone-600"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 'profile' && (
          <form onSubmit={onProfileSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="signup-name" className="text-xs font-bold text-stone-300 block mb-1.5">Your name or farm name</label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                autoFocus
                maxLength={100}
                value={profile.name}
                onChange={e => setProfile(p => ({ ...p, name: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="signup-district" className="text-xs font-bold text-stone-300 block mb-1.5">District</label>
              <select
                id="signup-district"
                value={profile.district}
                onChange={e => setProfile(p => ({ ...p, district: e.target.value }))}
                className={inputClass}
              >
                <option value="">Choose district…</option>
                {DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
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
            {error && <p className="text-xs text-rose-400">{error}</p>}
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
