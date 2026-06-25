/**
 * Image Enhancement Worker — ONNX Runtime Web 1.14.0
 * Uses importScripts (classic worker) + matching WASM from same version
 */

import type { WorkerInMessage, WorkerOutMessage, TaskProgress } from '../types';

// Load ORT 1.14.0 UMD bundle — defines globalThis.ort
importScripts('/ort.min.js');

declare const ort: {
  env: {
    wasm: {
      numThreads: number;
      simd: boolean;
      wasmPaths: string;
    };
  };
  Tensor: new (type: string, data: Float32Array, dims: number[]) => unknown;
  InferenceSession: {
    create(path: string, opts?: object): Promise<{
      run(feeds: Record<string, unknown>): Promise<Record<string, { data: Float32Array }>>;
    }>;
  };
};

// Single-thread, SIMD off (more compatible), WASM files served from root
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd       = false;
ort.env.wasm.wasmPaths  = '/';

// ── Session singleton ─────────────────────────────────────────────────────────
let sessionPromise: ReturnType<typeof ort.InferenceSession.create> | null = null;

function getSession() {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create('/model/enhancer.onnx', {
      executionProviders: ['wasm'],
    });
  }
  return sessionPromise;
}

// ── Active tasks ──────────────────────────────────────────────────────────────
const activeTasks = new Set<string>();

self.onmessage = async (e: MessageEvent<WorkerInMessage>) => {
  const msg = e.data;
  if (msg.type === 'CANCEL') {
    activeTasks.delete(msg.taskId);
    postMsg({ type: 'CANCELLED', payload: { taskId: msg.taskId } });
    return;
  }
  if (msg.type === 'START') {
    activeTasks.add(msg.taskId);
    await processImage(msg.taskId, msg.imageData);
  }
};

function postMsg(msg: WorkerOutMessage) {
  (self as unknown as Worker).postMessage(msg);
}

function report(taskId: string, status: TaskProgress['status'], progress: number, message: string) {
  postMsg({ type: 'PROGRESS', payload: { taskId, status, progress, message } });
}

// ── Main pipeline ─────────────────────────────────────────────────────────────

async function processImage(taskId: string, imageData: ImageData) {
  const t0 = performance.now();
  try {
    report(taskId, 'analyzing', 5, 'Загрузка ML-модели…');
    const session = await getSession();

    if (!activeTasks.has(taskId)) return;
    report(taskId, 'analyzing', 25, 'Анализ изображения…');
    await tick();

    const features = computeHistogramFeatures(imageData);

    if (!activeTasks.has(taskId)) return;
    report(taskId, 'enhancing', 45, 'Подбор параметров (ML-модель)…');
    await tick();

    const inputTensor = new ort.Tensor('float32', features, [1, 96]);
    const results     = await session.run({ histogram_features: inputTensor });
    const output      = results['corrections'].data as Float32Array;

    const corrections = {
      brightness: clamp(output[0], -1, 1),
      contrast:   clamp(output[1], -1, 1),
      saturation: clamp(output[2], -1, 1),
    };

    if (!activeTasks.has(taskId)) return;
    report(taskId, 'enhancing', 65, 'Применение коррекции…');
    await tick();

    const result = applyCorrections(imageData, corrections);
    report(taskId, 'enhancing', 90, 'Финальная обработка…');
    await tick();

    if (!activeTasks.has(taskId)) return;
    report(taskId, 'done', 100, 'Готово!');
    activeTasks.delete(taskId);

    postMsg({
      type: 'DONE',
      payload: { taskId, imageData: result, corrections, processingMs: Math.round(performance.now() - t0) },
    });
  } catch (err) {
    activeTasks.delete(taskId);
    postMsg({
      type: 'ERROR',
      payload: { taskId, message: err instanceof Error ? err.message : 'Ошибка ML-модели' },
    });
  }
}

// ── Feature extraction ────────────────────────────────────────────────────────

function computeHistogramFeatures(imageData: ImageData): Float32Array {
  const BINS  = 32;
  const total = imageData.width * imageData.height;
  const { data } = imageData;
  const histR = new Float32Array(BINS);
  const histG = new Float32Array(BINS);
  const histB = new Float32Array(BINS);
  for (let i = 0; i < data.length; i += 4) {
    histR[Math.min(BINS - 1, Math.floor(data[i]     / 256 * BINS))]++;
    histG[Math.min(BINS - 1, Math.floor(data[i + 1] / 256 * BINS))]++;
    histB[Math.min(BINS - 1, Math.floor(data[i + 2] / 256 * BINS))]++;
  }
  const features = new Float32Array(96);
  for (let j = 0; j < BINS; j++) {
    features[j]            = histR[j] / total;
    features[BINS + j]     = histG[j] / total;
    features[BINS * 2 + j] = histB[j] / total;
  }
  return features;
}

// ── Pixel correction ──────────────────────────────────────────────────────────

function applyCorrections(
  src: ImageData,
  { brightness, contrast, saturation }: { brightness: number; contrast: number; saturation: number }
): ImageData {
  const dst  = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
  const { data } = dst;
  const lut     = new Uint8ClampedArray(256);
  const bShift  = brightness * 255;
  const cFactor = contrast > 0 ? 1 + contrast * 2 : 1 + contrast;
  for (let i = 0; i < 256; i++) {
    lut[i] = clamp255((i + bShift - 128) * cFactor + 128);
  }
  for (let i = 0; i < data.length; i += 4) {
    let r = lut[data[i]];
    let g = lut[data[i + 1]];
    let b = lut[data[i + 2]];
    if (saturation !== 0) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const f    = 1 + saturation;
      r = clamp255(gray + (r - gray) * f);
      g = clamp255(gray + (g - gray) * f);
      b = clamp255(gray + (b - gray) * f);
    }
    data[i]     = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  return dst;
}

function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)); }
function clamp255(v: number): number { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }
function tick() { return new Promise<void>(r => setTimeout(r, 0)); }
