import React, { useState } from 'react';
import type { RubricConfig, RubricCriterion } from '../types/grading';
import { computeRubricTotal } from '../utils/promptBuilder';

interface RubricEditorProps {
  rubric: RubricConfig;
  presets: RubricConfig[];
  onChange: (next: RubricConfig) => void;
  onSavePreset: (rubric: RubricConfig, saveAsNew?: boolean) => void;
  onSelectPreset: (presetId: string) => void;
  onDeletePreset: (presetId: string) => void;
}

export const RubricEditor: React.FC<RubricEditorProps> = ({
  rubric,
  presets,
  onChange,
  onSavePreset,
  onSelectPreset,
  onDeletePreset,
}) => {
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const totalMax = computeRubricTotal(rubric);

  const updateCriterion = (id: string, patch: Partial<RubricCriterion>) => {
    onChange({
      ...rubric,
      criteria: rubric.criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const addCriterion = () => {
    const next: RubricCriterion = {
      id: `c-${Date.now()}`,
      name: '',
      maxScore: 5,
      description: '',
    };
    onChange({
      ...rubric,
      criteria: [...rubric.criteria, next],
    });
  };

  const removeCriterion = (id: string) => {
    if (rubric.criteria.length <= 1) return;
    onChange({
      ...rubric,
      criteria: rubric.criteria.filter((c) => c.id !== id),
    });
  };

  const handleSavePreset = (saveAsNew = false) => {
    onSavePreset(rubric, saveAsNew);
    setSavedNotice(saveAsNew ? '已另存為新範本' : '已儲存至本機範本');
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  return (
    <section aria-label="步驟一：評分標準與配分" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-redpen text-xs font-semibold text-white">
            1
          </span>
          <h2 className="text-sm font-semibold text-ink">評分標準與配分</h2>
        </div>
        <span className="tabular-nums text-xs font-semibold text-redpen">
          總分 {totalMax} 分
        </span>
      </div>

      {/* Preset selector */}
      <div className="flex items-center gap-1.5">
        <label htmlFor="rubric-preset-select" className="sr-only">
          選擇已儲存的評分標準範本
        </label>
        <select
          id="rubric-preset-select"
          value={presets.some((p) => p.id === rubric.id) ? rubric.id : ''}
          onChange={(e) => {
            if (e.target.value) onSelectPreset(e.target.value);
          }}
          className="min-w-0 flex-1 rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs text-ink"
        >
          <option value="" disabled>
            切換已存範本...
          </option>
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title || '未命名評分標準'} ({computeRubricTotal(p)} 分)
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => handleSavePreset(false)}
          className="shrink-0 rounded-md border border-line bg-sheet px-2 py-1.5 text-xs font-medium text-ink hover:bg-inset"
        >
          儲存
        </button>
        <button
          type="button"
          onClick={() => handleSavePreset(true)}
          title="另存為新範本"
          className="shrink-0 rounded-md border border-line bg-sheet px-2 py-1.5 text-xs font-medium text-ink hover:bg-inset"
        >
          另存
        </button>
        {presets.length > 1 && presets.some((p) => p.id === rubric.id) && (
          <button
            type="button"
            onClick={() => onDeletePreset(rubric.id)}
            title="刪除此範本"
            className="shrink-0 rounded-md border border-line bg-sheet px-2 py-1.5 text-xs text-muted hover:border-redpen hover:text-redpen"
          >
            刪除
          </button>
        )}
      </div>

      {savedNotice && (
        <p role="status" className="text-xs font-medium text-ann-praise">
          {savedNotice}
        </p>
      )}

      {/* Rubric name & language */}
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <label htmlFor="rubric-title" className="mb-1 block text-xs text-muted">
            標準名稱
          </label>
          <input
            id="rubric-title"
            type="text"
            value={rubric.title}
            onChange={(e) => onChange({ ...rubric, title: e.target.value })}
            placeholder="例如：高三英文段考作文"
            className="w-full rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/60"
          />
        </div>
        <div>
          <label htmlFor="rubric-lang" className="mb-1 block text-xs text-muted">
            作文語言
          </label>
          <input
            id="rubric-lang"
            type="text"
            value={rubric.language}
            onChange={(e) => onChange({ ...rubric, language: e.target.value })}
            placeholder="英語"
            className="w-full rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/60"
          />
        </div>
      </div>

      {/* Criteria rows */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted">評分向度與配分</span>
          <button
            type="button"
            onClick={addCriterion}
            className="text-xs font-medium text-redpen hover:underline"
          >
            + 新增向度
          </button>
        </div>

        {rubric.criteria.map((criterion, idx) => (
          <div
            key={criterion.id}
            className="rounded-md border border-line bg-inset p-2 space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label={`第 ${idx + 1} 項評分向度名稱`}
                value={criterion.name}
                onChange={(e) => updateCriterion(criterion.id, { name: e.target.value })}
                placeholder="向度名稱 (例如：內容)"
                className="min-w-0 flex-1 rounded border border-line bg-sheet px-2 py-1 text-xs font-medium text-ink placeholder:text-muted/60"
              />
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={0.5}
                  aria-label={`第 ${idx + 1} 項配分`}
                  value={criterion.maxScore}
                  onChange={(e) =>
                    updateCriterion(criterion.id, {
                      maxScore: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="tabular-nums w-16 rounded border border-line bg-sheet px-2 py-1 text-right text-xs font-semibold text-ink"
                />
                <span className="text-xs text-muted">分</span>
              </div>
              {rubric.criteria.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeCriterion(criterion.id)}
                  aria-label={`移除 ${criterion.name || `第 ${idx + 1} 項`}`}
                  className="rounded px-1.5 py-1 text-xs text-muted hover:bg-sheet hover:text-redpen"
                >
                  ×
                </button>
              )}
            </div>
            <input
              type="text"
              aria-label={`第 ${idx + 1} 項評分說明`}
              value={criterion.description}
              onChange={(e) => updateCriterion(criterion.id, { description: e.target.value })}
              placeholder="評分標準說明 (例如：扣分原則、重點要求)"
              className="w-full rounded border border-line bg-sheet px-2 py-1 text-xs text-ink placeholder:text-muted/60"
            />
          </div>
        ))}
      </div>

      {/* Extra grading instructions */}
      <div>
        <label htmlFor="rubric-extra" className="mb-1 block text-xs text-muted">
          補充批改指示 (選填)
        </label>
        <textarea
          id="rubric-extra"
          rows={2}
          value={rubric.extraInstructions}
          onChange={(e) => onChange({ ...rubric, extraInstructions: e.target.value })}
          placeholder="例如：題目為「難忘的旅行」，字數需滿 120 字，不足扣 2 分。"
          className="w-full resize-y rounded-md border border-line bg-sheet px-2.5 py-1.5 text-xs text-ink placeholder:text-muted/60"
        />
      </div>
    </section>
  );
};
