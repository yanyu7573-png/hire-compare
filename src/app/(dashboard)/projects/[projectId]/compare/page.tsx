'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ComparisonTable } from '@/components/comparison/comparison-table';
import { WeightSliders } from '@/components/comparison/weight-sliders';
import { ArrowLeft, Download, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_WEIGHTS, calculateWeightedScore } from '@/lib/constants';
import { DIMENSION_KEYS, DIMENSION_LABELS } from '@/types';
import type { Candidate, DimensionWeights, Project } from '@/types';

export default function ComparePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [weights, setWeights] = useState<DimensionWeights>(DEFAULT_WEIGHTS);
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const supabase = createClient();

  const loadData = useCallback(async () => {
    const [projectRes, candidatesRes] = await Promise.all([
      supabase.from('projects').select('*').eq('id', projectId).single(),
      supabase
        .from('candidates')
        .select('*')
        .eq('project_id', projectId)
        .eq('status', 'ready')
        .order('created_at'),
    ]);
    const proj = projectRes.data as Project | null;
    setProject(proj);
    if (proj?.dimension_weights) {
      setWeights(proj.dimension_weights as DimensionWeights);
    }
    setCandidates((candidatesRes.data as Candidate[]) || []);
    setLoading(false);
  }, [projectId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function saveWeights() {
    const { error } = await supabase
      .from('projects')
      .update({ dimension_weights: weights })
      .eq('id', projectId);

    if (error) {
      toast.error('保存权重失败');
    } else {
      toast.success('权重已保存');
    }
  }

  async function rescoreAll() {
    if (!project?.job_description) {
      toast.error('请先在项目中添加职位描述');
      return;
    }
    setScoring(true);
    try {
      const candidateIds = candidates.map((c) => c.id);
      const res = await fetch('/api/resumes/batch-parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateIds, projectId }),
      });
      if (res.ok) {
        toast.success('重新评分完成');
        await loadData();
      } else {
        toast.error('评分失败');
      }
    } catch {
      toast.error('评分请求失败');
    }
    setScoring(false);
  }

  async function handleExport(format: 'pdf' | 'excel') {
    try {
      if (format === 'pdf') {
        // Use browser print to generate PDF (supports Chinese natively)
        const scoredCandidates = candidates
          .filter((c) => c.ai_scores)
          .map((c) => {
            const scores = c.ai_scores as unknown as Record<string, number>;
            const weighted = calculateWeightedScore(scores as any, weights);
            return { candidate: c, scores, weighted };
          })
          .sort((a, b) => b.weighted - a.weighted);

        const printWindow = window.open('', '_blank');
        if (!printWindow) {
          throw new Error('浏览器阻止了弹窗，请允许弹窗后重试');
        }

        const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>对比报告 - ${project?.name || ''}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; background: #f0f2f5; color: #1a1a2e; }

  /* Toolbar */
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
    font-size: 13px; font-weight: 600; cursor: pointer;
    transition: all 0.2s;
  }
  .btn-primary {
    background: linear-gradient(135deg, #2563eb, #06b6d4);
    color: white; box-shadow: 0 2px 8px rgba(37,99,235,0.3);
  }
  .btn-primary:hover { box-shadow: 0 4px 16px rgba(37,99,235,0.4); transform: translateY(-1px); }
  .btn-secondary {
    background: white; color: #374151;
    border: 1px solid #d1d5db;
  }
  .btn-secondary:hover { background: #f9fafb; border-color: #9ca3af; }
  .btn svg { width: 16px; height: 16px; }

  /* Report */
  .report {
    max-width: 900px; margin: 24px auto; padding: 40px;
    background: white; border-radius: 16px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 8px 24px rgba(0,0,0,0.04);
  }
  .report-header { margin-bottom: 28px; padding-bottom: 20px; border-bottom: 2px solid #f3f4f6; }
  .report-title { font-size: 22px; font-weight: 700; color: #111827; margin-bottom: 6px; }
  .report-meta { display: flex; gap: 16px; font-size: 12px; color: #9ca3af; }
  .report-meta span { display: flex; align-items: center; gap: 4px; }

  /* Table */
  table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb; }
  thead th {
    background: #1e293b; color: #f1f5f9; padding: 12px 14px;
    text-align: left; font-weight: 600; font-size: 12px;
    letter-spacing: 0.02em;
  }
  thead th:first-child { border-radius: 0; }
  thead th:last-child { border-radius: 0; }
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
  .highlight-row td { font-size: 11px; color: #6b7280; line-height: 1.5; }

  /* Print */
  @media print {
    .toolbar { display: none !important; }
    body { background: white; }
    .report { margin: 0; padding: 20px; box-shadow: none; border-radius: 0; }
  }
</style></head><body>

<div class="toolbar">
  <div class="toolbar-left">
    <div class="toolbar-logo">H</div>
    <span class="toolbar-title">报告预览</span>
  </div>
  <div class="toolbar-right">
    <button class="btn btn-secondary" onclick="window.close()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
      关闭
    </button>
    <button class="btn btn-primary" onclick="window.print()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
      下载 PDF
    </button>
  </div>
</div>

<div class="report">
  <div class="report-header">
    <div class="report-title">${project?.name || '候选人对比报告'}</div>
    <div class="report-meta">
      <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>${new Date().toLocaleDateString('zh-CN')}</span>
      <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>${scoredCandidates.length} 位候选人</span>
      <span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10"/></svg>AI 智能评分</span>
    </div>
  </div>
  <table>
    <thead><tr><th>评估维度</th>${scoredCandidates.map(s => `<th>${(s.candidate.parsed_data as any)?.name || s.candidate.file_name}</th>`).join('')}</tr></thead>
    <tbody>
    <tr class="total-row"><td>加权总分</td>${scoredCandidates.map(s => `<td>${Math.round(s.weighted)}</td>`).join('')}</tr>
    ${DIMENSION_KEYS.map(key => `<tr><td class="dim-label">${DIMENSION_LABELS[key]}</td>${scoredCandidates.map(s => {
          const v = s.scores[key];
          const cls = v >= 85 ? 'score-high' : v >= 70 ? 'score-mid' : v >= 50 ? 'score-low' : 'score-bad';
          return `<td class="${cls}">${v ?? '-'}</td>`;
        }).join('')}</tr>`).join('\n')}
    <tr class="highlight-row"><td class="dim-label">亮点标签</td>${scoredCandidates.map(s => `<td>${(s.candidate.highlights || []).join('、') || '-'}</td>`).join('')}</tr>
    </tbody>
  </table>
</div>

</body></html>`;

        printWindow.document.write(html);
        printWindow.document.close();
        toast.success('已打开报告预览');
      } else {
        // Excel still via server API
        const res = await fetch(`/api/export/excel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId, weights }),
        });

        if (!res.ok) throw new Error('导出失败');

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `对比报告_${project?.name || 'report'}.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success('导出成功');
      }
    } catch (err: any) {
      toast.error('导出失败: ' + (err?.message || '未知错误'));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div>
      <Link
        href={`/projects/${projectId}`}
        className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        返回项目
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">候选人对比</h1>
          <p className="text-sm text-gray-500 mt-1">
            {project?.name} — {candidates.length} 位候选人
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={rescoreAll} disabled={scoring}>
            <RefreshCw className={`h-4 w-4 mr-1 ${scoring ? 'animate-spin' : ''}`} />
            重新评分
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('excel')}>
            <Download className="h-4 w-4 mr-1" />
            Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
            <Download className="h-4 w-4 mr-1" />
            PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* Weight Sliders */}
        <div className="space-y-3">
          <WeightSliders weights={weights} onChange={setWeights} />
          <Button variant="outline" size="sm" className="w-full" onClick={saveWeights}>
            <Save className="h-4 w-4 mr-1" />
            保存权重
          </Button>
        </div>

        {/* Comparison Table */}
        <Card>
          <CardContent className="p-0">
            <ComparisonTable
              candidates={candidates}
              weights={weights}
              projectId={projectId}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
