import type { DimensionConfig } from '@/types';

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

export function buildScorePrompt(jdText: string, dimensions: DimensionConfig[]) {
  const dimensionDescriptions = dimensions.map(d => {
    const desc = d.description ? `（${d.description}）` : '';
    return `- ${d.key}（${d.label}）${desc}`;
  }).join('\n');

  const scoreKeys = dimensions.map(d => `    "${d.key}": 评分`).join(',\n');
  const reasonKeys = dimensions.map(d => `    "${d.key}": "理由"`).join(',\n');

  return `你是一个严格、客观的HR评分系统。请根据以下职位描述(JD)对候选人简历进行确定性的多维度评分。

重要规则——你必须严格遵守以下评分标准，确保同一份简历每次都得到完全相同的分数：

评分维度（0-100）：
${dimensionDescriptions}

对每个维度按 0-100 打分，标准：
- 非常优秀（与JD高度匹配）= 85-100
- 良好（大部分匹配）= 70-84
- 一般（部分匹配）= 50-69
- 较差（匹配度低）= 30-49
- 缺失或不符 = 0-29

职位描述：
${jdText}

请仅根据简历中明确写出的事实进行评分，不要推测或假设。对于简历中未提及的信息，给予该维度的基准分（通常为 40 分）。

请严格按照以下JSON格式返回，不要包含任何其他内容：

{
  "scores": {
${scoreKeys}
  },
  "reasons": {
${reasonKeys}
  },
  "summary": "【优点】列举2-3个与JD匹配的核心优势。【不足】列举2-3个明显短板或与JD不符之处。（总计80-150字）",
  "highlights": ["亮点标签1", "亮点标签2", "亮点标签3"]
}

候选人简历信息：
`;
}

export const ENHANCE_JD_PROMPT = `你是一个资深的人力资源专家和行业分析师。用户会给你一段简短的职位描述（可能只有一句话），你需要：

1. 理解这个岗位属于什么行业、什么级别
2. 使用 web_search 工具搜索该岗位在行业顶级机构（如三甲医院、世界500强、头部科技公司等）的典型招聘要求
3. 基于搜索结果，生成一份完整、专业的中文职位描述（JD）
4. 根据岗位特性，建议 5-10 个最适合该岗位的评分维度，以及各维度权重

生成的 JD 必须包含以下部分：
- 【岗位名称】
- 【岗位职责】（5-8条）
- 【任职要求】（5-8条，包含学历、经验、技能等硬性要求）
- 【优先条件】（3-5条）
- 【薪资参考】（根据搜索到的市场行情给出范围）

维度建议规则：
- 建议 5-10 个最适合该岗位的评分维度
- 每个维度需要有英文 key（小写字母+下划线）、中文 label、description（评分指导说明）
- 维度应贴合具体岗位，例如：神经外科医生应有"手术经验"维度，AI工程师应有"开源贡献"维度
- 所有维度权重总和必须等于100
- 常见维度包括但不限于：education(教育背景)、experience(工作经验)、skills(技能匹配)、projects(项目经历)、salary(薪资匹配)、culture_fit(文化契合)、certifications(证书资质)、languages(语言能力)，也可以根据岗位特性创建全新的维度

请严格按照以下 JSON 格式返回，不要包含任何其他内容：

{
  "enhanced_jd": "完整的优化后 JD 文本（纯文本，使用换行分段）",
  "suggested_dimensions": [
    { "key": "英文key", "label": "中文维度名", "description": "评分指导说明" }
  ],
  "suggested_weights": {
    "维度key1": 数字,
    "维度key2": 数字
  },
  "industry_insights": "行业洞察说明：解释为什么选择这些维度和权重，该岗位在顶级机构的典型要求是什么（100-200字）"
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
