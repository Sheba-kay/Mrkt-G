import React, { useState } from 'react';

const PALETTE = ['bg-emerald-700', 'bg-amber-700', 'bg-sky-700', 'bg-rose-700', 'bg-violet-700', 'bg-teal-700', 'bg-orange-700'];

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';

/** Stable colour per name, so the same person always looks the same. */
const colourFor = (name: string) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};

/** Profile photo, or coloured initials when there is no photo or it fails to load. */
export const Avatar: React.FC<{ src?: string; name: string; className?: string }> = ({ src, name, className = 'w-6 h-6 text-[10px]' }) => {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`rounded-full object-cover flex-shrink-0 ${className}`}
      />
    );
  }
  return (
    <span
      aria-label={name}
      role="img"
      className={`rounded-full text-white font-bold flex items-center justify-center flex-shrink-0 select-none ${colourFor(name)} ${className}`}
    >
      {initialsOf(name)}
    </span>
  );
};
