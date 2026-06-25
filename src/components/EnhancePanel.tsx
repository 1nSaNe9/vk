import type { EnhancerState } from '../hooks/useEnhancer';
import type { ExportFormat, ImageInfo } from '../types';
import { downloadResult } from '../utils/imageUtils';

interface Props {
  state: EnhancerState;
  format: ExportFormat;
  imageInfo: ImageInfo;
  onEnhance: () => void;
  onCancel: () => void;
  onReset: () => void;
}

export function EnhancePanel({ state, format, imageInfo, onEnhance, onCancel, onReset }: Props) {
  const { progress, result } = state;
  const isRunning = progress && !['done', 'error', 'cancelled'].includes(progress.status);

  return (
    <div className="enhance-panel">
      {/* ── Idle ── */}
      {!isRunning && !result && (
        <button className="btn btn--enhance" type="button" onClick={onEnhance}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
          Улучшить изображение
        </button>
      )}

      {/* ── Progress ── */}
      {isRunning && (
        <div className="progress-block">
          <div className="progress-bar">
            <div className="progress-bar__fill" style={{ width: `${progress!.progress}%` }} />
          </div>
          <div className="progress-block__row">
            <span className="progress-block__msg">{progress!.message}</span>
            <span className="progress-block__pct">{progress!.progress}%</span>
          </div>
          <button className="btn btn--ghost" type="button" onClick={onCancel}>Отменить</button>
        </div>
      )}

      {/* ── Error ── */}
      {progress?.status === 'error' && (
        <div className="alert alert--error">
          <span>Ошибка: {progress.message}</span>
          <button className="btn btn--ghost" type="button" onClick={onReset}>Сбросить</button>
        </div>
      )}

      {/* ── Result: full-width comparison ── */}
      {result && (
        <div className="result-full">
          {/* Large side-by-side images */}
          <div className="result-full__images">
            <div className="result-full__img-wrap">
              <img src={imageInfo.previewUrl} alt="Оригинал" />
              <span className="result-full__badge">Оригинал</span>
            </div>
            <div className="result-full__arrow">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </div>
            <div className="result-full__img-wrap">
              <img src={result.resultUrl} alt="Улучшено" />
              <span className="result-full__badge result-full__badge--done">Улучшено</span>
            </div>
          </div>

          {/* Corrections + time */}
          <div className="result-full__meta">
            <div className="result-full__pills">
              <CorrectionPill label="Яркость"      value={result.corrections.brightness} />
              <CorrectionPill label="Контраст"     value={result.corrections.contrast} />
              <CorrectionPill label="Насыщенность" value={result.corrections.saturation} />
            </div>
            <span className="result-full__time">{(result.processingMs / 1000).toFixed(2)} с</span>
          </div>

          {/* Actions */}
          <div className="result-full__actions">
            <button
              className="btn btn--enhance"
              type="button"
              onClick={() => downloadResult(result.resultUrl, imageInfo.name, format)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Скачать {format.toUpperCase()}
            </button>
            <button className="btn btn--ghost" type="button" onClick={onReset}>
              Обработать снова
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CorrectionPill({ label, value }: { label: string; value: number }) {
  const sign   = value > 0 ? '+' : '';
  const pct    = Math.round(value * 100);
  const active = pct !== 0;
  return (
    <span className={`correction-pill${active ? ' correction-pill--active' : ''}`}>
      {label}: {sign}{pct}%
    </span>
  );
}
