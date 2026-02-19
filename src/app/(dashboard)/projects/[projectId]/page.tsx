'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Upload, BarChart3, Users, ArrowLeft, FileText, Trash2, Pencil, Loader2, Sparkles, Undo2, Check, ChevronDown, ChevronUp, X, Save, MessageSquare, RefreshCw } from 'lucide-react';
import type { Project, Candidate, DimensionConfig, DimensionWeights, CandidateScores } from '@/types';
import { DEFAULT_DIMENSIONS, DEFAULT_WEIGHTS, calculateWeightedScore, isScoreStale } from '@/lib/constants';
import { WeightSliders } from '@/components/comparison/weight-sliders';
import { useChatContext } from '@/components/chat/chat-context';
import { usePlanCheck } from '@/hooks/use-plan-check';
import { toast } from 'sonner';

type SortKey = 'created_at' | 'name' | 'status' | 'score';
type FilterStatus = 'all' | 'ready' | 'error' | 'processing';

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { setPageContext, setOnAction, toggleChat, openWithHint } = useChatContext();
  const { canJdEnhance, canChat } = usePlanCheck();

  // Project inline editing
  const [editingName, setEditingName] = useState(false);
  const [editName, setEditName] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [editDesc, setEditDesc] = useState('');

  // Delete dialogs
  const [showDeleteProject, setShowDeleteProject] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);

  // JD editing states
  const [editingJD, setEditingJD] = useState(false);
  const [editJDText, setEditJDText] = useState('');
  const [savingJD, setSavingJD] = useState(false);

  // Dimensions & weights
  const [dimensions, setDimensions] = useState<DimensionConfig[]>(DEFAULT_DIMENSIONS);
  const [weights, setWeights] = useState<DimensionWeights>(DEFAULT_WEIGHTS);

  // AI enhance states
  const [enhancing, setEnhancing] = useState(false);
  const [enhancedMode, setEnhancedMode] = useState(false);
  const [industryInsights, setIndustryInsights] = useState('');
  const [originalJd, setOriginalJd] = useState('');
  const [originalDimensions, setOriginalDimensions] = useState<DimensionConfig[] | null>(null);
  const [originalWeights, setOriginalWeights] = useState<DimensionWeights | null>(null);
  const [insightsExpanded, setInsightsExpanded] = useState(false);

  // Sort & filter
  const [sortBy, setSortBy] = useState<SortKey>('created_at');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');

  // Retry state
  const [retryingId, setRetryingId] = useState<string | null>(null);

  // Rescore state
  const [needsRescore, setNeedsRescore] = useState(false);
  const [showRescoreDialog, setShowRescoreDialog] = useState(false);
  const [rescoring, setRescoring] = useState(false);

  // Polling refs
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartRef = useRef<number | null>(null);
  const POLL_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

  const loadData = useCallback(async () => {
    const [projectRes, candidatesRes] = await Promise.all([
      supabase.from('projects').select('*').eq('id', projectId).single(),
      supabase.from('candidates').select('*').eq('project_id', projectId).order('created_at'),
    ]);
    const p = projectRes.data as Project | null;
    setProject(p);
    setCandidates((candidatesRes.data as Candidate[]) || []);
    if (p) {
      setEnhancedMode(p.jd_enhanced || false);
      setIndustryInsights(p.jd_industry_insights || '');
      setDimensions(p.dimensions || DEFAULT_DIMENSIONS);
      setWeights(p.dimension_weights || DEFAULT_WEIGHTS);
    }
    setLoading(false);
  }, [projectId, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Polling for parsing/scoring candidates
  useEffect(() => {
    const hasPending = candidates.some((c) => c.status === 'parsing' || c.status === 'scoring');

    if (hasPending && !pollRef.current) {
      pollStartRef.current = Date.now();
      pollRef.current = setInterval(async () => {
        // Timeout: stop polling after 5 minutes and mark stuck candidates as error
        if (pollStartRef.current && Date.now() - pollStartRef.current > POLL_TIMEOUT_MS) {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          pollStartRef.current = null;
          toast.error('部分候选人处理时间过长，请手动点击重试');
          await loadData();
          return;
        }
        const { data } = await supabase
          .from('candidates')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at');
        if (data) {
          setCandidates(data as Candidate[]);
          const stillPending = (data as Candidate[]).some(
            (c) => c.status === 'parsing' || c.status === 'scoring'
          );
          if (!stillPending && pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
            pollStartRef.current = null;
          }
        }
      }, 4000);
    }

    if (!hasPending && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [candidates, projectId, supabase]);

  // Push page context for AI chat
  useEffect(() => {
    if (project) {
      setPageContext({ path: pathname, project, candidates });
    }
  }, [project, candidates, pathname, setPageContext]);

  // Handle AI action callbacks
  const handleChatAction = useCallback((type: string, payload: any) => {
    if (type === 'update_jd' && payload.jd_text) {
      setEditJDText(payload.jd_text);
      setEditingJD(true);
      toast.success('AI 建议的 JD 已填入编辑框，请确认后保存');
    }
    if (type === 'update_dimensions' && payload.dimensions) {
      const newDims: DimensionConfig[] = payload.dimensions;
      setDimensions(newDims);
      // Auto-sync weights for new dimension keys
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
      if (!editingJD) setEditingJD(true);
      toast.success('AI 建议的维度已更新（权重已自动同步），请确认后保存');
    }
    if (type === 'update_weights' && payload.weights) {
      setWeights(payload.weights);
      if (!editingJD) setEditingJD(true);
      toast.success('AI 建议的权重已更新，请确认后保存');
    }
  }, [editingJD]);

  useEffect(() => {
    setOnAction(handleChatAction);
    return () => setOnAction(undefined);
  }, [handleChatAction, setOnAction]);

  // Sorted & filtered candidates
  const displayedCandidates = useMemo(() => {
    let filtered = [...candidates];

    // Filter
    if (filterStatus === 'ready') {
      filtered = filtered.filter((c) => c.status === 'ready');
    } else if (filterStatus === 'error') {
      filtered = filtered.filter((c) => c.status === 'error');
    } else if (filterStatus === 'processing') {
      filtered = filtered.filter((c) => c.status === 'parsing' || c.status === 'scoring');
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name': {
          const nameA = a.parsed_data ? (a.parsed_data as any).name || '' : a.file_name;
          const nameB = b.parsed_data ? (b.parsed_data as any).name || '' : b.file_name;
          return nameA.localeCompare(nameB, 'zh-CN');
        }
        case 'status': {
          const order: Record<string, number> = { ready: 0, scoring: 1, parsing: 2, uploading: 3, error: 4 };
          return (order[a.status] ?? 5) - (order[b.status] ?? 5);
        }
        case 'score': {
          const sa = a.ai_scores ? calculateWeightedScore(a.ai_scores as CandidateScores, weights) : -1;
          const sb = b.ai_scores ? calculateWeightedScore(b.ai_scores as CandidateScores, weights) : -1;
          return sb - sa;
        }
        default: // created_at
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
    });

    return filtered;
  }, [candidates, sortBy, filterStatus, weights]);

  // Project name/description inline edit
  async function handleSaveName() {
    if (!project || !editName.trim()) return;
    const { error } = await supabase
      .from('projects')
      .update({ name: editName.trim() })
      .eq('id', project.id);
    if (error) {
      toast.error('保存失败');
    } else {
      setProject({ ...project, name: editName.trim() });
      setEditingName(false);
      toast.success('项目名称已更新');
    }
  }

  async function handleSaveDesc() {
    if (!project) return;
    const { error } = await supabase
      .from('projects')
      .update({ description: editDesc.trim() || null })
      .eq('id', project.id);
    if (error) {
      toast.error('保存失败');
    } else {
      setProject({ ...project, description: editDesc.trim() || null });
      setEditingDesc(false);
      toast.success('项目描述已更新');
    }
  }

  // Delete project
  async function handleDeleteProject() {
    if (!project) return;
    setDeletingProject(true);
    const { error } = await supabase.from('projects').delete().eq('id', project.id);
    if (error) {
      toast.error('删除失败');
      setDeletingProject(false);
    } else {
      toast.success('项目已删除');
      router.push('/projects');
    }
  }

  // Delete candidate with AlertDialog
  async function handleDeleteCandidate() {
    if (!confirmDeleteId) return;
    const { error } = await supabase.from('candidates').delete().eq('id', confirmDeleteId);
    if (error) {
      toast.error('删除失败');
    } else {
      setCandidates((prev) => prev.filter((c) => c.id !== confirmDeleteId));
      toast.success('已删除候选人');
    }
    setConfirmDeleteId(null);
  }

  // Retry failed candidate
  async function handleRetry(candidateId: string) {
    setRetryingId(candidateId);
    try {
      const res = await fetch('/api/resumes/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId }),
      });
      if (res.ok) {
        toast.success('重试成功');
        // Refresh candidates
        const { data } = await supabase
          .from('candidates')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at');
        if (data) setCandidates(data as Candidate[]);
      } else {
        const err = await res.json();
        toast.error('重试失败: ' + (err.error || ''));
      }
    } catch {
      toast.error('重试请求失败');
    }
    setRetryingId(null);
  }

  // Rescore all scored candidates with updated JD/dimensions
  async function handleRescoreAll() {
    if (!project) return;
    setRescoring(true);
    setShowRescoreDialog(false);
    setNeedsRescore(false);

    const scoredCandidates = candidates.filter((c) => c.status === 'ready' && c.ai_scores);

    // Optimistically mark all as scoring in UI
    setCandidates((prev) =>
      prev.map((c) =>
        scoredCandidates.some((sc) => sc.id === c.id) ? { ...c, status: 'scoring' as const } : c
      )
    );

    try {
      let successCount = 0;
      let failCount = 0;
      for (const candidate of scoredCandidates) {
        const res = await fetch('/api/ai/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ candidateId: candidate.id, projectId: project.id }),
        });
        if (res.ok) {
          successCount++;
        } else {
          failCount++;
        }
      }
      // Refresh from DB after all done
      const { data } = await supabase
        .from('candidates')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at');
      if (data) setCandidates(data as Candidate[]);
      if (failCount > 0) {
        toast.warning(`${successCount} 位成功，${failCount} 位评分失败`);
      } else {
        toast.success(`已重新评分 ${successCount} 位候选人`);
      }
    } catch {
      toast.error('重新评分失败，请手动重试');
      await loadData();
    } finally {
      setRescoring(false);
    }
  }

  function startEditJD() {
    setEditJDText(project?.job_description || '');
    setEditingJD(true);
  }

  function cancelEditJD() {
    setEditingJD(false);
    setEditJDText('');
    if (!project?.jd_enhanced) {
      setEnhancedMode(false);
      setIndustryInsights('');
    }
    if (project) {
      setDimensions(project.dimensions || DEFAULT_DIMENSIONS);
      setWeights(project.dimension_weights || DEFAULT_WEIGHTS);
    }
    setOriginalDimensions(null);
    setOriginalWeights(null);
  }

  async function handleEnhanceJD() {
    const text = editingJD ? editJDText : project?.job_description;
    if (!text?.trim()) {
      toast.error('请先输入职位描述');
      return;
    }

    if (!editingJD) {
      setEditJDText(text);
      setEditingJD(true);
    }

    setEnhancing(true);
    setOriginalJd(editingJD ? editJDText : text);
    setOriginalDimensions(dimensions);
    setOriginalWeights(weights);

    try {
      const res = await fetch('/api/ai/enhance-jd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jd_text: editingJD ? editJDText : text }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'AI 优化失败');
      }

      const data = await res.json();
      setEditJDText(data.enhanced_jd);

      if (data.suggested_dimensions?.length) {
        setDimensions(data.suggested_dimensions);
      }
      if (data.suggested_weights) {
        setWeights(data.suggested_weights);
      }

      setIndustryInsights(data.industry_insights);
      setEnhancedMode(true);
      toast.success('JD 优化完成');
    } catch (error: any) {
      toast.error('AI 优化失败', { description: error.message });
    } finally {
      setEnhancing(false);
    }
  }

  function handleRestoreOriginal() {
    setEditJDText(originalJd);
    setEnhancedMode(project?.jd_enhanced || false);
    setIndustryInsights(project?.jd_industry_insights || '');
    if (originalDimensions) setDimensions(originalDimensions);
    if (originalWeights) setWeights(originalWeights);
    setOriginalJd('');
    setOriginalDimensions(null);
    setOriginalWeights(null);
  }

  async function handleSaveJD() {
    if (!project) return;
    setSavingJD(true);

    try {
      let jdParsed = project.jd_parsed;
      try {
        const res = await fetch('/api/ai/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'parse_jd', text: editJDText }),
        });
        if (res.ok) {
          const data = await res.json();
          jdParsed = data.parsed;
        }
      } catch {
        // JD parsing failure is non-critical
      }

      const updateData: Record<string, any> = {
        job_description: editJDText,
        jd_parsed: jdParsed,
        jd_enhanced: enhancedMode,
        jd_industry_insights: enhancedMode ? industryInsights : null,
        dimensions,
        dimension_weights: weights,
      };

      const { error } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', project.id);

      if (error) throw error;

      setProject({
        ...project,
        job_description: editJDText,
        jd_parsed: jdParsed,
        jd_enhanced: enhancedMode,
        jd_industry_insights: enhancedMode ? industryInsights : null,
        dimensions,
        dimension_weights: weights,
      });
      setEditingJD(false);
      toast.success('职位描述已更新');

      // 检测是否存在已评分候选人需要重新评分
      const scoredCandidates = candidates.filter((c) => c.status === 'ready' && c.ai_scores);
      if (scoredCandidates.length > 0) {
        const oldKeys = (project.dimensions || DEFAULT_DIMENSIONS).map((d) => d.key).sort().join(',');
        const newKeys = dimensions.map((d) => d.key).sort().join(',');
        if (oldKeys !== newKeys) {
          // 维度 key 变更 → 强提示，当前评分会显示异常
          setShowRescoreDialog(true);
        } else {
          // 仅 JD 文本变更 → 软提示，评分可能不准确
          setNeedsRescore(true);
        }
      }
    } catch (error: any) {
      toast.error('保存失败', { description: error.message });
    } finally {
      setSavingJD(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28" />
          </div>
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!project) {
    return <div className="text-center py-12 text-gray-500">项目不存在</div>;
  }

  const readyCandidates = candidates.filter((c) => c.status === 'ready');

  return (
    <div>
      <Link href="/projects" className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-4">
        <ArrowLeft className="h-4 w-4" />
        返回项目列表
      </Link>

      <div className="flex items-start justify-between mb-6">
        <div className="flex-1 min-w-0 mr-4">
          {/* Editable project name */}
          {editingName ? (
            <div className="flex items-center gap-2 mb-1">
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="text-2xl font-bold h-10 max-w-md"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveName();
                  if (e.key === 'Escape') setEditingName(false);
                }}
              />
              <Button size="icon" variant="ghost" onClick={handleSaveName}>
                <Check className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setEditingName(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 group">
              <h1 className="text-2xl font-bold">{project.name}</h1>
              <button
                onClick={() => { setEditName(project.name); setEditingName(true); }}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-gray-600"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Editable description */}
          {editingDesc ? (
            <div className="flex items-center gap-2 mt-1">
              <Input
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="text-sm max-w-md"
                placeholder="项目描述"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveDesc();
                  if (e.key === 'Escape') setEditingDesc(false);
                }}
              />
              <Button size="icon" variant="ghost" onClick={handleSaveDesc}>
                <Check className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setEditingDesc(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 group mt-1">
              <p className="text-gray-500 text-sm">{project.description || '暂无描述'}</p>
              <button
                onClick={() => { setEditDesc(project.description || ''); setEditingDesc(true); }}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-gray-600"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {project.jd_parsed && (
            <Badge variant="secondary" className="mt-2">
              JD: {(project.jd_parsed as any).title}
            </Badge>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href={`/projects/${projectId}/upload`}>
            <Button>
              <Upload className="h-4 w-4 mr-2" />
              上传简历
            </Button>
          </Link>
          {readyCandidates.length >= 2 && (
            <Link href={`/projects/${projectId}/compare`}>
              <Button variant="outline">
                <BarChart3 className="h-4 w-4 mr-2" />
                对比分析
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={() => setShowDeleteProject(true)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            删除项目
          </Button>
        </div>
      </div>

      {/* JD Section */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">职位描述</CardTitle>
            {!editingJD && project.job_description && (
              <Button variant="ghost" size="sm" onClick={startEditJD}>
                <Pencil className="h-4 w-4 mr-1" />
                编辑
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {enhancedMode && (
            <div className="rounded-md bg-blue-50 border border-blue-200 p-3 mb-3">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => setInsightsExpanded(!insightsExpanded)}
              >
                <div className="flex items-center gap-2 text-blue-700 text-sm font-medium">
                  <Check className="h-4 w-4" />
                  已通过 AI 搜索行业顶级标准优化
                </div>
                {insightsExpanded ? (
                  <ChevronUp className="h-4 w-4 text-blue-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-blue-500" />
                )}
              </div>
              {insightsExpanded && industryInsights && (
                <p className="mt-2 text-sm text-blue-600 border-t border-blue-200 pt-2">
                  {industryInsights}
                </p>
              )}
            </div>
          )}

          {editingJD ? (
            <div className="space-y-3">
              <Textarea
                value={editJDText}
                onChange={(e) => setEditJDText(e.target.value)}
                rows={12}
              />
              <div className="flex items-center gap-2 flex-wrap">
                <Button size="sm" onClick={handleSaveJD} disabled={savingJD || enhancing}>
                  <Save className="h-4 w-4 mr-1" />
                  {savingJD ? '保存中...' : '保存'}
                </Button>
                <Button variant="ghost" size="sm" onClick={cancelEditJD} disabled={savingJD}>
                  <X className="h-4 w-4 mr-1" />
                  取消
                </Button>
                {canChat ? (
                  <button
                    type="button"
                    onClick={() => openWithHint('帮我优化当前的 JD，并推荐合适的评分维度和权重')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-md hover:shadow-lg transition-all"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <Sparkles className="h-4 w-4" />
                    AI 优化 JD
                  </button>
                ) : canJdEnhance ? (
                  <button
                    type="button"
                    onClick={handleEnhanceJD}
                    disabled={enhancing || !editJDText.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {enhancing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在搜索行业信息并优化...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <Sparkles className="h-4 w-4" />
                        AI 智能优化
                      </>
                    )}
                  </button>
                ) : (
                  <Link href="/billing">
                    <Button variant="outline" size="sm" className="text-blue-600">
                      <Sparkles className="h-4 w-4 mr-1" />
                      升级解锁 AI 优化
                    </Button>
                  </Link>
                )}
                {originalJd && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRestoreOriginal}
                    className="text-blue-600"
                  >
                    <Undo2 className="h-4 w-4 mr-1" />
                    恢复原始
                  </Button>
                )}
              </div>
            </div>
          ) : project.job_description ? (
            <p className="text-sm text-gray-700 whitespace-pre-wrap">
              {project.job_description}
            </p>
          ) : (
            <p className="text-sm text-gray-400 mb-3">暂未设置职位描述</p>
          )}

          {!editingJD && canChat && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { label: 'AI 优化 JD', hint: '帮我优化当前的 JD，并推荐合适的评分维度和权重' },
                { label: '推荐评分维度', hint: '根据当前 JD，推荐最合适的评分维度和权重' },
                { label: '分析候选人', hint: '帮我分析当前所有候选人的优劣势' },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => openWithHint(item.hint)}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 hover:border-blue-300 transition-all"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
          {!editingJD && !canChat && canJdEnhance && (
            <button
              type="button"
              onClick={handleEnhanceJD}
              disabled={enhancing}
              className="mt-4 w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg hover:shadow-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed ring-2 ring-blue-200 hover:ring-blue-300"
            >
              {enhancing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>正在搜索行业信息并优化...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  <Sparkles className="h-5 w-5" />
                  <span>AI 智能优化 JD + 自动推荐评分维度</span>
                </>
              )}
            </button>
          )}
          {!editingJD && !canJdEnhance && (
            <Link href="/billing" className="mt-4 w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl text-base font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition-all ring-2 ring-gray-200">
              <Sparkles className="h-5 w-5" />
              <span>升级到基础版解锁 AI 智能优化</span>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Dimension Editor */}
      {editingJD && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">评分维度与权重</CardTitle>
            <CardDescription>AI 优化后会自动推荐适合该岗位的评分维度，您也可以手动增删维度、调整权重</CardDescription>
          </CardHeader>
          <CardContent>
            <WeightSliders
              dimensions={dimensions}
              weights={weights}
              onChange={setWeights}
              onDimensionsChange={setDimensions}
            />
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{candidates.length}</div>
            <p className="text-sm text-gray-500">候选人总数</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-green-600">{readyCandidates.length}</div>
            <p className="text-sm text-gray-500">已就绪</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-orange-600">
              {candidates.filter((c) => c.status === 'parsing' || c.status === 'scoring').length}
            </div>
            <p className="text-sm text-gray-500">处理中</p>
          </CardContent>
        </Card>
      </div>

      {/* Rescore banner - shown when JD text changed but dimensions are the same */}
      {needsRescore && !editingJD && (
        <div className="mb-4 flex items-center justify-between p-3 rounded-lg border border-orange-200 bg-orange-50 text-sm">
          <div className="flex items-center gap-2 text-orange-700">
            <RefreshCw className="h-4 w-4 shrink-0" />
            职位描述已更新，建议对现有候选人重新评分以获取最新结果
          </div>
          <div className="flex items-center gap-2 ml-4 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-orange-600 hover:text-orange-700"
              onClick={() => setNeedsRescore(false)}
            >
              忽略
            </Button>
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={handleRescoreAll}
              disabled={rescoring}
            >
              {rescoring ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <RefreshCw className="h-3 w-3 mr-1" />
              )}
              重新评分全部
            </Button>
          </div>
        </div>
      )}

      {/* Candidates List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                候选人列表
              </CardTitle>
              <CardDescription>
                {candidates.length === 0 ? '上传简历以添加候选人' : `共 ${candidates.length} 位候选人`}
              </CardDescription>
            </div>
            {candidates.length > 0 && (
              <div className="flex items-center gap-2">
                <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as FilterStatus)}>
                  <SelectTrigger className="w-28 h-8 text-xs">
                    <SelectValue placeholder="筛选状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部</SelectItem>
                    <SelectItem value="ready">就绪</SelectItem>
                    <SelectItem value="error">错误</SelectItem>
                    <SelectItem value="processing">解析中</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
                  <SelectTrigger className="w-32 h-8 text-xs">
                    <SelectValue placeholder="排序方式" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="created_at">上传时间</SelectItem>
                    <SelectItem value="name">姓名</SelectItem>
                    <SelectItem value="status">状态</SelectItem>
                    <SelectItem value="score">评分</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {candidates.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <FileText className="h-10 w-10 mx-auto mb-3" />
              <p>暂无候选人，请上传简历</p>
            </div>
          ) : (
            <div className="space-y-2">
              {displayedCandidates.map((candidate) => {
                const stale =
                  candidate.ai_scores !== null &&
                  isScoreStale(candidate.ai_scores as CandidateScores, dimensions);
                return (
                <div
                  key={candidate.id}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-gray-400" />
                    <div>
                      <Link
                        href={`/projects/${projectId}/candidates/${candidate.id}`}
                        className="font-medium hover:text-blue-600"
                      >
                        {candidate.parsed_data
                          ? (candidate.parsed_data as any).name
                          : candidate.file_name}
                      </Link>
                      <p className="text-xs text-gray-400">{candidate.file_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {candidate.ai_scores && (
                      stale ? (
                        <span className="text-xs text-orange-500 font-mono" title="评分维度已变更，请重新评分">
                          需重新评分
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500 font-mono">
                          {calculateWeightedScore(candidate.ai_scores as CandidateScores, weights)}分
                        </span>
                      )
                    )}
                    <Badge
                      variant={
                        candidate.status === 'ready'
                          ? 'default'
                          : candidate.status === 'error'
                          ? 'destructive'
                          : 'secondary'
                      }
                    >
                      {candidate.status === 'ready'
                        ? '就绪'
                        : candidate.status === 'error'
                        ? '错误'
                        : candidate.status === 'parsing'
                        ? '解析中'
                        : candidate.status === 'scoring'
                        ? '评分中'
                        : '上传中'}
                    </Badge>
                    {candidate.status === 'error' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-blue-500 hover:text-blue-700"
                        onClick={() => handleRetry(candidate.id)}
                        disabled={retryingId === candidate.id}
                      >
                        <RefreshCw className={`h-4 w-4 ${retryingId === candidate.id ? 'animate-spin' : ''}`} />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-gray-400 hover:text-red-600"
                      onClick={() => setConfirmDeleteId(candidate.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
              })}
              {displayedCandidates.length === 0 && (
                <p className="text-center text-sm text-gray-400 py-4">没有匹配的候选人</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Project AlertDialog */}
      <AlertDialog open={showDeleteProject} onOpenChange={setShowDeleteProject}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定删除项目？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除项目「{project.name}」及其所有候选人数据，不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingProject}>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteProject}
              disabled={deletingProject}
              className="bg-red-600 hover:bg-red-700"
            >
              {deletingProject ? '删除中...' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Candidate AlertDialog */}
      <AlertDialog open={!!confirmDeleteId} onOpenChange={(open) => { if (!open) setConfirmDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定删除该候选人？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作不可撤销，候选人数据将被永久删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteCandidate}
              className="bg-red-600 hover:bg-red-700"
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rescore AlertDialog - shown when dimension keys changed after JD save */}
      <AlertDialog open={showRescoreDialog} onOpenChange={setShowRescoreDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>评分维度已变更</AlertDialogTitle>
            <AlertDialogDescription>
              您修改了评分维度，已有候选人的评分与新维度不匹配，当前评分数据已失效。建议立即重新评分，以获得准确的结果。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNeedsRescore(true)}>稍后处理</AlertDialogCancel>
            <AlertDialogAction onClick={handleRescoreAll} disabled={rescoring}>
              {rescoring ? '评分中...' : '立即重新评分'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
