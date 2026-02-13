'use client';

import { useState, useEffect } from 'react';
import { useProfile } from './use-profile';
import { createClient } from '@/lib/supabase/client';
import { PLAN_LIMITS } from '@/lib/constants';
import type { PlanTier } from '@/types';

export function usePlanCheck() {
  const { profile, loading: profileLoading } = useProfile();
  const [usedCount, setUsedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const tier = (profile?.plan_tier || 'free') as PlanTier;
  const limits = PLAN_LIMITS[tier];

  useEffect(() => {
    async function loadUsage() {
      if (!profile) {
        setLoading(false);
        return;
      }
      // Count all candidates across all user's projects
      const { data: projects } = await supabase
        .from('projects')
        .select('id')
        .eq('user_id', profile.id);

      if (!projects || projects.length === 0) {
        setUsedCount(0);
        setLoading(false);
        return;
      }

      const projectIds = projects.map((p) => p.id);
      const { count } = await supabase
        .from('candidates')
        .select('*', { count: 'exact', head: true })
        .in('project_id', projectIds);

      setUsedCount(count || 0);
      setLoading(false);
    }
    if (!profileLoading) {
      loadUsage();
    }
  }, [profile, profileLoading, supabase]);

  const remaining = limits.max_candidates_total - usedCount;

  return {
    tier,
    limits,
    loading: loading || profileLoading,
    usedCount,
    remaining: Math.max(0, remaining),
    maxTotal: limits.max_candidates_total,
    canUploadMore: remaining > 0,
    canUseCustomWeights: limits.custom_weights,
    canUseResearch: limits.web_research,
    canExport: limits.export,
  };
}
