import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import type { PlanTier } from '@/types';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim())
  .filter(Boolean);
const VALID_TIERS: PlanTier[] = ['free', 'basic', 'pro', 'enterprise'];

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    if (!ADMIN_EMAILS.includes(session.user.email || '')) {
      return NextResponse.json({ error: '无权操作' }, { status: 403 });
    }

    const { tier } = await request.json();

    if (!tier || !VALID_TIERS.includes(tier)) {
      return NextResponse.json({ error: '无效的套餐等级' }, { status: 400 });
    }

    await db.user.update({
      where: { id: session.user.id },
      data: { plan_tier: tier },
    });

    return NextResponse.json({ success: true, tier });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
