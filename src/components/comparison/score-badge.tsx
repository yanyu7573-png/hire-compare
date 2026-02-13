import { cn } from '@/lib/utils';
import { getScoreColor } from '@/lib/constants';
import { Star } from 'lucide-react';

interface ScoreBadgeProps {
  score: number;
  isHighest?: boolean;
  size?: 'sm' | 'md';
}

export function ScoreBadge({ score, isHighest, size = 'md' }: ScoreBadgeProps) {
  const colors = getScoreColor(score);

  return (
    <div className="flex items-center gap-1">
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-md font-semibold',
          colors.bg,
          colors.text,
          colors.border,
          'border',
          size === 'sm' ? 'text-xs px-1.5 py-0.5 min-w-[32px]' : 'text-sm px-2 py-1 min-w-[40px]'
        )}
      >
        {score}
      </span>
      {isHighest && (
        <Star className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500" />
      )}
    </div>
  );
}
