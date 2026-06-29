import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createTransporter, generateToken } from '@/lib/mailer';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({ error: '请输入邮箱' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 3 reset requests per email per hour
    if (!checkRateLimit(`reset:${normalizedEmail}`, 3, 60 * 60 * 1000)) {
      return NextResponse.json({ error: '请求过于频繁，请 1 小时后再试' }, { status: 429 });
    }

    // Also limit per IP to prevent enumeration
    const ip = getClientIP(request);
    if (!checkRateLimit(`reset-ip:${ip}`, 10, 60 * 60 * 1000)) {
      return NextResponse.json({ error: '请求过于频繁，请稍后再试' }, { status: 429 });
    }
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });

    // Always return success to prevent email enumeration
    if (!user) {
      return NextResponse.json({ success: true });
    }

    const token = generateToken(normalizedEmail);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(normalizedEmail)}`;

    const transporter = createTransporter();
    await transporter.sendMail({
      from: `HireCompare <${process.env.SMTP_USER}>`,
      to: normalizedEmail,
      subject: '重置您的 HireCompare 密码',
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2>重置密码</h2>
          <p>您收到此邮件是因为有人请求重置您的 HireCompare 账号密码。</p>
          <p>请点击下方链接重置密码（链接有效期 1 小时）：</p>
          <a href="${resetUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;margin:16px 0;">重置密码</a>
          <p style="color:#6b7280;font-size:14px;">如果您没有请求重置密码，请忽略此邮件。</p>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: '发送失败，请稍后重试' }, { status: 500 });
  }
}
