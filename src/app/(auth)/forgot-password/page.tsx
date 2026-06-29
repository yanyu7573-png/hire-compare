'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/logo';
import { toast } from 'sonner';
import { MailCheck } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        const data = await res.json();
        toast.error('发送失败', { description: data.error });
        setLoading(false);
        return;
      }

      setSent(true);
    } catch {
      toast.error('网络错误，请稍后重试');
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2 mb-6">
            <LogoIcon className="h-10 w-10" />
            <span className="text-lg font-bold tracking-tight text-gray-900">HireCompare</span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">重置密码</h1>
          <p className="text-sm text-gray-400 mt-1.5">
            {sent ? '重置链接已发送到您的邮箱' : '输入您的邮箱，我们将发送重置链接'}
          </p>
        </div>
        {!sent ? (
          <form onSubmit={handleReset} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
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
            <Button
              type="submit"
              className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-medium shadow-sm"
              disabled={loading}
            >
              {loading ? '发送中...' : '发送重置链接'}
            </Button>
            <p className="text-center text-sm text-gray-400">
              <Link href="/login" className="text-blue-500 hover:text-blue-600 font-medium">
                返回登录
              </Link>
            </p>
          </form>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-5">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-50 mx-auto">
              <MailCheck className="h-7 w-7 text-blue-500" />
            </div>
            <p className="text-sm text-gray-500">
              我们已向 <span className="font-medium text-gray-900">{email}</span> 发送了重置链接，请查收邮件。
            </p>
            <Link href="/login" className="block">
              <Button variant="outline" className="w-full h-11 rounded-xl font-medium">
                返回登录
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
