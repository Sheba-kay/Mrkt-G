import React from 'react';
import { ShieldCheck, Phone, BadgeCheck } from 'lucide-react';

export const LEVEL_INFO = {
  0: { label: 'Not verified', short: 'Unverified', explain: 'This seller has not completed verification yet.' },
  1: { label: 'Contact verified', short: 'Contact', explain: 'Email and phone number confirmed by the marketplace.' },
  2: { label: 'ID verified', short: 'ID verified', explain: 'National ID, selfie and mobile money name checked by the marketplace team.' }
} as const;

/** Compact level pill for admin lists. */
export const VerificationLevelPill: React.FC<{ level: 0 | 1 | 2 }> = ({ level }) => (
  <span
    title={LEVEL_INFO[level].explain}
    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
      level === 2
        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
        : level === 1
          ? 'bg-sky-950 text-sky-300 border-sky-800'
          : 'bg-stone-800 text-stone-400 border-stone-700'
    }`}
  >
    {level === 2 ? <BadgeCheck className="w-3 h-3" /> : level === 1 ? <Phone className="w-3 h-3" /> : null}
    L{level} · {LEVEL_INFO[level].short}
  </span>
);

/** Public badge shown on seller profiles and listings (nothing for Level 0). */
export const SellerVerificationBadge: React.FC<{ level?: 0 | 1 | 2; size?: 'sm' | 'md' }> = ({ level = 0, size = 'sm' }) => {
  if (level === 0) return null;
  const text = size === 'sm' ? 'text-[10px]' : 'text-xs';
  return level === 2 ? (
    <span title={LEVEL_INFO[2].explain} className={`bg-emerald-950 text-emerald-300 ${text} font-bold px-2 py-0.5 rounded-full border border-emerald-800 inline-flex items-center gap-1`}>
      <ShieldCheck className="w-3.5 h-3.5" /> ID verified
    </span>
  ) : (
    <span title={LEVEL_INFO[1].explain} className={`bg-sky-950 text-sky-300 ${text} font-bold px-2 py-0.5 rounded-full border border-sky-800 inline-flex items-center gap-1`}>
      <Phone className="w-3 h-3" /> Contact verified
    </span>
  );
};
