import type { Candidate, DimensionConfig, DimensionWeights } from '@/types';
import { calculateWeightedScore, DEFAULT_DIMENSIONS } from '@/lib/constants';
import { escapeHtml } from '@/lib/utils';

interface ScoredCandidate {
  candidate: Candidate;
  scores: Record<string, number>;
  weighted: number;
}

function scoreCandidates(candidates: Candidate[], weights: DimensionWeights): ScoredCandidate[] {
  return candidates
    .filter((c) => c.ai_scores)
    .map((c) => {
      const scores = c.ai_scores as unknown as Record<string, number>;
      const weighted = calculateWeightedScore(scores as any, weights);
      return { candidate: c, scores, weighted };
    })
    .sort((a, b) => b.weighted - a.weighted);
}

function getName(c: Candidate): string {
  return escapeHtml((c.parsed_data as any)?.name || c.file_name);
}

function scoreClass(v: number): string {
  if (v >= 85) return 'score-high';
  if (v >= 70) return 'score-mid';
  if (v >= 50) return 'score-low';
  return 'score-bad';
}

function baseStyles(): string {
  return `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; background: #f0f2f5; color: #1a1a2e; }
  .toolbar {
    position: sticky; top: 0; z-index: 10;
    display: flex; align-items: center; justify-content: space-between;
    padding: 12px 24px;
    background: rgba(255,255,255,0.85); backdrop-filter: blur(12px);
    border-bottom: 1px solid #e8e8e8;
  }
  .toolbar-left { display: flex; align-items: center; gap: 12px; }
  .toolbar-logo {
    width: 32px; height: 32px; border-radius: 8px;
    background: linear-gradient(135deg, #2563eb, #06b6d4);
    display: flex; align-items: center; justify-content: center;
    color: white; font-weight: bold; font-size: 14px;
  }
  .toolbar-title { font-size: 14px; font-weight: 600; color: #374151; }
  .toolbar-right { display: flex; gap: 8px; }
  .btn {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 8px 20px; border-radius: 10px; border: none;
    font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s;
  }
  .btn-primary {
    background: linear-gradient(135deg, #2563eb, #06b6d4);
    color: white; box-shadow: 0 2px 8px rgba(37,99,235,0.3);
  }
  .btn-primary:hover { box-shadow: 0 4px 16px rgba(37,99,235,0.4); transform: translateY(-1px); }
  .btn-secondary { background: white; color: #374151; border: 1px solid #d1d5db; }
  .btn-secondary:hover { background: #f9fafb; }
  .btn svg { width: 16px; height: 16px; }
  .report {
    max-width: 900px; margin: 24px auto; padding: 40px;
    background: white; border-radius: 16px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 8px 24px rgba(0,0,0,0.04);
  }
  .report-header { margin-bottom: 28px; padding-bottom: 20px; border-bottom: 2px solid #f3f4f6; }
  .report-title { font-size: 22px; font-weight: 700; color: #111827; margin-bottom: 6px; }
  .report-subtitle { font-size: 14px; color: #6b7280; margin-bottom: 4px; }
  .report-meta { display: flex; gap: 16px; font-size: 12px; color: #9ca3af; margin-top: 8px; }
  .report-meta span { display: flex; align-items: center; gap: 4px; }
  table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb; }
  thead th { background: #1e293b; color: #f1f5f9; padding: 12px 14px; text-align: left; font-weight: 600; font-size: 12px; }
  tbody td { padding: 10px 14px; border-bottom: 1px solid #f3f4f6; }
  tbody tr:last-child td { border-bottom: none; }
  tbody tr:hover { background: #fafbff; }
  .dim-label { font-weight: 500; color: #64748b; white-space: nowrap; }
  .score-high { color: #059669; font-weight: 700; }
  .score-mid { color: #2563eb; font-weight: 600; }
  .score-low { color: #d97706; }
  .score-bad { color: #dc2626; }
  .total-row td { font-weight: 700; background: #eff6ff; font-size: 14px; }
  .total-row td:first-child { color: #1e40af; }
  .card { background: white; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; margin-bottom: 16px; }
  .card-title { font-size: 16px; font-weight: 700; color: #111827; margin-bottom: 12px; }
  .tag { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 500; margin: 2px 4px 2px 0; }
  .tag-blue { background: #eff6ff; color: #2563eb; }
  .tag-green { background: #f0fdf4; color: #16a34a; }
  .tag-amber { background: #fffbeb; color: #d97706; }
  .rank-badge { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%; font-weight: 700; font-size: 13px; }
  .rank-1 { background: linear-gradient(135deg, #fbbf24, #f59e0b); color: white; }
  .rank-2 { background: linear-gradient(135deg, #94a3b8, #64748b); color: white; }
  .rank-3 { background: linear-gradient(135deg, #d97706, #b45309); color: white; }
  .rank-n { background: #f1f5f9; color: #64748b; }
  .score-bar { height: 6px; border-radius: 3px; background: #f1f5f9; overflow: hidden; }
  .score-bar-fill { height: 100%; border-radius: 3px; }
  .section-title { font-size: 13px; font-weight: 700; color: #374151; text-transform: uppercase; letter-spacing: 0.05em; margin: 24px 0 12px; padding-bottom: 8px; border-bottom: 2px solid #f3f4f6; }
  @media print { .toolbar { display: none !important; } body { background: white; } .report { margin: 0; padding: 20px; box-shadow: none; border-radius: 0; } }
  `;
}

function toolbar(subtitle: string): string {
  return `
  <div class="toolbar">
    <div class="toolbar-left">
      <div class="toolbar-logo">H</div>
      <span class="toolbar-title">${escapeHtml(subtitle)}</span>
    </div>
    <div class="toolbar-right">
      <button class="btn btn-secondary" onclick="window.close()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        关闭
      </button>
      <span style="font-size:12px;color:#6b7280;margin-right:10px;">提示：打印时「目标」选择『存储为 PDF』即可保存</span>
      <button class="btn btn-primary" onclick="window.print()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
        打印 / 存为 PDF
      </button>
    </div>
  </div>`;
}

function metaLine(candidateCount: number): string {
  return `<div class="report-meta">
    <span>${new Date().toLocaleDateString('zh-CN')}</span>
    <span>${candidateCount} 位候选人</span>
    <span>AI 智能评分</span>
  </div>`;
}

// ========== Template 1: Comparison Overview ==========
export function templateComparison(
  projectName: string,
  candidates: Candidate[],
  weights: DimensionWeights,
  dimensions: DimensionConfig[] = DEFAULT_DIMENSIONS
): string {
  const scored = scoreCandidates(candidates, weights);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>对比总览 - ${escapeHtml(projectName)}</title>
<style>${baseStyles()}</style></head><body>
${toolbar('对比总览')}
<div class="report">
  <div class="report-header">
    <div class="report-title">${escapeHtml(projectName)}</div>
    <div class="report-subtitle">候选人对比总览报告</div>
    ${metaLine(scored.length)}
  </div>
  <table>
    <thead><tr><th>评估维度</th>${scored.map(s => `<th>${getName(s.candidate)}</th>`).join('')}</tr></thead>
    <tbody>
    <tr class="total-row"><td>加权总分</td>${scored.map(s => `<td>${Math.round(s.weighted)}</td>`).join('')}</tr>
    ${dimensions.map(dim => `<tr><td class="dim-label">${dim.label}</td>${scored.map(s => {
      const v = s.scores[dim.key];
      return `<td class="${scoreClass(v)}">${v ?? '-'}</td>`;
    }).join('')}</tr>`).join('\n')}
    <tr><td class="dim-label">亮点</td>${scored.map(s => `<td style="font-size:11px;color:#6b7280">${(s.candidate.highlights || []).map((h: string) => escapeHtml(h)).join('、') || '-'}</td>`).join('')}</tr>
    </tbody>
  </table>
</div>
</body></html>`;
}

// ========== Template 2: Single Candidate Detail ==========
export function templateCandidateDetail(
  projectName: string,
  candidate: Candidate,
  weights: DimensionWeights,
  dimensions: DimensionConfig[] = DEFAULT_DIMENSIONS
): string {
  const parsed = candidate.parsed_data as any;
  const scores = candidate.ai_scores as unknown as Record<string, number>;
  const weighted = scores ? calculateWeightedScore(scores as any, weights) : 0;
  const name = getName(candidate);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(name)} - 候选人报告</title>
<style>${baseStyles()}
  .profile-header { display: flex; gap: 20px; align-items: flex-start; }
  .avatar { width: 56px; height: 56px; border-radius: 14px; background: linear-gradient(135deg, #2563eb, #06b6d4); display: flex; align-items: center; justify-content: center; color: white; font-size: 22px; font-weight: 700; flex-shrink: 0; }
  .profile-info h2 { font-size: 20px; font-weight: 700; }
  .profile-info p { font-size: 13px; color: #6b7280; margin-top: 2px; }
  .score-big { font-size: 42px; font-weight: 800; background: linear-gradient(135deg, #2563eb, #06b6d4); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  .score-label { font-size: 12px; color: #9ca3af; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 13px; }
  .info-grid dt { color: #9ca3af; }
  .info-grid dd { color: #374151; font-weight: 500; }
  .exp-item { padding: 12px 0; border-bottom: 1px solid #f3f4f6; }
  .exp-item:last-child { border-bottom: none; }
  .exp-title { font-weight: 600; color: #111827; }
  .exp-company { font-size: 12px; color: #6b7280; }
  .exp-desc { font-size: 12px; color: #4b5563; margin-top: 4px; line-height: 1.6; }
</style></head><body>
${toolbar('候选人详情')}
<div class="report">
  <div class="report-header" style="display:flex;justify-content:space-between;align-items:flex-start;">
    <div class="profile-header">
      <div class="avatar">${name.slice(0, 1)}</div>
      <div class="profile-info">
        <h2>${escapeHtml(name)}</h2>
        <p>${escapeHtml(parsed?.email)} ${parsed?.phone ? '| ' + escapeHtml(parsed.phone) : ''}</p>
        <p>${escapeHtml(parsed?.location)}</p>
      </div>
    </div>
    <div style="text-align:center;">
      <div class="score-big">${Math.round(weighted)}</div>
      <div class="score-label">综合评分</div>
    </div>
  </div>

  ${parsed?.summary ? `<div class="card"><div class="card-title">AI 摘要</div><p style="font-size:13px;color:#4b5563;line-height:1.7">${escapeHtml(parsed.summary)}</p></div>` : ''}

  ${candidate.highlights?.length ? `<div style="margin-bottom:16px">${(candidate.highlights as string[]).map((h, i) => `<span class="tag ${['tag-blue','tag-green','tag-amber'][i % 3]}">${escapeHtml(h)}</span>`).join('')}</div>` : ''}

  ${scores ? `<div class="section-title">各维度评分</div>
  <table><thead><tr><th>维度</th><th>分数</th><th style="width:40%">评分条</th></tr></thead>
  <tbody>${dimensions.map(dim => {
    const v = scores[dim.key] || 0;
    const color = v >= 85 ? '#059669' : v >= 70 ? '#2563eb' : v >= 50 ? '#d97706' : '#dc2626';
    return `<tr><td class="dim-label">${dim.label}</td><td class="${scoreClass(v)}">${v}</td><td><div class="score-bar"><div class="score-bar-fill" style="width:${v}%;background:${color}"></div></div></td></tr>`;
  }).join('')}</tbody></table>` : ''}

  ${parsed?.experience?.length ? `<div class="section-title">工作经历</div>${parsed.experience.map((e: any) => `
  <div class="exp-item">
    <div class="exp-title">${escapeHtml(e.title)}</div>
    <div class="exp-company">${escapeHtml(e.company)} | ${escapeHtml(e.start_date)} - ${escapeHtml(e.end_date)}</div>
    ${e.description ? `<div class="exp-desc">${escapeHtml(e.description)}</div>` : ''}
  </div>`).join('')}` : ''}

  ${parsed?.education?.length ? `<div class="section-title">教育背景</div>${parsed.education.map((e: any) => `
  <div class="exp-item">
    <div class="exp-title">${escapeHtml(e.degree)} · ${escapeHtml(e.major)}</div>
    <div class="exp-company">${escapeHtml(e.school)} | ${escapeHtml(e.start_date)} - ${escapeHtml(e.end_date)}</div>
  </div>`).join('')}` : ''}

  ${parsed?.skills?.length ? `<div class="section-title">专业技能</div><div>${parsed.skills.map((s: string) => `<span class="tag tag-blue">${escapeHtml(s)}</span>`).join('')}</div>` : ''}

  ${parsed?.certifications?.length ? `<div class="section-title">证书资质</div><div>${parsed.certifications.map((c: string) => `<span class="tag tag-green">${escapeHtml(c)}</span>`).join('')}</div>` : ''}

  <div style="margin-top:32px;padding-top:16px;border-top:1px solid #f3f4f6;font-size:11px;color:#d1d5db;text-align:center;">
    HireCompare · ${escapeHtml(projectName)} · ${new Date().toLocaleDateString('zh-CN')}
  </div>
</div>
</body></html>`;
}

// ========== Template 3: Ranking List ==========
export function templateRanking(
  projectName: string,
  candidates: Candidate[],
  weights: DimensionWeights,
  dimensions: DimensionConfig[] = DEFAULT_DIMENSIONS
): string {
  const scored = scoreCandidates(candidates, weights);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>排名榜单 - ${escapeHtml(projectName)}</title>
<style>${baseStyles()}
  .rank-row { display: flex; align-items: center; gap: 16px; padding: 16px; border-radius: 12px; margin-bottom: 8px; transition: background 0.2s; }
  .rank-row:hover { background: #f8fafc; }
  .rank-info { flex: 1; }
  .rank-name { font-size: 15px; font-weight: 600; color: #111827; }
  .rank-summary { font-size: 12px; color: #6b7280; margin-top: 2px; line-height: 1.5; max-width: 500px; }
  .rank-score { font-size: 24px; font-weight: 800; min-width: 50px; text-align: right; }
  .rank-tags { margin-top: 6px; }
  .divider { height: 1px; background: #f3f4f6; margin: 4px 0; }
</style></head><body>
${toolbar('排名榜单')}
<div class="report">
  <div class="report-header">
    <div class="report-title">${escapeHtml(projectName)}</div>
    <div class="report-subtitle">候选人排名榜单（按加权总分排序）</div>
    ${metaLine(scored.length)}
  </div>
  ${scored.map((s, i) => {
    const parsed = s.candidate.parsed_data as any;
    const rankCls = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : 'rank-n';
    const scoreColor = s.weighted >= 85 ? '#059669' : s.weighted >= 70 ? '#2563eb' : s.weighted >= 50 ? '#d97706' : '#dc2626';
    return `
    <div class="rank-row">
      <div class="rank-badge ${rankCls}">${i + 1}</div>
      <div class="rank-info">
        <div class="rank-name">${getName(s.candidate)}</div>
        <div class="rank-summary">${escapeHtml(parsed?.summary?.slice(0, 80))}</div>
        ${s.candidate.highlights?.length ? `<div class="rank-tags">${(s.candidate.highlights as string[]).slice(0, 3).map((h, j) => `<span class="tag ${['tag-blue','tag-green','tag-amber'][j % 3]}">${escapeHtml(h)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="rank-score" style="color:${scoreColor}">${Math.round(s.weighted)}</div>
    </div>
    ${i < scored.length - 1 ? '<div class="divider"></div>' : ''}`;
  }).join('')}
</div>
</body></html>`;
}

// ========== Template 4: Interview Evaluation Form ==========
export function templateInterview(
  projectName: string,
  candidates: Candidate[],
  weights: DimensionWeights,
  dimensions: DimensionConfig[] = DEFAULT_DIMENSIONS
): string {
  const scored = scoreCandidates(candidates, weights);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>面试评估表 - ${escapeHtml(projectName)}</title>
<style>${baseStyles()}
  .eval-form { page-break-after: always; }
  .eval-form:last-child { page-break-after: auto; }
  .field-row { display: flex; gap: 16px; margin-bottom: 12px; }
  .field { flex: 1; }
  .field-label { font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
  .field-value { font-size: 14px; font-weight: 500; color: #111827; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
  .field-blank { height: 32px; border-bottom: 1.5px solid #d1d5db; }
  .eval-table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  .eval-table th { text-align: left; padding: 10px 12px; background: #f8fafc; font-size: 12px; font-weight: 600; color: #374151; border: 1px solid #e5e7eb; }
  .eval-table td { padding: 10px 12px; border: 1px solid #e5e7eb; font-size: 13px; }
  .eval-table .blank-cell { min-height: 24px; }
  .rating-dots { display: flex; gap: 8px; }
  .rating-dot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid #d1d5db; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #9ca3af; }
  .notes-area { width: 100%; min-height: 80px; border: 1.5px solid #d1d5db; border-radius: 8px; margin-top: 8px; }
  .watermark { text-align: center; font-size: 11px; color: #e5e7eb; margin-top: 24px; }
</style></head><body>
${toolbar('面试评估表')}
<div class="report" style="max-width:800px">
  ${scored.map((s, idx) => {
    const parsed = s.candidate.parsed_data as any;
    return `
  <div class="eval-form">
    <div class="report-header" style="display:flex;justify-content:space-between;align-items:center">
      <div>
        <div class="report-title" style="font-size:18px">${escapeHtml(projectName)}</div>
        <div class="report-subtitle">面试评估表（第 ${idx + 1} / ${scored.length} 位）</div>
      </div>
      <div style="font-size:11px;color:#9ca3af">${new Date().toLocaleDateString('zh-CN')}</div>
    </div>

    <div class="field-row">
      <div class="field"><div class="field-label">候选人姓名</div><div class="field-value">${getName(s.candidate)}</div></div>
      <div class="field"><div class="field-label">AI 综合评分</div><div class="field-value" style="color:#2563eb;font-weight:700">${Math.round(s.weighted)} 分</div></div>
    </div>
    <div class="field-row">
      <div class="field"><div class="field-label">联系方式</div><div class="field-value">${escapeHtml(parsed?.phone)} ${parsed?.email ? '| ' + escapeHtml(parsed.email) : ''}</div></div>
      <div class="field"><div class="field-label">面试官</div><div class="field-blank"></div></div>
    </div>
    <div class="field-row">
      <div class="field"><div class="field-label">面试日期</div><div class="field-blank"></div></div>
      <div class="field"><div class="field-label">面试轮次</div><div class="field-blank"></div></div>
    </div>

    <div class="section-title" style="margin-top:20px">评分表</div>
    <table class="eval-table">
      <thead><tr><th style="width:25%">评估维度</th><th style="width:15%">AI 参考分</th><th style="width:30%">面试评分 (1-5)</th><th>备注</th></tr></thead>
      <tbody>
      ${dimensions.map(dim => `
        <tr>
          <td class="dim-label">${dim.label}</td>
          <td class="${scoreClass(s.scores[dim.key])}">${s.scores[dim.key] ?? '-'}</td>
          <td><div class="rating-dots">${[1,2,3,4,5].map(n => `<div class="rating-dot">${n}</div>`).join('')}</div></td>
          <td class="blank-cell"></td>
        </tr>`).join('')}
      <tr style="font-weight:600;background:#f8fafc">
        <td>综合评分</td>
        <td style="color:#2563eb;font-weight:700">${Math.round(s.weighted)}</td>
        <td><div class="field-blank" style="margin:0"></div></td>
        <td></td>
      </tr>
      </tbody>
    </table>

    ${s.candidate.highlights?.length ? `<div style="margin:12px 0"><span style="font-size:12px;font-weight:600;color:#374151">AI 亮点：</span>${(s.candidate.highlights as string[]).map((h, j) => `<span class="tag ${['tag-blue','tag-green','tag-amber'][j % 3]}">${escapeHtml(h)}</span>`).join('')}</div>` : ''}

    <div class="section-title">面试笔记</div>
    <div class="notes-area"></div>

    <div class="field-row" style="margin-top:16px">
      <div class="field"><div class="field-label">面试结论</div>
        <div style="display:flex;gap:16px;margin-top:8px;font-size:13px;">
          <label style="display:flex;align-items:center;gap:4px;color:#374151"><span style="display:inline-block;width:16px;height:16px;border:2px solid #d1d5db;border-radius:4px"></span> 强烈推荐</label>
          <label style="display:flex;align-items:center;gap:4px;color:#374151"><span style="display:inline-block;width:16px;height:16px;border:2px solid #d1d5db;border-radius:4px"></span> 推荐</label>
          <label style="display:flex;align-items:center;gap:4px;color:#374151"><span style="display:inline-block;width:16px;height:16px;border:2px solid #d1d5db;border-radius:4px"></span> 待定</label>
          <label style="display:flex;align-items:center;gap:4px;color:#374151"><span style="display:inline-block;width:16px;height:16px;border:2px solid #d1d5db;border-radius:4px"></span> 不推荐</label>
        </div>
      </div>
    </div>
    <div class="field-row" style="margin-top:16px">
      <div class="field"><div class="field-label">面试官签名</div><div class="field-blank"></div></div>
      <div class="field"><div class="field-label">日期</div><div class="field-blank"></div></div>
    </div>
    <div class="watermark">HireCompare · AI 驱动的简历对比分析平台</div>
  </div>`;
  }).join('')}
</div>
</body></html>`;
}
