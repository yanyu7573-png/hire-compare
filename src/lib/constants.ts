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

export interface PlanLimits {
  weekly_quota: number;        // 0 = uses total_quota instead (free plan)
  total_quota: number;         // lifetime quota for free plan only
  jd_enhance: boolean;         // AI JD enhancement
  dimension_recommend: boolean; // AI dimension recommendation
  custom_weights: boolean;
  export: boolean;
  web_research: boolean;
  ai_chat: boolean;
  price_monthly: number;
  label: string;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    weekly_quota: 0,
    total_quota: 10,
    jd_enhance: false,
    dimension_recommend: false,
    custom_weights: false,
    export: false,
    web_research: false,
    ai_chat: false,
    price_monthly: 0,
    label: '免费版',
  },
  basic: {
    weekly_quota: 15,
    total_quota: 0,
    jd_enhance: true,
    dimension_recommend: true,
    custom_weights: true,
    export: false,
    web_research: false,
    ai_chat: false,
    price_monthly: 29,
    label: '基础版',
  },
  pro: {
    weekly_quota: 50,
    total_quota: 0,
    jd_enhance: true,
    dimension_recommend: true,
    custom_weights: true,
    export: true,
    web_research: false,
    ai_chat: true,
    price_monthly: 79,
    label: '专业版',
  },
  enterprise: {
    weekly_quota: 70,
    total_quota: 0,
    jd_enhance: true,
    dimension_recommend: true,
    custom_weights: true,
    export: true,
    web_research: true,
    ai_chat: true,
    price_monthly: 199,
    label: '企业版',
  },
};

export const QUOTA_PACKS = [
  { amount: 10, price: 9, label: '10 额度' },
  { amount: 30, price: 19, label: '30 额度' },
  { amount: 50, price: 29, label: '50 额度' },
] as const;

export const CHAT_MODEL: Record<PlanTier, string> = {
  free: '',
  basic: 'claude-haiku-4-5-20251001',
  pro: 'claude-haiku-4-5-20251001',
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
  let weightedSum = 0;
  let effectiveWeight = 0;

  for (const [key, weight] of Object.entries(weights)) {
    if (scores[key] !== undefined) {
      weightedSum += scores[key] * weight;
      effectiveWeight += weight;
    }
  }

  if (effectiveWeight === 0) return 0;
  return Math.round(weightedSum / effectiveWeight);
}

/** 检测候选人评分的维度 key 与当前维度配置是否不匹配（即评分已过时） */
export function isScoreStale(
  scores: Record<string, number>,
  dimensions: DimensionConfig[]
): boolean {
  return dimensions.some((d) => !(d.key in scores));
}
