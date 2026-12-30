import React, { useRef, useState } from 'react';
import {
  PROVIDER_META,
  type AiProvider,
  type BridgeStatus,
  type EssayImageItem,
} from '../types/grading';

interface AiBridgeBarProps {
  activeImage: EssayImageItem | null;
  bridgeStatus: BridgeStatus;
  autoSubmit: boolean;
  useCoordinateRuler: boolean;
  onToggleAutoSubmit: (next: boolean) => void;
  onToggleCoordinateRuler: (next: boolean) => void;
  onLaunchProvider: (provider: AiProvider) => Promise<void>;
  onCopyPrompt: () => Promise<void>;
  onManualImportJson: (rawText: string) => void;
  onOpenExtensionGuide: () => void;
}

const PROVIDERS: AiProvider[] = ['gemini', 'chatgpt', 'claude'];

export const AiBridgeBar: React.FC<AiBridgeBarProps> = ({
  activeImage,
  bridgeStatus,
  autoSubmit,
  useCoordinateRuler,
  onToggleAutoSubmit,
  onToggleCoordinateRuler,
  onLaunchProvider,
  onCopyPrompt,
  onManualImportJson,
  onOpenExtensionGuide,
}) => {
  const [busyProvider, setBusyProvider] = useState<AiProvider | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showManualBox, setShowManualBox] = useState(false);
  const [manualText, setManualText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const manualBoxRef = useRef<HTMLDivElement | null>(null);

  const handleLaunch = async (provider: AiProvider) => {
    if (!activeImage) return;
    setErrorMsg(null);
    setBusyProvider(provider);
    try {
      await onLaunchProvider(provider);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '開啟瀏覽器失敗');
    } finally {
      setBusyProvider(null);
    }
  };

  const handleCopy = async () => {
    setErrorMsg(null);
    try {
      await onCopyPrompt();
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '複製 Prompt 失敗');
    }
  };

  const handleManualSubmit = () => {
    setErrorMsg(null);
    try {
      onManualImportJson(manualText);
      setManualText('');
      setShowManualBox(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'JSON 解析失敗');
    }
  };

  return (
    <section aria-label="步驟三：開啟網頁 AI 批改" className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-redpen text-xs font-semibold text-white">
            3
          </span>
          <h2 className="text-sm font-semibold text-ink">送出至網頁 AI 批改</h2>
        </div>
        <button
          type="button"
          onClick={onOpenExtensionGuide}
          className="text-xs text-muted underline decoration-line underline-offset-2 hover:text-ink"
        >
          {bridgeStatus.extensionConnected ? '擴充功能已連線' : '安裝瀏覽器擴充'}
        </button>
      </div>

      {/* Extension connection hint */}
      {!bridgeStatus.extensionConnected && (
        <div className="rounded-md border border-line bg-inset px-2.5 py-2 text-xs text-muted">
          請先在您原本常用的瀏覽器載入一次擴充功能（點上方「安裝瀏覽器擴充」查看步驟），之後點選下方任一 AI 即可自動貼圖與回傳標記。
        </div>
      )}

      {/* Provider launch buttons */}
      <div className="grid grid-cols-3 gap-1.5">
        {PROVIDERS.map((provider) => {
          const meta = PROVIDER_META[provider];
          const isBusy = busyProvider === provider;
          return (
            <button
              key={provider}
              type="button"
              disabled={!activeImage || busyProvider !== null}
              onClick={() => void handleLaunch(provider)}
              className="flex flex-col items-center justify-center rounded-md border border-line bg-sheet px-2 py-2 text-center transition-colors hover:border-redpen hover:bg-redpen-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="text-xs font-semibold text-ink">
                {isBusy ? '開啟中...' : meta.name}
              </span>
              <span className="mt-0.5 text-[10px] text-muted">{meta.shortHint}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={useCoordinateRuler}
            onChange={(e) => onToggleCoordinateRuler(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-line accent-redpen"
          />
          <span>送圖附加 0–1000 參考刻度（大幅減少長圖偏移）</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={autoSubmit}
            onChange={(e) => onToggleAutoSubmit(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-line accent-redpen"
          />
          <span>貼上圖片與評分標準後自動按送出</span>
        </label>
      </div>

      {/* Active job status */}
      {activeImage?.jobStatus && (
        <div
          role="status"
          className="rounded-md border border-line bg-sheet px-2.5 py-2 text-xs text-ink"
        >
          <span className="font-semibold">批改狀態：</span>
          <span>{activeImage.jobMessage || activeImage.jobStatus}</span>
        </div>
      )}

      {/* Manual fallback controls */}
      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex-1 rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-inset"
        >
          {copiedPrompt ? '已複製 Prompt' : '複製批改 Prompt'}
        </button>
        <button
          type="button"
          disabled={!activeImage}
          onClick={() => {
            setShowManualBox((v) => {
              const next = !v;
              if (next) {
                window.setTimeout(() => {
                  manualBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }, 40);
              }
              return next;
            });
          }}
          className="flex-1 rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-inset disabled:cursor-not-allowed disabled:opacity-50"
        >
          {showManualBox ? '收合手動貼回' : '手動貼回 JSON'}
        </button>
      </div>

      {showManualBox && (
        <div ref={manualBoxRef} className="space-y-2 rounded-md border border-line bg-inset p-2.5">
          <label htmlFor="manual-json-input" className="block text-xs font-medium text-ink">
            貼上 ChatGPT / Claude / Gemini 的回覆內容
          </label>
          <textarea
            id="manual-json-input"
            rows={5}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="可直接整段貼上 AI 回覆，系統會自動擷取其中的 JSON 與座標。"
            className="w-full rounded border border-line bg-sheet p-2 text-xs text-ink placeholder:text-muted/60"
          />
          <button
            type="button"
            disabled={!manualText.trim()}
            onClick={handleManualSubmit}
            className="w-full rounded-md bg-redpen px-3 py-1.5 text-xs font-semibold text-white hover:bg-redpen-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            解析並繪製標記
          </button>
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs text-redpen">
          {errorMsg}
        </p>
      )}
    </section>
  );
};
