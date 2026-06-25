// ─── Task lifecycle ────────────────────────────────────────────────────────────

export type TaskStatus =
  | 'idle'
  | 'queued'
  | 'analyzing'
  | 'enhancing'
  | 'done'
  | 'error'
  | 'cancelled';

export interface TaskProgress {
  taskId: string;
  status: TaskStatus;
  /** 0–100 */
  progress: number;
  message: string;
}

// ─── Image info ────────────────────────────────────────────────────────────────

export interface ImageInfo {
  file: File;
  name: string;
  /** bytes */
  size: number;
  mimeType: string;
  width: number;
  height: number;
  /** object URL for preview */
  previewUrl: string;
}

// ─── Enhancement result ────────────────────────────────────────────────────────

export interface EnhancementResult {
  taskId: string;
  /** object URL of the processed image */
  resultUrl: string;
  /** Applied corrections (filled once ML model is integrated) */
  corrections: {
    brightness: number;
    contrast: number;
    saturation: number;
  };
  processingMs: number;
}

// ─── Export formats ────────────────────────────────────────────────────────────

export type ExportFormat = 'jpg' | 'png' | 'bmp' | 'heic';

export interface FormatOption {
  value: ExportFormat;
  label: string;
  mimeType: string;
  description: string;
}

// ─── Worker messages ───────────────────────────────────────────────────────────

export type WorkerInMessage =
  | { type: 'START'; taskId: string; imageData: ImageData }
  | { type: 'CANCEL'; taskId: string };

export type WorkerOutMessage =
  | { type: 'PROGRESS'; payload: TaskProgress }
  | { type: 'DONE'; payload: { taskId: string; imageData: ImageData; corrections: EnhancementResult['corrections']; processingMs: number } }
  | { type: 'ERROR'; payload: { taskId: string; message: string } }
  | { type: 'CANCELLED'; payload: { taskId: string } };
