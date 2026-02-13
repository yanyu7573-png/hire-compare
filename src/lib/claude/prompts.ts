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
  return `你是一个严格、客观的HR评分系统。请根据以下职位描述(JD)对候选人简历进行确定性的多维度评分。

重要规则——你必须严格遵守以下评分标准，确保同一份简历每次都得到完全相同的分数：

评分标准（0-100）：
- education（教育背景）：博士且专业完全匹配=90-100, 硕士且专业匹配=75-89, 本科且专业匹配=60-74, 本科不匹配=40-59, 大专及以下=20-39。名校加5分。
- experience（工作经验）：10年以上且高度相关=90-100, 5-10年且相关=75-89, 3-5年且相关=60-74, 1-3年=40-59, 无经验=10-30。管理经验加5分。
- skills（专业技能）：覆盖JD要求≥90%=90-100, 70-89%=75-89, 50-69%=60-74, 30-49%=40-59, <30%=20-39。
- projects（项目经历）：有3个以上高度相关项目=90-100, 2个相关=75-89, 1个相关=60-74, 有项目但不相关=40-59, 无项目=20-30。
- salary（薪资匹配）：完全在范围内=90, 略高于范围=70, 远高于范围=50, 无薪资信息=60。
- culture_fit（文化契合）：根据候选人经历判断，稳定性好且行业匹配=85-95, 一般=60-75, 频繁跳槽或行业差异大=40-55。
- certifications（证书资质）：有多个高度相关证书=90-100, 1-2个相关=70-85, 有证书但不相关=50-65, 无证书=40。
- languages（语言能力）：满足JD所有语言要求=90-100, 满足大部分=70-85, 部分满足=50-65, 不满足=30-45。

职位描述：
${jdText}

请仅根据简历中明确写出的事实进行评分，不要推测或假设。对于简历中未提及的信息，给予该维度的基准分（如无证书信息则certifications=40）。

请严格按照以下JSON格式返回，不要包含任何其他内容：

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

export const ENHANCE_JD_PROMPT = `你是一个资深的人力资源专家和行业分析师。用户会给你一段简短的职位描述（可能只有一句话），你需要：

1. 理解这个岗位属于什么行业、什么级别
2. 使用 web_search 工具搜索该岗位在行业顶级机构（如三甲医院、世界500强、头部科技公司等）的典型招聘要求
3. 基于搜索结果，生成一份完整、专业的中文职位描述（JD）
4. 根据岗位特性，建议 8 个维度的评分权重

生成的 JD 必须包含以下部分：
- 【岗位名称】
- 【岗位职责】（5-8条）
- 【任职要求】（5-8条，包含学历、经验、技能等硬性要求）
- 【优先条件】（3-5条）
- 【薪资参考】（根据搜索到的市场行情给出范围）

权重建议规则（8个维度总和必须等于100）：
- education（教育背景）：学历要求严格的岗位（如医生、教授）权重高
- experience（工作经验）：需要丰富经验的岗位权重高
- skills（技能匹配）：技术类岗位权重高
- projects（项目经历）：研发、工程类岗位权重高
- salary（薪资匹配）：通常较低权重
- culture_fit（文化契合）：管理层、团队协作岗位权重稍高
- certifications（证书资质）：医疗、法律、金融等持证上岗类权重高
- languages（语言能力）：外企或国际化岗位权重高

请严格按照以下 JSON 格式返回，不要包含任何其他内容：

{
  "enhanced_jd": "完整的优化后 JD 文本（纯文本，使用换行分段）",
  "suggested_weights": {
    "education": 数字,
    "experience": 数字,
    "skills": 数字,
    "projects": 数字,
    "salary": 数字,
    "culture_fit": 数字,
    "certifications": 数字,
    "languages": 数字
  },
  "industry_insights": "行业洞察说明：解释为什么这样设置权重，该岗位在顶级机构的典型要求是什么（100-200字）"
}

用户输入的原始 JD：
`;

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
