import type {
  TaskProgress,
  EnhancementResult,
  WorkerInMessage,
  WorkerOutMessage,
  ImageInfo,
} from '../types';

let instance: ImageEnhancerAPI | null = null;

export function getEnhancerAPI(): ImageEnhancerAPI {
  if (!instance) instance = new ImageEnhancerAPI();
  return instance;
}

export class ImageEnhancerAPI extends EventTarget {
  private worker: Worker;
  private tasks   = new Map<string, TaskProgress>();
  private results = new Map<string, EnhancementResult>();

  constructor() {
    super();
    this.worker = new Worker(
      new URL('../workers/enhancer.worker.ts', import.meta.url),
      { type: 'classic' }
    );
    this.worker.onmessage = this.handleWorkerMessage.bind(this);
    this.worker.onerror   = (e) => {
      console.error('[EnhancerAPI] Worker error:', e);
    };
  }

  async enqueue(info: ImageInfo): Promise<string> {
    const taskId = crypto.randomUUID();

    // Set taskId in state FIRST, then read image data
    // so the progress subscription is already filtering on this taskId
    const initial: TaskProgress = {
      taskId,
      status: 'queued',
      progress: 0,
      message: 'Подготовка изображения…',
    };
    this.tasks.set(taskId, initial);
    this.emit(initial);

    let imageData: ImageData;
    try {
      imageData = await readImageData(info);
    } catch (err) {
      const errProgress: TaskProgress = {
        taskId,
        status: 'error',
        progress: 0,
        message: err instanceof Error ? err.message : 'Не удалось прочитать изображение',
      };
      this.tasks.set(taskId, errProgress);
      this.emit(errProgress);
      return taskId;
    }

    const msg: WorkerInMessage = { type: 'START', taskId, imageData };
    // Transfer the ArrayBuffer to avoid copying (faster for large images)
    this.worker.postMessage(msg, [imageData.data.buffer]);

    return taskId;
  }

  getStatus(taskId: string): TaskProgress | null {
    return this.tasks.get(taskId) ?? null;
  }

  cancel(taskId: string): boolean {
    if (!this.tasks.has(taskId)) return false;
    this.worker.postMessage({ type: 'CANCEL', taskId } as WorkerInMessage);
    return true;
  }

  getResult(taskId: string): EnhancementResult | null {
    return this.results.get(taskId) ?? null;
  }

  onProgress(handler: (p: TaskProgress) => void): () => void {
    const listener = (e: Event) => handler((e as CustomEvent<TaskProgress>).detail);
    this.addEventListener('task:progress', listener);
    return () => this.removeEventListener('task:progress', listener);
  }

  private handleWorkerMessage(e: MessageEvent<WorkerOutMessage>) {
    const msg = e.data;
    console.log('[EnhancerAPI] Worker message:', msg.type, msg);

    switch (msg.type) {
      case 'PROGRESS': {
        this.tasks.set(msg.payload.taskId, msg.payload);
        this.emit(msg.payload);
        break;
      }
      case 'DONE': {
        const { taskId, imageData, corrections, processingMs } = msg.payload;
        imageDataToUrl(imageData).then((resultUrl) => {
          const result: EnhancementResult = { taskId, resultUrl, corrections, processingMs };
          this.results.set(taskId, result);
          const done: TaskProgress = { taskId, status: 'done', progress: 100, message: 'Готово!' };
          this.tasks.set(taskId, done);
          this.emit(done);
        }).catch((err) => {
          console.error('[EnhancerAPI] imageDataToUrl error:', err);
          const errP: TaskProgress = { taskId, status: 'error', progress: 0, message: 'Ошибка конвертации результата' };
          this.tasks.set(taskId, errP);
          this.emit(errP);
        });
        break;
      }
      case 'ERROR': {
        const p: TaskProgress = { taskId: msg.payload.taskId, status: 'error', progress: 0, message: msg.payload.message };
        this.tasks.set(p.taskId, p);
        this.emit(p);
        break;
      }
      case 'CANCELLED': {
        const p: TaskProgress = { taskId: msg.payload.taskId, status: 'cancelled', progress: 0, message: 'Отменено' };
        this.tasks.set(p.taskId, p);
        this.emit(p);
        break;
      }
    }
  }

  private emit(p: TaskProgress) {
    this.dispatchEvent(new CustomEvent('task:progress', { detail: p }));
  }
}

// ── Image reading: regular Canvas (works everywhere, no OffscreenCanvas needed) ─

function readImageData(info: ImageInfo): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width  = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Не удалось создать canvas context')); return; }
        ctx.drawImage(img, 0, 0);
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => reject(new Error('Не удалось загрузить изображение для обработки'));
    img.src = info.previewUrl;
  });
}

function imageDataToUrl(imageData: ImageData): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width  = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('canvas context error')); return; }
      ctx.putImageData(imageData, 0, 0);
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('toBlob failed')); return; }
        resolve(URL.createObjectURL(blob));
      }, 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}
