export type PlanTier = 'free' | 'basic' | 'pro' | 'enterprise';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan_tier: PlanTier;
  plan_expires_at: string | null;
  quota_used: number;
  quota_reset_at: string;
  bonus_quota: number;
  stripe_customer_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  user_id: string;
  out_trade_no: string;
  payjs_order_id: string | null;
  order_type: 'plan' | 'quota';
  plan_tier: Exclude<PlanTier, 'free'> | null;
  months: number;
  total_fee: number;
  quota_amount: number | null;
  status: 'pending' | 'paid' | 'expired';
  pay_type: 'wechat' | 'alipay' | null;
  paid_at: string | null;
  created_at: string;
}

export interface DimensionConfig {
  key: string;
  label: string;
  description?: string;
}

export type DimensionWeights = Record<string, number>;

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  job_description: string | null;
  jd_parsed: JDParsed | null;
  dimensions: DimensionConfig[];
  dimension_weights: DimensionWeights;
  jd_enhanced: boolean;
  jd_industry_insights: string | null;
  created_at: string;
  updated_at: string;
}

export interface JDParsed {
  title: string;
  company: string;
  requirements: string[];
  responsibilities: string[];
  preferred: string[];
  salary_range: string | null;
  location: string | null;
}

export type CandidateScores = Record<string, number>;

export type CandidateScoreReasons = Record<string, string>;

export interface ParsedResume {
  name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  summary: string | null;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: string[];
  projects: ProjectEntry[];
  certifications: string[];
  languages: string[];
  salary_expectation: string | null;
}

export interface EducationEntry {
  school: string;
  degree: string;
  major: string;
  start_date: string | null;
  end_date: string | null;
  gpa: string | null;
}

export interface ExperienceEntry {
  company: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  description: string;
  highlights: string[];
}

export interface ProjectEntry {
  name: string;
  description: string;
  technologies: string[];
  url: string | null;
}

export interface Candidate {
  id: string;
  project_id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  raw_text: string | null;
  parsed_data: ParsedResume | null;
  ai_scores: CandidateScores | null;
  ai_score_reasons: CandidateScoreReasons | null;
  ai_summary: string | null;
  highlights: string[];
  research_data: ResearchData | null;
  status: 'uploading' | 'parsing' | 'scoring' | 'ready' | 'error';
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResearchData {
  sources: { url: string; title: string; snippet: string }[];
  summary: string;
  confidence_score: number;
  researched_at: string;
}

export interface Comparison {
  id: string;
  project_id: string;
  name: string;
  candidate_ids: string[];
  weights_snapshot: DimensionWeights;
  results_snapshot: ComparisonResult[];
  created_at: string;
}

export interface ComparisonResult {
  candidate_id: string;
  candidate_name: string;
  scores: CandidateScores;
  weighted_total: number;
  rank: number;
  highlights: string[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface PageContext {
  path: string;
  project?: Project;
  candidates?: Candidate[];
  extra?: Record<string, any>;
}

export interface Subscription {
  id: string;
  user_id: string;
  stripe_subscription_id: string;
  plan_tier: PlanTier;
  status: 'active' | 'canceled' | 'past_due' | 'trialing';
  current_period_start: string;
  current_period_end: string;
  created_at: string;
  updated_at: string;
}

