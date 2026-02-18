'use client';

import { useEffect, useState } from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScoreBadge } from '@/components/comparison/score-badge';
import { HighlightTags } from '@/components/comparison/highlight-tags';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  GraduationCap,
  Code,
  Award,
  Globe,
  Search,
  Loader2,
} from 'lucide-react';
import type { Candidate, ParsedResume, CandidateScores, CandidateScoreReasons, DimensionConfig } from '@/types';
import { DEFAULT_DIMENSIONS } from '@/lib/constants';
import { useChatContext } from '@/components/chat/chat-context';
import { toast } from 'sonner';

export default function CandidateDetailPage() {
  const { projectId, candidateId } = useParams<{ projectId: string; candidateId: string }>();
  const pathname = usePathname();
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [dimensions, setDimensions] = useState<DimensionConfig[]>(DEFAULT_DIMENSIONS);
  const [loading, setLoading] = useState(true);
  const [researching, setResearching] = useState(false);
  const supabase = createClient();
  const { setPageContext } = useChatContext();

  useEffect(() => {
    async function load() {
      const [{ data: candidateData }, { data: projectData }] = await Promise.all([
        supabase.from('candidates').select('*').eq('id', candidateId).eq('project_id', projectId).single(),
        supabase.from('projects').select('dimensions').eq('id', projectId).single(),
      ]);
      setCandidate(candidateData as Candidate | null);
      if (projectData?.dimensions) {
        setDimensions(projectData.dimensions);
      }
      setLoading(false);
    }
    load();
  }, [candidateId, projectId, supabase]);

  // Push page context for AI chat
  useEffect(() => {
    if (candidate) {
      setPageContext({
        path: pathname,
        candidates: [candidate],
        extra: { currentCandidateId: candidateId },
      });
    }
  }, [candidate, pathname, candidateId, setPageContext]);

  async function handleResearch() {
    setResearching(true);
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId }),
      });
      if (res.ok) {
        const data = await res.json();
        setCandidate((prev) => prev ? { ...prev, research_data: data.research } : prev);
        toast.success('调研完成');
      } else {
        toast.error('调研失败');
      }
    } catch {
      toast.error('调研请求失败');
    }
    setResearching(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!candidate) {
    return <div className="text-center py-12 text-gray-500">候选人不存在</div>;
  }

  const parsed = candidate.parsed_data as ParsedResume | null;
  const scores = candidate.ai_scores as CandidateScores | null;
  const reasons = candidate.ai_score_reasons as CandidateScoreReasons | null;

  return (
    <div className="max-w-4xl">
      <Link
        href={`/projects/${projectId}`}
        className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        返回项目
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{parsed?.name || candidate.file_name}</h1>
          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
            {parsed?.email && (
              <span className="flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {parsed.email}
              </span>
            )}
            {parsed?.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {parsed.phone}
              </span>
            )}
            {parsed?.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {parsed.location}
              </span>
            )}
          </div>
        </div>
        <Button variant="outline" onClick={handleResearch} disabled={researching}>
          {researching ? (
            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
          ) : (
            <Search className="h-4 w-4 mr-1" />
          )}
          网络调研
        </Button>
      </div>

      {/* Highlights */}
      {candidate.highlights && candidate.highlights.length > 0 && (
        <div className="mb-6">
          <HighlightTags highlights={candidate.highlights} />
        </div>
      )}

      {/* AI Summary */}
      {candidate.ai_summary && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">AI 评价</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-700">{candidate.ai_summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Scores */}
      {scores && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">维度评分</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {dimensions.map((dim) => (
                <div key={dim.key} className="space-y-1">
                  <p className="text-xs text-gray-500">{dim.label}</p>
                  <ScoreBadge score={scores[dim.key] ?? 0} />
                  {reasons?.[dim.key] && (
                    <p className="text-xs text-gray-400 line-clamp-2">{reasons[dim.key]}</p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Experience */}
        {parsed?.experience && parsed.experience.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                工作经历
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {parsed.experience.map((exp, i) => (
                <div key={i} className="border-l-2 border-blue-200 pl-3">
                  <p className="font-medium text-sm">{exp.title}</p>
                  <p className="text-sm text-gray-600">{exp.company}</p>
                  <p className="text-xs text-gray-400">
                    {exp.start_date} — {exp.end_date || '至今'}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">{exp.description}</p>
                  {exp.highlights?.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {exp.highlights.map((h, j) => (
                        <li key={j} className="text-xs text-gray-500">• {h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Education */}
        {parsed?.education && parsed.education.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <GraduationCap className="h-4 w-4" />
                教育背景
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {parsed.education.map((edu, i) => (
                <div key={i} className="border-l-2 border-green-200 pl-3">
                  <p className="font-medium text-sm">{edu.school}</p>
                  <p className="text-sm text-gray-600">
                    {edu.degree} · {edu.major}
                  </p>
                  <p className="text-xs text-gray-400">
                    {edu.start_date} — {edu.end_date}
                    {edu.gpa && ` · GPA: ${edu.gpa}`}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Skills */}
        {parsed?.skills && parsed.skills.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Code className="h-4 w-4" />
                技能
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {parsed.skills.map((skill) => (
                  <Badge key={skill} variant="secondary" className="text-xs">
                    {skill}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Projects */}
        {parsed?.projects && parsed.projects.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Code className="h-4 w-4" />
                项目经历
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {parsed.projects.map((proj, i) => (
                <div key={i} className="border-l-2 border-purple-200 pl-3">
                  <p className="font-medium text-sm">{proj.name}</p>
                  <p className="text-xs text-gray-500">{proj.description}</p>
                  {proj.technologies?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {proj.technologies.map((t) => (
                        <span key={t} className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Certifications */}
        {parsed?.certifications && parsed.certifications.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="h-4 w-4" />
                证书资质
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {parsed.certifications.map((cert, i) => (
                  <li key={i} className="text-sm text-gray-700">• {cert}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Languages */}
        {parsed?.languages && parsed.languages.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4" />
                语言能力
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {parsed.languages.map((lang) => (
                  <Badge key={lang} variant="outline">{lang}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Research Data */}
      {candidate.research_data && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Search className="h-4 w-4" />
              网络调研结果
            </CardTitle>
            <CardDescription>
              可信度评分: {(candidate.research_data as any).confidence_score}/100
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-700 mb-4">
              {(candidate.research_data as any).summary}
            </p>
            {(candidate.research_data as any).sources?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500">信息来源</p>
                {(candidate.research_data as any).sources.map((s: any, i: number) => (
                  <div key={i} className="text-xs border rounded p-2">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-gray-500">{s.snippet}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
