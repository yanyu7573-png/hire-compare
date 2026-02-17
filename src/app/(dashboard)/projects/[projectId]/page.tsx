'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Upload, BarChart3, Users, ArrowLeft, FileText, Trash2, Pencil, Search, Sparkles, Undo2, Check, ChevronDown, ChevronUp, X, Save, MessageSquare } from 'lucide-react';
import type { Project, Candidate, DimensionConfig, DimensionWeights } from '@/types';
import { DEFAULT_DIMENSIONS, DEFAULT_WEIGHTS } from '@/lib/constants';
import { WeightSliders } from '@/components/comparison/weight-sliders';
import { useChatContext } from '@/components/chat/chat-context';
import { usePlanCheck } from '@/hooks/use-plan-check';
import { toast } from 'sonner';

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const [project, setProject] = useState<Project | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();
  const { setPageContext, setOnAction, toggleChat } = useChatContext();
  const { canJdEnhance, canChat } = usePlanCheck();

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

  useEffect(() => {
    async function load() {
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
    }
    load();
  }, [projectId, supabase]);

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
      setDimensions(payload.dimensions);
      if (!editingJD) setEditingJD(true);
      toast.success('AI 建议的维度已更新，请确认后保存');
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

  async function handleDeleteCandidate(candidateId: string) {
    const { error } = await supabase.from('candidates').delete().eq('id', candidateId);
    if (error) {
      toast.error('删除失败');
      return;
    }
    setCandidates((prev) => prev.filter((c) => c.id !== candidateId));
    toast.success('已删除候选人');
  }

  function startEditJD() {
    setEditJDText(project?.job_description || '');
    setEditingJD(true);
  }

  function cancelEditJD() {
    setEditingJD(false);
    setEditJDText('');
    // Reset enhance states if not saved
    if (!project?.jd_enhanced) {
      setEnhancedMode(false);
      setIndustryInsights('');
    }
    // Restore dimensions/weights from project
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
      // Re-parse JD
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
    } catch (error: any) {
      toast.error('保存失败', { description: error.message });
    } finally {
      setSavingJD(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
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
        <div>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          {project.description && (
            <p className="text-gray-500 mt-1">{project.description}</p>
          )}
          {project.jd_parsed && (
            <Badge variant="secondary" className="mt-2">
              JD: {(project.jd_parsed as any).title}
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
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
        </div>
      </div>

      {/* JD Section — always visible */}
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
          {/* Enhanced badge */}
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
                    onClick={toggleChat}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 hover:from-blue-600 hover:via-indigo-600 hover:to-purple-600 shadow-md hover:shadow-lg transition-all"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <Sparkles className="h-4 w-4" />
                    通过 AI 对话优化
                  </button>
                ) : canJdEnhance ? (
                  <button
                    type="button"
                    onClick={handleEnhanceJD}
                    disabled={enhancing || !editJDText.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 hover:from-blue-600 hover:via-indigo-600 hover:to-purple-600 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {enhancing ? (
                      <>
                        <Search className="h-4 w-4 animate-spin" />
                        正在搜索行业信息并优化...
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4" />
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

          {/* Prominent AI CTA — shown when not editing */}
          {!editingJD && canChat && (
            <button
              type="button"
              onClick={toggleChat}
              className="mt-4 w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 hover:from-blue-600 hover:via-indigo-600 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all ring-2 ring-indigo-200 hover:ring-indigo-300"
            >
              <MessageSquare className="h-5 w-5" />
              <Sparkles className="h-5 w-5" />
              <span>AI 对话助手 — 优化 JD、推荐维度、分析候选人</span>
            </button>
          )}
          {!editingJD && !canChat && canJdEnhance && (
            <button
              type="button"
              onClick={handleEnhanceJD}
              disabled={enhancing}
              className="mt-4 w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 hover:from-blue-600 hover:via-indigo-600 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed ring-2 ring-indigo-200 hover:ring-indigo-300"
            >
              {enhancing ? (
                <>
                  <Search className="h-5 w-5 animate-spin" />
                  <span>正在搜索行业信息并优化...</span>
                </>
              ) : (
                <>
                  <Search className="h-5 w-5" />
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
      <div className="grid grid-cols-3 gap-4 mb-6">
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

      {/* Candidates List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            候选人列表
          </CardTitle>
          <CardDescription>
            {candidates.length === 0 ? '上传简历以添加候选人' : `共 ${candidates.length} 位候选人`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {candidates.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <FileText className="h-10 w-10 mx-auto mb-3" />
              <p>暂无候选人，请上传简历</p>
            </div>
          ) : (
            <div className="space-y-2">
              {candidates.map((candidate) => (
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
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-gray-400 hover:text-red-600"
                      onClick={() => handleDeleteCandidate(candidate.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
