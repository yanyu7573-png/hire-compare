import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { PLAN_LIMITS } from '@/lib/constants';
import type { PlanTier } from '@/types';

/**
 * Authenticate API request and return user info with effective plan tier.
 * Returns null + error response if auth fails.
 */
export async function requireAuth() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      tier: 'free' as PlanTier,
      error: NextResponse.json({ error: '请先登录' }, { status: 401 }),
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan_tier, plan_expires_at')
    .eq('id', user.id)
    .single();

  const rawTier = (profile?.plan_tier || 'free') as PlanTier;
  const isExpired = rawTier !== 'free' && profile?.plan_expires_at
    ? new Date(profile.plan_expires_at) < new Date()
    : false;
  const tier = isExpired ? 'free' as PlanTier : rawTier;

  return { user, tier, error: null };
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
    return NextResponse.json(
      { error: `此功能需要升级套餐` },
      { status: 403 }
    );
  }
  return null;
}
