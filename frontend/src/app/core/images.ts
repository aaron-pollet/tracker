/** Thin wrapper over the browser's image decoding: shrinks a photo before it's uploaded. */

/** Longest side of an uploaded photo (px): plenty to compare progress, and about 200 KB as JPEG. */
const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.82;

/** The photo as a JPEG no larger than MAX_SIDE on its longest side (turned the right way up). */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not read this photo.'))),
      'image/jpeg',
      JPEG_QUALITY,
    ),
  );
}
