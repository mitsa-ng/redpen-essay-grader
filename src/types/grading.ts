export type AiProvider = 'chatgpt' | 'claude' | 'gemini';

export type AnnotationType = 'spelling' | 'grammar' | 'semantic' | 'praise';

/** Normalized 0-1000 bounding box: [ymin, xmin, ymax, xmax] */
export type Box2D = [number, number, number, number];

export interface RubricCriterion {
  id: string;
  name: string;
  maxScore: number;
  description: string;
}

export interface RubricConfig {
  id: string;
  title: string;
  language: string;
  extraInstructions: string;
  criteria: RubricCriterion[];
}

export interface CriterionScore {
  criterionId: string;
  name: string;
  score: number;
  maxScore: number;
  comment: string;
}

export interface EssayAnnotation {
  id: string;
  type: AnnotationType;
  original: string;
  suggestion: string;
  explanation: string;
  /** Primary bounding box (kept in sync with boxes[0]) */
  box2d: Box2D;
  /** One or more normalized 0-1000 boxes (multiple when a phrase wraps across lines) */
  boxes: Box2D[];
}

export interface GradingResult {
  rubricScores: CriterionScore[];
  totalScore: number;
  maxTotalScore: number;
  overallFeedback: string;
  annotations: EssayAnnotation[];
  rawJson?: string;
  provider?: AiProvider;
  gradedAt?: string;
}

export interface EssayImageItem {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  base64: string;
  width: number;
  height: number;
  result: GradingResult | null;
  activeJobId: string | null;
  jobStatus: string | null;
  jobMessage: string | null;
}

export interface BridgeStatus {
  running: boolean;
  port: number;
  extensionConnected: boolean;
  extensionLastSeenMs: number | null;
  extensionVersion: string | null;
}

export interface BridgeJobEvent {
  jobId: string;
  status: string;
  message: string | null;
  rawResponse: string | null;
}

export const ANNOTATION_META: Record<
  AnnotationType,
  { label: string; shortTag: string; color: string; bgSoft: string; border: string }
> = {
  spelling: {
    label: '拼字',
    shortTag: 'SPE',
    color: '#C93326',
    bgSoft: 'rgba(201, 51, 38, 0.14)',
    border: '#C93326',
  },
  grammar: {
    label: '文法',
    shortTag: 'GRA',
    color: '#B85D00',
    bgSoft: 'rgba(184, 93, 0, 0.14)',
    border: '#B85D00',
  },
  semantic: {
    label: '語意用字',
    shortTag: 'SEM',
    color: '#1B5E9E',
    bgSoft: 'rgba(27, 94, 158, 0.14)',
    border: '#1B5E9E',
  },
  praise: {
    label: '佳句亮點',
    shortTag: 'GOOD',
    color: '#1C7447',
    bgSoft: 'rgba(28, 116, 71, 0.14)',
    border: '#1C7447',
  },
};

export const PROVIDER_META: Record<
  AiProvider,
  { name: string; url: string; shortHint: string }
> = {
  gemini: {
    name: 'Gemini',
    url: 'https://gemini.google.com/app',
    shortHint: '座標定位最準',
  },
  chatgpt: {
    name: 'ChatGPT',
    url: 'https://chatgpt.com/',
    shortHint: '英語評語詳盡',
  },
  claude: {
    name: 'Claude',
    url: 'https://claude.ai/new',
    shortHint: '語意分析細膩',
  },
};
