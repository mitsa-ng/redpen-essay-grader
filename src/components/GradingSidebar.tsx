import React, { useState } from 'react';
import {
  ANNOTATION_META,
  type AnnotationType,
  type EssayAnnotation,
  type GradingResult,
} from '../types/grading';

interface GradingSidebarProps {
  hasImage: boolean;
  result: GradingResult | null;
  selectedAnnotationId: string | null;
  visibleTypes: Record<AnnotationType, boolean>;
  exportingPng: boolean;
  onToggleType: (type: AnnotationType) => void;
  onSelectAnnotation: (id: string | null) => void;
  onUpdateScore: (criterionId: string, score: number) => void;
  onUpdateOverallFeedback: (text: string) => void;
  onUpdateAnnotation: (id: string, patch: Partial<EssayAnnotation>) => void;
  onDeleteAnnotation: (id: string) => void;
  onManualImportJson: (rawText: string) => void;
  onExportPng: () => Promise<void>;
  onPrintPdf: () => void;
}

const ALL_TYPES: AnnotationType[] = ['spelling', 'grammar', 'semantic', 'praise'];

export const GradingSidebar: React.FC<GradingSidebarProps> = ({
  hasImage,
  result,
  selectedAnnotationId,
  visibleTypes,
  exportingPng,
  onToggleType,
  onSelectAnnotation,
  onUpdateScore,
  onUpdateOverallFeedback,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onManualImportJson,
  onExportPng,
  onPrintPdf,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [manualJson, setManualJson] = useState<string>('');
  const [showReimport, setShowReimport] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);

  const handleImportSubmit = () => {
    setImportError(null);
    try {
      onManualImportJson(manualJson);
      setManualJson('');
      setShowReimport(false);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'JSON 格式解析失敗');
    }
  };

  if (!result) {
    return (
      <aside aria-label="批改結果與評分表" className="flex h-full flex-col overflow-y-auto bg-sheet p-4">
        <h2 className="text-sm font-semibold text-ink">批改結果與評分表</h2>
        <p className="mt-2 rounded-md border border-line bg-inset p-3 text-xs leading-relaxed text-muted">
          尚未取得批改結果。點選左側步驟 3 的 Gemini / ChatGPT / Claude 會自動回傳結果；您也可以直接在下方貼上 AI 回覆的 JSON 內容。
        </p>

        <div className="mt-4 space-y-2 rounded-md border border-line bg-inset p-3">
          <label htmlFor="sidebar-manual-json" className="block text-xs font-semibold text-ink">
            手動貼入 AI 回覆 JSON
          </label>
          <textarea
            id="sidebar-manual-json"
            rows={8}
            disabled={!hasImage}
            value={manualJson}
            onChange={(e) => setManualJson(e.target.value)}
            placeholder={
              hasImage
                ? '請直接貼上 ChatGPT / Claude / Gemini 的回覆全文（含 ```json ... ``` 或純 JSON 皆可）...'
                : '請先在左側步驟 2 載入作文圖片後，即可貼入 AI 回覆 JSON。'
            }
            className="w-full resize-y rounded border border-line bg-sheet p-2 text-xs text-ink placeholder:text-muted/60 disabled:opacity-60"
          />
          {importError && (
            <p role="alert" className="text-xs text-redpen">
              {importError}
            </p>
          )}
          <button
            type="button"
            disabled={!hasImage || !manualJson.trim()}
            onClick={handleImportSubmit}
            className="w-full rounded-md bg-redpen px-3 py-2 text-xs font-semibold text-white hover:bg-redpen-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            解析 JSON 並繪製座標標記
          </button>
        </div>
      </aside>
    );
  }

  const counts: Record<AnnotationType, number> = {
    spelling: 0,
    grammar: 0,
    semantic: 0,
    praise: 0,
  };
  for (const ann of result.annotations) {
    counts[ann.type] += 1;
  }

  return (
    <aside aria-label="批改結果與評分表" className="flex h-full flex-col bg-sheet">
      {/* Header & export actions */}
      <div className="border-b border-line p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">評分總表</h2>
          <div className="tabular-nums text-right">
            <span className="text-xl font-bold text-redpen">{result.totalScore}</span>
            <span className="text-xs text-muted"> / {result.maxTotalScore} 分</span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={exportingPng}
            onClick={() => void onExportPng()}
            className="flex-1 rounded-md bg-redpen px-3 py-1.5 text-xs font-semibold text-white hover:bg-redpen-hover disabled:opacity-50"
          >
            {exportingPng ? '合成中...' : '匯出標註 PNG'}
          </button>
          <button
            type="button"
            onClick={onPrintPdf}
            className="rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-inset"
          >
            PDF
          </button>
          <button
            type="button"
            onClick={() => setShowReimport((v) => !v)}
            className="rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-inset"
          >
            {showReimport ? '收合' : '貼 JSON'}
          </button>
        </div>

        {showReimport && (
          <div className="mt-3 space-y-2 rounded-md border border-line bg-inset p-2.5">
            <label htmlFor="sidebar-reimport-json" className="block text-xs font-medium text-ink">
              重新貼入 AI 回覆 JSON
            </label>
            <textarea
              id="sidebar-reimport-json"
              rows={5}
              value={manualJson}
              onChange={(e) => setManualJson(e.target.value)}
              placeholder="貼上新的 AI 回覆 JSON 將覆蓋目前標記..."
              className="w-full resize-y rounded border border-line bg-sheet p-2 text-xs text-ink"
            />
            {importError && (
              <p role="alert" className="text-xs text-redpen">
                {importError}
              </p>
            )}
            <button
              type="button"
              disabled={!manualJson.trim()}
              onClick={handleImportSubmit}
              className="w-full rounded-md bg-redpen px-3 py-1.5 text-xs font-semibold text-white hover:bg-redpen-hover disabled:opacity-50"
            >
              重新解析並繪製
            </button>
          </div>
        )}
      </div>

      {/* Scrollable scorecard + annotations */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Rubric breakdown */}
        <section aria-label="各項配分得分" className="space-y-2">
          {result.rubricScores.map((item) => (
            <div
              key={item.criterionId}
              className="rounded-md border border-line bg-inset p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">{item.name}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={item.maxScore}
                    step={0.5}
                    aria-label={`${item.name}得分`}
                    value={item.score}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(item.maxScore, Number(e.target.value) || 0));
                      onUpdateScore(item.criterionId, val);
                    }}
                    className="tabular-nums w-14 rounded border border-line bg-sheet px-1.5 py-0.5 text-right text-xs font-semibold text-redpen"
                  />
                  <span className="tabular-nums text-xs text-muted">/ {item.maxScore}</span>
                </div>
              </div>
              {item.comment && (
                <p className="mt-1 text-xs leading-relaxed text-muted">{item.comment}</p>
              )}
            </div>
          ))}
        </section>

        {/* Overall feedback */}
        <section aria-label="整體總評">
          <label htmlFor="overall-feedback" className="mb-1 block text-xs font-semibold text-ink">
            總評與建議
          </label>
          <textarea
            id="overall-feedback"
            rows={3}
            value={result.overallFeedback}
            onChange={(e) => onUpdateOverallFeedback(e.target.value)}
            placeholder="輸入或微調整體評語..."
            className="w-full resize-y rounded-md border border-line bg-inset p-2 text-xs leading-relaxed text-ink"
          />
        </section>

        {/* Annotation filter chips */}
        <section aria-label="逐處標記清單" className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">
              圖片標記 ({result.annotations.length})
            </h3>
            <span className="text-[11px] text-muted">點選可聚焦並拖曳座標</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ALL_TYPES.map((type) => {
              const meta = ANNOTATION_META[type];
              const active = visibleTypes[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onToggleType(type)}
                  style={{
                    borderColor: active ? meta.color : '#DFDAD0',
                    color: active ? meta.color : '#57534A',
                    backgroundColor: active ? meta.bgSoft : '#FFFFFF',
                  }}
                  className="tabular-nums rounded border px-2 py-0.5 text-[11px] font-medium"
                >
                  {meta.label} {counts[type]}
                </button>
              );
            })}
          </div>

          {result.annotations.length === 0 ? (
            <p className="rounded-md border border-line bg-inset p-3 text-xs text-muted">
              目前沒有標記項目。你可以在畫布上方點選「+ 手動框選標記」直接新增。
            </p>
          ) : (
            <ul className="space-y-2">
              {result.annotations.map((ann, idx) => {
                if (!visibleTypes[ann.type]) return null;
                const meta = ANNOTATION_META[ann.type];
                const selected = ann.id === selectedAnnotationId;
                const isEditing = editingId === ann.id;

                return (
                  <li
                    key={ann.id}
                    className={`rounded-md border p-2.5 transition-colors ${
                      selected ? 'border-redpen bg-redpen-soft/50' : 'border-line bg-sheet'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectAnnotation(ann.id)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      >
                        <span
                          style={{ backgroundColor: meta.color }}
                          className="tabular-nums inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded px-1 text-[11px] font-bold text-white"
                        >
                          {idx + 1}
                        </span>
                        <span
                          style={{ color: meta.color }}
                          className="text-xs font-semibold"
                        >
                          {meta.label}
                        </span>
                        <span className="tabular-nums text-[10px] text-muted">
                          [{ann.box2d.join(', ')}]
                        </span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(isEditing ? null : ann.id)}
                          className="rounded px-1.5 py-0.5 text-[11px] text-muted hover:bg-inset hover:text-ink"
                        >
                          {isEditing ? '完成' : '編輯'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAnnotation(ann.id)}
                          aria-label={`刪除標記 ${idx + 1}`}
                          className="rounded px-1.5 py-0.5 text-[11px] text-muted hover:bg-inset hover:text-redpen"
                        >
                          刪除
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-2 space-y-1.5">
                        <select
                          aria-label="標記類型"
                          value={ann.type}
                          onChange={(e) =>
                            onUpdateAnnotation(ann.id, {
                              type: e.target.value as AnnotationType,
                            })
                          }
                          className="w-full rounded border border-line bg-sheet px-2 py-1 text-xs text-ink"
                        >
                          {ALL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {ANNOTATION_META[t].label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={ann.original}
                          onChange={(e) =>
                            onUpdateAnnotation(ann.id, { original: e.target.value })
                          }
                          placeholder="原文片段"
                          className="w-full rounded border border-line bg-sheet px-2 py-1 text-xs text-ink"
                        />
                        <input
                          type="text"
                          value={ann.suggestion}
                          onChange={(e) =>
                            onUpdateAnnotation(ann.id, { suggestion: e.target.value })
                          }
                          placeholder="建議修改"
                          className="w-full rounded border border-line bg-sheet px-2 py-1 text-xs text-ink"
                        />
                        <textarea
                          rows={2}
                          value={ann.explanation}
                          onChange={(e) =>
                            onUpdateAnnotation(ann.id, { explanation: e.target.value })
                          }
                          placeholder="說明原因"
                          className="w-full rounded border border-line bg-sheet px-2 py-1 text-xs text-ink"
                        />
                      </div>
                    ) : (
                      <div
                        onClick={() => onSelectAnnotation(ann.id)}
                        className="mt-1.5 cursor-pointer space-y-1"
                      >
                        {(ann.original || ann.suggestion) && (
                          <p className="text-xs text-ink">
                            {ann.original && (
                              <span className="line-through decoration-redpen/70">
                                {ann.original}
                              </span>
                            )}
                            {ann.original && ann.suggestion && (
                              <span className="mx-1.5 text-muted">-&gt;</span>
                            )}
                            {ann.suggestion && (
                              <span className="font-semibold text-ink">{ann.suggestion}</span>
                            )}
                          </p>
                        )}
                        {ann.explanation && (
                          <p className="text-xs leading-relaxed text-muted">{ann.explanation}</p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
};
