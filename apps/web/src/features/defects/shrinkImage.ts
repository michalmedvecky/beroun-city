/**
 * Makes a photo small enough to send from a phone: at most 1600 px on the long
 * side, JPEG. Drawing it again also drops what the camera wrote into the file
 * (position, time, device), so the photo of a defect does not give away more
 * than the place the person chose.
 */
const MAX_SIDE = 1600;

export async function shrinkImage(file: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82),
    );
    return blob && blob.size < file.size * 1.2 ? blob : (blob ?? file);
  } catch {
    // An odd format the browser cannot draw: the server decides whether it accepts it.
    return file;
  }
}
