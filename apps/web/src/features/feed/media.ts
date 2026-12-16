/** Photos and short videos: reduce in the phone, upload, make a `media` object. */
import type { BodyOf } from '@beroun/records';
import { recordsClient } from '../../records/client';

export type MediaRef = NonNullable<BodyOf<'post'>['media']>[number];

export const MAX_IMAGE_SIDE = 1600;
/** Same default as the server (MAX_VIDEO_BYTES). The server decides in the end. */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export function isVideo(mimeType: string): boolean {
  return mimeType.startsWith('video/');
}

/** Scales a photo down to at most 1600 px on the long side and saves it as JPEG. Other files pass as they are. */
export async function reduceImage(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/** Uploads a chosen photo or video and returns it as the `media` of a record. */
export async function uploadMedia(file: File, alt: string): Promise<MediaRef> {
  if (isVideo(file.type) && file.size > MAX_VIDEO_BYTES) {
    throw new Error('Video je moc velké. Vyber kratší.');
  }
  const blob = isVideo(file.type) ? file : await reduceImage(file);
  const info = await recordsClient.uploadFile(blob);
  return {
    hash: info.hash,
    mimeType: info.mimeType,
    size: info.size,
    ...(alt.trim() ? { alt: alt.trim() } : {}),
  };
}
