import React, { useRef, useState } from 'react';
import { Upload, Trash2, Star, ChevronLeft, ChevronRight, Loader2, Camera } from 'lucide-react';
import { compressImage } from '../../utils/imageCompress';
import { toast } from './Toaster';
import { SmartImage } from './SmartImage';

export const MAX_LISTING_PHOTOS = 10;

interface PhotoManagerProps {
  photos: string[];
  onChange: (photos: string[]) => void;
  max?: number;
}

/**
 * Upload (several at once, compressed in the browser), reorder, pick the cover
 * photo and remove photos. The first photo is the cover.
 */
export const PhotoManager: React.FC<PhotoManagerProps> = ({ photos, onChange, max = MAX_LISTING_PHOTOS }) => {
  const [processing, setProcessing] = useState<{ done: number; total: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
    if (!files.length) return;
    const room = max - photosRef.current.length;
    if (room <= 0) {
      toast.info(`You can add up to ${max} photos.`);
      return;
    }
    if (files.length > room) toast.info(`Only the first ${room} photo${room === 1 ? '' : 's'} were added (limit ${max}).`);
    const batch = files.slice(0, room);
    setProcessing({ done: 0, total: batch.length });
    const added: string[] = [];
    for (const file of batch) {
      try {
        added.push(await compressImage(file));
      } catch (err: any) {
        toast.error(err?.message || `Could not add ${file.name}.`);
      }
      setProcessing(p => (p ? { ...p, done: p.done + 1 } : p));
    }
    setProcessing(null);
    if (added.length) onChange([...photosRef.current, ...added]);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= photos.length) return;
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={e => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => {
          e.preventDefault();
          setDragOver(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-3xl p-5 text-center transition ${
          dragOver ? 'border-amber-400 bg-amber-500/10' : 'border-stone-700 hover:border-amber-500/60 bg-stone-950/60'
        }`}
      >
        <button
          type="button"
          disabled={!!processing || photos.length >= max}
          onClick={() => inputRef.current?.click()}
          className="w-full flex flex-col items-center gap-2 disabled:opacity-60"
        >
          <div className="w-12 h-12 rounded-2xl bg-stone-800 flex items-center justify-center text-amber-400">
            {processing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
          </div>
          <span className="font-bold text-sm text-stone-200">
            {processing
              ? `Preparing photos… ${processing.done}/${processing.total}`
              : photos.length >= max
                ? `Photo limit reached (${max})`
                : 'Add photos — tap to choose or take a picture'}
          </span>
          <span className="text-xs text-stone-400">
            Up to {max} photos · JPG, PNG, WebP or iPhone HEIC · resized automatically for fast upload
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          className="hidden"
          onChange={e => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = ''; // allow re-selecting the same file
          }}
        />
      </div>

      {photos.length === 0 ? (
        <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
          <Camera className="w-4 h-4 flex-shrink-0" />
          Add at least one clear photo of the animal. Listings with several photos get far more inquiries.
        </div>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Listing photos">
          {photos.map((url, idx) => (
            <li key={`${idx}-${url.slice(-24)}`} className="relative aspect-[4/3] rounded-xl overflow-hidden border border-stone-800 bg-stone-950">
              <SmartImage src={url} alt={`Photo ${idx + 1}`} width={180} tone="dark" wrapperClassName="absolute inset-0" />
              {idx === 0 && (
                <span className="absolute top-1.5 left-1.5 bg-amber-500 text-stone-950 font-black text-[9px] px-1.5 py-0.5 rounded">
                  Cover
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 p-1.5 bg-gradient-to-t from-stone-950/90 to-transparent">
                <div className="flex gap-1">
                  <button type="button" onClick={() => move(idx, idx - 1)} disabled={idx === 0} aria-label={`Move photo ${idx + 1} left`}
                    className="p-1 rounded bg-stone-900/80 text-stone-300 hover:text-white disabled:opacity-30">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => move(idx, idx + 1)} disabled={idx === photos.length - 1} aria-label={`Move photo ${idx + 1} right`}
                    className="p-1 rounded bg-stone-900/80 text-stone-300 hover:text-white disabled:opacity-30">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  {idx !== 0 && (
                    <button type="button" onClick={() => move(idx, 0)} aria-label={`Make photo ${idx + 1} the cover`} title="Make cover photo"
                      className="p-1 rounded bg-stone-900/80 text-amber-300 hover:text-amber-200">
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button type="button" onClick={() => onChange(photos.filter((_, i) => i !== idx))} aria-label={`Remove photo ${idx + 1}`}
                  className="p-1 rounded bg-stone-900/80 text-stone-300 hover:text-rose-400">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
