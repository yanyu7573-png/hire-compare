import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { PLAN_LIMITS } from '@/lib/constants';
import type { PlanTier } from '@/types';

/**
 * Authenticate API request and return user info with effective plan tier.
 * Returns null + error response if auth fails.
 */
export async function requireAuth() {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      user: null,
      tier: 'free' as PlanTier,
      error: NextResponse.json({ error: '请先登录' }, { status: 401 }),
    };
  }

  const profile = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, plan_tier: true, plan_expires_at: true },
  });

  const rawTier = (profile?.plan_tier || 'free') as PlanTier;
  const isExpired =
    rawTier !== 'free' && profile?.plan_expires_at
      ? new Date(profile.plan_expires_at) < new Date()
      : false;
  const tier = isExpired ? ('free' as PlanTier) : rawTier;

  return { user: session.user, tier, error: null };
}

/**
 * Check if the user's plan allows a specific feature.
 */
export function requirePlanFeature(
  tier: PlanTier,
  feature: keyof typeof PLAN_LIMITS.free
): NextResponse | null {
  const limits = PLAN_LIMITS[tier];
  if (!limits[feature]) {
    return NextResponse.json({ error: `此功能需要升级套餐` }, { status: 403 });
  }
  return null;
}
