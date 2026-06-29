import { NextRequest, NextResponse } from 'next/server';
import { sendSmsCode } from '@/lib/sms';
import { storeCode, hasRecentCode } from '@/lib/sms-store';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import crypto from 'crypto';

const PHONE_RE = /^1[3-9]\d{9}$/;

export async function POST(request: NextRequest) {
  try {
    const { phone } = await request.json();

    if (!phone || !PHONE_RE.test(phone)) {
      return NextResponse.json({ error: '请输入有效的手机号' }, { status: 400 });
    }

    // Rate limit: 3 SMS per phone per 10 minutes, 10 per IP per hour
    const ip = getClientIP(request);
    if (!checkRateLimit(`sms:${phone}`, 3, 10 * 60 * 1000) ||
        !checkRateLimit(`sms-ip:${ip}`, 10, 60 * 60 * 1000)) {
      return NextResponse.json({ error: '发送过于频繁，请稍后再试' }, { status: 429 });
    }

    if (hasRecentCode(phone)) {
      return NextResponse.json({ error: '验证码已发送，请稍候再试' }, { status: 429 });
    }

    const code = crypto.randomInt(100000, 999999).toString();
    storeCode(phone, code);

    await sendSmsCode(phone, code);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Send SMS error:', error);
    return NextResponse.json({ error: error.message || '发送失败' }, { status: 500 });
  }
}
