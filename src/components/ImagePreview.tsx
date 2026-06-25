import { formatBytes, formatMegapixels } from '../utils/imageUtils';
import type { ImageInfo } from '../types';

interface Props {
  info: ImageInfo;
}

export function ImagePreview({ info }: Props) {
  const truncate = (s: string, n = 36) => s.length > n ? s.slice(0, n - 1) + '…' : s;

  return (
    <div className="preview">
      <div className="preview__img-wrap">
        <img src={info.previewUrl} alt={info.name} className="preview__img" />
      </div>
      <div className="preview__meta">
        <div className="meta-grid">
          <MetaItem label="Файл" value={truncate(info.name)} title={info.name} />
          <MetaItem label="Размер" value={formatBytes(info.size)} />
          <MetaItem label="Разрешение" value={`${info.width} × ${info.height}`} />
          <MetaItem label="Мегапиксели" value={formatMegapixels(info.width, info.height)} />
          <MetaItem label="Тип" value={info.mimeType} />
        </div>
      </div>
    </div>
  );
}

function MetaItem({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="meta-item">
      <span className="meta-item__label">{label}</span>
      <span className="meta-item__value" title={title}>{value}</span>
    </div>
  );
}
