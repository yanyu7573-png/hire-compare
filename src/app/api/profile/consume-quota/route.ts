import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { PLAN_LIMITS } from '@/lib/constants';
import type { PlanTier } from '@/types';

function needsReset(resetAt: Date): boolean {
  const diffMs = new Date().getTime() - resetAt.getTime();
  return diffMs >= 7 * 24 * 60 * 60 * 1000;
}

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const profile = await db.user.findUnique({
      where: { id: session.user.id },
      select: { plan_tier: true, plan_expires_at: true, quota_used: true, quota_reset_at: true, bonus_quota: true },
    });

    if (!profile) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const rawTier = (profile.plan_tier || 'free') as PlanTier;
    const isExpired =
      rawTier !== 'free' && profile.plan_expires_at
        ? new Date(profile.plan_expires_at) < new Date()
        : false;
    const tier = isExpired ? ('free' as PlanTier) : rawTier;

    if (tier === 'free') {
      return NextResponse.json({ success: true });
    }

    const limits = PLAN_LIMITS[tier];
    const freshResetDue = needsReset(profile.quota_reset_at);
    const freshUsed = freshResetDue ? 0 : (profile.quota_used ?? 0);
    const weeklyRemaining = Math.max(0, limits.weekly_quota - freshUsed);

    if (weeklyRemaining > 0) {
      await db.user.update({
        where: { id: session.user.id },
        data: { quota_used: freshUsed + 1 },
      });
    } else if ((profile.bonus_quota ?? 0) > 0) {
      await db.user.update({
        where: { id: session.user.id },
        data: { bonus_quota: (profile.bonus_quota ?? 0) - 1 },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
