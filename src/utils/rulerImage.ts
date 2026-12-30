/**
 * Generates a temporary copy of the essay image with unobtrusive 0-1000 coordinate
 * ruler ticks and ultra-light 100-unit guide lines so multimodal AI models can read
 * exact [ymin, xmin, ymax, xmax] positions even on tall handwritten essays.
 *
 * The output has the EXACT same pixel dimensions as the original image, so the
 * returned 0-1000 coordinates map 1:1 back onto the clean original image.
 */
export async function renderImageWithCoordinateRuler(
  dataUrl: string
): Promise<{ base64: string; mimeType: string }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('無法載入圖片以繪製座標刻度'));
    el.src = dataUrl;
  });

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('無法初始化座標刻度畫布');

  ctx.drawImage(img, 0, 0, w, h);

  const fontSize = Math.max(11, Math.min(18, Math.round(Math.min(w, h) * 0.018)));
  ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;

  // Draw ultra-faint 100-unit grid lines + crisp edge ticks (100..900)
  for (let v = 100; v <= 900; v += 100) {
    const y = Math.round((v / 1000) * h);
    const x = Math.round((v / 1000) * w);

    // Horizontal guide line
    ctx.strokeStyle = 'rgba(184, 50, 39, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    // Vertical guide line
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();

    // Left edge Y label pill
    const yLabel = String(v);
    const yPadW = Math.round(fontSize * 2.3);
    const yPadH = Math.round(fontSize * 1.25);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(2, Math.max(0, y - yPadH / 2), yPadW, yPadH);
    ctx.fillStyle = 'rgba(184, 50, 39, 0.9)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(yLabel, 5, y);

    // Top edge X label pill
    const xPadW = Math.round(fontSize * 2.3);
    const xPadH = Math.round(fontSize * 1.25);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.max(0, x - xPadW / 2), 2, xPadW, xPadH);
    ctx.fillStyle = 'rgba(184, 50, 39, 0.9)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(yLabel, x, 4);
  }

  const outDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  return {
    base64: outDataUrl.replace(/^data:image\/jpeg;base64,/, ''),
    mimeType: 'image/jpeg',
  };
}
