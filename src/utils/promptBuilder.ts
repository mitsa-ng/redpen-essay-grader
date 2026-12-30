import type { RubricConfig } from '../types/grading';

export interface PromptBuildOptions {
  imageWidth?: number;
  imageHeight?: number;
  hasCoordinateRuler?: boolean;
}

export function computeRubricTotal(rubric: RubricConfig): number {
  return rubric.criteria.reduce(
    (sum, item) => sum + (Number.isFinite(item.maxScore) ? Math.max(0, item.maxScore) : 0),
    0
  );
}

export function buildGradingPrompt(
  rubric: RubricConfig,
  options: PromptBuildOptions = {}
): string {
  const validCriteria = rubric.criteria.filter((c) => c.name.trim().length > 0);
  const totalMax = computeRubricTotal(rubric);

  const rubricLines =
    validCriteria.length > 0
      ? validCriteria
          .map(
            (c, idx) =>
              `${idx + 1}. ${c.name.trim()}（滿分 ${c.maxScore} 分）：${
                c.description.trim() || '依該向度表現給分並簡述原因'
              }`
          )
          .join('\n')
      : '1. 綜合表現（滿分 100 分）：依內容、文法、拼字與結構綜合給分';

  const criteriaExample = (
    validCriteria.length > 0
      ? validCriteria
      : [{ id: 'default', name: '綜合表現', maxScore: 100, description: '' }]
  )
    .map(
      (c) =>
        `    {"name": ${JSON.stringify(c.name.trim())}, "score": ${Math.round(c.maxScore * 0.8 * 10) / 10}, "maxScore": ${c.maxScore}, "comment": "簡潔繁體中文評語"}`
    )
    .join(',\n');

  const extraBlock = rubric.extraInstructions.trim()
    ? `\n【額外批改要求】\n${rubric.extraInstructions.trim()}\n`
    : '';

  const dimHint =
    options.imageWidth && options.imageHeight
      ? `（本圖尺寸為寬 ${options.imageWidth}px × 高 ${options.imageHeight}px，請嚴格包含圖片上下留白與中間所有空白段落來計算 0–1000 比例）`
      : '';

  const rulerHint = options.hasCoordinateRuler
    ? '2. 圖片左側與上方已標示紅色的 100–900 座標刻度與淡紅參考格線，請直接對照這些刻度讀取每個字詞所在的精確 Y 與 X 座標，避免下半段產生位移。'
    : '2. 請嚴格以整張圖片左上角 [0, 0] 到右下角 [1000, 1000] 的比例定位，勿忽略圖片中的空白間隔。';

  return [
    `你是一位專業的${rubric.language || '英語'}作文閱卷老師。請仔細閱讀附圖中的學生作文${dimHint}，嚴格依照以下評分標準與配分進行批改，並標出圖片上每一處需要修正的錯誤或值得稱讚的佳句及其精確座標。`,
    '',
    `【評分標準與配分（總分 ${totalMax || 100} 分）】`,
    rubricLines,
    extraBlock,
    '【座標與跨行標記規則（務必嚴格遵守）】',
    '1. 每個座標框格式為 `[ymin, xmin, ymax, xmax]`，採用 0 到 1000 的整數正規化座標。',
    rulerHint,
    '3. **跨行（換行）務必拆成多個框**：每筆標記請使用 `"boxes_2d": [[ymin, xmin, ymax, xmax], ...]`。若該錯誤片語在同一行，放 1 個框；若跨越 2 行（換行），務必拆成 2 個框分別緊密框住上一行末尾與下一行開頭的字詞，不可用一個大框或漏框其中一行。',
    '4. 每處標記請精準框住關鍵錯誤字詞（建議 1 至 5 個字），避免一次框整行或整句。',
    '5. `type` 僅限四種值：',
    '   - "spelling"：拼字或大小寫錯誤',
    '   - "grammar"：文法、時態、單複數、詞性或標點錯誤',
    '   - "semantic"：語意不通、中式英文、用字不精確或銜接問題',
    '   - "praise"：用字精準或句型優美的佳句亮點（可選，最多 2 處）',
    '6. 所有 `comment`、`explanation` 與 `overallFeedback` 請使用簡潔清晰的繁體中文。',
    '7. 請「只輸出」一個標準 ```json 程式碼區塊，不要附加其他開場白或結尾說明。',
    '',
    '【輸出 JSON 格式範例】',
    '```json',
    '{',
    '  "rubricScores": [',
    criteriaExample,
    '  ],',
    `  "totalScore": ${Math.round((totalMax || 100) * 0.8 * 10) / 10},`,
    '  "overallFeedback": "整體總評與最優先的改進建議（2 至 4 句繁體中文）",',
    '  "annotations": [',
    '    {',
    '      "type": "spelling",',
    '      "original": "recieved",',
    '      "suggestion": "received",',
    '      "explanation": "ei 與 ie 拼字顛倒",',
    '      "boxes_2d": [[210, 340, 236, 435]]',
    '    },',
    '    {',
    '      "type": "semantic",',
    '      "original": "deem the campus safety their top priority",',
    '      "suggestion": "make campus safety their top priority",',
    '      "explanation": "跨行範例：上一行末尾的 deem 與下一行開頭各給一個框",',
    '      "boxes_2d": [[118, 860, 142, 965], [145, 42, 169, 640]]',
    '    }',
    '  ]',
    '}',
    '```',
  ].join('\n');
}
