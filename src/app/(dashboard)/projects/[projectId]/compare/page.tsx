'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ComparisonTable } from '@/components/comparison/comparison-table';
import { WeightSliders } from '@/components/comparison/weight-sliders';
import { CandidateRadarChart } from '@/components/comparison/radar-chart';
import { ScoreBarChart } from '@/components/comparison/score-bar-chart';
import { ArrowLeft, Download, RefreshCw, Save, FileText, ChevronDown, Camera, History } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_WEIGHTS, DEFAULT_DIMENSIONS, calculateWeightedScore } from '@/lib/constants';
import type { Candidate, Comparison, ComparisonResult, DimensionConfig, DimensionWeights, CandidateScores, Project } from '@/types';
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
  const [scoreProgress, setScoreProgress] = useState<{ current: number; total: number } | null>(null);
  const [snapshots, setSnapshots] = useState<Comparison[]>([]);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const { setPageContext, setOnAction } = useChatContext();
  const { canExport } = usePlanCheck();

  const loadData = useCallback(async () => {
    const [projectRes, candidatesRes, snapshotsRes] = await Promise.all([
      fetch(`/api/projects/${projectId}`).then((r) => r.json()),
      fetch(`/api/candidates?projectId=${projectId}`).then((r) => r.json()),
      fetch(`/api/comparisons?projectId=${projectId}`).then((r) => r.json()),
    ]);
    const proj = projectRes.project as Project | null;
    setProject(proj);
    if (proj?.dimensions) {
      setDimensions(proj.dimensions);
    }
    if (proj?.dimension_weights) {
      setWeights(proj.dimension_weights as DimensionWeights);
    }
    // Filter ready candidates client-side
    const allCandidates = (candidatesRes.candidates as Candidate[]) || [];
    setCandidates(allCandidates.filter((c) => c.status === 'ready'));
    setSnapshots((snapshotsRes.comparisons as Comparison[]) || []);
    setLoading(false);
  }, [projectId]);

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
        const newDims: DimensionConfig[] = payload.dimensions;
        setDimensions(newDims);
        // Auto-sync weights: keep existing weights for matching keys, assign even split for new keys
        setWeights((prev) => {
          const newKeys = newDims.map((d) => d.key);
          const kept: Record<string, number> = {};
          let keptTotal = 0;
          for (const k of newKeys) {
            if (prev[k] !== undefined) {
              kept[k] = prev[k];
              keptTotal += prev[k];
            }
          }
          const missingKeys = newKeys.filter((k) => prev[k] === undefined);
          const remaining = Math.max(0, 100 - keptTotal);
          const perNew = missingKeys.length > 0 ? Math.round(remaining / missingKeys.length) : 0;
          const result: DimensionWeights = { ...kept };
          missingKeys.forEach((k) => { result[k] = perNew; });
          return result;
        });
        toast.success('AI 建议的维度已应用（权重已自动同步）');
      }
    };
    setOnAction(handler);
    return () => setOnAction(undefined);
  }, [setOnAction]);

  async function saveWeights() {
    const res = await fetch(`/api/projects/${projectId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dimensions, dimension_weights: weights }),
    });
    if (!res.ok) {
      toast.error('保存权重失败');
    } else {
      toast.success('权重已保存');
    }
  }

  async function saveSnapshot() {
    setSavingSnapshot(true);
    try {
      const scored = candidates.filter((c) => c.ai_scores);
      const results: ComparisonResult[] = scored
        .map((c) => {
          const scores = c.ai_scores as CandidateScores;
          const weightedTotal = calculateWeightedScore(scores, weights);
          return {
            candidate_id: c.id,
            candidate_name: c.parsed_data ? (c.parsed_data as any).name : c.file_name,
            scores,
            weighted_total: weightedTotal,
            rank: 0,
            highlights: c.highlights || [],
          };
        })
        .sort((a, b) => b.weighted_total - a.weighted_total);

      results.forEach((r, i) => { r.rank = i + 1; });

      const name = `对比快照 ${new Date().toLocaleString('zh-CN')}`;

      const saveRes = await fetch('/api/comparisons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          name,
          candidate_ids: scored.map((c) => c.id),
          weights_snapshot: weights,
          results_snapshot: results,
        }),
      });

      if (!saveRes.ok) {
        const err = await saveRes.json();
        throw new Error(err.error || '保存失败');
      }

      toast.success('快照已保存');
      // Reload snapshots
      const listRes = await fetch(`/api/comparisons?projectId=${projectId}`);
      const listData = await listRes.json();
      setSnapshots((listData.comparisons as Comparison[]) || []);
    } catch (err: any) {
      toast.error('保存快照失败: ' + (err?.message || ''));
    } finally {
      setSavingSnapshot(false);
    }
  }

  function loadSnapshot(snapshot: Comparison) {
    setWeights(snapshot.weights_snapshot);
    toast.success(`已加载快照: ${snapshot.name}`);
  }

  async function rescoreAll() {
    if (!project?.job_description) {
      toast.error('请先在项目中添加职位描述');
      return;
    }
    setScoring(true);
    const toRescore = candidates.filter((c) => c.parsed_data);
    setScoreProgress({ current: 0, total: toRescore.length });

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < toRescore.length; i++) {
      setScoreProgress({ current: i + 1, total: toRescore.length });
      try {
        const res = await fetch('/api/ai/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ candidateId: toRescore[i].id, projectId }),
        });
        if (res.ok) {
          successCount++;
        } else {
          failCount++;
        }
      } catch {
        failCount++;
      }
    }

    setScoreProgress(null);
    setScoring(false);
    await loadData();

    if (failCount > 0) {
      toast.error(`${failCount} 位评分失败，${successCount} 位成功`);
    } else {
      toast.success(`已重新评分 ${successCount} 位候选人`);
    }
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
      html = templateCandidateDetail(name, scored[0], weights, dimensions);
      if (scored.length > 1) {
        const parts = scored.map((c) => templateCandidateDetail(name, c, weights, dimensions));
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
          <Button variant="outline" size="sm" onClick={saveSnapshot} disabled={savingSnapshot}>
            <Camera className={`h-4 w-4 mr-1`} />
            {savingSnapshot ? '保存中...' : '保存快照'}
          </Button>
          {snapshots.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <History className="h-4 w-4 mr-1" />
                  历史快照
                  <ChevronDown className="h-3 w-3 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {snapshots.slice(0, 10).map((s) => (
                  <DropdownMenuItem key={s.id} onClick={() => loadSnapshot(s)}>
                    <span className="truncate">{s.name}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="outline" size="sm" onClick={rescoreAll} disabled={scoring}>
            <RefreshCw className={`h-4 w-4 mr-1 ${scoring ? 'animate-spin' : ''}`} />
            {scoreProgress
              ? `评分中 ${scoreProgress.current}/${scoreProgress.total}`
              : '重新评分'}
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

      {/* Charts */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <Tabs defaultValue="radar">
            <TabsList>
              <TabsTrigger value="radar">雷达图</TabsTrigger>
              <TabsTrigger value="bar">总分对比</TabsTrigger>
            </TabsList>
            <TabsContent value="radar">
              <CandidateRadarChart
                candidates={candidates}
                dimensions={dimensions}
                weights={weights}
              />
            </TabsContent>
            <TabsContent value="bar">
              <ScoreBarChart
                candidates={candidates}
                weights={weights}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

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
