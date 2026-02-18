'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ComparisonTable } from '@/components/comparison/comparison-table';
import { WeightSliders } from '@/components/comparison/weight-sliders';
import { ArrowLeft, Download, RefreshCw, Save, FileText, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_WEIGHTS, DEFAULT_DIMENSIONS, calculateWeightedScore } from '@/lib/constants';
import type { Candidate, DimensionConfig, DimensionWeights, Project } from '@/types';
import {
  templateComparison,
  templateCandidateDetail,
  templateRanking,
  templateInterview,
} from '@/lib/export/pdf-templates';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useChatContext } from '@/components/chat/chat-context';
import { usePlanCheck } from '@/hooks/use-plan-check';

export default function ComparePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const [project, setProject] = useState<Project | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [dimensions, setDimensions] = useState<DimensionConfig[]>(DEFAULT_DIMENSIONS);
  const [weights, setWeights] = useState<DimensionWeights>(DEFAULT_WEIGHTS);
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const supabase = createClient();
  const { setPageContext, setOnAction } = useChatContext();
  const { canExport } = usePlanCheck();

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
    if (proj?.dimensions) {
      setDimensions(proj.dimensions);
    }
    if (proj?.dimension_weights) {
      setWeights(proj.dimension_weights as DimensionWeights);
    }
    setCandidates((candidatesRes.data as Candidate[]) || []);
    setLoading(false);
  }, [projectId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Push page context for AI chat
  useEffect(() => {
    if (project) {
      setPageContext({ path: pathname, project, candidates });
    }
  }, [project, candidates, pathname, setPageContext]);

  // Handle AI action callbacks
  useEffect(() => {
    const handler = (type: string, payload: any) => {
      if (type === 'update_weights' && payload.weights) {
        setWeights(payload.weights);
        toast.success('AI 建议的权重已应用');
      }
      if (type === 'update_dimensions' && payload.dimensions) {
        setDimensions(payload.dimensions);
        toast.success('AI 建议的维度已应用');
      }
    };
    setOnAction(handler);
    return () => setOnAction(undefined);
  }, [setOnAction]);

  async function saveWeights() {
    const { error } = await supabase
      .from('projects')
      .update({ dimensions, dimension_weights: weights })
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

  function openPdfTemplate(template: 'comparison' | 'ranking' | 'interview' | 'candidate-all') {
    const name = project?.name || '候选人对比报告';
    let html: string;

    if (template === 'comparison') {
      html = templateComparison(name, candidates, weights, dimensions);
    } else if (template === 'ranking') {
      html = templateRanking(name, candidates, weights, dimensions);
    } else if (template === 'interview') {
      html = templateInterview(name, candidates, weights, dimensions);
    } else {
      // candidate-all: generate all candidate details in one page
      const scored = candidates
        .filter((c) => c.ai_scores)
        .sort((a, b) => {
          const sa = calculateWeightedScore(a.ai_scores as any, weights);
          const sb = calculateWeightedScore(b.ai_scores as any, weights);
          return sb - sa;
        });
      if (scored.length === 0) {
        toast.error('没有已评分的候选人');
        return;
      }
      // Use first candidate as base, open each in separate window
      html = templateCandidateDetail(name, scored[0], weights, dimensions);
      // If multiple candidates, append remaining
      if (scored.length > 1) {
        const parts = scored.map((c) => templateCandidateDetail(name, c, weights, dimensions));
        // Merge all into one HTML: take first full page, then extract report divs from others
        html = parts[0];
        for (let i = 1; i < parts.length; i++) {
          const reportMatch = parts[i].match(/<div class="report"[\s\S]*?<\/div>\s*<\/body>/);
          if (reportMatch) {
            html = html.replace('</body>', `${reportMatch[0].replace('</body>', '')}\n</body>`);
          }
        }
      }
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('浏览器阻止了弹窗，请允许弹窗后重试');
      return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
    toast.success('已打开报告预览');
  }

  async function handleExport(format: 'pdf' | 'excel') {
    try {
      if (format === 'pdf') {
        openPdfTemplate('comparison');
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
          {canExport ? (
            <>
              <Button variant="outline" size="sm" onClick={() => handleExport('excel')}>
                <Download className="h-4 w-4 mr-1" />
                Excel
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <FileText className="h-4 w-4 mr-1" />
                    PDF 报告
                    <ChevronDown className="h-3 w-3 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => openPdfTemplate('comparison')}>
                    对比总览表
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openPdfTemplate('ranking')}>
                    排名榜单
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openPdfTemplate('candidate-all')}>
                    候选人详情报告
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openPdfTemplate('interview')}>
                    面试评估表
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <Link href="/billing">
              <Button variant="outline" size="sm" className="text-blue-600">
                <Download className="h-4 w-4 mr-1" />
                升级解锁导出
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* Weight Sliders */}
        <div className="space-y-3">
          <WeightSliders dimensions={dimensions} weights={weights} onChange={setWeights} onDimensionsChange={setDimensions} />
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
              dimensions={dimensions}
              projectId={projectId}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
