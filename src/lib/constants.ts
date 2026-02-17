import { DimensionConfig, DimensionWeights, PlanTier } from '@/types';

export const DEFAULT_DIMENSIONS: DimensionConfig[] = [
  { key: 'education', label: '教育背景' },
  { key: 'experience', label: '工作经验' },
  { key: 'skills', label: '技能匹配' },
  { key: 'projects', label: '项目经历' },
  { key: 'salary', label: '薪资匹配' },
  { key: 'culture_fit', label: '文化契合' },
  { key: 'certifications', label: '证书资质' },
  { key: 'languages', label: '语言能力' },
];

export const DEFAULT_WEIGHTS: DimensionWeights = {
  education: 15,
  experience: 25,
  skills: 20,
  projects: 15,
  salary: 5,
  culture_fit: 10,
  certifications: 5,
  languages: 5,
};

export const PLAN_LIMITS: Record<PlanTier, {
  max_candidates_total: number;
  custom_weights: boolean;
  web_research: boolean;
  export: boolean;
  ai_chat: boolean;
  price_monthly: number;
  label: string;
}> = {
  free: {
    max_candidates_total: 10,
    custom_weights: false,
    web_research: false,
    export: false,
    ai_chat: false,
    price_monthly: 0,
    label: '免费版',
  },
  basic: {
    max_candidates_total: 50,
    custom_weights: true,
    web_research: false,
    export: true,
    ai_chat: true,
    price_monthly: 29,
    label: '基础版',
  },
  pro: {
    max_candidates_total: 200,
    custom_weights: true,
    web_research: true,
    export: true,
    ai_chat: true,
    price_monthly: 79,
    label: '专业版',
  },
  enterprise: {
    max_candidates_total: 1000,
    custom_weights: true,
    web_research: true,
    export: true,
    ai_chat: true,
    price_monthly: 199,
    label: '企业版',
  },
};

export const CHAT_MODEL: Record<PlanTier, string> = {
  free: '',
  basic: 'claude-haiku-4-5-20251001',
  pro: 'claude-sonnet-4-5-20250929',
  enterprise: 'claude-sonnet-4-5-20250929',
};

export const SCORE_COLORS = {
  excellent: { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300' },
  good: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300' },
  average: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300' },
  poor: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300' },
} as const;

export function getScoreColor(score: number) {
  if (score > 85) return SCORE_COLORS.excellent;
  if (score >= 70) return SCORE_COLORS.good;
  if (score >= 50) return SCORE_COLORS.average;
  return SCORE_COLORS.poor;
}

export function calculateWeightedScore(
  scores: Record<string, number>,
  weights: DimensionWeights
): number {
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  if (totalWeight === 0) return 0;

  let weightedSum = 0;
  for (const [key, weight] of Object.entries(weights)) {
    const score = scores[key] ?? 0;
    weightedSum += score * weight;
  }
  return Math.round(weightedSum / totalWeight);
}
