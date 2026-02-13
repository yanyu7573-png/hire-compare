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
import { DEFAULT_WEIGHTS } from '@/lib/constants';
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
        // Client-side PDF generation
        const { jsPDF } = await import('jspdf');
        await import('jspdf-autotable');
        const { calculateWeightedScore } = await import('@/lib/constants');
        const { DIMENSION_KEYS, DIMENSION_LABELS } = await import('@/types');

        const doc = new jsPDF({ orientation: 'landscape' });

        // Title
        doc.setFontSize(18);
        doc.text(`HireCompare - ${project?.name || ''}`, 14, 20);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleDateString('zh-CN')}`, 14, 28);

        // Prepare scored candidates
        const scoredCandidates = candidates
          .filter((c) => c.ai_scores)
          .map((c) => {
            const scores = c.ai_scores as unknown as Record<string, number>;
            const weighted = calculateWeightedScore(scores as any, weights);
            return { candidate: c, scores, weighted };
          })
          .sort((a, b) => b.weighted - a.weighted);

        const headers = [
          'Dimension',
          ...scoredCandidates.map(
            (s) => (s.candidate.parsed_data as any)?.name || s.candidate.file_name
          ),
        ];

        const body: (string | number)[][] = [];

        body.push([
          'Weighted Total',
          ...scoredCandidates.map((s) => Math.round(s.weighted)),
        ]);

        for (const key of DIMENSION_KEYS) {
          body.push([
            DIMENSION_LABELS[key],
            ...scoredCandidates.map((s) => s.scores[key]?.toString() || '-'),
          ]);
        }

        body.push([
          'Highlights',
          ...scoredCandidates.map((s) => (s.candidate.highlights || []).join(', ')),
        ]);

        (doc as any).autoTable({
          head: [headers],
          body,
          startY: 35,
          styles: { fontSize: 8, cellPadding: 3 },
          headStyles: { fillColor: [59, 130, 246] },
          alternateRowStyles: { fillColor: [245, 247, 250] },
        });

        doc.save(`对比报告_${project?.name || 'report'}.pdf`);
        toast.success('导出成功');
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
    } catch {
      toast.error('导出失败');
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
