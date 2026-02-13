'use client';

import { usePlanCheck } from '@/hooks/use-plan-check';
import { Badge } from '@/components/ui/badge';
import { Users } from 'lucide-react';
import Link from 'next/link';

export function UsageBadge() {
  const { usedCount, maxTotal, remaining, tier, loading } = usePlanCheck();

  if (loading) return null;

  const percentage = Math.round((usedCount / maxTotal) * 100);
  const isLow = remaining <= 3 && remaining > 0;
  const isOut = remaining === 0;

  return (
    <Link href="/billing">
      <Badge
        variant="outline"
        className={`cursor-pointer gap-1.5 py-1 px-2.5 ${
          isOut ? 'border-red-300 text-red-600 bg-red-50' :
          isLow ? 'border-orange-300 text-orange-600 bg-orange-50' :
          'border-gray-200 text-gray-600'
        }`}
      >
        <Users className="h-3 w-3" />
        <span className="text-xs">
          {remaining}/{maxTotal} 剩余
        </span>
      </Badge>
    </Link>
  );
}
