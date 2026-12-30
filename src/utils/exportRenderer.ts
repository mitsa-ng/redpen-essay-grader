import { ANNOTATION_META, type EssayImageItem, type GradingResult } from '../types/grading';

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('無法載入原始作文圖片以進行匯出。'));
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  const lines: string[] = [];
  const paragraphs = text.split(/\r?\n/);

  for (const para of paragraphs) {
    let current = '';
    for (const ch of Array.from(para)) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Renders a high-resolution composite PNG containing:
 * - Left: original essay image with crisp 0-1000 coordinate bounding boxes and numbered badges
 * - Right: rubric scorecard, total score, overall feedback, and numbered annotation details
 */
export async function renderAnnotatedPngBase64(
  image: EssayImageItem,
  result: GradingResult
): Promise<string> {
  const img = await loadImageElement(image.dataUrl);

  const targetImgW = Math.min(Math.max(img.naturalWidth, 900), 1800);
  const scale = targetImgW / img.naturalWidth;
  const targetImgH = Math.round(img.naturalHeight * scale);

  const padding = 28;
  const sidebarW = 460;
  const gap = 24;
  const canvasW = padding * 2 + targetImgW + gap + sidebarW;

  // Measure sidebar content height first using a temporary canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('無法初始化 Canvas 繪圖環境。');

  const textW = sidebarW - 36;
  let sidebarH = 24 + 44; // Header
  sidebarH += 24 + result.rubricScores.length * 46 + 16; // Rubric rows
  if (result.overallFeedback) {
    mctx.font = '14px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    const fbLines = wrapTextLines(mctx, result.overallFeedback, textW);
    sidebarH += 34 + fbLines.length * 20 + 20;
  }
  sidebarH += 32; // Annotations header
  mctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
  for (const ann of result.annotations) {
    const line1 = wrapTextLines(mctx, `${ann.original || '(選取區域)'} -> ${ann.suggestion || '(保留)'}`, textW - 12);
    const line2 = wrapTextLines(mctx, ann.explanation || '', textW - 12);
    sidebarH += 34 + line1.length * 18 + line2.length * 18 + 16;
  }
  sidebarH += 24;

  const canvasH = padding * 2 + Math.max(targetImgH, sidebarH);

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('無法建立匯出畫布。');

  // Desk background
  ctx.fillStyle = '#F4F1EA';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Essay image sheet
  const imgX = padding;
  const imgY = padding;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(imgX - 1, imgY - 1, targetImgW + 2, targetImgH + 2);
  ctx.drawImage(img, imgX, imgY, targetImgW, targetImgH);

  // Draw annotations on image (supports multi-line boxes)
  result.annotations.forEach((ann, index) => {
    const meta = ANNOTATION_META[ann.type];
    const segs = ann.boxes && ann.boxes.length > 0 ? ann.boxes : [ann.box2d];
    segs.forEach(([ymin, xmin, ymax, xmax], segIdx) => {
      const x = imgX + (xmin / 1000) * targetImgW;
      const y = imgY + (ymin / 1000) * targetImgH;
      const w = Math.max(8, ((xmax - xmin) / 1000) * targetImgW);
      const h = Math.max(8, ((ymax - ymin) / 1000) * targetImgH);

      ctx.fillStyle = meta.bgSoft;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = meta.border;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, w, h);

      if (segIdx === 0) {
        const badgeNum = String(index + 1);
        const badgeW = badgeNum.length > 1 ? 26 : 20;
        const badgeH = 20;
        const bx = Math.max(imgX, x - 2);
        const by = Math.max(imgY, y - badgeH - 2);
        ctx.fillStyle = meta.color;
        ctx.fillRect(bx, by, badgeW, badgeH);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeNum, bx + badgeW / 2, by + badgeH / 2 + 0.5);
      }
    });
  });

  // Right sidebar panel
  const sx = padding + targetImgW + gap;
  const sy = padding;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(sx, sy, sidebarW, canvasH - padding * 2);
  ctx.strokeStyle = '#DFDAD0';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx, sy, sidebarW, canvasH - padding * 2);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let curY = sy + 20;
  const innerX = sx + 18;

  // Title & total score
  ctx.fillStyle = '#1E1D1A';
  ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText('作文批改報告', innerX, curY);

  ctx.fillStyle = '#B83227';
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${result.totalScore} / ${result.maxTotalScore}`, sx + sidebarW - 18, curY - 2);
  ctx.textAlign = 'left';
  curY += 36;

  // Divider
  ctx.fillStyle = '#DFDAD0';
  ctx.fillRect(innerX, curY, textW, 1);
  curY += 14;

  // Rubric breakdown
  for (const item of result.rubricScores) {
    ctx.fillStyle = '#1E1D1A';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(item.name, innerX, curY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#B83227';
    ctx.fillText(`${item.score} / ${item.maxScore}`, sx + sidebarW - 18, curY);
    ctx.textAlign = 'left';
    curY += 20;

    if (item.comment) {
      ctx.fillStyle = '#57534A';
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
      const lines = wrapTextLines(ctx, item.comment, textW).slice(0, 2);
      for (const l of lines) {
        ctx.fillText(l, innerX, curY);
        curY += 16;
      }
    }
    curY += 8;
  }

  // Overall feedback
  if (result.overallFeedback) {
    curY += 4;
    ctx.fillStyle = '#FAF8F4';
    ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    const fbLines = wrapTextLines(ctx, result.overallFeedback, textW - 16);
    const boxH = 28 + fbLines.length * 19;
    ctx.fillRect(innerX, curY, textW, boxH);
    ctx.strokeStyle = '#DFDAD0';
    ctx.strokeRect(innerX, curY, textW, boxH);

    ctx.fillStyle = '#1E1D1A';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText('總評建議', innerX + 10, curY + 8);
    ctx.fillStyle = '#1E1D1A';
    ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    let fy = curY + 26;
    for (const l of fbLines) {
      ctx.fillText(l, innerX + 10, fy);
      fy += 19;
    }
    curY += boxH + 16;
  }

  // Annotations list
  ctx.fillStyle = '#1E1D1A';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(`逐處標記 (${result.annotations.length})`, innerX, curY);
  curY += 24;

  result.annotations.forEach((ann, index) => {
    const meta = ANNOTATION_META[ann.type];
    ctx.fillStyle = meta.color;
    ctx.fillRect(innerX, curY, 20, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(index + 1), innerX + 10, curY + 3);
    ctx.textAlign = 'left';

    ctx.fillStyle = meta.color;
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(`[${meta.label}]`, innerX + 26, curY + 2);
    curY += 22;

    ctx.fillStyle = '#1E1D1A';
    ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
    const pairLines = wrapTextLines(
      ctx,
      `${ann.original || '(已框選區域)'} -> ${ann.suggestion || '(無替換建議)'}`,
      textW - 6
    );
    for (const l of pairLines) {
      ctx.fillText(l, innerX + 4, curY);
      curY += 18;
    }

    if (ann.explanation) {
      ctx.fillStyle = '#57534A';
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif';
      const expLines = wrapTextLines(ctx, ann.explanation, textW - 6);
      for (const l of expLines) {
        ctx.fillText(l, innerX + 4, curY);
        curY += 17;
      }
    }
    curY += 10;
  });

  const dataUrl = canvas.toDataURL('image/png');
  return dataUrl.replace(/^data:image\/png;base64,/, '');
}
