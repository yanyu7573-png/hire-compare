-- Add AI JD enhancement fields to projects table
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS jd_enhanced boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS jd_industry_insights text;
