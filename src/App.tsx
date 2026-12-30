import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AiProvider,
  type AnnotationType,
  type Box2D,
  type BridgeStatus,
  type EssayAnnotation,
  type EssayImageItem,
  type RubricConfig,
} from './types/grading';
import { buildGradingPrompt } from './utils/promptBuilder';
import { parseGradingResponse } from './utils/responseParser';
import { renderAnnotatedPngBase64 } from './utils/exportRenderer';
import { renderImageWithCoordinateRuler } from './utils/rulerImage';
import {
  loadActiveRubric,
  loadRubricPresets,
  saveActiveRubric,
  saveRubricPresets,
} from './utils/storage';
import {
  createAndOpenJob,
  getBridgeStatus,
  getJobState,
  onBridgeJobEvent,
  saveExportedFile,
} from './services/bridgeClient';
import { RubricEditor } from './components/RubricEditor';
import { ImageLoader } from './components/ImageLoader';
import { AiBridgeBar } from './components/AiBridgeBar';
import { AnnotationCanvas } from './components/AnnotationCanvas';
import { GradingSidebar } from './components/GradingSidebar';
import { ExtensionGuideModal } from './components/ExtensionGuideModal';
import { UserGuideModal } from './components/UserGuideModal';

function readFileAsImageItem(file: File): Promise<EssayImageItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`無法讀取檔案 ${file.name}`));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const img = new Image();
      img.onload = () => {
        resolve({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || `essay-${Date.now()}.png`,
          mimeType: file.type || 'image/png',
          dataUrl,
          base64,
          width: img.naturalWidth,
          height: img.naturalHeight,
          result: null,
          activeJobId: null,
          jobStatus: null,
          jobMessage: null,
        });
      };
      img.onerror = () => reject(new Error(`圖片格式無法解析：${file.name}`));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const App: React.FC = () => {
  const [presets, setPresets] = useState<RubricConfig[]>(() => loadRubricPresets());
  const [rubric, setRubric] = useState<RubricConfig>(() => loadActiveRubric());
  const [images, setImages] = useState<EssayImageItem[]>([]);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [autoSubmit, setAutoSubmit] = useState<boolean>(true);
  const [useCoordinateRuler, setUseCoordinateRuler] = useState<boolean>(true);
  const [exportingPng, setExportingPng] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showExtGuide, setShowExtGuide] = useState<boolean>(false);
  const [showUserGuide, setShowUserGuide] = useState<boolean>(false);

  const [visibleTypes, setVisibleTypes] = useState<Record<AnnotationType, boolean>>({
    spelling: true,
    grammar: true,
    semantic: true,
    praise: true,
  });

  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus>({
    running: false,
    port: 47832,
    extensionConnected: false,
    extensionLastSeenMs: null,
    extensionVersion: null,
  });

  const activeImage = useMemo(
    () => images.find((i) => i.id === activeImageId) ?? null,
    [images, activeImageId]
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  // Persist active rubric edits automatically
  useEffect(() => {
    saveActiveRubric(rubric);
  }, [rubric]);

  // Poll bridge status every 4 seconds
  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      const status = await getBridgeStatus();
      if (mounted) setBridgeStatus(status);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  const applyRawResponseToImage = useCallback(
    (imageId: string, rawResponse: string, provider?: AiProvider) => {
      try {
        const parsed = parseGradingResponse(rawResponse, rubric, provider);
        setImages((prev) =>
          prev.map((img) =>
            img.id === imageId
              ? {
                  ...img,
                  result: parsed,
                  jobStatus: 'completed',
                  jobMessage: `已視覺化 ${parsed.annotations.length} 處標記，總分 ${parsed.totalScore}/${parsed.maxTotalScore}`,
                }
              : img
          )
        );
        if (parsed.annotations[0]) {
          setSelectedAnnotationId(parsed.annotations[0].id);
        }
        showToast(`已收到批改結果：${parsed.annotations.length} 處標記`);
      } catch (err) {
        const message = err instanceof Error ? err.message : '回傳結果解析失敗';
        setImages((prev) =>
          prev.map((img) =>
            img.id === imageId
              ? { ...img, jobStatus: 'error', jobMessage: message }
              : img
          )
        );
        showToast(message);
      }
    },
    [rubric, showToast]
  );

  // Subscribe to Tauri bridge job events
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void onBridgeJobEvent((event) => {
      setImages((prev) => {
        const target = prev.find((i) => i.activeJobId === event.jobId);
        if (!target) return prev;
        if (event.status === 'completed' && event.rawResponse) {
          window.setTimeout(() => {
            applyRawResponseToImage(target.id, event.rawResponse || '');
          }, 0);
        }
        return prev.map((img) =>
          img.id === target.id
            ? {
                ...img,
                jobStatus: event.status,
                jobMessage: event.message ?? img.jobMessage,
              }
            : img
        );
      });
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [applyRawResponseToImage]);

  // Fallback polling for active in-flight jobs (works in both Tauri and dev browser)
  useEffect(() => {
    const pending = images.filter(
      (i) => i.activeJobId && i.jobStatus !== 'completed' && i.jobStatus !== 'error'
    );
    if (pending.length === 0) return;

    const timer = window.setInterval(() => {
      for (const item of pending) {
        if (!item.activeJobId) continue;
        void getJobState(item.activeJobId).then((state) => {
          if (!state) return;
          if (state.status === 'completed' && state.rawResponse) {
            applyRawResponseToImage(item.id, state.rawResponse);
          } else if (state.status !== item.jobStatus || state.statusMessage !== item.jobMessage) {
            setImages((prev) =>
              prev.map((img) =>
                img.id === item.id
                  ? {
                      ...img,
                      jobStatus: state.status,
                      jobMessage: state.statusMessage ?? img.jobMessage,
                    }
                  : img
              )
            );
          }
        });
      }
    }, 2500);
    return () => window.clearInterval(timer);
  }, [images, applyRawResponseToImage]);

  const handleAddImages = useCallback(async (files: File[]) => {
    const loaded = await Promise.all(files.map(readFileAsImageItem));
    setImages((prev) => [...prev, ...loaded]);
    setActiveImageId((cur) => cur ?? loaded[0]?.id ?? null);
    setSelectedAnnotationId(null);
  }, []);

  // Global clipboard image paste (Cmd/Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void handleAddImages(imageFiles).catch((err) => {
          showToast(err instanceof Error ? err.message : '貼上圖片失敗');
        });
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleAddImages]);

  const handleSavePreset = (current: RubricConfig, saveAsNew = false) => {
    const exists = !saveAsNew && presets.some((p) => p.id === current.id);
    const savedItem: RubricConfig = exists
      ? current
      : {
          ...current,
          id: `preset-${Date.now()}`,
          title:
            saveAsNew && current.title.trim()
              ? `${current.title.trim()} (副本)`
              : current.title || '自訂評分標準',
        };
    const next = exists
      ? presets.map((p) => (p.id === savedItem.id ? savedItem : p))
      : [...presets, savedItem];
    setPresets(next);
    setRubric(savedItem);
    saveRubricPresets(next);
  };

  const handleSelectPreset = (presetId: string) => {
    const found = presets.find((p) => p.id === presetId);
    if (found) setRubric(found);
  };

  const handleDeletePreset = (presetId: string) => {
    if (presets.length <= 1) return;
    const next = presets.filter((p) => p.id !== presetId);
    setPresets(next);
    saveRubricPresets(next);
    if (rubric.id === presetId) {
      setRubric(next[0]);
    }
  };

  const handleLaunchProvider = async (provider: AiProvider) => {
    if (!activeImage) return;
    let imageBase64 = activeImage.base64;
    let imageMimeType = activeImage.mimeType;
    let hasRuler = false;

    if (useCoordinateRuler) {
      try {
        const ruled = await renderImageWithCoordinateRuler(activeImage.dataUrl);
        imageBase64 = ruled.base64;
        imageMimeType = ruled.mimeType;
        hasRuler = true;
      } catch {
        hasRuler = false;
      }
    }

    const prompt = buildGradingPrompt(rubric, {
      imageWidth: activeImage.width,
      imageHeight: activeImage.height,
      hasCoordinateRuler: hasRuler,
    });
    const opened = await createAndOpenJob({
      provider,
      prompt,
      imageBase64,
      imageMimeType,
      imageName: activeImage.name,
      autoSubmit,
    });
    setImages((prev) =>
      prev.map((img) =>
        img.id === activeImage.id
          ? {
              ...img,
              activeJobId: opened.jobId,
              jobStatus: 'queued',
              jobMessage: '已開啟瀏覽器分頁，等待擴充功能貼圖與 AI 回覆...',
            }
          : img
      )
    );
  };

  const handleCopyPrompt = async () => {
    const prompt = buildGradingPrompt(rubric, {
      imageWidth: activeImage?.width,
      imageHeight: activeImage?.height,
      hasCoordinateRuler: false,
    });
    await navigator.clipboard.writeText(prompt);
  };

  const handleManualImportJson = (rawText: string) => {
    if (!activeImage) return;
    const parsed = parseGradingResponse(rawText, rubric);
    setImages((prev) =>
      prev.map((img) =>
        img.id === activeImage.id
          ? {
              ...img,
              result: parsed,
              jobStatus: 'completed',
              jobMessage: `已匯入 ${parsed.annotations.length} 處標記`,
            }
          : img
      )
    );
    setSelectedAnnotationId(parsed.annotations[0]?.id ?? null);
    showToast(`已解析並繪製 ${parsed.annotations.length} 處標記`);
  };

  const updateActiveResult = (updater: (prev: NonNullable<EssayImageItem['result']>) => NonNullable<EssayImageItem['result']>) => {
    if (!activeImage) return;
    setImages((prev) =>
      prev.map((img) => {
        if (img.id !== activeImage.id) return img;
        const base = img.result ?? {
          rubricScores: rubric.criteria.map((c) => ({
            criterionId: c.id,
            name: c.name || '評分項目',
            score: 0,
            maxScore: c.maxScore,
            comment: '',
          })),
          totalScore: 0,
          maxTotalScore: rubric.criteria.reduce((s, c) => s + c.maxScore, 0),
          overallFeedback: '',
          annotations: [],
        };
        return { ...img, result: updater(base) };
      })
    );
  };

  const handleUpdateAnnotationBoxes = (id: string, boxes: Box2D[]) => {
    updateActiveResult((res) => ({
      ...res,
      annotations: res.annotations.map((a) =>
        a.id === id ? { ...a, box2d: boxes[0] ?? a.box2d, boxes } : a
      ),
    }));
  };

  const handleApplyGlobalTransform = (dx: number, dy: number, scaleY: number) => {
    const clampVal = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
    const tx = (box: Box2D): Box2D => {
      const [ymin, xmin, ymax, xmax] = box;
      const ny1 = clampVal(Math.round(ymin * scaleY + dy), 0, 1000);
      const ny2 = clampVal(Math.round(ymax * scaleY + dy), Math.min(1000, ny1 + 12), 1000);
      const nx1 = clampVal(Math.round(xmin + dx), 0, 1000);
      const nx2 = clampVal(Math.round(xmax + dx), Math.min(1000, nx1 + 14), 1000);
      return [ny1, nx1, ny2, nx2];
    };
    updateActiveResult((res) => ({
      ...res,
      annotations: res.annotations.map((a) => {
        const segs = a.boxes && a.boxes.length > 0 ? a.boxes : [a.box2d];
        const nextBoxes = segs.map(tx);
        return { ...a, box2d: nextBoxes[0], boxes: nextBoxes };
      }),
    }));
    showToast('已套用座標校正至全部標記');
  };

  const handleCreateAnnotation = (box2d: Box2D) => {
    const newAnn: EssayAnnotation = {
      id: `ann-manual-${Date.now()}`,
      type: 'grammar',
      original: '',
      suggestion: '',
      explanation: '手動新增標記',
      box2d,
      boxes: [box2d],
    };
    updateActiveResult((res) => ({
      ...res,
      annotations: [...res.annotations, newAnn],
    }));
    setSelectedAnnotationId(newAnn.id);
  };

  const handleUpdateAnnotation = (id: string, patch: Partial<EssayAnnotation>) => {
    updateActiveResult((res) => ({
      ...res,
      annotations: res.annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const handleDeleteAnnotation = (id: string) => {
    updateActiveResult((res) => ({
      ...res,
      annotations: res.annotations.filter((a) => a.id !== id),
    }));
    if (selectedAnnotationId === id) {
      setSelectedAnnotationId(null);
    }
  };

  const handleUpdateScore = (criterionId: string, score: number) => {
    updateActiveResult((res) => {
      const rubricScores = res.rubricScores.map((s) =>
        s.criterionId === criterionId ? { ...s, score } : s
      );
      const totalScore = Math.round(rubricScores.reduce((acc, s) => acc + s.score, 0) * 10) / 10;
      return { ...res, rubricScores, totalScore };
    });
  };

  const handleExportPng = async () => {
    if (!activeImage?.result) return;
    setExportingPng(true);
    try {
      const base64 = await renderAnnotatedPngBase64(activeImage, activeImage.result);
      const stem = activeImage.name.replace(/\.[^.]+$/, '');
      const saved = await saveExportedFile(`${stem}-批改報告.png`, 'png', base64);
      if (saved) {
        showToast('已匯出高解析標註 PNG');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '匯出 PNG 失敗');
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-desk text-ink">
      {/* Top workstation bar */}
      <header className="no-print flex h-12 shrink-0 items-center justify-between border-b border-line bg-sheet px-4">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-bold tracking-tight text-ink">紅筆作文批改站</h1>
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <span className="text-xs text-muted">
            評分標準 -&gt; 作文圖片 -&gt; 網頁 AI 批改 -&gt; 座標視覺化
          </span>
        </div>

        <div className="flex items-center gap-3">
          {toastMessage && (
            <span role="status" className="rounded bg-inset px-2.5 py-1 text-xs font-medium text-ink">
              {toastMessage}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowUserGuide(true)}
            className="rounded-md border border-line bg-sheet px-2.5 py-1 text-xs font-medium text-ink hover:bg-inset"
          >
            使用教學
          </button>
          <button
            type="button"
            onClick={() => setShowExtGuide(true)}
            className="flex items-center gap-2 rounded-md border border-line bg-sheet px-2.5 py-1 text-xs font-medium text-ink hover:bg-inset"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                bridgeStatus.extensionConnected ? 'bg-ann-praise' : 'bg-muted/40'
              }`}
            />
            <span>
              {bridgeStatus.extensionConnected ? '瀏覽器橋接已連線' : '擴充功能設定'}
            </span>
          </button>
        </div>
      </header>

      {/* Main 3-zone grading workstation */}
      <main className="no-print flex min-h-0 flex-1 overflow-hidden">
        {/* Left workflow rail (Steps 1, 2, 3) */}
        <aside className="w-[330px] shrink-0 space-y-5 overflow-y-auto border-r border-line bg-sheet p-4">
          <RubricEditor
            rubric={rubric}
            presets={presets}
            onChange={setRubric}
            onSavePreset={handleSavePreset}
            onSelectPreset={handleSelectPreset}
            onDeletePreset={handleDeletePreset}
          />
          <hr className="border-line" />
          <ImageLoader
            images={images}
            activeImageId={activeImageId}
            onAddImages={handleAddImages}
            onSelectImage={(id) => {
              setActiveImageId(id);
              setSelectedAnnotationId(null);
            }}
            onRemoveImage={(id) => {
              setImages((prev) => {
                const next = prev.filter((i) => i.id !== id);
                if (activeImageId === id) {
                  setActiveImageId(next[0]?.id ?? null);
                }
                return next;
              });
            }}
          />
          <hr className="border-line" />
          <AiBridgeBar
            activeImage={activeImage}
            bridgeStatus={bridgeStatus}
            autoSubmit={autoSubmit}
            useCoordinateRuler={useCoordinateRuler}
            onToggleAutoSubmit={setAutoSubmit}
            onToggleCoordinateRuler={setUseCoordinateRuler}
            onLaunchProvider={handleLaunchProvider}
            onCopyPrompt={handleCopyPrompt}
            onManualImportJson={handleManualImportJson}
            onOpenExtensionGuide={() => setShowExtGuide(true)}
          />
        </aside>

        {/* Center interactive coordinate canvas */}
        <section aria-label="作文圖片標記畫布" className="min-w-0 flex-1 bg-desk">
          <AnnotationCanvas
            image={activeImage}
            annotations={activeImage?.result?.annotations ?? []}
            selectedAnnotationId={selectedAnnotationId}
            visibleTypes={visibleTypes}
            onSelectAnnotation={setSelectedAnnotationId}
            onUpdateAnnotationBoxes={handleUpdateAnnotationBoxes}
            onApplyGlobalTransform={handleApplyGlobalTransform}
            onCreateAnnotation={handleCreateAnnotation}
          />
        </section>

        {/* Right scorecard & annotation inspector */}
        <div className="w-[340px] shrink-0 border-l border-line">
          <GradingSidebar
            hasImage={Boolean(activeImage)}
            result={activeImage?.result ?? null}
            selectedAnnotationId={selectedAnnotationId}
            visibleTypes={visibleTypes}
            exportingPng={exportingPng}
            onToggleType={(type) =>
              setVisibleTypes((prev) => ({ ...prev, [type]: !prev[type] }))
            }
            onSelectAnnotation={setSelectedAnnotationId}
            onUpdateScore={handleUpdateScore}
            onUpdateOverallFeedback={(text) =>
              updateActiveResult((res) => ({ ...res, overallFeedback: text }))
            }
            onUpdateAnnotation={handleUpdateAnnotation}
            onDeleteAnnotation={handleDeleteAnnotation}
            onManualImportJson={handleManualImportJson}
            onExportPng={handleExportPng}
            onPrintPdf={() => window.print()}
          />
        </div>
      </main>

      {/* Print / PDF report layout */}
      {activeImage && activeImage.result && (
        <div className="print-only hidden p-6 text-ink">
          <div className="flex items-baseline justify-between border-b border-line pb-3">
            <div>
              <h1 className="text-lg font-bold">{rubric.title || '作文批改報告'}</h1>
              <p className="text-xs text-muted">{activeImage.name}</p>
            </div>
            <p className="tabular-nums text-xl font-bold text-redpen">
              {activeImage.result.totalScore} / {activeImage.result.maxTotalScore} 分
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="relative border border-line">
              <img src={activeImage.dataUrl} alt={activeImage.name} className="w-full" />
              {activeImage.result.annotations.flatMap((ann, idx) => {
                const segs = ann.boxes && ann.boxes.length > 0 ? ann.boxes : [ann.box2d];
                return segs.map(([ymin, xmin, ymax, xmax], segIdx) => (
                  <div
                    key={`${ann.id}-${segIdx}`}
                    style={{
                      top: `${ymin / 10}%`,
                      left: `${xmin / 10}%`,
                      height: `${(ymax - ymin) / 10}%`,
                      width: `${(xmax - xmin) / 10}%`,
                      borderColor: '#C93326',
                    }}
                    className="absolute border-2"
                  >
                    {segIdx === 0 && (
                      <span className="absolute -top-4 left-0 bg-redpen px-1 text-[10px] font-bold text-white">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                ));
              })}
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <h2 className="font-bold">各項得分</h2>
                {activeImage.result.rubricScores.map((s) => (
                  <p key={s.criterionId} className="mt-1">
                    <strong>{s.name}</strong>：{s.score}/{s.maxScore} 分
                    {s.comment ? ` (${s.comment})` : ''}
                  </p>
                ))}
              </div>
              {activeImage.result.overallFeedback && (
                <div>
                  <h2 className="font-bold">總評建議</h2>
                  <p className="mt-1">{activeImage.result.overallFeedback}</p>
                </div>
              )}
              <div>
                <h2 className="font-bold">逐處標記</h2>
                {activeImage.result.annotations.map((a, idx) => (
                  <p key={a.id} className="mt-1">
                    <strong>#{idx + 1}</strong> {a.original} -&gt; {a.suggestion} ({a.explanation})
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ExtensionGuideModal
        open={showExtGuide}
        bridgeStatus={bridgeStatus}
        onClose={() => setShowExtGuide(false)}
      />

      <UserGuideModal
        open={showUserGuide}
        onClose={() => setShowUserGuide(false)}
        onOpenExtensionGuide={() => setShowExtGuide(true)}
      />
    </div>
  );
};

export default App;
