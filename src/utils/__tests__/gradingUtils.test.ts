import { describe, expect, it } from 'vitest';
import { buildGradingPrompt, computeRubricTotal } from '../promptBuilder';
import { extractJsonCandidate, parseGradingResponse } from '../responseParser';
import { createStarterRubric } from '../storage';

describe('promptBuilder', () => {
  it('computes total score from criteria', () => {
    const rubric = createStarterRubric();
    expect(computeRubricTotal(rubric)).toBe(20);
  });

  it('embeds custom rubric criteria, weights, and 0-1000 coordinate rules', () => {
    const rubric = createStarterRubric();
    rubric.criteria[0].name = '論點深度';
    rubric.criteria[0].maxScore = 10;
    const prompt = buildGradingPrompt(rubric);

    expect(prompt).toContain('論點深度（滿分 10 分）');
    expect(prompt).toContain('總分 25 分');
    expect(prompt).toContain('[ymin, xmin, ymax, xmax]');
    expect(prompt).toContain('0 到 1000');
  });
});

describe('responseParser', () => {
  it('extracts JSON from markdown code fences with surrounding prose', () => {
    const raw = `好的，以下是批改結果：
\`\`\`json
{
  "rubricScores": [
    {"name": "內容", "score": 4.5, "maxScore": 5, "comment": "主題清楚"},
  ],
  "overallFeedback": "結構完整，注意時態。",
  "annotations": [
    {
      "type": "spelling",
      "original": "recieved",
      "suggestion": "received",
      "explanation": "拼字錯誤",
      "box_2d": [200, 100, 240, 300]
    }
  ]
}
\`\`\`
希望對您有幫助！`;

    const extracted = extractJsonCandidate(raw);
    expect(extracted.startsWith('{')).toBe(true);

    const rubric = createStarterRubric();
    const result = parseGradingResponse(raw, rubric, 'gemini');
    expect(result.annotations).toHaveLength(1);
    expect(result.annotations[0].type).toBe('spelling');
    expect(result.annotations[0].box2d).toEqual([200, 100, 240, 300]);
    expect(result.rubricScores[0].score).toBe(4.5);
    expect(result.totalScore).toBe(4.5);
    expect(result.maxTotalScore).toBe(20);
  });

  it('normalizes 0-1 float boxes, inverted coordinates, and out-of-range scores', () => {
    const rubric = createStarterRubric();
    const raw = JSON.stringify({
      rubricScores: [
        { name: '內容', score: 99, maxScore: 5, comment: '超出上限應截斷' },
        { name: '組織', score: -2, maxScore: 5, comment: '低於下限應截斷' },
      ],
      annotations: [
        {
          type: 'Grammar',
          original: 'go yesterday',
          suggestion: 'went yesterday',
          explanation: '過去式',
          box_2d: [0.4, 0.5, 0.3, 0.2], // inverted + 0..1 float
        },
      ],
    });

    const result = parseGradingResponse(raw, rubric, 'chatgpt');
    expect(result.rubricScores[0].score).toBe(5);
    expect(result.rubricScores[1].score).toBe(0);
    expect(result.totalScore).toBe(5);
    expect(result.annotations[0].box2d).toEqual([300, 200, 400, 500]);
  });

  it('supports bare annotations array fallback', () => {
    const rubric = createStarterRubric();
    const raw = JSON.stringify([
      {
        type: 'semantic',
        original: 'open the light',
        suggestion: 'turn on the light',
        explanation: '中式英文',
        box_2d: [120, 150, 150, 420],
      },
    ]);

    const result = parseGradingResponse(raw, rubric, 'claude');
    expect(result.annotations).toHaveLength(1);
    expect(result.annotations[0].type).toBe('semantic');
    expect(result.rubricScores).toHaveLength(4);
  });

  it('supports multi-line boxes_2d for wrapped phrases', () => {
    const rubric = createStarterRubric();
    const raw = JSON.stringify({
      annotations: [
        {
          type: 'semantic',
          original: 'deem the campus safety',
          suggestion: 'make campus safety',
          explanation: '跨行標記測試',
          boxes_2d: [
            [118, 860, 142, 965],
            [145, 42, 169, 640],
          ],
        },
      ],
    });
    const result = parseGradingResponse(raw, rubric, 'gemini');
    expect(result.annotations).toHaveLength(1);
    expect(result.annotations[0].boxes).toHaveLength(2);
    expect(result.annotations[0].boxes[1]).toEqual([145, 42, 169, 640]);
  });

  it('throws clear error on empty or non-JSON text', () => {
    const rubric = createStarterRubric();
    expect(() => parseGradingResponse('', rubric)).toThrow(/為空/);
    expect(() => parseGradingResponse('這裡沒有任何格式', rubric)).toThrow(/找不到 JSON/);
  });
});
