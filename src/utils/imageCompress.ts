export const MAX_IMAGE_FILES = 3;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DIMENSION = 1600;
const WEBP_QUALITY = 0.82;

export interface CompressedPhoto {
  id: string;
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

/**
 * Compresses an image File client-side to WebP (bounded to 1600px max dimension and 5 MB).
 * Falls back cleanly if canvas encoding is unavailable in test environments.
 */
export async function compressImageToWebp(
  file: File,
  onProgress?: (pct: number) => void
): Promise<File> {
  if (file.size > MAX_IMAGE_BYTES * 3) {
    throw new Error(`File "${file.name}" is too large to process.`);
  }
  onProgress?.(20);

  if (typeof createImageBitmap === 'undefined' && typeof Image === 'undefined') {
    onProgress?.(100);
    return file;
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
      el.src = bitmapUrl;
    });
    onProgress?.(50);

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 1) * scale));
    const targetH = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onProgress?.(100);
      return file;
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    onProgress?.(75);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/webp', WEBP_QUALITY);
    });

    if (!blob || blob.size === 0) {
      onProgress?.(100);
      return file;
    }

    if (blob.size > MAX_IMAGE_BYTES) {
      throw new Error(`Compressed image "${file.name}" exceeds the 5 MB limit.`);
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    const outFile = new File([blob], `${baseName}.webp`, {
      type: blob.type || 'image/webp',
      lastModified: Date.now(),
    });
    onProgress?.(100);
    return outFile;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
