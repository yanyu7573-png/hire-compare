'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { ArrowLeft, Sparkles, Loader2, Undo2, ChevronDown, ChevronUp, Check } from 'lucide-react';
import Link from 'next/link';
import { WeightSliders } from '@/components/comparison/weight-sliders';
import { DEFAULT_DIMENSIONS, DEFAULT_WEIGHTS } from '@/lib/constants';
import { useChatContext } from '@/components/chat/chat-context';
import type { DimensionConfig, DimensionWeights } from '@/types';

export default function NewProjectPage() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [parsingJD, setParsingJD] = useState(false);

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

  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const { setPageContext, setOnAction } = useChatContext();

  // Push page context for AI chat
  useEffect(() => {
    setPageContext({
      path: pathname,
      extra: { jobDescription, dimensions: dimensions.map(d => d.label), weights },
    });
  }, [pathname, jobDescription, dimensions, weights, setPageContext]);

  // Handle AI action callbacks
  useEffect(() => {
    const handler = (type: string, payload: any) => {
      if (type === 'update_jd' && payload.jd_text) {
        setJobDescription(payload.jd_text);
        toast.success('AI 建议的 JD 已填入');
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
        toast.success('AI 建议的维度已应用（权重已自动同步）');
      }
      if (type === 'update_weights' && payload.weights) {
        setWeights(payload.weights);
        toast.success('AI 建议的权重已应用');
      }
    };
    setOnAction(handler);
    return () => setOnAction(undefined);
  }, [setOnAction]);

  async function handleEnhanceJD() {
    if (!jobDescription.trim()) {
      toast.error('请先输入职位描述');
      return;
    }

    setEnhancing(true);
    setOriginalJd(jobDescription);
    setOriginalDimensions(dimensions);
    setOriginalWeights(weights);

    try {
      const res = await fetch('/api/ai/enhance-jd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jd_text: jobDescription }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'AI 优化失败');
      }

      const data = await res.json();
      setJobDescription(data.enhanced_jd);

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
    setJobDescription(originalJd);
    setEnhancedMode(false);
    if (originalDimensions) setDimensions(originalDimensions);
    if (originalWeights) setWeights(originalWeights);
    setIndustryInsights('');
    setOriginalJd('');
    setOriginalDimensions(null);
    setOriginalWeights(null);
    setInsightsExpanded(false);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('请先登录');
      setLoading(false);
      return;
    }

    let jdParsed = null;
    if (jobDescription.trim()) {
      setParsingJD(true);
      try {
        const res = await fetch('/api/ai/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'parse_jd', text: jobDescription }),
        });
        if (res.ok) {
          const data = await res.json();
          jdParsed = data.parsed;
        }
      } catch {
        // JD parsing is optional
      }
      setParsingJD(false);
    }

    const insertData: Record<string, any> = {
      user_id: user.id,
      name,
      description: description || null,
      job_description: jobDescription || null,
      jd_parsed: jdParsed,
      dimensions,
      dimension_weights: weights,
      jd_enhanced: enhancedMode,
      jd_industry_insights: enhancedMode ? industryInsights : null,
    };

    const { data, error } = await supabase
      .from('projects')
      .insert(insertData)
      .select()
      .single();

    if (error) {
      toast.error('创建失败', { description: error.message });
      setLoading(false);
      return;
    }

    toast.success('项目创建成功');
    router.push(`/projects/${data.id}`);
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <Link href="/projects" className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-2">
          <ArrowLeft className="h-4 w-4" />
          返回项目列表
        </Link>
        <h1 className="text-2xl font-bold">新建招聘项目</h1>
      </div>

      <form onSubmit={handleCreate}>
        <Card>
          <CardHeader>
            <CardTitle>项目信息</CardTitle>
            <CardDescription>填写基本信息和职位描述</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">项目名称 *</Label>
              <Input
                id="name"
                placeholder="例如：高级前端工程师招聘"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">项目描述</Label>
              <Input
                id="description"
                placeholder="简要描述该招聘项目"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jd">
                职位描述 (JD)
                <span className="text-gray-400 text-xs ml-2">输入简短描述即可，AI 可智能优化</span>
              </Label>

              {/* AI Enhanced badge */}
              {enhancedMode && (
                <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => setInsightsExpanded(!insightsExpanded)}
                  >
                    <div className="flex items-center gap-2 text-blue-700 text-sm font-medium">
                      <Check className="h-4 w-4" />
                      已通过 AI 搜索行业顶级标准优化
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRestoreOriginal();
                        }}
                        className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1"
                      >
                        <Undo2 className="h-3 w-3" />
                        恢复原始
                      </button>
                      {insightsExpanded ? (
                        <ChevronUp className="h-4 w-4 text-blue-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-blue-500" />
                      )}
                    </div>
                  </div>
                  {insightsExpanded && industryInsights && (
                    <p className="mt-2 text-sm text-blue-600 border-t border-blue-200 pt-2">
                      {industryInsights}
                    </p>
                  )}
                </div>
              )}

              <Textarea
                id="jd"
                placeholder={'粘贴完整的职位描述，或输入简短描述（如"招一个神经外科主任医师"），然后点击 AI 智能优化...'}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                rows={enhancedMode ? 12 : 8}
              />

              {/* AI Enhance button — prominent CTA */}
              <button
                type="button"
                onClick={handleEnhanceJD}
                disabled={enhancing || !jobDescription.trim()}
                className="w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg hover:shadow-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed ring-2 ring-blue-200 hover:ring-blue-300"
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
            </div>

            {/* Dimension Editor */}
            <div className="space-y-2">
              <Label>评分维度与权重</Label>
              <p className="text-xs text-gray-400">
                AI 优化后会自动推荐适合该岗位的评分维度，您也可以手动增删维度、调整权重
              </p>
              <WeightSliders
                dimensions={dimensions}
                weights={weights}
                onChange={setWeights}
                onDimensionsChange={setDimensions}
              />
            </div>

            <Button type="submit" disabled={loading || !name.trim() || enhancing}>
              {parsingJD ? (
                <>
                  <Sparkles className="h-4 w-4 mr-2 animate-pulse" />
                  AI解析JD中...
                </>
              ) : loading ? (
                '创建中...'
              ) : (
                '创建项目'
              )}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
