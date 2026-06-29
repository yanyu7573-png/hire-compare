'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/logo';
import { toast } from 'sonner';
import { Loader2, MailCheck, Smartphone, Mail } from 'lucide-react';

type Tab = 'email' | 'phone';

export default function LoginPage() {
  const [tab, setTab]           = useState<Tab>('phone');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone]       = useState('');
  const [code, setCode]         = useState('');
  const [loading, setLoading]   = useState(false);
  const [sending, setSending]   = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resending, setResending] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const router       = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get('verified') === '1') {
      toast.success('邮箱验证成功！', { description: '现在可以登录了' });
    }
    if (searchParams.get('error') === 'expired_link') {
      toast.error('验证链接已过期', { description: '请重新发送验证邮件' });
    }
    if (searchParams.get('error') === 'invalid_link') {
      toast.error('验证链接无效', { description: '请重新发送验证邮件' });
    }
  }, [searchParams]);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  function startCountdown() {
    setCountdown(60);
    timerRef.current = setInterval(() => {
      setCountdown((n) => {
        if (n <= 1) { clearInterval(timerRef.current!); return 0; }
        return n - 1;
      });
    }, 1000);
  }

  async function handleSendCode() {
    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      toast.error('请输入有效的手机号');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/auth/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || '发送失败'); return; }
      toast.success('验证码已发送');
      startCountdown();
    } catch {
      toast.error('网络错误，请重试');
    } finally {
      setSending(false);
    }
  }

  async function handlePhoneLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!code) { toast.error('请输入验证码'); return; }
    setLoading(true);
    const result = await signIn('phone', { phone, code, redirect: false });
    setLoading(false);
    if (result?.error === 'PHONE_CODE_INVALID') {
      toast.error('验证码错误或已过期', { description: '请重新获取验证码' });
      return;
    }
    if (result?.error) { toast.error('登录失败，请重试'); return; }
    toast.success('登录成功');
    router.push('/projects');
    router.refresh();
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setUnverifiedEmail('');
    const result = await signIn('credentials', { email, password, redirect: false });
    setLoading(false);
    if (result?.error === 'EMAIL_NOT_VERIFIED') { setUnverifiedEmail(email); return; }
    if (result?.error) { toast.error('登录失败', { description: '邮箱或密码不正确' }); return; }
    toast.success('登录成功');
    router.push('/projects');
    router.refresh();
  }

  async function handleResend() {
    setResending(true);
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: unverifiedEmail }),
      });
      if (res.ok) toast.success('验证邮件已发送', { description: `请查收 ${unverifiedEmail} 的邮件` });
      else toast.error('发送失败', { description: '请稍后重试' });
    } catch { toast.error('发送失败'); }
    finally { setResending(false); }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2 mb-6">
            <LogoIcon className="h-10 w-10" />
            <span className="text-lg font-bold tracking-tight text-gray-900">HireCompare</span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">欢迎回来</h1>
          <p className="text-sm text-gray-400 mt-1.5">登录你的 HireCompare 账号</p>
        </div>

        {/* Tab switcher */}
        <div className="flex rounded-xl bg-gray-100 p-1 mb-5">
          <button
            onClick={() => setTab('phone')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-lg transition-all ${
              tab === 'phone' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            手机号登录
          </button>
          <button
            onClick={() => setTab('email')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-lg transition-all ${
              tab === 'email' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            邮箱登录
          </button>
        </div>

        {/* Email not verified banner */}
        {unverifiedEmail && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 flex gap-3 items-start">
            <MailCheck className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
            <div className="flex-1 text-sm text-amber-800">
              <p className="font-medium mb-1">邮箱尚未验证</p>
              <p className="text-amber-700 mb-2">请查收 <span className="font-medium">{unverifiedEmail}</span> 的验证邮件。</p>
              <button
                onClick={handleResend}
                disabled={resending}
                className="text-blue-600 hover:text-blue-700 font-medium underline underline-offset-2 flex items-center gap-1"
              >
                {resending && <Loader2 className="h-3 w-3 animate-spin" />}
                {resending ? '发送中...' : '重新发送验证邮件'}
              </button>
            </div>
          </div>
        )}

        {/* Phone login */}
        {tab === 'phone' && (
          <form onSubmit={handlePhoneLogin} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm text-gray-600">手机号</Label>
              <Input
                type="tel"
                placeholder="请输入手机号"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                required
                maxLength={11}
                className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm text-gray-600">验证码</Label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder="6位验证码"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSendCode}
                  disabled={sending || countdown > 0}
                  className="h-11 shrink-0 rounded-xl text-sm px-4 border-gray-200"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : countdown > 0 ? `${countdown}s` : '获取验证码'}
                </Button>
              </div>
            </div>
            <Button
              type="submit"
              className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-medium shadow-sm"
              disabled={loading}
            >
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />登录中...</> : '登录 / 注册'}
            </Button>
            <p className="text-xs text-gray-400 text-center">未注册的手机号将自动创建账号</p>
          </form>
        )}

        {/* Email login */}
        {tab === 'email' && (
          <form onSubmit={handleEmailLogin} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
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
              <div className="flex justify-between items-center">
                <Label htmlFor="password" className="text-sm text-gray-600">密码</Label>
                <Link href="/forgot-password" className="text-xs text-blue-500 hover:text-blue-600">忘记密码？</Link>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-medium shadow-sm"
              disabled={loading}
            >
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />登录中...</> : '登录'}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-gray-400 mt-6">
          还没有账号？{' '}
          <Link href="/register" className="text-blue-500 hover:text-blue-600 font-medium">免费注册</Link>
        </p>
      </div>
    </div>
  );
}
