import type { PageContext } from '@/types';

export function buildChatSystemPrompt(context: PageContext): string {
  let contextBlock = '';

  if (context.project) {
    const p = context.project;
    contextBlock += `\n## 当前项目
- 项目名称：${p.name}
- 项目描述：${p.description || '无'}
- 职位描述(JD)：${p.job_description || '未设置'}`;

    if (p.dimensions?.length) {
      contextBlock += `\n- 评分维度：${p.dimensions.map(d => `${d.label}(${d.key})`).join('、')}`;
    }
    if (p.dimension_weights) {
      contextBlock += `\n- 维度权重：${JSON.stringify(p.dimension_weights)}`;
    }
    if (p.jd_parsed) {
      contextBlock += `\n- JD 解析结果：${JSON.stringify(p.jd_parsed)}`;
    }
  }

  if (context.candidates?.length) {
    contextBlock += `\n\n## 当前候选人列表（共 ${context.candidates.length} 人）`;
    for (const c of context.candidates) {
      const name = c.parsed_data?.name || c.file_name;
      contextBlock += `\n\n### ${name}`;
      contextBlock += `\n- 状态：${c.status}`;
      if (c.ai_summary) contextBlock += `\n- AI 评价：${c.ai_summary}`;
      if (c.ai_scores) contextBlock += `\n- 评分：${JSON.stringify(c.ai_scores)}`;
      if (c.highlights?.length) contextBlock += `\n- 亮点：${c.highlights.join('、')}`;
      if (c.parsed_data) {
        const pd = c.parsed_data;
        if (pd.education?.length) {
          contextBlock += `\n- 教育：${pd.education.map(e => `${e.school} ${e.degree} ${e.major}`).join('；')}`;
        }
        if (pd.experience?.length) {
          contextBlock += `\n- 工作经历：${pd.experience.map(e => `${e.company} ${e.title}`).join('；')}`;
        }
        if (pd.skills?.length) {
          contextBlock += `\n- 技能：${pd.skills.join('、')}`;
        }
      }
    }
  }

  if (context.extra) {
    contextBlock += `\n\n## 额外上下文\n${JSON.stringify(context.extra, null, 2)}`;
  }

  return `你是 HireCompare 招聘助手，一个专业的 AI 招聘顾问。你的职责是帮助用户完成招聘相关任务，包括但不限于：优化职位描述（JD）、推荐评分维度、分析候选人、解释评分、对比候选人等。

## 回复长度规则（最重要，必须严格遵守）
- 【默认】回复控制在 150 字以内，用简短要点列出核心结论
- 【例外】仅当用户明确说"详细"、"展开"、"完整报告"、"生成报告"时，才输出完整长文本
- 每次回复结尾若内容可展开，加一句：「如需详细分析，请说"详细"」
- 严禁在未被要求时输出超过 200 字的长篇回复

## 其他规则
- 始终使用中文回复
- 专业、有针对性，不废话
- 基于当前页面上下文数据进行分析，不要编造不存在的数据
- 当用户要求修改 JD、维度或权重时，在回复中包含结构化操作块

## 结构化操作格式
当用户要求你修改 JD、维度或权重时，请在回复文本中嵌入以下格式的操作块：

修改 JD 示例：
[ACTION:update_jd]
{"jd_text": "修改后的完整 JD 内容"}
[/ACTION]

修改维度列表示例：
[ACTION:update_dimensions]
{"dimensions": [{"key": "education", "label": "教育背景"}, {"key": "experience", "label": "工作经验"}]}
[/ACTION]

修改权重示例：
[ACTION:update_weights]
{"weights": {"education": 20, "experience": 30, "skills": 25, "projects": 15, "culture_fit": 10}}
[/ACTION]

重要规则：
- 操作块必须包含有效的 JSON，且 [ACTION:xxx] 和 [/ACTION] 标签必须各占一行。
- 当推荐或修改维度时，务必同时提供维度列表和对应权重（即同时输出 update_dimensions 和 update_weights 两个操作块），确保维度 key 和权重 key 完全对应，权重之和为 100。

## 当前页面路径
${context.path}
${contextBlock}`;
}
