'use client';

import { useState, useEffect, useCallback } from 'react';
import { useProfile } from './use-profile';
import { useSession } from 'next-auth/react';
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
  const { data: session } = useSession();
  const [totalUsed, setTotalUsed] = useState(0);
  const [loading, setLoading] = useState(true);

  // Check if paid plan has expired
  const rawTier = (profile?.plan_tier || 'free') as PlanTier;
  const expiresAt = profile?.plan_expires_at || null;
  const isExpired =
    rawTier !== 'free' && expiresAt ? new Date(expiresAt) < new Date() : false;
  const tier = isExpired ? ('free' as PlanTier) : rawTier;
  const limits = PLAN_LIMITS[tier];

  const quotaUsed = profile?.quota_used ?? 0;
  const quotaResetAt = profile?.quota_reset_at ?? new Date().toISOString();
  const bonusQuota = profile?.bonus_quota ?? 0;

  const isResetDue = tier !== 'free' && needsReset(quotaResetAt);
  const effectiveQuotaUsed = isResetDue ? 0 : quotaUsed;

  // For free plan: count total candidates via API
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

      try {
        const res = await fetch('/api/profile/usage');
        const data = await res.json();
        setTotalUsed(data.totalCandidates || 0);
      } catch {
        setTotalUsed(0);
      }
      setLoading(false);
    }
    if (!profileLoading) {
      loadTotalUsage();
    }
  }, [profile, profileLoading, tier]);

  // Perform lazy reset in DB if needed
  useEffect(() => {
    async function performReset() {
      if (!profile || !isResetDue) return;
      await fetch('/api/profile/reset-quota', { method: 'POST' });
    }
    if (!profileLoading && isResetDue) {
      performReset();
    }
  }, [profile, profileLoading, isResetDue]);

  // Calculate remaining quota
  let remaining: number;
  let maxQuota: number;
  let usedCount: number;

  if (tier === 'free') {
    maxQuota = limits.total_quota;
    usedCount = totalUsed;
    remaining = Math.max(0, maxQuota - totalUsed) + bonusQuota;
  } else {
    maxQuota = limits.weekly_quota;
    usedCount = effectiveQuotaUsed;
    remaining = Math.max(0, maxQuota - effectiveQuotaUsed) + bonusQuota;
  }

  // Consume quota: call this after successfully creating a candidate
  const consumeQuota = useCallback(async () => {
    if (!profile || tier === 'free') return;

    await fetch('/api/profile/consume-quota', { method: 'POST' });
  }, [profile, tier]);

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
