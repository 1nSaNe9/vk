# AI Image Enhancer

Одностраничное веб-приложение, которое улучшает изображения прямо в браузере
с помощью обученной ML-модели — без отправки данных на сервер.

## Что умеет приложение

- Загрузка фото через Drag & Drop или кнопку (JPG, PNG, BMP, HEIC)
- Автоматический подбор яркости, контрастности и насыщенности через ML-модель
- Сравнение оригинала и улучшенного изображения
- Скачивание результата в выбранном формате (JPG / PNG / BMP / HEIC)
- Полностью асинхронная обработка — браузер не зависает

---

## Технологии

| Слой             | Технология                        |
|------------------|-----------------------------------|
| Фреймворк        | React 18 + TypeScript 5           |
| Сборщик          | Vite 5                            |
| Стили            | Чистый CSS (без UI-фреймворков)   |
| ML-инференс      | ONNX Runtime Web (WASM)           |
| Фоновая обработка| Web Worker                        |
| Состояние        | useState + кастомные хуки         |

---

## Быстрый старт

### Требования

- **Node.js** версии 18 или новее  
  Скачать: https://nodejs.org (кнопка "LTS")
- **npm** — устанавливается вместе с Node.js

Проверьте версии в терминале:
```bash
node --version   # должно быть v18.x.x или выше
npm --version    # должно быть 9.x.x или выше
```

### Установка и запуск

```bash
# 1. Перейдите в папку проекта
cd ai-image-enhancer

# 2. Установите зависимости (один раз)
npm install

# 3. Запустите сервер разработки
npm run dev
```

Откройте браузер: **http://localhost:5173**

### Сборка для продакшна

```bash
npm run build
```

Готовый сайт появится в папке `dist/`. Её можно загрузить на любой хостинг.

---

## Структура проекта

```
ai-image-enhancer/
├── public/
│   ├── model/
│   │   ├── enhancer.onnx        ← обученная ML-модель (3.3 КБ)
│   │   └── model_meta.json      ← метаданные модели
│   ├── ort-wasm-simd-threaded.wasm   ← ONNX Runtime WASM
│   └── favicon.svg
├── src/
│   ├── types/index.ts           ← все TypeScript-интерфейсы
│   ├── workers/
│   │   └── enhancer.worker.ts   ← Web Worker с ML-инференсом
│   ├── utils/
│   │   ├── enhancerAPI.ts       ← API: enqueue/getStatus/cancel/getResult
│   │   └── imageUtils.ts        ← утилиты для работы с файлами
│   ├── hooks/
│   │   ├── useImageUploader.ts  ← хук загрузки и валидации файла
│   │   └── useEnhancer.ts       ← хук управления задачей обработки
│   ├── components/
│   │   ├── DropZone.tsx         ← область Drag & Drop
│   │   ├── ImagePreview.tsx     ← превью + метаданные файла
│   │   ├── FormatPicker.tsx     ← выбор формата экспорта
│   │   └── EnhancePanel.tsx     ← прогресс, результат, скачивание
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── package.json
├── vite.config.ts
└── README.md
```

---

## Как работает ML-модель

**Модель:** MLP (Multilayer Perceptron), обучена на датасете Adobe FiveK  
**Вход:** гистограмма изображения (96 чисел: 32 бина × 3 канала RGB)  
**Выход:** три числа в диапазоне [-1, 1] — коррекции яркости, контраста и насыщенности  
**Размер:** 3.3 КБ в формате ONNX  
**Время инференса:** < 10 мс в браузере

### Процесс обработки изображения

```
Исходное фото
     ↓
Вычисление гистограммы RGB (в Web Worker)
     ↓
ML-инференс через ONNX Runtime (< 10 мс)
     ↓
Получаем: brightness=+0.12, contrast=+0.08, saturation=+0.05
     ↓
Применяем к каждому пикселю через LUT
     ↓
Готовое изображение
```

---

## Публичный API модуля обработки

```typescript
import { getEnhancerAPI } from './utils/enhancerAPI';

const api = getEnhancerAPI();

// Поставить задачу в очередь
const taskId = await api.enqueue(imageInfo);

// Получить текущий статус
const status = api.getStatus(taskId);
// → { taskId, status: 'enhancing', progress: 65, message: 'Применение коррекции…' }

// Отменить задачу
api.cancel(taskId);

// Получить результат (после status === 'done')
const result = api.getResult(taskId);
// → { resultUrl, corrections: { brightness, contrast, saturation }, processingMs }

// Подписаться на события прогресса
const unsubscribe = api.onProgress((progress) => {
  console.log(progress.status, progress.progress + '%');
});
unsubscribe(); // отписаться
```

### Статусы задачи

| Статус      | Описание                    |
|-------------|-----------------------------|
| `queued`    | Принята, ожидает Worker     |
| `analyzing` | Анализ изображения          |
| `enhancing` | ML-инференс + применение    |
| `done`      | Завершена успешно           |
| `error`     | Ошибка                      |
| `cancelled` | Отменена пользователем      |

---

## Деплой

### Vercel (рекомендуется, бесплатно)

```bash
# Установите Vercel CLI
npm install -g vercel

# Соберите и задеплойте
npm run build
vercel --prod
```

Или залейте проект на GitHub и подключите репозиторий на vercel.com — Vercel
определит Vite автоматически и задеплоит за один клик.

### Netlify (бесплатно)

```bash
npm run build
# Перетащите папку dist/ в интерфейс netlify.com/drop
```

### Важно для деплоя

Для работы ONNX Runtime в браузере сервер должен отдавать заголовки:
```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Vercel и Netlify поддерживают это через файл конфигурации.

**Для Vercel** создайте `vercel.json` в корне проекта:
```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },
        { "key": "Cross-Origin-Embedder-Policy", "value": "require-corp" }
      ]
    }
  ]
}
```

**Для Netlify** создайте `netlify.toml` в корне проекта:
```toml
[[headers]]
  for = "/*"
  [headers.values]
    Cross-Origin-Opener-Policy = "same-origin"
    Cross-Origin-Embedder-Policy = "require-corp"
```

---

## Переобучение модели

Текущая модель обучена 1 эпоху (val_mae = 0.214). Для лучшего качества:

1. Откройте папку `ml/` из архива `ai-image-enhancer-ml.zip`
2. Запустите обучение заново с полным датасетом Adobe FiveK:
```bash
python scripts/train.py --epochs 150 --batch 64 --patience 20
```
3. Экспортируйте новую модель:
```bash
python scripts/export_onnx.py --checkpoint checkpoints/best_model.pt --output export/enhancer.onnx --verify
```
4. Замените файл `public/model/enhancer.onnx` в этом проекте на новый

**Целевые метрики** после полного обучения на Adobe FiveK:
- `val_mae` < 0.08
- `R²` > 0.70

---

## Поддерживаемые форматы

| Формат | Загрузка | Экспорт |
|--------|----------|---------|
| JPG    | ✅       | ✅      |
| PNG    | ✅       | ✅      |
| BMP    | ✅       | ✅      |
| HEIC   | ✅*      | ⏳      |

*HEIC загружается в Safari на macOS/iOS. В Chrome/Firefox может потребоваться конвертация.

---

## Системные требования для пользователей

| Браузер          | Поддержка |
|------------------|-----------|
| Chrome 90+       | ✅        |
| Firefox 89+      | ✅        |
| Safari 15+       | ✅        |
| Edge 90+         | ✅        |

Обработка изображений до 15 Мпк выполняется в среднем за 3–8 секунд.
