export interface CompressedPhotoResult {
  dataUrl: string;
  mimeType: 'image/jpeg';
  sizeBytes: number;
  fileName: string;
}

const MAX_BYTES = 180_000;
const MAX_DATA_URL_LEN = 260_000;

/**
 * Compresses any selected image file client-side via Canvas to JPEG so it stays
 * safely under Firestore rules bounds (sizeBytes <= 200000, dataUrl <= 280000).
 */
export async function compressHomeworkPhoto(file: File): Promise<CompressedPhotoResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file (JPG, PNG, or WebP).');
  }

  const img = await loadImageFromFile(file);
  const maxDimensions = [1024, 840, 680, 540];
  const qualities = [0.72, 0.58, 0.45, 0.35];

  for (const maxDim of maxDimensions) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas is unavailable in this browser.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      const base64Len = dataUrl.split(',')[1]?.length || 0;
      const approxBytes = Math.ceil((base64Len * 3) / 4);
      if (approxBytes <= MAX_BYTES && dataUrl.length <= MAX_DATA_URL_LEN) {
        const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
        return {
          dataUrl,
          mimeType: 'image/jpeg',
          sizeBytes: approxBytes,
          fileName: cleanName.slice(0, 160),
        };
      }
    }
  }

  throw new Error('Photo is too large even after compression. Try cropping closer to your work.');
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => resolve(img);
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
