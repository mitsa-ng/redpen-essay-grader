import React, { useEffect, useState } from 'react';
import type { BridgeStatus } from '../types/grading';
import { getExtensionFolderPath, openExtensionFolder } from '../services/bridgeClient';

interface ExtensionGuideModalProps {
  open: boolean;
  bridgeStatus: BridgeStatus;
  onClose: () => void;
}

export const ExtensionGuideModal: React.FC<ExtensionGuideModalProps> = ({
  open,
  bridgeStatus,
  onClose,
}) => {
  const [folderPath, setFolderPath] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    void getExtensionFolderPath().then(setFolderPath);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleOpenFolder = async () => {
    setFeedback(null);
    try {
      const opened = await openExtensionFolder();
      setFolderPath(opened);
      setFeedback('已在檔案總管開啟擴充功能資料夾。');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '無法開啟資料夾');
    }
  };

  const handleCopyPath = async () => {
    if (!folderPath) return;
    try {
      await navigator.clipboard.writeText(folderPath);
      setFeedback('已複製資料夾路徑，可在瀏覽器選檔視窗直接貼上定位。');
    } catch {
      setFeedback('無法寫入剪貼簿，請手動複製下方路徑。');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-lg border border-line bg-sheet p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ext-guide-title" className="text-base font-semibold text-ink">
              安裝瀏覽器橋接擴充功能（只需設定一次）
            </h2>
            <p className="mt-1 text-xs text-muted">
              安裝在您平常已登入 ChatGPT、Claude、Gemini 的 Chrome / Edge / Brave 瀏覽器裡，不佔額外記憶體、也不會多開第二個瀏覽器。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="rounded px-2 py-1 text-sm text-muted hover:bg-inset hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="mt-4 rounded-md border border-line bg-inset p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-ink">本機橋接伺服器 (127.0.0.1:{bridgeStatus.port})</span>
            <span className={bridgeStatus.running ? 'font-semibold text-ann-praise' : 'text-redpen'}>
              {bridgeStatus.running ? '運作中' : '未啟動'}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="font-medium text-ink">瀏覽器擴充功能連線</span>
            <span
              className={
                bridgeStatus.extensionConnected ? 'font-semibold text-ann-praise' : 'text-muted'
              }
            >
              {bridgeStatus.extensionConnected
                ? `已連線 (v${bridgeStatus.extensionVersion || '0.1.0'})`
                : '尚未偵測到連線'}
            </span>
          </div>
        </div>

        <ol className="mt-4 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-ink">
          <li>
            在您原本常用的瀏覽器網址列輸入 <code className="rounded bg-inset px-1 py-0.5">chrome://extensions</code>（Edge 請輸入{' '}
            <code className="rounded bg-inset px-1 py-0.5">edge://extensions</code>）。
          </li>
          <li>開啟右上角的「開發人員模式」。</li>
          <li>
            點擊左上角「載入未封裝項目」，選擇「文件 (Documents)」底下的{' '}
            <code className="rounded bg-inset px-1 py-0.5">紅筆作文批改站-擴充功能</code> 資料夾。
          </li>
          <li>載入完成後，上方狀態會在幾秒內變為「已連線」，之後每次批改都會直接開啟您原本的瀏覽器。</li>
        </ol>

        {folderPath && (
          <div className="mt-3 rounded border border-line bg-inset px-2.5 py-2 text-[11px] text-muted">
            <span className="font-medium text-ink">擴充功能路徑：</span>
            <span className="break-all">{folderPath}</span>
          </div>
        )}

        {feedback && (
          <p role="status" className="mt-2 text-xs text-ink">
            {feedback}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            className="rounded-md border border-line bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-inset"
          >
            開啟擴充功能資料夾
          </button>
          {folderPath && (
            <button
              type="button"
              onClick={() => void handleCopyPath()}
              className="rounded-md border border-line bg-sheet px-3 py-1.5 text-xs font-medium text-ink hover:bg-inset"
            >
              複製路徑
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-redpen px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-redpen-hover"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
