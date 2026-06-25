import { useState, useRef } from 'react';
import { useImageUploader } from './hooks/useImageUploader';
import { useEnhancer } from './hooks/useEnhancer';
import { DropZone } from './components/DropZone';
import { ImagePreview } from './components/ImagePreview';
import { FormatPicker } from './components/FormatPicker';
import { EnhancePanel } from './components/EnhancePanel';
import type { ExportFormat } from './types';

export default function App() {
  const { state: upload, load, clear } = useImageUploader();
  const { state: enhancer, enhance, cancel, reset: resetEnhancer } = useEnhancer();
  const [format, setFormat] = useState<ExportFormat>('jpg');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasResult = !!enhancer.result;

  function handleNewFile(file: File) {
    resetEnhancer();
    load(file);
  }

  function handleClear() {
    resetEnhancer();
    clear();
  }

  // Opens system file picker dialog
  function handleLoadAnother() {
    resetEnhancer();
    fileInputRef.current?.click();
  }

  return (
    <div className="app">
      {/* Hidden input for "Load another" button */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.bmp,.heic,image/jpeg,image/png,image/bmp,image/heic"
        style={{ display: 'none' }}
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) handleNewFile(file);
          e.target.value = '';
        }}
      />

      {/* ── Header ── */}
      <header className="header">
        <div className="header__inner">
          <div className="header__logo">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="8" fill="#7C3AED"/>
              <path d="M8 22 L14 12 L19 18 L22 14 L26 22 Z" fill="white" opacity="0.9"/>
              <circle cx="22" cy="11" r="2.5" fill="white" opacity="0.9"/>
            </svg>
            <span className="header__title">AI Image Enhancer</span>
          </div>
          <span className="header__badge">
            Загружено за сессию:&nbsp;<strong>{upload.sessionCount}</strong>
          </span>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="main">
        <div className="container">

          {upload.error && (
            <div className="alert alert--error" role="alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {upload.error}
            </div>
          )}

          {!upload.image ? (
            <DropZone onFile={handleNewFile} />
          ) : hasResult ? (
            /* ── Result state: full-width layout ── */
            <div className="workspace-result">
              {/* Top row: original preview (small) + format + actions */}
              <div className="workspace-result__top">
                <div className="workspace-result__preview">
                  <ImagePreview info={upload.image} />
                </div>
                <div className="workspace-result__controls">
                  <FormatPicker value={format} onChange={setFormat} />
                  <div className="action-row">
                    <button className="btn btn--ghost" type="button" onClick={handleLoadAnother}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="17 8 12 3 7 8"/>
                        <line x1="12" y1="3" x2="12" y2="15"/>
                      </svg>
                      Загрузить другое
                    </button>
                    <button className="btn btn--danger" type="button" onClick={handleClear}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                        <path d="M10 11v6M14 11v6"/>
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                      </svg>
                      Очистить
                    </button>
                  </div>
                </div>
              </div>

              {/* Full-width result comparison */}
              <EnhancePanel
                state={enhancer}
                format={format}
                imageInfo={upload.image}
                onEnhance={() => enhance(upload.image!)}
                onCancel={cancel}
                onReset={resetEnhancer}
              />
            </div>
          ) : (
            /* ── Normal state: two-column layout ── */
            <div className="workspace">
              <div className="workspace__left">
                <ImagePreview info={upload.image} />
              </div>

              <div className="workspace__right">
                <FormatPicker value={format} onChange={setFormat} />

                <EnhancePanel
                  state={enhancer}
                  format={format}
                  imageInfo={upload.image}
                  onEnhance={() => enhance(upload.image!)}
                  onCancel={cancel}
                  onReset={resetEnhancer}
                />

                <div className="action-row">
                  <button className="btn btn--ghost" type="button" onClick={handleLoadAnother}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="17 8 12 3 7 8"/>
                      <line x1="12" y1="3" x2="12" y2="15"/>
                    </svg>
                    Загрузить другое
                  </button>
                  <button className="btn btn--danger" type="button" onClick={handleClear}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6"/>
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                      <path d="M10 11v6M14 11v6"/>
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                    </svg>
                    Очистить
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="footer">
        <div className="container">
          <span>AI Image Enhancer · ML-модель активна</span>
        </div>
      </footer>
    </div>
  );
}
