import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface SmartImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  /** Classes for the wrapper (size, rounding). The image fills it. */
  wrapperClassName?: string;
  /** Dark placeholder for images on dark backgrounds. */
  tone?: 'light' | 'dark';
  /** Display width in CSS pixels; image CDNs that support it are asked for a matching size. */
  width?: number;
}

/** Ask Unsplash for an image close to the displayed size (2x for sharp screens). */
export function sizedImageUrl(src: string, width?: number): string {
  if (!width || !/^https:\/\/images\.unsplash\.com\//.test(src)) return src;
  try {
    const url = new URL(src);
    url.searchParams.set('w', String(Math.min(2000, Math.round(width * 2))));
    url.searchParams.set('auto', 'format');
    url.searchParams.set('fit', 'crop');
    if (!url.searchParams.has('q')) url.searchParams.set('q', '75');
    return url.toString();
  } catch {
    return src;
  }
}

/**
 * Image with a shimmer while loading, a fade-in when ready, and a tidy
 * placeholder (instead of the browser's broken-image icon and alt text) when
 * the photo is missing or fails to load.
 */
export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  tone = 'light',
  width,
  loading = 'lazy',
  onLoad,
  onError,
  ...rest
}) => {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>(src ? 'loading' : 'error');

  useEffect(() => {
    setState(src ? 'loading' : 'error');
  }, [src]);

  const bg = tone === 'dark' ? 'bg-stone-900' : 'bg-stone-100';

  return (
    <div className={`relative overflow-hidden ${bg} ${wrapperClassName}`}>
      {state === 'loading' && (
        <div
          aria-hidden
          className={`absolute inset-0 animate-pulse ${tone === 'dark' ? 'bg-stone-800' : 'bg-stone-200/70'}`}
        />
      )}
      {state === 'error' ? (
        <div
          role="img"
          aria-label={alt || 'No photo'}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-1 ${tone === 'dark' ? 'text-stone-600' : 'text-stone-400'}`}
        >
          <ImageOff className="w-6 h-6" />
          <span className="text-[10px] font-medium">No photo</span>
        </div>
      ) : (
        <img
          {...rest}
          src={sizedImageUrl(src!, width)}
          alt={alt}
          loading={loading}
          decoding="async"
          onLoad={e => {
            setState('loaded');
            onLoad?.(e);
          }}
          onError={e => {
            setState('error');
            onError?.(e);
          }}
          className={`w-full h-full object-cover transition-opacity duration-300 ${state === 'loaded' ? 'opacity-100' : 'opacity-0'} ${className}`}
        />
      )}
    </div>
  );
};
