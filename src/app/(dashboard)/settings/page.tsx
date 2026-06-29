'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { ArrowUpRight, Lock, TriangleAlert } from 'lucide-react';
import { signOut } from 'next-auth/react';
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
  const [pageLoading, setPageLoading] = useState(true);
  const [switchingTier, setSwitchingTier] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Password change
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Account deletion
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch('/api/profile');
        const data = await res.json();
        if (data.profile) {
          setProfile(data.profile as Profile);
          setFullName(data.profile.full_name || '');
        }
        // Probe admin status
        const adminRes = await fetch('/api/admin/switch-tier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tier: data.profile?.plan_tier || 'free' }),
        });
        setIsAdmin(adminRes.ok);
      } catch {
        setIsAdmin(false);
      }
      setPageLoading(false);
    }
    loadProfile();
  }, []);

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
        toast.success(`已切换到${TIER_OPTIONS.find((t) => t.value === tier)?.label}`);
      }
    } catch {
      toast.error('网络错误');
    }
    setSwitchingTier(false);
  }

  async function handleSave() {
    if (!profile) return;
    setLoading(true);
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: fullName }),
    });

    if (!res.ok) {
      toast.error('保存失败');
    } else {
      toast.success('保存成功');
      setProfile({ ...profile, full_name: fullName });
    }
    setLoading(false);
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const res = await fetch('/api/auth/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || '注销失败'); return; }
      toast.success('账号已注销');
      await signOut({ callbackUrl: '/' });
    } catch { toast.error('网络错误'); }
    finally { setDeleting(false); }
  }

  async function handleChangePassword() {
    if (!newPassword.trim()) {
      toast.error('请输入新密码');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('密码至少需要 8 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('两次输入的密码不一致');
      return;
    }

    setChangingPassword(true);
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: newPassword }),
    });
    if (!res.ok) {
      const data = await res.json();
      toast.error('修改密码失败: ' + data.error);
    } else {
      toast.success('密码已修改');
      setNewPassword('');
      setConfirmPassword('');
    }
    setChangingPassword(false);
  }

  if (pageLoading) {
    return (
      <div className="max-w-2xl space-y-6">
        <div>
          <Skeleton className="h-8 w-32 mb-2" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-24 mb-1" />
            <Skeleton className="h-4 w-40" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-32" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const tierLabel =
    TIER_OPTIONS.find((t) => t.value === profile?.plan_tier)?.label ||
    profile?.plan_tier ||
    '';

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-1">账号设置</h1>
      <p className="text-gray-500 text-sm mb-6">管理您的个人资料和账号偏好</p>

      <Card className="mb-6">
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
              <Link
                href="/billing"
                className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-0.5"
              >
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

      {/* Password Change */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            修改密码
          </CardTitle>
          <CardDescription>更新您的登录密码</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-password">新密码</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="至少 8 位"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">确认密码</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="再次输入新密码"
            />
          </div>
          <Button
            onClick={handleChangePassword}
            disabled={changingPassword || !newPassword.trim()}
            variant="outline"
          >
            {changingPassword ? '修改中...' : '修改密码'}
          </Button>
        </CardContent>
      </Card>

      {/* Danger Zone — Account Deletion */}
      <Card className="mt-6 border-red-100">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <TriangleAlert className="h-4 w-4" />
            危险区域
          </CardTitle>
          <CardDescription>以下操作不可撤销，请谨慎操作</CardDescription>
        </CardHeader>
        <CardContent>
          {!showDeleteConfirm ? (
            <Button
              variant="outline"
              className="border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300"
              onClick={() => setShowDeleteConfirm(true)}
            >
              注销账号
            </Button>
          ) : (
            <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-700">确认注销账号</p>
              <p className="text-xs text-red-600">
                注销后您的账号、所有项目和候选人数据将被<strong>永久删除</strong>，无法恢复。
              </p>
              {profile?.email && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-red-700">请输入密码以确认</Label>
                  <Input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="登录密码"
                    className="h-9 text-sm border-red-200 focus:border-red-400"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleDeleteAccount}
                  disabled={deleting || (!!profile?.email && !deletePassword)}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {deleting ? '注销中...' : '确认注销'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setShowDeleteConfirm(false); setDeletePassword(''); }}
                >
                  取消
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
