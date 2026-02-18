'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/logo';
import { toast } from 'sonner';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const router = useRouter();
  const supabase = createClient();

  // Supabase will auto-detect the recovery token from URL hash
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === 'PASSWORD_RECOVERY') {
          setTokenValid(true);
        }
      }
    );

    // Check if user already has a session (token already exchanged)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setTokenValid(true);
      } else {
        // Give a short window for the auth state change to fire
        setTimeout(() => {
          setTokenValid((prev) => (prev === null ? false : prev));
        }, 2000);
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast.error('两次输入的密码不一致');
      return;
    }

    if (password.length < 6) {
      toast.error('密码至少需要 6 位');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      toast.error('重置失败', { description: error.message });
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
    toast.success('密码重置成功');
    setTimeout(() => router.push('/projects'), 2000);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2 mb-6">
            <LogoIcon className="h-10 w-10" />
            <span className="text-lg font-bold tracking-tight text-gray-900">HireCompare</span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">设置新密码</h1>
          <p className="text-sm text-gray-400 mt-1.5">
            {success ? '密码已重置成功' : '请输入您的新密码'}
          </p>
        </div>
        {tokenValid === null ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-4">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500 mx-auto" />
            <p className="text-sm text-gray-500">正在验证重置链接...</p>
          </div>
        ) : tokenValid === false ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-red-50 mx-auto">
              <AlertCircle className="h-7 w-7 text-red-500" />
            </div>
            <p className="text-sm text-gray-700 font-medium">重置链接无效或已过期</p>
            <p className="text-xs text-gray-400">请重新发送重置密码邮件</p>
            <Link href="/forgot-password">
              <Button variant="outline" className="mt-2 rounded-xl">重新发送</Button>
            </Link>
          </div>
        ) : !success ? (
          <form onSubmit={handleReset} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm text-gray-600">新密码</Label>
              <Input
                id="password"
                type="password"
                placeholder="至少 6 位"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password" className="text-sm text-gray-600">确认密码</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="再次输入密码"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-medium shadow-sm"
              disabled={loading}
            >
              {loading ? '重置中...' : '重置密码'}
            </Button>
          </form>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-5">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-50 mx-auto">
              <CheckCircle className="h-7 w-7 text-green-500" />
            </div>
            <p className="text-sm text-gray-500">
              密码已重置成功，正在跳转到项目页面...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
