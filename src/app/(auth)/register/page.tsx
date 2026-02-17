'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/logo';
import { toast } from 'sonner';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (error) {
      toast.error('注册失败', { description: error.message });
      setLoading(false);
      return;
    }

    toast.success('注册成功', { description: '请检查邮箱确认账号' });
    router.push('/login');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2 mb-6">
            <LogoIcon className="h-10 w-10" />
            <span className="text-lg font-bold tracking-tight text-gray-900">HireCompare</span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">创建账号</h1>
          <p className="text-sm text-gray-400 mt-1.5">注册 HireCompare 开始使用</p>
        </div>
        <form onSubmit={handleRegister} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-sm text-gray-600">姓名</Label>
            <Input
              id="name"
              placeholder="您的姓名"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-sm text-gray-600">邮箱</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-sm text-gray-600">密码</Label>
            <Input
              id="password"
              type="password"
              placeholder="至少6位"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
            />
          </div>
          <Button
            type="submit"
            className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-medium shadow-sm"
            disabled={loading}
          >
            {loading ? '注册中...' : '注册'}
          </Button>
        </form>
        <p className="text-center text-sm text-gray-400 mt-6">
          已有账号？{' '}
          <Link href="/login" className="text-blue-500 hover:text-blue-600 font-medium">
            立即登录
          </Link>
        </p>
      </div>
    </div>
  );
}
