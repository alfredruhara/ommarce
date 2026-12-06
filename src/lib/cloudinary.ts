type CloudinaryUploadResponse = { secure_url?: unknown; error?: { message?: unknown } };

const cloudName = String(import.meta.env['VITE_CLOUDINARY_CLOUD_NAME'] ?? '').trim();
const uploadPreset = String(import.meta.env['VITE_CLOUDINARY_UPLOAD_PRESET'] ?? '').trim();

export const cloudinaryConfigured = Boolean(cloudName && uploadPreset);

const shouldCompressOnDesktop = () => typeof window !== 'undefined'
  && window.matchMedia('(min-width: 768px)').matches
  && window.matchMedia('(pointer: fine)').matches;

async function compressImageForDesktop(file: File): Promise<File> {
  if (!shouldCompressOnDesktop() || !file.type.startsWith('image/') || /svg|gif/i.test(file.type)) return file;

  try {
    const source = typeof createImageBitmap === 'function'
      ? await createImageBitmap(file)
      : await new Promise<HTMLImageElement>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
        image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
        image.src = url;
      });
    const width = 'width' in source ? source.width : 0;
    const height = 'height' in source ? source.height : 0;
    if (!width || !height) return file;
    const scale = Math.min(1, 2200 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if ('close' in source) source.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp', lastModified: file.lastModified });
  } catch {
    return file;
  }
}

async function uploadImage(file: File): Promise<string> {
  if (!cloudinaryConfigured) throw new Error('Cloudinary is not configured');
  const uploadFile = await compressImageForDesktop(file);
  const body = new FormData();
  body.append('file', uploadFile);
  body.append('upload_preset', uploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, { method: 'POST', body });
  const payload = await response.json() as CloudinaryUploadResponse;
  if (!response.ok || typeof payload.secure_url !== 'string' || !payload.secure_url) throw new Error(typeof payload.error?.message === 'string' ? payload.error.message : 'Cloudinary upload failed');
  return payload.secure_url;
}

export async function uploadProductImages(files: File[]): Promise<{ urls: string[]; failed: number; configured: boolean; errors: string[] }> {
  if (!files.length) return { urls: [], failed: 0, configured: cloudinaryConfigured, errors: [] };
  if (!cloudinaryConfigured) return { urls: [], failed: files.length, configured: false, errors: ['Cloudinary is not configured'] };
  const results = await Promise.allSettled(files.map(uploadImage));
  return { urls: results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []), failed: results.filter(result => result.status === 'rejected').length, configured: true, errors: results.flatMap(result => result.status === 'rejected' ? [result.reason instanceof Error ? result.reason.message : 'Cloudinary upload failed'] : []) };
}
