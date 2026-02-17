'use client';

import { usePlanCheck } from '@/hooks/use-plan-check';
import { Users } from 'lucide-react';
import Link from 'next/link';

export function UsageBadge() {
  const { usedCount, maxQuota, remaining, bonusQuota, tier, loading } = usePlanCheck();

  if (loading) return null;

  const isLow = remaining <= 3 && remaining > 0;
  const isOut = remaining === 0;

  const label = tier === 'free'
    ? `${remaining}/${maxQuota}`
    : `${remaining}(${Math.max(0, maxQuota - usedCount)}+${bonusQuota})`;

  return (
    <Link
      href="/billing"
      className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
        isOut ? 'bg-red-50 text-red-600 hover:bg-red-100' :
        isLow ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' :
        'bg-gray-50 text-gray-500 hover:bg-gray-100'
      }`}
    >
      <Users className="h-3 w-3" />
      {label}
    </Link>
  );
}
