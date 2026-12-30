import React, { useRef, useState } from 'react';
import type { EssayImageItem } from '../types/grading';

interface ImageLoaderProps {
  images: EssayImageItem[];
  activeImageId: string | null;
  onAddImages: (files: File[]) => Promise<void>;
  onSelectImage: (id: string) => void;
  onRemoveImage: (id: string) => void;
}

export const ImageLoader: React.FC<ImageLoaderProps> = ({
  images,
  activeImageId,
  onAddImages,
  onSelectImage,
  onRemoveImage,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | File[]) => {
    setErrorMsg(null);
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setErrorMsg('請選擇 JPG、PNG 或 WebP 格式的作文圖片。');
      return;
    }
    try {
      await onAddImages(files);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '圖片讀取失敗，請重新選擇。');
    }
  };

  return (
    <section aria-label="步驟二：載入作文圖片" className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-redpen text-xs font-semibold text-white">
            2
          </span>
          <h2 className="text-sm font-semibold text-ink">載入作文圖片</h2>
        </div>
        {images.length > 0 && (
          <span className="tabular-nums text-xs text-muted">{images.length} 張</span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-md border border-dashed p-3 text-center transition-colors ${
          isDragging
            ? 'border-redpen bg-redpen-soft'
            : 'border-line bg-inset hover:border-muted'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              void handleFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <p className="text-xs text-ink">拖曳作文照片至此，或按 Ctrl/Cmd+V 直接貼上截圖</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-2 rounded-md border border-line bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-desk"
        >
          選擇圖片檔案
        </button>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-redpen">
          {errorMsg}
        </p>
      )}

      {images.length > 0 && (
        <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
          {images.map((img) => {
            const active = img.id === activeImageId;
            return (
              <li
                key={img.id}
                className={`flex items-center gap-2 rounded-md border p-1.5 ${
                  active
                    ? 'border-redpen bg-redpen-soft/60'
                    : 'border-line bg-sheet hover:bg-inset'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectImage(img.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-9 w-9 shrink-0 rounded border border-line object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-ink">{img.name}</p>
                    <p className="tabular-nums text-[11px] text-muted">
                      {img.width}×{img.height}
                      {img.result
                        ? ` · ${img.result.totalScore}/${img.result.maxTotalScore} 分`
                        : img.jobStatus
                          ? ` · ${img.jobMessage || '批改中'}`
                          : ' · 尚未批改'}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveImage(img.id)}
                  aria-label={`移除 ${img.name}`}
                  className="rounded px-1.5 py-1 text-xs text-muted hover:bg-sheet hover:text-redpen"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
