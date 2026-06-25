import { FORMAT_OPTIONS } from '../utils/imageUtils';
import type { ExportFormat } from '../types';

interface Props {
  value: ExportFormat;
  onChange: (f: ExportFormat) => void;
}

export function FormatPicker({ value, onChange }: Props) {
  return (
    <div className="format-picker">
      <p className="format-picker__label">Сохранить как</p>
      <div className="format-picker__chips" role="group" aria-label="Выбор формата">
        {FORMAT_OPTIONS.map(opt => (
          <button
            key={opt.value}
            type="button"
            className={`chip${value === opt.value ? ' chip--active' : ''}`}
            onClick={() => onChange(opt.value)}
            aria-pressed={value === opt.value}
            title={opt.description}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <p className="format-picker__hint">
        {FORMAT_OPTIONS.find(o => o.value === value)?.description}
      </p>
    </div>
  );
}
