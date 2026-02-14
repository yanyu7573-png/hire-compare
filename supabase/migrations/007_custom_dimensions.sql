ALTER TABLE projects
ADD COLUMN dimensions jsonb NOT NULL DEFAULT '[
  {"key":"education","label":"教育背景"},
  {"key":"experience","label":"工作经验"},
  {"key":"skills","label":"技能匹配"},
  {"key":"projects","label":"项目经历"},
  {"key":"salary","label":"薪资匹配"},
  {"key":"culture_fit","label":"文化契合"},
  {"key":"certifications","label":"证书资质"},
  {"key":"languages","label":"语言能力"}
]'::jsonb;
