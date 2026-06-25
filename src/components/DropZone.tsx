import { useRef, useState, useCallback } from 'react';
import type { DragEvent, ChangeEvent } from 'react';

interface Props {
  onFile: (file: File) => void;
}

export function DropZone({ onFile }: Props) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback((e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  }, [onFile]);

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
    e.target.value = '';
  }, [onFile]);

  return (
    <div
      className={`drop-zone${dragging ? ' drag-over' : ''}`}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
      aria-label="Область загрузки изображения"
    >
      <div className="drop-zone__icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
      </div>
      <p className="drop-zone__primary">Перетащите изображение сюда</p>
      <p className="drop-zone__secondary">или нажмите для выбора файла</p>
      <button className="btn btn--primary" type="button" onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}>
        Выбрать файл
      </button>
      <p className="drop-zone__formats">JPG · PNG · BMP · HEIC</p>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.bmp,.heic,image/jpeg,image/png,image/bmp,image/heic"
        onChange={handleChange}
        style={{ display: 'none' }}
      />
    </div>
  );
}
