import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { createTransporter, generateToken } from '@/lib/mailer';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    // 5 registrations per IP per hour
    const ip = getClientIP(request);
    if (!checkRateLimit(`register:${ip}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ error: '请求过于频繁，请稍后再试' }, { status: 429 });
    }

    const { email, password, full_name } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: '邮箱和密码不能为空' }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: '密码至少需要 8 位' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existing = await db.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: '该邮箱已注册' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const referralCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    await db.user.create({
      data: {
        email: normalizedEmail,
        password: hashedPassword,
        full_name: full_name?.trim() || null,
        quota_reset_at: new Date(),
        email_verified: false,
        referral_code: referralCode,
      },
    });

    // Send verification email (non-blocking — don't fail registration if mail fails)
    try {
      const token = generateToken(normalizedEmail);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const verifyUrl = `${appUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(normalizedEmail)}`;

      const transporter = createTransporter();
      await transporter.sendMail({
        from: `HireCompare <${process.env.SMTP_USER}>`,
        to: normalizedEmail,
        subject: '验证您的 HireCompare 邮箱',
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>欢迎加入 HireCompare！</h2>
            <p>请点击下方链接验证您的邮箱地址，链接有效期 24 小时：</p>
            <a href="${verifyUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;margin:16px 0;">验证邮箱</a>
            <p style="color:#6b7280;font-size:14px;">如果您没有注册 HireCompare，请忽略此邮件。</p>
          </div>
        `,
      });
    } catch (mailErr) {
      console.error('Verification email send failed:', mailErr);
      // Registration still succeeds; user can request resend
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Register error:', error);
    return NextResponse.json({ error: error.message || '注册失败' }, { status: 500 });
  }
}
