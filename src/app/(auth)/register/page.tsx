'use client';

import { useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogoIcon } from '@/components/logo';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Loader2, Eye, EyeOff, MailCheck } from 'lucide-react';

// ── Password strength ─────────────────────────────────────────────────────────
function calcStrength(pwd: string): { score: number; label: string; color: string } {
  if (pwd.length === 0) return { score: 0, label: '', color: '' };
  if (pwd.length < 6)   return { score: 1, label: '太短', color: 'bg-red-400' };
  let score = 1;
  if (pwd.length >= 8) score++;
  if (/[0-9]/.test(pwd) && /[a-zA-Z]/.test(pwd)) score++;
  if (/[^a-zA-Z0-9]/.test(pwd)) score++;
  const labels = ['', '弱', '弱', '中等', '强', '非常强'];
  const colors  = ['', 'bg-red-400', 'bg-red-400', 'bg-yellow-400', 'bg-green-500', 'bg-green-600'];
  return { score, label: labels[score] ?? '强', color: colors[score] ?? 'bg-green-600' };
}

// ── Email validation status ───────────────────────────────────────────────────
type EmailStatus = 'idle' | 'checking' | 'valid' | 'invalid';
const EMAIL_ERROR: Record<string, string> = {
  invalid_format:   '邮箱格式不正确',
  disposable:       '请勿使用临时邮箱',
  no_mx:            '该邮箱域名无法接收邮件',
  domain_not_found: '邮箱域名不存在',
};

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [registered, setRegistered] = useState(false);

  const [emailStatus, setEmailStatus] = useState<EmailStatus>('idle');
  const [emailError, setEmailError]   = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const strength = calcStrength(password);

  // ── Real-time email validation (debounced 600 ms) ─────────────────────────
  const validateEmail = useCallback(async (value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = value.trim();
    if (!trimmed) { setEmailStatus('idle'); setEmailError(''); return; }

    debounceRef.current = setTimeout(async () => {
      setEmailStatus('checking');
      try {
        const res  = await fetch('/api/auth/validate-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmed }),
        });
        const data = await res.json();
        if (data.valid) {
          setEmailStatus('valid');
          setEmailError('');
        } else {
          setEmailStatus('invalid');
          setEmailError(EMAIL_ERROR[data.reason] || '邮箱无效');
        }
      } catch {
        setEmailStatus('idle');
      }
    }, 600);
  }, []);

  function handleEmailChange(e: React.ChangeEvent<HTMLInputElement>) {
    setEmail(e.target.value);
    validateEmail(e.target.value);
  }

  // ── Submit ────────────────────────────────────────────────────────────────
  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (emailStatus === 'invalid') return;
    if (strength.score < 2) {
      toast.error('密码强度不足', { description: '请设置至少8位，包含字母和数字' });
      return;
    }
    setLoading(true);

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, full_name: fullName.trim() }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (res.status === 409) {
        toast.error('该邮箱已注册', {
          description: (
            <span>
              请直接{' '}
              <a href="/login" className="underline font-medium">登录</a>
              {' '}或{' '}
              <a href="/forgot-password" className="underline font-medium">找回密码</a>
            </span>
          ) as any,
          duration: 6000,
        });
      } else {
        toast.error('注册失败', { description: data.error });
      }
      return;
    }

    setRegistered(true);
  }

  // ── Registered success screen ─────────────────────────────────────────────
  if (registered) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] px-4">
        <div className="w-full max-w-sm text-center">
          <Link href="/" className="inline-flex flex-col items-center gap-2 mb-8">
            <LogoIcon className="h-10 w-10" />
            <span className="text-lg font-bold tracking-tight text-gray-900">HireCompare</span>
          </Link>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 space-y-4">
            <div className="flex justify-center">
              <div className="h-14 w-14 rounded-full bg-blue-50 flex items-center justify-center">
                <MailCheck className="h-7 w-7 text-blue-500" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-gray-900">请验证您的邮箱</h2>
            <p className="text-sm text-gray-500">
              验证邮件已发送至<br />
              <span className="font-medium text-gray-700">{email}</span>
            </p>
            <p className="text-xs text-gray-400">
              点击邮件中的链接即可完成验证并登录。<br />链接有效期 24 小时。
            </p>
          </div>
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

  // ── Render ────────────────────────────────────────────────────────────────
  const emailInputClass = [
    'h-11 rounded-xl border-gray-200 focus:ring-blue-400 pr-9',
    emailStatus === 'valid'   && 'border-green-400 focus:border-green-400',
    emailStatus === 'invalid' && 'border-red-400 focus:border-red-400',
  ].filter(Boolean).join(' ');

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
          {/* Name */}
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

          {/* Email */}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-sm text-gray-600">邮箱</Label>
            <div className="relative">
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={handleEmailChange}
                required
                className={emailInputClass}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {emailStatus === 'checking' && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
                {emailStatus === 'valid'    && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                {emailStatus === 'invalid'  && <XCircle className="h-4 w-4 text-red-400" />}
              </div>
            </div>
            {emailStatus === 'invalid' && (
              <p className="text-xs text-red-500">{emailError}</p>
            )}
            {emailStatus === 'valid' && (
              <p className="text-xs text-green-600">邮箱有效</p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-sm text-gray-600">密码</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPwd ? 'text' : 'password'}
                placeholder="至少8位，含字母和数字"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="h-11 rounded-xl border-gray-200 focus:border-blue-400 focus:ring-blue-400 pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPwd((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                tabIndex={-1}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {password.length > 0 && (
              <div className="space-y-1">
                <div className="flex gap-1 h-1">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-full transition-all duration-300 ${
                        strength.score >= i ? strength.color : 'bg-gray-200'
                      }`}
                    />
                  ))}
                </div>
                <p className={`text-xs ${
                  strength.score <= 2 ? 'text-red-500' :
                  strength.score === 3 ? 'text-yellow-600' : 'text-green-600'
                }`}>
                  密码强度：{strength.label}
                </p>
              </div>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-medium shadow-sm"
            disabled={loading || emailStatus === 'invalid' || emailStatus === 'checking'}
          >
            {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />注册中...</> : '注册'}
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
