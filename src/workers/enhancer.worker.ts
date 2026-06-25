// ─── Лог запуска Worker ──────────────────────────────────────────────────────
console.log('[Worker] ⚡ Worker загружен и запущен!');

// ─── Динамическая загрузка ONNX Runtime через import ──────────────────────

let ort: any = null;
let session: any = null;
let modelLoaded = false;

// Определяем базовый путь из конфигурации Vite
const basePath = (import.meta as any).env?.BASE_URL || '/';

// ─── Типы ────────────────────────────────────────────────────────────────────

type TaskId = string;

type TaskStatus = 'queued' | 'analyzing' | 'enhancing' | 'done' | 'error' | 'cancelled';

interface Task {
  id: TaskId;
  imageData: ImageData;
  status: TaskStatus;
  progress: number;
  message: string;
  result?: ImageData;
  error?: string;
}

// ─── Состояние ───────────────────────────────────────────────────────────────

let tasks = new Map<TaskId, Task>();
let isProcessing = false;

// ─── Загрузка ONNX Runtime ──────────────────────────────────────────────────

async function loadONNXRuntime() {
  console.log('[Worker] Загрузка ONNX Runtime...');
  try {
    // @ts-ignore
    ort = await import('onnxruntime-web');
    console.log('[Worker] ✅ ONNX Runtime загружен');
    return ort;
  } catch (error) {
    console.error('[Worker] ❌ Ошибка загрузки ONNX Runtime:', error);
    throw new Error('Не удалось загрузить ONNX Runtime');
  }
}

// ─── Загрузка модели ──────────────────────────────────────────────────────────

async function loadModel() {
  console.log('[Worker] loadModel() вызван');
  try {
    self.postMessage({
      type: 'progress',
      status: 'loading',
      progress: 0,
      message: 'Загрузка ML-модели...',
    });

    if (!ort) {
      await loadONNXRuntime();
    }

    if (!ort) {
      throw new Error('ONNX Runtime не загружен');
    }

    try {
      ort.env.wasm.wasmPaths = basePath;
      console.log('[Worker] WASM пути настроены:', basePath);
    } catch (error) {
      console.warn('[Worker] Не удалось настроить wasmPaths:', error);
    }

    const modelPath = `${basePath}model/enhancer.onnx`;
    console.log('[Worker] Загрузка модели:', modelPath);
    
    session = await ort.InferenceSession.create(modelPath, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'enable',
    });

    modelLoaded = true;
    console.log('[Worker] ✅ Модель загружена успешно');

    self.postMessage({
      type: 'progress',
      status: 'ready',
      progress: 10,
      message: 'ML-модель загружена',
    });
  } catch (error) {
    console.error('[Worker] ❌ Ошибка загрузки модели:', error);
    self.postMessage({
      type: 'error',
      error: `Не удалось загрузить ML-модель: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

// ─── Извлечение гистограммных признаков ──────────────────────────────────────

function extractHistogramFeatures(imageData: ImageData): Float32Array {
  const { data, width, height } = imageData;
  const bins = 32;
  const histR = new Float32Array(bins);
  const histG = new Float32Array(bins);
  const histB = new Float32Array(bins);

  const totalPixels = width * height;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const r = data[idx] / 255;
    const g = data[idx + 1] / 255;
    const b = data[idx + 2] / 255;

    const binR = Math.min(Math.floor(r * bins), bins - 1);
    const binG = Math.min(Math.floor(g * bins), bins - 1);
    const binB = Math.min(Math.floor(b * bins), bins - 1);

    histR[binR]++;
    histG[binG]++;
    histB[binB]++;
  }

  const sumR = histR.reduce((a, b) => a + b, 0);
  const sumG = histG.reduce((a, b) => a + b, 0);
  const sumB = histB.reduce((a, b) => a + b, 0);

  if (sumR > 0) histR.forEach((_, i) => histR[i] /= sumR);
  if (sumG > 0) histG.forEach((_, i) => histG[i] /= sumG);
  if (sumB > 0) histB.forEach((_, i) => histB[i] /= sumB);

  return new Float32Array([...histR, ...histG, ...histB]);
}

// ─── Применение коррекций к изображению ─────────────────────────────────────

function applyCorrections(
  imageData: ImageData,
  brightness: number,
  contrast: number,
  saturation: number
): ImageData {
  const { data, width, height } = imageData;
  const result = new ImageData(new Uint8ClampedArray(data), width, height);

  const brightFactor = brightness * 0.5;
  const contrastFactor = 1 + contrast * 0.5;
  const satFactor = 1 + saturation * 0.5;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;

    r += brightFactor;
    g += brightFactor;
    b += brightFactor;

    r = ((r - 0.5) * contrastFactor) + 0.5;
    g = ((g - 0.5) * contrastFactor) + 0.5;
    b = ((b - 0.5) * contrastFactor) + 0.5;

    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + satFactor * (r - gray);
    g = gray + satFactor * (g - gray);
    b = gray + satFactor * (b - gray);

    result.data[i] = Math.max(0, Math.min(255, Math.round(r * 255)));
    result.data[i + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
    result.data[i + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
    result.data[i + 3] = 255;
  }

  return result;
}

// ─── Основная функция обработки ──────────────────────────────────────────────

async function processTask(taskId: TaskId) {
  console.log('[Worker] processTask() вызван для:', taskId);
  const task = tasks.get(taskId);
  if (!task) {
    console.warn('[Worker] Задача не найдена:', taskId);
    return;
  }

  try {
    // Шаг 1: Анализ гистограммы
    task.status = 'analyzing';
    task.progress = 20;
    task.message = 'Анализ изображения...';
    console.log('[Worker] Анализ изображения...');
    self.postMessage({
      type: 'progress',
      taskId,
      status: task.status,
      progress: task.progress,
      message: task.message,
    });

    const features = extractHistogramFeatures(task.imageData);
    console.log('[Worker] Гистограмма извлечена, размер:', features.length);

    // ✅ Проверка отмены — используем как any для обхода строгой проверки
    if ((task as any).status === 'cancelled') {
      console.log('[Worker] Задача отменена (шаг 1)');
      self.postMessage({ type: 'cancelled', taskId });
      return;
    }

    // Шаг 2: ML-инференс
    task.status = 'enhancing';
    task.progress = 50;
    task.message = 'Применение AI-модели...';
    console.log('[Worker] Запуск ML-инференса...');
    self.postMessage({
      type: 'progress',
      taskId,
      status: task.status,
      progress: task.progress,
      message: task.message,
    });

    if (!modelLoaded || !session) {
      console.log('[Worker] Модель не загружена, загрузка...');
      await loadModel();
      if (!session) {
        console.error('[Worker] Модель не загружена после вызова loadModel()');
        throw new Error('Модель не загружена');
      }
    }

    console.log('[Worker] Создание тензора...');
    const tensor = new ort.Tensor('float32', features, [1, 96]);
    console.log('[Worker] Запуск session.run()...');
    const results = await session.run({
      'histogram_features': tensor,
    });

    const corrections = results['corrections'].data as Float32Array;
    const brightness = corrections[0];
    const contrast = corrections[1];
    const saturation = corrections[2];
    console.log('[Worker] Результаты:', { brightness, contrast, saturation });

    // ✅ Проверка отмены — используем как any для обхода строгой проверки
    if ((task as any).status === 'cancelled') {
      console.log('[Worker] Задача отменена (шаг 2)');
      self.postMessage({ type: 'cancelled', taskId });
      return;
    }

    // Шаг 3: Применение коррекций
    task.status = 'enhancing';
    task.progress = 80;
    task.message = 'Применение коррекций к изображению...';
    console.log('[Worker] Применение коррекций...');
    self.postMessage({
      type: 'progress',
      taskId,
      status: task.status,
      progress: task.progress,
      message: task.message,
    });

    const resultImageData = applyCorrections(
      task.imageData,
      brightness,
      contrast,
      saturation
    );

    task.status = 'done';
    task.progress = 100;
    task.message = 'Обработка завершена!';
    task.result = resultImageData;

    console.log('[Worker] ✅ Обработка завершена для:', taskId);
    self.postMessage({
      type: 'complete',
      taskId,
      status: task.status,
      progress: task.progress,
      message: task.message,
      result: resultImageData,
      corrections: { brightness, contrast, saturation },
    });

    setTimeout(() => tasks.delete(taskId), 5000);

  } catch (error) {
    console.error('[Worker] ❌ Ошибка обработки:', error);
    task.status = 'error';
    task.error = String(error);
    self.postMessage({
      type: 'error',
      taskId,
      error: String(error),
    });
  }
}

// ─── Обработка входящих сообщений ────────────────────────────────────────────

self.onmessage = async (event: MessageEvent) => {
  console.log('[Worker] Получено сообщение:', event.data);
  const { type, taskId, imageData } = event.data;

  if (type === 'enqueue') {
    console.log('[Worker] enqueue для задачи:', taskId);
    
    const restoredImageData = new ImageData(
      new Uint8ClampedArray(imageData.data),
      imageData.width,
      imageData.height
    );
    
    tasks.set(taskId, {
      id: taskId,
      imageData: restoredImageData,
      status: 'queued',
      progress: 0,
      message: 'Ожидание в очереди...',
    });

    if (!isProcessing) {
      isProcessing = true;
      console.log('[Worker] Начало обработки задачи:', taskId);
      await processTask(taskId);
      isProcessing = false;
      console.log('[Worker] Обработка завершена, isProcessing=false');
    } else {
      console.log('[Worker] Уже обрабатывается другая задача, ожидание...');
    }
  }

  if (type === 'cancel') {
    console.log('[Worker] Отмена задачи:', taskId);
    const task = tasks.get(taskId);
    if (task) {
      task.status = 'cancelled';
      task.message = 'Отменено пользователем';
    }
  }
};

self.onerror = (error) => {
  console.error('[Worker] Глобальная ошибка в Worker:', error);
};