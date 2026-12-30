import type {
  AiProvider,
  AnnotationType,
  Box2D,
  CriterionScore,
  EssayAnnotation,
  GradingResult,
  RubricConfig,
} from '../types/grading';

const VALID_TYPES = new Set<AnnotationType>(['spelling', 'grammar', 'semantic', 'praise']);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeBox(raw: unknown): Box2D {
  let nums: number[] = [];
  if (Array.isArray(raw)) {
    nums = raw.map((v) => Number(v)).filter((v) => Number.isFinite(v));
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('ymin' in obj && 'xmin' in obj && 'ymax' in obj && 'xmax' in obj) {
      nums = [Number(obj.ymin), Number(obj.xmin), Number(obj.ymax), Number(obj.xmax)];
    } else if ('y' in obj && 'x' in obj && 'height' in obj && 'width' in obj) {
      const y = Number(obj.y);
      const x = Number(obj.x);
      nums = [y, x, y + Number(obj.height), x + Number(obj.width)];
    }
  }

  if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n))) {
    // Fallback box near top-left so teacher can immediately see and drag it
    return [60, 60, 110, 260];
  }

  // If AI output 0..1 normalized floats, scale up to 0..1000
  const maxVal = Math.max(...nums);
  const scaled = maxVal > 0 && maxVal <= 1.05 ? nums.map((n) => n * 1000) : nums;

  let [ymin, xmin, ymax, xmax] = scaled.map((n) => clamp(Math.round(n), 0, 1000));

  if (ymin > ymax) [ymin, ymax] = [ymax, ymin];
  if (xmin > xmax) [xmin, xmax] = [xmax, xmin];

  // Guarantee minimum visible box size
  const minH = 16;
  const minW = 20;
  if (ymax - ymin < minH) {
    ymax = clamp(ymin + minH, minH, 1000);
    ymin = clamp(ymax - minH, 0, 1000 - minH);
  }
  if (xmax - xmin < minW) {
    xmax = clamp(xmin + minW, minW, 1000);
    xmin = clamp(xmax - minW, 0, 1000 - minW);
  }

  return [ymin, xmin, ymax, xmax];
}

function normalizeBoxes(item: Record<string, unknown>): Box2D[] {
  const multiRaw = item.boxes_2d ?? item.boxes2d ?? item.boxes;
  if (Array.isArray(multiRaw) && multiRaw.length > 0) {
    if (Array.isArray(multiRaw[0]) || (multiRaw[0] && typeof multiRaw[0] === 'object')) {
      return multiRaw.map((b) => normalizeBox(b));
    }
    return [normalizeBox(multiRaw)];
  }
  const singleRaw = item.box_2d ?? item.box2d ?? item.bbox ?? item.coordinates ?? item.box;
  return [normalizeBox(singleRaw)];
}

function normalizeType(raw: unknown): AnnotationType {
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    if (VALID_TYPES.has(lower as AnnotationType)) {
      return lower as AnnotationType;
    }
    if (lower.includes('spell')) return 'spelling';
    if (lower.includes('gram')) return 'grammar';
    if (lower.includes('sem') || lower.includes('vocab') || lower.includes('word') || lower.includes('style')) {
      return 'semantic';
    }
    if (lower.includes('praise') || lower.includes('good') || lower.includes('strength')) {
      return 'praise';
    }
  }
  return 'grammar';
}

function stripTrailingCommas(jsonText: string): string {
  return jsonText.replace(/,\s*([}\]])/g, '$1');
}

export function extractJsonCandidate(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('回覆內容為空，請確認 AI 已完成輸出。');
  }

  // Layer 1: fenced ```json ... ``` or ``` ... ``` block (prefer last valid block)
  const fenceMatches = Array.from(trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi));
  for (let i = fenceMatches.length - 1; i >= 0; i--) {
    const candidate = fenceMatches[i][1].trim();
    if (candidate.startsWith('{') || candidate.startsWith('[')) {
      return stripTrailingCommas(candidate);
    }
  }

  // Layer 2: outermost JSON object or array (whichever starts first)
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');

  const hasValidObject = firstBrace !== -1 && lastBrace > firstBrace;
  const hasValidArray = firstBracket !== -1 && lastBracket > firstBracket;

  if (hasValidArray && (!hasValidObject || firstBracket < firstBrace)) {
    return stripTrailingCommas(trimmed.slice(firstBracket, lastBracket + 1));
  }

  if (hasValidObject) {
    return stripTrailingCommas(trimmed.slice(firstBrace, lastBrace + 1));
  }

  throw new Error('在 AI 回覆中找不到 JSON 格式區塊，請確認回覆完整後再試。');
}

export function parseGradingResponse(
  rawText: string,
  rubric: RubricConfig,
  provider?: AiProvider
): GradingResult {
  const jsonStr = extractJsonCandidate(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`JSON 格式解析失敗：${detail}`);
  }

  let rawAnnotations: unknown[] = [];
  let rawRubricScores: unknown[] = [];
  let overallFeedback = '';

  if (Array.isArray(parsed)) {
    rawAnnotations = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.annotations)) {
      rawAnnotations = obj.annotations;
    } else if (Array.isArray(obj.errors)) {
      rawAnnotations = obj.errors;
    } else if (Array.isArray(obj.markings)) {
      rawAnnotations = obj.markings;
    }

    if (Array.isArray(obj.rubricScores)) {
      rawRubricScores = obj.rubricScores;
    } else if (Array.isArray(obj.scores)) {
      rawRubricScores = obj.scores;
    } else if (Array.isArray(obj.rubric_scores)) {
      rawRubricScores = obj.rubric_scores;
    }

    if (typeof obj.overallFeedback === 'string') {
      overallFeedback = obj.overallFeedback.trim();
    } else if (typeof obj.overall_feedback === 'string') {
      overallFeedback = obj.overall_feedback.trim();
    } else if (typeof obj.summary === 'string') {
      overallFeedback = obj.summary.trim();
    }
  } else {
    throw new Error('回傳的 JSON 必須是物件或標記陣列。');
  }

  const annotations: EssayAnnotation[] = rawAnnotations
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const boxes = normalizeBoxes(item);
      return {
        id: `ann-${Date.now()}-${idx}`,
        type: normalizeType(item.type ?? item.category),
        original: typeof item.original === 'string' ? item.original.trim() : '',
        suggestion: typeof item.suggestion === 'string' ? item.suggestion.trim() : '',
        explanation:
          typeof item.explanation === 'string'
            ? item.explanation.trim()
            : typeof item.comment === 'string'
              ? item.comment.trim()
              : '',
        box2d: boxes[0],
        boxes,
      };
    });

  // Reconcile rubric scores against user's configured rubric criteria
  const parsedScoresList = rawRubricScores
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      name: typeof s.name === 'string' ? s.name.trim() : '',
      score: Number(s.score),
      maxScore: Number(s.maxScore ?? s.max_score),
      comment: typeof s.comment === 'string' ? s.comment.trim() : '',
    }));

  const configuredCriteria = rubric.criteria.filter((c) => c.name.trim().length > 0);
  const rubricScores: CriterionScore[] =
    configuredCriteria.length > 0
      ? configuredCriteria.map((criterion, idx) => {
          const matched =
            parsedScoresList.find(
              (s) =>
                s.name.toLowerCase() === criterion.name.trim().toLowerCase() ||
                s.name.includes(criterion.name.trim()) ||
                criterion.name.trim().includes(s.name)
            ) ?? parsedScoresList[idx];

          const rawVal = matched && Number.isFinite(matched.score) ? matched.score : 0;
          const clamped = clamp(Math.round(rawVal * 10) / 10, 0, criterion.maxScore);
          return {
            criterionId: criterion.id,
            name: criterion.name.trim(),
            score: clamped,
            maxScore: criterion.maxScore,
            comment: matched?.comment ?? '',
          };
        })
      : parsedScoresList.map((s, idx) => {
          const maxScore = Number.isFinite(s.maxScore) && s.maxScore > 0 ? s.maxScore : 100;
          const score = clamp(Number.isFinite(s.score) ? s.score : 0, 0, maxScore);
          return {
            criterionId: `parsed-${idx}`,
            name: s.name || `項目 ${idx + 1}`,
            score,
            maxScore,
            comment: s.comment,
          };
        });

  const totalScore = Math.round(rubricScores.reduce((acc, s) => acc + s.score, 0) * 10) / 10;
  const maxTotalScore = Math.round(rubricScores.reduce((acc, s) => acc + s.maxScore, 0) * 10) / 10;

  return {
    rubricScores,
    totalScore,
    maxTotalScore,
    overallFeedback,
    annotations,
    rawJson: jsonStr,
    provider,
    gradedAt: new Date().toISOString(),
  };
}
