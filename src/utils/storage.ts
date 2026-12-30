import type { RubricConfig } from '../types/grading';

const PRESETS_KEY = 'redpen_rubric_presets_v1';
const ACTIVE_RUBRIC_KEY = 'redpen_active_rubric_v1';

export function createStarterRubric(): RubricConfig {
  return {
    id: 'starter-gsat-20',
    title: '高中英文作文（20 分制）',
    language: '英語',
    extraInstructions: '請特別留意時態一致性與主詞動詞一致，並用繁體中文說明修正原因。',
    criteria: [
      {
        id: 'c-content',
        name: '內容',
        maxScore: 5,
        description: '主題切合題意、細節具體充實、論點清楚。',
      },
      {
        id: 'c-org',
        name: '組織',
        maxScore: 5,
        description: '段落分明、起承轉合自然、轉折詞運用得當。',
      },
      {
        id: 'c-grammar',
        name: '文法句構',
        maxScore: 5,
        description: '句型有變化、時態與文法正確、標點恰當。',
      },
      {
        id: 'c-vocab',
        name: '字彙拼字',
        maxScore: 5,
        description: '用字精確多樣、拼字與大小寫正確。',
      },
    ],
  };
}

export function loadRubricPresets(): RubricConfig[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) {
      const starter = [createStarterRubric()];
      localStorage.setItem(PRESETS_KEY, JSON.stringify(starter));
      return starter;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as RubricConfig[];
    }
  } catch {
    // Ignore corrupt localStorage and fall back to starter
  }
  return [createStarterRubric()];
}

export function saveRubricPresets(presets: RubricConfig[]): void {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveRubric(): RubricConfig {
  try {
    const raw = localStorage.getItem(ACTIVE_RUBRIC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RubricConfig;
      if (parsed && Array.isArray(parsed.criteria)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to first preset
  }
  const presets = loadRubricPresets();
  return presets[0] ?? createStarterRubric();
}

export function saveActiveRubric(rubric: RubricConfig): void {
  try {
    localStorage.setItem(ACTIVE_RUBRIC_KEY, JSON.stringify(rubric));
  } catch {
    // Ignore storage quota errors
  }
}
