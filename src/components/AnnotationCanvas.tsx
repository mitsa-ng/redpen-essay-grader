import React, { useRef, useState } from 'react';
import {
  ANNOTATION_META,
  type AnnotationType,
  type Box2D,
  type EssayAnnotation,
  type EssayImageItem,
} from '../types/grading';

interface AnnotationCanvasProps {
  image: EssayImageItem | null;
  annotations: EssayAnnotation[];
  selectedAnnotationId: string | null;
  visibleTypes: Record<AnnotationType, boolean>;
  onSelectAnnotation: (id: string | null) => void;
  onUpdateAnnotationBoxes: (id: string, boxes: Box2D[]) => void;
  onApplyGlobalTransform: (dx: number, dy: number, scaleY: number) => void;
  onCreateAnnotation: (box2d: Box2D) => void;
}

type DragMode =
  | { kind: 'move'; id: string; segIdx: number; startX: number; startY: number; origBoxes: Box2D[] }
  | { kind: 'resize'; id: string; segIdx: number; startX: number; startY: number; origBoxes: Box2D[] }
  | { kind: 'draw'; startNormX: number; startNormY: number; curNormX: number; curNormY: number };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function transformBox(box: Box2D, dx: number, dy: number, scaleY: number): Box2D {
  const [ymin, xmin, ymax, xmax] = box;
  const ny1 = clamp(Math.round(ymin * scaleY + dy), 0, 1000);
  const ny2 = clamp(Math.round(ymax * scaleY + dy), Math.min(1000, ny1 + 12), 1000);
  const nx1 = clamp(Math.round(xmin + dx), 0, 1000);
  const nx2 = clamp(Math.round(xmax + dx), Math.min(1000, nx1 + 14), 1000);
  return [ny1, nx1, ny2, nx2];
}

export const AnnotationCanvas: React.FC<AnnotationCanvasProps> = ({
  image,
  annotations,
  selectedAnnotationId,
  visibleTypes,
  onSelectAnnotation,
  onUpdateAnnotationBoxes,
  onApplyGlobalTransform,
  onCreateAnnotation,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState<number>(100);
  const [drawMode, setDrawMode] = useState<boolean>(false);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [showCalibrate, setShowCalibrate] = useState<boolean>(false);
  const [calDx, setCalDx] = useState<number>(0);
  const [calDy, setCalDy] = useState<number>(0);
  const [calScaleY, setCalScaleY] = useState<number>(100); // percent
  const [drag, setDrag] = useState<DragMode | null>(null);

  if (!image) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md rounded-lg border border-line bg-sheet p-6">
          <h2 className="text-base font-semibold text-ink">尚未載入作文圖片</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            請先在左側步驟 1 確認評分標準與配分，接著於步驟 2 拖曳照片、選擇圖片檔案，或直接按 Ctrl/Cmd+V 貼上作文截圖。
          </p>
        </div>
      </div>
    );
  }

  const getNormalizedPoint = (clientX: number, clientY: number): [number, number] | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = clamp(Math.round(((clientX - rect.left) / rect.width) * 1000), 0, 1000);
    const ny = clamp(Math.round(((clientY - rect.top) / rect.height) * 1000), 0, 1000);
    return [nx, ny];
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode) {
      if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === 'IMG') {
        onSelectAnnotation(null);
      }
      return;
    }
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      kind: 'draw',
      startNormX: pt[0],
      startNormY: pt[1],
      curNormX: pt[0],
      curNormY: pt[1],
    });
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (drag.kind === 'draw') {
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      if (!pt) return;
      setDrag({ ...drag, curNormX: pt[0], curNormY: pt[1] });
      return;
    }

    const dxNorm = Math.round(((e.clientX - drag.startX) / rect.width) * 1000);
    const dyNorm = Math.round(((e.clientY - drag.startY) / rect.height) * 1000);
    const orig = drag.origBoxes[drag.segIdx];
    if (!orig) return;
    const [ymin, xmin, ymax, xmax] = orig;

    let nextSeg: Box2D = orig;
    if (drag.kind === 'move') {
      const h = ymax - ymin;
      const w = xmax - xmin;
      const nextYmin = clamp(ymin + dyNorm, 0, 1000 - h);
      const nextXmin = clamp(xmin + dxNorm, 0, 1000 - w);
      nextSeg = [nextYmin, nextXmin, nextYmin + h, nextXmin + w];
    } else if (drag.kind === 'resize') {
      const nextYmax = clamp(ymax + dyNorm, ymin + 14, 1000);
      const nextXmax = clamp(xmax + dxNorm, xmin + 16, 1000);
      nextSeg = [ymin, xmin, nextYmax, nextXmax];
    }

    const updated = drag.origBoxes.map((b, i) => (i === drag.segIdx ? nextSeg : b));
    onUpdateAnnotationBoxes(drag.id, updated);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.kind === 'draw') {
      const ymin = Math.min(drag.startNormY, drag.curNormY);
      const ymax = Math.max(drag.startNormY, drag.curNormY);
      const xmin = Math.min(drag.startNormX, drag.curNormX);
      const xmax = Math.max(drag.startNormX, drag.curNormX);
      if (ymax - ymin >= 12 && xmax - xmin >= 12) {
        onCreateAnnotation([ymin, xmin, ymax, xmax]);
        setDrawMode(false);
      }
    }
    setDrag(null);
  };

  const hasCalibrationDelta = calDx !== 0 || calDy !== 0 || calScaleY !== 100;

  const commitCalibration = () => {
    if (!hasCalibrationDelta) return;
    onApplyGlobalTransform(calDx, calDy, calScaleY / 100);
    setCalDx(0);
    setCalDy(0);
    setCalScaleY(100);
  };

  const draftBox =
    drag?.kind === 'draw'
      ? {
          top: `${Math.min(drag.startNormY, drag.curNormY) / 10}%`,
          left: `${Math.min(drag.startNormX, drag.curNormX) / 10}%`,
          height: `${Math.abs(drag.curNormY - drag.startNormY) / 10}%`,
          width: `${Math.abs(drag.curNormX - drag.startNormX) / 10}%`,
        }
      : null;

  return (
    <div className="flex h-full flex-col">
      {/* Canvas toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-line bg-sheet px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="max-w-[180px] truncate text-xs font-medium text-ink" title={image.name}>
            {image.name}
          </span>
          <span className="tabular-nums text-[11px] text-muted">
            {image.width}×{image.height}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(50, z - 15))}
            aria-label="縮小圖片"
            className="rounded border border-line bg-sheet px-2 py-1 text-xs text-ink hover:bg-inset"
          >
            -
          </button>
          <span className="tabular-nums w-11 text-center text-xs text-ink">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(200, z + 15))}
            aria-label="放大圖片"
            className="rounded border border-line bg-sheet px-2 py-1 text-xs text-ink hover:bg-inset"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            className="rounded border border-line bg-sheet px-2 py-1 text-xs text-muted hover:bg-inset hover:text-ink"
          >
            重設
          </button>

          <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />

          {annotations.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCalibrate((v) => !v)}
              className={`rounded border px-2.5 py-1 text-xs font-medium ${
                showCalibrate || hasCalibrationDelta
                  ? 'border-redpen bg-redpen-soft text-redpen'
                  : 'border-line bg-sheet text-ink hover:bg-inset'
              }`}
            >
              全圖座標校正
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className={`rounded border px-2.5 py-1 text-xs font-medium ${
              showOverlay
                ? 'border-line bg-inset text-ink'
                : 'border-line bg-sheet text-muted'
            }`}
          >
            {showOverlay ? '隱藏標記' : '顯示標記'}
          </button>

          <button
            type="button"
            onClick={() => setDrawMode((v) => !v)}
            className={`rounded border px-2.5 py-1 text-xs font-medium ${
              drawMode
                ? 'border-redpen bg-redpen text-white'
                : 'border-line bg-sheet text-ink hover:bg-inset'
            }`}
          >
            {drawMode ? '框選中 (按此取消)' : '+ 手動框選標記'}
          </button>
        </div>
      </div>

      {/* Global calibration strip (fixes systematic drift across all boxes at once) */}
      {showCalibrate && annotations.length > 0 && (
        <div className="no-print flex flex-wrap items-center gap-3 border-b border-line bg-inset px-4 py-2 text-xs">
          <label className="flex items-center gap-1.5 text-ink">
            <span className="text-muted">垂直位移 ΔY</span>
            <input
              type="range"
              min={-80}
              max={80}
              step={1}
              value={calDy}
              onChange={(e) => setCalDy(Number(e.target.value))}
              className="w-24 accent-redpen"
            />
            <span className="tabular-nums w-8 text-right font-semibold">{calDy}</span>
          </label>

          <label className="flex items-center gap-1.5 text-ink">
            <span className="text-muted">水平位移 ΔX</span>
            <input
              type="range"
              min={-80}
              max={80}
              step={1}
              value={calDx}
              onChange={(e) => setCalDx(Number(e.target.value))}
              className="w-24 accent-redpen"
            />
            <span className="tabular-nums w-8 text-right font-semibold">{calDx}</span>
          </label>

          <label className="flex items-center gap-1.5 text-ink">
            <span className="text-muted">Y 軸縮放</span>
            <input
              type="range"
              min={90}
              max={112}
              step={0.5}
              value={calScaleY}
              onChange={(e) => setCalScaleY(Number(e.target.value))}
              className="w-24 accent-redpen"
            />
            <span className="tabular-nums w-11 text-right font-semibold">{calScaleY}%</span>
          </label>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              disabled={!hasCalibrationDelta}
              onClick={commitCalibration}
              className="rounded bg-redpen px-2.5 py-1 text-xs font-semibold text-white hover:bg-redpen-hover disabled:opacity-40"
            >
              套用至全部標記
            </button>
            <button
              type="button"
              onClick={() => {
                setCalDx(0);
                setCalDy(0);
                setCalScaleY(100);
              }}
              className="rounded border border-line bg-sheet px-2 py-1 text-xs text-muted hover:text-ink"
            >
              歸零
            </button>
          </div>
        </div>
      )}

      {/* Scrollable desk canvas */}
      <div className="flex-1 overflow-auto p-5">
        <div className="mx-auto flex justify-center">
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            style={{ width: `${zoom}%`, maxWidth: zoom === 100 ? '880px' : 'none' }}
            className={`relative select-none border border-line bg-sheet shadow-sm ${
              drawMode ? 'cursor-crosshair' : 'cursor-default'
            }`}
          >
            <img
              src={image.dataUrl}
              alt={image.name}
              draggable={false}
              className="block h-auto w-full"
            />

            {/* Coordinate overlay (supports multi-line split boxes) */}
            {showOverlay &&
              annotations.map((ann, index) => {
                if (!visibleTypes[ann.type]) return null;
                const meta = ANNOTATION_META[ann.type];
                const selected = ann.id === selectedAnnotationId;
                const rawBoxes = ann.boxes && ann.boxes.length > 0 ? ann.boxes : [ann.box2d];

                return rawBoxes.map((rawBox, segIdx) => {
                  const [ymin, xmin, ymax, xmax] = hasCalibrationDelta
                    ? transformBox(rawBox, calDx, calDy, calScaleY / 100)
                    : rawBox;

                  return (
                    <div
                      key={`${ann.id}-${segIdx}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`標記 ${index + 1} ${meta.label}：${ann.original || '選取區域'}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectAnnotation(ann.id);
                        }
                      }}
                      onPointerDown={(e) => {
                        if (drawMode) return;
                        e.stopPropagation();
                        onSelectAnnotation(ann.id);
                        stageRef.current?.setPointerCapture(e.pointerId);
                        setDrag({
                          kind: 'move',
                          id: ann.id,
                          segIdx,
                          startX: e.clientX,
                          startY: e.clientY,
                          origBoxes: rawBoxes,
                        });
                      }}
                      style={{
                        top: `${ymin / 10}%`,
                        left: `${xmin / 10}%`,
                        height: `${(ymax - ymin) / 10}%`,
                        width: `${(xmax - xmin) / 10}%`,
                        backgroundColor: selected ? meta.bgSoft : 'rgba(255,255,255,0.04)',
                        borderColor: meta.border,
                        boxShadow: selected ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${meta.color}` : 'none',
                      }}
                      className={`absolute box-border cursor-move border-2 transition-colors ${
                        selected ? 'z-20' : 'z-10 hover:bg-black/5'
                      }`}
                    >
                      {/* Number badge on first segment (and compact sub-dot on wrapped lines) */}
                      {segIdx === 0 ? (
                        <span
                          style={{ backgroundColor: meta.color }}
                          className="tabular-nums pointer-events-none absolute -left-0.5 -top-5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-t px-1 text-[11px] font-bold text-white"
                        >
                          {index + 1}
                        </span>
                      ) : (
                        <span
                          style={{ backgroundColor: meta.color }}
                          className="tabular-nums pointer-events-none absolute -left-0.5 -top-4 inline-flex h-4 items-center justify-center rounded-t px-1 text-[9px] font-bold text-white opacity-85"
                        >
                          {index + 1}續
                        </span>
                      )}

                      {/* Bottom-right resize handle when selected */}
                      {selected && !drawMode && (
                        <div
                          title="拖曳調整標記框大小"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            stageRef.current?.setPointerCapture(e.pointerId);
                            setDrag({
                              kind: 'resize',
                              id: ann.id,
                              segIdx,
                              startX: e.clientX,
                              startY: e.clientY,
                              origBoxes: rawBoxes,
                            });
                          }}
                          style={{ backgroundColor: meta.color }}
                          className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white"
                        />
                      )}
                    </div>
                  );
                });
              })}

            {/* Live manual draw preview box */}
            {draftBox && (
              <div
                style={draftBox}
                className="pointer-events-none absolute z-30 border-2 border-dashed border-redpen bg-redpen/15"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
