import { useState, useCallback, useRef } from 'react';
import { buildImageInfo, isAllowedFile, MAX_BYTES } from '../utils/imageUtils';
import type { ImageInfo } from '../types';

export interface UploadState {
  image: ImageInfo | null;
  error: string | null;
  sessionCount: number;
}

export function useImageUploader() {
  const [state, setState] = useState<UploadState>({
    image: null,
    error: null,
    sessionCount: 0,
  });
  const prevUrlRef = useRef<string | null>(null);

  const load = useCallback(async (file: File) => {
    // Clear old object URL
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }

    if (!isAllowedFile(file)) {
      setState(s => ({ ...s, error: 'Неподдерживаемый формат. Допустимы: JPG, PNG, BMP, HEIC' }));
      return;
    }

    if (file.size > MAX_BYTES) {
      setState(s => ({
        ...s,
        error: `Файл слишком большой (${(file.size / 1024 / 1024).toFixed(0)} МБ). Максимум — 100 МБ`,
      }));
      return;
    }

    try {
      const info = await buildImageInfo(file);
      prevUrlRef.current = info.previewUrl;
      setState(s => ({
        image: info,
        error: null,
        sessionCount: s.sessionCount + 1,
      }));
    } catch {
      setState(s => ({ ...s, error: 'Не удалось загрузить изображение' }));
    }
  }, []);

  const clear = useCallback(() => {
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
    }
    setState(s => ({ image: null, error: null, sessionCount: s.sessionCount }));
  }, []);

  const clearError = useCallback(() => {
    setState(s => ({ ...s, error: null }));
  }, []);

  return { state, load, clear, clearError };
}
