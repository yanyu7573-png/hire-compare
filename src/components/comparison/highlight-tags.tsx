import { Badge } from '@/components/ui/badge';

const TAG_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-purple-100 text-purple-700',
  'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700',
  'bg-teal-100 text-teal-700',
  'bg-indigo-100 text-indigo-700',
];

interface HighlightTagsProps {
  highlights: string[];
  max?: number;
}

export function HighlightTags({ highlights, max = 5 }: HighlightTagsProps) {
  const tags = highlights.slice(0, max);

  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag, i) => (
        <span
          key={tag}
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
            TAG_COLORS[i % TAG_COLORS.length]
          }`}
        >
          {tag}
        </span>
      ))}
    </div>
  );
}
