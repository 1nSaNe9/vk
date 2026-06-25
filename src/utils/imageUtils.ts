import type { ImageInfo, FormatOption, ExportFormat } from '../types';

export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/bmp', 'image/heic', 'image/heif'];
export const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.bmp', '.heic'];
export const MAX_BYTES = 100 * 1024 * 1024; // 100 MB guard

export const FORMAT_OPTIONS: FormatOption[] = [
  { value: 'jpg',  label: 'JPG',  mimeType: 'image/jpeg', description: 'Меньший размер файла' },
  { value: 'png',  label: 'PNG',  mimeType: 'image/png',  description: 'Без потерь, с прозрачностью' },
  { value: 'bmp',  label: 'BMP',  mimeType: 'image/bmp',  description: 'Несжатый растр' },
  { value: 'heic', label: 'HEIC', mimeType: 'image/heic', description: 'Современный формат Apple' },
];

export function isAllowedFile(file: File): boolean {
  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  return ALLOWED_EXT.includes(ext) || ALLOWED_MIME.includes(file.type);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' Б';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ';
  return (bytes / 1024 / 1024).toFixed(2) + ' МБ';
}

export function formatMegapixels(w: number, h: number): string {
  const mp = (w * h) / 1_000_000;
  return mp.toFixed(1) + ' Мпк';
}

export async function buildImageInfo(file: File): Promise<ImageInfo> {
  const previewUrl = URL.createObjectURL(file);
  const { width, height } = await getImageDimensions(previewUrl);

  return {
    file,
    name: file.name,
    size: file.size,
    mimeType: file.type || 'image/' + file.name.split('.').pop()?.toLowerCase(),
    width,
    height,
    previewUrl,
  };
}

function getImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Не удалось получить размеры изображения'));
    img.src = url;
  });
}

export async function downloadResult(url: string, originalName: string, format: ExportFormat) {
  const base = originalName.replace(/\.[^.]+$/, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}_enhanced.${format}`;
  a.click();
}
