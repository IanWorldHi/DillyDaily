// Turns a picked file into a custom game's picture: always re-drawn through a canvas into a
// small square PNG, so the original file's bytes (metadata, odd formats, huge sizes) are never
// stored or sent anywhere.

import { LIMITS } from '../shared/messages';
import { isIconImage } from '../shared/validate';

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
/** Output edge in px; smaller sizes are tried only if a busy picture won't fit LIMITS.iconImage. */
const SIZES = [96, 80, 64];

/** Why a file can't be used, checked before it is decoded; null if it may be. */
export function imageFileProblem(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Pick a PNG, JPEG, WebP or GIF picture.';
  if (file.size > MAX_IMAGE_BYTES) return 'That picture is over 2 MB. Pick a smaller one.';
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode'));
    img.src = src;
  });
}

/**
 * Decodes `file` and re-encodes it as a centred, cover-cropped square PNG data URL.
 * Rejects with a user-facing message.
 */
export async function encodeIcon(file: File): Promise<string> {
  const problem = imageFileProblem(file);
  if (problem) throw new Error(problem);
  const url = URL.createObjectURL(file);
  try {
    let img: HTMLImageElement;
    try {
      img = await loadImage(url);
    } catch {
      throw new Error('Couldn’t read that picture. Try another file.');
    }
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const side = Math.min(w, h);
    if (!side) throw new Error('Couldn’t read that picture. Try another file.');
    for (const px of SIZES) {
      const canvas = document.createElement('canvas');
      canvas.width = px;
      canvas.height = px;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Couldn’t process that picture.');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, px, px);
      const out = canvas.toDataURL('image/png');
      if (!out.startsWith('data:image/png;base64,')) break; // the encoder gave up: don't retry
      if (isIconImage(out)) return out;
    }
    throw new Error(
      `That picture is too detailed to store (over ${LIMITS.iconImage / 1000} KB). Try a simpler one.`,
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
