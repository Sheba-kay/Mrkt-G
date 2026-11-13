// Shrink phone photos before upload: a 4–8 MB camera JPEG becomes ~200–500 KB,
// which uploads quickly on mobile data and stays under the server's 3 MB limit.

export interface CompressOptions {
  /** Longest side in pixels. */
  maxDimension?: number;
  /** JPEG quality 0–1. */
  quality?: number;
}

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      // Respects EXIF rotation, so portrait phone photos stay upright.
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* fall through */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Resize and re-encode an image file as a JPEG data URL. Files the browser
 * can't decode (e.g. HEIC outside Safari) are returned unchanged if small enough.
 */
export async function compressImage(file: File, { maxDimension = 1600, quality = 0.82 }: CompressOptions = {}): Promise<string> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
    throw new Error(`"${file.name}" is not an image.`);
  }
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    // Most browsers can't decode iPhone HEIC; the server accepts it as-is if small enough.
    const isHeic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
    if (isHeic && file.size <= MAX_UPLOAD_BYTES) return readAsDataUrl(file);
    throw new Error(
      isHeic
        ? `"${file.name}" is too large to upload as HEIC. Set your camera to "Most Compatible" (JPEG) and try again.`
        : `"${file.name}" could not be read as a photo. Try a JPEG or PNG.`
    );
  }

  const width = 'naturalWidth' in source ? source.naturalWidth : source.width;
  const height = 'naturalHeight' in source ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return readAsDataUrl(file);
  ctx.fillStyle = '#fff'; // transparent PNGs get a white background in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if ('close' in source) source.close();

  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  // Very detailed images: step quality down until under the limit.
  for (let q = quality - 0.15; dataUrl.length * 0.75 > MAX_UPLOAD_BYTES && q > 0.4; q -= 0.15) {
    dataUrl = canvas.toDataURL('image/jpeg', q);
  }
  return dataUrl;
}

/** Approximate decoded size of a data URL, for display. */
export const dataUrlBytes = (dataUrl: string) => Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
