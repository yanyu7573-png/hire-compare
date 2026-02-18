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
import type { Profile, PlanTier } from '@/types';

const TIER_OPTIONS: { value: PlanTier; label: string }[] = [
  { value: 'free', label: '免费版' },
  { value: 'basic', label: '基础版' },
  { value: 'pro', label: '专业版' },
  { value: 'enterprise', label: '企业版' },
];

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [switchingTier, setSwitchingTier] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const supabase = createClient();

  async function handleSwitchTier(tier: PlanTier) {
    if (!profile || tier === profile.plan_tier) return;
    setSwitchingTier(true);
    try {
      const res = await fetch('/api/admin/switch-tier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || '切换失败');
      } else {
        setProfile({ ...profile, plan_tier: tier });
        toast.success(`已切换到${TIER_OPTIONS.find(t => t.value === tier)?.label}`);
      }
    } catch {
      toast.error('网络错误');
    }
    setSwitchingTier(false);
  }

  useEffect(() => {
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data) {
        setProfile(data as Profile);
        setFullName(data.full_name || '');
      }
      // Probe admin status via API (will 403 if not admin)
      try {
        const res = await fetch('/api/admin/switch-tier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tier: data?.plan_tier || 'free' }),
        });
        setIsAdmin(res.ok);
      } catch {
        setIsAdmin(false);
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

  const tierLabel = TIER_OPTIONS.find(t => t.value === profile?.plan_tier)?.label || profile?.plan_tier || '';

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
            <Label htmlFor="settings-email">邮箱</Label>
            <Input id="settings-email" value={profile?.email || ''} disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-name">姓名</Label>
            <Input
              id="settings-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="您的姓名"
            />
          </div>
          <div className="space-y-2">
            <Label>套餐等级</Label>
            <div className="pt-1 flex items-center gap-3">
              <Badge variant="secondary" className="text-sm px-3 py-1">
                {tierLabel}
              </Badge>
              <Link href="/billing" className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-0.5">
                管理套餐 <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            {isAdmin && (
              <div className="pt-2 flex items-center gap-2 flex-wrap">
                <span className="text-xs text-gray-400 mr-1">切换版本：</span>
                {TIER_OPTIONS.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => handleSwitchTier(t.value)}
                    disabled={switchingTier || profile?.plan_tier === t.value}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                      profile?.plan_tier === t.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300 hover:text-blue-600'
                    } disabled:opacity-50`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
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
