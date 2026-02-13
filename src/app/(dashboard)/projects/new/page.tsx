'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { ArrowLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';

export default function NewProjectPage() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [parsingJD, setParsingJD] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('请先登录');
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

    const { data, error } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        name,
        description: description || null,
        job_description: jobDescription || null,
        jd_parsed: jdParsed,
      })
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
                <span className="text-gray-400 text-xs ml-2">粘贴JD，AI将自动解析</span>
              </Label>
              <Textarea
                id="jd"
                placeholder="粘贴完整的职位描述..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                rows={8}
              />
            </div>
            <Button type="submit" disabled={loading || !name.trim()}>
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
