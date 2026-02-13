'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Upload, BarChart3, Users, ArrowLeft, FileText, Trash2 } from 'lucide-react';
import type { Project, Candidate } from '@/types';
import { toast } from 'sonner';

export default function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const [projectRes, candidatesRes] = await Promise.all([
        supabase.from('projects').select('*').eq('id', projectId).single(),
        supabase.from('candidates').select('*').eq('project_id', projectId).order('created_at'),
      ]);
      setProject(projectRes.data as Project | null);
      setCandidates((candidatesRes.data as Candidate[]) || []);
      setLoading(false);
    }
    load();
  }, [projectId, supabase]);

  async function handleDeleteCandidate(candidateId: string) {
    const { error } = await supabase.from('candidates').delete().eq('id', candidateId);
    if (error) {
      toast.error('删除失败');
      return;
    }
    setCandidates((prev) => prev.filter((c) => c.id !== candidateId));
    toast.success('已删除候选人');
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
