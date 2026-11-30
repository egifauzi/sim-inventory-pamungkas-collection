export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

/**
 * Kompresi & resize foto motif kain di sisi browser (Client-Side)
 * agar hemat kuota Supabase Storage dan cepat dimuat di katalog HP/Laptop.
 */
export async function compressMotifImage(
  file: File,
  maxDimension = 900,
  quality = 0.78
): Promise<CompressedImageResult> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const mimeType = 'image/webp';
  const dataUrl = canvas.toDataURL(mimeType, quality);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Gagal mengompresi foto.'));
      },
      mimeType,
      quality
    );
  });

  return {
    blob,
    dataUrl,
    width,
    height,
    sizeBytes: blob.size,
  };
}
