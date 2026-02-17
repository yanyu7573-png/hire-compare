'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { Profile } from '@/types';

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data) {
        setProfile(data as Profile);
        setFullName(data.full_name || '');
      }
    }
    loadProfile();
  }, [supabase]);

  async function handleSave() {
    if (!profile) return;
    setLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', profile.id);

    if (error) {
      toast.error('保存失败');
    } else {
      toast.success('保存成功');
    }
    setLoading(false);
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-1">账号设置</h1>
      <p className="text-gray-500 text-sm mb-6">管理您的个人资料和账号偏好</p>
      <Card>
        <CardHeader>
          <CardTitle>个人资料</CardTitle>
          <CardDescription>管理您的账号信息</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>邮箱</Label>
            <Input value={profile?.email || ''} disabled />
          </div>
          <div className="space-y-2">
            <Label>姓名</Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="您的姓名"
            />
          </div>
          <div className="space-y-2">
            <Label>套餐等级</Label>
            <div className="pt-1 flex items-center gap-3">
              <Badge variant="secondary" className="text-sm px-3 py-1">
                {profile?.plan_tier === 'free' ? '免费版' : profile?.plan_tier === 'basic' ? '基础版' : profile?.plan_tier === 'pro' ? '专业版' : profile?.plan_tier === 'enterprise' ? '企业版' : profile?.plan_tier || ''}
              </Badge>
              <Link href="/billing" className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-0.5">
                管理套餐 <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
          <Button
            onClick={handleSave}
            disabled={loading}
            className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-sm"
          >
            {loading ? '保存中...' : '保存修改'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
