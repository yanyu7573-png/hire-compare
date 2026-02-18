'use client';

import { useState, useEffect, useCallback } from 'react';
import { useProfile } from './use-profile';
import { createClient } from '@/lib/supabase/client';
import { PLAN_LIMITS } from '@/lib/constants';
import type { PlanTier } from '@/types';

/** Check if a weekly quota reset is needed (>= 7 days since last reset) */
function needsReset(resetAt: string): boolean {
  const last = new Date(resetAt);
  const now = new Date();
  const diffMs = now.getTime() - last.getTime();
  return diffMs >= 7 * 24 * 60 * 60 * 1000;
}

export function usePlanCheck() {
  const { profile, loading: profileLoading } = useProfile();
  const [totalUsed, setTotalUsed] = useState(0); // lifetime candidate count (for free plan)
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  // Check if paid plan has expired
  const rawTier = (profile?.plan_tier || 'free') as PlanTier;
  const expiresAt = profile?.plan_expires_at || null;
  const isExpired = rawTier !== 'free' && expiresAt
    ? new Date(expiresAt) < new Date()
    : false;
  const tier = isExpired ? 'free' as PlanTier : rawTier;
  const limits = PLAN_LIMITS[tier];

  // Quota fields from profile
  const quotaUsed = profile?.quota_used ?? 0;
  const quotaResetAt = profile?.quota_reset_at ?? new Date().toISOString();
  const bonusQuota = profile?.bonus_quota ?? 0;

  // Lazy reset: if reset is overdue, treat quota_used as 0 for display
  const isResetDue = tier !== 'free' && needsReset(quotaResetAt);
  const effectiveQuotaUsed = isResetDue ? 0 : quotaUsed;

  // For free plan: count total candidates ever created
  useEffect(() => {
    async function loadTotalUsage() {
      if (!profile) {
        setLoading(false);
        return;
      }
      if (tier !== 'free') {
        setLoading(false);
        return;
      }
      const { data: projects } = await supabase
        .from('projects')
        .select('id')
        .eq('user_id', profile.id);

      if (!projects || projects.length === 0) {
        setTotalUsed(0);
        setLoading(false);
        return;
      }

      const projectIds = projects.map((p) => p.id);
      const { count } = await supabase
        .from('candidates')
        .select('*', { count: 'exact', head: true })
        .in('project_id', projectIds);

      setTotalUsed(count || 0);
      setLoading(false);
    }
    if (!profileLoading) {
      loadTotalUsage();
    }
  }, [profile, profileLoading, tier, supabase]);

  // Perform lazy reset in DB if needed
  useEffect(() => {
    async function performReset() {
      if (!profile || !isResetDue) return;
      await supabase
        .from('profiles')
        .update({ quota_used: 0, quota_reset_at: new Date().toISOString() })
        .eq('id', profile.id);
    }
    if (!profileLoading && isResetDue) {
      performReset();
    }
  }, [profile, profileLoading, isResetDue, supabase]);

  // Calculate remaining quota
  let remaining: number;
  let maxQuota: number;
  let usedCount: number;

  if (tier === 'free') {
    // Free plan: lifetime total
    maxQuota = limits.total_quota;
    usedCount = totalUsed;
    remaining = Math.max(0, maxQuota - totalUsed) + bonusQuota;
  } else {
    // Paid plan: weekly quota + bonus
    maxQuota = limits.weekly_quota;
    usedCount = effectiveQuotaUsed;
    remaining = Math.max(0, maxQuota - effectiveQuotaUsed) + bonusQuota;
  }

  // Consume quota: call this after successfully creating a candidate
  const consumeQuota = useCallback(async () => {
    if (!profile) return;

    if (tier === 'free') {
      // Free plan counts candidates directly, no quota_used field
      return;
    }

    // Re-fetch fresh profile to avoid stale closure race condition
    const { data: fresh } = await supabase
      .from('profiles')
      .select('quota_used, bonus_quota, quota_reset_at')
      .eq('id', profile.id)
      .single();

    if (!fresh) return;

    const freshResetDue = needsReset(fresh.quota_reset_at);
    const freshUsed = freshResetDue ? 0 : (fresh.quota_used ?? 0);
    const weeklyRemaining = Math.max(0, limits.weekly_quota - freshUsed);

    if (weeklyRemaining > 0) {
      await supabase
        .from('profiles')
        .update({ quota_used: freshUsed + 1 })
        .eq('id', profile.id);
    } else if ((fresh.bonus_quota ?? 0) > 0) {
      await supabase
        .from('profiles')
        .update({ bonus_quota: (fresh.bonus_quota ?? 0) - 1 })
        .eq('id', profile.id);
    }
  }, [profile, tier, limits, supabase]);

  return {
    tier,
    limits,
    loading: loading || profileLoading,
    usedCount,
    remaining,
    maxQuota,
    bonusQuota,
    canUploadMore: remaining > 0,
    canUseCustomWeights: limits.custom_weights,
    canJdEnhance: limits.jd_enhance,
    canDimensionRecommend: limits.dimension_recommend,
    canUseResearch: limits.web_research,
    canExport: limits.export,
    canChat: limits.ai_chat,
    isExpired,
    expiresAt,
    consumeQuota,
  };
}
