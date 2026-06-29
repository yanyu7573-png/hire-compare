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

    // 3 resends per email per hour
    const ip = getClientIP(request);
    if (!checkRateLimit(`resend:${normalizedEmail}`, 3, 60 * 60 * 1000) ||
        !checkRateLimit(`resend-ip:${ip}`, 10, 60 * 60 * 1000)) {
      return NextResponse.json({ success: true }); // Silently swallow to prevent enumeration
    }
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email_verified: true },
    });

    // Always return success to prevent enumeration
    if (!user || user.email_verified) {
      return NextResponse.json({ success: true });
    }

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
          <h2>验证您的邮箱</h2>
          <p>请点击下方链接验证您的邮箱地址，链接有效期 24 小时：</p>
          <a href="${verifyUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;margin:16px 0;">验证邮箱</a>
          <p style="color:#6b7280;font-size:14px;">如果您没有注册 HireCompare，请忽略此邮件。</p>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Resend verification error:', error);
    return NextResponse.json({ error: '发送失败，请稍后重试' }, { status: 500 });
  }
}
