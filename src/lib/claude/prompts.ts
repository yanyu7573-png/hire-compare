export const PARSE_RESUME_PROMPT = `你是一个专业的简历解析助手。请从以下简历文本中提取结构化信息。

请严格按照以下JSON格式返回，不要包含任何其他内容：

{
  "name": "候选人姓名",
  "email": "邮箱（如有）",
  "phone": "电话（如有）",
  "location": "所在城市（如有）",
  "summary": "个人简介/自我评价（如有，限100字内）",
  "education": [
    {
      "school": "学校名称",
      "degree": "学位",
      "major": "专业",
      "start_date": "开始日期",
      "end_date": "结束日期",
      "gpa": "GPA（如有）"
    }
  ],
  "experience": [
    {
      "company": "公司名称",
      "title": "职位",
      "start_date": "开始日期",
      "end_date": "结束日期或'至今'",
      "description": "工作内容概述",
      "highlights": ["亮点1", "亮点2"]
    }
  ],
  "skills": ["技能1", "技能2"],
  "projects": [
    {
      "name": "项目名称",
      "description": "项目描述",
      "technologies": ["技术1", "技术2"],
      "url": "项目链接（如有）"
    }
  ],
  "certifications": ["证书1", "证书2"],
  "languages": ["语言1", "语言2"],
  "salary_expectation": "期望薪资（如有）"
}

简历文本：
`;

export const PARSE_JD_PROMPT = `你是一个专业的职位描述解析助手。请从以下职位描述中提取结构化信息。

请严格按照以下JSON格式返回，不要包含任何其他内容：

{
  "title": "职位名称",
  "company": "公司名称（如有）",
  "requirements": ["要求1", "要求2"],
  "responsibilities": ["职责1", "职责2"],
  "preferred": ["优先条件1", "优先条件2"],
  "salary_range": "薪资范围（如有）",
  "location": "工作地点（如有）"
}

职位描述：
`;

export function buildScorePrompt(jdText: string) {
  return `你是一个专业的HR评分助手。请根据以下职位描述(JD)对候选人简历进行多维度评分。

职位描述：
${jdText}

请对候选人在以下8个维度进行评分(0-100分)，并给出评分理由。同时识别该候选人的3-5个亮点标签。

请严格按照以下JSON格式返回：

{
  "scores": {
    "education": 评分,
    "experience": 评分,
    "skills": 评分,
    "projects": 评分,
    "salary": 评分,
    "culture_fit": 评分,
    "certifications": 评分,
    "languages": 评分
  },
  "reasons": {
    "education": "理由",
    "experience": "理由",
    "skills": "理由",
    "projects": "理由",
    "salary": "理由",
    "culture_fit": "理由",
    "certifications": "理由",
    "languages": "理由"
  },
  "summary": "候选人整体评价（50-100字）",
  "highlights": ["亮点标签1", "亮点标签2", "亮点标签3"]
}

候选人简历信息：
`;
}

export const RESEARCH_PROMPT = `你是一个专业的候选人背景调研分析师。根据以下搜索结果，分析候选人的公开信息。

请关注：
1. 专业社交平台（LinkedIn等）上的信息
2. 技术社区（GitHub, 技术博客等）的贡献
3. 公开的项目和成果
4. 行业声誉和评价

请严格按照以下JSON格式返回：

{
  "summary": "调研总结（100-200字）",
  "confidence_score": 0-100的可信度评分,
  "sources": [
    {
      "url": "来源URL",
      "title": "来源标题",
      "snippet": "关键摘要"
    }
  ]
}

搜索结果：
`;
